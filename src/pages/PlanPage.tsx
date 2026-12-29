import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Compass,
  DoorOpen,
  Ellipsis,
  Flag,
  Flame,
  Footprints,
  GripVertical,
  Hourglass,
  Info,
  ListFilter,
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  Pencil,
  Plus,
  Route,
  Share2,
  Signpost,
  Sparkles,
  Timer,
  Trash2,
  TriangleAlert,
  Wallet,
  X
} from "lucide-react";
import {
  BUDGET_META,
  CROWD_META,
  ORDER_MODE_META,
  PRIORITY_META,
  formatDistance,
  formatDuration,
  formatHHMM,
  gateDirection,
  getEarliestArrivalMeta,
  LATEST_ARRIVAL_MIN,
  legGateHint,
  MAX_QUEUE_MIN,
  parseHHMM,
  windowLabel,
  type RouteLeg,
  type ScheduledStop
} from "../lib/planner";
import { EVENT, TICKETS, getCountdown } from "../data/event";
import {
  CP33_EXIT_RULE,
  ENTRY_CHECKPOINTS,
  EXIT_PORTALS,
  EXIT_PORTAL_LIST,
  ORIGINS,
  cpsp2025Wayfinding
} from "../data/map";
import { useApp } from "../state/AppContext";
import type { ArrivalMode, AttendMode, Crowd, DayId, DepartureMode, ExitMode, OrderMode, OriginId, Stop, TicketId } from "../types";
import {
  Badge,
  Button,
  IconButton,
  M3E_MOTION,
  SegmentedControl,
  SplitButton,
  Switch,
  cn,
  computeAnchoredMenuStyle,
  type AnchoredMenuPosition
} from "../components/ui";
import { Sheet } from "../components/Overlay";
import { HallChip, PRIORITY_STYLE, VerifiedBadge } from "../components/meta";
import { MapSvg } from "../components/MapView";
import { countActiveGates } from "../components/MapSvg";

/* ———————————————————— 装饰图形 ———————————————————— */

function HeroCloverArt() {
  return (
    <svg
      viewBox="0 0 360 320"
      className="pointer-events-none absolute -bottom-24 -right-24 hidden h-[360px] w-auto opacity-[0.18]"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id="hero-art-line" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#8FCFEC" />
          <stop offset="0.55" stopColor="#F0C66F" />
          <stop offset="1" stopColor="#FF9843" />
        </linearGradient>
        <radialGradient id="hero-art-glow" cx="0.5" cy="0.5" r="0.5">
          <stop stopColor="#8FCFEC" stopOpacity="0.45" />
          <stop offset="1" stopColor="#8FCFEC" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="230" cy="158" r="150" fill="url(#hero-art-glow)" />
      <g stroke="url(#hero-art-line)" strokeWidth="1.2" opacity="0.5">
        <circle cx="230" cy="158" r="122" strokeDasharray="2 9" />
        <circle cx="230" cy="158" r="92" />
        <circle cx="230" cy="158" r="54" strokeDasharray="1 6" />
      </g>
      {[ -52, 56 ].map((rot, i) => (
        <g key={i} transform={`translate(230 158) rotate(${rot})`}>
          {[0, 90, 180, 270].map((r) => (
            <g key={r} transform={`rotate(${r}) translate(0 -88)`}>
              <rect x="-40" y="-32" width="38" height="72" rx="12" stroke="url(#hero-art-line)" strokeWidth="1.6" opacity="0.75" fill="rgba(255,255,255,0.035)" />
              <rect x="4" y="-32" width="38" height="72" rx="12" stroke="url(#hero-art-line)" strokeWidth="1.6" opacity="0.5" fill="rgba(255,255,255,0.02)" />
            </g>
          ))}
        </g>
      ))}
      <circle cx="230" cy="158" r="24" fill="#062236" stroke="url(#hero-art-line)" strokeWidth="2" />
      <circle cx="230" cy="158" r="9" fill="url(#hero-art-line)" opacity="0.9" />
      <path
        d="M230 158 C 186 126, 148 120, 108 144 S 48 198, 22 190"
        stroke="#F0C66F"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="1 9"
        opacity="0.9"
      />
      {[
        [108, 144],
        [72, 167],
        [40, 183]
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="9" fill="#FF9843" />
          <text x={x} y={y + 3.5} textAnchor="middle" fontSize="9" fontWeight="800" fill="#072238">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ———————————————————— 小工具 ———————————————————— */

function AnimatedValue({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("relative inline-flex overflow-hidden", className)}>
      <motion.span
        key={value}
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 460, damping: 32 }}
        className="tabular"
      >
        {value}
      </motion.span>
    </span>
  );
}

const DAY_META: Record<DayId, { label: string; short: string }> = {
  day1: { label: "Day 1 · 12.26 周六", short: "Day 1" },
  day2: { label: "Day 2 · 12.27 周日", short: "Day 2" }
};

function DaySwitch() {
  const { trip, dayStopCounts, setDay } = useApp();
  return (
    <div
      role="radiogroup"
      aria-label="选择参展日期"
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-sky-300/12 p-0.5 ring-1 ring-[#8FCFEC]/30 backdrop-blur-sm dark:bg-[#000000]"
    >
      {(Object.keys(DAY_META) as DayId[]).map((d) => {
        const selected = trip.day === d;
        const count = dayStopCounts[d];
        const fullLabel = `${d === "day1" ? "12.26 周六" : "12.27 周日"}（${count} 站）`;
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={fullLabel}
            onClick={() => setDay(d)}
            className={cn(
              "relative inline-flex h-6.5 select-none items-center justify-center whitespace-nowrap rounded-full px-2 text-[11.5px] font-bold transition-colors duration-200",
              selected
                ? "bg-[#EEF9FF] text-[#072238] shadow-[0_3px_10px_-3px_rgba(0,0,0,0.45)]"
                : "text-[#CDEEFF]/85 hover:text-white"
            )}
          >
            <span>{d === "day1" ? "12.26" : "12.27"}</span>
            {count > 0 && <span className="ml-1 tabular text-[10px] opacity-75">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

function AttendModeSwitch() {
  const { attendMode, setAttendMode } = useApp();
  const options: Array<{ id: AttendMode; label: string }> = [
    { id: "day1", label: "仅 12.26" },
    { id: "day2", label: "仅 12.27" },
    { id: "both", label: "两天都去" }
  ];
  return (
    <div
      role="radiogroup"
      aria-label="选择参展天数"
      className="flex w-full items-center gap-0.5 rounded-full bg-sky-300/10 p-0.5 ring-1 ring-[#8FCFEC]/22 backdrop-blur-sm dark:bg-[#000000]"
    >
      {options.map((opt) => {
        const selected = attendMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setAttendMode(opt.id)}
            className={cn(
              "relative inline-flex h-6 flex-1 select-none items-center justify-center whitespace-nowrap rounded-full px-2 text-[11px] font-bold transition-colors duration-200",
              selected
                ? "bg-[#EEF9FF] text-[#072238] shadow-[0_2px_8px_-3px_rgba(0,0,0,0.45)]"
                : "text-[#CDEEFF]/80 hover:text-white"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ———————————————————— Hero ———————————————————— */

function HeroCard() {
  const {
    trip,
    attendMode,
    plan,
    optimizing,
    setOrderMode,
    optimizeNow,
    setTitle,
    setPage,
    openShare,
    openMemorial,
    openAdd
  } = useApp();
  const countdown = useMemo(() => getCountdown(new Date()), []);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draft, setDraft] = useState(trip.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingTitle) {
      setDraft(trip.title);
      window.setTimeout(() => inputRef.current?.select(), 30);
    }
  }, [editingTitle, trip.title]);

  function commitTitle() {
    const clean = draft.trim().slice(0, 40);
    setTitle(clean || trip.title);
    setEditingTitle(false);
  }

  const ticket = TICKETS[trip.ticket];
  const placedCount = plan.scheduled.length;
  const unplacedCount = plan.unplaced.length;
  const hasPlaced = placedCount > 0;

  const primaryLabel = optimizing
    ? "重排中…"
    : trip.orderMode === "priority"
      ? "按优先级重排"
      : "优化路线";

  const primaryAction = () => {
    if (trip.orderMode === "custom") setOrderMode("distance");
    else optimizeNow();
  };

  const isWander = trip.departureMode === "wander";
  const exitLabel = isWander
    ? "闲逛至 17:00 闭馆"
    : plan.returnLeg?.exitPortal
      ? EXIT_PORTALS[plan.returnLeg.exitPortal].short
      : plan.returnLeg?.entryChannel
        ? "原入场口"
        : "场内";

  return (
    <section className="hero-night rounded-[22px] p-3 shadow-[0_18px_36px_-22px_rgb(12_42_64/0.55)]">
      <HeroCloverArt />
      <div className="relative z-10 space-y-2.5">
        {/* 行 1：标题 + 日期切换 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {editingTitle ? (
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitTitle();
                  if (e.key === "Escape") {
                    setDraft(trip.title);
                    setEditingTitle(false);
                  }
                }}
                maxLength={40}
                aria-label="行程名称"
                className="h-8 min-w-0 flex-1 rounded-xl bg-sky-300/12 px-2.5 font-display text-[16px] font-extrabold tracking-tight text-[#EEF9FF] outline-none ring-1 ring-[#8FCFEC]/35 placeholder:text-white/40 focus:ring-2 focus:ring-[#8FCFEC] dark:bg-[#000000]"
                placeholder="行程名称"
              />
            ) : (
              <>
                <h1 className="truncate font-display text-[18px] font-extrabold leading-tight tracking-[-0.02em] text-[#EEF9FF]">
                  {trip.title}
                </h1>
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  aria-label="编辑行程名称"
                  title="编辑行程名称"
                  className="state-layer grid size-7 shrink-0 place-items-center rounded-full text-[#CDEEFF]/65 hover:text-white"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          {attendMode === "both" ? (
            <DaySwitch />
          ) : (
            <span className="inline-flex h-6.5 shrink-0 items-center whitespace-nowrap rounded-full bg-[#EEF9FF]/15 px-2.5 text-[11px] font-bold text-[#EEF9FF] ring-1 ring-[#8FCFEC]/30">
              {attendMode === "day2" ? "12.27 单日" : "12.26 单日"}
            </span>
          )}
        </div>

        {/* 参展天数切换：仅 12.26 / 仅 12.27 / 两天都去 */}
        <AttendModeSwitch />

        {/* 行 2：精简元数据（票种 · 倒计时 · 出入口依据） */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#CDEEFF]/80">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            {trip.isSample && (
              <span className="inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full bg-[#F0C66F]/20 px-1.5 text-[10px] font-extrabold text-[#FBF7CA]">
                示例
              </span>
            )}
            <span className="truncate">
              {ticket.name} ¥{ticket.price} · {ticket.entry} 入场
            </span>
            <span className="opacity-40">·</span>
            <span className="shrink-0 whitespace-nowrap font-bold text-[#FBF7CA]">
              {countdown.phase === "before"
                ? `剩 ${countdown.big} 天`
                : countdown.phase === "ended"
                  ? "已圆满闭幕 · 归档"
                  : countdown.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPage("intel")}
            className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-bold text-[#F0C66F] underline-offset-2 hover:underline"
          >
            依据
            <ChevronRight className="size-3" aria-hidden="true" />
          </button>
        </div>

        {/* 行 3：紧凑四列核心指标条 */}
        <div className="grid grid-cols-4 divide-x divide-white/10 rounded-[14px] bg-white/[0.06] px-1 py-2 ring-1 ring-[#8FCFEC]/18 backdrop-blur-sm dark:bg-[#000d17]">
          <div className="px-1 text-center">
            <p className="whitespace-nowrap text-[10.5px] font-bold text-[#B8E6FF]/70">停靠点</p>
            <div className="mt-0.5 flex items-baseline justify-center gap-0.5 whitespace-nowrap">
              <AnimatedValue value={String(placedCount)} className="font-display text-[17px] font-extrabold leading-none text-[#EEF9FF]" />
              <span className="text-[10.5px] font-bold text-[#B8E6FF]/70">站</span>
            </div>
          </div>
          <div className="px-1 text-center">
            <p className="whitespace-nowrap text-[10.5px] font-bold text-[#B8E6FF]/70">步行</p>
            <div className="mt-0.5 whitespace-nowrap">
              <AnimatedValue
                value={hasPlaced ? formatDistance(plan.totalDistanceM).replace(/^约\s*/, "") : "—"}
                className="font-display text-[17px] font-extrabold leading-none text-[#EEF9FF]"
              />
            </div>
          </div>
          <div className="px-1 text-center">
            <p className="whitespace-nowrap text-[10.5px] font-bold text-[#B8E6FF]/70">耗时</p>
            <div className="mt-0.5 whitespace-nowrap">
              <AnimatedValue
                value={hasPlaced ? `${plan.totalWalkMin}分` : "—"}
                className="font-display text-[17px] font-extrabold leading-none text-[#EEF9FF]"
              />
            </div>
          </div>
          <div className="px-1 text-center">
            <p className="whitespace-nowrap text-[10.5px] font-bold text-[#B8E6FF]/70">{isWander ? "闭馆" : "返程"}</p>
            <div className="mt-0.5 whitespace-nowrap">
              <AnimatedValue
                value={plan.returnMin !== null ? formatHHMM(plan.returnMin) : "—"}
                className="font-display text-[17px] font-extrabold leading-none text-[#EEF9FF]"
              />
            </div>
          </div>
        </div>

        {/* 行 4：双层操作区（主操作行 + 找摊 / 加点均衡行，避免窄屏挤压重叠） */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <SplitButton
              size="sm"
              variant="hero"
              className="flex-1"
              align="left"
              label={primaryLabel}
              leadingIcon={<Sparkles className="size-3.5" aria-hidden="true" />}
              loading={optimizing}
              disabled={trip.stops.length === 0}
              title={`${ENTRY_CHECKPOINTS[plan.entryChannel].short} · ${exitLabel}`}
              menuAriaLabel="路线优化方式"
              onClick={primaryAction}
              items={[
                {
                  id: "distance",
                  label: "最少步行优先",
                  description: "TSP 优化全场总路程",
                  icon: <Sparkles />,
                  active: trip.orderMode === "distance",
                  onSelect: () => {
                    setOrderMode("distance");
                    optimizeNow();
                  }
                },
                {
                  id: "priority",
                  label: "必去优先级优先",
                  description: "优先照顾必去与热门点",
                  icon: <Flame />,
                  active: trip.orderMode === "priority",
                  onSelect: () => {
                    setOrderMode("priority");
                    optimizeNow();
                  }
                },
                {
                  id: "custom",
                  label: "手动自定义顺序",
                  description: "在列表中拖拽排定先后",
                  icon: <ListFilter />,
                  active: trip.orderMode === "custom",
                  onSelect: () => setOrderMode("custom")
                },
                {
                  id: "add",
                  label: "添加自定义地点",
                  icon: <Plus />,
                  onSelect: openAdd
                }
              ]}
            />
            <button
              type="button"
              onClick={openMemorial}
              aria-label="生成 CP33 纪念回执"
              title="生成 CP33 纪念回执"
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-[#FFD266]/20 px-2.5 text-[12px] font-bold text-[#FFE8A8] ring-1 ring-[#FFD266]/45 hover:bg-[#FFD266]/30 active:scale-[0.95]"
            >
              <Award className="size-3.5" aria-hidden="true" />
              纪念卡
            </button>
            <button
              type="button"
              onClick={openShare}
              aria-label="分享路书"
              title="分享路书"
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-sky-300/12 px-2.5 text-[12px] font-bold text-[#EEF9FF] ring-1 ring-[#8FCFEC]/30 hover:bg-sky-300/20 active:scale-[0.95] dark:bg-[#000000]"
            >
              <Share2 className="size-3.5" aria-hidden="true" />
              分享
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPage("explore")}
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-8.5 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white/[0.07] px-3 text-[12px] font-bold text-[#CDEEFF] ring-1 ring-white/12 hover:bg-white/[0.14] hover:text-white active:scale-[0.97]"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              找摊
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="state-layer m3e-shape-morph m3e-morph-sm inline-flex h-8.5 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-white/[0.07] px-3 text-[12px] font-bold text-[#CDEEFF] ring-1 ring-white/12 hover:bg-white/[0.14] hover:text-white active:scale-[0.97]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              加点
            </button>
          </div>
        </div>

        {/* 单行极简状态脚标 */}
        <p className="truncate border-t border-white/10 pt-1.5 text-[10.5px] font-medium text-[#B8E6FF]/65">
          {trip.stops.some((s) => s.visited)
            ? `已打卡 ${trip.stops.filter((s) => s.visited).length}/${trip.stops.length} 站 · `
            : ""}
          {unplacedCount > 0 ? `待定位 ${unplacedCount} 处 · ` : ""}
          {hasPlaced ? `停留 ${formatDuration(plan.totalDwellMin)}${plan.totalWaitMin > 0 ? ` · 等 ${plan.totalWaitMin}分` : ""} · ` : ""}
          {ENTRY_CHECKPOINTS[plan.entryChannel].short} → {exitLabel} · {ORIGINS[plan.origin].short}
          {trip.avoidCrowd ? ` · ${CROWD_META[trip.crowd].label}` : ""}
        </p>
      </div>
    </section>
  );
}

/* ———————————————————— 站点菜单 ———————————————————— */

function StopMenu({
  stop,
  onEdit,
  onRemove,
  onMove,
  canUp,
  canDown
}: {
  stop: Stop;
  onEdit: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  canUp: boolean;
  canDown: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<AnchoredMenuPosition | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateMenuPos = useCallback(() => {
    if (!triggerRef.current) return;
    setMenuPos(
      computeAnchoredMenuStyle(triggerRef.current.getBoundingClientRect(), {
        width: 176,
        estimatedHeight: 196,
        align: "right"
      })
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPos();
  }, [open, updateMenuPos]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      const first = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
      first?.focus({ preventScroll: true });
    }, 30);
    const onDoc = (e: PointerEvent) => {
      const target = e.target as Node;
      if (ref.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function onMenuKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    );
    if (items.length === 0) return;
    e.preventDefault();
    const cur = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") items[(cur + 1) % items.length].focus();
    if (e.key === "ArrowUp") items[(cur - 1 + items.length) % items.length].focus();
    if (e.key === "Home") items[0].focus();
    if (e.key === "End") items[items.length - 1].focus();
  }

  function run(fn: () => void) {
    setOpen(false);
    triggerRef.current?.focus();
    fn();
  }

  const itemClass =
    "state-layer m3e-shape-morph flex h-10 w-full items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 text-left text-[13px] font-semibold text-on-surface active:rounded-[8px] disabled:opacity-35";
  const offsetY = menuPos?.placement === "top" ? 6 : -6;
  const originClass = menuPos?.placement === "top" ? "origin-bottom-right" : "origin-top-right";

  return (
    <div className="relative" ref={ref}>
      <IconButton
        ref={triggerRef}
        label={`「${stop.name}」的更多操作`}
        variant="ghost"
        size="sm"
        selected={open}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) updateMenuPos();
          setOpen((v) => !v);
        }}
      >
        <Ellipsis />
      </IconButton>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && menuPos && (
              <motion.div
                ref={menuRef}
                role="menu"
                aria-label={`「${stop.name}」操作`}
                onKeyDown={onMenuKeyDown}
                style={menuPos.style}
                initial={{ opacity: 0, scale: 0.92, y: offsetY }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: offsetY * 0.65 }}
                transition={M3E_MOTION.fastSpatial}
                className={cn(
                  "z-[90] overflow-y-auto rounded-[20px] bg-surface-lowest p-1.5 shadow-lift hairline",
                  originClass
                )}
              >
                <button type="button" role="menuitem" className={itemClass} onClick={() => run(onEdit)}>
                  <Pencil className="size-4 text-on-surface-variant" aria-hidden="true" />
                  编辑站点
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={itemClass}
                  disabled={!canUp}
                  onClick={() => run(() => onMove(-1))}
                >
                  <ArrowRight className="size-4 -rotate-90 text-on-surface-variant" aria-hidden="true" />
                  上移一位
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={itemClass}
                  disabled={!canDown}
                  onClick={() => run(() => onMove(1))}
                >
                  <ArrowRight className="size-4 rotate-90 text-on-surface-variant" aria-hidden="true" />
                  下移一位
                </button>
                <div className="my-1 h-px bg-outline-variant/70" />
                <button
                  type="button"
                  role="menuitem"
                  className={cn(itemClass, "text-error hover:bg-error-container/60")}
                  onClick={() => run(onRemove)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  从行程移除
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

/* ———————————————————— 站点卡片 ———————————————————— */

interface StopCardBodyProps {
  stop: Stop;
  item?: ScheduledStop;
  /** 到达本站的那一段路线（含入馆门 / 出馆门信息） */
  leg?: RouteLeg;
  originShort?: string;
  /** 入场缓冲（排队 / 安检）分钟数，用于首站把缓冲与步行拆开显示 */
  entryBufferMin?: number;
  /** 有效到场时间与开馆前候场时间（分钟），用于首站提前排队提示 */
  arrivalMin?: number;
  preGateWaitMin?: number;
  unplaced?: boolean;
  canUp: boolean;
  canDown: boolean;
  dragHandle?: React.ReactNode;
  onEdit: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

function StopCardBody({
  stop,
  item,
  leg,
  originShort = "起点",
  entryBufferMin = 0,
  arrivalMin,
  preGateWaitMin = 0,
  unplaced = false,
  canUp,
  canDown,
  dragHandle,
  onEdit,
  onRemove,
  onMove
}: StopCardBodyProps) {
  const { toggleHot, toggleVisited } = useApp();
  const priority = PRIORITY_STYLE[stop.priority];
  const meta = PRIORITY_META[stop.priority];
  const gateHint = item ? legGateHint(leg) : null;
  const wayfindingHint =
    item && leg?.via === "corridor" ? cpsp2025Wayfinding(leg.fromHall, leg.toHall) : null;

  return (
    <div className={cn("flex gap-2.5 sm:gap-3", unplaced && "opacity-95")}>
      <div className="flex w-8 shrink-0 flex-col items-center">
        {item ? (
          <div
            className={cn(
              "grid size-8 place-items-center rounded-full font-display text-[13px] font-extrabold shadow-[0_8px_16px_-8px_color-mix(in_oklab,var(--md-primary)_62%,transparent)] transition-colors",
              stop.visited ? "bg-success text-on-success" : "bg-primary text-on-primary"
            )}
            title={stop.visited ? `第 ${item.order} 站（已打卡）` : `第 ${item.order} 站`}
          >
            {stop.visited ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : item.order}
          </div>
        ) : (
          <div className="grid size-8 place-items-center rounded-full bg-tertiary-container text-on-tertiary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-tertiary)_35%,transparent)]">
            <MapPin className="size-4" aria-hidden="true" />
          </div>
        )}
        {!unplaced && <div className="mt-1.5 w-0.5 flex-1 rounded-full bg-outline-variant/65" aria-hidden="true" />}
      </div>

      <article
        className={cn(
          "print-break-avoid min-w-0 flex-1 rounded-[26px] bg-surface-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-[background-color,box-shadow] duration-200 hover:bg-surface-container hover:shadow-soft sm:p-4",
          unplaced && "bg-surface-container-low"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {item ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <span className="whitespace-nowrap font-display text-[15px] font-extrabold leading-none tabular text-on-surface">
                  {formatHHMM(item.startMin)}–{formatHHMM(item.endMin)}
                </span>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-on-surface-variant">
                  <Footprints className="size-3.5 shrink-0" aria-hidden="true" />
                  {item.order === 1
                    ? preGateWaitMin > 0 && arrivalMin !== undefined
                      ? `从${originShort} ${formatHHMM(arrivalMin)} 到 · 候场 ${formatDuration(preGateWaitMin)} · 缓冲 ${entryBufferMin} 分 · 再步行 ${item.walkBeforeMin} 分 · ${formatDistance(item.walkBeforeM)}`
                      : `从${originShort} · 入场缓冲 ${entryBufferMin} 分 · 再步行 ${item.walkBeforeMin} 分 · ${formatDistance(item.walkBeforeM)}`
                    : `步行 ${item.walkBeforeMin} 分 · ${formatDistance(item.walkBeforeM)}`}
                </span>
                {item.waitMin > 0 && (
                  <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-tertiary-container px-2 text-[10.5px] font-bold text-on-tertiary-container">
                    <Hourglass className="size-3 shrink-0" aria-hidden="true" />
                    等待 {item.waitMin} 分
                  </span>
                )}
                {item.windowLate && (
                  <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-error-container px-2 text-[10.5px] font-bold text-on-error-container">
                    <CircleAlert className="size-3 shrink-0" aria-hidden="true" />
                    时间窗冲突
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-tertiary-container px-2.5 text-[11.5px] font-bold text-on-tertiary-container">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  待定位
                </span>
                <span className="text-[11.5px] font-semibold text-on-surface-variant">不参与时间线，指定展馆后自动加入路线</span>
              </div>
            )}
            {item?.waitReason && (
              <p className="mt-1 text-[11px] font-semibold text-on-surface-variant">{item.waitReason}</p>
            )}
            {gateHint && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[11.5px] font-semibold leading-snug text-on-surface-variant">
                <DoorOpen className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{gateHint}</span>
              </p>
            )}
            {wayfindingHint && (
              <p className="mt-1 flex items-start gap-1.5 text-[10.5px] font-medium leading-snug text-on-surface-variant/85">
                <Signpost className="mt-0.5 size-3.5 shrink-0 text-tertiary" aria-hidden="true" />
                <span>{wayfindingHint}</span>
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {dragHandle}
            <StopMenu
              stop={stop}
              onEdit={onEdit}
              onRemove={onRemove}
              onMove={onMove}
              canUp={canUp}
              canDown={canDown}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="mt-2 block max-w-full rounded-xl text-left transition-colors hover:text-primary"
          aria-label={`编辑 ${stop.name}`}
        >
          <h3 className="text-[16.5px] font-extrabold leading-snug tracking-[-0.01em] text-on-surface sm:text-[17px]">
            {stop.name}
          </h3>
        </button>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <HallChip hall={stop.hall} boothCode={stop.boothCode} showApprox={Boolean(item)} />
          <button
            type="button"
            aria-pressed={Boolean(stop.visited)}
            title={stop.visited ? "已打卡已逛（点此取消）" : "标记为已逛，同步计入纪念回执"}
            onClick={(e) => {
              e.stopPropagation();
              toggleVisited(stop.uid);
            }}
            className={cn(
              "state-layer inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-extrabold transition-colors",
              stop.visited
                ? "bg-success-container text-on-success-container shadow-soft"
                : "bg-surface-container-high text-on-surface-variant hover:text-success"
            )}
          >
            <Check className="size-3" strokeWidth={stop.visited ? 3 : 2.2} aria-hidden="true" />
            {stop.visited ? "已逛" : "打卡"}
          </button>
          <button
            type="button"
            aria-pressed={Boolean(stop.hot)}
            title={stop.hot ? "已标为热门优先（点此取消）" : "标记为热门 / 易排长队或售罄，优先前置"}
            onClick={(e) => {
              e.stopPropagation();
              toggleHot(stop.uid);
            }}
            className={cn(
              "state-layer inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-extrabold transition-colors",
              stop.hot
                ? "bg-primary text-on-primary shadow-soft"
                : "bg-surface-container-high text-on-surface-variant hover:text-primary"
            )}
          >
            <Flame className="size-3" aria-hidden="true" />
            {stop.hot ? "热门" : "标热门"}
          </button>
          {stop.isTour && (stop.tourBoothCount ?? 0) > 1 && (
            <span
              className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-secondary-container px-2.5 text-[11.5px] font-extrabold text-on-secondary-container"
              title={stop.tourSpan ? `巡礼范围：${stop.tourSpan}` : "专区 / 街道巡礼计划"}
            >
              <Compass className="size-3" aria-hidden="true" />
              巡礼 · {stop.tourBoothCount}摊
            </span>
          )}
          <span
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-bold",
              priority.chip
            )}
            title={meta.description}
          >
            <span className={cn("size-1.5 rounded-full", priority.dot)} aria-hidden="true" />
            {meta.label}
          </span>
          <VerifiedBadge verified={stop.verified} />
          <span className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[11.5px] font-bold text-on-surface-variant">
            <Timer className="size-3.5 shrink-0" aria-hidden="true" />
            停留 {stop.dwellMin} 分
          </span>
          {stop.window && (
            <span className="inline-flex h-7 max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[11.5px] font-bold text-on-surface-variant">
              <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">时间窗 {windowLabel(stop.window)}</span>
            </span>
          )}
          {stop.budget && (
            <span className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[11.5px] font-bold text-on-surface-variant">
              <Wallet className="size-3.5 shrink-0" aria-hidden="true" />¥{stop.budget.amount} · {BUDGET_META[stop.budget.category].label} ·{" "}
              {stop.budget.bought ? "已付" : "待付"}
            </span>
          )}
        </div>

        {stop.note && (
          <p className="mt-2.5 line-clamp-2 text-[12.5px] leading-relaxed text-on-surface-variant">{stop.note}</p>
        )}

        {unplaced && (
          <button
            type="button"
            onClick={onEdit}
            className="state-layer mt-3 inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-tertiary-container px-3.5 text-[12px] font-bold text-on-tertiary-container"
          >
            <MapPin className="size-3.5" aria-hidden="true" />
            设置展馆 / 调整信息
          </button>
        )}
      </article>
    </div>
  );
}

function SortableStopCard({
  item,
  index,
  total,
  leg,
  originShort,
  entryBufferMin,
  arrivalMin,
  preGateWaitMin,
  onEdit,
  onRemove,
  onMove
}: {
  item: ScheduledStop;
  index: number;
  total: number;
  leg?: RouteLeg;
  originShort?: string;
  entryBufferMin?: number;
  arrivalMin?: number;
  preGateWaitMin?: number;
  onEdit: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.stop.uid });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    position: "relative"
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "animate-pop-in rounded-[26px] transition-shadow",
        isDragging && "z-50 opacity-95 shadow-lift ring-2 ring-primary/35"
      )}
    >
      <StopCardBody
        stop={item.stop}
        item={item}
        leg={leg}
        originShort={originShort}
        entryBufferMin={entryBufferMin}
        arrivalMin={arrivalMin}
        preGateWaitMin={preGateWaitMin}
        canUp={index > 0}
        canDown={index < total - 1}
        onEdit={onEdit}
        onRemove={onRemove}
        onMove={onMove}
        dragHandle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`拖动排序：${item.stop.name}`}
            title="拖动排序"
            className="grid size-9 touch-none place-items-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="size-[18px]" aria-hidden="true" />
          </button>
        }
      />
    </div>
  );
}

/* ———————————————————— 提醒条 ———————————————————— */

function WarningBanner({
  severity,
  title,
  detail,
  actionLabel,
  onAction
}: {
  severity: "info" | "warning" | "danger";
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const styles = {
    info: "bg-surface-container-high text-on-surface",
    warning: "bg-tertiary-container text-on-tertiary-container",
    danger: "bg-error-container text-on-error-container"
  }[severity];
  const Icon = severity === "danger" ? CircleAlert : severity === "warning" ? TriangleAlert : Info;
  return (
    <div className={cn("flex items-start gap-3 rounded-[22px] px-4 py-3", styles)} role={severity === "danger" ? "alert" : "status"}>
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold leading-snug">{title}</p>
        <p className="mt-0.5 text-[12px] font-medium leading-relaxed opacity-85">{detail}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="state-layer shrink-0 whitespace-nowrap rounded-full bg-black/10 px-3 py-1.5 text-[11.5px] font-extrabold"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* ———————————————————— 停靠列表 ———————————————————— */

function StopsSection() {
  const {
    trip,
    dayStopCounts,
    plan,
    optimizing,
    setOrderMode,
    applyPlacedOrder,
    moveStop,
    removeStop,
    openEditStop,
    clearStops,
    setPage,
    setDay,
    copyDayTrip,
    openAdd,
    loadSample,
    setTicketStatus
  } = useApp();

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const placedUids = useMemo(() => plan.scheduled.map((s) => s.stop.uid), [plan.scheduled]);
  const total = plan.scheduled.length;

  const dndAccessibility = useMemo(() => {
    const nameOf = (id: string | number) => {
      const uid = String(id);
      const found = plan.scheduled.find((s) => s.stop.uid === uid);
      return found?.stop.name ?? "站点";
    };
    const posOf = (id: string | number) => placedUids.indexOf(String(id)) + 1;
    return {
      screenReaderInstructions: {
        draggable: "按空格键拿起站点，使用上下方向键移动位置，再按空格键放下；按 Esc 取消。也可以在站点菜单里选择上移或下移。"
      },
      announcements: {
        onDragStart: ({ active }: { active: { id: string | number } }) =>
          `已拿起第 ${posOf(active.id)} 站「${nameOf(active.id)}」。使用上下方向键移动。`,
        onDragOver: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) =>
          over ? `「${nameOf(active.id)}」当前位于第 ${posOf(over.id)} 位。` : undefined,
        onDragEnd: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) =>
          over
            ? `已将「${nameOf(active.id)}」移到第 ${posOf(over.id)} 位，排序方式切换为自定义。`
            : `已放下「${nameOf(active.id)}」。`,
        onDragCancel: ({ active }: { active: { id: string | number } }) => `已取消拖动「${nameOf(active.id)}」。`
      }
    };
  }, [plan.scheduled, placedUids]);

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = placedUids.indexOf(String(active.id));
    const newIndex = placedUids.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(placedUids, oldIndex, newIndex);
    applyPlacedOrder(next);
  }

  const modeOptions: Array<{ value: OrderMode; label: string; icon: React.ReactNode; hint: string }> = [
    { value: "distance", label: "最少步行", icon: <Footprints />, hint: ORDER_MODE_META.distance.description },
    { value: "priority", label: "按优先级", icon: <ListFilter />, hint: ORDER_MODE_META.priority.description },
    { value: "custom", label: "自定义", icon: <GripVertical />, hint: ORDER_MODE_META.custom.description }
  ];

  return (
    <section aria-labelledby="stops-heading" className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 id="stops-heading" className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-on-surface sm:text-[24px]">
                停靠顺序
              </h2>
              <Badge tone="neutral">{trip.stops.length} 个地点</Badge>
              {optimizing && (
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-container px-2.5 py-1 text-[11px] font-bold text-on-primary-container">
                  <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
                  正在优化…
                </span>
              )}
            </div>
            {trip.stops.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (trip.stops.length > 2 && !trip.isSample) setConfirmClearOpen(true);
                  else clearStops();
                }}
                aria-label={trip.isSample ? "清空示例行程的全部停靠点" : "清空全部停靠点"}
                title={trip.isSample ? "清空示例" : "清空全部停靠点"}
                className="state-layer inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>{trip.isSample ? "清空示例" : "清空"}</span>
              </button>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-on-surface-variant">
            <span className="font-bold text-on-surface">{ORDER_MODE_META[trip.orderMode].label}</span> ·{" "}
            {ORDER_MODE_META[trip.orderMode].description}
          </p>
        </div>

        <SegmentedControl
          options={modeOptions}
          value={trip.orderMode}
          onChange={(mode) => setOrderMode(mode)}
          ariaLabel="路线排序方式"
          disabled={optimizing}
          size="sm"
          fullWidth
        />
      </div>

      <Sheet
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="确定清空全部停靠点？"
        subtitle={`当前行程共有 ${trip.stops.length} 个地点，清空后仍可在底部提示中点击撤销。`}
        size="sm"
      >
        <div className="flex flex-col gap-2">
          <Button
            variant="filled"
            onClick={() => {
              setConfirmClearOpen(false);
              clearStops();
            }}
          >
            确认清空
          </Button>
          <Button variant="text" onClick={() => setConfirmClearOpen(false)}>
            取消
          </Button>
        </div>
      </Sheet>

      {/* 提醒 */}
      <div className="space-y-2">
        {(() => {
          const hotCount = trip.stops.filter((s) => s.hot).length;
          if (hotCount > 0 && trip.orderMode !== "priority") {
            return (
              <WarningBanner
                severity="info"
                title={`已标记 ${hotCount} 个热门摊位 / 企业`}
                detail="当前为最短路径 / 自定义顺序；切换「按优先级」会把热门目标全部排到最前面先冲。"
                actionLabel="先冲热门"
                onAction={() => setOrderMode("priority")}
              />
            );
          }
          return null;
        })()}
        {(() => {
          const rank = { danger: 0, warning: 1, info: 2 } as const;
          const sorted = [...plan.warnings].sort((a, b) => rank[a.severity] - rank[b.severity]);
          const keyWarnings = sorted.filter((w) => w.severity !== "info");
          const infoWarnings = sorted.filter((w) => w.severity === "info");
          return (
            <>
              {keyWarnings.map((w) => (
                <WarningBanner
                  key={w.id}
                  severity={w.severity}
                  title={w.title}
                  detail={w.detail}
                  actionLabel={w.stopUid ? "查看站点" : w.id === "unplaced" ? "看说明" : undefined}
                  onAction={w.stopUid ? () => openEditStop(w.stopUid!) : undefined}
                />
              ))}
              {infoWarnings.length > 0 && (
                <details className="group rounded-[22px] bg-surface-container-low px-4 py-2.5 text-[11.5px] font-semibold text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                  <summary className="cursor-pointer list-none py-0.5 text-[12px] font-extrabold text-on-surface-variant">
                    估算依据与出行提示（{infoWarnings.length}）
                  </summary>
                  <div className="mt-1.5 space-y-1.5">
                    {infoWarnings.map((w) => (
                      <p key={w.id} className="leading-relaxed">
                        <b className="text-on-surface">{w.title}</b>：{w.detail}
                      </p>
                    ))}
                  </div>
                </details>
              )}
            </>
          );
        })()}
      </div>

      {trip.stops.length === 0 ? (
        <div className="rounded-m3-lg bg-surface-low p-6 text-center shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-10">
          {(() => {
            const otherDay: DayId = trip.day === "day1" ? "day2" : "day1";
            const otherCount = dayStopCounts[otherDay];
            const otherLabel = otherDay === "day1" ? "12.26（Day 1）" : "12.27（Day 2）";
            const otherShort = otherDay === "day1" ? "12.26" : "12.27";
            if (otherCount <= 0) return null;
            return (
              <div className="mb-5 rounded-[20px] bg-secondary-container/75 px-4 py-3 text-left text-on-secondary-container">
                <p className="text-[12.5px] font-extrabold">
                  {otherLabel} 已有 {otherCount} 个站点（已完整保留，切换日期不会丢失）
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button size="xs" variant="filled" onClick={() => setDay(otherDay)}>
                    切回 {otherShort} 查看
                  </Button>
                  <Button size="xs" variant="outlined" onClick={() => copyDayTrip(otherDay, trip.day)}>
                    复制 {otherShort} 行程到今天
                  </Button>
                </div>
              </div>
            );
          })()}
          <div className="mx-auto grid size-16 place-items-center rounded-[24px] bg-primary-container text-on-primary-container">
            <Flame className="size-7" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-lg font-extrabold text-on-surface">行程还是空的</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-on-surface-variant">
            先挑几个最想去的官方已官宣展位或专区街道，再让循火替你算一条少走回头路的路线。也可以载入示例，看看一条完整路线长什么样。
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Button variant="filled" leadingIcon={<Compass />} onClick={() => setPage("explore")}>
              去「找摊」搜索添加
            </Button>
            <Button variant="tonal" leadingIcon={<Sparkles />} onClick={loadSample}>
              载入示例行程
            </Button>
            <Button variant="text" leadingIcon={<Plus />} onClick={openAdd}>
              自定义摊位
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {plan.scheduled.length > 0 && (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={(e) => setActiveDragId(String(e.active.id))}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveDragId(null)}
              accessibility={dndAccessibility}
            >
              <SortableContext items={placedUids} strategy={verticalListSortingStrategy}>
                <div className={cn("space-y-3 transition-opacity", optimizing && "pointer-events-none opacity-70")} aria-busy={optimizing || undefined}>
                  {plan.scheduled.map((item, index) => (
                    <SortableStopCard
                      key={item.stop.uid}
                      item={item}
                      index={index}
                      total={total}
                      leg={plan.legs[index]}
                      originShort={ORIGINS[plan.origin].short}
                      entryBufferMin={plan.entryBufferMin}
                      arrivalMin={plan.arrivalMin}
                      preGateWaitMin={plan.preGateWaitMin}
                      onEdit={() => openEditStop(item.stop.uid)}
                      onRemove={() => removeStop(item.stop.uid)}
                      onMove={(dir) => moveStop(item.stop.uid, dir)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* 返程 */}
          {plan.returnLeg && plan.returnMin !== null && (
            <div className="no-print flex gap-2.5 sm:gap-3">
              <div className="flex w-8 shrink-0 flex-col items-center">
                <div className="grid size-8 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                  <Flag className="size-4" aria-hidden="true" />
                </div>
              </div>
              <div className="min-w-0 flex-1 rounded-[24px] bg-surface-container-low px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div>
                    <p className="text-[13.5px] font-extrabold text-on-surface">
                      返程 · 回到 {ORIGINS[plan.origin].short}
                    </p>
                    <p className="mt-1 text-[12px] font-medium text-on-surface-variant">
                      预计 <span className="font-bold tabular text-on-surface">{formatHHMM(plan.returnMin)}</span> 到达 ·{" "}
                      {plan.returnLeg.gateOut ? `经 ${gateDirection(plan.returnLeg.gateOut)} 出馆 · ` : ""}
                      {plan.returnLeg.exitPortal
                        ? `从${EXIT_PORTALS[plan.returnLeg.exitPortal].short}离场 · `
                        : plan.returnLeg.entryChannel
                          ? `从${ENTRY_CHECKPOINTS[plan.returnLeg.entryChannel].label}原路离场 · `
                          : ""}
                      预估步行 {plan.returnLeg.walkMin} 分钟 · {formatDistance(plan.returnLeg.distanceM)}
                    </p>
                    {plan.returnLeg.exitPortal && (
                      <p className="mt-1 text-[11px] font-medium leading-snug text-on-surface-variant/85">
                        {EXIT_PORTALS[plan.returnLeg.exitPortal].transit}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 py-1.5 text-[11px] font-bold text-on-surface-variant">
                    <Hourglass className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">散场接驳 5 条线 · 15:00–19:00（P2 / 北广场）</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 待定位 */}
          {plan.unplaced.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 rounded-[22px] bg-tertiary-container/70 px-4 py-3 text-on-tertiary-container">
                <MapPin className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-extrabold">待定位 · {plan.unplaced.length} 个地点</p>
                  <p className="mt-0.5 text-[12px] font-medium leading-relaxed opacity-85">
                    点开站点，在「展馆」里手动选择馆号与分区，即可加入时间线与地图路线。
                  </p>
                </div>
              </div>
              {plan.unplaced.map((stop, idx) => (
                <div key={stop.uid} className="animate-pop-in">
                  <StopCardBody
                    stop={stop}
                    unplaced
                    canUp={idx > 0}
                    canDown={idx < plan.unplaced.length - 1}
                    onEdit={() => openEditStop(stop.uid)}
                    onRemove={() => removeStop(stop.uid)}
                    onMove={(dir) => moveStop(stop.uid, dir)}
                    dragHandle={
                      <span className="grid size-9 place-items-center rounded-full text-outline" title="待定位站点不计入路线，无需拖动">
                        <MapPin className="size-[17px]" aria-hidden="true" />
                      </span>
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* 添加更多 */}
          <div className="no-print flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              onClick={() => setPage("explore")}
              className="state-layer inline-flex h-13 flex-1 items-center justify-center gap-2 rounded-[22px] bg-surface-container-low px-4 text-[13.5px] font-bold text-on-surface-variant shadow-[inset_0_0_0_1.5px_dashed_var(--md-outline-variant)] transition-colors hover:bg-surface-container-high hover:text-on-surface"
            >
              <Plus className="size-[18px]" aria-hidden="true" />
              去「找摊」搜 10,148+ 摊位 / 企业展位
            </button>
            <button
              type="button"
              onClick={openAdd}
              className="state-layer inline-flex h-13 items-center justify-center gap-2 rounded-[22px] bg-surface-container-low px-4 text-[13.5px] font-bold text-on-surface-variant shadow-[inset_0_0_0_1.5px_dashed_var(--md-outline-variant)] transition-colors hover:bg-surface-container-high hover:text-on-surface"
            >
              <MapPin className="size-[18px]" aria-hidden="true" />
              自定义摊位
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ———————————————————— 地图预览 ———————————————————— */

function MapPreviewCard() {
  const { trip, plan, setPage } = useApp();
  const gateCount = countActiveGates(plan);
  const originDef = ORIGINS[plan.origin];
  return (
    <section className="no-print rounded-[30px] bg-surface-low p-2.5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
      <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-container text-on-primary-container">
            <MapIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[14.5px] font-extrabold text-on-surface">四叶草 · 路线速览</h2>
            <p className="truncate text-[11px] font-medium text-on-surface-variant">NECC 底图 · 9 馆轮廓 · 馆门进出</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPage("map")}
          className="state-layer inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-bold text-primary"
        >
          2D / 3D 地图
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid gap-2.5">
        <button
          type="button"
          onClick={() => setPage("map")}
          aria-label="打开完整展馆地图（含 2D 缩放与 3D 沙盘）"
          className="relative block w-full self-start overflow-hidden rounded-[24px] text-left transition-transform duration-300 ease-[var(--ease-spring)] active:scale-[0.985]"
        >
          <div className="aspect-[1121/1281] w-full">
            <MapSvg compact showSoftZones={trip.avoidCrowd} />
          </div>
          {plan.scheduled.length === 0 && (
            <span className="absolute inset-x-3 bottom-3 rounded-full bg-surface-lowest/90 px-3 py-2 text-center text-[11px] font-bold text-on-surface-variant shadow-soft backdrop-blur">
              添加站点后，这里会画出你的路线
            </span>
          )}
        </button>

        <div className="flex min-w-0 flex-col justify-between gap-3 rounded-[24px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-wide text-on-surface-variant/80">
              参考起点 / 返程点
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[14px] font-extrabold text-on-surface">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-inverse-surface text-[10px] font-extrabold text-inverse-on-surface">
                起
              </span>
              {originDef.short}
            </p>
            <p className="mt-1 text-[11px] font-semibold leading-snug text-on-surface-variant">{originDef.label}</p>

            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold text-on-surface-variant">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface-container-high px-2">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                已定位 {plan.scheduled.length} 站
              </span>
              {gateCount > 0 && (
                <span className="inline-flex h-6 items-center gap-1 rounded-full bg-surface-container-high px-2">
                  <DoorOpen className="size-3" aria-hidden="true" />
                  经 {gateCount} 个馆门点
                </span>
              )}
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface-container-high px-2">
                <span
                  className={cn("size-1.5 rounded-full", trip.avoidCrowd ? "bg-success" : "bg-outline")}
                  aria-hidden="true"
                />
                拥堵避让 {trip.avoidCrowd ? "已开启" : "未开启"}
              </span>
              {plan.unplaced.length > 0 && (
                <span className="inline-flex h-6 items-center gap-1 rounded-full bg-tertiary-container px-2 text-on-tertiary-container">
                  待定位 {plan.unplaced.length} 个
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-medium leading-relaxed text-on-surface-variant">
              场馆建筑不可穿越，跨馆经馆门通行；入场经对应检票口，场内只走馆门与通道，返程按所选离场方式。缩略图显示站点与路线，完整出入口图层见地图页。
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-semibold text-on-surface-variant/85">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-primary" aria-hidden="true" />
                步行路线
              </span>
              {trip.avoidCrowd && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full border border-dashed border-secondary bg-secondary/15" aria-hidden="true" />
                  拥堵区
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ———————————————————— 规划参数 ———————————————————— */

function PlanSettingsCard() {
  const {
    trip,
    plan,
    setTicket,
    setTicketStatus,
    setQueueMin,
    setCrowd,
    setOrigin,
    setAvoidCrowd,
    setCoser,
    setExitMode,
    setArrivalMode,
    setArrivalMin,
    setDepartureMode,
    setExitOrigin,
    showToast
  } = useApp();
  const arrivalMode: ArrivalMode = trip.arrivalMode ?? "metro";
  const departureMode: DepartureMode = trip.departureMode ?? "metro";
  const exitOrigin: OriginId = trip.exitOrigin ?? trip.origin;
  const arrivalModes: Array<{ id: ArrivalMode; label: string }> = [
    { id: "metro", label: "地铁" },
    { id: "bus", label: "公交" },
    { id: "taxi", label: "出租/网约" },
    { id: "parking", label: "停车场" }
  ];
  const departureModes: Array<{ id: DepartureMode; label: string }> = [
    { id: "metro", label: "地铁" },
    { id: "bus", label: "公交接驳" },
    { id: "taxi", label: "出租/网约" },
    { id: "parking", label: "停车场" },
    { id: "wander", label: "闲逛至闭馆" }
  ];
  const sliderPct = Math.round((trip.queueMin / MAX_QUEUE_MIN) * 100);
  const entryMin = TICKETS[trip.ticket].entryMin;
  const earliestArrivalMeta = getEarliestArrivalMeta(arrivalMode, trip.origin, trip.ticket);
  const departMin = plan.departHubMin;
  const arrivalPresets = [
    { label: earliestArrivalMeta.presetLabel, min: earliestArrivalMeta.min },
    ...(earliestArrivalMeta.min < 7 * 60 + 30 ? [{ label: "07:30", min: 7 * 60 + 30 }] : []),
    ...(earliestArrivalMeta.min < 8 * 60 + 30 ? [{ label: "08:30", min: 8 * 60 + 30 }] : []),
    { label: `开馆 ${formatHHMM(entryMin)}`, min: entryMin }
  ];
  const handleArrivalTimeChange = (raw: string) => {
    const parsed = parseHHMM(raw);
    if (parsed === null) return;
    if (parsed < earliestArrivalMeta.min) {
      setArrivalMin(earliestArrivalMeta.min);
      showToast(
        arrivalMode === "metro"
          ? `早于首班到站，已调整为 ${formatHHMM(earliestArrivalMeta.min)}`
          : `不鼓励夜排，已调整为最早 ${formatHHMM(earliestArrivalMeta.min)}`,
        { tone: "danger" }
      );
      return;
    }
    if (parsed > LATEST_ARRIVAL_MIN) {
      setArrivalMin(LATEST_ARRIVAL_MIN);
      showToast("已晚于 16:00 最晚入场时间，已调整为 16:00", { tone: "danger" });
      return;
    }
    setArrivalMin(parsed);
  };
  const entryCp = ENTRY_CHECKPOINTS[plan.entryChannel];
  const returnExit = plan.returnLeg?.exitPortal ? EXIT_PORTALS[plan.returnLeg.exitPortal] : null;
  const exitModeOptions: Array<{ value: ExitMode; label: string; hint: string }> = [
    { value: "reference", label: "官方馆间出口（分时）", hint: "CP33 官方离场路线：西出口开放至 15:00 左右；约 15:00 起 5/6 馆间、3 馆/北登录厅间、1/8 馆间启用" },
    { value: "portal", label: "经入场口原路", hint: "从原入场检票口离场并沿外环回起点（简化假设）" }
  ];

  const ticketOptions: Array<{ id: TicketId; name: string; price: number; entry: string; tag: string }> = [
    { id: "regular", name: "普通票", price: 108, entry: "10:00", tag: "单日 · 参考入场" },
    { id: "vip", name: "VIP 票", price: 188, entry: "09:40", tag: "提前 20 分钟通道" }
  ];

  const crowdOptions: Array<{ value: Crowd; label: string }> = [
    { value: "calm", label: CROWD_META.calm.label },
    { value: "normal", label: CROWD_META.normal.label },
    { value: "busy", label: CROWD_META.busy.label }
  ];

  return (
    <section className="no-print rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-on-surface">规划参数</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">按你的票种与现场节奏，实时重算整条时间线。</p>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
          <Timer className="size-[18px]" aria-hidden="true" />
        </span>
      </div>

      {/* 票种 */}
      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="whitespace-nowrap text-[12.5px] font-extrabold tracking-wide text-on-surface-variant">票种</h3>
          <span className="whitespace-nowrap text-[11px] font-semibold text-on-surface-variant/80">单日单次入场 · 禁二次入场</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="选择票种">
          {ticketOptions.map((opt) => {
            const selected = trip.ticket === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTicket(opt.id)}
                className={cn(
                  "relative rounded-[22px] px-3.5 py-3 text-left transition-[background-color,box-shadow,transform] duration-200 ease-[var(--ease-spring)] active:scale-[0.98]",
                  selected
                    ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                    : "bg-surface-container-low text-on-surface shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap text-[13.5px] font-extrabold">{opt.name}</span>
                  {selected && (
                    <span className="grid size-5 place-items-center rounded-full bg-secondary text-on-secondary">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="font-display text-[24px] font-extrabold leading-none tracking-tight tabular">¥{opt.price}</span>
                </div>
                <p className="mt-1.5 text-[11px] font-semibold opacity-75">参考入场 {opt.entry} · {opt.tag}</p>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant/85">
          参考入场时间以官方票面为准；随票无料仅 CPP 购票可领；周边套票（¥156 / ¥186 / ¥296）按对应普通票 / VIP 票入场，详见情报页。
        </p>
      </div>

      {/* 入场通道 / 付费区 */}
      <div className="mt-4 rounded-[20px] bg-surface-container-low px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[12.5px] font-extrabold text-on-surface">入场通道 · 付费区</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-on-surface-variant">
              {trip.ticket === "vip"
                ? "VIP 票走 2 号馆与 1 号馆之间通道的 VIP 入口（含特殊着装 VIP），经北广场前往；安检检票后无需进入缓冲区，可直接入场。"
                : trip.coser
                  ? "已选特殊着装 / COSER 普票：分流点后走官方橙色路线，沿涞港路北上至东登录厅安检及检票。"
                  : "普通票：官方蓝色路线，2 号线 5/6 号口出站经南广场，在 7.1 馆安检检票后进入缓冲区。"}
            </p>
          </div>
          {trip.ticket === "regular" && (
            <div className="flex shrink-0 flex-col items-center gap-1">
              <Switch checked={trip.coser} onChange={setCoser} label="特殊着装（COSER 普票通道）" />
              <span className="text-[10px] font-bold text-on-surface-variant">COSER</span>
            </div>
          )}
        </div>
        <p className="mt-2 rounded-[14px] bg-surface-container-low px-3 py-2 text-[11px] leading-relaxed text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <b className="text-on-surface">{entryCp.short}</b> · {entryCp.metro}
        </p>
      </div>

      {/* 预计到场时间（支持提前排队，最早 06:00 / 地铁首班） */}
      <div className="mt-3 rounded-[20px] bg-surface-container-low px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="arrival-time" className="whitespace-nowrap text-[12.5px] font-extrabold text-on-surface">
            预计到场时间
          </label>
          <input
            id="arrival-time"
            type="time"
            min={formatHHMM(earliestArrivalMeta.min)}
            max={formatHHMM(LATEST_ARRIVAL_MIN)}
            value={formatHHMM(plan.arrivalMin)}
            onChange={(e) => handleArrivalTimeChange(e.target.value)}
            className="h-8 rounded-full bg-surface-lowest px-3 font-display text-[12.5px] font-extrabold tabular text-on-surface shadow-[inset_0_0_0_1px_var(--md-outline-variant)] focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="快速选择到场时间">
          {arrivalPresets.map((preset) => {
            const active = plan.arrivalMin === preset.min;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => setArrivalMin(preset.min === entryMin ? undefined : preset.min)}
                className={cn(
                  "state-layer h-7 rounded-full px-2.5 text-[11.5px] font-bold transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant">
          {plan.preGateWaitMin > 0 ? (
            <>
              <b className="text-primary">{formatHHMM(plan.arrivalMin)} 抵达</b> · 开馆前候场{" "}
              <b className="tabular text-on-surface">{formatDuration(plan.preGateWaitMin)}</b> · {formatHHMM(entryMin)} 开闸后缓冲{" "}
              {trip.queueMin} 分 → <b className="tabular text-on-surface">{formatHHMM(departMin)}</b> 开始进馆
            </>
          ) : (
            <>{earliestArrivalMeta.note}</>
          )}
        </p>
      </div>

      {/* 高级设置（入场缓冲 / 人流 / 起终点 / 离场模式 / 绕行） */}
      <details className="group mt-3 rounded-[20px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[12.5px] font-extrabold text-on-surface-variant">
          <span>
            高级设置
            <span className="ml-1.5 text-[11px] font-bold text-primary">
              · {formatHHMM(plan.arrivalMin)}到 · {ORIGINS[trip.origin].short} · 缓冲 {trip.queueMin}分
            </span>
          </span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>

        <div className="mt-3 space-y-4 border-t border-outline-variant/50 pt-3">
          {/* 返程出口 / 离场方式 */}
          <div>
            <h3 className="text-[12px] font-extrabold text-on-surface">返程出口</h3>
            <div className="mt-2 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="返程离场方式">
              {exitModeOptions.map((opt) => {
                const selected = trip.exitMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={opt.hint}
                    onClick={() => setExitMode(opt.value)}
                    className={cn(
                      "state-layer inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-[14px] px-2 text-[11.5px] font-bold transition-colors",
                      selected
                        ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                        : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                    )}
                  >
                    {selected && <Check className="size-3 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-on-surface-variant">
              {returnExit
                ? `${returnExit.short} · ${returnExit.transit}`
                : trip.origin === "central"
                  ? "场内步行回中央广场"
                  : `原路从 ${entryCp.short} 离场`}
            </p>
          </div>

          {/* 入场缓冲 */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="queue-buffer" className="whitespace-nowrap text-[12px] font-extrabold text-on-surface">
                入场缓冲
              </label>
              <span className="shrink-0 whitespace-nowrap font-display text-[12px] font-extrabold tabular text-primary">
                {trip.queueMin} 分钟
              </span>
            </div>
            <input
              id="queue-buffer"
              type="range"
              min={0}
              max={MAX_QUEUE_MIN}
              step={5}
              value={trip.queueMin}
              onChange={(e) => setQueueMin(Number(e.target.value))}
              aria-valuetext={`${trip.queueMin} 分钟`}
              className="m3-slider mt-1"
              style={{ "--slider-pct": `${sliderPct}%` } as CSSProperties}
            />
            <p className="mt-1 text-[11px] font-semibold text-on-surface-variant">
              {plan.preGateWaitMin > 0
                ? `${formatHHMM(plan.arrivalMin)} 到场 · ${TICKETS[trip.ticket].entry} 开闸 · 预计进馆 ${formatHHMM(departMin)}`
                : `入场 ${formatHHMM(Math.max(plan.arrivalMin, entryMin))} · 预计进馆 ${formatHHMM(departMin)}`}
            </p>
          </div>

          {/* 人流强度 */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="whitespace-nowrap text-[12px] font-extrabold text-on-surface">步行速度 / 人流</h3>
              <span className="whitespace-nowrap text-[10.5px] font-semibold text-on-surface-variant">{CROWD_META[trip.crowd].hint}</span>
            </div>
            <SegmentedControl
              options={crowdOptions}
              value={trip.crowd}
              onChange={setCrowd}
              ariaLabel="人流强度"
              size="sm"
              fullWidth
              className="mt-1.5"
            />
          </div>

          {/* 到达方式（头） */}
          <div>
            <h3 className="text-[12px] font-extrabold text-on-surface">到达起点（头）</h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="到达交通方式">
              {arrivalModes.map((m) => {
                const selected = arrivalMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setArrivalMode(m.id)}
                    className={cn(
                      "state-layer inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[12px] font-bold transition-colors",
                      selected
                        ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                        : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                    )}
                  >
                    {selected && <Check className="size-3 shrink-0" aria-hidden="true" />}
                    {m.label}
                  </button>
                );
              })}
            </div>
            {arrivalMode === "metro" && (
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="到达地铁站点">
                {(
                  [
                    { id: "west", label: "2号线 5/6口" },
                    { id: "north", label: "17号线 15口" },
                    { id: "central", label: "已入场·中央广场" }
                  ] as const
                ).map((o) => {
                  const selected = trip.origin === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOrigin(o.id)}
                      className={cn(
                        "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-bold transition-colors",
                        selected ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1.5 text-[11px] leading-relaxed text-on-surface-variant">
              {arrivalMode === "bus"
                ? "南广场 / 盈港东路周边公交站下车后按票种通道入场。"
                : arrivalMode === "taxi"
                  ? trip.ticket === "vip"
                    ? "VIP 官方推荐下客：崧泽大道（北广场）。"
                    : trip.coser
                      ? "特殊着装普票官方推荐下客：涞港路（东登录厅）。"
                      : "普通票官方推荐下客：盈港东路（南广场）。"
                  : arrivalMode === "parking"
                    ? trip.ticket === "vip"
                      ? "VIP 推荐停车：北广场停车场。"
                      : trip.coser
                        ? "特殊着装普票推荐停车：P8 地面停车场。"
                        : "普通票推荐停车：P3 地面停车场。"
                    : ORIGINS[trip.origin].blurb}
            </p>
          </div>

          {/* 离场方式（尾） */}
          <div>
            <h3 className="text-[12px] font-extrabold text-on-surface">离场终点（尾）</h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="离场交通方式">
              {departureModes.map((m) => {
                const selected = departureMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDepartureMode(m.id)}
                    className={cn(
                      "state-layer inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[12px] font-bold transition-colors",
                      selected
                        ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                        : "bg-surface-container text-on-surface-variant hover:text-on-surface"
                    )}
                  >
                    {selected && <Check className="size-3 shrink-0" aria-hidden="true" />}
                    {m.label}
                  </button>
                );
              })}
            </div>
            {departureMode !== "wander" && (
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="离场目标位置">
                {(departureMode === "metro"
                  ? ([
                      { id: "west", label: "2号线 9号口" },
                      { id: "north", label: "17号线 15口" }
                    ] as const)
                  : departureMode === "bus"
                    ? ([
                        { id: "west", label: "P2 接驳(15:00起)" },
                        { id: "north", label: "北广场(16:00起)" }
                      ] as const)
                    : departureMode === "taxi"
                      ? ([
                          { id: "north", label: "P15 网约车" },
                          { id: "east", label: "丽宝广场(800m)" }
                        ] as const)
                      : ([
                          { id: "south", label: "P2 / P3 侧" },
                          { id: "north", label: "北广场停车场" }
                        ] as const)
                ).map((o) => {
                  const selected = exitOrigin === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setExitOrigin(o.id)}
                      className={cn(
                        "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-bold transition-colors",
                        selected ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1.5 text-[11px] leading-relaxed text-on-surface-variant">
              {departureMode === "wander"
                ? "不规划强制返程步行；最后站结束后自由逛展至 17:00 自然闭馆。"
                : departureMode === "bus"
                  ? "5 条散场接驳专线 15:00–19:00（约 15 分/班，人满即发）。"
                  : departureMode === "taxi"
                    ? "网约车推荐北出口 → P15 地面停车场，或东出口步行约 800 m 至丽宝广场。"
                    : departureMode === "parking"
                      ? "按所选停车场方位优化末站出口。"
                      : "2 号线散场经天桥进 9 号口；17 号线从北出口前往 15 号口。"}
            </p>
          </div>

          {/* 拥堵避让权重 */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-[12px] font-extrabold text-on-surface">绕开排队与窄道</h3>
              <p className="text-[10.5px] text-on-surface-variant">建筑碰撞规避始终开启</p>
            </div>
            <Switch checked={trip.avoidCrowd} onChange={setAvoidCrowd} label="绕开排队与窄道" />
          </div>
        </div>
      </details>
    </section>
  );
}

/* ———————————————————— 页面 ———————————————————— */

export default function PlanPage() {
  void MapPreviewCard;
  return (
    <div className="space-y-3">
      <HeroCard />
      <StopsSection />
      <PlanSettingsCard />
    </div>
  );
}

