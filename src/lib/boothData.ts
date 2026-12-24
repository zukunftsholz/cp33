import { HALLS, hallToGlobal, pointInPolygon, type Pt } from "../data/map";
import type { KnownHall } from "../types";
import { assetUrl } from "./assetUrl";

/** Compact tuple in public/data/circles.json: [pos, name, zone, hall, flags(1=alipay,2=stamp,4=fig10_only), u, v, optional_stamp_cond] */
export type CircleRow = [string, string, string, KnownHall | "TBD", number, number, number, string?];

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
    circlesPromise = fetch(assetUrl("data/circles.json")).then((r) => {
      if (!r.ok) throw new Error("社团数据加载失败");
      return r.json() as Promise<CirclePack>;
    });
    circlesPromise.catch(() => {
      circlesPromise = null;
    });
  }
  return circlesPromise;
}

export function loadEnterprise(): Promise<EnterprisePack> {
  if (!enterprisePromise) {
    enterprisePromise = fetch(assetUrl("data/enterprise.json")).then((r) => {
      if (!r.ok) throw new Error("企业展位数据加载失败");
      return r.json() as Promise<EnterprisePack>;
    });
    enterprisePromise.catch(() => {
      enterprisePromise = null;
    });
  }
  return enterprisePromise;
}

export function loadFinalExtras(): Promise<FinalExtrasPack> {
  if (!extrasPromise) {
    extrasPromise = fetch(assetUrl("data/final_extras.json")).then((r) => {
      if (!r.ok) throw new Error("终宣扩展情报加载失败");
      return r.json() as Promise<FinalExtrasPack>;
    });
    extrasPromise.catch(() => {
      extrasPromise = null;
    });
  }
  return extrasPromise;
}

export interface ZoneTour {
  name: string;
  hall: KnownHall | "TBD";
  boothCount: number;
  span: string;
  u: number;
  v: number;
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

/** Dynamically aggregate all ~600 real zones & streets from circles.json for 巡礼计划 */
export function buildZoneTours(items: CircleRow[]): ZoneTour[] {
  const buckets = new Map<
    string,
    {
      halls: Map<string, number>;
      rows: Array<{ p: string; h: KnownHall | "TBD"; u: number; v: number; f: number }>;
    }
  >();
  for (const [pos, , zone, hall, flags, u, v] of items) {
    const z = zone?.trim();
    if (!z) continue;
    let b = buckets.get(z);
    if (!b) {
      b = { halls: new Map(), rows: [] };
      buckets.set(z, b);
    }
    b.halls.set(hall, (b.halls.get(hall) ?? 0) + 1);
    b.rows.push({ p: pos, h: hall, u, v, f: flags });
  }
  const tours: ZoneTour[] = [];
  for (const [name, b] of buckets) {
    let topHall: KnownHall | "TBD" = "TBD";
    let topCnt = -1;
    for (const [h, cnt] of b.halls) {
      if (cnt > topCnt) {
        topCnt = cnt;
        topHall = h as KnownHall | "TBD";
      }
    }
    const hRows = b.rows.filter((r) => r.h === topHall);
    const avgU = +(hRows.reduce((s, r) => s + r.u, 0) / hRows.length).toFixed(3);
    const avgV = +(hRows.reduce((s, r) => s + r.v, 0) / hRows.length).toFixed(3);
    const sortedPos = hRows.map((r) => r.p).sort((a, c) => a.localeCompare(c, "zh-CN"));
    const span = sortedPos.length > 1 ? `${sortedPos[0]}–${sortedPos[sortedPos.length - 1]}` : sortedPos[0] ?? "";
    const stampCount = b.rows.filter((r) => (r.f & FLAG_STAMP) !== 0).length;
    const alipayCount = b.rows.filter((r) => (r.f & FLAG_ALIPAY) !== 0).length;
    tours.push({
      name,
      hall: topHall,
      boothCount: b.rows.length,
      span,
      u: avgU,
      v: avgV,
      suggestedDwellMin: suggestedTourDwell(b.rows.length),
      stampCount,
      alipayCount
    });
  }
  tours.sort((a, b) => b.boothCount - a.boothCount || a.name.localeCompare(b.name, "zh-CN"));
  return tours;
}

export interface BoothBlock {
  hall: KnownHall;
  kind: "doujin" | "corp" | "special";
  polygon: Pt[];
}

let boothBlocksPromise: Promise<BoothBlock[]> | null = null;

function insideHall(hall: KnownHall, pts: Pt[]): boolean {
  const poly = HALLS[hall].polygon;
  return pts.every((p) => pointInPolygon(p, poly));
}

function quadInHall(hall: KnownHall, u0: number, v0: number, u1: number, v1: number): Pt[] | null {
  const pts = [
    hallToGlobal(hall, u0, v0),
    hallToGlobal(hall, u1, v0),
    hallToGlobal(hall, u1, v1),
    hallToGlobal(hall, u0, v1)
  ];
  return insideHall(hall, pts) ? pts : null;
}

/** 根据 10,148 社团 + 225 企业真实坐标生成各馆物理摊位占位块（保留通道间隙，排除 7.1H 排队馆） */
export function loadBoothBlocks(): Promise<BoothBlock[]> {
  if (!boothBlocksPromise) {
    boothBlocksPromise = Promise.all([loadCircles(), loadEnterprise()]).then(([cp, ep]) => {
      const blocks: BoothBlock[] = [];
      const doujinHalls: KnownHall[] = ["1.1H", "2.1H", "3H", "4.1H", "8.1H"];
      const GX = 26;
      const GY = 16;
      const U_MIN = -0.84;
      const U_MAX = 0.84;
      const V_MIN = -0.76;
      const V_MAX = 0.76;
      const du = (U_MAX - U_MIN) / GX;
      const dv = (V_MAX - V_MIN) / GY;
      const padU = du * 0.1;
      const padV = dv * 0.22;

      const grids = new Map<KnownHall, Uint8Array>();
      for (const h of doujinHalls) grids.set(h, new Uint8Array(GX * GY));

      for (const row of cp.items) {
        const h = row[3];
        if (h === "TBD") continue;
        const g = grids.get(h);
        if (!g) continue;
        const ix = Math.max(0, Math.min(GX - 1, Math.floor(((row[5] - U_MIN) / (U_MAX - U_MIN)) * GX)));
        const iy = Math.max(0, Math.min(GY - 1, Math.floor(((row[6] - V_MIN) / (V_MAX - V_MIN)) * GY)));
        g[iy * GX + ix] = 1;
      }

      for (const h of doujinHalls) {
        const g = grids.get(h)!;
        for (let iy = 0; iy < GY; iy++) {
          let runStart = -1;
          for (let ix = 0; ix <= GX; ix++) {
            const occ = ix < GX && g[iy * GX + ix] === 1;
            if (occ && runStart === -1) {
              runStart = ix;
            } else if (!occ && runStart !== -1) {
              const runEnd = ix;
              const u0 = U_MIN + runStart * du + padU;
              const u1 = U_MIN + runEnd * du - padU;
              const v0 = V_MIN + iy * dv + padV;
              const v1 = V_MIN + (iy + 1) * dv - padV;
              const poly = quadInHall(h, u0, v0, u1, v1);
              if (poly) blocks.push({ hall: h, kind: "doujin", polygon: poly });
              runStart = -1;
            }
          }
        }
      }

      for (const b of ep.items) {
        if (b.hall === "TBD" || b.hall === "7.1H" || b.hall === "NH") continue;
        const isSpecial = b.series === "CPS";
        const hu = isSpecial ? 0.048 : 0.032;
        const hv = isSpecial ? 0.044 : 0.028;
        const poly = quadInHall(b.hall, b.u - hu, b.v - hv, b.u + hu, b.v + hv);
        if (poly) {
          blocks.push({ hall: b.hall, kind: isSpecial ? "special" : "corp", polygon: poly });
        }
      }

      return blocks;
    });
    boothBlocksPromise.catch(() => {
      boothBlocksPromise = null;
    });
  }
  return boothBlocksPromise;
}

/** Map official single-hall id to reference jpg path under /reference/halls/ */
export const OFFICIAL_HALL_IMAGES: Record<string, { label: string; src: string; note: string }> = {
  all: { label: "全馆总览", src: assetUrl("reference/halls/all-venue.jpg"), note: "终宣全馆总览（含付费区示意与 4↔5 绕行线）" },
  "1.1H": { label: "1.1H 壹", src: assetUrl("reference/halls/1_1H.jpg"), note: "同人 A–S · 创摊 218 · 独游 57 · 咨询台（法务）" },
  "2.1H": { label: "2.1H 贰", src: assetUrl("reference/halls/2_1H.jpg"), note: "同人 A–Z/甲–己 · 咨询台（30 章抽奖）· 回收兑徽章" },
  "3H": { label: "3H 叁", src: assetUrl("reference/halls/3_1H.jpg"), note: "同人 A–Z/甲–己（叁L 含 00 号）· 咨询台" },
  "4.1H": { label: "4.1H 肆", src: assetUrl("reference/halls/4_1H.jpg"), note: "同人 A–Z/甲–己 + 小高 · CPC01–09 · 集邮兑换点" },
  "5.1H": { label: "5.1H 伍", src: assetUrl("reference/halls/5_1H.jpg"), note: "企业 CPS/CPB · 票根 CPB87 · 碰一下 CPB73 · 更衣室" },
  "6.1H": { label: "6.1H 陆", src: assetUrl("reference/halls/6_1H.jpg"), note: "企业 CPS/CPA · 舞台 CPS31 · 寄包处 · 非遗 CPS33" },
  "8.1H": { label: "8.1H 捌", src: assetUrl("reference/halls/8_1H.jpg"), note: "同人 A–Z/甲–壬 · 动画放映室 CPG01" }
};
