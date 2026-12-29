<div align="center">

<img src="./public/icon-512.png" width="88" height="88" alt="循火 · CP33 Logo" />

# 循火 · CP33 场地图、找摊与路线规划

**面向 2026 年 12 月 26–27 日 · 国家会展中心（上海）COMICUP 33 的全离线找摊与动线规划工具**

[![在线体验](https://img.shields.io/badge/在线体验-cp33.mutou.dev-0D74A8?style=flat-square)](https://cp33.mutou.dev/)
[![Release](https://img.shields.io/badge/Release-v0.2.33--final-136DA0?style=flat-square)](https://github.com/zukunftsholz/cp33/releases/tag/v0.2.33-final)
[![PWA](https://img.shields.io/badge/PWA-全离线可用-0D7356?style=flat-square)](https://cp33.mutou.dev/)
[![Bilibili Toy](https://img.shields.io/badge/Bilibili_Toy-专包支持-FB7299?style=flat-square)](#本地开发与构建)
[![Stack](https://img.shields.io/badge/React_19_·_Vite_7_·_Three.js-0D74A8?style=flat-square)](#技术栈)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg?style=flat-square)](./LICENSE)

[在线体验](https://cp33.mutou.dev/) · [界面预览](#界面预览) · [核心能力](#核心能力) · [交通速查](#交通与入离场速查) · [本地开发](#本地开发与构建) · [English Summary](#english-summary)

<br />

<img src="docs/images/showcase-map-light.png" width="100%" alt="循火 CP33 桌面端亮色 2D 全景与示例路线规划" />

</div>

> [!NOTE]
> **闭幕归档终版（`v0.2.33-final`）**  
> COMICUP 33（2026.12.26–12.27）已圆满闭幕。本版本将全展 **10,148** 同人摊位、**225** 企业展位、**219** 一级分区及官方单馆原图封存为**离线数字馆藏**，并新增展后**站点「已逛」打卡**与纯本地 Canvas **CP33 参展纪念回执 PNG 长图 / 战报文字**生成能力。

> [!IMPORTANT]
> **非官方工具 / Unofficial fan-made tool**  
> 本项目为观众自发制作的 **2026 上海动漫文化博览会 / COMICUP 33（CP33）** 非官方参展规划工具，与 COMICUP 组委会、国家会展中心（上海）及任何参展方均无隶属关系。所有信息以官方最新公告、票面及现场指示牌为准。

> [!TIP]
> **展馆弱网/断网也能查摊**：打开 **[cp33.mutou.dev](https://cp33.mutou.dev/)** 后点击浏览器「添加到主屏幕 / 安装应用」，即可离线缓存全量摊位索引、地图几何、字体与核心参考图，展馆信号不佳时依然秒开可用。

---

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/showcase-3d-dark.png" alt="OLED 暗色模式与 3D 沙盘揭盖" />
      <br />
      <strong>3D 揭盖沙盘 · OLED 纯黑暗色</strong>
      <br />
      <sub>Three.js 正交沙盘一键揭盖查看内部摊位块、门洞编号与贴地路线</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/showcase-explore-zoom.png" alt="找摊巡礼与 45° 摊位块放大" />
      <br />
      <strong>巡礼分类与 45° 摊位区块</strong>
      <br />
      <sub>支持「全部 / 专区 / 街道 / 企划」筛选，放大清晰查看同人区块与无所属分隔</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/images/showcase-mobile-pair.png" width="90%" alt="移动端亮暗双色适配" />
      <br />
      <strong>移动端亮 / 暗双色适配</strong>
      <br />
      <sub>单行图层切换栏、可拖拽底部抽屉，支持 CP33 冰蓝亮色与 #000000 OLED 暗色</sub>
    </td>
  </tr>
</table>

---

## 核心能力

| 模块 | 数据与亮点 |
| --- | --- |
| **全量瞬搜 & 「中译中」双向检索** | 收录终宣口径 **10,148** 个同人/创/游社团摊位（CPP 10,087 + 终宣图补录 61）与 **225** 个企业展位，覆盖 `1.1H–6.1H`、`8.1H` 共 7 个开放馆（`7.1H` 为普通票安检缓冲区），含官方馆图标注 **165 枚集章星标 ★**（应用内标注 173 处）与 **103 处支付宝「碰一下」**（102 个同人点 + 5.1H CPB73）。内置官方《专区街道汇总》原图及社区常见代称双向别名表（如 `蝴蝶蓝的世界 ↔ 全职高手`、`帝江号 ↔ 终末地`、`百年老店热腾腾 ↔ 任天街`、`蓝色彼岸花 ↔ 鬼灭之刃`、`粳米种植园 ↔ 京阿尼` 等），支持全角半角归一化与数字前缀摊位号（`1A01 → 壹A01`）。 |
| **专区 / 街道 / 企划精细分级** | 将全展 **606 条**原始分区归纳为 **219 个一级同人分区**（非重叠 45° 正交多边形，无所属摊位保持中性分隔底色），并在「巡礼」列表中精准标注与筛选 **专区 / 街道 / 特别企划**（已合并 `lukejamie星酒街道 → 卡普空综合专区`、`三角洲行动 → 电子游戏衍生`、`欧美联盟 → 欧美`）。 |
| **巡礼计划 & 热门优先** | 支持将目标摊位、企业展位或整条专区/街道加入行程（自动估算停留 15–60 分钟），可将易排长队/易售罄点位标为**热门优先**前置；提供「最少步行」（≤13 站开链 Held-Karp，更多站点最近邻 + 2-opt）、「按优先级」与「自定义拖拽」三种排序。已收录 12/25 官方新增三大专区集章：罗德岛（1.1H 壹G15）、苏丹的游戏（4.1H 肆S85）、记忆管理局（3H 叁A/叁Q 集章摊位）。 |
| **10,373 摊位 100% 室内避障寻路** | `indoorNav.ts` 基于真实摊位占位块构建室内可见性图，通过自动化可达性校验脚本确保全展 **10,373 个摊位 100% 连通可达**；支持 **最早 6:00 提前排队到场**、停留时间窗与约 **15:00** 四出口分时切换重算。 |
| **2D / 3D 揭盖 / 官方原图** | 2D 矢量导览图、3D 程序化沙盘（Three.js / React Three Fiber，一键揭盖/合盖与旋转）以及 **官方网盘单馆原图**（原生 4776px 宽；CPP 官网 7728px 版为放大图）与全馆总览图（2953×2953），支持缩放拖拽对照；未缓存单馆图离线时提供友好占位提示。 |
| **地铁出入口与情报清单** | 核查 2 号线、17 号线进出站差异，汇总终宣时间线、票务规则、着装要求、集章系统、5 条接驳路线、51 处餐饮点位与 11 条官方勘误，附带行前清单、预算统计及官方参考长图。 |
| **隐私优先 & 离线安全** | 无后端与账号系统，行程仅存于本地 `localStorage`；支持 `#trip=` 分享链接（已有行程时弹出**替换 / 合并 / 取消**确认并提供撤销）、文字路书复制与 JSON 导入/导出；更新数据时先校验再切换缓存，避免弱网销毁离线包。 |
| **双端构建（PWA + Bilibili Toy）** | `main` 分支部署 GitHub Pages 全离线 PWA；`toy` 分支（远端存放在 `refs/builds/toy`）为 **Bilibili Toy 零外链专包**，集成 Toy JS SDK 安全区动态避让（`--safe-*` 变量）与应用内图片弹窗预览。 |

### 页面结构

- **地图（Map）**：2D / 3D 揭盖 / 官方馆图三视图、图层开关、入离场动线与摊位焦点卡片
- **找摊（Explore）**：社团 / 巡礼（专区·街道·企划）/ 企业 / 精选四分页瞬搜与一键加入行程
- **行程（Plan）**：停靠顺序、热门优先、排序模式、6:00 起早到排队设定与时间窗冲突提醒
- **情报（Intel）**：终宣规则、地铁与接驳攻略、官方勘误、作者信息与参考长图
- **清单（List）**：行前准备清单、预算汇总进度与现场应急提示

---

## 交通与入离场速查

| 项目 | 终宣口径 |
| --- | --- |
| **日期与时间** | 2026-12-26 至 12-27，公众开放 **10:00–17:00**（16:00 停止入场；VIP 参考入场 9:40） |
| **场馆地点** | 国家会展中心（上海），青浦区崧泽大道 333 号 |
| **地铁入场（出站）** | 2 号线 **5 / 6 号口**（注意终点已西延至蟠祥路·国家会计学院，勿坐过站）；17 号线 **15 号口**（通北广场 / VIP；2/17 号线须出站换乘，未列入官方连续计费名单，建议在虹桥火车站站内换乘） |
| **地铁离场（进站）** | 2 号线官方标注 **9 号口**（经 4/5 或 5/6 馆间天桥前往） |
| **入场分流** | 普通票 → 南广场 → `7.1H` 安检检票；特殊着装 / COSER → 涞港路 → 东登录厅；VIP → 北广场 → 2/1 馆间 |
| **离场分时** | 西出口（4/5 馆间）开放至约 **15:00**；其后启用西南（5/6 馆间 → 9 号口 / P2 接驳）、北（3 馆/北厅间 → 北广场 / P15）、东（1/8 馆间 → 天桥步行约 800 m 至虹桥枢纽商圈）；散场接驳专线 **15:00–19:00**（P2 15:00 起 / 北广场 16:00 起） |

---

## 本地开发与构建

环境要求：Node.js ≥ 20（CI 使用 Node 22）。

```bash
npm ci            # 安装依赖
npm run dev       # 启动开发服务器：http://127.0.0.1:5173
npm run typecheck # 仅执行 TypeScript 类型检查
npm run build     # 类型检查 + 常规 PWA 生产构建（输出 dist/ 与 Service Worker）
npm run preview   # 预览生产构建：http://127.0.0.1:4173
```

**Bilibili Toy 专包构建（PowerShell，在 `toy` 分支执行）：**

```powershell
$env:BUILD_TARGET="toy"; npx vite build; Remove-Item env:BUILD_TARGET
```

### 技术栈

- **前端核心**：React 19、TypeScript 5.9、Vite 7、Tailwind CSS v4
- **3D 与交互**：Three.js、`@react-three/fiber`、`@react-three/drei`、`@dnd-kit`、`motion`、`lucide-react`
- **字体与离线**：`@fontsource-variable/outfit`、`@fontsource-variable/noto-sans-sc`（本地打包无外部依赖）、`vite-plugin-pwa`（Workbox `generateSW`，按需缓存 3D chunk）

### 目录概览

```text
cp33/
├─ docs/images/        # README 实机展示配图（不进入构建包体）
├─ public/
│  ├─ data/            # 社团、企业、一级分区、摊位块及终宣配套 JSON 数据
│  ├─ reference/       # 官方参考长图与单馆图（halls/）
│  ├─ CNAME            # 自定义域名 cp33.mutou.dev
│  ├─ robots.txt       # 搜索引擎抓取规则
│  └─ sitemap.xml      # 站点地图
├─ scripts/            # 45° 分区多边形重建 (rebuild_zones.py) 与全量室内寻路校验
├─ src/
│  ├─ components/      # 2D/3D 地图、官方馆图、分享确认、错误边界与 UI 组件
│  ├─ data/            # 活动事实、NECC 几何与精选目录数据
│  ├─ lib/             # 室内外寻路、路线规划、双向别名搜索与缓存同步
│  ├─ pages/           # Explore / Plan / Intel / List
│  └─ state/           # 全局状态与本地持久化
├─ .github/workflows/  # GitHub Pages 自动构建部署
└─ index.html          # SEO、Open Graph、Twitter Card 与 JSON-LD
```

---

## 部署

- **GitHub Pages**：[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 在推送到 `main` 分支时自动执行 `npm ci && npm run build` 并部署 `dist/` 至 `https://cp33.mutou.dev/`。
- **Bilibili Toy 专包**：常设分支 `toy` 仅推送至自定义非分支 ref `refs/builds/toy`（详见 [`AGENTS.md`](./AGENTS.md)），打包时剔除 Pages 专属文件并使用 POSIX 正斜杠 `/`。

---

## 数据来源与免责声明

1. **数据基准**：本版本数据基于 **2026-12-24 终宣公告**、CP33 官方《游客入场路线》《游客离场路线》《专区街道汇总》、CPP 公开活动信息及官方单馆平面图整理，并持续核验至 **2026-12-26**（纳入 12/25 三大专区集章、设施餐饮与 CPP 电子地图公告，以及 12/26 00:39《野火梦游》线下放映取消公告），包含 `circles.json`（10,148 摊）、`enterprise.json`（225 席）、`primary_zones.json`（219 一级分区）、`booth_blocks.json` 与 `final_extras.json`。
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

**Xunhuo · CP33 Route Planner** ([cp33.mutou.dev](https://cp33.mutou.dev/), latest release **`v0.2.33-final`** — Post-Closing Archive Edition) is an **unofficial, fan-made offline PWA** for **COMICUP 33 (CP33)** held on **December 26–27, 2026** at the **National Exhibition and Convention Center (Shanghai)**. Built with React 19, TypeScript, Vite 7, Tailwind CSS v4, Three.js, and Workbox, it provides:

- **Instant search with bidirectional community-codename ("中译中") aliases** across **10,148 doujin circle booths**, **225 enterprise booths**, **165 official-map stamp stars** (173 tagged in app data), and **103 Alipay NFC check-in points** (102 circle points + 5H CPB73).
- **Clean zone / street / special-project hierarchy**: **606 raw zones & streets** grouped into **219 non-overlapping 45° rectilinear primary zones**, with unzoned booths kept visually neutral.
- **Three-mode venue viewer**: **2D vector map**, **3D cutaway hall model**, and **official high-res single-hall maps** with offline fallback placeholders.
- **100% connected indoor obstacle-avoiding navigation** across all 10,373 booths, walking-route optimization (Held-Karp / nearest-neighbor + 2-opt), **6:00 AM early-queue support**, and timed exit switching (around 15:00).
- **Privacy-first offline storage & dual distribution**: local-only `localStorage`, `#trip=` share links with replace/merge confirmation and undo, CP33 ice-blue light & pure `#000000` OLED dark themes, plus a zero-external-link **Bilibili Toy** build target (`refs/builds/toy`) with dynamic SDK safe-area handling.

Original code is licensed under **[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)** (`LicenseRef-MITNC-1.0`) — a source-available license derived from MIT (not OSI-approved Open Source). This project is not affiliated with COMICUP or NECC Shanghai.
