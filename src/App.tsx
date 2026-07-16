import React, { useState, useEffect, useRef } from "react";
import { locales } from "./locales";
import { 
  motion, 
  AnimatePresence 
} from "motion/react";
import { 
  Server, 
  Cpu, 
  Database, 
  HardDrive, 
  Mail, 
  Bell, 
  Settings, 
  AlertTriangle, 
  Trash2, 
  Terminal, 
  RefreshCw, 
  Play, 
  CheckCircle, 
  Eye, 
  Clock, 
  Info, 
  Check, 
  X,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from "recharts";

// TypeScript Interfaces
interface Metrics {
  cpu: number;
  memory: {
    used: number;
    total: number;
    free: number;
    percentage: number;
  };
  disk: {
    writeSpeed: number;
    readSpeed: number;
  };
}

interface TargetConfig {
  cpu: number;
  memory: number;
  disk: 'none' | 'low' | 'medium' | 'high';
}

interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure: boolean;
}

interface AlarmSettings {
  enabled: boolean;
  cpuThreshold: number;
  memThreshold: number;
  diskThreshold: number;
  recipient: string;
  cooldown: number;
  smtp: SmtpSettings;
}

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

interface SystemInfo {
  platform: string;
  release: string;
  uptime: number;
  arch: string;
  totalMemGb: string;
}

interface ServerResponse {
  metrics: Metrics;
  targets: TargetConfig;
  alarmSettings: AlarmSettings;
  alarms: AlarmEvent[];
  emails: EmailLog[];
  cores: number;
  systemInfo: SystemInfo;
}

interface ChartDataPoint {
  time: string;
  cpu: number;
  cpuTarget: number;
  memory: number;
  memoryTarget: number;
  diskIo: number;
}

export default function App() {
  // Language state (default to 'zh', can switch to 'en')
  const [lang, setLang] = useState<'zh' | 'en'>(() => {
    const saved = localStorage.getItem('server_monitor_lang');
    return (saved === 'en' || saved === 'zh') ? saved : 'zh';
  });

  const t = locales[lang];

  const handleLanguageChange = (newLang: 'zh' | 'en') => {
    setLang(newLang);
    localStorage.setItem('server_monitor_lang', newLang);
  };

  // Connection and Status
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cores, setCores] = useState<number>(1);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);

  // Real-Time Metrics State
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [chartHistory, setChartHistory] = useState<ChartDataPoint[]>([]);

  // Targets Input Controls
  const [targetCpu, setTargetCpu] = useState<number>(0);
  const [targetMemory, setTargetMemory] = useState<number>(0);
  const [targetDisk, setTargetDisk] = useState<'none' | 'low' | 'medium' | 'high'>('none');
  const [isApplyingTargets, setIsApplyingTargets] = useState<boolean>(false);

  // Alarm Config Form State
  const [alarmEnabled, setAlarmEnabled] = useState<boolean>(false);
  const [cpuThreshold, setCpuThreshold] = useState<number>(85);
  const [memThreshold, setMemThreshold] = useState<number>(90);
  const [diskThreshold, setDiskThreshold] = useState<number>(50);
  const [recipient, setRecipient] = useState<string>("jack18tom@gmail.com");
  const [cooldown, setCooldown] = useState<number>(5);
  const [smtpHost, setSmtpHost] = useState<string>("");
  const [smtpPort, setSmtpPort] = useState<number>(587);
  const [smtpUser, setSmtpUser] = useState<string>("");
  const [smtpPass, setSmtpPass] = useState<string>("");
  const [smtpSecure, setSmtpSecure] = useState<boolean>(false);

  // List states
  const [alarms, setAlarms] = useState<AlarmEvent[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);

  // UI state
  const [showSmtpSettings, setShowSmtpSettings] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'alarms' | 'emails'>('alarms');
  const [selectedEmail, setSelectedEmail] = useState<EmailLog | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isTestingAlarm, setIsTestingAlarm] = useState<boolean>(false);

  const fetchIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Fetch current server status
  const fetchServerStatus = async (initial: boolean = false) => {
    try {
      const response = await fetch("/api/status");
      if (!response.ok) throw new Error(lang === 'zh' ? "服务器返回状态异常" : "Server responded with abnormal status");
      
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("text/html")) {
        throw new Error("HTML_RESPONSE");
      }

      const data: ServerResponse = await response.json();

      setMetrics(data.metrics);
      setAlarms(data.alarms);
      setEmails(data.emails);
      setCores(data.cores);
      setSystemInfo(data.systemInfo);

      if (initial) {
        // Hydrate control forms
        setTargetCpu(data.targets.cpu);
        setTargetMemory(data.targets.memory);
        setTargetDisk(data.targets.disk);

        setAlarmEnabled(data.alarmSettings.enabled);
        setCpuThreshold(data.alarmSettings.cpuThreshold);
        setMemThreshold(data.alarmSettings.memThreshold);
        setDiskThreshold(data.alarmSettings.diskThreshold);
        setRecipient(data.alarmSettings.recipient);
        setCooldown(data.alarmSettings.cooldown);
        setSmtpHost(data.alarmSettings.smtp.host);
        setSmtpPort(data.alarmSettings.smtp.port);
        setSmtpUser(data.alarmSettings.smtp.user);
        setSmtpPass(data.alarmSettings.smtp.pass);
        setSmtpSecure(data.alarmSettings.smtp.secure);

        setLoading(false);
      }

      // Update real-time rolling charts history
      const timeStr = new Date().toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const currentPoint: ChartDataPoint = {
        time: timeStr,
        cpu: data.metrics.cpu,
        cpuTarget: data.targets.cpu,
        memory: data.metrics.memory.percentage,
        memoryTarget: data.targets.memory,
        diskIo: data.metrics.disk.writeSpeed + data.metrics.disk.readSpeed
      };

      setChartHistory(prev => {
        const next = [...prev, currentPoint];
        if (next.length > 25) {
          next.shift();
        }
        return next;
      });

      setErrorMsg(null);
    } catch (err: any) {
      console.error("Failed to fetch server metrics:", err);
      if (err.message === "HTML_RESPONSE" || (err instanceof SyntaxError && err.message.includes("Unexpected token"))) {
        setErrorMsg(
          lang === 'zh' 
            ? "检测到浏览器 Cookie 限制或处于 Iframe 安全沙箱环境。请点击右上角「在新标签页中打开 / Open in new tab」以保证连接和控制中心正常运转。" 
            : "Cookie restrictions or standard Iframe isolation environment detected. Please click the 'Open in new tab' button in the top right corner to run and connect normally."
        );
      } else {
        setErrorMsg(lang === 'zh' ? "与监控服务器连接断开，正在尝试重连..." : "Disconnected from monitoring server. Reconnecting...");
      }
      if (initial) {
        setLoading(false);
      }
    }
  };

  // Poll server data
  useEffect(() => {
    fetchServerStatus(true);
    fetchIntervalRef.current = setInterval(() => {
      fetchServerStatus(false);
    }, 1000);

    return () => {
      if (fetchIntervalRef.current) clearInterval(fetchIntervalRef.current);
    };
  }, [lang]); // re-trigger localization formats when language changes

  // Post new occupancy targets
  const handleApplyTargets = async () => {
    setIsApplyingTargets(true);
    try {
      const response = await fetch("/api/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cpu: targetCpu,
          memory: targetMemory,
          disk: targetDisk
        })
      });
      if (!response.ok) throw new Error(t.toastAppliedErr);
      setToast({ message: t.toastApplied, type: "success" });
    } catch (err: any) {
      setToast({ message: err.message || t.toastAppliedErr, type: "error" });
    } finally {
      setIsApplyingTargets(false);
    }
  };

  // Post alarm configurations
  const handleSaveAlarmSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/alarms/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: alarmEnabled,
          cpuThreshold,
          memThreshold,
          diskThreshold,
          recipient,
          cooldown,
          smtp: {
            host: smtpHost,
            port: smtpPort,
            user: smtpUser,
            pass: smtpPass,
            secure: smtpSecure
          }
        })
      });
      if (!response.ok) throw new Error(t.toastSavedErr);
      setToast({ message: t.toastSaved, type: "success" });
    } catch (err: any) {
      setToast({ message: err.message || t.toastSavedErr, type: "error" });
    }
  };

  // Trigger test alarm immediately
  const handleTriggerTestAlarm = async () => {
    setIsTestingAlarm(true);
    try {
      const response = await fetch("/api/trigger-test-alarm", { method: "POST" });
      if (!response.ok) throw new Error(t.toastTestSentErr);
      setToast({ message: t.toastTestSent, type: "info" });
      setTimeout(() => fetchServerStatus(false), 500);
    } catch (err: any) {
      setToast({ message: err.message || t.toastTestSentErr, type: "error" });
    } finally {
      setIsTestingAlarm(false);
    }
  };

  // Clear simulated email inbox and alarm logs
  const handleClearLogs = async () => {
    try {
      const response = await fetch("/api/emails/clear", { method: "POST" });
      if (!response.ok) throw new Error(t.toastClearedErr);
      setToast({ message: t.toastCleared, type: "success" });
      setAlarms([]);
      setEmails([]);
      setSelectedEmail(null);
    } catch (err: any) {
      setToast({ message: err.message || t.toastClearedErr, type: "error" });
    }
  };

  // Format memory bytes to readable string
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Helper for status badge
  const getLoadBadgeColor = (percentage: number) => {
    if (percentage > 85) return "bg-red-100 text-red-800 border-red-200";
    if (percentage > 50) return "bg-amber-100 text-amber-800 border-amber-200";
    return "bg-emerald-100 text-emerald-800 border-emerald-200";
  };

  if (loading) {
    return (
      <div id="loader-container" className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
          className="mb-4"
        >
          <RefreshCw size={40} className="text-indigo-600" />
        </motion.div>
        <h2 className="text-lg font-medium text-slate-800">
          {lang === 'zh' ? "正在连接服务器监控中心..." : "Connecting to server monitoring center..."}
        </h2>
        <p className="text-sm text-slate-500 mt-2">
          {lang === 'zh' ? "首次加载可能需要耗时几秒钟，请稍候" : "First load may take a few seconds, please wait..."}
        </p>
      </div>
    );
  }

  return (
    <div id="main-dashboard-wrapper" className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Toast Notification Container */}
      <AnimatePresence>
        {toast && (
          <motion.div
            id="toast-notification"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm max-w-md ${
              toast.type === 'success' 
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                : toast.type === 'error' 
                ? 'bg-rose-50 text-rose-800 border-rose-200' 
                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
            }`}
          >
            {toast.type === 'success' && <CheckCircle size={18} className="text-emerald-500 shrink-0" />}
            {toast.type === 'error' && <AlertTriangle size={18} className="text-rose-500 shrink-0" />}
            {toast.type === 'info' && <Info size={18} className="text-indigo-500 shrink-0" />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Warning Banner if Connection Fails */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div 
            id="conn-error-banner"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-rose-600 text-white font-medium px-4 py-2.5 flex items-center justify-center gap-2 text-sm text-center"
          >
            <RefreshCw size={16} className="animate-spin" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header id="dashboard-header" className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-100 p-2.5 rounded-xl text-indigo-600 shadow-inner shrink-0">
              <Server size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
                {t.title}
                <span className="text-xs font-normal bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  {t.onlineBadge}
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{t.subtitle}</p>
            </div>
          </div>

          {/* Language Switcher & Core metrics badge */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Language Selector */}
            <div className="bg-slate-100 border border-slate-200 p-1 rounded-lg flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleLanguageChange('zh')}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  lang === 'zh'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                简体中文
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                English
              </button>
            </div>

            <div className="bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
              <Cpu size={14} className="text-slate-500" />
              <span className="font-semibold text-slate-700">{cores} {t.cores}</span>
            </div>
            {systemInfo && (
              <>
                <div className="bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                  <Database size={14} className="text-slate-500" />
                  <span className="font-semibold text-slate-700">{t.physMemory} {systemInfo.totalMemGb} GB</span>
                </div>
                <div className="bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg hidden lg:flex items-center gap-1.5">
                  <Clock size={14} className="text-slate-500" />
                  <span className="text-slate-700 font-medium">{t.platform}: <span className="font-semibold capitalize">{systemInfo.platform}</span> ({systemInfo.arch})</span>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="dashboard-content-container" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* SECTION 1: STATS CARDS GRID */}
        <section id="stats-grid" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* CPU Stats Card */}
          <motion.div 
            id="cpu-stat-card"
            whileHover={{ y: -2 }}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Cpu size={16} className="text-indigo-600" /> {t.cpuOverall}
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${getLoadBadgeColor(metrics?.cpu || 0)}`}>
                {t.target} {targetCpu}%
              </span>
            </div>
            
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
                {metrics ? metrics.cpu : 0}
              </span>
              <span className="text-lg font-medium text-slate-400">%</span>
            </div>

            {/* Custom load simulation bar */}
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-4">
              <motion.div 
                className={`h-full rounded-full ${
                  (metrics?.cpu || 0) > 85 ? 'bg-rose-500' : (metrics?.cpu || 0) > 50 ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                animate={{ width: `${metrics ? metrics.cpu : 0}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
            
            <div className="text-xs text-slate-500 flex items-center gap-1">
              <span className="font-medium text-slate-700">{t.cpuLoadMode}:</span>
              {targetCpu > 0 ? (
                <span className="text-indigo-600 font-semibold flex items-center gap-1">
                  <Play size={10} className="fill-indigo-600" />
                  {t.activeStressing} (Core * {cores})
                </span>
              ) : (
                <span>{t.monitoringOnly}</span>
              )}
            </div>
          </motion.div>

          {/* Memory Stats Card */}
          <motion.div 
            id="memory-stat-card"
            whileHover={{ y: -2 }}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Database size={16} className="text-teal-600" /> {t.memUsage}
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${getLoadBadgeColor(metrics?.memory.percentage || 0)}`}>
                {t.target} {targetMemory}%
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
                {metrics ? metrics.memory.percentage : 0}
              </span>
              <span className="text-lg font-medium text-slate-400">%</span>
            </div>

            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-4">
              <motion.div 
                className={`h-full rounded-full ${
                  (metrics?.memory.percentage || 0) > 85 ? 'bg-rose-500' : (metrics?.memory.percentage || 0) > 50 ? 'bg-amber-500' : 'bg-teal-600'
                }`}
                animate={{ width: `${metrics ? metrics.memory.percentage : 0}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>

            <div className="text-xs text-slate-500 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-700">{metrics ? formatBytes(metrics.memory.used) : "0B"}</span>
                <span> / {metrics ? formatBytes(metrics.memory.total) : "0B"} {t.used}</span>
              </div>
              <span className="font-semibold text-slate-500">{t.remaining} {metrics ? formatBytes(metrics.memory.free) : "0B"}</span>
            </div>
          </motion.div>

          {/* Disk IO Stats Card */}
          <motion.div 
            id="disk-stat-card"
            whileHover={{ y: -2 }}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <HardDrive size={16} className="text-amber-600" /> {t.diskIo}
              </span>
              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200 text-xs font-semibold">
                {t.speedIntensity}: <span className="capitalize">{targetDisk === 'none' ? t.diskClose : targetDisk === 'low' ? t.diskLow : targetDisk === 'medium' ? t.diskMedium : t.diskHigh}</span>
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
                {metrics ? (metrics.disk.writeSpeed + metrics.disk.readSpeed).toFixed(1) : "0.0"}
              </span>
              <span className="text-lg font-medium text-slate-400">MB/s</span>
            </div>

            {/* Split Read/Write indicator */}
            <div className="flex gap-4 mb-4">
              <div className="flex-1 bg-slate-50 p-2 rounded-lg border border-slate-100">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">{t.writeSpeed}</p>
                <p className="text-sm font-bold text-slate-700 mt-0.5">{metrics ? metrics.disk.writeSpeed.toFixed(1) : "0.0"} MB/s</p>
              </div>
              <div className="flex-1 bg-slate-50 p-2 rounded-lg border border-slate-100">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">{t.readSpeed}</p>
                <p className="text-sm font-bold text-slate-700 mt-0.5">{metrics ? metrics.disk.readSpeed.toFixed(1) : "0.0"} MB/s</p>
              </div>
            </div>

            <div className="text-xs text-slate-500 flex items-center gap-1">
              <span className="font-medium text-slate-700">{t.ioFile}:</span>
              <span>disk_load_temp.dat</span>
            </div>
          </motion.div>
        </section>

        {/* SECTION 2: CHARTS & LOAD CONTROLLER */}
        <section id="charts-and-controller" className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* LEFT: Target load controller (Form) - Occupies 1 grid column */}
          <div id="load-controller-card" className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="border-b border-slate-100 pb-4 mb-5">
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Settings size={18} className="text-indigo-600 animate-spin-slow" />
                  {t.controllerTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-1">{t.controllerSubtitle}</p>
              </div>

              {/* CPU Target Slider */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                    <Cpu size={14} className="text-indigo-600" /> {t.cpuSliderLabel}
                  </label>
                  <span className="font-bold text-indigo-600 text-sm bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-100">
                    {targetCpu}%
                  </span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="95" 
                  value={targetCpu}
                  onChange={(e) => setTargetCpu(Number(e.target.value))}
                  className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>{t.sliderNoLimit} (0%)</span>
                  <span>{t.sliderMedium} (50%)</span>
                  <span>{t.sliderHigh} (95%)</span>
                </div>
              </div>

              {/* Memory Target Slider */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                    <Database size={14} className="text-teal-600" /> {t.memSliderLabel}
                  </label>
                  <span className="font-bold text-teal-600 text-sm bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-100">
                    {targetMemory}%
                  </span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="90" 
                  value={targetMemory}
                  onChange={(e) => setTargetMemory(Number(e.target.value))}
                  className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-teal-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>{t.sliderNoLimit} (0%)</span>
                  <span>{t.sliderMedium} (45%)</span>
                  <span>{t.sliderHigh} (90%)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed bg-slate-50 border border-slate-100 p-2 rounded-lg">
                  💡 <strong>{lang === 'zh' ? "原理说明：" : "Principle:"}</strong> {t.memPrinciple}
                </p>
              </div>

              {/* Disk IO level radio buttons */}
              <div className="mb-6">
                <label className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2.5">
                  <HardDrive size={14} className="text-amber-600" /> {t.diskSliderLabel}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {['none', 'low', 'medium', 'high'].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setTargetDisk(level as any)}
                      className={`py-2 px-1 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                        targetDisk === level
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {level === 'none' ? t.diskClose : level === 'low' ? t.diskLow : level === 'medium' ? t.diskMedium : t.diskHigh}
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-slate-400 mt-2 leading-relaxed">
                  {targetDisk === 'none' && (lang === 'zh' ? "❌ 已关闭磁盘读写循环" : "❌ Disk IO loop is disabled.")}
                  {targetDisk === 'low' && (lang === 'zh' ? "📝 低速率：向 disk_load_temp.dat 每3秒读写 3MB，模拟少量应用日志。" : "📝 Low Rate: 3MB write/read cycle every 3s to simulate typical application logs.")}
                  {targetDisk === 'medium' && (lang === 'zh' ? "⚡ 中速率：每 1.5 秒高速写读 12MB，创造稳定的 IOPS 流。" : "⚡ Medium Rate: 12MB write/read cycle every 1.5s to generate stable hardware IOPS.")}
                  {targetDisk === 'high' && (lang === 'zh' ? "🔥 高速率：每 700ms 连续高频读写 30MB 临时数据，压榨通道。" : "🔥 High Rate: 30MB continuous high-frequency read/write every 700ms to stress IO lanes.")}
                </div>
              </div>
            </div>

            {/* Apply Action Button */}
            <button
              type="button"
              onClick={handleApplyTargets}
              disabled={isApplyingTargets}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 px-4 rounded-xl font-semibold text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
            >
              {isApplyingTargets ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  {t.applyingButton}
                </>
              ) : (
                <>
                  <Check size={16} />
                  {t.applyButton}
                </>
              )}
            </button>
          </div>

          {/* RIGHT: Real-time Charts - Occupies 2 grid columns */}
          <div id="real-time-charts-card" className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                <div>
                  <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                    <Terminal size={18} className="text-slate-700" />
                    {t.chartTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{t.chartSubtitle}</p>
                </div>
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse inline-block"></span>
                  {t.syncBadge}
                </span>
              </div>

              {chartHistory.length === 0 ? (
                <div className="h-72 flex items-center justify-center text-slate-400 text-sm italic">
                  {lang === 'zh' ? "等待指标采集开始..." : "Awaiting telemetry samples..."}
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorMem" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorDisk" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '11px' }}
                      />
                      <Area name={lang === 'zh' ? "CPU 占用率 (%)" : "CPU Occupancy (%)"} type="monotone" dataKey="cpu" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorCpu)" />
                      <Area name={lang === 'zh' ? "内存 使用率 (%)" : "RAM Usage (%)"} type="monotone" dataKey="memory" stroke="#14b8a6" strokeWidth={2} fillOpacity={1} fill="url(#colorMem)" />
                      <Area name={lang === 'zh' ? "磁盘 IO (MB/s)" : "Disk IO (MB/s)"} type="monotone" dataKey="diskIo" stroke="#f59e0b" strokeWidth={1.5} fillOpacity={1} fill="url(#colorDisk)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Legend indicators */}
            <div className="flex flex-wrap items-center justify-center gap-6 mt-6 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-3 h-1.5 rounded-full bg-indigo-500 inline-block"></span>
                <span>{t.chartLegendCpu} ({metrics ? metrics.cpu : 0}%)</span>
                {targetCpu > 0 && <span className="font-normal text-slate-400 text-[10px]">({t.target}: {targetCpu}%)</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-1.5 rounded-full bg-teal-500 inline-block"></span>
                <span>{t.chartLegendMem} ({metrics ? metrics.memory.percentage : 0}%)</span>
                {targetMemory > 0 && <span className="font-normal text-slate-400 text-[10px]">({t.target}: {targetMemory}%)</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-1.5 rounded-full bg-amber-500 inline-block"></span>
                <span>{t.chartLegendDisk} ({metrics ? (metrics.disk.writeSpeed + metrics.disk.readSpeed).toFixed(1) : "0.0"} MB/s)</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: ALARMS AND MAIL SERVER SETTINGS */}
        <section id="alerts-and-smtp" className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
          <div className="border-b border-slate-100 pb-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="bg-rose-50 text-rose-600 p-2 rounded-xl border border-rose-100">
                <Bell size={20} className={alarmEnabled ? "animate-bounce" : ""} />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">{t.alertsTitle}</h3>
                <p className="text-xs text-slate-500 mt-1">{t.alertsSubtitle}</p>
              </div>
            </div>
            
            {/* Test Alarm Dispatch */}
            <button
              type="button"
              onClick={handleTriggerTestAlarm}
              disabled={isTestingAlarm}
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs px-4 py-2.5 rounded-xl border border-indigo-200 transition-all flex items-center gap-2.5 shadow-sm cursor-pointer"
            >
              <Mail size={14} />
              {isTestingAlarm ? t.testAlertSending : t.testAlertButton}
            </button>
          </div>

          <form onSubmit={handleSaveAlarmSettings} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Alert Switcher & Thresholds */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-sm font-bold text-slate-800">{t.ruleState}</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={alarmEnabled}
                      onChange={(e) => setAlarmEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 flex justify-between mb-1">
                      <span>{t.cpuThresholdLabel}</span>
                      <span className="font-bold text-indigo-600">{cpuThreshold}%</span>
                    </label>
                    <input 
                      type="range" 
                      min="10" 
                      max="99" 
                      value={cpuThreshold} 
                      disabled={!alarmEnabled}
                      onChange={(e) => setCpuThreshold(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 flex justify-between mb-1">
                      <span>{t.memThresholdLabel}</span>
                      <span className="font-bold text-teal-600">{memThreshold}%</span>
                    </label>
                    <input 
                      type="range" 
                      min="10" 
                      max="99" 
                      value={memThreshold} 
                      disabled={!alarmEnabled}
                      onChange={(e) => setMemThreshold(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600 disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 flex justify-between mb-1">
                      <span>{t.diskThresholdLabel}</span>
                      <span className="font-bold text-amber-600">{diskThreshold} MB/s</span>
                    </label>
                    <input 
                      type="range" 
                      min="1" 
                      max="200" 
                      value={diskThreshold} 
                      disabled={!alarmEnabled}
                      onChange={(e) => setDiskThreshold(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>

              {/* Notification Targets */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                <span className="text-sm font-bold text-slate-800 block pb-2 border-b border-slate-200">{t.receiverSection}</span>
                
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">{t.recipientEmail}</label>
                  <input
                    type="email"
                    required
                    disabled={!alarmEnabled}
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="admin@company.com"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">{t.recipientDesc}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">{t.cooldownLabel}</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    disabled={!alarmEnabled}
                    value={cooldown}
                    onChange={(e) => setCooldown(Number(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">{t.cooldownDesc}</p>
                </div>
              </div>

              {/* SMTP configuration prompt & trigger */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 flex flex-col justify-between">
                <div>
                  <span className="text-sm font-bold text-slate-800 block pb-2 border-b border-slate-200">{t.smtpTitle}</span>
                  <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                    {lang === 'zh' ? (
                      <>默认情况下，警报将采用<strong>【模拟客户端】</strong>运行。邮件会投递至本面板的底部<strong>“收件箱模拟器”</strong>，确保免配置可直接展示。</>
                    ) : (
                      <>By default, alerts run in <strong>[Sandbox Mode]</strong>. Messages deliver to the mock inbox at the bottom of this dashboard for a zero-config experience.</>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {lang === 'zh' 
                      ? "如果您需要向真实的物理邮箱（如 QQ邮箱、163网易、Gmail）投递，可以启用真实的外部 SMTP 网关。"
                      : "If you wish to dispatch to real physical accounts (e.g. QQ, 163, Gmail), you can toggle the custom external SMTP settings below."
                    }
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSmtpSettings(!showSmtpSettings)}
                  className="w-full bg-white text-indigo-600 hover:bg-slate-100 py-2 px-3 border border-indigo-200 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm mt-3 cursor-pointer"
                >
                  <Settings size={14} />
                  {showSmtpSettings ? t.smtpCollapse : t.smtpExpand}
                  {showSmtpSettings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>
            </div>

            {/* Collapsible SMTP Options */}
            <AnimatePresence>
              {showSmtpSettings && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-4 mt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">{t.smtpHost}</label>
                      <input
                        type="text"
                        placeholder="smtp.example.com"
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">{t.smtpPort}</label>
                      <input
                        type="number"
                        placeholder="465"
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(Number(e.target.value))}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">{t.smtpUser}</label>
                      <input
                        type="text"
                        placeholder="user@example.com"
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">{t.smtpPass}</label>
                      <input
                        type="password"
                        placeholder="••••••••••••"
                        value={smtpPass}
                        onChange={(e) => setSmtpPass(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="md:col-span-4 flex items-center gap-2 mt-1">
                      <input
                        type="checkbox"
                        id="secureSmtp"
                        checked={smtpSecure}
                        onChange={(e) => setSmtpSecure(e.target.checked)}
                        className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 cursor-pointer"
                      />
                      <label htmlFor="secureSmtp" className="text-xs font-semibold text-slate-600 cursor-pointer">
                        {t.smtpSecure}
                      </label>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action buttons */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm py-2.5 px-6 rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer"
              >
                {t.saveRules}
              </button>
            </div>
          </form>
        </section>

        {/* SECTION 4: ALARMS LOG & EMAIL SIMULATOR SPLIT SECTION */}
        <section id="logs-and-simulator" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT: LOGS SWITCHER (Alarms table vs Email sender history) - 5 Grid cols */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col h-[520px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('alarms')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeTab === 'alarms' 
                      ? 'bg-indigo-600 text-white shadow-sm' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <AlertTriangle size={14} />
                  触发警报记录 ({alarms.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('emails')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeTab === 'emails' 
                      ? 'bg-indigo-600 text-white shadow-sm' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Mail size={14} />
                  发送邮件记录 ({emails.length})
                </button>
              </div>

              {/* Clear button */}
              {(alarms.length > 0 || emails.length > 0) && (
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                  title="清除所有记录"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>

            {/* TAB CONTENT: Alarms list */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
              {activeTab === 'alarms' ? (
                alarms.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs italic space-y-2 py-12">
                    <CheckCircle size={32} className="text-slate-300" />
                    <span>系统运行平稳，无历史警报事件。</span>
                    <p className="text-[10px] text-slate-400 text-center px-4 max-w-xs">您可以调高服务器占用设置以突破您配比的报警阈值，或点击上方的“发送测试警报邮件”快速创建一条警报。</p>
                  </div>
                ) : (
                  alarms.map((alarm) => (
                    <div 
                      key={alarm.id}
                      className="border border-slate-100 hover:border-slate-200 bg-slate-50 p-3 rounded-xl space-y-2 relative"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={`px-2 py-0.5 rounded-full font-bold uppercase border ${
                          alarm.metric === 'cpu' 
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-200' 
                            : alarm.metric === 'memory' 
                            ? 'bg-teal-100 text-teal-800 border-teal-200' 
                            : alarm.metric === 'disk' 
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-300'
                        }`}>
                          {alarm.metric === 'cpu' ? 'CPU 过高' : alarm.metric === 'memory' ? '内存过高' : alarm.metric === 'disk' ? '磁盘IO过高' : '手动测试'}
                        </span>
                        <span className="text-slate-400 font-medium">
                          {new Date(alarm.timestamp).toLocaleTimeString('zh-CN')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-medium">
                        {alarm.message}
                      </p>
                      <div className="text-[10px] text-slate-400 flex items-center justify-between border-t border-slate-100 pt-1.5 mt-1">
                        <span>当前触发值: {alarm.value}{alarm.metric === 'disk' ? ' MB/s' : '%'}</span>
                        <span>报警设阀: {alarm.threshold}{alarm.metric === 'disk' ? ' MB/s' : '%'}</span>
                      </div>
                    </div>
                  ))
                )
              ) : (
                /* TAB CONTENT: Emails list */
                emails.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs italic space-y-2 py-12">
                    <Mail size={32} className="text-slate-300" />
                    <span>暂无外发邮件投递记录。</span>
                    <p className="text-[10px] text-slate-400 text-center px-4">当报警发生或发送测试警报时，系统将在此记录完整的发件副本。</p>
                  </div>
                ) : (
                  emails.map((email) => (
                    <div 
                      key={email.id}
                      onClick={() => setSelectedEmail(email)}
                      className={`border p-3.5 rounded-xl cursor-pointer transition-all space-y-1.5 text-left relative ${
                        selectedEmail?.id === email.id
                          ? 'border-indigo-500 bg-indigo-50/50'
                          : 'border-slate-100 hover:border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${
                          email.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : email.status === 'failed'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : 'bg-indigo-100 text-indigo-800 border-indigo-200'
                        }`}>
                          {email.status === 'sent' ? '真实已发送' : email.status === 'failed' ? '真实投递失败' : '模拟调试队列'}
                        </span>
                        <span className="text-slate-400">
                          {new Date(email.timestamp).toLocaleTimeString('zh-CN')}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-800 truncate pr-6">{email.subject}</h4>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>收件: {email.to}</span>
                        <span className="text-indigo-600 font-bold flex items-center gap-0.5 hover:underline shrink-0">
                          <Eye size={12} /> 点击调阅
                        </span>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>
          </div>

          {/* RIGHT: EMAIL PREVIEWER & SMTP LOGS - 7 Grid cols */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col h-[520px]">
            <div className="border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Mail size={18} className="text-indigo-600" />
                安全沙箱收件箱模拟器 (管理员阅览端)
              </h3>
              <p className="text-xs text-slate-500 mt-1">无需外部配置，点击左侧已发送的邮件即可在此即时阅览邮件 HTML 物理渲染副本</p>
            </div>

            {selectedEmail ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header detail */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2 mb-3">
                  <div className="flex flex-wrap items-center justify-between text-xs gap-2">
                    <div>
                      <p className="text-slate-500">
                        <span className="font-semibold text-slate-700">收件人:</span> {selectedEmail.to}
                      </p>
                      <p className="text-slate-500 mt-1">
                        <span className="font-semibold text-slate-700">主题:</span> {selectedEmail.subject}
                      </p>
                    </div>
                    <span className="text-slate-400 text-[11px] font-mono shrink-0">
                      ID: {selectedEmail.id}
                    </span>
                  </div>

                  {/* SMTP Debug Toggle */}
                  <div className="border-t border-slate-200 pt-2 mt-2">
                    <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Terminal size={12} /> SMTP 信道传输调试日志:
                    </p>
                    <pre className="text-[10px] font-mono text-slate-600 bg-slate-100 p-2 rounded border border-slate-200 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-20">
                      {selectedEmail.smtpLog || "无详细传输日志。"}
                      {selectedEmail.error && `\n❌ 核心错误详情: ${selectedEmail.error}`}
                    </pre>
                  </div>
                </div>

                {/* HTML Iframe view */}
                <div className="flex-1 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-inner flex flex-col">
                  <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span>HTML 实时沙箱预览</span>
                    <span className="bg-indigo-100 text-indigo-800 text-[9px] px-1.5 py-0.5 rounded">
                      安全隔离
                    </span>
                  </div>
                  <iframe 
                    title="Email Render Sandboxed View"
                    srcDoc={selectedEmail.body}
                    referrerPolicy="no-referrer"
                    className="w-full flex-1 border-0 bg-slate-50"
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-sm italic border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 p-6 text-center">
                <Mail size={44} className="text-slate-300 mb-2" />
                <span className="font-bold text-slate-700 mb-1">请选择一份邮件记录开始阅览</span>
                <p className="text-xs text-slate-400 max-w-xs mt-1">
                  在左侧列表中点击任意外发记录，此模拟器即可真实复现发送给管理员的邮件视觉效果和真实的 SMTP 信令流日志。
                </p>
              </div>
            )}
          </div>

        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12 py-6 text-xs text-slate-500 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-1">
          <p className="font-semibold text-slate-700">服务器占用与监控中心 (Server Occupancy Dashboard) — Cloud Runtime</p>
          <p>© 2026-07-14 All rights reserved. 专为服务器防止物理闲置、系统防休眠及自动报警邮件测试而设计。</p>
        </div>
      </footer>
    </div>
  );
}
