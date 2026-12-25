import { useEffect, useState } from "react";
import { Bus, CalendarClock, ExternalLink, Stamp } from "lucide-react";
import { assetUrl } from "../lib/assetUrl";
import { openInAppImage } from "../lib/toyLinks";
import { loadFinalExtras, type FinalExtrasPack } from "../lib/boothData";
import { Badge, SegmentedControl } from "./ui";

export function FinalIntelSection() {
  const [data, setData] = useState<FinalExtrasPack | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [day, setDay] = useState<"day1" | "day2">("day1");

  useEffect(() => {
    let alive = true;
    setLoadErr(null);
    loadFinalExtras()
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setLoadErr(e.message || "终宣扩展情报加载失败"));
    return () => {
      alive = false;
    };
  }, [retryTick]);

  if (loadErr) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-error-container px-4 py-3 text-[12.5px] font-bold text-on-error-container">
        <span className="min-w-0 truncate">加载失败：{loadErr}</span>
        <button
          type="button"
          onClick={() => setRetryTick((t) => t + 1)}
          className="state-layer shrink-0 whitespace-nowrap rounded-full bg-surface-lowest px-3 py-1 text-[12px] font-extrabold text-on-surface"
        >
          重试
        </button>
      </div>
    );
  }
  if (!data) return null;

  const slots = data.schedule[day];

  return (
    <div className="space-y-5">
      {/* 1. 分日活动时刻表 */}
      <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] @min-[480px]:p-5">
        <div className="flex flex-col gap-2.5 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[18px] font-extrabold tracking-[-0.02em] text-on-surface">
              <CalendarClock className="size-4.5 text-primary" aria-hidden="true" />
              舞台 · 放映 · 皮影
            </h2>
          </div>
          <SegmentedControl
            options={[
              { value: "day1", label: "Day 1 · 12/26" },
              { value: "day2", label: "Day 2 · 12/27" }
            ]}
            value={day}
            onChange={(v) => setDay(v as "day1" | "day2")}
            ariaLabel="切换活动日期"
            size="sm"
          />
        </div>
        <div className="mt-3.5 grid gap-2 @min-[480px]:grid-cols-2">
          {slots.map((s, i) => (
            <div
              key={`${day}-${i}-${s.time}`}
              className="flex items-start gap-3 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
            >
              <span className="shrink-0 whitespace-nowrap rounded-[10px] bg-primary-container px-2 py-1 font-display text-[11.5px] font-extrabold tabular text-on-primary-container">
                {s.time}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold leading-snug text-on-surface">{s.title}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-on-surface-variant">
                  {s.hall} · {s.booth} · {s.org}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. 集章 / 打卡（4 套常规 + 3 大专区） */}
      <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] @min-[480px]:p-5">
        <h2 className="flex items-center gap-2 font-display text-[18px] font-extrabold tracking-[-0.02em] text-on-surface">
          <Stamp className="size-4.5 text-primary" aria-hidden="true" />
          集章 / 打卡
        </h2>
        <div className="mt-3 grid gap-2.5 @min-[480px]:grid-cols-2">
          {data.stampSystems.map((st) => (
            <div
              key={st.id}
              className="rounded-[20px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="text-[13.5px] font-extrabold text-on-surface">{st.name}</h3>
                <Badge tone="gold">{st.time}</Badge>
              </div>
              <p className="mt-1 text-[11.5px] font-bold text-primary">兑换点：{st.where}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">{st.rule}</p>
              <p className="mt-1 text-[11px] font-semibold text-on-surface-variant/80">{st.count}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 散场接驳专线 */}
      <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] @min-[480px]:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[18px] font-extrabold tracking-[-0.02em] text-on-surface">
              <Bus className="size-4.5 text-primary" aria-hidden="true" />
              散场接驳专线（15:00–19:00）
            </h2>
            <p className="mt-0.5 text-[11.5px] text-on-surface-variant">P2 15:00 起 · 北广场 16:00 起 · 约 15 分/班</p>
          </div>
          <button
            type="button"
            onClick={() => openInAppImage(assetUrl("reference/cp33-shuttle.webp"), "散场接驳专线")}
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-3 text-[11.5px] font-bold text-primary"
          >
            原图 <ExternalLink className="size-3" />
          </button>
        </div>
        <div className="mt-3 grid gap-2 @min-[480px]:grid-cols-2">
          {data.shuttles.map((rt) => (
            <div
              key={rt.id}
              className="rounded-[18px] bg-surface-container-low p-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
            >
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: rt.color }} aria-hidden="true" />
                <span className="text-[12.5px] font-extrabold text-on-surface">{rt.name}</span>
              </div>
              <p className="mt-1.5 text-[13px] font-extrabold text-on-surface">{rt.dest}</p>
              <p className="mt-0.5 text-[11px] font-semibold text-on-surface-variant">{rt.dist}</p>
              <p className="mt-1 text-[11px] font-bold text-primary">{rt.metro}</p>
              {rt.walkToMetro !== "—" && (
                <p className="text-[10.5px] text-on-surface-variant">{rt.walkToMetro}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
