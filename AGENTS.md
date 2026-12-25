# AGENTS.md

本项目为「循火 · CP33 参展路线规划」（Vite + React 19 + Tailwind CSS 4 + TypeScript），同时支持普通 GitHub Pages PWA 部署与 Bilibili Toy 专包构建。

## 常用命令

- 类型检查：`npm run typecheck`
- 常规 PWA 构建（输出 `dist/`）：`npm run build`
- Bilibili Toy 专包构建（PowerShell，输出 `dist-toy/`）：
  ```powershell
  $env:BUILD_TARGET="toy"; npx vite build; Remove-Item env:BUILD_TARGET
  ```
- 提交/发布前务必确保 `npm run typecheck` 与 `npm run build` 均通过。

## Bilibili Toy 专包安全区规避规则（强制）

依据官方 Toy JS SDK 安全区规范（`https://www.bilibili.com/toy/publish/sdk#safe-area`）：

1. **禁止自行估算安全区**：在 Bilibili App 内 Toy 为全屏展示（顶部状态栏、右上角胶囊导航按钮、底部互动条会压住页面边缘）。**不得**用 `window.innerHeight` 或直接使用 CSS `env(safe-area-inset-*)` 自行估算；必须读取 `window.toy.getContainerState().safeArea` 并通过 `window.toy.onContainerChange(listener)` 持续跟进变化（单位为 **CSS px**，包含 `top / right / bottom / left`，无需再除 `devicePixelRatio`）。
2. **右上角胶囊已计入 `safeArea.top`**：按 `--safe-top` 留白即可避开右上角胶囊按钮，不要重复额外硬编码右上角顶部避让。
3. **统一使用 `--safe-*` CSS 变量**：
   - 项目在 `:root` 中定义 `--safe-top / --safe-right / --safe-bottom / --safe-left`（普通 Web / PWA 默认回退到 `env(safe-area-inset-*, 0px)`）。
   - Toy 构建时（`__IS_TOY__ === true`），由 `vite.config.ts` 注入 `<script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>`，并在 `src/lib/toySafeArea.ts` 的 `initToySafeArea()` 中探测 `isSupport("getContainerState")` / `isSupport("onContainerChange")`，命中后给 `<html>` 设置 `data-toy-sdk="1"` 并写入 `--toy-safe-{top,right,bottom,left}`。
   - `html[data-toy-sdk="1"]` 会将 `--safe-*` 切换为 SDK 返回的 `--toy-safe-*`。
   - **新增或修改任何贴边固定元素（顶栏、浮层、底部抽屉、FAB、Toast、地图控件）时，一律使用 `.safe-top` / `.safe-bottom` / `.safe-x` 或 `var(--safe-top)` / `var(--safe-bottom)` / `var(--safe-left)` / `var(--safe-right)`，禁止直接写死 `env(safe-area-inset-*)`。**
4. **生命周期与兼容**：
   - 仅在 Bilibili App 容器内可用；Web 端 Toy 调用容器能力会抛出 `unsupported`，必须先通过 `toy.isSupport(...)` 探测并做好 `try/catch` 回退。
   - `onContainerChange` 同步返回取消函数，卸载时需调用取消监听。
   - `safeArea` 在沉浸态下反映状态栏/导航栏占用，非沉浸态下通常为 `0`；旋转、沉浸态或尺寸变化会改变该值，不能只在首屏读一次。
5. **打包与压缩约定**：
   - Toy 构建会自动用空桩替换 `virtual:pwa-register`，不生成 `sw.js` / `workbox-*.js` / `manifest.webmanifest`。
   - 打包上传 Toy 的 `.zip` 时需剔除 Pages 专属文件（`CNAME`、`.nojekyll`、`robots.txt`、`sitemap.xml`），确保 `index.html` 位于压缩包根目录、总包体 ≤ 50 MB，且压缩包内路径使用 **POSIX 正斜杠 `/`**（避免 PowerShell `Compress-Archive` 写入反斜杠导致解压失败）。
   - Toy 平台审核禁止跳转到外部网站（`<a target="_blank">` 外链、`window.open` 等会被拦截）；涉及 B站站内跳转时应优先使用 `toy.navigate(...)`。

## 常设分支约定

- **`main`**：GitHub Pages / PWA 主分支，保留完整外链与自动部署（push 即触发 Pages）。
- **`toy`**：Bilibili Toy 专包常设分支，在 `main` 基础上叠加 Toy 审核合规改造（`src/lib/toyLinks.ts`、`src/components/InAppImageModal.tsx`）：
  - B 站作者主页使用 `toy.navigate({ type: "space", id: "262859" })`；
  - 本地官方参考图通过应用内弹窗预览（`openInAppImage`），不再 `target="_blank"` 打开新标签；
  - 情报（Intel）页在作者署名卡片（「关注 @次世代木头 谢谢喵→」）下方增加一张额外说明卡片，提示 **Bilibili Toy 版可能无法实现循火完整特性**（功能差异以实际为准）；仅 Toy 构建（`__IS_TOY__`）显示；
  - 外部来源 / AllCPP / 微博等链接一律改为复制链接 + Toast 提示，**严禁保留任何 `<a target="_blank">` 或 `window.open(...)`**。
- **远端存放约定（方案 2：`refs/builds/toy`）**：
  - 为避免 GitHub 首页持续弹出将 `toy` 合并进 `main` 的 “Compare & pull request” 提示，**禁止推送 `refs/heads/toy`**，统一推送至自定义非分支 ref `refs/builds/toy`：
    ```powershell
    git push origin toy:refs/builds/toy
    ```
  - 在新设备或重新克隆后恢复本地 `toy` 分支：
    ```powershell
    git fetch origin refs/builds/toy:toy
    ```
  - 日常同步与构建流程：在 `main` 开发并发布 Pages 后，执行：
    ```powershell
    git checkout toy; git merge main
    $env:BUILD_TARGET="toy"; npx vite build; Remove-Item env:BUILD_TARGET
    git push origin toy:refs/builds/toy
    ```
    随后剔除 Pages 专属文件并使用 POSIX 正斜杠 `/` 压缩 `dist-toy/` 内容上传。
