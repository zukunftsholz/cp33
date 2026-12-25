import { useEffect, useMemo, useState } from "react";
import { Bus, CalendarClock, Coffee, ExternalLink, Info, ShoppingBag, Stamp, TriangleAlert } from "lucide-react";
import { assetUrl } from "../lib/assetUrl";
import { loadFinalExtras, type FinalExtrasPack } from "../lib/boothData";
import { Badge, SegmentedControl, cn } from "./ui";

const FOOD_ZONES = ["全部", "3/4.1H", "2.1/1.1H", "5.1/6.1H", "7.1/8.1H"] as const;

export function FinalIntelSection() {
  const [data, setData] = useState<FinalExtrasPack | null>(null);
  const [day, setDay] = useState<"day1" | "day2">("day1");
  const [foodZone, setFoodZone] = useState<(typeof FOOD_ZONES)[number]>("全部");

  useEffect(() => {
    let alive = true;
    loadFinalExtras()
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const filteredFood = useMemo(() => {
    if (!data) return [];
    if (foodZone === "全部") return data.food;
    return data.food.filter((f) => f.zone === foodZone);
  }, [data, foodZone]);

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
              <span className="shrink-0 rounded-[10px] bg-primary-container px-2 py-1 font-display text-[11.5px] font-extrabold tabular text-on-primary-container">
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

      {/* 2. 四套集章 / 打卡 */}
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
          <a
            href={assetUrl("reference/cp33-shuttle.webp")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-container-high px-3 text-[11.5px] font-bold text-primary"
          >
            原图 <ExternalLink className="size-3" />
          </a>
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

      {/* 4. COMIPLUS+ 场贩价目 */}
      <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] @min-[480px]:p-5">
        <h2 className="flex items-center gap-2 font-display text-[18px] font-extrabold tracking-[-0.02em] text-on-surface">
          <ShoppingBag className="size-4.5 text-primary" aria-hidden="true" />
          COMIPLUS+ 场贩（5.1H CPS69 / CPS71）
        </h2>
        <div className="mt-3 grid gap-2.5 @min-[480px]:grid-cols-2">
          {data.comiplus.map((c) => (
            <div key={c.ip} className="rounded-[18px] bg-surface-container-low p-3.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-[8px] bg-secondary-container px-2 py-0.5 text-[11px] font-extrabold text-on-secondary-container">
                  {c.hall} {c.booth}
                </span>
                <Badge tone="ember">{c.note}</Badge>
              </div>
              <h3 className="mt-1.5 text-[13.5px] font-extrabold text-on-surface">{c.ip}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant">{c.items}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. 场内餐饮与便利店 */}
      <section className="rounded-[28px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] @min-[480px]:p-5">
        <div className="flex flex-col gap-2.5 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[18px] font-extrabold tracking-[-0.02em] text-on-surface">
              <Coffee className="size-4.5 text-primary" aria-hidden="true" />
              场内餐饮与便利店（{data.food.length}）
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {FOOD_ZONES.map((z) => (
              <button
                key={z}
                type="button"
                aria-pressed={foodZone === z}
                onClick={() => setFoodZone(z)}
                className={cn(
                  "state-layer h-7 rounded-full px-2.5 text-[11.5px] font-bold transition-colors",
                  foodZone === z
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {z}
              </button>
            ))}
            <a
              href={assetUrl("reference/cp33-facilities-food.webp")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-container-high px-2.5 text-[11px] font-bold text-primary"
            >
              原图 <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
        <div className="mt-3 grid gap-2 @min-[480px]:grid-cols-2">
          {filteredFood.map((f, i) => (
            <div
              key={`${f.zone}-${f.unit}-${i}`}
              className="flex items-center justify-between gap-2 rounded-[16px] bg-surface-container-low px-3 py-2 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-extrabold text-on-surface">{f.name}</p>
                <p className="truncate text-[10.5px] font-medium text-on-surface-variant">
                  {f.zone} · {f.floor} · {f.unit}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-surface-container-high px-2 py-0.5 text-[10px] font-bold text-on-surface-variant">
                {f.floor}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 6. 官方原图勘误与差异速查 */}
      <details className="rounded-[26px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
        <summary className="flex cursor-pointer items-center gap-2 text-[14px] font-extrabold text-on-surface">
          <TriangleAlert className="size-4 text-tertiary" aria-hidden="true" />
          官方原图勘误与已知差异（{data.officialErrata.length} 项）
          <Info className="ml-auto size-4 text-on-surface-variant" aria-hidden="true" />
        </summary>
        <ul className="mt-3 space-y-1.5 pl-4 text-[12px] leading-relaxed text-on-surface-variant list-disc">
          {data.officialErrata.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
