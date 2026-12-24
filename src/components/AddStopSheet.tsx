import { useEffect, useState } from "react";
import { ChevronDown, Flame, Plus } from "lucide-react";
import { HALLS, HALL_BLOCK_OPTIONS, HALL_ORDER } from "../data/map";
import { MAX_DWELL_MIN, PRIORITY_META, PRIORITY_ORDER } from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { Category, HallId, Priority } from "../types";
import { Button, Chip, SegmentedControl, Switch, cn } from "./ui";
import { Sheet } from "./Overlay";
import { FormRow, NumberStepper, SelectField } from "./FormBits";
import { CATEGORY_META } from "./meta";

const CATEGORY_CHOICES: Category[] = ["custom", "enterprise", "zone", "stage", "special", "service"];

export function AddStopSheet() {
  const { addOpen, closeAdd, addCustomStop } = useApp();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("custom");
  const [hall, setHall] = useState<HallId>("TBD");
  const [block, setBlock] = useState("");
  const [boothCode, setBoothCode] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [hot, setHot] = useState(false);
  const [dwellMin, setDwellMin] = useState(15);
  const [note, setNote] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!addOpen) return;
    setName("");
    setCategory("custom");
    setHall("TBD");
    setBlock("");
    setBoothCode("");
    setPriority("normal");
    setHot(false);
    setDwellMin(15);
    setNote("");
    setSourceUrl("");
    setError("");
  }, [addOpen]);

  function submit() {
    const clean = name.trim();
    if (!clean) {
      setError("请输入名称");
      return;
    }
    addCustomStop({
      name: clean,
      category,
      hall,
      block: hall === "TBD" ? undefined : block || undefined,
      boothCode: boothCode.trim() || undefined,
      priority: hot ? "must" : priority,
      hot: hot ? true : undefined,
      dwellMin,
      note: note.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined
    });
    closeAdd();
  }

  return (
    <Sheet
      open={addOpen}
      onClose={closeAdd}
      title="添加自定义点"
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="text" onClick={closeAdd}>
            取消
          </Button>
          <Button variant="filled" leadingIcon={<Plus />} onClick={submit}>
            加入行程
          </Button>
        </div>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormRow label="名称" htmlFor="add-name" hint="必填">
          <input
            id="add-name"
            data-autofocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            maxLength={80}
            placeholder="社团 / 摊位 / 专区名"
            className={cn("m3-input", error && "!shadow-[inset_0_0_0_2px_var(--md-error)]")}
            aria-invalid={Boolean(error)}
          />
          {error && (
            <p className="text-[12px] font-bold text-error" role="alert">
              {error}
            </p>
          )}
        </FormRow>

        <div className="grid grid-cols-2 gap-3">
          <FormRow label="展馆" htmlFor="add-hall">
            <SelectField id="add-hall" value={hall} onChange={(v) => setHall(v as HallId)}>
              <option value="TBD">待定</option>
              {HALL_ORDER.filter((h) => h !== "7.1H").map((h) => (
                <option key={h} value={h}>
                  {HALLS[h].name}
                </option>
              ))}
            </SelectField>
          </FormRow>
          <FormRow label="摊位号" htmlFor="add-booth" hint="选填">
            <input
              id="add-booth"
              value={boothCode}
              onChange={(e) => setBoothCode(e.target.value)}
              maxLength={40}
              placeholder="如 壹I01 / CPS60"
              className="m3-input"
            />
          </FormRow>
        </div>

        <details className="group rounded-[20px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[12.5px] font-extrabold text-on-surface-variant">
            <span>高级设置</span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-3 space-y-4 border-t border-outline-variant/50 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-on-surface">
                <Flame className={cn("size-3.5", hot ? "text-tertiary" : "text-on-surface-variant")} aria-hidden="true" />
                标为热门优先
              </span>
              <Switch checked={hot} onChange={setHot} label="标为热门优先" />
            </div>

            <FormRow label="类型">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="地点类型">
                {CATEGORY_CHOICES.map((c) => {
                  const meta = CATEGORY_META[c];
                  return (
                    <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
                      {c === "custom" ? "同人摊" : meta.label}
                    </Chip>
                  );
                })}
              </div>
            </FormRow>

            <div className="grid grid-cols-2 gap-3">
              <FormRow label="馆内分区" htmlFor="add-block">
                <SelectField id="add-block" value={block} onChange={setBlock} disabled={hall === "TBD"}>
                  <option value="">默认</option>
                  {HALL_BLOCK_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </SelectField>
              </FormRow>
              <FormRow label="停留分钟">
                <NumberStepper value={dwellMin} onChange={setDwellMin} min={0} max={MAX_DWELL_MIN} step={5} label="预计停留" />
              </FormRow>
            </div>

            <FormRow label="优先级">
              <SegmentedControl
                options={PRIORITY_ORDER.map((p) => ({ value: p, label: PRIORITY_META[p].label }))}
                value={priority}
                onChange={setPriority}
                ariaLabel="优先级"
                fullWidth
              />
            </FormRow>

            <FormRow label="备注" htmlFor="add-note">
              <textarea
                id="add-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="制品 / 限购 / 分工"
                className="m3-input !min-h-[72px]"
              />
            </FormRow>

            <FormRow label="链接" htmlFor="add-source">
              <input
                id="add-source"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                maxLength={500}
                inputMode="url"
                placeholder="https://…"
                className="m3-input"
              />
            </FormRow>
          </div>
        </details>
        <button type="submit" className="sr-only" tabIndex={-1}>
          加入行程
        </button>
      </form>
    </Sheet>
  );
}
