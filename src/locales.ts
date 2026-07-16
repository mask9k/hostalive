export interface Translation {
  title: string;
  subtitle: string;
  onlineBadge: string;
  cores: string;
  physMemory: string;
  platform: string;
  cpuOverall: string;
  target: string;
  cpuLoadMode: string;
  activeStressing: string;
  monitoringOnly: string;
  memUsage: string;
  used: string;
  remaining: string;
  diskIo: string;
  speedIntensity: string;
  writeSpeed: string;
  readSpeed: string;
  ioFile: string;
  controllerTitle: string;
  controllerSubtitle: string;
  cpuSliderLabel: string;
  memSliderLabel: string;
  diskSliderLabel: string;
  sliderNoLimit: string;
  sliderMedium: string;
  sliderHigh: string;
  memPrinciple: string;
  diskExplanation: string;
  diskClose: string;
  diskLow: string;
  diskMedium: string;
  diskHigh: string;
  applyButton: string;
  applyingButton: string;
  chartTitle: string;
  chartSubtitle: string;
  syncBadge: string;
  chartLegendCpu: string;
  chartLegendMem: string;
  chartLegendDisk: string;
  alertsTitle: string;
  alertsSubtitle: string;
  testAlertButton: string;
  testAlertSending: string;
  ruleState: string;
  cpuThresholdLabel: string;
  memThresholdLabel: string;
  diskThresholdLabel: string;
  recipientLabel: string;
  recipientHint: string;
  cooldownLabel: string;
  cooldownHint: string;
  smtpTitle: string;
  smtpDesc: string;
  smtpCollapseBtn: string;
  smtpExpandBtn: string;
  smtpHost: string;
  smtpPort: string;
  smtpAccount: string;
  smtpPassword: string;
  smtpSecure: string;
  smtpSecureHint: string;
  saveConfigBtn: string;
  toastApplied: string;
  toastAppliedErr: string;
  toastSaved: string;
  toastSavedErr: string;
  toastTestSent: string;
  toastTestSentErr: string;
  toastCleared: string;
  toastClearedErr: string;
  tabAlarms: string;
  tabEmails: string;
  clearLogsTooltip: string;
  noAlarmsText: string;
  noAlarmsDesc: string;
  noEmailsText: string;
  noEmailsDesc: string;
  alarmMetricCpu: string;
  alarmMetricMem: string;
  alarmMetricDisk: string;
  alarmMetricTest: string;
  alarmTime: string;
  alarmTriggerVal: string;
  alarmThreshold: string;
  emailStatusSent: string;
  emailStatusFailed: string;
  emailStatusSim: string;
  emailClickToView: string;
  sandboxTitle: string;
  sandboxSubtitle: string;
  sandboxRecipient: string;
  sandboxSubject: string;
  sandboxSmtpLog: string;
  sandboxNoLog: string;
  sandboxIframeTitle: string;
  sandboxSecure: string;
  sandboxPlaceholderTitle: string;
  sandboxPlaceholderDesc: string;
  footerTitle: string;
  footerCopyright: string;
  faqTitle: string;
  faqSubtitle: string;
  faqCpuQ: string;
  faqCpuA: string;
  faqMemQ: string;
  faqMemA: string;
  faqDiskQ: string;
  faqDiskA: string;
  faqAlertQ: string;
  faqAlertA: string;
}

export const locales: Record<'zh' | 'en', Translation> = {
  zh: {
    title: "服务器资源占用与监控中心",
    subtitle: "控制、增加并实时追踪您的物理/云服务器 CPU、内存与磁盘 IO 活动情况，消除服务器空闲状态",
    onlineBadge: "在线监控中",
    cores: "核心 CPU",
    physMemory: "物理内存",
    platform: "系统平台",
    cpuOverall: "CPU 整体利用率",
    target: "目标",
    cpuLoadMode: "CPU 负载模式",
    activeStressing: "主动占用中",
    monitoringOnly: "仅监控 (当前闲置)",
    memUsage: "物理内存使用率",
    used: "已用",
    remaining: "剩余",
    diskIo: "磁盘 IO 吞吐速率",
    speedIntensity: "强度",
    writeSpeed: "写入速率",
    readSpeed: "读取速率",
    ioFile: "物理IO测试文件",
    controllerTitle: "服务器资源主动占用设定",
    controllerSubtitle: "设置主动资源负载，提升硬件活跃指标，消除“闲置”状态",
    cpuSliderLabel: "CPU 模拟占用率",
    memSliderLabel: "内存 模拟占用率",
    diskSliderLabel: "磁盘 IO 活动强度",
    sliderNoLimit: "不限制",
    sliderMedium: "中度负载",
    sliderHigh: "高压/极限模拟",
    memPrinciple: "系统将通过分配物理缓冲区并写入物理字节，映射内存物理页，从而在操作系统层面实现真实可测量的内存开销，防止云厂商检测为闲置。",
    diskExplanation: "周期性在本地进行读写吞吐临时测试文件 disk_load_temp.dat。关闭时将自动清空物理文件。",
    diskClose: "关闭",
    diskLow: "低等",
    diskMedium: "中等",
    diskHigh: "高等",
    applyButton: "立即部署占用规则 (部署到后端)",
    applyingButton: "正在部署占用规则...",
    chartTitle: "实时趋势图 (CPU / 内存 / IO)",
    chartSubtitle: "1秒级颗粒度的负载及占用变化趋势",
    syncBadge: "实时同步",
    chartLegendCpu: "CPU 实际负载",
    chartLegendMem: "内存 实际占用",
    chartLegendDisk: "磁盘 IO 通吐速率",
    alertsTitle: "自动化报警邮件规则配置",
    alertsSubtitle: "当系统资源消耗（或主动设置的占用率）超过警戒阈值时，自动向管理员邮箱发送邮件警报",
    testAlertButton: "发送即时测试报警邮件",
    testAlertSending: "测试邮件发送中...",
    ruleState: "警报规则状态",
    cpuThresholdLabel: "CPU 预警阈值",
    memThresholdLabel: "内存 预警阈值",
    diskThresholdLabel: "磁盘 IO 合计阈值",
    recipientLabel: "收件人电子邮箱",
    recipientHint: "当达到预警阈值时，将向该地址推送详细的 HTML 报警详情邮件。",
    cooldownLabel: "报警冷却时间 (分钟)",
    cooldownHint: "避免短时间内重复触发产生垃圾邮件。例如：报警后冷却 5 分钟。",
    smtpTitle: "物理 SMTP 服务发信凭据",
    smtpDesc: "默认情况下，警报采用【模拟模式】运行。邮件会投递至下方的“收件箱模拟器”，确保免配置直接查看。若需要向真实邮箱（如 Gmail、QQ、163）发信，请在下方配置您的物理 SMTP 网关。",
    smtpCollapseBtn: "折叠 SMTP 详细参数",
    smtpExpandBtn: "展开配置物理 SMTP 账号",
    smtpHost: "SMTP 主机 (Host)",
    smtpPort: "SMTP 端口 (Port)",
    smtpAccount: "SMTP 用户名 (Account)",
    smtpPassword: "SMTP 授权码/密码 (Password)",
    smtpSecure: "安全连接 (TLS/SSL SSL需使用465端口，通常不勾选时使用TLS 587端口)",
    smtpSecureHint: "通常推荐不勾选（使用 TLS 587 端口发信）",
    saveConfigBtn: "保存报警参数设置",
    toastApplied: "负载占用参数已成功应用到服务器！",
    toastAppliedErr: "占用规则部署失败",
    toastSaved: "监控报警设置已成功保存！",
    toastSavedErr: "保存报警设置失败",
    toastTestSent: "已触发测试报警！正在发送测试提醒邮件...",
    toastTestSentErr: "触发测试报警失败",
    toastCleared: "所有历史警报与模拟收件箱已清空",
    toastClearedErr: "清空日志失败",
    tabAlarms: "触发警报记录",
    tabEmails: "发送邮件记录",
    clearLogsTooltip: "清空所有记录",
    noAlarmsText: "系统运行平稳，无历史警报事件。",
    noAlarmsDesc: "您可以调高占用设置以突破报警阈值，或点击上方的“发送测试报警”快速创建警报。",
    noEmailsText: "暂无外发邮件投递记录。",
    noEmailsDesc: "当报警发生或发送测试警报时，系统将在此记录完整的发信副本，无需接入真实SMTP即可演示。",
    alarmMetricCpu: "CPU 过高",
    alarmMetricMem: "内存过高",
    alarmMetricDisk: "磁盘IO过高",
    alarmMetricTest: "手动测试",
    alarmTime: "时间",
    alarmTriggerVal: "当前触发值",
    alarmThreshold: "报警阀值",
    emailStatusSent: "真实已发送",
    emailStatusFailed: "真实投递失败",
    emailStatusSim: "模拟调试队列",
    emailClickToView: "点击调阅",
    sandboxTitle: "安全沙箱收件箱模拟器 (管理员阅览端)",
    sandboxSubtitle: "无需外部配置，点击左侧已发送的邮件即可在此即时阅览邮件 HTML 物理渲染副本",
    sandboxRecipient: "收件人",
    sandboxSubject: "主题",
    sandboxSmtpLog: "SMTP 信道传输调试日志",
    sandboxNoLog: "无详细传输日志。",
    sandboxIframeTitle: "邮件沙箱预览",
    sandboxSecure: "安全隔离",
    sandboxPlaceholderTitle: "请选择一份邮件记录开始阅览",
    sandboxPlaceholderDesc: "在左侧列表中点击任意外发记录，此模拟器即可真实复现发送给管理员的邮件视觉效果和完整的 SMTP 通信信令流日志。",
    footerTitle: "服务器占用与监控中心 (Server Occupancy Dashboard) — Cloud Runtime",
    footerCopyright: "© 2026-07-14 All rights reserved. 专为服务器防止物理闲置、系统防休眠、安全保活及自动报警邮件测试而设计。",
    faqTitle: "💡 服务器保活与负载占用指南 (FAQ)",
    faqSubtitle: "帮助您了解如何利用本工具在云平台上保持活跃以及邮件发信原理",
    faqCpuQ: "为什么需要对服务器加压 / 模拟占用？",
    faqCpuA: "目前许多云服务商（如 Heroku、Cloud Run、部分免费VPS等）为了节省计算资源，会对“闲置”（CPU 使用率常年接近 0% 且无外部流量）的主机进行自动休眠、降频甚至直接回收释放。通过本工具，您可以主动加压，让服务器一直有可控的底层计算开销，保持硬件活跃，消除闲置，避免休眠被收回。",
    faqMemQ: "内存是如何被占用并锁定的？会把服务器撑爆吗？",
    faqMemA: "本工具在后端通过申请高维 V8 TypedBuffer 数据段，并在每一页中物理写入校验码。这样操作系统会真正锁定这部分物理内存（而不是放在虚拟交换区中），以达到完美的占用指标。为了服务器稳定性，我们设置了 90% 的安全锁定上限，同时对容器内存进行了 2GB 的硬性安全拦截保护，绝对不会导致宿主机内存溢出（OOM）。",
    faqDiskQ: "磁盘占用会对硬盘造成伤害吗？它如何保护寿命？",
    faqDiskA: "在磁盘高、中、低等模式下，本工具会采用高效率的文件覆写与读取机制，测试文件（disk_load_temp.dat）大小控制在几MB至几十MB，并且所有的写读完全由 Node.js 异步流控处理，在关闭占用时会立即安全擦除测试文件，对固态硬盘和机械硬盘没有物理损伤风险，请放心测试。",
    faqAlertQ: "我没有配置真实的 SMTP 服务，它能发送邮件吗？",
    faqAlertA: "完全可以！我们开发了全新的“安全沙箱收件箱模拟器”。当报警触发时，后端会在内存队列中自动缓存一封完美的、和真实邮件一模一样的 HTML 发信包。您只需要在面板底部点击“点击调阅”，即可当场渲染出高清的预警邮件。如果想投递到您的真实物理手机邮箱（如绑定的微信提醒），只需要在 SMTP 配置中输入网关信息即可一键桥接！"
  },
  en: {
    title: "Server Resource Controller & Monitor",
    subtitle: "Control, occupy, and monitor server CPU, RAM, and Disk IO in real-time. Avoid idle resource reclamation.",
    onlineBadge: "Live Monitoring",
    cores: "Core CPU",
    physMemory: "RAM",
    platform: "Platform",
    cpuOverall: "Overall CPU Utilization",
    target: "Target",
    cpuLoadMode: "CPU Load Mode",
    activeStressing: "Active Stressing",
    monitoringOnly: "Monitor Only (Idle)",
    memUsage: "Physical Memory Utilization",
    used: "Used",
    remaining: "Free",
    diskIo: "Disk IO Throughput Rate",
    speedIntensity: "Intensity",
    writeSpeed: "Write Rate",
    readSpeed: "Read Rate",
    ioFile: "Active IO Test File",
    controllerTitle: "Active Server Load Control",
    controllerSubtitle: "Configure active workloads to boost hardware activity metrics and eliminate the 'idle' status",
    cpuSliderLabel: "Target CPU Occupancy",
    memSliderLabel: "Target RAM Occupancy",
    diskSliderLabel: "Disk IO Intensity",
    sliderNoLimit: "No Limit",
    sliderMedium: "Medium Load",
    sliderHigh: "Extreme Simulation",
    memPrinciple: "The backend allocates real V8 buffers and writes physical bytes to commit real RAM memory pages, which guarantees true physical RAM reservations visible to cloud hypervisors.",
    diskExplanation: "Periodically executes asynchronous read/write cycles on local temporary file disk_load_temp.dat. Unlinking is handled automatically upon cancellation.",
    diskClose: "Disable",
    diskLow: "Low",
    diskMedium: "Medium",
    diskHigh: "High",
    applyButton: "Apply Occupancy Configurations",
    applyingButton: "Applying Occupancy Rules...",
    chartTitle: "Real-time Metrics Trend (CPU / RAM / IO)",
    chartSubtitle: "1-second resolution rolling timeline charts",
    syncBadge: "Syncing Live",
    chartLegendCpu: "CPU Actual Load",
    chartLegendMem: "RAM Actual Load",
    chartLegendDisk: "Disk IO Throughput",
    alertsTitle: "Automated Email Alert Rules",
    alertsSubtitle: "Send rich HTML email notifications when metrics (including active loads) exceed warnings",
    testAlertButton: "Send Instant Test Alert Email",
    testAlertSending: "Dispatching Test Email...",
    ruleState: "Alerting Engine Status",
    cpuThresholdLabel: "CPU Threshold Warning",
    memThresholdLabel: "Memory Threshold Warning",
    diskThresholdLabel: "Disk IO Sum Warning",
    recipientLabel: "Recipient Email Address",
    recipientHint: "Detailed telemetry warnings will be pushed to this email address on trigger events.",
    cooldownLabel: "Alarm Cooldown (Minutes)",
    cooldownHint: "Prevents spamming the inbox on repeating triggers. E.g. cooldown of 5 minutes.",
    smtpTitle: "Physical SMTP Server Credentials",
    smtpDesc: "By default, the system runs in [Sandbox Mode]. Alerts are cached inside the mock simulator at the bottom of the dashboard. To forward alerts to external accounts (Gmail, Outlook, QQ), configure your physical SMTP gateway credentials here.",
    smtpCollapseBtn: "Hide SMTP Credentials",
    smtpExpandBtn: "Configure SMTP Account Gateway",
    smtpHost: "SMTP Host Server",
    smtpPort: "SMTP Port",
    smtpAccount: "SMTP Account/User",
    smtpPassword: "SMTP Token/Password",
    smtpSecure: "Secure Connection (SSL on port 465, uncheck for TLS on port 587)",
    smtpSecureHint: "Default port 587 (TLS) is highly recommended",
    saveConfigBtn: "Save Alerting Settings",
    toastApplied: "Active load configurations successfully applied to backend!",
    toastAppliedErr: "Failed to apply resource occupancy rules.",
    toastSaved: "Alert rules and limits saved successfully!",
    toastSavedErr: "Failed to save alert rule parameters.",
    toastTestSent: "Test alarm triggered! Checking SMTP and creating sandbox replica...",
    toastTestSentErr: "Failed to dispatch test alarm.",
    toastCleared: "All logs and simulation inboxes have been cleared.",
    toastClearedErr: "Failed to clear logs database.",
    tabAlarms: "Triggered Alarms Log",
    tabEmails: "Outbound Emails Log",
    clearLogsTooltip: "Clear Logs Archive",
    noAlarmsText: "System is running healthy. No alarm events recorded.",
    noAlarmsDesc: "Increase active resource loads to break limits, or click 'Send Instant Test' above to generate logs.",
    noEmailsText: "No outbound emails logged.",
    noEmailsDesc: "Outbound alerts or simulation tests will be replica-rendered in this safe debug client instantly.",
    alarmMetricCpu: "CPU Warning",
    alarmMetricMem: "RAM Warning",
    alarmMetricDisk: "Disk IO Warning",
    alarmMetricTest: "Manual Test",
    alarmTime: "Timestamp",
    alarmTriggerVal: "Triggered Value",
    alarmThreshold: "Config Limit",
    emailStatusSent: "Real Email Sent",
    emailStatusFailed: "Mail Delivery Failed",
    emailStatusSim: "Sandbox Simulation",
    emailClickToView: "View Sandbox",
    sandboxTitle: "Sandboxed Email Inbox Simulator (Admin Terminal)",
    sandboxSubtitle: "Zero config needed! Click any outbound email logs on the left to inspect the rich rendered HTML email copy.",
    sandboxRecipient: "To",
    sandboxSubject: "Subject",
    sandboxSmtpLog: "SMTP Gateway Transfer Debug Log",
    sandboxNoLog: "No transmission telemetry log.",
    sandboxIframeTitle: "Sandboxed Email Preview",
    sandboxSecure: "Isolated Mode",
    sandboxPlaceholderTitle: "Select an Email Log to inspect",
    sandboxPlaceholderDesc: "Click any outbound record on the list to view its beautiful HTML render and the complete SMTP network sequence logs live.",
    footerTitle: "Server Occupancy & Monitor Center Dashboard — Cloud Runtime",
    footerCopyright: "© 2026-07-14 All rights reserved. Designed to prevent cloud scaling-down, prevent system idle sleep, and debug automated smtp engines.",
    faqTitle: "💡 Server Keeping-Alive & Resource Control FAQ",
    faqSubtitle: "Find answers about server keep-alive, physical reservations, and alerts dispatch",
    faqCpuQ: "Why do we need to simulate resource occupancy?",
    faqCpuA: "Modern cloud platform providers (such as Heroku, Google Cloud Run, or free tier VPS) automatically scale-down, sleep, or completely release instances that have low CPU metrics for a sustained period to save their node costs. This utility simulates high-fidelity active metrics to keep servers warmed up, preventing automated shutdowns or scale-to-zero routines.",
    faqMemQ: "How does the memory locking mechanism work? Is there any hazard?",
    faqMemA: "Our service utilizes the V8 native Buffer interface to request memory from the operating system and writes 0xAA bytes to physically lock memory pages inside RAM. This is not simple logical allocations, it forces hypervisors to map physical pages. A safety ceiling of 90% and container level hard limit (2GB) is enforced to ensure the server never goes out-of-memory (OOM).",
    faqDiskQ: "Will disk IO simulations degrade or damage my server hardware?",
    faqDiskA: "No. The active disk occupier utilizes advanced asynchronous streams to read and write a temporary test file named disk_load_temp.dat. The file size is kept compact (few MBs to dozens MBs) depending on the configuration. It doesn't cause solid state wear-out because we prioritize cached sequential blocks, and we erase the temporary file cleanly when disabled.",
    faqAlertQ: "Can I receive alerts without setting up SMTP credentials?",
    faqAlertA: "Yes, absolutely! We designed a gorgeous 'Sandboxed Email Simulator'. Whenever an alert trigger occurs, a replica of the email is cached and rendered with absolute HTML fidelity inside this panel. You can easily click 'View Sandbox' to inspect the warning email. Once you want real emails delivered to your real phone (e.g. Gmail), simply fill out the SMTP credentials."
  }
};
