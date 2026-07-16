# Server Resource Controller / 服务器资源占用与监控中心

[English](#english) | [简体中文](#简体中文)

---

## English

A professional full-stack web application designed for real-time server resource monitoring (CPU, RAM, Disk IO) and active resource occupancy control. It allows system administrators to simulate load on physical or cloud servers to prevent "idle" state reclamation, test threshold limits, and trigger automated alerts when metrics are exceeded.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61dafb.svg)](https://react.dev/)
[![Express](https://img.shields.io/badge/Backend-Express%20%2B%20TypeScript-lightgrey.svg)](https://expressjs.com/)
[![TailwindCSS](https://img.shields.io/badge/Styling-Tailwind%20v4-38bdf8.svg)](https://tailwindcss.com/)

### 🌟 Key Features

*   **Real-Time Monitoring Dashboard**: High-granularity (1-second intervals) interactive charts tracking CPU, Memory, and Disk IO.
*   **Active Load Generation (Occupancy Control)**:
    *   **CPU Stressing**: Multi-core worker-thread loops simulating stable, custom CPU workloads (0% to 95%).
    *   **Memory Allocator**: Real buffer allocations with physical memory page writes to reserve memory (0% to 90%).
    *   **Disk IO Spiker**: Continuous, timed read-write cycles using local temporary files with custom speed options (Low, Medium, High).
*   **Automated Alerting Engine**:
    *   Configure threshold boundaries for all three key metrics.
    *   Supports **SMTP Authenticated Email Dispatch** (for real-world alerts to Gmail, Outlook, QQ, 163, etc.).
    *   Includes a **Simulated Inbox Terminal** built into the dashboard for previewing email alerts without complex credentials.
*   **System Telemetry Info**: Displays underlying platform details (OS, Arch, cores count, free memory).
*   **Polished Responsive Design**: Aesthetic dashboard styling utilizing standard display typography (Inter, Space Grotesk) and custom layout animations.

---

### ⚙️ Installation & Deployment

#### Prerequisites
*   [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended)
*   npm or yarn

#### 1. Clone & Install Dependencies
```bash
git clone https://github.com/yourusername/server-resource-controller.git
cd server-resource-controller
npm install
```

#### 2. Configure Environment Variables
Copy `.env.example` to `.env` and adjust variables if needed:
```bash
cp .env.example .env
```
*   `GEMINI_API_KEY`: Required only for custom AI integrations.
*   `APP_URL`: Public hosted endpoint URL (for self-referential alerts).

#### 3. Run Development Server
Spins up the Express full-stack environment on port `3000`:
```bash
npm run dev
```

#### 4. Build & Start in Production
Compiles Vite client bundle to `dist/`, bundles the backend TypeScript server using `esbuild` into a single CommonJS file (`dist/server.cjs`), and boots up:
```bash
npm run build
npm start
```

---

### 🧠 How It Works (The Mechanisms)

1.  **CPU Occupancy**: Leverages Node.js `worker_threads` (aligned to your core count) performing precise active load cycles (spinning math operations for `X` ms per 100ms cycle) to hold target usages without locking up the server event loop.
2.  **Memory Occupancy**: Allocates physical `Buffer` segments of 15MB chunks and fills them dynamically using `Buffer.fill()`. Filling ensures that the operating system commits physical memory pages rather than lazily swapping them.
3.  **Disk IO Occupancy**: Periodically performs high-speed asynchronous read-write operations against `disk_load_temp.dat` inside the workspace root, reporting instantaneous read/write speeds in MB/s.

---

---

## 简体中文

一款专为系统管理员、测试人员及运维开发的服务器资源实时监控与主动占用控制器（Full-Stack Full Control）。支持实时追踪 CPU、内存与磁盘 IO 的健康状况，并能自定义目标占用比例，让物理服务器或云主机看起来处于活跃运行状态，从而避免因空闲被云服务商回收，同时支持在超过预设阈值时自动通过真实 SMTP 服务器或本地内置模拟器投递报警邮件。

### 🌟 核心功能

*   **实时仪表盘监控**: 1秒级采样，以极高精度渲染 CPU 核心、物理内存使用率、磁盘瞬时 IO 写入/读取速率的折线趋势。
*   **主动负载占用（非闲置模拟）**:
    *   **CPU 压力分配**: 智能调用 Node.js `worker_threads` 多线程在各核心并行运算，精准模拟 0% - 95% 的自定义 CPU 算力负载。
    *   **物理内存锁定**: 动态申请物理内存 Buffer 数据段并填充 `0xAA` 校验码，强迫操作系统真正分配对应空间的物理内存页。
    *   **磁盘高频 IO 吞吐**: 创建磁盘临时测试文件进行读写循环，提供“低、中、高”三种强度控制（最高可达 45MB/s 以上）。
*   **自动化多级邮件预警**:
    *   独立设置 CPU、内存、磁盘 IO 的红色警告线及冷却周期。
    *   支持**真实 SMTP 发信服务网关**（QQ邮箱、网易邮箱、Gmail等内置支持）。
    *   提供**内置可视化信箱模拟终端**，无需配置任何第三方邮箱即可实时捕捉、排查及渲染完整的报警 HTML 详情信。
*   **系统遥测与宿主信息**: 提供底层宿主平台环境（操作系统、内核版本、核心数、物理大小、架构等）。
*   **极简精致的设计语言**: 使用优美的字体组合 (Inter, JetBrains Mono) 配合流畅入场动效、微悬停反馈，实现高品质的运维仪表盘。

---

### ⚙️ 部署与运行

#### 环境要求
*   [Node.js](https://nodejs.org/) (建议版本 v18.0.0 及以上)
*   npm 包管理器

#### 1. 下载并安装依赖
```bash
git clone https://github.com/yourusername/server-resource-controller.git
cd server-resource-controller
npm install
```

#### 2. 配置环境变量
复制配置文件样本并命名为 `.env`：
```bash
cp .env.example .env
```
*   `GEMINI_API_KEY`: 如需后续集成 AI 功能，可配置对应的 API KEY。
*   `APP_URL`: 当前服务的公网暴露地址。

#### 3. 运行开发环境
一键启动 Express + Vite 联合开发服务器，绑定 `3000` 端口：
```bash
npm run dev
```

#### 4. 生产打包与运行
将前端 React App 编译为静态文件输出至 `dist/`，同时使用 `esbuild` 将后端 TypeScript 主机服务一键打包成单文件 `dist/server.cjs` 并运行：
```bash
npm run build
npm start
```

---

### 🧠 技术内幕

1.  **CPU 主动加压**: 采用多核心工作线程。每 100ms 为一个循环周期，工作线程根据用户设定的占用百分比进行“忙碌逻辑运算”与“挂起休眠”的高频交替，不会阻塞 Node 本身的单线程事件循环。
2.  **真实物理内存申请**: 为防止虚拟内存在空闲时被系统页交换（Swap Out），控制器每次按 15MB 的单元块开辟 Buffer 并灌入物理字节。这会在系统资源清单中创建真实、持久、无法被压缩的内存开销。
3.  **磁盘 IO 吞吐**: 高频调取 `fs.promises.writeFile` 和 `fs.promises.readFile` 吞吐临时测试文件。关闭磁盘占用时，系统会自动将物理临时文件进行清空，不遗留无用垃圾数据。

---

### 📄 开源许可证

本项目基于 [Apache-2.0 License](LICENSE) 协议开源。
