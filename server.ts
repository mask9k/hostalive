import express from "express";
import path from "path";
import os from "os";
import fs from "fs";
import { Worker } from "worker_threads";
import nodemailer from "nodemailer";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json());

// IN-MEMORY DATA STORAGE
let cpuTarget = 0; // percentage (0-100)
let memoryTarget = 0; // percentage (0-100)
let diskTarget: 'none' | 'low' | 'medium' | 'high' = 'none';

let alarmSettings = {
  enabled: false,
  cpuThreshold: 85,
  memThreshold: 90,
  diskThreshold: 50, // MB/s (combined write + read)
  recipient: "jack18tom@gmail.com",
  cooldown: 1, // minutes (lowered for easier live demo and testing)
  smtp: {
    host: "",
    port: 587,
    user: "",
    pass: "",
    secure: false
  }
};

interface AlarmEvent {
  id: string;
  timestamp: string;
  metric: 'cpu' | 'memory' | 'disk' | 'test';
  value: number;
  threshold: number;
  message: string;
}

interface EmailLog {
  id: string;
  timestamp: string;
  to: string;
  subject: string;
  body: string;
  status: 'sent' | 'failed' | 'simulated';
  smtpLog?: string;
  error?: string;
}

let alarms: AlarmEvent[] = [];
let emails: EmailLog[] = [];
let lastAlertTime: Record<string, number> = {};

// CPU LOAD GENERATOR WORKER SCRIPT (INLINED)
const workerCode = `
  const { parentPort, workerData } = require('worker_threads');
  
  let active = true;
  let cpuTarget = workerData.cpuTarget || 0;
  
  parentPort.on('message', (msg) => {
    if (msg.type === 'stop') {
      active = false;
    } else if (msg.type === 'update') {
      cpuTarget = msg.cpuTarget;
    }
  });

  function runCycle() {
    if (!active) return;
    
    if (cpuTarget <= 0) {
      setTimeout(runCycle, 100);
      return;
    }
    
    const start = Date.now();
    const cycleMs = 100;
    const busyMs = (cpuTarget / 100) * cycleMs;
    const idleMs = cycleMs - busyMs;
    
    // Busy loop
    while (Date.now() - start < busyMs) {
      Math.sqrt(Math.random() * 100000);
    }
    
    if (idleMs > 0) {
      setTimeout(runCycle, idleMs);
    } else {
      setImmediate(runCycle);
    }
  }

  runCycle();
`;

// CPU Worker instances
let cpuWorkers: Worker[] = [];

function startCpuWorkers() {
  stopCpuWorkers();
  const numCores = os.cpus().length || 1;
  
  for (let i = 0; i < numCores; i++) {
    try {
      const worker = new Worker(workerCode, {
        eval: true,
        workerData: { cpuTarget }
      });
      cpuWorkers.push(worker);
    } catch (err) {
      console.error(`Failed to start CPU worker ${i}:`, err);
    }
  }
}

function updateCpuTarget(newTarget: number) {
  cpuTarget = Math.max(0, Math.min(100, newTarget));
  if (cpuTarget > 0) {
    if (cpuWorkers.length === 0) {
      startCpuWorkers();
    } else {
      for (const worker of cpuWorkers) {
        worker.postMessage({ type: 'update', cpuTarget });
      }
    }
  } else {
    stopCpuWorkers();
  }
}

function stopCpuWorkers() {
  for (const worker of cpuWorkers) {
    worker.postMessage({ type: 'stop' });
    worker.terminate().catch(() => {});
  }
  cpuWorkers = [];
}

// MEMORY LOAD GENERATOR
let allocatedMemoryBuffers: Buffer[] = [];

function adjustMemoryLoad(targetPercentage: number) {
  // Release previous
  allocatedMemoryBuffers = [];
  
  if (targetPercentage <= 0) return;
  
  // Set memory safety cap of 90%
  const cappedPercentage = Math.min(90, targetPercentage);
  
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  const currentPercentage = (used / total) * 100;
  
  if (currentPercentage < cappedPercentage) {
    const targetBytes = total * (cappedPercentage / 100);
    const bytesToAllocate = targetBytes - used;
    
    if (bytesToAllocate > 0) {
      const chunkSize = 15 * 1024 * 1024; // 15MB chunk size
      const chunks = Math.floor(bytesToAllocate / chunkSize);
      
      // Limit allocation size to prevent container from OOM crashing
      const maxChunks = Math.min(128, chunks); // Max ~2GB safety limit
      
      for (let i = 0; i < maxChunks; i++) {
        try {
          const buf = Buffer.alloc(chunkSize);
          buf.fill(0xAA); // Physically commit pages
          allocatedMemoryBuffers.push(buf);
        } catch (err) {
          console.error("Memory allocation failed at chunk " + i, err);
          break;
        }
      }
    }
  }
}

// DISK IO LOAD GENERATOR
let diskIoInterval: NodeJS.Timeout | null = null;
let diskIoActive = false;
let currentDiskWriteSpeed = 0; // MB/s
let currentDiskReadSpeed = 0; // MB/s

function adjustDiskIoLoad(level: 'none' | 'low' | 'medium' | 'high') {
  diskIoActive = false;
  if (diskIoInterval) clearTimeout(diskIoInterval);
  currentDiskWriteSpeed = 0;
  currentDiskReadSpeed = 0;
  
  if (level === 'none') {
    try {
      const tempFile = path.join(process.cwd(), 'disk_load_temp.dat');
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch (e) {}
    return;
  }
  
  diskIoActive = true;
  let chunkSize = 1 * 1024 * 1024;
  let intervalMs = 1000;
  
  if (level === 'low') {
    chunkSize = 3 * 1024 * 1024; // 3MB
    intervalMs = 2500; // ~1.2 MB/s
  } else if (level === 'medium') {
    chunkSize = 12 * 1024 * 1024; // 12MB
    intervalMs = 1500; // ~8 MB/s
  } else if (level === 'high') {
    chunkSize = 30 * 1024 * 1024; // 30MB
    intervalMs = 700; // ~42 MB/s
  }
  
  const tempFile = path.join(process.cwd(), 'disk_load_temp.dat');
  const writeBuffer = Buffer.alloc(chunkSize);
  writeBuffer.fill(0xBB);
  
  const runDiskIo = async () => {
    if (!diskIoActive) return;
    
    try {
      const writeStart = Date.now();
      await fs.promises.writeFile(tempFile, writeBuffer);
      const writeTime = (Date.now() - writeStart) / 1000; // sec
      
      const readStart = Date.now();
      const readBuf = await fs.promises.readFile(tempFile);
      const readTime = (Date.now() - readStart) / 1000; // sec
      
      const sizeMb = chunkSize / (1024 * 1024);
      currentDiskWriteSpeed = writeTime > 0 ? sizeMb / writeTime : sizeMb * 10;
      currentDiskReadSpeed = readTime > 0 ? sizeMb / readTime : sizeMb * 10;
      
      // Clean up readBuf reference to let GC do its job
      const len = readBuf.length;
    } catch (err) {
      console.error("Disk IO load generation failure:", err);
    } finally {
      if (diskIoActive) {
        diskIoInterval = setTimeout(runDiskIo, intervalMs);
      }
    }
  };
  
  runDiskIo();
}

// METRICS ENGINE
let lastCpuMetrics = {
  cpu: 0,
  memory: { used: 0, total: 0, free: 0, percentage: 0 },
  disk: { writeSpeed: 0, readSpeed: 0 }
};

let lastCpus = os.cpus();

function calculateCpuUsage(): number {
  const currentCpus = os.cpus();
  let totalDiff = 0;
  let idleDiff = 0;
  
  for (let i = 0; i < currentCpus.length; i++) {
    const prev = lastCpus[i]?.times;
    const curr = currentCpus[i]?.times;
    if (!prev || !curr) continue;
    
    const prevTotal = prev.user + prev.nice + prev.sys + prev.idle + prev.irq;
    const currTotal = curr.user + curr.nice + curr.sys + curr.idle + curr.irq;
    
    totalDiff += currTotal - prevTotal;
    idleDiff += curr.idle - prev.idle;
  }
  
  lastCpus = currentCpus;
  if (totalDiff === 0) return 0;
  return Math.max(0, Math.min(100, ((totalDiff - idleDiff) / totalDiff) * 100));
}

// Alert Dispatcher
async function sendAlertEmail(metric: string, value: number, threshold: number, message: string) {
  const timestamp = new Date().toISOString();
  const metricNameCn = metric === 'cpu' ? 'CPU 占用率' : metric === 'memory' ? '内存占用率' : metric === 'disk' ? '磁盘 IO 吞吐量' : '测试指标';
  const displayVal = metric === 'disk' ? `${value} MB/s` : `${value}%`;
  const displayThresh = metric === 'disk' ? `${threshold} MB/s` : `${threshold}%`;
  
  const subject = `⚠️ [服务器警报] 您的服务器资源占用超额: ${metricNameCn} 达到 ${displayVal}`;
  
  const htmlBody = `
    <div style="font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
      <div style="text-align: center; border-bottom: 2px solid #ef4444; padding-bottom: 20px; margin-bottom: 20px;">
        <span style="font-size: 26px; color: #ef4444; font-weight: bold; letter-spacing: 1px;">⚠️ 服务器资源过载警告</span>
      </div>
      <div style="padding: 10px 0; color: #1f2937;">
        <p style="font-size: 16px; margin-top: 0;">尊敬的管理员：</p>
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6;">监控系统检测到您的服务器在 <strong>${new Date().toLocaleString('zh-CN')}</strong> 触发了资源使用率限额报警规则：</p>
        
        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 30%; font-size: 14px; color: #7f1d1d; font-weight: 600; padding: 5px 0;">监控项目:</td>
              <td style="width: 70%; font-size: 14px; color: #111827; padding: 5px 0;">${metricNameCn}</td>
            </tr>
            <tr>
              <td style="font-size: 14px; color: #7f1d1d; font-weight: 600; padding: 5px 0;">当前数值:</td>
              <td style="font-size: 14px; color: #dc2626; font-weight: bold; padding: 5px 0;">${displayVal}</td>
            </tr>
            <tr>
              <td style="font-size: 14px; color: #7f1d1d; font-weight: 600; padding: 5px 0;">警报阈值:</td>
              <td style="font-size: 14px; color: #111827; padding: 5px 0;">${displayThresh}</td>
            </tr>
            <tr>
              <td style="font-size: 14px; color: #7f1d1d; font-weight: 600; padding: 5px 0; vertical-align: top;">警报详情:</td>
              <td style="font-size: 14px; color: #374151; padding: 5px 0; line-height: 1.4;">${message}</td>
            </tr>
          </table>
        </div>
        
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6;"><strong>负载模拟情况：</strong> 如果您在控制面板中设置了主动占用，当前的高负载可能是由占用器引起的。您可以通过调节占用比例来降低负荷。</p>
        <p style="font-size: 14px; color: #4b5563; line-height: 1.6;">如非人工操作，请尽快登录服务器或监控面板排查进程资源占用情况，避免由于过载导致服务宕机。</p>
      </div>
      <div style="border-top: 1px solid #f3f4f6; margin-top: 25px; padding-top: 15px; font-size: 12px; color: #9ca3af; text-align: center;">
        此邮件由【服务器资源占用监控与控制中心】自动生成，发送至配置收件箱：${alarmSettings.recipient}。<br/>
        请勿直接回复本邮件。
      </div>
    </div>
  `;

  const textBody = `【服务器资源报警通知】\n\n监控指标: ${metricNameCn}\n当前数值: ${displayVal}\n报警阈值: ${displayThresh}\n报警时间: ${new Date().toLocaleString('zh-CN')}\n报警详情: ${message}`;
  
  const emailId = "email_" + Math.random().toString(36).substr(2, 9);
  
  if (alarmSettings.smtp.host && alarmSettings.smtp.user && alarmSettings.smtp.pass) {
    try {
      const transporter = nodemailer.createTransport({
        host: alarmSettings.smtp.host,
        port: Number(alarmSettings.smtp.port),
        secure: alarmSettings.smtp.secure,
        auth: {
          user: alarmSettings.smtp.user,
          pass: alarmSettings.smtp.pass,
        },
        timeout: 6000
      } as any);

      await transporter.sendMail({
        from: `"服务器监控警报" <${alarmSettings.smtp.user}>`,
        to: alarmSettings.recipient,
        subject: subject,
        text: textBody,
        html: htmlBody,
      });

      emails.unshift({
        id: emailId,
        timestamp,
        to: alarmSettings.recipient,
        subject,
        body: htmlBody,
        status: 'sent',
        smtpLog: `Connection: Ready to connect to ${alarmSettings.smtp.host}:${alarmSettings.smtp.port}\nAuth: Attempting login...\nStatus: 250 OK. Mail accepted by SMTP server.`
      });
      console.log(`Real alarm email sent successfully to ${alarmSettings.recipient}`);
    } catch (err: any) {
      console.error(`Failed to send real email to ${alarmSettings.recipient}:`, err);
      emails.unshift({
        id: emailId,
        timestamp,
        to: alarmSettings.recipient,
        subject,
        body: htmlBody,
        status: 'failed',
        error: err.message,
        smtpLog: `Connection: Attempted connection to ${alarmSettings.smtp.host}:${alarmSettings.smtp.port}\nError: ${err.message}\nAction: Falling back to Local Simulation log.`
      });
    }
  } else {
    // Local simulation
    emails.unshift({
      id: emailId,
      timestamp,
      to: alarmSettings.recipient,
      subject,
      body: htmlBody,
      status: 'simulated',
      smtpLog: `[模拟SMTP调试模式]\n- 未检测到第三方真实SMTP凭证。\n- 邮件传输通道: 模拟中...\n- 收件人地址: ${alarmSettings.recipient}\n- 传输状态: 250 OK (在系统的“收件箱模拟器”中可立即查阅)`
    });
  }
}

function checkAlarms() {
  if (!alarmSettings.enabled) return;
  
  const now = Date.now();
  const cooldownMs = alarmSettings.cooldown * 60 * 1000;
  
  // CPU Check
  if (lastCpuMetrics.cpu > alarmSettings.cpuThreshold) {
    const lastTime = lastAlertTime['cpu'] || 0;
    if (now - lastTime > cooldownMs) {
      const alarmId = "alarm_" + Math.random().toString(36).substr(2, 9);
      const msg = `CPU 占用率达到 ${lastCpuMetrics.cpu}%，超过警告阈值 ${alarmSettings.cpuThreshold}%。`;
      alarms.unshift({
        id: alarmId,
        timestamp: new Date().toISOString(),
        metric: 'cpu',
        value: lastCpuMetrics.cpu,
        threshold: alarmSettings.cpuThreshold,
        message: msg
      });
      lastAlertTime['cpu'] = now;
      sendAlertEmail('cpu', lastCpuMetrics.cpu, alarmSettings.cpuThreshold, msg);
    }
  }
  
  // Memory Check
  if (lastCpuMetrics.memory.percentage > alarmSettings.memThreshold) {
    const lastTime = lastAlertTime['memory'] || 0;
    if (now - lastTime > cooldownMs) {
      const alarmId = "alarm_" + Math.random().toString(36).substr(2, 9);
      const msg = `系统内存占用率达到 ${lastCpuMetrics.memory.percentage}%，超过警告阈值 ${alarmSettings.memThreshold}%。`;
      alarms.unshift({
        id: alarmId,
        timestamp: new Date().toISOString(),
        metric: 'memory',
        value: lastCpuMetrics.memory.percentage,
        threshold: alarmSettings.memThreshold,
        message: msg
      });
      lastAlertTime['memory'] = now;
      sendAlertEmail('memory', lastCpuMetrics.memory.percentage, alarmSettings.memThreshold, msg);
    }
  }
  
  // Disk IO Check
  const totalDiskSpeed = lastCpuMetrics.disk.writeSpeed + lastCpuMetrics.disk.readSpeed;
  if (totalDiskSpeed > alarmSettings.diskThreshold) {
    const lastTime = lastAlertTime['disk'] || 0;
    if (now - lastTime > cooldownMs) {
      const alarmId = "alarm_" + Math.random().toString(36).substr(2, 9);
      const msg = `磁盘 IO 活跃率达到 ${totalDiskSpeed.toFixed(1)} MB/s，超过警告阈值 ${alarmSettings.diskThreshold} MB/s。`;
      alarms.unshift({
        id: alarmId,
        timestamp: new Date().toISOString(),
        metric: 'disk',
        value: totalDiskSpeed,
        threshold: alarmSettings.diskThreshold,
        message: msg
      });
      lastAlertTime['disk'] = now;
      sendAlertEmail('disk', totalDiskSpeed, alarmSettings.diskThreshold, msg);
    }
  }
}

// Background poll loops
function updateMetrics() {
  const cpuUsage = calculateCpuUsage();
  
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const memPercentage = (usedMem / totalMem) * 100;
  
  lastCpuMetrics = {
    cpu: Math.round(cpuUsage * 10) / 10,
    memory: {
      used: usedMem,
      total: totalMem,
      free: freeMem,
      percentage: Math.round(memPercentage * 10) / 10
    },
    disk: {
      writeSpeed: Math.round(currentDiskWriteSpeed * 10) / 10,
      readSpeed: Math.round(currentDiskReadSpeed * 10) / 10
    }
  };
}

// Background loops init
setInterval(updateMetrics, 1000);
setInterval(checkAlarms, 2000);

// API ROUTES
app.get("/api/status", (req, res) => {
  res.json({
    metrics: lastCpuMetrics,
    targets: {
      cpu: cpuTarget,
      memory: memoryTarget,
      disk: diskTarget
    },
    alarmSettings,
    alarms,
    emails,
    cores: os.cpus().length,
    systemInfo: {
      platform: os.platform(),
      release: os.release(),
      uptime: os.uptime(),
      arch: os.arch(),
      totalMemGb: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(2)
    }
  });
});

app.post("/api/targets", (req, res) => {
  const { cpu, memory, disk } = req.body;
  
  if (typeof cpu === 'number') {
    updateCpuTarget(cpu);
  }
  
  if (typeof memory === 'number') {
    memoryTarget = Math.max(0, Math.min(95, memory));
    adjustMemoryLoad(memoryTarget);
  }
  
  if (disk && ['none', 'low', 'medium', 'high'].includes(disk)) {
    diskTarget = disk;
    adjustDiskIoLoad(diskTarget);
  }
  
  res.json({ success: true, targets: { cpu: cpuTarget, memory: memoryTarget, disk: diskTarget } });
});

app.post("/api/alarms/settings", (req, res) => {
  const { enabled, cpuThreshold, memThreshold, diskThreshold, recipient, cooldown, smtp } = req.body;
  
  if (typeof enabled === 'boolean') alarmSettings.enabled = enabled;
  if (typeof cpuThreshold === 'number') alarmSettings.cpuThreshold = cpuThreshold;
  if (typeof memThreshold === 'number') alarmSettings.memThreshold = memThreshold;
  if (typeof diskThreshold === 'number') alarmSettings.diskThreshold = diskThreshold;
  if (typeof recipient === 'string') alarmSettings.recipient = recipient;
  if (typeof cooldown === 'number') alarmSettings.cooldown = cooldown;
  if (smtp) {
    alarmSettings.smtp = {
      host: smtp.host || "",
      port: Number(smtp.port) || 587,
      user: smtp.user || "",
      pass: smtp.pass || "",
      secure: smtp.secure || false
    };
  }
  
  res.json({ success: true, alarmSettings });
});

app.post("/api/trigger-test-alarm", async (req, res) => {
  const alarmId = "alarm_test_" + Math.random().toString(36).substr(2, 9);
  const msg = `这是一个管理员手动触发的系统测试警报。旨在验证报警引擎和邮件发送功能是否正常。`;
  
  alarms.unshift({
    id: alarmId,
    timestamp: new Date().toISOString(),
    metric: 'test',
    value: 100,
    threshold: 0,
    message: msg
  });
  
  await sendAlertEmail('test', 100, 0, msg);
  
  res.json({ success: true, message: "Test alarm triggered successfully" });
});

app.post("/api/emails/clear", (req, res) => {
  emails = [];
  alarms = [];
  res.json({ success: true });
});

// START EXPRESS + VITE INTEGRATION
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
