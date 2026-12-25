import { useMemo, type ReactNode } from "react";
import {
  Compass,
  Flame,
  ListChecks,
  Map,
  Monitor,
  Moon,
  Newspaper,
  Plus,
  Route,
  Search,
  Share2,
  Sun,
  WifiOff
} from "lucide-react";
import { EVENT, getCountdown } from "../data/event";
import { useApp, type ThemePref } from "../state/AppContext";
import type { PageId } from "../types";
import { BrandLockup, BrandMark } from "./Brand";
import { Kbd, cn } from "./ui";

const NAV: Array<{ id: PageId; label: string; hint: string; icon: typeof Route }> = [
  { id: "plan", label: "行程", hint: "路线与时间线", icon: Route },
  { id: "map", label: "地图", hint: "2D / 3D / 官方馆图", icon: Map },
  { id: "explore", label: "找摊", hint: "10,148 摊 · 225 企业", icon: Compass },
  { id: "intel", label: "情报", hint: "日程、餐饮与接驳", icon: Newspaper },
  { id: "list", label: "清单", hint: "预算与行前准备", icon: ListChecks }
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    page,
    setPage,
    trip,
    plan,
    themePref,
    setThemePref,
    resolvedTheme,
    setCommandOpen,
    openShare,
    openAdd,
    optimizing
  } = useApp();

  const countdown = useMemo(() => getCountdown(new Date()), []);
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const shortcut = isMac ? "⌘K" : "Ctrl K";
  const pendingWarnings = plan.warnings.filter((w) => w.severity !== "info").length;

  const badgeFor = (id: PageId): string | null => {
    if (id === "plan") return trip.stops.length > 0 ? String(trip.stops.length) : null;
    if (id === "explore") return String(plan.scheduled.length + plan.unplaced.length) || null;
    if (id === "map") return null;
    if (id === "intel") return "!";
    if (id === "list") return null;
    return null;
  };

  function NavButton({
    item,
    variant
  }: {
    item: (typeof NAV)[number];
    variant: "rail" | "bar";
  }) {
    const active = page === item.id;
    const Icon = item.icon;
    const badge = badgeFor(item.id);
    if (variant === "rail") {
      return (
        <button
          type="button"
          onClick={() => setPage(item.id)}
          aria-current={active ? "page" : undefined}
          className={cn(
            "state-layer group flex w-full items-center gap-3 rounded-full px-3 py-2.5 text-left transition-colors duration-200",
            active
              ? "bg-secondary-container text-on-secondary-container"
              : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
          )}
        >
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full transition-colors",
              active ? "bg-surface-lowest text-on-secondary-container shadow-soft" : "bg-transparent group-hover:bg-surface-lowest/60"
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-bold leading-tight">{item.label}</span>
            <span className={cn("mt-0.5 block truncate text-[11px] font-medium leading-tight", active ? "opacity-75" : "opacity-70")}>
              {item.hint}
            </span>
          </span>
          {badge && (
            <span
              className={cn(
                "tabular grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[10.5px] font-extrabold",
                item.id === "intel"
                  ? "bg-error text-on-error"
                  : active
                    ? "bg-surface-lowest text-on-secondary-container"
                    : "bg-surface-container-high text-on-surface-variant"
              )}
              aria-label={
                item.id === "plan"
                  ? `${trip.stops.length} 个停靠点`
                  : item.id === "intel"
                    ? "有需关注的情报"
                    : `${badge} 个已选`
              }
            >
              {badge}
            </span>
          )}
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setPage(item.id)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold transition-colors duration-200",
          active ? "text-on-secondary-container" : "text-on-surface-variant"
        )}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 h-8 w-[60px] rounded-full bg-secondary-container transition-all duration-300 ease-[var(--ease-spring)]"
          />
        )}
        <span className="relative z-10 grid h-8 w-[60px] place-items-center">
          <Icon className="size-[22px]" aria-hidden="true" />
          {badge && (
            <span
              className={cn(
                "tabular absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-extrabold leading-none",
                item.id === "intel" ? "bg-error text-on-error" : "bg-primary text-on-primary"
              )}
            >
              {badge}
            </span>
          )}
        </span>
        <span className="relative z-10 leading-none">{item.label}</span>
      </button>
    );
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-on-primary"
      >
        跳到主要内容
      </a>

      {/* 桌面侧边栏 */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-outline-variant/55 bg-surface/80 px-4 pb-4 pt-5 backdrop-blur-2xl lg:flex">
        <button
          type="button"
          onClick={() => setPage("plan")}
          className="rounded-2xl px-1 py-1 text-left transition-transform duration-200 active:scale-[0.98]"
          aria-label="循火 CP33 · 返回行程页"
        >
          <BrandLockup />
        </button>

        <div className="hero-night mt-5 rounded-[26px] p-4 shadow-[0_18px_40px_-22px_rgb(12_42_64/0.55)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8fcfec]">
                {countdown.label}
              </p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-display text-[38px] font-extrabold leading-none tracking-tight text-[#eef9ff] tabular">
                  {countdown.big}
                </span>
                {countdown.phase === "before" && (
                  <span className="text-[13px] font-bold text-[#f0c66f]">天</span>
                )}
              </div>
            </div>
            <span className="grid size-10 place-items-center rounded-2xl bg-sky-300/12 text-[#f0c66f] ring-1 ring-[#8fcfec]/28 dark:bg-[#001829]">
              <Flame className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-[11.5px] font-semibold leading-relaxed text-[#d9f2ff]/85">
            {EVENT.dates} · 国家会展中心（上海）
          </p>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/12 pt-2.5 text-[10.5px] font-semibold text-[#cdeeff]/75">
            <span>{EVENT.theme}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-300/12 px-2 py-1 text-[#f0c66f] dark:bg-[#001829] dark:ring-1 dark:ring-[#f0c66f]/30">
              <WifiOff className="size-3" aria-hidden="true" />
              支持离线
            </span>
          </div>
        </div>

        <nav aria-label="主导航" className="mt-4 flex flex-col gap-1.5">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} variant="rail" />
          ))}
        </nav>

        <div className="mt-auto space-y-3 pt-4">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="state-layer flex h-11 w-full items-center gap-2.5 rounded-full bg-surface-container-low px-3.5 text-left text-[12.5px] font-semibold text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">搜索展位、专区或操作…</span>
            <Kbd>{shortcut}</Kbd>
          </button>

          <div className="rounded-[22px] bg-surface-container-low p-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold text-on-surface">外观</span>
              <div className="flex items-center gap-0.5 rounded-full bg-surface-container-high p-0.5" role="group" aria-label="外观主题">
                {(
                  [
                    ["system", "跟随系统", Monitor],
                    ["light", "浅色", Sun],
                    ["dark", "深色", Moon]
                  ] as Array<[ThemePref, string, typeof Sun]>
                ).map(([pref, label, Icon]) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setThemePref(pref)}
                    aria-pressed={themePref === pref}
                    aria-label={label}
                    title={label}
                    className={cn(
                      "grid size-7 place-items-center rounded-full transition-colors duration-200",
                      themePref === pref
                        ? "bg-surface-lowest text-primary shadow-soft"
                        : "text-on-surface-variant hover:text-on-surface"
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2.5 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-on-surface-variant">
              <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", pendingWarnings ? "bg-tertiary" : "bg-success")} aria-hidden="true" />
              <p>
                终宣数据 {EVENT.lastVerified}
                <br />
                10,148 摊 · 225 企业 · 7 馆官方馆图
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* 移动端顶栏 */}
      <header className="no-print glass-strong safe-top sticky top-0 z-40 border-b border-outline-variant/50 lg:hidden">
        <div className="flex h-[58px] items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => setPage("plan")}
            className="flex min-w-0 items-center gap-2 rounded-2xl py-1 pr-2 text-left active:scale-[0.98]"
            aria-label="循火 CP33 · 返回行程页"
          >
            <BrandMark size={36} />
            <span className="flex items-baseline gap-1">
              <span className="font-display text-[20px] font-extrabold leading-none tracking-tight text-on-surface">循火</span>
              <span className="font-display text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">CP33</span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="搜索展位、专区或操作"
              className="state-layer grid size-10 place-items-center rounded-full text-on-surface-variant"
            >
              <Search className="size-[20px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setThemePref(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label={resolvedTheme === "dark" ? "切换到浅色外观" : "切换到深色外观"}
              className="state-layer grid size-10 place-items-center rounded-full text-on-surface-variant"
            >
              {resolvedTheme === "dark" ? <Sun className="size-[20px]" aria-hidden="true" /> : <Moon className="size-[20px]" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={openShare}
              aria-label="分享与导出行程"
              className="state-layer grid size-10 place-items-center rounded-full text-on-surface-variant"
            >
              <Share2 className="size-[19px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* 主内容 */}
      <div className="lg:pl-[264px]">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1500px] px-4 pb-[calc(112px+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {/* 移动端 FAB：仅在发现页显示，避免遮挡行程卡片 */}
      {page === "explore" && (
        <button
          type="button"
          onClick={openAdd}
          aria-label="添加自定义地点"
          className="no-print state-layer m3e-shape-morph m3e-morph-lg fixed bottom-[calc(86px+env(safe-area-inset-bottom))] right-4 z-50 inline-flex h-14 items-center justify-center gap-2 rounded-[16px] bg-primary px-4 text-on-primary shadow-[0_14px_28px_-10px_color-mix(in_oklab,var(--md-primary)_62%,transparent)] active:scale-[0.95] lg:hidden"
        >
          <Plus className="size-6" aria-hidden="true" />
          <span className="text-[13.5px] font-extrabold">添加</span>
        </button>
      )}

      {/* 桌面 FAB */}
      {(page === "plan" || page === "explore") && (
        <button
          type="button"
          onClick={openAdd}
          aria-label="添加自定义地点"
          className="no-print state-layer m3e-shape-morph m3e-morph-lg fixed bottom-7 right-7 z-40 hidden h-14 items-center justify-center gap-2 rounded-[16px] bg-primary px-5 text-on-primary shadow-[0_16px_32px_-12px_color-mix(in_oklab,var(--md-primary)_62%,transparent)] hover:-translate-y-0.5 hover:rounded-[24px] active:scale-[0.95] lg:inline-flex"
        >
          <Plus className="size-5" aria-hidden="true" />
          <span className="text-[14px] font-extrabold">添加地点</span>
        </button>
      )}

      {/* 移动端底部导航 */}
      <nav
        aria-label="主导航"
        className="no-print glass-strong safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant/55 lg:hidden"
      >
        <div className="grid h-[68px] grid-cols-5">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} variant="bar" />
          ))}
        </div>
      </nav>

      {/* 优化时的顶部细进度条 */}
      {optimizing && (
        <div className="no-print pointer-events-none fixed inset-x-0 top-0 z-[120] h-1 overflow-hidden bg-primary/15" role="progressbar" aria-label="正在优化路线">
          <div className="h-full w-1/2 animate-[shimmer_1s_linear_infinite] bg-primary" style={{ backgroundSize: "200% 100%" }} />
        </div>
      )}

    </div>
  );
}
