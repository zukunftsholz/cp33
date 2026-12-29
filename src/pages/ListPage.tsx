import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Backpack,
  BatteryCharging,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CloudOff,
  Coins,
  FileCheck2,
  Info,
  ListChecks,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Wallet,
  X
} from "lucide-react";
import { TICKETS } from "../data/event";
import { ORIGINS } from "../data/map";
import {
  BUDGET_META,
  combinedBudgetSummary,
  formatHHMM
} from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { AttendMode, BudgetCategory, DayId, Stop } from "../types";
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  ProgressBar,
  ProgressRing,
  SegmentedControl,
  cn
} from "../components/ui";

interface CheckDef {
  id: string;
  label: string;
  hint?: string;
  tag?: string;
}

const DOC_ITEMS: CheckDef[] = [
  { id: "doc-id", label: "身份证原件", hint: "购票时填写的本人身份证原件；现场刷证 + 人脸识别核验", tag: "最关键" },
  { id: "doc-ticket", label: "电子票二维码", hint: "入场以身份证原件 + 人脸识别为准；二维码用于领取特典，订单截图无效", tag: "最关键" },
  { id: "doc-quiz", label: "同人礼仪答题已通过", hint: "CPP 注册时完成；蓝花火 / 会员购 / 奇谷米 / 携程在购票页完成" },
  { id: "doc-outfit", label: "特殊装扮预登记已通过", hint: "cos 等非日常着装 · 12.22 24:00 截止；仅 CPP / 小芒 / 奇谷米 / 携程订单可登记", tag: "12.22 截止" },
  { id: "doc-minor", label: "未成年人承诺书已回传", hint: "14–17 周岁 · 12.24 24:00 前发至 infoReg@comicup.team（监护人及购票人签字）", tag: "仅需者" },
  { id: "doc-time", label: "确认入场时间与票种", hint: "VIP 参考 9:40 / 普通票 10:00 / 最晚入场 16:00；单日票当日有效，一票限一人一日内进出一次（禁二次入场）" },
  { id: "doc-route", label: "行程与地图已离线保存", hint: "本应用已缓存到本机；可再导出 JSON 或截图备份" },
  { id: "doc-cash", label: "现金零钱", hint: "馆内信号可能拥堵，扫码失败时备用" },
  { id: "doc-weather", label: "查好天气与交通", hint: "12/26 早晨上海发布 -1～9℃、阵风 6–7 级（青浦预警 7–9 级、26–27 日晨 -4～-6℃）、体感约 -6～-8℃，郊区有冰冻；帽子手套暖宝宝，防风保暖优先；散场接驳 / 分时出口按官方路线" }
];

const GEAR_ITEMS: CheckDef[] = [
  { id: "gear-power", label: "充电宝（满电）", hint: "排队与找摊都费电，拍摊宣/付款更要电" },
  { id: "gear-shoes", label: "舒适步行鞋", hint: "四叶草一天 2 万步起，别穿新鞋" },
  { id: "gear-water", label: "水杯 / 饮用水", hint: "馆内餐饮排队，随时补水" },
  { id: "gear-snack", label: "能量零食 / 巧克力", hint: "排队与赶场时补充体力" },
  { id: "gear-bag", label: "无料交换袋 / 购物袋", hint: "装本子与谷子，最好有拉链或手提" },
  { id: "gear-stamp", label: "集章册", hint: "参加专区/街道集章活动时携带（规则以街委为准）" },
  { id: "gear-coat", label: "保暖外套 / 暖宝宝", hint: "清晨排队冷、馆内热，外套好穿脱" },
  { id: "gear-med", label: "常用药 / 创可贴", hint: "久站磨脚、头痛胃痛时用得上" },
  { id: "gear-umbrella", label: "折叠伞", hint: "12 月上海可能阴雨，排队在户外" },
  { id: "gear-budget", label: "预算与冷静清单", hint: "先设上限，留 20% 机动；拍照后想 10 分钟再买" }
];

const CAP_STORAGE_KEY = "cp33-budget-cap-v1";

function loadCap(): number | null {
  try {
    const raw = localStorage.getItem(CAP_STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  } catch {
    return null;
  }
}

function CheckRow({
  checked,
  label,
  hint,
  tag,
  critical,
  onToggle,
  onRemove
}: {
  checked: boolean;
  label: string;
  hint?: string;
  tag?: string;
  critical?: boolean;
  onToggle: () => void;
  onRemove?: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-start gap-3 rounded-[18px] px-2.5 py-2.5 transition-colors sm:px-3",
        checked ? "bg-surface-container-low/60" : "hover:bg-surface-container-low"
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={onToggle}
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
      >
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 grid size-6 shrink-0 place-items-center rounded-[8px] transition-all duration-200 ease-[var(--ease-spring)]",
            checked
              ? "bg-primary text-on-primary shadow-[0_6px_12px_-6px_color-mix(in_oklab,var(--md-primary)_62%,transparent)]"
              : "bg-surface-lowest shadow-[inset_0_0_0_2px_var(--md-outline)] group-hover:shadow-[inset_0_0_0_2px_var(--md-primary)]"
          )}
        >
          {checked && <Check className="size-4" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={cn(
                "text-[13.5px] font-bold leading-snug transition-colors",
                checked ? "text-on-surface-variant line-through decoration-on-surface-variant/50" : "text-on-surface"
              )}
            >
              {label}
            </span>
            {critical && !checked && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-primary-container px-2 py-0.5 text-[9.5px] font-extrabold leading-none text-on-primary-container">必带</span>
            )}
            {tag && tag !== "最关键" && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-tertiary-container px-2 py-0.5 text-[9.5px] font-extrabold leading-none text-on-tertiary-container">
                {tag}
              </span>
            )}
          </span>
          {hint && (
            <span className={cn("mt-1 block text-[11.5px] leading-relaxed", checked ? "text-on-surface-variant/60" : "text-on-surface-variant")}>
              {hint}
            </span>
          )}
        </span>
      </button>
      {onRemove && (
        <IconButton label={`删除自定义清单项：${label}`} variant="ghost" size="sm" onClick={onRemove} className="shrink-0 opacity-70 hover:opacity-100">
          <X />
        </IconButton>
      )}
    </div>
  );
}

function AddCheckRow({
  group,
  placeholder
}: {
  group: "docs" | "gear";
  placeholder: string;
}) {
  const { addCustomCheck } = useApp();
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-1 flex items-center gap-2 px-2 pt-2 sm:px-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        addCustomCheck(value, group);
        setValue("");
      }}
    >
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={60}
        placeholder={placeholder}
        aria-label={group === "docs" ? "添加自定义证件/票务准备项" : "添加自定义随身物品"}
        className="m3-input min-w-0 flex-1 !min-h-11 !rounded-full !text-[13px]"
      />
      <Button type="submit" variant="tonal" size="md" leadingIcon={<Plus />} disabled={!value.trim()} className="shrink-0">
        添加
      </Button>
    </form>
  );
}

function BudgetRow({
  stop,
  dayBadge,
  onTogglePaid,
  onEdit
}: {
  stop: Stop;
  dayBadge?: string;
  onTogglePaid: () => void;
  onEdit: () => void;
}) {
  const b = stop.budget!;
  const meta = BUDGET_META[b.category];
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-[14px] text-[16px]", meta.tone)} aria-hidden="true">
        {meta.emoji}
      </span>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 rounded-lg text-left">
        <span className="flex items-center gap-1.5">
          {dayBadge && (
            <span className="shrink-0 whitespace-nowrap rounded-full bg-primary-container px-1.5 py-0.5 font-display text-[9.5px] font-extrabold leading-none text-on-primary-container">
              {dayBadge}
            </span>
          )}
          <span className="block truncate text-[13px] font-bold text-on-surface hover:text-primary">{stop.name}</span>
        </span>
        <span className="mt-0.5 block truncate text-[11px] font-semibold text-on-surface-variant">
          {meta.label}
          {stop.hall !== "TBD" ? " · 已定位" : " · 待定位"}
        </span>
      </button>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="whitespace-nowrap font-display text-[15px] font-extrabold tabular text-on-surface">¥{b.amount}</span>
        <button
          type="button"
          onClick={onTogglePaid}
          aria-pressed={b.bought}
          aria-label={`${stop.name}：标记为${b.bought ? "待付" : "已付"}`}
          className={cn(
            "state-layer inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[10.5px] font-extrabold transition-colors",
            b.bought ? "bg-success-container text-on-success-container" : "bg-surface-container-high text-on-surface-variant"
          )}
        >
          {b.bought ? <Check className="size-3" aria-hidden="true" /> : null}
          {b.bought ? "已付 / 已预约" : "现场待付"}
        </button>
      </div>
    </li>
  );
}

export default function ListPage() {
  const {
    trip,
    tripsByDay,
    attendMode,
    setAttendMode,
    plan,
    plansByDay,
    setDay,
    checklist,
    toggleCheck,
    removeCustomCheck,
    resetChecklist,
    openEditStop,
    updateStopForDay,
    setPage,
    openShare,
    openMemorial
  } = useApp();

  const [cap, setCap] = useState<number | null>(loadCap);
  const [editingCap, setEditingCap] = useState(false);
  const [capInput, setCapInput] = useState("");
  const [capError, setCapError] = useState("");

  useEffect(() => {
    try {
      if (cap === null) localStorage.removeItem(CAP_STORAGE_KEY);
      else localStorage.setItem(CAP_STORAGE_KEY, String(cap));
    } catch {
      /* noop */
    }
  }, [cap]);

  const allDefs: Array<CheckDef & { group: "docs" | "gear" }> = useMemo(
    () => [
      ...DOC_ITEMS.map((d) => ({ ...d, group: "docs" as const })),
      ...GEAR_ITEMS.map((d) => ({ ...d, group: "gear" as const }))
    ],
    []
  );
  const customDefs = checklist.customItems.map((it) => ({
    id: it.id,
    label: it.label,
    group: it.group,
    hint: "自定义项目",
    custom: true
  }));
  const totalCheckCount = allDefs.length + customDefs.length;
  const checkedCount =
    allDefs.filter((d) => checklist.checked[d.id]).length +
    customDefs.filter((d) => checklist.checked[d.id]).length;
  const readiness = totalCheckCount > 0 ? Math.round((checkedCount / totalCheckCount) * 100) : 0;
  const criticalLeft = ["doc-id", "doc-ticket"].filter((id) => !checklist.checked[id]).length;

  const activeDays: DayId[] = useMemo(
    () => (attendMode === "both" ? ["day1", "day2"] : [attendMode]),
    [attendMode]
  );

  const summary = useMemo(
    () =>
      combinedBudgetSummary(
        activeDays.map((d) => ({
          day: d,
          stops: tripsByDay[d].stops,
          ticket: tripsByDay[d].ticket
        }))
      ),
    [activeDays, tripsByDay]
  );
  const paidTotal = summary.boughtTotal;
  const unpaidTotal = Math.max(0, summary.plannedTotal - paidTotal);
  const paidPct = summary.plannedTotal > 0 ? Math.round((paidTotal / summary.plannedTotal) * 100) : 0;
  const capRemaining = cap !== null ? cap - summary.plannedTotal : null;

  const breakdown = [
    { key: "ticket", label: "门票", emoji: "🎫", amount: summary.ticketCost, tone: "bg-primary/85 text-on-primary" },
    ...summary.byCategory.map((c) => ({
      key: c.category,
      label: BUDGET_META[c.category].label,
      emoji: BUDGET_META[c.category].emoji,
      amount: c.amount,
      tone: "bg-surface-container-high text-on-surface"
    }))
  ];

  function startEditCap() {
    setCapInput(cap !== null ? String(cap) : String(Math.max(500, Math.ceil((summary.plannedTotal + 200) / 100) * 100)));
    setCapError("");
    setEditingCap(true);
  }

  function saveCap() {
    const n = Number(capInput);
    if (!Number.isFinite(n) || n <= 0) {
      setCapError("请输入大于 0 的预算上限金额");
      return;
    }
    setCap(Math.round(n));
    setEditingCap(false);
    setCapError("");
  }

  const capPct = cap !== null && cap > 0 ? Math.min(100, Math.round((summary.plannedTotal / cap) * 100)) : 1;

  return (
    <div className="space-y-5">
      {/* 页头 */}
      <header className="no-print flex flex-col gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-extrabold leading-[1.15] tracking-[-0.03em] text-on-surface">
            行前清单 & 预算
          </h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
            展后战利品核账与复盘 · 全部保存在本机，离线可用。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="tonal" size="sm" leadingIcon={<Award />} onClick={openMemorial}>
            纪念卡
          </Button>
          <Button variant="outlined" size="sm" leadingIcon={<Printer />} onClick={openShare}>
            分享 / 导出
          </Button>
          <Button
            variant="text"
            size="sm"
            leadingIcon={<Trash2 />}
            onClick={resetChecklist}
            className="!text-on-surface-variant"
          >
            重置清单
          </Button>
        </div>
        <SegmentedControl
          options={[
            { value: "day1", label: "仅 12.26" },
            { value: "day2", label: "仅 12.27" },
            { value: "both", label: "两天都去" }
          ]}
          value={attendMode}
          onChange={(v) => setAttendMode(v as AttendMode)}
          ariaLabel="选择参展天数"
          size="sm"
          fullWidth
        />
      </header>

      {/* 顶部摘要 */}
      <section className="grid gap-3 @min-[480px]:grid-cols-2" aria-label="行前概览">
        {/* 完成度 */}
        <div className="flex items-center gap-4 rounded-[28px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <ProgressRing value={readiness} size={84} stroke={9} tone={readiness === 100 ? "success" : "primary"} label={`行前准备完成度 ${readiness}%`}>
            <span className="whitespace-nowrap font-display text-[21px] font-extrabold leading-none tabular text-on-surface">{readiness}%</span>
            <span className="mt-1 whitespace-nowrap text-[9.5px] font-bold text-on-surface-variant">已准备</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="whitespace-nowrap text-[11.5px] font-bold uppercase tracking-wide text-on-surface-variant">行前完成度</p>
            <p className="mt-1 whitespace-nowrap font-display text-[23px] font-extrabold leading-none tabular text-on-surface">
              {checkedCount}
              <span className="ml-1 text-[13px] font-bold text-on-surface-variant">/ {totalCheckCount} 项</span>
            </p>
            <p className="mt-2 text-[11.5px] font-semibold leading-relaxed text-on-surface-variant">
              {criticalLeft === 0 ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <CircleCheck className="size-3.5" aria-hidden="true" />
                  身份证与电子票已就绪
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-primary">
                  <CircleAlert className="size-3.5" aria-hidden="true" />
                  还有 {criticalLeft} 项关键证件/票务未勾选
                </span>
              )}
            </p>
          </div>
        </div>

        {/* 现场状态 */}
        <div className="rounded-[28px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="whitespace-nowrap text-[11.5px] font-bold uppercase tracking-wide text-on-surface-variant">
                {attendMode === "both" ? "双日速览" : "现场速览"}
              </p>
              <p className="mt-1 whitespace-nowrap font-display text-[23px] font-extrabold leading-none tabular text-on-surface">
                {attendMode === "both" ? (
                  <>
                    {plansByDay.day1.scheduled.length + plansByDay.day2.scheduled.length} 站
                    <span className="mx-1.5 text-outline">·</span>
                    {plansByDay.day1.totalWalkMin + plansByDay.day2.totalWalkMin} 分
                  </>
                ) : (
                  <>
                    {plan.scheduled.length} 站
                    <span className="mx-1.5 text-outline">·</span>
                    {plan.returnMin !== null ? formatHHMM(plan.returnMin) : "--:--"}
                  </>
                )}
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-secondary-container text-on-secondary-container">
              <Backpack className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-[11.5px] font-semibold leading-relaxed text-on-surface-variant">
            {attendMode === "both"
              ? `Day 1 ${plansByDay.day1.scheduled.length} 站 · Day 2 ${plansByDay.day2.scheduled.length} 站 · 合计步行 ${plansByDay.day1.totalWalkMin + plansByDay.day2.totalWalkMin} 分钟`
              : plan.scheduled.length > 0
                ? `预计 ${plan.returnMin !== null ? formatHHMM(plan.returnMin) : "--:--"} 回到${ORIGINS[plan.origin].short} · 步行 ${plan.totalWalkMin} 分钟`
                : "还没有可定位的站点，去行程页添加展位吧。"}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {attendMode === "both" ? (
              <>
                <Badge tone="teal" icon={<Ticket />}>
                  12.26 {TICKETS[tripsByDay.day1.ticket].short} ¥{TICKETS[tripsByDay.day1.ticket].price}
                </Badge>
                <Badge tone="teal" icon={<Ticket />}>
                  12.27 {TICKETS[tripsByDay.day2.ticket].short} ¥{TICKETS[tripsByDay.day2.ticket].price}
                </Badge>
              </>
            ) : (
              <Badge tone="teal" icon={<Ticket />}>
                {TICKETS[tripsByDay[attendMode].ticket].name} ¥{TICKETS[tripsByDay[attendMode].ticket].price}
              </Badge>
            )}
            <Badge tone="neutral" icon={<CloudOff />}>
              本机离线保存
            </Badge>
          </div>
        </div>

        {/* 预算 */}
        <div className="rounded-[28px] bg-surface-low @min-[480px]:col-span-2 p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="whitespace-nowrap text-[11.5px] font-bold uppercase tracking-wide text-on-surface-variant">计划总预算</p>
              <p className="mt-1 whitespace-nowrap font-display text-[32px] font-extrabold leading-none tracking-[-0.03em] tabular text-on-surface">
                <span className="mr-0.5 text-[17px] font-bold text-on-surface-variant">¥</span>
                {summary.plannedTotal.toLocaleString("zh-CN")}
              </p>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-[16px] bg-primary-container text-on-primary-container">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-on-surface-variant">
            <span className="whitespace-nowrap">
              已付 / 已预约 <b className="tabular text-success">¥{paidTotal}</b>
            </span>
            <span className="whitespace-nowrap">
              待付 <b className="tabular text-on-surface">¥{unpaidTotal}</b>
            </span>
          </div>
          <ProgressBar value={paidPct} tone="success" className="mt-2" label="已支付占比" />
        </div>
      </section>

      <div className="space-y-4">
        {/* 清单 */}
        <div className="min-w-0 space-y-4">
          <section className="rounded-[30px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-primary-container text-on-primary-container">
                  <ListChecks className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">行前准备清单</h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                    勾选进度自动保存在本机；带截止日的项目请优先处理。
                  </p>
                </div>
              </div>
              <Badge tone={readiness === 100 ? "success" : "neutral"}>
                {checkedCount} / {totalCheckCount} 已完成
              </Badge>
            </div>

            {/* 证件与票务 */}
            <div className="mt-5 rounded-[24px] bg-surface-container-low p-2 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-3">
              <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-1 sm:px-3">
                <h3 className="flex items-center gap-2 text-[13px] font-extrabold text-on-surface">
                  <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
                  证件与票务
                </h3>
                <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-on-surface-variant">
                  {DOC_ITEMS.filter((d) => checklist.checked[d.id]).length + customDefs.filter((d) => d.group === "docs" && checklist.checked[d.id]).length} /{" "}
                  {DOC_ITEMS.length + customDefs.filter((d) => d.group === "docs").length}
                </span>
              </div>
              <div className="space-y-0.5">
                {DOC_ITEMS.map((item) => (
                  <CheckRow
                    key={item.id}
                    checked={Boolean(checklist.checked[item.id])}
                    label={item.label}
                    hint={item.hint}
                    tag={item.tag}
                    critical={item.tag === "最关键"}
                    onToggle={() => toggleCheck(item.id)}
                  />
                ))}
                {customDefs
                  .filter((d) => d.group === "docs")
                  .map((item) => (
                    <CheckRow
                      key={item.id}
                      checked={Boolean(checklist.checked[item.id])}
                      label={item.label}
                      hint={item.hint}
                      onToggle={() => toggleCheck(item.id)}
                      onRemove={() => removeCustomCheck(item.id)}
                    />
                  ))}
              </div>
              <AddCheckRow group="docs" placeholder="添加自定义准备项，例如：护照 / 学生证 / 寄存凭证…" />
            </div>

            {/* 随身物品 */}
            <div className="mt-4 rounded-[24px] bg-surface-container-low p-2 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] sm:p-3">
              <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-1 sm:px-3">
                <h3 className="flex items-center gap-2 text-[13px] font-extrabold text-on-surface">
                  <Backpack className="size-4 text-primary" aria-hidden="true" />
                  随身物品与体力
                </h3>
                <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-on-surface-variant">
                  {GEAR_ITEMS.filter((d) => checklist.checked[d.id]).length + customDefs.filter((d) => d.group === "gear" && checklist.checked[d.id]).length} /{" "}
                  {GEAR_ITEMS.length + customDefs.filter((d) => d.group === "gear").length}
                </span>
              </div>
              <div className="space-y-0.5">
                {GEAR_ITEMS.map((item) => (
                  <CheckRow
                    key={item.id}
                    checked={Boolean(checklist.checked[item.id])}
                    label={item.label}
                    hint={item.hint}
                    onToggle={() => toggleCheck(item.id)}
                  />
                ))}
                {customDefs
                  .filter((d) => d.group === "gear")
                  .map((item) => (
                    <CheckRow
                      key={item.id}
                      checked={Boolean(checklist.checked[item.id])}
                      label={item.label}
                      hint={item.hint}
                      onToggle={() => toggleCheck(item.id)}
                      onRemove={() => removeCustomCheck(item.id)}
                    />
                  ))}
              </div>
              <AddCheckRow group="gear" placeholder="添加自定义随身物品，例如：折叠凳 / 相机电池 / 痛包…" />
            </div>
          </section>
        </div>

        {/* 预算 */}
        <div className="min-w-0 space-y-4">
          <section className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[18px] bg-tertiary-container text-on-tertiary-container">
                  <Coins className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-on-surface">预算明细</h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">
                    门票 + 各站点计划花费 · 实时汇总
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-on-surface-variant">总计</p>
                <p className="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] tabular text-on-surface">
                  ¥{summary.plannedTotal.toLocaleString("zh-CN")}
                </p>
              </div>
            </div>

            {/* 预算上限 */}
            <div
              className={cn(
                "mt-4 rounded-[22px] p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]",
                cap !== null && capRemaining !== null && capRemaining < 0 ? "bg-error-container text-on-error-container" : "bg-surface-container-low"
              )}
            >
              {editingCap ? (
                <div>
                  <label htmlFor="budget-cap" className="text-[12px] font-extrabold">
                    设置预算上限（¥）
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      id="budget-cap"
                      data-autofocus
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={50}
                      value={capInput}
                      onChange={(e) => {
                        setCapInput(e.target.value);
                        if (capError) setCapError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveCap();
                        if (e.key === "Escape") setEditingCap(false);
                      }}
                      className="m3-input tabular min-w-[7.5rem] flex-1 !min-h-10 !rounded-full !bg-surface-lowest !text-[15px] !font-bold"
                    />
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button variant="filled" size="sm" onClick={saveCap} className="shrink-0 whitespace-nowrap">
                        保存
                      </Button>
                      <Button variant="text" size="sm" onClick={() => setEditingCap(false)} className="shrink-0 whitespace-nowrap">
                        取消
                      </Button>
                    </div>
                  </div>
                  {capError && (
                    <p className="mt-1.5 text-[11.5px] font-bold" role="alert">
                      {capError}
                    </p>
                  )}
                </div>
              ) : cap === null ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-extrabold text-on-surface">还没有设置预算上限</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-on-surface-variant">
                      设一个硬上限，留 20% 机动；超支时这里会提醒你。
                    </p>
                  </div>
                  <Button variant="tonal" size="sm" leadingIcon={<Wallet />} onClick={startEditCap}>
                    设置上限
                  </Button>
                </div>
              ) : (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11.5px] font-bold uppercase tracking-wide opacity-70">
                        预算上限 ¥{cap.toLocaleString("zh-CN")}
                      </p>
                      <p className="mt-1 text-[14px] font-extrabold">
                        {capRemaining !== null && capRemaining >= 0 ? (
                          <>还剩 <span className="tabular">¥{capRemaining.toLocaleString("zh-CN")}</span> 可用</>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="size-4" aria-hidden="true" />
                            已超出上限 <span className="tabular">¥{Math.abs(capRemaining ?? 0).toLocaleString("zh-CN")}</span>
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="text" size="sm" onClick={startEditCap} className={cn(capRemaining !== null && capRemaining < 0 ? "!text-on-error-container" : "")}>
                        修改
                      </Button>
                      <Button
                        variant="text"
                        size="sm"
                        onClick={() => setCap(null)}
                        className={cn(capRemaining !== null && capRemaining < 0 ? "!text-on-error-container" : "!text-on-surface-variant")}
                      >
                        清除
                      </Button>
                    </div>
                  </div>
                  <div className={cn("mt-3 h-2.5 w-full overflow-hidden rounded-full", capRemaining !== null && capRemaining < 0 ? "bg-on-error-container/15" : "bg-surface-highest")}>
                    <div
                      className={cn("h-full rounded-full transition-[width] duration-700 ease-[var(--ease-emphasized)]", capRemaining !== null && capRemaining < 0 ? "bg-error" : "bg-tertiary")}
                      style={{ width: `${capPct}%` }}
                    />
                  </div>
                  <p className={cn("mt-1.5 text-[11px] font-semibold", capRemaining !== null && capRemaining < 0 ? "opacity-85" : "text-on-surface-variant")}>
                    计划花费占上限 {capPct}%{capPct >= 100 ? " · 建议删减「顺路 / 随缘」预算" : " · 已含 ¥" + summary.ticketCost + " 门票"}
                  </p>
                </div>
              )}
            </div>

            {/* 分类分布 */}
            <div className="mt-4 space-y-2">
              {breakdown.map((b) => {
                const pct = summary.plannedTotal > 0 ? Math.round((b.amount / summary.plannedTotal) * 100) : 0;
                return (
                  <div key={b.key} className="flex items-center gap-2.5">
                    <span className="w-24 shrink-0 truncate text-[11.5px] font-bold text-on-surface-variant">
                      {b.emoji} {b.label}
                    </span>
                    <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-highest">
                      <div className={cn("h-full rounded-full transition-[width] duration-700", b.key === "ticket" ? "bg-primary" : "bg-secondary")} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-16 shrink-0 whitespace-nowrap text-right font-display text-[12px] font-extrabold tabular text-on-surface">¥{b.amount}</span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 border-t border-outline-variant/60 pt-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-extrabold text-on-surface">站点预算条目</h3>
                <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-on-surface-variant">{summary.items.length} 项</span>
              </div>
              {summary.items.length === 0 ? (
                <div className="mt-3">
                  <EmptyState
                    icon={<Wallet />}
                    title="还没有站点预算"
                    description="打开任意站点，在「计划预算」里填入你准备花的金额（不是官方售价），这里会自动汇总，并可标记已付 / 待付。"
                    actions={
                      <Button variant="tonal" size="sm" leadingIcon={<ArrowRight />} onClick={() => setPage("plan")}>
                        去行程页编辑站点
                      </Button>
                    }
                    className="!py-7"
                  />
                </div>
              ) : (
                <ul className="mt-1 divide-y divide-outline-variant/50">
                  {summary.items.map((item) => (
                    <BudgetRow
                      key={`${item.day}-${item.stop.uid}`}
                      stop={item.stop}
                      dayBadge={attendMode === "both" ? (item.day === "day1" ? "12.26" : "12.27") : undefined}
                      onTogglePaid={() => {
                        if (!item.stop.budget) return;
                        updateStopForDay(item.day, item.stop.uid, {
                          budget: { ...item.stop.budget, bought: !item.stop.budget.bought }
                        });
                      }}
                      onEdit={() => {
                        if (item.day !== trip.day) setDay(item.day);
                        openEditStop(item.stop.uid);
                      }}
                    />
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-[11.5px] font-medium leading-relaxed text-on-surface-variant">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {attendMode === "both"
                  ? `含双日门票：12.26 ${TICKETS[tripsByDay.day1.ticket].short} ¥${TICKETS[tripsByDay.day1.ticket].price} + 12.27 ${TICKETS[tripsByDay.day2.ticket].short} ¥${TICKETS[tripsByDay.day2.ticket].price}。各站金额可在站点详情修改。`
                  : `含当前票种（${TICKETS[tripsByDay[attendMode].ticket].name} ¥${TICKETS[tripsByDay[attendMode].ticket].price}）。各站金额可在站点详情修改。`}
              </span>
            </div>
          </section>

          {/* 现场速查 */}
          <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-error-container text-on-error-container">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <h2 className="text-[14.5px] font-extrabold text-on-surface">现场速查</h2>
            </div>
            <ul className="mt-3 space-y-2">
              {[
                ["没信号", "备零钱，提前截屏行程与付款码。"],
                ["遗失 / 医疗", "7 个开放馆均设咨询台；医疗点在 3H 16 米层 / 4.2H 4 号门对面。"],
                ["地铁离场", "2 号线从 9 号口进站（非 5/6 号口）；5/6 号口仅官方推荐入场出站。"]
              ].map(([t, d]) => (
                <li key={t} className="flex items-start gap-2">
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <p className="text-[12px] leading-relaxed text-on-surface-variant">
                    <b className="text-on-surface">{t}：</b>
                    {d}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
