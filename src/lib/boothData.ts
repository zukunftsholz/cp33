import { hallToGlobal, type Pt } from "../data/map";
import type { KnownHall } from "../types";
import { assetUrl } from "./assetUrl";

/** Compact tuple in public/data/circles.json: [pos, name, zone, hall, flags(1=alipay,2=stamp,4=fig10_only), u, v, stamp_cond?, gx?, gy?, cid?] */
export type CircleRow = [string, string, string, KnownHall | "TBD", number, number, number, string?, number?, number?, number?];

export const ALLCPP_EVENT_URL = "https://www.allcpp.cn/allcpp/event/event.do?event=7454";
export const ALLCPP_WISHLIST_URL = "https://www.allcpp.cn/mng/wannaBuy.do";

/** Build verified AllCPP circle URL using real id (`c/{id}.do`), falling back to verified eventorg search. */
export function allcppCircleUrl(cid?: number, fallbackQuery?: string): string {
  if (typeof cid === "number" && Number.isFinite(cid) && cid > 0) {
    return `https://www.allcpp.cn/c/${cid}.do`;
  }
  if (fallbackQuery && fallbackQuery.trim()) {
    return `https://www.allcpp.cn/allcpp/event/eventorg.do?event=7454&key=${encodeURIComponent(fallbackQuery.trim())}`;
  }
  return ALLCPP_EVENT_URL;
}

export interface CirclePack {
  v: number;
  updated: string;
  total: number;
  cppCount: number;
  addedFig10: number;
  items: CircleRow[];
}

export interface EnterpriseBooth {
  code: string;
  series: string;
  hall: KnownHall | "TBD";
  name: string;
  logos: string[];
  tags: string[];
  u: number;
  v: number;
  gx?: number;
  gy?: number;
  stamp?: { cond: string; prize: string };
  alipay?: boolean;
}

export interface EnterprisePack {
  v: number;
  updated: string;
  total: number;
  items: EnterpriseBooth[];
}

export interface FoodItem {
  zone: string;
  zoneLabel: string;
  floor: string;
  unit: string;
  name: string;
  en: string;
  note: string;
}

export interface ShuttleRoute {
  id: string;
  name: string;
  color: string;
  dest: string;
  dist: string;
  metro: string;
  walkToMetro: string;
}

export interface ScheduleSlot {
  time: string;
  hall: string;
  booth: string;
  title: string;
  org: string;
}

export interface StampSystem {
  id: string;
  name: string;
  where: string;
  rule: string;
  count: string;
  time: string;
}

export interface ComiplusGroup {
  ip: string;
  hall: string;
  booth: string;
  note: string;
  items: string;
}

export interface FinalExtrasPack {
  food: FoodItem[];
  shuttles: ShuttleRoute[];
  schedule: { day1: ScheduleSlot[]; day2: ScheduleSlot[] };
  stampSystems: StampSystem[];
  comiplus: ComiplusGroup[];
  officialErrata: string[];
}

export const FLAG_ALIPAY = 1;
export const FLAG_STAMP = 2;
export const FLAG_FIG10_ONLY = 4;

let circlesPromise: Promise<CirclePack> | null = null;
let enterprisePromise: Promise<EnterprisePack> | null = null;
let extrasPromise: Promise<FinalExtrasPack> | null = null;

export function loadCircles(): Promise<CirclePack> {
  if (!circlesPromise) {
    circlesPromise = fetch(assetUrl("data/circles.json"))
      .then((r) => {
        if (!r.ok) throw new Error("社团数据加载失败");
        return r.json() as Promise<CirclePack>;
      })
      .then((pack) => {
        if (!pack || !Array.isArray(pack.items)) throw new Error("社团数据格式异常");
        return pack;
      });
    circlesPromise.catch(() => {
      circlesPromise = null;
    });
  }
  return circlesPromise;
}

export function loadEnterprise(): Promise<EnterprisePack> {
  if (!enterprisePromise) {
    enterprisePromise = fetch(assetUrl("data/enterprise.json"))
      .then((r) => {
        if (!r.ok) throw new Error("企业展位数据加载失败");
        return r.json() as Promise<EnterprisePack>;
      })
      .then((pack) => {
        if (!pack || !Array.isArray(pack.items)) throw new Error("企业展位数据格式异常");
        return pack;
      });
    enterprisePromise.catch(() => {
      enterprisePromise = null;
    });
  }
  return enterprisePromise;
}

export function loadFinalExtras(): Promise<FinalExtrasPack> {
  if (!extrasPromise) {
    extrasPromise = fetch(assetUrl("data/final_extras.json"))
      .then((r) => {
        if (!r.ok) throw new Error("终宣扩展情报加载失败");
        return r.json() as Promise<FinalExtrasPack>;
      })
      .then((pack) => {
        if (!pack || !pack.schedule || !Array.isArray(pack.stampSystems)) {
          throw new Error("终宣扩展情报格式异常");
        }
        return pack;
      });
    extrasPromise.catch(() => {
      extrasPromise = null;
    });
  }
  return extrasPromise;
}

export type ZoneKind = "zone" | "street" | "project";

export const ZONE_KIND_LABEL: Readonly<Record<ZoneKind, string>> = {
  zone: "专区",
  street: "街道",
  project: "企划"
};

const STANDALONE_STREETS = new Set(["lukejamie星酒街道", "三角洲行动"]);
const STANDALONE_ZONES = new Set(["FATE-迦勒底"]);

/** Classify raw zone string from circles.json into 专区 / 街道 / 特别企划. */
export function classifyZoneKind(rawZone: string): ZoneKind {
  const z = rawZone.trim();
  if (/^CP33[-－—]/i.test(z) || z.includes("特别企划")) return "project";
  if (STANDALONE_ZONES.has(z)) return "zone";
  if (STANDALONE_STREETS.has(z)) return "street";
  if (z.includes("-")) return "street";
  return "zone";
}

export interface ZoneTour {
  name: string;
  kind: ZoneKind;
  hall: KnownHall | "TBD";
  boothCount: number;
  span: string;
  u: number;
  v: number;
  gx?: number;
  gy?: number;
  suggestedDwellMin: number;
  stampCount: number;
  alipayCount: number;
}

export function suggestedTourDwell(boothCount: number): number {
  if (boothCount >= 80) return 60;
  if (boothCount >= 40) return 45;
  if (boothCount >= 15) return 30;
  if (boothCount >= 6) return 20;
  return 15;
}

/** Dynamically aggregate all real zones & streets from circles.json keyed by (hall, zone) for 巡礼计划 */
export function buildZoneTours(items: CircleRow[]): ZoneTour[] {
  const buckets = new Map<
    string,
    {
      name: string;
      hall: KnownHall | "TBD";
      rows: Array<{ p: string; u: number; v: number; f: number; gx?: number; gy?: number }>;
    }
  >();
  for (const [pos, , zone, hall, flags, u, v, , gx, gy] of items) {
    const z = zone?.trim();
    if (!z) continue;
    const key = `${hall}::${z}`;
    let b = buckets.get(key);
    if (!b) {
      b = { name: z, hall, rows: [] };
      buckets.set(key, b);
    }
    b.rows.push({ p: pos, u, v, f: flags, gx, gy });
  }
  const tours: ZoneTour[] = [];
  for (const [, b] of buckets) {
    const hRows = b.rows;
    const avgU = +(hRows.reduce((s, r) => s + r.u, 0) / hRows.length).toFixed(3);
    const avgV = +(hRows.reduce((s, r) => s + r.v, 0) / hRows.length).toFixed(3);
    const gRows = hRows.filter((r) => typeof r.gx === "number" && typeof r.gy === "number");
    const avgGx = gRows.length ? +(gRows.reduce((s, r) => s + r.gx!, 0) / gRows.length).toFixed(1) : undefined;
    const avgGy = gRows.length ? +(gRows.reduce((s, r) => s + r.gy!, 0) / gRows.length).toFixed(1) : undefined;
    const sortedPos = hRows.map((r) => r.p).sort((a, c) => a.localeCompare(c, "zh-CN"));
    const span = sortedPos.length > 1 ? `${sortedPos[0]}–${sortedPos[sortedPos.length - 1]}` : sortedPos[0] ?? "";
    const stampCount = hRows.filter((r) => (r.f & FLAG_STAMP) !== 0).length;
    const alipayCount = hRows.filter((r) => (r.f & FLAG_ALIPAY) !== 0).length;
    tours.push({
      name: b.name,
      kind: classifyZoneKind(b.name),
      hall: b.hall,
      boothCount: hRows.length,
      span,
      u: avgU,
      v: avgV,
      gx: avgGx,
      gy: avgGy,
      suggestedDwellMin: suggestedTourDwell(hRows.length),
      stampCount,
      alipayCount
    });
  }
  tours.sort((a, b) => b.boothCount - a.boothCount || a.name.localeCompare(b.name, "zh-CN"));
  return tours;
}

export interface PrimaryZone {
  id: string;
  name: string;
  hall: KnownHall;
  boothCount: number;
  stampCount: number;
  alipayCount: number;
  cx: number;
  cy: number;
  u: number;
  v: number;
  span: string;
  suggestedDwellMin: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  fullBounds: { minX: number; minY: number; maxX: number; maxY: number };
  hull: Pt[];
  hulls: Pt[][];
  toneIndex: number;
}

const ZONE_CLUSTER_DIST = 22;
const ZONE_HULL_PAD = 1.65;
const ZONE_TONE_COUNT = 8;

/** Canonical alias table resolving verified same-hall split variants into one primary zone */
export const PRIMARY_ZONE_ALIASES: Readonly<Record<string, string>> = {
  // 1.1H Fig-10 synthetic labels & variants
  "创作者特别展区": "创摊",
  "开发者创摊": "独立游戏",
  "独立游戏展位": "独立游戏",
  "独立游戏特别展区": "独立游戏",
  "国漫二创专区": "国漫二创",
  "女神异闻录5【秀尽学園高校】": "女神异闻录5",
  // 2.1H variants
  "Re:0从零开始的异世界生活": "Re:0",
  "灌篮": "灌篮高手",
  "金牌得主medalist": "金牌得主",
  "海外乙女向作品": "海外乙女",
  // 3H variants
  "三国专区": "三国",
  "盗墓笔记专区": "盗墓笔记",
  "剑网3 大唐街区": "剑网3",
  "乐元素ES": "ES",
  "DRB中王区韻踏闘技賽": "DRB",
  // 4.1H variants
  "王者荣耀(游戏角色二创专区)": "王者荣耀",
  "英雄联盟(游戏角色二创专区)": "英雄联盟",
  "DMC鬼泣": "DMC",
  "transformers变形金刚": "TF",
  "lukejamie星酒街道": "CAPCOM CARNIVAL卡普空综合专区",
  "欧美联盟": "欧美",
  "三角洲行动": "电子游戏衍生",
  // 8.1H variants
  "变身！特摄专区": "特摄",
  "世界计划【啤酒烧烤一条街】": "世界计划",
  "泛VOCALOID合成音声专区": "泛Vocaloid"
};

/** Normalize raw zone labels into primary zone names: strips CP33- special-project prefixes, trailing 特别企划, and verified aliases */
export function normalizePrimaryZone(zone: string | null | undefined): string {
  const raw = (zone ?? "").trim();
  if (!raw) return "";
  const stripped = raw.replace(/^CP33[-－—]\s*/i, "");
  let primary = stripped.split("-")[0].trim();
  if (raw !== stripped) {
    primary = primary.replace(/特别企划$/, "").trim();
  }
  primary = PRIMARY_ZONE_ALIASES[primary] ?? primary;
  if (!primary || primary === "未分区") return "";
  return primary;
}

export function resolveCircleGlobal(row: CircleRow): Pt | null {
  const [, , , hall, , u, v, , gx, gy] = row;
  if (typeof gx === "number" && Number.isFinite(gx) && typeof gy === "number" && Number.isFinite(gy)) {
    return { x: gx, y: gy };
  }
  if (hall === "TBD") return null;
  return hallToGlobal(hall, u, v);
}

export function resolveEnterpriseGlobal(b: EnterpriseBooth): Pt | null {
  if (typeof b.gx === "number" && Number.isFinite(b.gx) && typeof b.gy === "number" && Number.isFinite(b.gy)) {
    return { x: b.gx, y: b.gy };
  }
  if (b.hall === "TBD") return null;
  return hallToGlobal(b.hall, b.u, b.v);
}

function hashZoneName(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % ZONE_TONE_COUNT;
}

function cross2d(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function convexHull(pts: Pt[]): Pt[] {
  const sorted = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const uniq: Pt[] = [];
  for (const p of sorted) {
    const prev = uniq[uniq.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.05) uniq.push(p);
  }
  if (uniq.length <= 2) return uniq;
  const lo: Pt[] = [];
  for (const p of uniq) {
    while (lo.length >= 2 && cross2d(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  const up: Pt[] = [];
  for (let i = uniq.length - 1; i >= 0; i--) {
    const p = uniq[i];
    while (up.length >= 2 && cross2d(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  lo.pop();
  up.pop();
  return lo.concat(up);
}

function buildPaddedHull(pts: Pt[], pad = ZONE_HULL_PAD): Pt[] {
  if (pts.length < 2) return [];
  const hull = convexHull(pts);
  if (hull.length < 2) return [];
  if (hull.length === 2) {
    const [a, b] = hull;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy * pad;
    const ny = ux * pad;
    return [
      { x: +(a.x - ux * pad + nx).toFixed(1), y: +(a.y - uy * pad + ny).toFixed(1) },
      { x: +(b.x + ux * pad + nx).toFixed(1), y: +(b.y + uy * pad + ny).toFixed(1) },
      { x: +(b.x + ux * pad - nx).toFixed(1), y: +(b.y + uy * pad - ny).toFixed(1) },
      { x: +(a.x - ux * pad - nx).toFixed(1), y: +(a.y - uy * pad - ny).toFixed(1) }
    ];
  }
  // Ensure positive signed area (clockwise in screen Y-down coordinates)
  let signedArea = 0;
  for (let i = 0; i < hull.length; i++) {
    const p0 = hull[i];
    const p1 = hull[(i + 1) % hull.length];
    signedArea += p0.x * p1.y - p1.x * p0.y;
  }
  const poly = signedArea >= 0 ? hull : hull.slice().reverse();
  const n = poly.length;
  // Outward unit normals for clockwise screen-space polygon
  const normals: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % n];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ x: dy / len, y: -dx / len });
  }
  const out: Pt[] = [];
  const miterMax = pad * 1.95;
  for (let i = 0; i < n; i++) {
    const nPrev = normals[(i - 1 + n) % n];
    const nCurr = normals[i];
    let bx = nPrev.x + nCurr.x;
    let by = nPrev.y + nCurr.y;
    const bLen = Math.hypot(bx, by);
    if (bLen < 1e-4) {
      out.push({ x: +(poly[i].x + nCurr.x * pad).toFixed(1), y: +(poly[i].y + nCurr.y * pad).toFixed(1) });
      continue;
    }
    bx /= bLen;
    by /= bLen;
    const dot = Math.max(0.35, bx * nCurr.x + by * nCurr.y);
    const dist = Math.min(miterMax, pad / dot);
    out.push({ x: +(poly[i].x + bx * dist).toFixed(1), y: +(poly[i].y + by * dist).toFixed(1) });
  }
  return out;
}

function clusterPoints(pts: Pt[], dist: number): Pt[][] {
  const n = pts.length;
  const seen = new Uint8Array(n);
  const clusters: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    const comp: Pt[] = [pts[i]];
    seen[i] = 1;
    for (let q = 0; q < comp.length; q++) {
      const a = comp[q];
      for (let j = 0; j < n; j++) {
        if (seen[j]) continue;
        const b = pts[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= dist) {
          seen[j] = 1;
          comp.push(b);
        }
      }
    }
    clusters.push(comp);
  }
  clusters.sort((a, b) => b.length - a.length);
  return clusters;
}

function computeBounds(pts: Pt[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

/** Aggregate primary doujin zones (via normalizePrimaryZone) per hall with spatial-clustered convex hulls */
export function buildPrimaryZones(items: CircleRow[]): PrimaryZone[] {
  const buckets = new Map<
    string,
    {
      name: string;
      hall: KnownHall;
      pts: Pt[];
      uSum: number;
      vSum: number;
      posList: string[];
      stampCount: number;
      alipayCount: number;
    }
  >();
  for (const row of items) {
    const [pos, , zone, hall, flags, u, v] = row;
    if (hall === "TBD") continue;
    const primary = normalizePrimaryZone(zone);
    if (!primary) continue;
    const pt = resolveCircleGlobal(row);
    if (!pt) continue;
    const id = `${hall}::${primary}`;
    let b = buckets.get(id);
    if (!b) {
      b = { name: primary, hall, pts: [], uSum: 0, vSum: 0, posList: [], stampCount: 0, alipayCount: 0 };
      buckets.set(id, b);
    }
    b.pts.push(pt);
    b.uSum += u;
    b.vSum += v;
    b.posList.push(pos);
    if ((flags & FLAG_STAMP) !== 0) b.stampCount++;
    if ((flags & FLAG_ALIPAY) !== 0) b.alipayCount++;
  }

  const zones: PrimaryZone[] = [];
  for (const [id, b] of buckets) {
    const clusters = clusterPoints(b.pts, ZONE_CLUSTER_DIST);
    const main = clusters[0];
    const hulls = clusters.filter((c) => c.length >= 2).map((c) => buildPaddedHull(c));
    const cx = +(main.reduce((s, p) => s + p.x, 0) / main.length).toFixed(1);
    const cy = +(main.reduce((s, p) => s + p.y, 0) / main.length).toFixed(1);
    const sortedPos = b.posList.sort((a, c) => a.localeCompare(c, "zh-CN"));
    const span = sortedPos.length > 1 ? `${sortedPos[0]}–${sortedPos[sortedPos.length - 1]}` : sortedPos[0] ?? "";
    const count = b.pts.length;
    zones.push({
      id,
      name: b.name,
      hall: b.hall,
      boothCount: count,
      stampCount: b.stampCount,
      alipayCount: b.alipayCount,
      cx,
      cy,
      u: +(b.uSum / count).toFixed(3),
      v: +(b.vSum / count).toFixed(3),
      span,
      suggestedDwellMin: suggestedTourDwell(count),
      bounds: computeBounds(main),
      fullBounds: computeBounds(b.pts),
      hull: hulls[0] ?? [],
      hulls,
      toneIndex: hashZoneName(b.name)
    });
  }

  zones.sort((a, b) => b.boothCount - a.boothCount || a.name.localeCompare(b.name, "zh-CN"));

  // Deterministic greedy coloring per hall so adjacent primary zones rarely share a hue
  const placedByHall = new Map<KnownHall, PrimaryZone[]>();
  for (const z of zones) {
    const placed = placedByHall.get(z.hall) ?? [];
    const used = new Set<number>();
    for (const other of placed) {
      const gapX = Math.max(0, Math.max(z.bounds.minX - other.bounds.maxX, other.bounds.minX - z.bounds.maxX));
      const gapY = Math.max(0, Math.max(z.bounds.minY - other.bounds.maxY, other.bounds.minY - z.bounds.maxY));
      if (Math.hypot(gapX, gapY) < 16) used.add(other.toneIndex);
    }
    if (used.has(z.toneIndex)) {
      for (let off = 1; off < ZONE_TONE_COUNT; off++) {
        const cand = (z.toneIndex + off) % ZONE_TONE_COUNT;
        if (!used.has(cand)) {
          z.toneIndex = cand;
          break;
        }
      }
    }
    placed.push(z);
    placedByHall.set(z.hall, placed);
  }
  return zones;
}

interface RawPrimaryZoneEntry {
  id: string;
  name: string;
  hall: KnownHall;
  boothCount: number;
  stampCount: number;
  alipayCount: number;
  cx: number;
  cy: number;
  u: number;
  v: number;
  span: string;
  toneIndex: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  fullBounds: { minX: number; minY: number; maxX: number; maxY: number };
  polygons: Array<Array<[number, number]>>;
}

interface RawPrimaryZonesPack {
  v: number;
  zones: RawPrimaryZoneEntry[];
}

let primaryZonesPromise: Promise<PrimaryZone[]> | null = null;

/** Load precomputed non-overlapping, booth-block-clipped primary zone polygons */
export function loadPrimaryZones(): Promise<PrimaryZone[]> {
  if (!primaryZonesPromise) {
    primaryZonesPromise = fetch(assetUrl("data/primary_zones.json"))
      .then((r) => {
        if (!r.ok) throw new Error("一级分区多边形加载失败");
        return r.json() as Promise<RawPrimaryZonesPack>;
      })
      .then((pack) => {
        if (!pack || !Array.isArray(pack.zones)) throw new Error("一级分区多边形格式异常");
        return pack.zones.map((z) => {
          const hulls = z.polygons.map((ring) => ring.map(([x, y]) => ({ x, y })));
          return {
            id: z.id,
            name: z.name,
            hall: z.hall,
            boothCount: z.boothCount,
            stampCount: z.stampCount,
            alipayCount: z.alipayCount,
            cx: z.cx,
            cy: z.cy,
            u: z.u,
            v: z.v,
            span: z.span,
            suggestedDwellMin: suggestedTourDwell(z.boothCount),
            bounds: z.bounds,
            fullBounds: z.fullBounds,
            hull: hulls[0] ?? [],
            hulls,
            toneIndex: z.toneIndex
          };
        });
      });
    primaryZonesPromise.catch(() => {
      primaryZonesPromise = null;
    });
  }
  return primaryZonesPromise;
}

export interface BoothBlock {
  hall: KnownHall;
  kind: "doujin" | "creator" | "indie" | "corp" | "special";
  polygon: Pt[];
}

interface RawBoothBlocksPack {
  v: number;
  blocks: Array<{ hall: KnownHall; kind: BoothBlock["kind"]; polygon: Array<[number, number]> }>;
}

let boothBlocksPromise: Promise<BoothBlock[]> | null = null;

/** 直接加载经 GPT-6.3-Astra 从 7 张官方单馆图（原生 4776px 宽；CPP 官网 7728px 版为放大图）提取并清洗的物理摊位占位多边形 */
export function loadBoothBlocks(): Promise<BoothBlock[]> {
  if (!boothBlocksPromise) {
    boothBlocksPromise = fetch(assetUrl("data/booth_blocks.json"))
      .then((r) => {
        if (!r.ok) throw new Error("摊位占位图加载失败");
        return r.json() as Promise<RawBoothBlocksPack>;
      })
      .then((pack) => {
        if (!pack || !Array.isArray(pack.blocks)) throw new Error("摊位占位图格式异常");
        return pack.blocks.map((b) => ({
          hall: b.hall,
          kind: b.kind,
          polygon: b.polygon.map(([x, y]) => ({ x, y }))
        }));
      });
    boothBlocksPromise.catch(() => {
      boothBlocksPromise = null;
    });
  }
  return boothBlocksPromise;
}

/** Map official single-hall id to reference jpg path under /reference/halls/ */
export const OFFICIAL_HALL_IMAGES: Record<string, { label: string; src: string; note: string }> = {
  all: { label: "全馆总览", src: assetUrl("reference/halls/all-venue.webp"), note: "终宣全馆总览（含付费区示意与 4↔5 绕行线）" },
  "1.1H": { label: "1.1H 壹", src: assetUrl("reference/halls/1_1H.webp"), note: "同人 A–S · 创摊 218 · 独游 57 · 咨询台（法务）" },
  "2.1H": { label: "2.1H 贰", src: assetUrl("reference/halls/2_1H.webp"), note: "同人 A–Z/甲–己 · 咨询台（30 章抽奖）· 回收兑徽章" },
  "3H": { label: "3H 叁", src: assetUrl("reference/halls/3_1H.webp"), note: "同人 A–Z/甲–己（叁L 含 00 号）· 咨询台" },
  "4.1H": { label: "4.1H 肆", src: assetUrl("reference/halls/4_1H.webp"), note: "同人 A–Z/甲–己 + 小高 · CPC01–09 · 集邮兑换点" },
  "5.1H": { label: "5.1H 伍", src: assetUrl("reference/halls/5_1H.webp"), note: "企业 CPS/CPB · 票根 CPB87 · 碰一下 CPB73 · 更衣室" },
  "6.1H": { label: "6.1H 陆", src: assetUrl("reference/halls/6_1H.webp"), note: "企业 CPS/CPA · 舞台 CPS31 · 寄包处 · 非遗 CPS33" },
  "8.1H": { label: "8.1H 捌", src: assetUrl("reference/halls/8_1H.webp"), note: "同人 A–Z/甲–壬 · 动画放映室 CPG01" }
};
