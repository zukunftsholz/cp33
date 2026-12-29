import { useMemo, useState } from "react";
import {
  Award,
  BadgeCheck,
  Bus,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Clock3,
  Download,
  ExternalLink,
  Hotel,
  IdCard,
  Info,
  Map as MapIcon,
  Newspaper,
  PackageSearch,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Shirt,
  Signpost,
  Ticket,
  TrainFront,
  TriangleAlert,
  Users
} from "lucide-react"
import {
  ENTRY_RULES,
  EVENT,
  EVENT_TIMELINE,
  POST_EVENT_TIPS,
  SOURCES,
  TICKET_RULES,
  TICKETS,
  URGENT_NOTICES,
  VENUE_FACTS,
  getCountdown
} from "../data/event"
import { useApp } from "../state/AppContext";
import { assetUrl } from "../lib/assetUrl";
import { LOCAL_APP_VERSION, readAutoRefresh, refreshLocalData, writeAutoRefresh } from "../lib/cacheSync";
import { Button, Switch, cn } from "../components/ui";
import { FinalIntelSection } from "../components/FinalIntelSection";

const ENTRY_ICONS: Record<string, typeof IdCard> = {
  id: IdCard,
  clock: Clock3,
  quiz: CircleHelp,
  users: Users,
  shirt: Shirt,
  shield: ShieldCheck
};

const VENUE_ICONS: Record<string, typeof MapIcon> = {
  map: MapIcon,
  train: TrainFront,
  signpost: Signpost,
  bus: Bus,
  alert: TriangleAlert,
  hotel: Hotel
};

const NOTICE_TONE = {
  danger: {
    card: "bg-error-container text-on-error-container",
    icon: CircleAlert,
    badge: "bg-black/10 text-current"
  },
  warning: {
    card: "bg-tertiary-container text-on-tertiary-container",
    icon: TriangleAlert,
    badge: "bg-black/10 text-current"
  },
  info: {
    card: "bg-secondary-container text-on-secondary-container",
    icon: Info,
    badge: "bg-black/10 text-current"
  }
} as const;

const TIMELINE_DOT = {
  ember: "bg-primary text-on-primary",
  gold: "bg-tertiary text-on-tertiary",
  indigo: "bg-secondary text-on-secondary",
  teal: "bg-success text-on-success",
  muted: "bg-outline text-surface-lowest"
} as const;

const POST_TIP_ICONS: Record<string, typeof Search> = {
  search: Search,
  award: Award,
  download: Download
};

export default function IntelPage() {
  const { setPage, setMapMode, openMemorial, showToast } = useApp();
  const countdown = useMemo(() => getCountdown(new Date()), []);
  const [autoRefresh, setAutoRefreshState] = useState<boolean>(readAutoRefresh);
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    const res = await refreshLocalData();
    if (!res.ok) {
      setRefreshing(false);
      showToast(res.offline ? "当前离线，联网后再试" : "刷新失败，请稍后重试", { tone: "danger" });
    }
  }

  return (
    <div className="space-y-5">
      {/* 关于作者 / Bilibili */}
      <section className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[14px] bg-[#FB7299]/15 text-[#D84B76] dark:bg-[#FB7299]/20 dark:text-[#FF8EB0]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 4l3 3m5-3l-3 3" />
                <rect x="3" y="7" width="18" height="13" rx="3.5" />
                <path d="M8.5 13v2m7-2v2" />
              </svg>
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-extrabold text-on-surface">关注 @次世代木头 谢谢喵→</h2>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                Bilibili · 作者主页
              </p>
            </div>
          </div>
          <a
            href="https://b.mutou.dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="前往 Bilibili 关注作者"
            className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FB7299] px-4 text-[12.5px] font-extrabold text-white shadow-soft active:scale-[0.96] hover:opacity-92"
          >
            关注 B 站
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 闭幕归档终版横幅 */}
      <section className="hero-night rounded-[28px] p-5 shadow-[0_18px_36px_-22px_rgb(12_42_64/0.55)]">
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#FFD266]/20 px-2.5 text-[11px] font-extrabold text-[#FFE8A8] ring-1 ring-[#FFD266]/45">
              <Award className="size-3.5" aria-hidden="true" />
              v0.2.33-final · 闭幕归档终版
            </span>
            <span className="text-[11px] font-bold text-[#CDEEFF]/75">
              {countdown.detail}
            </span>
          </div>
          <div>
            <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[#EEF9FF]">
              COMICUP 33 圆满闭幕
            </h2>
            <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-[#CDEEFF]/85">
              2026.12.26–12.27 · 国家会展中心（上海）· 冬日暖阳，创作火种。全展 10,148 社团摊位、225 企业展位、219 一级分区与官方单馆原图已封存为离线数字馆藏，供展后查摊与留念。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={openMemorial}
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFD266] px-4 text-[12.5px] font-extrabold text-[#142636] shadow-soft active:scale-[0.96]"
            >
              <Award className="size-3.5" aria-hidden="true" />
              生成 CP33 纪念卡
            </button>
            <button
              type="button"
              onClick={() => setPage("explore")}
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-sky-300/14 px-3.5 text-[12.5px] font-bold text-[#EEF9FF] ring-1 ring-[#8FCFEC]/35 hover:bg-sky-300/22 active:scale-[0.96]"
            >
              <Search className="size-3.5" aria-hidden="true" />
              反查 10,148 摊位
            </button>
            <button
              type="button"
              onClick={() => {
                setMapMode("2d");
                setPage("map");
              }}
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-bold text-[#CDEEFF]/90 hover:bg-white/10 hover:text-white active:scale-[0.96]"
            >
              <MapIcon className="size-3.5" aria-hidden="true" />
              看 2D / 3D 沙盘
            </button>
          </div>
        </div>
      </section>

      {/* 展后失物招领 */}
      <section
        aria-labelledby="lost-found-heading"
        className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-tertiary-container text-on-tertiary-container">
              <PackageSearch className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="lost-found-heading" className="text-[14.5px] font-extrabold text-on-surface">
                展后失物招领
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium leading-relaxed text-on-surface-variant">
                在场馆遗失或拾获物品？前往 @COMICUP囧猫娘 官方微博查看最新失物招领公告。
              </p>
            </div>
          </div>
          <a
            href="https://m.weibo.cn/u/1843256734"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="前往 COMICUP 官方微博查看失物招领"
            className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-tertiary-container px-4 text-[12.5px] font-extrabold text-on-tertiary-container shadow-soft active:scale-[0.96] hover:opacity-92"
          >
            官方微博
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 展后实用指南 */}
      <section aria-labelledby="post-event-tips-heading" className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <h2 id="post-event-tips-heading" className="font-display text-[17px] font-extrabold tracking-[-0.02em] text-on-surface">
          展后实用指南
        </h2>
        <div className="mt-3 grid gap-2.5 @min-[480px]:grid-cols-3">
          {POST_EVENT_TIPS.map((tip) => {
            const Icon = POST_TIP_ICONS[tip.icon] ?? Info;
            return (
              <div key={tip.title} className="rounded-[20px] bg-surface-container-low p-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-[10px] bg-primary-container text-on-primary-container">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-[12.5px] font-extrabold text-on-surface">{tip.title}</h3>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-on-surface-variant">{tip.detail}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CP33 官方情报（整体默认折叠的历史归档容器） */}
      <details className="group/archive rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-primary-container text-on-primary-container">
              <Newspaper className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-on-surface">
                CP33 官方情报（历史归档）
              </h1>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                终版归档 · 展期数据核验截至 {EVENT.lastVerified} · 含公告、票务、时间线、交通与舞台集章
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
            <span className="group-open/archive:hidden">展开</span>
            <span className="hidden group-open/archive:inline">收起</span>
            <ChevronDown className="size-3.5 transition-transform duration-200 group-open/archive:rotate-180" aria-hidden="true" />
          </span>
        </summary>

        <div className="mt-4 space-y-3 border-t border-outline-variant/55 pt-4">
          {/* 展期公告归档（历史快照，默认折叠） */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
              <div className="min-w-0">
                <h2 id="urgent-heading" className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-on-surface">
                  展期公告归档（历史快照 · {URGENT_NOTICES.length}）
                </h2>
                <p className="mt-0.5 text-[11.5px] font-medium text-on-surface-variant">
                  含 12/25–12/26 天气预警、活动变更与入场红线记录，仅供回溯
                </p>
              </div>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>
        <div className="mt-3 grid gap-3">
          {URGENT_NOTICES.map((n) => {
            const tone = NOTICE_TONE[n.tone];
            const Icon = tone.icon;
            return (
              <article key={n.id} className={cn("flex flex-col rounded-[26px] p-4 sm:p-5", tone.card)}>
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-surface-lowest/45">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn("inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[10.5px] font-extrabold", tone.badge)}>
                        {n.tag}
                      </span>
                      <span className="text-[10.5px] font-bold opacity-70">{n.meta}</span>
                    </div>
                    <h3 className="mt-2 text-[16px] font-extrabold leading-snug tracking-[-0.01em]">{n.title}</h3>
                    <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed opacity-85">{n.detail}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                  <span className="truncate text-[11px] font-semibold opacity-70">{n.sourceLabel}</span>
                  <a
                    href={assetUrl(n.sourceUrl)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-black/10 px-2.5 py-1.5 text-[11px] font-extrabold underline-offset-2 hover:underline"
                  >
                    查看原文
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </details>

      {/* 主体两栏 */}
      <div className="grid gap-3">
        {/* 主栏 */}
        <div className="min-w-0 space-y-3">
          {/* 门票与入场 */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-primary-container text-on-primary-container">
                  <Ticket className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-on-surface">门票与入场</h2>
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                    单日实名 · 禁二次入场 · 12.26 / 12.27
                  </p>
                </div>
              </div>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>

            <div className="mt-4">
              <div className="grid gap-3 @min-[480px]:grid-cols-2">
                {(["regular", "vip"] as const).map((id) => {
                  const t = TICKETS[id];
                  const isVip = id === "vip";
                  return (
                    <div
                      key={id}
                      className={cn(
                        "relative overflow-hidden rounded-[26px] p-4 sm:p-5",
                        isVip
                          ? "bg-[#08253A] text-[#EEF9FF] shadow-[0_18px_36px_-20px_rgb(0_40_70/0.75)] dark:bg-[#000000] dark:shadow-[inset_0_0_0_1px_#1a658f]"
                          : "bg-surface-container-low text-on-surface shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                      )}
                    >
                      {isVip && (
                        <span className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-[#8fcfec]/22 blur-2xl" aria-hidden="true" />
                      )}
                      <div className="relative flex items-center justify-between gap-2">
                        <span className={cn("text-[13px] font-extrabold", isVip ? "text-[#F0C66F]" : "text-on-surface")}>{t.name}</span>
                        <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-extrabold", isVip ? "bg-[#001a2e] text-[#CDEEFF] ring-1 ring-[#8FCFEC]/30 dark:bg-[#000000]" : "bg-surface-container-high text-on-surface-variant")}>
                          参考入场 {t.entry}
                        </span>
                      </div>
                      <div className="relative mt-3 flex items-baseline gap-1 whitespace-nowrap">
                        <span className="font-display text-[17px] font-bold opacity-70">¥</span>
                        <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular">{t.price}</span>
                        <span className={cn("ml-1 text-[11.5px] font-semibold", isVip ? "text-[#D9F2FF]/65" : "text-on-surface-variant")}>/ 单日</span>
                      </div>
                      <ul className="relative mt-3.5 space-y-2">
                        {t.perks.map((p) => (
                          <li key={p} className="flex items-start gap-2 text-[12.5px] font-medium leading-relaxed">
                            <Check className={cn("mt-0.5 size-3.5 shrink-0", isVip ? "text-[#F0C66F]" : "text-primary")} aria-hidden="true" />
                            <span className={isVip ? "text-[#E6F7FF]/90" : "text-on-surface-variant"}>{p}</span>
                          </li>
                        ))}
                      </ul>
                      <p className={cn("relative mt-3 text-[11px] font-semibold leading-relaxed", isVip ? "text-[#B8E6FF]/60" : "text-on-surface-variant/75")}>
                        {t.note}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 grid gap-3">
                <div className="rounded-[22px] bg-primary-container/60 px-4 py-3.5 text-on-primary-container">
                  <p className="flex items-center gap-1.5 text-[12px] font-extrabold">
                    <QrCode className="size-4" aria-hidden="true" />
                    特典 / 票根领取
                  </p>
                  <p className="mt-1.5 text-[12px] font-medium leading-relaxed opacity-90">
                    <b>5.1H CPB87</b>（10:00–16:30，B 面另印 16:00 截止）：CPP 电子票随票无料 + 纪念票根。普票票根亦可于各馆咨询台领；套票周边在 <b>5.1H CPS71</b>。
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">入场核验要点</h3>
                <ul className="mt-2 grid gap-x-5 gap-y-2 @min-[480px]:grid-cols-2">
                  {TICKET_RULES.map((r) => (
                    <li key={r} className="flex items-start gap-2 text-[12px] leading-relaxed text-on-surface-variant">
                      <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>

          {/* 入场与着装 */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-secondary-container text-on-secondary-container">
                  <IdCard className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-on-surface">入场与着装规则</h2>
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                    强实名 + 人脸识别 · cos 等特殊装扮预登记
                  </p>
                </div>
              </div>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-4">
              <div className="grid gap-3 @min-[480px]:grid-cols-2">
                {ENTRY_RULES.map((rule) => {
                  const Icon = ENTRY_ICONS[rule.icon] ?? Info;
                  return (
                    <div
                      key={rule.title}
                      className="rounded-[24px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-[14px] bg-surface-lowest text-primary shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                          <Icon className="size-[18px]" aria-hidden="true" />
                        </span>
                        <h3 className="text-[13.5px] font-extrabold leading-snug text-on-surface">{rule.title}</h3>
                      </div>
                      <p className="mt-2.5 text-[12.5px] leading-relaxed text-on-surface-variant">{rule.detail}</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 flex items-start gap-2 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-[11.5px] font-medium leading-relaxed text-on-surface-variant">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                着装要求与登记流程以官方《入场着装须知》长图为准：仅限 CPP 官方 APP、小芒、奇谷米、携程购票订单可按弹窗流程登记；其他平台购票默认常服入场。
              </p>
            </div>
          </details>
        </div>

        {/* 次栏 */}
        <aside className="min-w-0 space-y-3">
          {/* 时间线 */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-surface-container-high text-on-surface-variant">
                  <CalendarDays className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-on-surface">关键时间线</h2>
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">从开票到闭幕归档 · CP33 完整时间轴</p>
                </div>
              </div>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>
            <ol className="mt-4 space-y-0">
              {EVENT_TIMELINE.map((it, idx) => (
                <li key={it.title} className="relative flex gap-3 pb-4 last:pb-0">
                  {idx < EVENT_TIMELINE.length - 1 && (
                    <span className="absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-0.5 rounded-full bg-outline-variant/70" aria-hidden="true" />
                  )}
                  <span
                    className={cn(
                      "relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-[10px] font-extrabold",
                      TIMELINE_DOT[it.tone],
                      it.status === "done" && "opacity-60"
                    )}
                  >
                    {it.date.split(".")[1] ?? it.date.slice(-2)}
                  </span>
                  <div className={cn("min-w-0 flex-1", it.status === "done" && "opacity-70")}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="whitespace-nowrap font-display text-[12px] font-extrabold tabular text-on-surface">{it.date}</span>
                      <span className="whitespace-nowrap text-[10.5px] font-bold text-on-surface-variant">{it.weekday}</span>
                      {it.status === "now" && (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-[9.5px] font-extrabold text-on-primary">进行中</span>
                      )}
                      {it.status === "done" && (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-container-high px-2 py-0.5 text-[9.5px] font-bold text-on-surface-variant">已发生</span>
                      )}
                    </div>
                    <h3 className="mt-1 text-[13px] font-extrabold leading-snug text-on-surface">{it.title}</h3>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-on-surface-variant">{it.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </details>

          {/* 场馆与交通 */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-surface-container-high text-on-surface-variant">
                  <TrainFront className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-on-surface">场馆与交通</h2>
                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">{EVENT.address}</p>
                </div>
              </div>
              <ChevronDown className="size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-4">
              <div className="space-y-3">
                {VENUE_FACTS.map((f) => {
                  const Icon = VENUE_ICONS[f.icon] ?? MapIcon;
                  return (
                    <div key={f.title} className="flex items-start gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-[12px] bg-surface-container-high text-on-surface-variant">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[12.5px] font-extrabold text-on-surface">{f.title}</h3>
                        <p className="mt-0.5 text-[11.8px] leading-relaxed text-on-surface-variant">{f.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    { label: "入场路线", src: "reference/cp33-official-entry.webp" },
                    { label: "离场路线", src: "reference/cp33-official-exit.webp" },
                    { label: "接驳专线", src: "reference/cp33-shuttle.webp" },
                    { label: "餐饮与设施", src: "reference/cp33-facilities-food.webp" }
                  ] as const
                ).map((img) => (
                  <a
                    key={img.src}
                    href={assetUrl(img.src)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group relative overflow-hidden rounded-[14px] bg-surface-container ring-1 ring-outline-variant/60"
                  >
                    <img
                      src={assetUrl(img.src)}
                      alt={`CP33 官方图：${img.label}`}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 whitespace-nowrap bg-gradient-to-t from-black/75 via-black/40 to-transparent px-2.5 pb-1.5 pt-4 text-[11.5px] font-extrabold text-white">
                      <span className="truncate">{img.label}</span>
                      <ExternalLink className="size-3 shrink-0 opacity-90" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="tonal" size="sm" leadingIcon={<MapIcon />} onClick={() => setPage("map")}>
                  打开 2D / 3D 地图
                </Button>
              </div>
            </div>
          </details>

          {/* 来源 */}
          <details className="group/item rounded-[22px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-extrabold text-on-surface [&::-webkit-details-marker]:hidden">
              <BadgeCheck className="size-4 text-primary" aria-hidden="true" />
              情报来源（{SOURCES.length}）
              <ChevronDown className="ml-auto size-4 text-on-surface-variant transition-transform duration-200 group-open/item:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="mt-3 space-y-2">
              {SOURCES.map((s) => (
                <li key={s.id}>
                  <a
                    href={assetUrl(s.url)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-start justify-between gap-2 text-[12.5px] font-bold leading-snug text-on-surface hover:text-primary"
                  >
                    <span>
                      {s.label}
                      <span className="font-medium text-on-surface-variant"> · {s.publisher} · {s.date}</span>
                    </span>
                    <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </aside>
      </div>

      {/* 终宣扩展情报：舞台日程 / 集章 / 接驳 */}
      <FinalIntelSection />
        </div>
      </details>

      {/* 本地数据与离线缓存更新 */}
      <section className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-extrabold text-on-surface">本地数据与更新</h2>
            <p className="mt-0.5 text-[11.5px] text-on-surface-variant">
              当前版本 <b className="tabular text-on-surface">v{LOCAL_APP_VERSION}</b>（闭幕归档终版）· 展期数据已封存，离线永久可用，刷新保留本地行程与清单。
            </p>
          </div>
          <Button
            size="sm"
            variant="tonal"
            loading={refreshing}
            leadingIcon={<RefreshCw />}
            onClick={() => void handleRefresh()}
          >
            {refreshing ? "刷新中…" : "立即刷新数据"}
          </Button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-outline-variant/50 pt-3">
          <span className="text-[12.5px] font-bold text-on-surface">联网时自动检查新数据</span>
          <Switch
            checked={autoRefresh}
            onChange={(v) => {
              setAutoRefreshState(v);
              writeAutoRefresh(v);
              showToast(v ? "已开启联网自动检查更新" : "已关闭自动检查更新");
            }}
            label="联网时自动检查新数据"
          />
        </div>
      </section>

      {/* 网页端 GitHub 开源信息 */}
      <section className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[14px] bg-surface-container-high text-on-surface">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-extrabold text-on-surface">GitHub 开源仓库</h2>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                zukunftsholz/cp33 · MITNC-1.0（源代码可用）
              </p>
            </div>
          </div>
          <a
            href="https://github.com/zukunftsholz/cp33"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="前往 GitHub 查看项目源代码"
            className="state-layer inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-container-high px-4 text-[12.5px] font-extrabold text-on-surface hover:bg-primary-container hover:text-on-primary-container"
          >
            GitHub
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-on-surface-variant/75">
        循火为非官方工具，当前为 <b>v0.2.33-final 闭幕归档终版</b>，已封存 CP33 终宣全部 17 图、官方单馆图、10,148 同人摊位 + 225 企业展位索引与参展须知（展期数据核验截至 {EVENT.lastVerified}；含 12/25–12/26 官方微博更新）。步行耗时与馆内坐标为估算，仅供展后查摊与留念。
      </p>
    </div>
  );
}
