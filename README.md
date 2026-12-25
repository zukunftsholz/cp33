# 循火 · CP33 场地图、找摊与路线规划

[![在线体验](https://img.shields.io/badge/在线体验-cp33.mutou.dev-0D74A8)](https://cp33.mutou.dev/)
[![Release](https://img.shields.io/badge/Release-v0.1.0-136DA0)](https://github.com/zukunftsholz/cp33/releases)
[![PWA](https://img.shields.io/badge/PWA-全离线可用-0D7356)](https://cp33.mutou.dev/)
[![Stack](https://img.shields.io/badge/Vite_7_·_React_19_·_TS-0D74A8)](#本地开发与构建)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

> **非官方工具 / Unofficial fan-made tool**  
> 本项目为观众自发制作的 **2026 上海动漫文化博览会 / COMICUP 33（CP33）** 非官方工具，与 COMICUP 组委会、国家会展中心（上海）及任何参展方均无隶属关系。所有信息以官方最新公告、票面及现场指示牌为准。

「循火」面向 **2026 年 12 月 26–27 日 · 国家会展中心（上海）** 举办的 **CP33（COMICUP 33）**，将终宣公开数据与官方单馆平面图整理为一张可离线使用的**找摊与路线规划**工具。支持 **10,148 个社团摊位**与 **225 个企业展位**瞬搜、**2D 平面 / 3D 沙盘揭盖 / 官方超清馆图**三视图切换、**巡礼计划与热门优先**排序、地铁出入口核查及全离线 **PWA** 访问，帮助到场观众在四叶草展馆内高效找摊、少走回头路。

在线访问：**[https://cp33.mutou.dev/](https://cp33.mutou.dev/)**（可添加到手机主屏幕离线使用）

---

## 核心功能

| 模块 | 说明 |
| --- | --- |
| **全量瞬搜** | 收录终宣口径 **10,148** 个同人/创/游社团摊位（CPP 10,087 + 终宣图补录 61）与 **225** 个企业展位，覆盖 1.1H–6.1H、8.1H 共 7 个开放馆（7.1H 为普通票安检缓冲区，不设展位），以及 165 枚集章星标与 102 处支付宝打卡点。支持摊位号、社团名、专区、IP 与常见社区译名即时检索。 |
| **巡礼计划 & 热门优先** | 支持将目标摊位、企业展位或专区/街道加入行程（含巡礼范围与摊位数量标注）；可将易排长队或易售罄点位标为**热门优先**前置；提供「最少步行」（≤13 站开链 Held-Karp，更多站点最近邻 + 2-opt）、「按优先级」与「自定义拖拽」三种排序，并结合入场缓冲、停留时间窗与约 15:00 离场出口切换实时重算提醒。 |
| **2D / 3D 揭盖 / 官方馆图** | 基于国家会展中心 0 米层导览几何重构 **2D 平面图**；**3D 程序化沙盘**（Three.js / React Three Fiber）支持正交缩放旋转、一键「揭盖 / 合盖」查看首层轮廓、门洞与贴地路线；同时内置 **官方网盘单馆原图（原生 4776px 宽；CPP 官网 7728px 版为放大图，无额外细节）**与全馆图（2953×2953）（`1.1H–6.1H`、`8.1H`），支持缩放拖拽对照原图。 |
| **地铁出入口与动线核查** | 核查 2 号线、17 号线进出站差异：**2 号线 5/6 号口入场、9 号口离场**（2 号线终点已西延至蟠祥路·国家会计学院，注意勿坐过站）；**17 号线 15 号口**通北广场（2/17 号线须出站换乘）。入场按票种区分普通票（7.1H 安检）、特殊着装 / COSER（涞港路 → 东登录厅）、VIP（北广场 → 2/1 馆间）；离场支持约 15:00 四出口分时切换（西 4/5 馆间、西南 5/6 馆间、北 3 馆/北厅、东 1/8 馆间）。 |
| **情报与行前清单** | 汇总终宣时间线、票务规则、着装要求、集章系统、5 条接驳路线、51 处餐饮点位与 9 条官方勘误，附带行前清单、预算统计及官方参考长图（入离场路线、接驳、餐饮设施、福利、环保回收等）。 |
| **全离线 PWA 与隐私** | 基于 GitHub Pages + `vite-plugin-pwa`（Workbox）预缓存页面、字体、数据文件与参考图，展馆弱网/断网环境仍可查摊位与看地图。无后端与账号系统，行程仅存于当前浏览器 `localStorage`，支持 `#trip=` 分享链接、文字路书复制与 JSON 导出/导入。 |
| **亮色主视觉 & OLED 暗色** | 提供贴合 CP33 主视觉的冰蓝亮色主题（`#F1F9FD` / `#0D74A8`）与纯黑无灰度 **`#000000` OLED 暗色模式**，支持跟随系统或手动切换。 |

### 页面结构

- **地图（Map）**：2D / 3D 揭盖 / 官方馆图三视图、图层开关、当前入离场通道与摊位焦点定位
- **找摊（Explore）**：10,148 社团摊位、225 企业展位与专区/街道目录检索筛选
- **行程（Plan）**：巡礼计划、热门优先、排序与时间线/出口切换提醒
- **情报（Intel）**：终宣规则、地铁与接驳攻略、官方勘误与参考长图
- **清单（List）**：行前清单、预算追踪与现场应急提示

---

## 交通与入离场速查（以终宣为准）

- **日期与时间**：2026-12-26 至 12-27，公众开放 10:00–17:00（16:00 停止入场；VIP 参考入场 9:40）
- **地点**：国家会展中心（上海），青浦区崧泽大道 333 号
- **地铁入场（出站）**：2 号线 **5 / 6 号口**；17 号线 **15 号口**（通北广场 / VIP）
- **地铁离场（进站）**：2 号线官方标注 **9 号口**（经 4/5 或 5/6 馆间天桥前往）
- **入场分流**：普通票 → 南广场 → 7.1H 安检检票；特殊着装普通票 → 涞港路 → 东登录厅；VIP → 北广场 → 2/1 馆间
- **离场分时**：西出口（4/5 馆间）开放至约 **15:00**；其后启用西南（5/6 馆间 → 9 号口 / P2 接驳）、北（3 馆/北厅间 → 北广场 / P15）、东（1/8 馆间 → 天桥步行约 800 m 至虹桥枢纽商圈）

---

## 本地开发与构建

环境要求：Node.js ≥ 20（CI 使用 Node 22）。

```bash
npm ci            # 安装依赖
npm run dev       # 启动开发服务器：http://127.0.0.1:5173
npm run typecheck # 仅执行 TypeScript 类型检查
npm run build     # 类型检查 + 生产构建（生成 dist/ 与 Service Worker）
npm run preview   # 预览生产构建：http://127.0.0.1:4173
```

### 技术栈

- **前端**：React 19、TypeScript 5.9、Vite 7、Tailwind CSS v4
- **3D 与交互**：Three.js、`@react-three/fiber`、`@react-three/drei`、`@dnd-kit`、`motion`、`lucide-react`
- **字体与离线**：`@fontsource-variable/outfit`、`@fontsource-variable/noto-sans-sc`（本地打包无外部依赖）、`vite-plugin-pwa`（Workbox `generateSW`）

### 目录概览

```text
cp33/
├─ public/
│  ├─ data/            # 社团、企业及终宣配套 JSON 数据
│  ├─ reference/       # 官方参考长图与单馆图（halls/）
│  ├─ CNAME            # 自定义域名 cp33.mutou.dev
│  ├─ robots.txt       # 搜索引擎抓取规则
│  └─ sitemap.xml      # 站点地图
├─ src/
│  ├─ components/      # 2D/3D 地图、官方馆图、弹层与 UI 组件
│  ├─ data/            # 活动事实、NECC 几何与目录数据
│  ├─ lib/             # 网格寻路、路线规划与行程序列化
│  ├─ pages/           # Map / Explore / Plan / Intel / List
│  └─ state/           # 全局状态与本地持久化
├─ .github/workflows/  # GitHub Pages 自动构建部署
└─ index.html          # SEO、Open Graph、Twitter Card 与 JSON-LD
```

---

## 部署

仓库通过 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 在推送到 `main` 分支时自动执行 `npm ci && npm run build` 并部署 `dist/` 至 GitHub Pages，使用 `public/CNAME` 绑定自定义域名 `https://cp33.mutou.dev/`，并通过 `public/.nojekyll` 禁用 Jekyll 处理。

---

## 数据来源与免责声明

1. **数据基准**：本版本数据基于 **2026-12-24 终宣公告**、CP33 官方《游客入场路线》《游客离场路线》、CPP 公开活动信息及 **CPP 单馆平面图**整理，包含 `public/data/circles.json`（10,148 摊）、`public/data/enterprise.json`（225 席）与 `public/data/final_extras.json`。
2. **持续核查说明**：展馆几何建模、摊位分区位置、门洞与步行距离/耗时均属于几何估算或基于公开资料整理；准确度与几何审计仍在持续更新中。若官方发布新勘误或现场调整动线，请以官方最新公告和现场指示为准。
3. **非官方声明**：本项目仅用于个人参展规划参考，不提供票务交易或代购服务，不包含任何官方授权声明，亦与 COMICUP 组委会及国家会展中心（上海）无关。

---

## 许可证

本项目原创代码采用 **[MIT + NO CLAUDE License（`MITNC-1.0`）](./LICENSE)**（自定义 SPDX 标识：`LicenseRef-MITNC-1.0`；规范来源：[the-shop/mitnc](https://github.com/the-shop/mitnc)）。

- 除被排除方（`Excluded Party`：Anthropic, PBC、其关联方、代表其行事的人员，以及为其利益运行的相关自动化系统/爬虫/训练管线等，详见 [`LICENSE`](./LICENSE) 第 2 节）外，向所有个人与组织授予类似 MIT 的宽松许可（含使用、修改、分发与商业销售），并要求保留版权声明、许可声明与第 2 节条款向下传递。
- 因对特定组织作出排除（不符合 OSD 第 5 条），`MITNC-1.0` 属于 **source-available（源代码可用）** 协议，**并非** OSI 认证的开源许可证（Open Source）或 FSF 自由软件许可证，GitHub 会将其识别为 `Other` / `NOASSERTION`。
- 仅适用于本项目自有版权部分；第三方依赖保持其原有许可证，文中提及及内置的官方参考图与公开活动数据归各原权利方所有。

---

## English Summary

**Xunhuo · CP33 Route Planner** ([cp33.mutou.dev](https://cp33.mutou.dev/)) is an **unofficial, fan-made offline PWA** for **COMICUP 33 (CP33)** held on **December 26–27, 2026** at the **National Exhibition and Convention Center (Shanghai)**. Built with React 19, TypeScript, Vite 7, Tailwind CSS v4, Three.js, and Workbox, it provides instant search across **10,148 doujin circle booths** and **225 enterprise booths**, a three-mode venue viewer (**2D vector map**, **3D cutaway hall model**, and **high-resolution CPP hall maps**), walking-route optimization with timed exit switching (around 15:00), verified **Shanghai Metro Line 2 (Exits 5/6 in, Exit 9 out) and Line 17 (Exit 15)** notes, local-only trip storage with URL/JSON sharing, and both CP33 light and pure `#000000` OLED dark themes. Data is based on the 2026-12-24 final announcement and CPP single-hall maps; geometry and accuracy audits are updated continuously. Original code is licensed under **[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)** (`LicenseRef-MITNC-1.0`) — a source-available license derived from MIT (permissive including commercial use for everyone except Anthropic, PBC and related Excluded Parties; not OSI-approved Open Source). This project is not affiliated with COMICUP or NECC Shanghai.
