import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Bus,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Clock3,
  Compass,
  ExternalLink,
  Gift,
  Hotel,
  IdCard,
  Info,
  Map as MapIcon,
  Package,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Shirt,
  Signpost,
  Sparkles,
  Stamp,
  Ticket,
  TrainFront,
  TriangleAlert,
  Users
} from "lucide-react";
import {
  ALL_TICKET_TIERS,
  CORPORATE_HIGHLIGHTS,
  ENTRY_RULES,
  EVENT,
  EVENT_TIMELINE,
  FAQS,
  SERVICE_FACTS,
  SOURCES,
  SPECIAL_HIGHLIGHTS,
  TICKET_RULES,
  TICKETS,
  URGENT_NOTICES,
  VENUE_FACTS,
  getCountdown
} from "../data/event";
import { useApp } from "../state/AppContext";
import { assetUrl } from "../lib/assetUrl";
import { LOCAL_APP_VERSION, readAutoRefresh, refreshLocalData, writeAutoRefresh } from "../lib/cacheSync";
import { Badge, Button, Chip, Switch, cn } from "../components/ui";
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

const SERVICE_ICONS: Record<string, typeof Info> = {
  info: Info,
  gift: Gift,
  package: Package,
  stamp: Stamp,
  book: BookOpen,
  sparkles: Sparkles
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

export default function IntelPage() {
  const { setPage, trip, showToast } = useApp();
  const countdown = useMemo(() => getCountdown(new Date()), []);
  const [showAllSources, setShowAllSources] = useState(false);
  const [autoRefresh, setAutoRefreshState] = useState<boolean>(readAutoRefresh);
  const [refreshing, setRefreshing] = useState(false);
  const sourcesShown = showAllSources ? SOURCES : SOURCES.slice(0, 4);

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
      {/* 页头 */}
      <header className="flex flex-col gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-extrabold leading-[1.15] tracking-[-0.03em] text-on-surface">
            CP33 官方情报
          </h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
            核验于 {EVENT.lastVerified} · 终宣 17 图 + CPP 7 馆单馆图。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral" icon={<Check />}>
            {EVENT.lastVerified}
          </Badge>
          <Badge tone="gold" icon={<Info />}>
            全量摊位已接入
          </Badge>
        </div>
      </header>

      {/* 关键提醒 */}
      <section aria-labelledby="urgent-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="urgent-heading" className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-on-surface">
            重点速查
          </h2>
          <span className="text-[11.5px] font-bold text-on-surface-variant">
            距开展 <b className="tabular text-on-surface">{countdown.phase === "before" ? `${countdown.big} 天` : countdown.label}</b>
          </span>
        </div>
        <div className="grid gap-3">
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
                      <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-[10.5px] font-extrabold", tone.badge)}>
                        {n.tag}
                      </span>
                      <span className="text-[10.5px] font-bold opacity-70">{n.meta}</span>
                    </div>
                    <h3 className="mt-2 text-[16px] font-extrabold leading-snug tracking-[-0.01em]">{n.title}</h3>
                    <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed opacity-85">{n.detail}</p>
                  </div>
                </div>
                {/\.(jpe?g|png|webp)$/i.test(n.sourceUrl) && (
                  <a
                    href={assetUrl(n.sourceUrl)}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`查看原图：${n.title}`}
                    className="group relative mt-3 block overflow-hidden rounded-[16px] bg-surface-lowest/30 ring-1 ring-current/15"
                  >
                    <img
                      src={assetUrl(n.sourceUrl)}
                      alt={`CP33 官方图：${n.title}`}
                      loading="lazy"
                      className="max-h-40 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                      官方原图 <ExternalLink className="size-2.5" aria-hidden="true" />
                    </span>
                  </a>
                )}
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                  <span className="truncate text-[11px] font-semibold opacity-70">{n.sourceLabel}</span>
                  <a
                    href={assetUrl(n.sourceUrl)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/10 px-2.5 py-1.5 text-[11px] font-extrabold underline-offset-2 hover:underline"
                  >
                    查看原文
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 主体两栏 */}
      <div className="grid gap-4">
        {/* 主栏 */}
        <div className="min-w-0 space-y-4">
          {/* 门票与入场 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-primary-container text-on-primary-container">
                  <Ticket className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">门票与入场</h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                    单日实名 · 禁二次入场 · 12.26 / 12.27
                  </p>
                </div>
              </div>
              <Badge tone="teal" icon={<Check />}>
                已持票入场指引
              </Badge>
            </div>

            <div className="mt-4 grid gap-3 @min-[480px]:grid-cols-2">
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
                      <span className={cn("rounded-full px-2.5 py-1 text-[10.5px] font-extrabold", isVip ? "bg-[#001a2e] text-[#CDEEFF] ring-1 ring-[#8FCFEC]/30 dark:bg-[#000000]" : "bg-surface-container-high text-on-surface-variant")}>
                        参考入场 {t.entry}
                      </span>
                    </div>
                    <div className="relative mt-3 flex items-baseline gap-1">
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

            {/* 周边套票 */}
            <div className="mt-3 overflow-hidden rounded-[24px] bg-surface-container-low shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant/60 px-4 py-3">
                <h3 className="text-[13px] font-extrabold text-on-surface">周边套装票</h3>
                <span className="text-[11px] font-semibold text-on-surface-variant">周边领取：5.1H CPS-71</span>
              </div>
              <ul className="divide-y divide-outline-variant/50">
                {ALL_TICKET_TIERS.slice(2).map((t) => (
                  <li key={t.name} className="flex flex-col gap-1.5 px-4 py-3 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:gap-3">
                    <div className="flex w-full shrink-0 items-center gap-2 @min-[480px]:w-40">
                      <span className="font-display text-[19px] font-extrabold tabular text-on-surface">¥{t.price}</span>
                      <span className="text-[12.5px] font-extrabold text-on-surface">{t.name}</span>
                    </div>
                    <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-on-surface-variant">
                      {t.perks}
                    </p>
                    <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-surface-container-high px-2.5 py-1 text-[10.5px] font-bold text-on-surface-variant">
                      {t.entry}
                    </span>
                  </li>
                ))}
              </ul>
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
          </section>

          {/* 入场与着装 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-secondary-container text-on-secondary-container">
                  <IdCard className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">入场与着装规则</h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                    强实名 + 人脸识别 · 单日票当日有效 · cos 等特殊装扮须预登记
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="ember">VIP 参考入场 9:40</Badge>
                <Badge tone="neutral">普通票 10:00</Badge>
                <Badge tone="neutral">最晚入场 16:00</Badge>
              </div>
            </div>
            <div className="mt-4 grid gap-3 @min-[480px]:grid-cols-2">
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
          </section>

          {/* 企业展商与特别内容 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-primary-container text-on-primary-container">
                  <Sparkles className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">企业与特别内容</h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                    两大企业展馆已陆续官宣 · 国漫 33 年 · 三体 20 周年 · 非遗手作
                  </p>
                </div>
              </div>
              <Button variant="tonal" size="sm" leadingIcon={<Compass />} onClick={() => setPage("explore")}>
                去发现页看展位
              </Button>
            </div>
            <div className="mt-4 grid gap-3 @min-[480px]:grid-cols-2">
              <div className="rounded-[24px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">官方公告企业展商（部分）</h3>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {CORPORATE_HIGHLIGHTS.map((name) => (
                    <span key={name} className="inline-flex h-8 items-center rounded-full bg-primary-container/70 px-3 text-[12px] font-bold text-on-primary-container">
                      {name}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-[11.5px] leading-relaxed text-on-surface-variant">
                  官方已公布具体展位号的包括：5.1H CPS75 记忆管理局动画官方、CPS60 夜鸢_idn、CPB98 Neoludwig新路德维希；6.1H CPS05 他予回声StarToU、CPS07 科幻世界·夜之城图书角、CPA95 哈啰追光体、CPS31 舞台；4.1H CPC01 原创 OC 出展企划。更多展位待官方公布。
                </p>
              </div>
              <div className="rounded-[24px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">特别企划与主题内容</h3>
                <ul className="mt-2.5 space-y-2">
                  {SPECIAL_HIGHLIGHTS.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[12.5px] font-semibold leading-relaxed text-on-surface">
                      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* 现场服务 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-success-container text-on-success-container">
                <Gift className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">现场服务与集章</h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                  大会咨询台 · 特典与票根 · 展前寄存 · 专区无料与集章 · 离场接驳
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 @min-[480px]:grid-cols-2">
              {SERVICE_FACTS.map((s) => {
                const Icon = SERVICE_ICONS[s.icon] ?? Info;
                return (
                  <div key={s.title} className="flex items-start gap-3 rounded-[22px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                    <span className="grid size-9 shrink-0 place-items-center rounded-[14px] bg-surface-lowest text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                      <Icon className="size-[17px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[13px] font-extrabold text-on-surface">{s.title}</h3>
                      <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">{s.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* 次栏 */}
        <aside className="min-w-0 space-y-4">
          {/* 时间线 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-on-surface">关键时间线</h2>
                <p className="mt-1 text-[12px] text-on-surface-variant">从开票到开展，别错过截止日</p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                <CalendarDays className="size-[18px]" aria-hidden="true" />
              </span>
            </div>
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
                      <span className="font-display text-[12px] font-extrabold tabular text-on-surface">{it.date}</span>
                      <span className="text-[10.5px] font-bold text-on-surface-variant">{it.weekday}</span>
                      {it.status === "now" && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[9.5px] font-extrabold text-on-primary">最近截止</span>
                      )}
                      {it.status === "done" && (
                        <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[9.5px] font-bold text-on-surface-variant">已发生</span>
                      )}
                    </div>
                    <h3 className="mt-1 text-[13px] font-extrabold leading-snug text-on-surface">{it.title}</h3>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-on-surface-variant">{it.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* 场馆与交通 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-on-surface">场馆与交通</h2>
                <p className="mt-1 text-[12px] text-on-surface-variant">{EVENT.address}</p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                <TrainFront className="size-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4 space-y-3">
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
                  { label: "入场路线", src: "reference/cp33-official-entry.jpg" },
                  { label: "离场路线", src: "reference/cp33-official-exit.jpg" },
                  { label: "接驳专线", src: "reference/cp33-shuttle.jpg" },
                  { label: "餐饮与设施", src: "reference/cp33-facilities-food.jpg" }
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
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/40 to-transparent px-2.5 pb-1.5 pt-4 text-[11.5px] font-extrabold text-white">
                    <span>{img.label}</span>
                    <ExternalLink className="size-3 shrink-0 opacity-90" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="tonal" size="sm" leadingIcon={<MapIcon />} onClick={() => setPage("map")}>
                打开 2D / 3D 地图
              </Button>
              <a
                href="https://www.neccsh.com/cecsh/exhibition/venue.jspx"
                target="_blank"
                rel="noreferrer noopener"
                className="state-layer inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 text-[12px] font-bold text-on-surface"
              >
                国展官网场馆介绍
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>

          {/* FAQ */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-on-surface">常见问题</h2>
                <p className="mt-1 text-[12px] text-on-surface-variant">关于数据口径、路线估算与票务</p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                <CircleHelp className="size-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 divide-y divide-outline-variant/60">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-[14px] px-1 py-3 text-[13px] font-extrabold leading-snug text-on-surface transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                    <span>{f.q}</span>
                    <ChevronDown className="mt-0.5 size-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="px-1 pb-3 text-[12.5px] leading-relaxed text-on-surface-variant">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* 来源 */}
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-on-surface">情报来源</h2>
                <p className="mt-1 text-[12px] text-on-surface-variant">每条口径都可追溯 · 核验于 {EVENT.lastVerified}</p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                <BadgeCheck className="size-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {sourcesShown.map((s) => (
                <a
                  key={s.id}
                  href={assetUrl(s.url)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="state-layer block rounded-[20px] bg-surface-container-low px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-colors hover:bg-surface-container"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12.5px] font-extrabold leading-snug text-on-surface">{s.label}</span>
                    <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-on-surface-variant">
                    {s.publisher} · {s.date}
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant/85">{s.supports}</p>
                </a>
              ))}
            </div>
            {SOURCES.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllSources((v) => !v)}
                aria-expanded={showAllSources}
                className="state-layer mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-surface-container-high px-4 text-[12px] font-bold text-on-surface"
              >
                {showAllSources ? "收起部分来源" : `展开全部 ${SOURCES.length} 条来源`}
                <ChevronDown className={cn("size-4 transition-transform", showAllSources && "rotate-180")} aria-hidden="true" />
              </button>
            )}
          </section>
        </aside>
      </div>

      {/* 终宣扩展情报：日程 / 4套集章 / 5接驳 / COMIPLUS / 51餐饮 / 勘误 */}
      <FinalIntelSection />

      {/* 底部 CTA */}
      <section className="flex flex-col items-start justify-between gap-3 rounded-[28px] bg-inverse-surface px-4 py-4 text-inverse-on-surface ring-1 ring-outline-variant/40 @min-[480px]:flex-row @min-[480px]:items-center dark:bg-[#000000] dark:ring-[#1a658f]">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-60">Next Step</p>
          <h2 className="mt-1 font-display text-[21px] font-extrabold tracking-[-0.02em] sm:text-[24px]">
            规则看清了？把想去的排成一条顺路的线。
          </h2>
          <p className="mt-1 text-[12.5px] opacity-70">
            当前行程 {trip.stops.length} 个地点 · 随时在「找摊」离线检索 10,148+ 摊位与 225 个企业展位加入路线。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="filled" leadingIcon={<Compass />} onClick={() => setPage("plan")} className="!bg-[#F0C66F] !text-[#072238]">
            回到行程
          </Button>
          <Button
            variant="outlined"
            onClick={() => setPage("list")}
            className="!text-inverse-on-surface !shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.24)]"
          >
            行前清单
          </Button>
        </div>
      </section>

      {/* 本地数据与离线缓存更新 */}
      <section className="rounded-[26px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-extrabold text-on-surface">本地数据与更新</h2>
            <p className="mt-0.5 text-[11.5px] text-on-surface-variant">
              当前版本 <b className="tabular text-on-surface">v{LOCAL_APP_VERSION}</b> · 刷新仅更新离线缓存，保留本地行程与清单。
            </p>
          </div>
          <Button
            size="sm"
            variant="tonal"
            disabled={refreshing}
            leadingIcon={<RefreshCw className={cn(refreshing && "animate-spin")} />}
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
              <h2 className="text-[14px] font-extrabold text-on-surface">关于作者</h2>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-on-surface-variant">
                Bilibili · UID <span className="tabular font-bold text-on-surface">262859</span>
              </p>
            </div>
          </div>
          <a
            href="https://space.bilibili.com/262859"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="前往 Bilibili 关注作者（UID 262859）"
            className="state-layer inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FB7299] px-4 text-[12.5px] font-extrabold text-white shadow-soft transition-transform active:scale-95 hover:opacity-92"
          >
            关注 B 站
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-on-surface-variant/75">
        循火为非官方工具，已接入 CP33 终宣全部 17 图、CPP 7728×3699 单馆超清图、10,087 社团索引与参展须知（核验于 {EVENT.lastVerified}）。步行耗时与馆内坐标为估算，现场以广播与指引为准。
      </p>
    </div>
  );
}
