import { Check, ExternalLink, MapPin, Plus, Route } from "lucide-react";
import { POI_BY_ID } from "../data/pois";
import { HALLS } from "../data/map";
import { assetUrl } from "../lib/assetUrl";
import { openSourceUrl } from "../lib/toyLinks";
import { useApp } from "../state/AppContext";
import { Badge, Button, cn } from "./ui";
import { Sheet } from "./Overlay";
import { CATEGORY_META, HallChip, VerifiedBadge, VERIFIED_META } from "./meta";

export function PoiDetailSheet() {
  const { poiDetailId, closePoiDetail, isPoiInTrip, getStopByPoi, addPoi, openEditStop, plan, showToast } = useApp();
  const poi = poiDetailId ? POI_BY_ID[poiDetailId] : undefined;
  if (!poi) {
    return <Sheet open={false} onClose={closePoiDetail} title="地点详情" children={null} />;
  }

  const inTrip = isPoiInTrip(poi.id);
  const stop = getStopByPoi(poi.id);
  const scheduled = stop ? plan.scheduled.find((s) => s.stop.uid === stop.uid) : undefined;
  const unplaced = stop ? plan.unplaced.some((s) => s.uid === stop.uid) : false;
  const catMeta = CATEGORY_META[poi.category];
  const verMeta = VERIFIED_META[poi.verified];
  const Icon = catMeta.icon;

  return (
    <Sheet
      open={Boolean(poiDetailId && poi)}
      onClose={closePoiDetail}
      title={
        <span className="flex items-start gap-2.5">
          <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", catMeta.solid)}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="min-w-0">{poi.name}</span>
        </span>
      }
      subtitle={poi.subtitle}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="text" onClick={closePoiDetail} className="sm:flex-none">
            关闭
          </Button>
          <div className="flex flex-1 flex-col gap-2 sm:flex-none sm:flex-row">
            {inTrip && stop ? (
              <>
                <Button
                  variant="tonal"
                  leadingIcon={<Route />}
                  onClick={() => {
                    closePoiDetail();
                    window.setTimeout(() => openEditStop(stop.uid), 100);
                  }}
                  fullWidth
                >
                  {scheduled ? `第 ${scheduled.order} 站 · 查看 / 编辑` : unplaced ? "待定位 · 设置展馆" : "查看 / 编辑站点"}
                </Button>
              </>
            ) : (
              <Button
                variant="filled"
                leadingIcon={<Plus />}
                onClick={() => addPoi(poi.id)}
                fullWidth
              >
                {poi.hall === "TBD" ? "加入心愿行程" : "加入行程"}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <VerifiedBadge verified={poi.verified} short={false} />
          <Badge tone={catMeta.tone} icon={<Icon />}>
            {catMeta.label}
          </Badge>
          <HallChip hall={poi.hall} boothCode={poi.boothCode} block={poi.block} showApprox={Boolean(poi.hall !== "TBD")} />
        </div>

        {inTrip && stop && (
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-[20px] px-4 py-3 text-[12.5px] font-semibold leading-relaxed",
              scheduled
                ? "bg-success-container text-on-success-container"
                : "bg-tertiary-container text-on-tertiary-container"
            )}
          >
            {scheduled ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
            <span>
              {scheduled
                ? `已在行程中：第 ${scheduled.order} 站，预计 ${Math.floor(scheduled.startMin / 60)
                    .toString()
                    .padStart(2, "0")}:${(scheduled.startMin % 60).toString().padStart(2, "0")} 开始。`
                : "已在行程的「待定位」中。官方馆号公布后，点「设置展馆」手动指定展馆即可加入时间线。"}
            </span>
          </div>
        )}

        <div className="prose-none space-y-2 text-[13.5px] leading-[1.75] text-on-surface-variant">
          <p>{poi.desc}</p>
        </div>

        {poi.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {poi.tags.map((t) => (
              <span key={t} className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[11.5px] font-bold text-on-surface-variant">
                #{t}
              </span>
            ))}
          </div>
        )}

        <div className="rounded-[22px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h3 className="text-[12.5px] font-extrabold text-on-surface">
                {poi.hall === "TBD" ? "馆位待官方公布" : `${HALLS[poi.hall].name} · ${HALLS[poi.hall].status}`}
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">
                {poi.hall === "TBD"
                  ? "截至 2026-12-21，官方「专区街道汇总」只公布了名称，未公布各专区 / 街道所在馆号。加入后可在站点详情手动指定展馆与分区，官方场地图公布后建议核对更新。"
                  : `${HALLS[poi.hall].blurb} 馆内点位为估算分区，不代表官方展位图；可在站点详情里调整。`}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5 rounded-[20px] bg-surface-container-low px-4 py-3 text-[12px] leading-relaxed text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <p className="font-semibold text-on-surface">{verMeta.label}</p>
          <p>{verMeta.description}</p>
          <button
            type="button"
            onClick={() => openSourceUrl(assetUrl(poi.sourceUrl), showToast, poi.sourceLabel)}
            className="mt-1 inline-flex items-center gap-1.5 font-bold text-primary underline-offset-2 hover:underline"
          >
            来源：{poi.sourceLabel}
            {poi.sourceDate ? `（${poi.sourceDate}）` : ""}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Sheet>
  );
}
