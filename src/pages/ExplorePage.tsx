import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  Compass,
  ExternalLink,
  Flame,
  Heart,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Stamp,
  Timer,
  Users,
  X,
  Zap
} from "lucide-react";
import { CATALOG } from "../data/pois";
import { assetUrl } from "../lib/assetUrl";
import { copyExternalLink, openInAppImage } from "../lib/toyLinks";
import { expandSearchToken, normalizeSearch } from "../lib/search";
import {
  ALLCPP_WISHLIST_URL,
  FLAG_ALIPAY,
  FLAG_FIG10_ONLY,
  FLAG_STAMP,
  ZONE_KIND_LABEL,
  allcppCircleUrl,
  buildZoneTours,
  loadCircles,
  loadEnterprise,
  normalizePrimaryZone,
  type CirclePack,
  type CircleRow,
  type EnterpriseBooth,
  type EnterprisePack,
  type ZoneKind,
  type ZoneTour
} from "../lib/boothData";
import { useApp } from "../state/AppContext";
import type { CatalogPoi } from "../types";
import { Badge, Button, EmptyState, SegmentedControl, cn } from "../components/ui";
import { CATEGORY_META, HallChip } from "../components/meta";

type TabId = "circles" | "tours" | "enterprise" | "curated";
type HallFilter = "all" | "1.1H" | "2.1H" | "3H" | "4.1H" | "5.1H" | "6.1H" | "8.1H" | "创" | "游";
type CuratedFilter = "all" | "zone" | "enterprise" | "special" | "service" | "inTrip";

const DOUJIN_HALL_CHIPS: Array<{ id: HallFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "1.1H", label: "1.1H" },
  { id: "2.1H", label: "2.1H" },
  { id: "3H", label: "3H" },
  { id: "4.1H", label: "4.1H" },
  { id: "8.1H", label: "8.1H" },
  { id: "创", label: "创摊" },
  { id: "游", label: "独游" }
];

const TOUR_HALL_CHIPS: Array<{ id: string; label: string }> = [
  { id: "all", label: "全部" },
  { id: "1.1H", label: "1.1H" },
  { id: "2.1H", label: "2.1H" },
  { id: "3H", label: "3H" },
  { id: "4.1H", label: "4.1H" },
  { id: "8.1H", label: "8.1H" }
];

const TOUR_KIND_CHIPS: Array<{ id: "all" | ZoneKind; label: string }> = [
  { id: "all", label: "全部" },
  { id: "zone", label: "专区" },
  { id: "street", label: "街道" },
  { id: "project", label: "企划" }
];

const TOUR_KIND_CLASS: Readonly<Record<ZoneKind, string>> = {
  zone: "bg-primary-container text-on-primary-container",
  street: "bg-secondary-container text-on-secondary-container",
  project: "bg-tertiary-container text-on-tertiary-container"
};

const ENT_HALL_CHIPS: Array<{ id: string; label: string }> = [
  { id: "all", label: "全部" },
  { id: "5.1H", label: "5.1H" },
  { id: "6.1H", label: "6.1H" },
  { id: "4.1H", label: "4.1H" },
  { id: "8.1H", label: "8.1H" },
  { id: "CPS", label: "CPS" },
  { id: "CPB", label: "CPB" },
  { id: "CPA", label: "CPA" },
  { id: "CPC", label: "CPC" },
  { id: "CPG", label: "CPG" }
];

const CURATED_FILTERS: Array<{ id: CuratedFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "zone", label: "专区" },
  { id: "enterprise", label: "展位" },
  { id: "special", label: "舞台/企划" },
  { id: "service", label: "服务" },
  { id: "inTrip", label: "已在行程" }
];

const norm = normalizeSearch;
const expandToken = expandSearchToken;

function matchesCurated(poi: CatalogPoi, filter: CuratedFilter): boolean {
  switch (filter) {
    case "zone":
      return poi.category === "zone";
    case "enterprise":
      return poi.category === "enterprise";
    case "special":
      return poi.category === "stage" || poi.category === "special";
    case "service":
      return poi.category === "service";
    default:
      return true;
  }
}

function scorePoi(poi: CatalogPoi, tokenGroups: string[][], rawQ: string): number {
  const hayName = norm(poi.name);
  const hayAlias = norm(poi.aliases.join(" "));
  const hayCode = norm(`${poi.boothCode ?? ""} ${poi.block ?? ""} ${poi.tags.join(" ")} ${poi.subtitle}`);
  const hayDesc = norm(`${poi.desc} ${CATEGORY_META[poi.category].label}`);
  let score = 0;
  for (const grp of tokenGroups) {
    let best = -1;
    for (const nt of grp) {
      if (hayName === nt) best = Math.max(best, 130);
      else if (hayName.includes(nt)) best = Math.max(best, 90);
      else if (hayAlias.includes(nt)) best = Math.max(best, 72);
      else if (hayCode.includes(nt)) best = Math.max(best, 44);
      else if (hayDesc.includes(nt)) best = Math.max(best, 18);
    }
    if (best < 0) return -1;
    score += best;
  }
  const nq = norm(rawQ);
  if (nq && hayName.includes(nq)) score += 40;
  if (poi.featured) score += 6;
  return score;
}

const PAGE_STEP = 60;

export default function ExplorePage() {
  const {
    trip,
    plan,
    isPoiInTrip,
    getStopByPoi,
    openPoiDetail,
    addPoi,
    addCustomStop,
    openEditStop,
    openAdd,
    focusBooth,
    focusedBooth,
    selectedHall,
    showToast,
    setPage
  } = useApp();

  const [tab, setTab] = useState<TabId>("circles");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const [hallFilter, setHallFilter] = useState<HallFilter>("all");
  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const [tourHall, setTourHall] = useState<string>("all");
  const [tourKind, setTourKind] = useState<"all" | ZoneKind>("all");
  const [onlyStamp, setOnlyStamp] = useState(false);
  const [onlyAlipay, setOnlyAlipay] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  const [entFilter, setEntFilter] = useState<string>("all");
  const [entOnlyStamp, setEntOnlyStamp] = useState(false);

  const [curFilter, setCurFilter] = useState<CuratedFilter>("all");

  const [circlePack, setCirclePack] = useState<CirclePack | null>(null);
  const [entPack, setEntPack] = useState<EnterprisePack | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoadErr(null);
    loadCircles()
      .then((p) => alive && setCirclePack(p))
      .catch((e: Error) => alive && setLoadErr(e.message));
    loadEnterprise()
      .then((p) => alive && setEntPack(p))
      .catch((e: Error) => alive && setLoadErr(e.message));
    return () => {
      alive = false;
    };
  }, [retryTick]);

  const allTours = useMemo(() => (circlePack ? buildZoneTours(circlePack.items) : []), [circlePack]);

  // Precompute normalized search keys once per dataset load instead of allocating 10k strings per keystroke
  const circleSearchKeys = useMemo(
    () => (circlePack ? circlePack.items.map((r) => norm(`${r[0]} ${r[1]} ${r[2]} ${r[3]}`)) : []),
    [circlePack]
  );
  const tourSearchKeys = useMemo(
    () => allTours.map((t) => norm(`${t.name} ${t.hall} ${t.span}`)),
    [allTours]
  );

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [deferredQuery, hallFilter, tourHall, tourKind, onlyStamp, onlyAlipay, tab]);

  const tokenGroups = useMemo(() => {
    const q = deferredQuery.trim();
    if (!q) return [];
    return q.split(/\s+/).filter(Boolean).map(expandToken);
  }, [deferredQuery]);

  const tripStopByCode = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of trip.stops) {
      if (s.boothCode) m.set(norm(s.boothCode), s.uid);
    }
    return m;
  }, [trip.stops]);

  const tripTourByName = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of trip.stops) {
      if (s.isTour) m.set(norm(s.name.replace(/^巡礼\s*[·・]\s*/, "")), s.uid);
    }
    return m;
  }, [trip.stops]);

  const statusByPoi = useMemo(() => {
    const m = new Map<string, { placed: boolean; order?: number }>();
    for (const s of plan.scheduled) {
      if (s.stop.poiId) m.set(s.stop.poiId, { placed: true, order: s.order });
    }
    for (const stop of plan.unplaced) {
      if (stop.poiId) m.set(stop.poiId, { placed: false });
    }
    return m;
  }, [plan]);

  const circleResults = useMemo(() => {
    if (!circlePack) return [] as CircleRow[];
    const items = circlePack.items;
    const out: CircleRow[] = [];
    for (let i = 0; i < items.length; i++) {
      const r = items[i];
      const [pos, name, zone, hall, flags] = r;
      if (zoneFilter && zone?.trim() !== zoneFilter) continue;
      if (hallFilter === "创") {
        if (!pos.startsWith("创")) continue;
      } else if (hallFilter === "游") {
        if (!pos.startsWith("游")) continue;
      } else if (hallFilter !== "all" && hall !== hallFilter) {
        continue;
      }
      if (onlyStamp && (flags & FLAG_STAMP) === 0) continue;
      if (onlyAlipay && (flags & FLAG_ALIPAY) === 0) continue;
      if (tokenGroups.length > 0) {
        const hay = circleSearchKeys[i];
        if (!tokenGroups.every((grp) => grp.some((t) => hay.includes(t)))) continue;
      }
      out.push(r);
    }
    return out;
  }, [circlePack, circleSearchKeys, zoneFilter, hallFilter, onlyStamp, onlyAlipay, tokenGroups]);

  const tourResults = useMemo(() => {
    const out: ZoneTour[] = [];
    for (let i = 0; i < allTours.length; i++) {
      const t = allTours[i];
      if (tourHall !== "all" && t.hall !== tourHall) continue;
      if (tourKind !== "all" && t.kind !== tourKind) continue;
      if (tokenGroups.length > 0) {
        const hay = tourSearchKeys[i];
        if (!tokenGroups.every((grp) => grp.some((tok) => hay.includes(tok)))) continue;
      }
      out.push(t);
    }
    return out;
  }, [allTours, tourSearchKeys, tourHall, tourKind, tokenGroups]);

  // Top matching zone tour suggestion shown directly in the 社团 search view
  const topMatchingTour = useMemo(() => {
    if (!tokenGroups.length || !allTours.length) return null;
    for (let i = 0; i < allTours.length; i++) {
      const hay = tourSearchKeys[i];
      if (tokenGroups.every((grp) => grp.some((tok) => hay.includes(tok)))) {
        return allTours[i];
      }
    }
    return null;
  }, [allTours, tourSearchKeys, tokenGroups]);

  const entResults = useMemo(() => {
    if (!entPack) return [] as EnterpriseBooth[];
    return entPack.items.filter((b) => {
      if (entFilter !== "all") {
        if (["CPS", "CPB", "CPA", "CPC", "CPG"].includes(entFilter)) {
          if (b.series !== entFilter) return false;
        } else if (b.hall !== entFilter) {
          return false;
        }
      }
      if (entOnlyStamp && !b.stamp) return false;
      if (tokenGroups.length > 0) {
        const hay = norm(`${b.code} ${b.name} ${b.logos.join(" ")} ${b.tags.join(" ")} ${b.hall} ${b.stamp?.prize ?? ""}`);
        if (!tokenGroups.every((grp) => grp.some((t) => hay.includes(t)))) return false;
      }
      return true;
    });
  }, [entPack, entFilter, entOnlyStamp, tokenGroups]);

  const curResults = useMemo(() => {
    let list = CATALOG.filter((p) => (curFilter === "inTrip" ? isPoiInTrip(p.id) : matchesCurated(p, curFilter)));
    if (tokenGroups.length > 0) {
      list = list
        .map((p) => ({ p, s: scorePoi(p, tokenGroups, deferredQuery) }))
        .filter((x) => x.s >= 0)
        .sort((a, b) => b.s - a.s)
        .map((x) => x.p);
    }
    return list;
  }, [curFilter, isPoiInTrip, tokenGroups, deferredQuery]);

  function addTourToTrip(t: ZoneTour, asHot = false) {
    const existingUid = tripTourByName.get(norm(t.name));
    if (existingUid) {
      openEditStop(existingUid);
      return;
    }
    addCustomStop({
      name: `巡礼 · ${t.name}`.slice(0, 60),
      category: "zone",
      hall: t.hall,
      boothCode: t.span || undefined,
      u: t.u,
      v: t.v,
      gx: t.gx,
      gy: t.gy,
      sourceLabel: `CP33 ${ZONE_KIND_LABEL[t.kind]}巡礼聚合`,
      desc: [
        `${t.boothCount} 个摊位`,
        t.span ? `排号范围 ${t.span}` : "",
        t.stampCount ? `${t.stampCount} 处集章★` : "",
        t.alipayCount ? `${t.alipayCount} 处碰一下` : "",
        "可在站点编辑中调整巡礼停留时长"
      ]
        .filter(Boolean)
        .join(" · "),
      priority: asHot ? "must" : "high",
      dwellMin: t.suggestedDwellMin,
      hot: asHot ? true : undefined,
      isTour: true,
      tourBoothCount: t.boothCount,
      tourSpan: t.span
    });
    focusBooth({
      id: `tour-${t.name}`,
      name: `巡礼 · ${t.name}`,
      boothCode: t.span,
      hall: t.hall,
      u: t.u,
      v: t.v,
      gx: t.gx,
      gy: t.gy,
      zone: `${t.boothCount} 摊 · 建议 ${t.suggestedDwellMin} 分`,
      category: "zone"
    });
    showToast(`已加入巡礼：${t.name}（建议 ${t.suggestedDwellMin} 分）`, {
      tone: "success",
      actionLabel: "看行程",
      onAction: () => setPage("plan")
    });
  }

  function addCircleToTrip(row: CircleRow, asHot = false) {
    const [pos, name, zone, hall, flags, u, v, sc, gx, gy, cid] = row;
    const existingUid = tripStopByCode.get(norm(pos));
    if (existingUid) {
      openEditStop(existingUid);
      return;
    }
    const tags: string[] = [];
    if (flags & FLAG_STAMP) tags.push("集章★");
    if (flags & FLAG_ALIPAY) tags.push("支付宝碰一下");
    if (sc) tags.push(`条件：${sc}`);
    const zoneTag = normalizePrimaryZone(zone);
    addCustomStop({
      name: `${name}${zoneTag ? ` · ${zoneTag}` : ""}`.slice(0, 60),
      category: pos.startsWith("游") ? "special" : "zone",
      hall,
      boothCode: pos,
      u,
      v,
      gx,
      gy,
      sourceLabel: flags & FLAG_FIG10_ONLY ? "CP33 终宣图10" : "CPP 社团列表 & 终宣馆图",
      desc: [zone ? `专区/街道：${zone}` : "", ...tags].filter(Boolean).join(" · "),
      priority: asHot ? "must" : "normal",
      hot: asHot ? true : undefined,
      dwellMin: 10
    });
    focusBooth({
      id: `cir-${pos}`,
      name,
      boothCode: pos,
      hall,
      u,
      v,
      gx,
      gy,
      zone,
      category: pos.startsWith("游") ? "special" : "zone",
      stampCond: sc,
      alipay: (flags & FLAG_ALIPAY) !== 0,
      allcppId: typeof cid === "number" ? cid : undefined,
      allcppUrl: allcppCircleUrl(cid, name)
    });
    showToast(`${asHot ? "已标热门并加入：" : "已加入并定位："}${pos}`, {
      tone: "success",
      actionLabel: "看行程",
      onAction: () => setPage("plan")
    });
  }

  function addEnterpriseToTrip(b: EnterpriseBooth, asHot = false) {
    const existingUid = tripStopByCode.get(norm(b.code));
    if (existingUid) {
      openEditStop(existingUid);
      return;
    }
    addCustomStop({
      name: b.name.slice(0, 60),
      category: b.code === "CPS31" || b.code === "CPG01" ? "stage" : "enterprise",
      hall: b.hall,
      boothCode: b.code,
      u: b.u,
      v: b.v,
      gx: b.gx,
      gy: b.gy,
      sourceLabel: "CP33 终宣图9 & 单馆官方图",
      desc: [b.stamp ? `集章：${b.stamp.cond} → ${b.stamp.prize}` : "", b.alipay ? "支付宝碰一下兑换点" : ""].filter(Boolean).join(" · "),
      priority: asHot ? "must" : b.stamp ? "high" : "normal",
      hot: asHot ? true : undefined,
      dwellMin: 15
    });
    focusBooth({
      id: `ent-${b.code}`,
      name: b.name,
      boothCode: b.code,
      hall: b.hall,
      u: b.u,
      v: b.v,
      gx: b.gx,
      gy: b.gy,
      category: b.code === "CPS31" || b.code === "CPG01" ? "stage" : "enterprise",
      stampCond: b.stamp?.cond,
      stampPrize: b.stamp?.prize,
      alipay: b.alipay
    });
    showToast(`${asHot ? "已标热门并加入：" : "已加入并定位："}${b.code}`, {
      tone: "success",
      actionLabel: "看行程",
      onAction: () => setPage("plan")
    });
  }

  return (
    <div className="space-y-3">
      {/* 紧凑搜索框 + 四分页 */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "tours"
                ? "搜专区/街道（如 罗德岛 / 刀剑乱舞）"
                : "搜摊位号、社团、展商或 IP"
            }
            aria-label="搜索摊位、巡礼专区、社团、企业展位"
            className="h-11 w-full rounded-full bg-surface-container-high pl-10 pr-10 text-[16px] font-semibold text-on-surface outline-none placeholder:text-on-surface-variant/90 focus-visible:ring-2 focus-visible:ring-primary sm:text-[13.5px]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-on-surface-variant"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <SegmentedControl
          options={[
            { value: "circles", label: "社团", icon: <Users /> },
            { value: "tours", label: "巡礼", icon: <Compass /> },
            { value: "enterprise", label: "企业", icon: <Building2 /> },
            { value: "curated", label: "精选", icon: <Sparkles /> }
          ]}
          value={tab}
          onChange={(v) => setTab(v as TabId)}
          ariaLabel="找摊分类"
          size="sm"
          fullWidth
        />

        {tab === "circles" && zoneFilter && (
          <div className="flex items-center justify-between gap-2 rounded-full bg-secondary-container/80 px-3 py-1.5 text-[11px] font-bold text-on-secondary-container">
            <span className="min-w-0 truncate">仅看专区/街道：{zoneFilter}（{circleResults.length} 摊）</span>
            <button
              type="button"
              onClick={() => setZoneFilter(null)}
              aria-label="清除专区筛选"
              className="state-layer shrink-0 whitespace-nowrap rounded-full bg-surface-lowest/70 px-1.5 py-0.5 text-[10px] font-extrabold text-on-surface hover:bg-surface-lowest"
            >
              清除 <X className="size-2.5" />
            </button>
          </div>
        )}

        {tab === "circles" && (
          <div className="flex flex-wrap items-center gap-1">
            {DOUJIN_HALL_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={hallFilter === c.id}
                onClick={() => setHallFilter(c.id)}
                className={cn(
                  "state-layer relative h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold transition-colors",
                  hallFilter === c.id
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {c.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={onlyStamp}
              onClick={() => setOnlyStamp((v) => !v)}
              className={cn(
                "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold",
                onlyStamp ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"
              )}
            >
              <Stamp className="size-3" /> ★
            </button>
            <button
              type="button"
              aria-pressed={onlyAlipay}
              onClick={() => setOnlyAlipay((v) => !v)}
              className={cn(
                "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold",
                onlyAlipay ? "bg-secondary text-on-secondary" : "bg-surface-container-high text-on-surface-variant"
              )}
            >
              <Zap className="size-3" /> 支
            </button>
          </div>
        )}

        {tab === "tours" && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {TOUR_HALL_CHIPS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={tourHall === c.id}
                  onClick={() => setTourHall(c.id)}
                  className={cn(
                    "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold transition-colors",
                    tourHall === c.id
                      ? "bg-secondary-container text-on-secondary-container"
                      : "bg-surface-container-high text-on-surface-variant"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {TOUR_KIND_CHIPS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={tourKind === c.id}
                  onClick={() => setTourKind(c.id)}
                  className={cn(
                    "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold transition-colors",
                    tourKind === c.id
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-high text-on-surface-variant"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "enterprise" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {ENT_HALL_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={entFilter === c.id}
                onClick={() => setEntFilter(c.id)}
                className={cn(
                  "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold",
                  entFilter === c.id ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {c.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={entOnlyStamp}
              onClick={() => setEntOnlyStamp((v) => !v)}
              className={cn(
                "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold",
                entOnlyStamp ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant"
              )}
            >
              <Stamp className="size-3" /> 集章
            </button>
          </div>
        )}

        {tab === "curated" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {CURATED_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={curFilter === f.id}
                onClick={() => setCurFilter(f.id)}
                className={cn(
                  "state-layer h-7 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold",
                  curFilter === f.id ? "bg-secondary-container text-on-secondary-container" : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        {selectedHall && selectedHall !== "NH" && selectedHall !== "7.1H" && tab === "circles" && hallFilter !== selectedHall && (
          <button
            type="button"
            onClick={() => setHallFilter(selectedHall as HallFilter)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-primary-container/65 px-2.5 py-1 text-[10.5px] font-bold text-on-primary-container"
          >
            <MapPin className="size-3" /> 只看当前选中展馆：{selectedHall}
          </button>
        )}
      </div>

      {loadErr && (
        <div className="flex items-center justify-between gap-2 rounded-[16px] bg-error-container px-3 py-2 text-[12px] font-bold text-on-error-container">
          <span className="min-w-0 truncate">加载失败：{loadErr}</span>
          <button
            type="button"
            onClick={() => setRetryTick((t) => t + 1)}
            className="state-layer shrink-0 whitespace-nowrap rounded-full bg-surface-lowest px-2.5 py-1 text-[11px] font-extrabold text-on-surface"
          >
            重试
          </button>
        </div>
      )}

      {/* ———— 社团列表 ———— */}
      {tab === "circles" && (
        <div className="space-y-2">
          {/* 搜索命中专区/街道时，一键作为巡礼计划加入行程 */}
          {topMatchingTour && (
            <div className="flex items-center justify-between gap-2 rounded-[18px] bg-secondary-container/75 p-2.5 text-on-secondary-container ring-1 ring-secondary/25">
              <button
                type="button"
                onClick={() =>
                  focusBooth({
                    id: `tour-${topMatchingTour.name}`,
                    name: `巡礼 · ${topMatchingTour.name}`,
                    boothCode: topMatchingTour.span,
                    hall: topMatchingTour.hall,
                    u: topMatchingTour.u,
                    v: topMatchingTour.v,
                    gx: topMatchingTour.gx,
                    gy: topMatchingTour.gy,
                    zone: `${topMatchingTour.boothCount} 摊 · 建议 ${topMatchingTour.suggestedDwellMin} 分`,
                    category: "zone"
                  })
                }
                className="min-w-0 flex-1 text-left"
              >
                <p className="flex items-center gap-1 text-[11px] font-extrabold opacity-80">
                  <Compass className="size-3" />{" "}
                  {topMatchingTour.kind === "project"
                    ? "特别企划巡礼"
                    : `整条${ZONE_KIND_LABEL[topMatchingTour.kind]}巡礼`}
                </p>
                <p className="truncate text-[13px] font-extrabold">{topMatchingTour.name}</p>
                <p className="text-[10.5px] font-semibold opacity-80">
                  {topMatchingTour.hall} · {topMatchingTour.boothCount} 摊 · 建议 {topMatchingTour.suggestedDwellMin} 分钟
                </p>
              </button>
              <button
                type="button"
                onClick={() => addTourToTrip(topMatchingTour)}
                className="state-layer inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-secondary px-3 text-[11px] font-extrabold text-on-secondary"
              >
                <Plus className="size-3" /> 加巡礼
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-0.5 text-[12px] font-bold text-on-surface-variant">
            <span>命中 <strong className="tabular text-on-surface">{circleResults.length.toLocaleString()}</strong> 摊</span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void copyExternalLink(ALLCPP_WISHLIST_URL, showToast, "AllCPP 心愿单")}
                aria-label="复制无差别同人站心愿单链接"
                className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap text-primary hover:underline"
              >
                <Heart className="size-3.5 shrink-0" aria-hidden="true" /> 心愿单
              </button>
              <button type="button" onClick={openAdd} className="inline-flex min-h-8 shrink-0 items-center gap-0.5 whitespace-nowrap text-primary hover:underline">
                <Plus className="size-3.5" /> 手动加摊
              </button>
            </div>
          </div>
          {!circlePack ? (
            <p className="py-6 text-center text-[12px] font-semibold text-on-surface-variant">载入摊位索引中…</p>
          ) : circleResults.length === 0 ? (
            <EmptyState
              icon={<Search />}
              title="无匹配摊位"
              description="换个关键词，或重置筛选。"
              actions={<Button size="sm" variant="tonal" onClick={() => { setQuery(""); setHallFilter("all"); setOnlyStamp(false); setOnlyAlipay(false); }}>重置</Button>}
            />
          ) : (
            <>
              <div className="space-y-1.5">
                {circleResults.slice(0, visibleCount).map((row) => {
                  const [pos, name, zone, hall, flags, u, v, sc, gx, gy, cid] = row;
                  const existingUid = tripStopByCode.get(norm(pos));
                  const isFocused = focusedBooth?.id === `cir-${pos}`;
                  const cppUrl = allcppCircleUrl(cid, name);
                  return (
                    <article
                      key={`${pos}-${name}`}
                      style={{ contentVisibility: "auto", containIntrinsicSize: "0 76px" }}
                      className={cn(
                        "flex items-center gap-2 rounded-[18px] p-2.5 transition-colors",
                        isFocused
                          ? "bg-primary-container/55 shadow-[inset_0_0_0_1.5px_var(--md-primary)]"
                          : "bg-surface-container-low hover:bg-surface-container shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                      )}
                    >
                      <div className="relative min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="shrink-0 whitespace-nowrap rounded-[7px] bg-primary-container px-1.5 py-0.5 font-display text-[11px] font-extrabold tabular text-on-primary-container">
                            {pos}
                          </span>
                          <HallChip hall={hall} className="!h-5 !px-1.5 !text-[10px]" />
                          {(flags & FLAG_STAMP) !== 0 && <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold text-primary">★</span>}
                          {(flags & FLAG_ALIPAY) !== 0 && <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold text-secondary">支</span>}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void copyExternalLink(cppUrl, showToast, name);
                            }}
                            aria-label={`复制 ${name} 的无差别同人站链接`}
                            title="复制无差别同人站社团链接"
                            className="relative z-10 inline-flex h-5 shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-[7px] bg-surface-container-high px-1.5 text-[10px] font-extrabold text-primary hover:bg-primary-container"
                          >
                            CPP
                            <ExternalLink className="size-2.5 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            focusBooth({
                              id: `cir-${pos}`,
                              name,
                              boothCode: pos,
                              hall,
                              u,
                              v,
                              gx,
                              gy,
                              zone,
                              category: pos.startsWith("游") ? "special" : "zone",
                              stampCond: sc,
                              alipay: (flags & FLAG_ALIPAY) !== 0,
                              fig10Only: (flags & FLAG_FIG10_ONLY) !== 0,
                              allcppId: typeof cid === "number" ? cid : undefined,
                              allcppUrl: cppUrl
                            })
                          }
                          className="mt-1 block w-full text-left after:absolute after:inset-0 after:content-['']"
                        >
                          <p className="truncate text-[13px] font-extrabold text-on-surface">{name}</p>
                          {zone && <p className="truncate text-[10.5px] font-medium text-on-surface-variant">{zone}</p>}
                        </button>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <button
                          type="button"
                          onClick={() => addCircleToTrip(row, false)}
                          className={cn(
                            "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold",
                            existingUid ? "bg-success-container text-on-success-container" : "bg-primary text-on-primary"
                          )}
                        >
                          {existingUid ? <Check className="size-3" /> : <Plus className="size-3" />}
                          {existingUid ? "已加" : "加入"}
                        </button>
                        {!existingUid && (
                          <button
                            type="button"
                            onClick={() => addCircleToTrip(row, true)}
                            title="标记为热门优先并加入行程"
                            className="state-layer inline-flex h-5.5 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-surface-container-high px-2 text-[10px] font-bold text-primary hover:bg-primary-container"
                          >
                            <Flame className="size-2.5 shrink-0" /> 标记为热门
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {circleResults.length > visibleCount && (
                <Button size="sm" variant="tonal" className="w-full" onClick={() => setVisibleCount((c) => c + PAGE_STEP)}>
                  加载更多（{visibleCount} / {circleResults.length.toLocaleString()}）
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* ———— 巡礼计划（动态聚合全部专区与街道） ———— */}
      {tab === "tours" && (
        <div className="space-y-2">
          <p className="px-0.5 text-[11px] font-bold text-on-surface-variant">
            共 <strong className="tabular text-on-surface">{tourResults.length}</strong> 条专区/街道 · 按摊数自动建议停留时长（15–60 分钟，可再微调）
          </p>
          {!circlePack ? (
            <p className="py-6 text-center text-[12px] font-semibold text-on-surface-variant">聚合专区/街道索引中…</p>
          ) : tourResults.length === 0 ? (
            <EmptyState
              icon={<Compass />}
              title="无匹配专区或街道"
              description="换个 IP / 街道名或切换展馆筛选。"
              actions={<Button size="sm" variant="tonal" onClick={() => { setQuery(""); setTourHall("all"); setTourKind("all"); }}>重置</Button>}
            />
          ) : (
            <>
              <div className="space-y-1.5">
                {tourResults.slice(0, visibleCount).map((t) => {
                  const existingUid = tripTourByName.get(norm(t.name));
                  const isFocused = focusedBooth?.id === `tour-${t.name}`;
                  return (
                    <article
                      key={`${t.hall}::${t.name}`}
                      style={{ contentVisibility: "auto", containIntrinsicSize: "0 82px" }}
                      className={cn(
                        "flex items-center gap-2 rounded-[18px] p-2.5 transition-colors",
                        isFocused
                          ? "bg-secondary-container/75 shadow-[inset_0_0_0_1.5px_var(--md-secondary)]"
                          : "bg-surface-container-low hover:bg-surface-container shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          focusBooth({
                            id: `tour-${t.name}`,
                            name: `巡礼 · ${t.name}`,
                            boothCode: t.span,
                            hall: t.hall,
                            u: t.u,
                            v: t.v,
                            gx: t.gx,
                            gy: t.gy,
                            zone: `${t.boothCount} 摊 · 建议 ${t.suggestedDwellMin} 分`,
                            category: "zone"
                          })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1">
                          <HallChip hall={t.hall} className="!h-5 !px-1.5 !text-[10px]" />
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center whitespace-nowrap rounded-[7px] px-1.5 py-0.5 text-[10px] font-extrabold",
                              TOUR_KIND_CLASS[t.kind]
                            )}
                          >
                            {ZONE_KIND_LABEL[t.kind]}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-[7px] bg-secondary-container px-1.5 py-0.5 text-[10.5px] font-extrabold tabular text-on-secondary-container">
                            {t.boothCount} 摊
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-[7px] bg-surface-container-high px-1.5 py-0.5 text-[10px] font-bold text-on-surface-variant">
                            <Timer className="size-2.5 shrink-0" /> 建议 {t.suggestedDwellMin}分
                          </span>
                          {t.stampCount > 0 && <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold text-primary">★{t.stampCount}</span>}
                          {t.alipayCount > 0 && <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold text-secondary">支{t.alipayCount}</span>}
                        </div>
                        <p className="mt-1 truncate text-[13px] font-extrabold text-on-surface">{t.name}</p>
                        {t.span && <p className="truncate text-[10.5px] font-medium text-on-surface-variant">范围：{t.span}</p>}
                      </button>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <button
                          type="button"
                          onClick={() => addTourToTrip(t, false)}
                          className={cn(
                            "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold",
                            existingUid ? "bg-success-container text-on-success-container" : "bg-secondary text-on-secondary"
                          )}
                        >
                          {existingUid ? <Check className="size-3" /> : <Plus className="size-3" />}
                          {existingUid ? "已加" : "巡礼"}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setZoneFilter(t.name);
                              setHallFilter("all");
                              setQuery("");
                              setOnlyStamp(false);
                              setOnlyAlipay(false);
                              setVisibleCount(PAGE_STEP);
                              setTab("circles");
                            }}
                            className="state-layer inline-flex h-5.5 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-surface-container-high px-2 text-[10px] font-bold text-on-surface hover:bg-secondary-container"
                          >
                            看摊位
                          </button>
                          {!existingUid && (
                            <button
                              type="button"
                              onClick={() => addTourToTrip(t, true)}
                              title="标记热门优先并加入巡礼"
                              className="state-layer inline-flex h-5.5 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-surface-container-high px-2 text-[10px] font-bold text-primary hover:bg-primary-container"
                            >
                              <Flame className="size-2.5 shrink-0" /> 标记为热门
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              {tourResults.length > visibleCount && (
                <Button size="sm" variant="tonal" className="w-full" onClick={() => setVisibleCount((c) => c + PAGE_STEP)}>
                  加载更多（{visibleCount} / {tourResults.length}）
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* ———— 企业展位（225 席） ———— */}
      {tab === "enterprise" && (
        <div className="space-y-1.5">
          <p className="px-0.5 text-[11px] font-bold text-on-surface-variant">
            命中 <strong className="tabular text-on-surface">{entResults.length}</strong> 个展位（点击即定位地图）
          </p>
          {entResults.map((b) => {
            const existingUid = tripStopByCode.get(norm(b.code));
            const isFocused = focusedBooth?.id === `ent-${b.code}`;
            return (
              <article
                key={b.code}
                style={{ contentVisibility: "auto", containIntrinsicSize: "0 82px" }}
                className={cn(
                  "flex items-center gap-2 rounded-[18px] p-2.5 transition-colors",
                  isFocused
                    ? "bg-primary-container/55 shadow-[inset_0_0_0_1.5px_var(--md-primary)]"
                    : "bg-surface-container-low hover:bg-surface-container shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    focusBooth({
                      id: `ent-${b.code}`,
                      name: b.name,
                      boothCode: b.code,
                      hall: b.hall,
                      u: b.u,
                      v: b.v,
                      gx: b.gx,
                      gy: b.gy,
                      category: b.code === "CPS31" || b.code === "CPG01" ? "stage" : "enterprise",
                      stampCond: b.stamp?.cond,
                      stampPrize: b.stamp?.prize,
                      alipay: b.alipay
                    })
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="shrink-0 whitespace-nowrap rounded-[7px] bg-secondary-container px-1.5 py-0.5 font-display text-[11px] font-extrabold tabular text-on-secondary-container">
                      {b.code}
                    </span>
                    <HallChip hall={b.hall} className="!h-5 !px-1.5 !text-[10px]" />
                    {b.stamp && <Badge tone="ember">★ 集章</Badge>}
                    {b.alipay && <Badge tone="indigo">碰一下</Badge>}
                  </div>
                  <p className="mt-1 truncate text-[13px] font-extrabold text-on-surface">{b.name}</p>
                  {b.stamp && (
                    <p className="truncate text-[10.5px] font-medium text-primary/90">礼：{b.stamp.prize}</p>
                  )}
                </button>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <button
                    type="button"
                    onClick={() => addEnterpriseToTrip(b, false)}
                    className={cn(
                      "state-layer inline-flex h-7 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold",
                      existingUid ? "bg-success-container text-on-success-container" : "bg-primary text-on-primary"
                    )}
                  >
                    {existingUid ? <Check className="size-3" /> : <Plus className="size-3" />}
                    {existingUid ? "已加" : "加入"}
                  </button>
                  {!existingUid && (
                    <button
                      type="button"
                      onClick={() => addEnterpriseToTrip(b, true)}
                      title="标记热门优先并加入行程"
                      className="state-layer inline-flex h-5.5 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-surface-container-high px-2 text-[10px] font-bold text-primary hover:bg-primary-container"
                    >
                      <Flame className="size-2.5 shrink-0" /> 标记为热门
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ———— 精选专区 / 舞台 / 服务 ———— */}
      {tab === "curated" && (
        <div className="space-y-1.5">
          {curResults.map((poi) => {
            const st = statusByPoi.get(poi.id);
            const existing = getStopByPoi(poi.id);
            const cat = CATEGORY_META[poi.category];
            return (
              <article
                key={poi.id}
                style={{ contentVisibility: "auto", containIntrinsicSize: "0 86px" }}
                className="flex items-center gap-2 rounded-[18px] bg-surface-container-low p-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (poi.hall !== "TBD") {
                      focusBooth({
                        id: `poi-${poi.id}`,
                        name: poi.name,
                        boothCode: poi.boothCode,
                        hall: poi.hall,
                        u: poi.u,
                        v: poi.v,
                        gx: poi.gx,
                        gy: poi.gy,
                        zone: poi.subtitle,
                        category: poi.category,
                        poiId: poi.id
                      });
                    } else {
                      openPoiDetail(poi.id);
                    }
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <HallChip hall={poi.hall} className="!h-5 !px-1.5 !text-[10px]" />
                    {poi.boothCode && (
                      <span className="shrink-0 whitespace-nowrap rounded-[6px] bg-surface-container-high px-1.5 py-0.5 text-[10px] font-extrabold text-on-surface">
                        {poi.boothCode}
                      </span>
                    )}
                    <span className="shrink-0 whitespace-nowrap text-[10px] font-bold text-on-surface-variant">{cat.label}</span>
                    {poi.featured && <Sparkles className="size-3 text-tertiary" aria-hidden="true" />}
                  </div>
                  <p className="mt-1 truncate text-[13px] font-extrabold text-on-surface">{poi.name}</p>
                  <p className="truncate text-[10.5px] font-medium text-on-surface-variant">{poi.subtitle}</p>
                </button>
                <button
                  type="button"
                  onClick={() => (existing ? openEditStop(existing.uid) : addPoi(poi.id))}
                  className={cn(
                    "state-layer inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold",
                    st ? "bg-success-container text-on-success-container" : "bg-primary text-on-primary"
                  )}
                >
                  {st ? <Check className="size-3" /> : <Plus className="size-3" />}
                  {st ? (st.order ? `#${st.order}` : "已加") : "加入"}
                </button>
              </article>
            );
          })}
          <button
            type="button"
            onClick={() => openInAppImage(assetUrl("reference/cp33-zones-streets-summary.webp"), "专区街道汇总原图")}
            className="flex w-full items-center justify-between rounded-[16px] bg-surface-container px-3 py-2 text-[11.5px] font-bold text-primary"
          >
            <span>专区街道汇总原图</span>
            <ExternalLink className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
