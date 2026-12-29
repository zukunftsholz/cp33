import { useEffect, useState } from "react";
import { Check, ChevronDown, Clock3, Compass, ExternalLink, Flame, MapPin, Trash2, Wallet } from "lucide-react";
import { HALLS, HALL_BLOCK_OPTIONS, HALL_ORDER, resolveBlockAnchor } from "../data/map";
import { assetUrl } from "../lib/assetUrl";
import { openSourceUrl } from "../lib/toyLinks";
import {
  BUDGET_META,
  MAX_DWELL_MIN,
  PRIORITY_META,
  PRIORITY_ORDER,
  parseHHMM
} from "../lib/planner";
import { useApp, type UpdateStopPatch } from "../state/AppContext";
import type { BudgetCategory, Category, HallId, Priority, TimeWindow } from "../types";
import { Button, Chip, SegmentedControl, Switch, cn } from "./ui";
import { Sheet } from "./Overlay";
import { FormRow, NumberStepper, SelectField } from "./FormBits";
import { CATEGORY_META, VerifiedBadge } from "./meta";

const CATEGORY_CHOICES: Category[] = ["custom", "enterprise", "zone", "stage", "special", "service"];
const BUDGET_CHOICES: BudgetCategory[] = ["book", "goods", "food", "transport", "other"];

export function EditStopSheet() {
  const { editStopUid, closeEditStop, trip, updateStop, removeStop, showToast } = useApp();
  const stop = editStopUid ? trip.stops.find((s) => s.uid === editStopUid) : undefined;
  const open = Boolean(editStopUid && stop);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("custom");
  const [hall, setHall] = useState<HallId>("TBD");
  const [block, setBlock] = useState("");
  const [boothCode, setBoothCode] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [hot, setHot] = useState(false);
  const [isTour, setIsTour] = useState(false);
  const [dwellMin, setDwellMin] = useState(15);
  const [note, setNote] = useState("");
  const [windowEnabled, setWindowEnabled] = useState(false);
  const [wStart, setWStart] = useState("");
  const [wEnd, setWEnd] = useState("");
  const [wLabel, setWLabel] = useState("");
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [bAmount, setBAmount] = useState("0");
  const [bCategory, setBCategory] = useState<BudgetCategory>("goods");
  const [bBought, setBBought] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editStopUid) return;
    const s = trip.stops.find((x) => x.uid === editStopUid);
    if (!s) return;
    setName(s.name);
    setCategory(s.category);
    setHall(s.hall);
    setBlock(s.block ?? "");
    setBoothCode(s.boothCode ?? "");
    setPriority(s.priority);
    setHot(Boolean(s.hot));
    setIsTour(Boolean(s.isTour));
    setDwellMin(s.dwellMin);
    setNote(s.note ?? "");
    setWindowEnabled(Boolean(s.window && (s.window.start || s.window.end || s.window.label)));
    setWStart(s.window?.start ?? "");
    setWEnd(s.window?.end ?? "");
    setWLabel(s.window?.label ?? "");
    setBudgetEnabled(Boolean(s.budget));
    setBAmount(String(s.budget?.amount ?? 0));
    setBCategory(s.budget?.category ?? "goods");
    setBBought(s.budget?.bought ?? false);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editStopUid]);

  if (!stop) {
    return <Sheet open={false} onClose={closeEditStop} title="编辑站点" children={null} />;
  }

  const isUserCustom = stop.verified === "user";
  const isMultiBoothTour = Boolean(stop.tourBoothCount && stop.tourBoothCount > 1);
  const hasStaleSingleTour = Boolean(stop.isTour && !isMultiBoothTour);
  const isCalibrated = typeof stop.gx === "number" && typeof stop.gy === "number";

  const blockOptions =
    block && !HALL_BLOCK_OPTIONS.some((b) => b.value === block)
      ? [{ value: block, label: `${block}（当前）` }, ...HALL_BLOCK_OPTIONS]
      : HALL_BLOCK_OPTIONS;
  const wS = parseHHMM(wStart);
  const wE = parseHHMM(wEnd);
  const windowOutsideHours =
    windowEnabled && ((wS !== null && wS < 9 * 60 + 40) || (wE !== null && wE > 17 * 60));

  function handleHallChange(next: string) {
    const h = next as HallId;
    setHall(h);
    if (h === "TBD") {
      setBlock("");
    } else if (block && !HALL_BLOCK_OPTIONS.some((b) => b.value === block)) {
      setBlock("");
    }
  }

  function save() {
    if (!stop) return;
    const cleanName = isUserCustom ? name.trim() : stop.name;
    if (isUserCustom && !cleanName) {
      setError("名称不能为空");
      return;
    }
    let nextWindow: TimeWindow | null = null;
    if (windowEnabled) {
      const sM = parseHHMM(wStart);
      const eM = parseHHMM(wEnd);
      if (sM === null && eM === null && !wLabel.trim()) {
        setError("已开启时间窗，请至少填写开始或结束时间");
        return;
      }
      if (sM !== null && eM !== null && sM >= eM) {
        setError("时间窗的结束时间需要晚于开始时间");
        return;
      }
      nextWindow = {
        start: sM !== null ? wStart : undefined,
        end: eM !== null ? wEnd : undefined,
        label: wLabel.trim() || undefined
      };
    }
    let nextBudget = null as typeof stop.budget;
    if (budgetEnabled) {
      const amount = Math.round(Number(bAmount));
      if (!Number.isFinite(amount) || amount < 0) {
        setError("预算金额需为不小于 0 的数字");
        return;
      }
      nextBudget = amount > 0 ? { category: bCategory, amount, bought: bBought } : null;
    }

    const patch: UpdateStopPatch = {};
    if (isUserCustom) {
      if (cleanName !== stop.name) patch.name = cleanName;
      if (category !== stop.category) patch.category = category;
      const nextBlock = hall === "TBD" ? undefined : block || undefined;
      if (hall !== stop.hall) patch.hall = hall;
      if ((nextBlock ?? "") !== (stop.block ?? "")) patch.block = nextBlock;
      if (hall !== stop.hall || (nextBlock ?? "") !== (stop.block ?? "")) {
        if (hall !== "TBD") {
          const anchor = resolveBlockAnchor(nextBlock, stop.poiId ?? stop.uid);
          patch.u = anchor.u;
          patch.v = anchor.v;
          patch.gx = undefined;
          patch.gy = undefined;
        }
      }
      if ((boothCode.trim() || undefined) !== (stop.boothCode || undefined)) {
        patch.boothCode = boothCode.trim() || undefined;
      }
    }
    if (priority !== stop.priority) patch.priority = priority;
    if (hot !== Boolean(stop.hot)) patch.hot = hot ? true : undefined;
    // 单一摊位禁止开启巡礼标记；仅多摊专区巡礼保留或允许清除历史遗留的单摊标记
    if (!isMultiBoothTour && stop.isTour && !isTour) patch.isTour = undefined;
    if (dwellMin !== stop.dwellMin) patch.dwellMin = dwellMin;
    if ((note.trim() ?? "") !== (stop.note ?? "")) patch.note = note.trim();
    if (JSON.stringify(nextWindow) !== JSON.stringify(stop.window ?? null)) patch.window = nextWindow;
    if (JSON.stringify(nextBudget) !== JSON.stringify(stop.budget ?? null)) patch.budget = nextBudget;

    if (Object.keys(patch).length > 0) {
      updateStop(stop.uid, patch);
      showToast("已保存站点修改", { tone: "success" });
    }
    closeEditStop();
  }

  function remove() {
    if (!stop) return;
    removeStop(stop.uid);
    closeEditStop();
  }

  return (
    <Sheet
      open={open}
      onClose={closeEditStop}
      title="编辑站点"
      subtitle={
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-on-surface">{stop.name}</span>
          <VerifiedBadge verified={stop.verified} />
        </span>
      }
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={remove}
            className="state-layer inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-bold text-error transition-colors hover:bg-error-container"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            移除
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="text" size="sm" className="shrink-0 whitespace-nowrap" onClick={closeEditStop}>
              取消
            </Button>
            <Button variant="filled" size="sm" className="shrink-0 whitespace-nowrap" leadingIcon={<Check />} onClick={save}>
              保存修改
            </Button>
          </div>
        </div>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {stop.sourceUrl && (
          <button
            type="button"
            onClick={() => openSourceUrl(assetUrl(stop.sourceUrl!), showToast, stop.sourceLabel || "来源")}
            className="flex w-full items-center gap-2 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-left text-[12px] font-semibold text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-colors hover:bg-surface-container"
          >
            <ExternalLink className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">来源：{stop.sourceLabel || "查看来源"}</span>
          </button>
        )}

        {error && (
          <div className="rounded-[18px] bg-error-container px-4 py-3 text-[12.5px] font-bold text-on-error-container" role="alert">
            {error}
          </div>
        )}

        {isUserCustom ? (
          <>
            <FormRow label="名称" htmlFor="edit-name">
              <input
                id="edit-name"
                data-autofocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError("");
                }}
                maxLength={80}
                className="m3-input"
              />
            </FormRow>

            <div className="grid grid-cols-2 gap-3">
              <FormRow label="展馆" htmlFor="edit-hall">
                <SelectField id="edit-hall" value={hall} onChange={handleHallChange}>
                  <option value="TBD">待定</option>
                  {HALL_ORDER.filter((h) => h !== "7.1H" || hall === "7.1H").map((h) => (
                    <option key={h} value={h}>
                      {HALLS[h].name}
                    </option>
                  ))}
                </SelectField>
              </FormRow>
              <FormRow label="摊位号" htmlFor="edit-booth" hint="选填">
                <input
                  id="edit-booth"
                  value={boothCode}
                  onChange={(e) => setBoothCode(e.target.value)}
                  maxLength={40}
                  placeholder="CPS60 / 壹I01"
                  className="m3-input"
                />
              </FormRow>
            </div>
          </>
        ) : (
          <div className="rounded-[18px] bg-surface-container p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {stop.boothCode && (
                <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-primary-container px-2 py-0.5 font-display text-[12px] font-extrabold tabular text-on-primary-container">
                  {stop.boothCode}
                </span>
              )}
              <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-surface-container-high px-2 py-0.5 text-[12px] font-bold text-on-surface">
                {stop.hall === "TBD" ? "展馆待定" : HALLS[stop.hall].name}
              </span>
              <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-surface-container-high px-2 py-0.5 text-[12px] font-semibold text-on-surface-variant">
                {CATEGORY_META[stop.category].label}
              </span>
              {isMultiBoothTour && (
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] bg-secondary-container px-2 py-0.5 text-[12px] font-extrabold text-on-secondary-container">
                  <Compass className="size-3.5" aria-hidden="true" />
                  专区巡礼 · {stop.tourBoothCount} 摊
                </span>
              )}
            </div>
            <p className="mt-2 text-[15px] font-extrabold leading-snug text-on-surface">{stop.name}</p>
            <p className="mt-1 text-[11.5px] font-medium text-on-surface-variant">
              摊位信息与精确坐标为只读；可调整热门状态、停留时长与高级设置。
            </p>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-[18px] p-3 transition-colors bg-surface-container-low shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex items-center gap-2">
            <Flame className={cn("size-4", hot ? "text-primary" : "text-on-surface-variant")} aria-hidden="true" />
            <span className="text-[13px] font-extrabold text-on-surface">热门优先</span>
          </div>
          <Switch
            checked={hot}
            onChange={(v) => {
              setHot(v);
              if (v && priority !== "must") setPriority("must");
            }}
            label="标记为热门优先"
          />
        </div>

        {hasStaleSingleTour && (
          <div className="flex items-center justify-between gap-2 rounded-[18px] bg-secondary-container/50 px-3.5 py-2.5 text-[12px] font-semibold text-on-secondary-container">
            <span className="flex items-center gap-1.5">
              <Compass className="size-4 shrink-0" aria-hidden="true" />
              单一摊位不支持巡礼，可关闭此旧标记
            </span>
            <Switch
              checked={isTour}
              onChange={(v) => setIsTour(v)}
              label="关闭单摊巡礼标记"
            />
          </div>
        )}

        <FormRow label="预计停留（分钟）">
          <div className="flex flex-wrap items-center gap-2">
            <NumberStepper value={dwellMin} onChange={setDwellMin} min={0} max={MAX_DWELL_MIN} step={5} label="预计停留" />
            {(isMultiBoothTour ? [30, 45, 60, 90, 120] : [5, 10, 15, 30]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDwellMin(m)}
                className={cn(
                  "state-layer shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold",
                  dwellMin === m
                    ? "bg-secondary text-on-secondary"
                    : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {m}分
              </button>
            ))}
          </div>
        </FormRow>

        {hall === "TBD" && (
          <div className="flex items-center gap-2 rounded-[18px] bg-tertiary-container/75 px-3.5 py-2.5 text-[12px] font-semibold text-on-tertiary-container">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span>未定馆号，暂不参与排线。</span>
          </div>
        )}

        <details className="group rounded-[22px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[12.5px] font-extrabold text-on-surface-variant">
            <span>
              高级设置
              {(windowEnabled || budgetEnabled || Boolean(note.trim())) && (
                <span className="ml-1.5 text-[11px] font-bold text-primary">
                  · {[windowEnabled && "时间窗", budgetEnabled && "预算", note.trim() && "备注"].filter(Boolean).join(" / ")}
                </span>
              )}
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>

          <div className="mt-3 space-y-4 border-t border-outline-variant/50 pt-3">
            {isUserCustom && (
              <>
                <FormRow label="类型">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="地点类型">
                    {CATEGORY_CHOICES.map((c) => (
                      <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
                        {c === "custom" ? "同人摊" : CATEGORY_META[c].label}
                      </Chip>
                    ))}
                  </div>
                </FormRow>

                {!isCalibrated && (
                  <FormRow label="馆内分区" htmlFor="edit-block">
                    <SelectField id="edit-block" value={block} onChange={setBlock} disabled={hall === "TBD"}>
                      <option value="">默认 / 中央</option>
                      {blockOptions.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </SelectField>
                  </FormRow>
                )}
              </>
            )}

            <FormRow label="优先级">
              <SegmentedControl
                options={PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY_META[p].label }))}
                value={priority}
                onChange={setPriority}
                ariaLabel="优先级"
                fullWidth
              />
            </FormRow>

            {/* 时间窗 */}
            <div className="rounded-[18px] bg-surface-container p-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-on-surface">
                  <Clock3 className="size-3.5 text-primary" aria-hidden="true" />
                  时间窗
                </h3>
                <Switch
                  checked={windowEnabled}
                  onChange={(v) => {
                    setWindowEnabled(v);
                    if (!v) {
                      setWStart("");
                      setWEnd("");
                      setWLabel("");
                    }
                  }}
                  label="设置时间窗"
                />
              </div>
              {windowEnabled && (
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  <FormRow label="开始" htmlFor="edit-w-start">
                    <input
                      id="edit-w-start"
                      type="time"
                      value={wStart}
                      onChange={(e) => setWStart(e.target.value)}
                      className="m3-input tabular"
                    />
                  </FormRow>
                  <FormRow label="结束" htmlFor="edit-w-end">
                    <input
                      id="edit-w-end"
                      type="time"
                      value={wEnd}
                      onChange={(e) => setWEnd(e.target.value)}
                      className="m3-input tabular"
                    />
                  </FormRow>
                  <FormRow label="说明" htmlFor="edit-w-label">
                    <input
                      id="edit-w-label"
                      value={wLabel}
                      onChange={(e) => setWLabel(e.target.value)}
                      maxLength={40}
                      placeholder="签售 / 舞台"
                      className="m3-input"
                    />
                  </FormRow>
                </div>
              )}
              {windowOutsideHours && (
                <p className="mt-1.5 text-[11px] font-semibold text-tertiary">
                  超出 09:40–17:00 展期时段
                </p>
              )}
            </div>

            {/* 预算 */}
            <div className="rounded-[18px] bg-surface-container p-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-on-surface">
                  <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                  计划预算
                </h3>
                <Switch
                  checked={budgetEnabled}
                  onChange={(v) => {
                    setBudgetEnabled(v);
                    if (v && Number(bAmount) <= 0) setBAmount("50");
                  }}
                  label="记录预算"
                />
              </div>
              {budgetEnabled && (
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  <FormRow label="金额" htmlFor="edit-b-amount">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-[15px] font-bold text-on-surface-variant">
                        ¥
                      </span>
                      <input
                        id="edit-b-amount"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={99999}
                        step={1}
                        value={bAmount}
                        onChange={(e) => setBAmount(e.target.value)}
                        className="m3-input tabular pl-8"
                      />
                    </div>
                  </FormRow>
                  <FormRow label="分类" htmlFor="edit-b-cat">
                    <SelectField id="edit-b-cat" value={bCategory} onChange={(v) => setBCategory(v as BudgetCategory)}>
                      {BUDGET_CHOICES.map((c) => (
                        <option key={c} value={c}>
                          {BUDGET_META[c].label}
                        </option>
                      ))}
                    </SelectField>
                  </FormRow>
                  <FormRow label="状态">
                    <div className="flex h-[52px] items-center justify-between gap-2 rounded-[18px] bg-surface-container-low px-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                      <span className={cn("shrink-0 whitespace-nowrap text-[12px] font-bold", bBought ? "text-success" : "text-on-surface-variant")}>
                        {bBought ? "已付" : "待付"}
                      </span>
                      <Switch checked={bBought} onChange={setBBought} label="已付款" />
                    </div>
                  </FormRow>
                </div>
              )}
            </div>

            <FormRow label="备注" htmlFor="edit-note">
              <textarea
                id="edit-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="制品 / 限购 / 分工"
                className="m3-input !min-h-[72px]"
              />
            </FormRow>
          </div>
        </details>
        <button type="submit" className="sr-only" tabIndex={-1}>
          保存修改
        </button>
      </form>
    </Sheet>
  );
}
