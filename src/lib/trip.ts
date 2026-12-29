import { createEmptyTrip, createSampleTrip, makeUid, POI_BY_ID, SAMPLE_ORDER } from "../data/pois";
import { ENTRY_CHECKPOINTS, EXIT_PORTALS, ORIGINS } from "../data/map";
import {
  formatDistance,
  formatDuration,
  formatHHMM,
  gateDirection,
  MAX_DWELL_MIN,
  EARLIEST_DROP_OFF_MIN,
  LATEST_ARRIVAL_MIN,
  MAX_QUEUE_MIN,
  optimizeStopOrder,
  PRIORITY_META,
  type RoutePlan
} from "./planner";
import type { AttendMode, DayId, Stop, TripState } from "../types";

export const TRIP_STORAGE_KEY = "cp33-trip-v2";
export const TRIPS_BY_DAY_STORAGE_KEY = "cp33-trips-by-day-v1";
export const CHECKLIST_STORAGE_KEY = "cp33-checklist-v2";
export const THEME_STORAGE_KEY = "cp33-theme";

export interface StoredTripsByDay {
  activeDay: DayId;
  attendMode: AttendMode;
  days: Record<DayId, TripState>;
  migratedFromV2?: boolean;
}

const VALID_HALLS = new Set(["1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "7.1H", "8.1H", "NH", "TBD"]);
const VALID_CATEGORIES = new Set(["enterprise", "zone", "stage", "special", "service", "custom"]);
const VALID_PRIORITIES = new Set(["must", "high", "normal", "low"]);
const VALID_VERIFIED = new Set(["official", "official-zone", "official-corp", "user"]);
const VALID_BUDGET = new Set(["book", "goods", "food", "transport", "other"]);

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function clampNumber(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeWindow(w: unknown): Stop["window"] {
  if (!w || typeof w !== "object") return null;
  const obj = w as Record<string, unknown>;
  const start = typeof obj.start === "string" && /^\d{1,2}:\d{2}$/.test(obj.start) ? obj.start : undefined;
  const end = typeof obj.end === "string" && /^\d{1,2}:\d{2}$/.test(obj.end) ? obj.end : undefined;
  const label = typeof obj.label === "string" ? obj.label.slice(0, 60) : undefined;
  if (!start && !end && !label) return null;
  return { start, end, label };
}

function sanitizeBudget(b: unknown): Stop["budget"] {
  if (!b || typeof b !== "object") return null;
  const obj = b as Record<string, unknown>;
  const category = VALID_BUDGET.has(String(obj.category)) ? (obj.category as NonNullable<Stop["budget"]>["category"]) : "other";
  const amount = Math.round(clampNumber(obj.amount, 0, 99999, 0));
  if (amount <= 0) return null;
  return { category, amount, bought: obj.bought === true };
}

function sanitizeSourceUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().slice(0, 500);
  if (!s) return undefined;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/?reference\//i.test(s)) return s;
  return undefined;
}

export function sanitizeStop(raw: unknown): Stop | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const poiId = typeof r.poiId === "string" && POI_BY_ID[r.poiId] ? r.poiId : undefined;
  const poi = poiId ? POI_BY_ID[poiId] : undefined;
  const name = asString(r.name, poi?.name ?? "").trim().slice(0, 80);
  if (!name) return null;
  const hallRaw = r.hall ?? poi?.hall ?? "TBD";
  const hall = VALID_HALLS.has(String(hallRaw)) ? (hallRaw as Stop["hall"]) : "TBD";
  const categoryRaw = r.category ?? poi?.category ?? "custom";
  const category = VALID_CATEGORIES.has(String(categoryRaw)) ? (categoryRaw as Stop["category"]) : "custom";
  const priorityRaw = r.priority ?? poi?.defaultPriority ?? "normal";
  const priority = VALID_PRIORITIES.has(String(priorityRaw)) ? (priorityRaw as Stop["priority"]) : "normal";
  const verifiedRaw = r.verified ?? poi?.verified ?? "user";
  const verified = VALID_VERIFIED.has(String(verifiedRaw)) ? (verifiedRaw as Stop["verified"]) : "user";
  const uid = asString(r.uid, makeUid(poiId ?? "stop")).slice(0, 100);
  let u = typeof r.u === "number" && Number.isFinite(r.u) ? clampNumber(r.u, -1, 1, 0) : undefined;
  let v = typeof r.v === "number" && Number.isFinite(r.v) ? clampNumber(r.v, -1, 1, 0) : undefined;
  let gx = typeof r.gx === "number" && Number.isFinite(r.gx) ? r.gx : undefined;
  let gy = typeof r.gy === "number" && Number.isFinite(r.gy) ? r.gy : undefined;
  if (hall === "TBD") {
    u = undefined;
    v = undefined;
    gx = undefined;
    gy = undefined;
  } else if (poi && typeof poi.gx === "number" && typeof poi.gy === "number") {
    if (gx === undefined || gy === undefined) {
      gx = poi.gx;
      gy = poi.gy;
    }
    if (typeof poi.u === "number" && typeof poi.v === "number") {
      u = poi.u;
      v = poi.v;
    }
  }
  return {
    uid,
    poiId,
    name,
    category,
    hall,
    block: typeof r.block === "string" && r.block ? r.block.slice(0, 24) : poi?.block,
    boothCode: typeof r.boothCode === "string" && r.boothCode ? r.boothCode.slice(0, 40) : poi?.boothCode,
    u,
    v,
    gx,
    gy,
    desc: typeof r.desc === "string" ? r.desc.slice(0, 1200) : poi?.desc,
    sourceUrl: sanitizeSourceUrl(r.sourceUrl) ?? poi?.sourceUrl,
    sourceLabel: typeof r.sourceLabel === "string" ? r.sourceLabel.slice(0, 120) : poi?.sourceLabel,
    verified,
    priority,
    dwellMin: Math.round(clampNumber(r.dwellMin ?? poi?.defaultDwell ?? 15, 0, MAX_DWELL_MIN, 15)),
    window: sanitizeWindow(r.window),
    note: typeof r.note === "string" ? r.note.slice(0, 500) : "",
    budget: sanitizeBudget(r.budget),
    custom: r.custom === true || !poiId,
    hot: r.hot === true ? true : undefined,
    visited: r.visited === true ? true : undefined,
    isTour: r.isTour === true ? true : undefined,
    tourBoothCount:
      typeof r.tourBoothCount === "number" && Number.isFinite(r.tourBoothCount) && r.tourBoothCount > 0
        ? Math.min(2000, Math.round(r.tourBoothCount))
        : undefined,
    tourSpan: typeof r.tourSpan === "string" && r.tourSpan.trim() ? r.tourSpan.trim().slice(0, 40) : undefined
  };
}

export function sanitizeTrip(raw: unknown): TripState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.stops)) return null;
  const stops: Stop[] = [];
  const seenUids = new Set<string>();
  for (const item of r.stops.slice(0, 200)) {
    const s = sanitizeStop(item);
    if (!s) continue;
    let uid = s.uid;
    while (seenUids.has(uid)) uid = makeUid("stop");
    seenUids.add(uid);
    stops.push({ ...s, uid });
  }
  const orderMode = ["distance", "priority", "custom"].includes(String(r.orderMode)) ? (r.orderMode as TripState["orderMode"]) : "distance";
  const origin = ["west", "north", "east", "south", "central"].includes(String(r.origin)) ? (r.origin as TripState["origin"]) : "west";
  const arrivalMode = ["metro", "bus", "taxi", "parking"].includes(String(r.arrivalMode))
    ? (r.arrivalMode as TripState["arrivalMode"])
    : "metro";
  const departureMode = ["metro", "bus", "taxi", "parking", "wander"].includes(String(r.departureMode))
    ? (r.departureMode as TripState["departureMode"])
    : "metro";
  const exitOrigin = ["west", "north", "east", "south", "central"].includes(String(r.exitOrigin))
    ? (r.exitOrigin as TripState["exitOrigin"])
    : undefined;
  const arrivalMin =
    typeof r.arrivalMin === "number" && Number.isFinite(r.arrivalMin)
      ? Math.round(clampNumber(r.arrivalMin, EARLIEST_DROP_OFF_MIN, LATEST_ARRIVAL_MIN, 600))
      : undefined;
  const trip: TripState = {
    version: 2,
    title: asString(r.title, "我的 CP33 路线").trim().slice(0, 40) || "我的 CP33 路线",
    day: r.day === "day2" ? "day2" : "day1",
    ticket: r.ticket === "vip" ? "vip" : "regular",
    ticketStatus: "have",
    queueMin: Math.round(clampNumber(r.queueMin, 0, MAX_QUEUE_MIN, 20)),
    crowd: r.crowd === "calm" || r.crowd === "busy" ? r.crowd : "normal",
    origin,
    avoidCrowd: r.avoidCrowd !== false,
    coser: r.coser === true,
    exitMode: r.exitMode === "portal" ? "portal" : "reference",
    arrivalMode,
    arrivalMin,
    departureMode,
    exitOrigin,
    orderMode,
    stops,
    isSample: r.isSample === true
  };
  if (trip.orderMode !== "custom") {
    trip.stops = optimizeStopOrder(trip.stops, trip.orderMode, trip.origin, trip);
  }
  return trip;
}

const LEGACY_SAMPLE_IDS = new Set(["mem-admin", "mem-stage", "bundle-pickup", "startou", "scifi-city", "hello-light"]);

function upgradeLegacySample(trip: TripState, day: DayId): TripState {
  if (trip.isSample && trip.stops.some((s) => s.poiId && LEGACY_SAMPLE_IDS.has(s.poiId))) {
    const upgraded = createSampleTrip(day);
    upgraded.stops = optimizeStopOrder(upgraded.stops, upgraded.orderMode, upgraded.origin, upgraded);
    return upgraded;
  }
  return { ...trip, day };
}

export function loadStoredTrip(): TripState | null {
  try {
    const raw = localStorage.getItem(TRIP_STORAGE_KEY);
    if (!raw) return null;
    const trip = sanitizeTrip(JSON.parse(raw));
    return trip ? upgradeLegacySample(trip, trip.day) : null;
  } catch {
    return null;
  }
}

export function saveStoredTrip(trip: TripState) {
  try {
    localStorage.setItem(TRIP_STORAGE_KEY, JSON.stringify(trip));
  } catch {
    /* 存储不可用时静默降级为内存状态 */
  }
}

export function sanitizeStoredTrips(raw: unknown): StoredTripsByDay | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = raw as Partial<{
    activeDay: unknown;
    attendMode: unknown;
    migratedFromV2: unknown;
    days: Partial<Record<DayId, unknown>>;
  }>;
  if (!parsed.days || typeof parsed.days !== "object") return null;
  const rawD1 = sanitizeTrip(parsed.days.day1);
  const rawD2 = sanitizeTrip(parsed.days.day2);
  const day1 = rawD1 ? upgradeLegacySample(rawD1, "day1") : createEmptyTrip("day1");
  const day2 = rawD2 ? upgradeLegacySample(rawD2, "day2") : createEmptyTrip("day2");
  const rawActive: DayId = parsed.activeDay === "day2" ? "day2" : "day1";
  const attendMode: AttendMode =
    parsed.attendMode === "day1" || parsed.attendMode === "day2" || parsed.attendMode === "both"
      ? parsed.attendMode
      : day1.stops.length > 0 && day2.stops.length > 0
        ? "both"
        : rawActive;
  const activeDay: DayId = attendMode === "both" ? rawActive : attendMode;
  return {
    activeDay,
    attendMode,
    days: { day1, day2 },
    migratedFromV2: parsed.migratedFromV2 === true
  };
}

export function loadStoredTrips(): StoredTripsByDay | null {
  let loaded: StoredTripsByDay | null = null;
  try {
    const raw = localStorage.getItem(TRIPS_BY_DAY_STORAGE_KEY);
    if (raw) {
      loaded = sanitizeStoredTrips(JSON.parse(raw));
    }
  } catch {
    /* fallback to legacy single-trip key */
  }
  const legacy = loadStoredTrip();
  if (loaded) {
    // 兼容旧标签页 / 回滚场景：若新键尚未完成迁移且双日为空，但旧键仍有用户站点，自动回收
    if (
      !loaded.migratedFromV2 &&
      loaded.days.day1.stops.length === 0 &&
      loaded.days.day2.stops.length === 0 &&
      legacy &&
      legacy.stops.length > 0 &&
      !legacy.isSample
    ) {
      const targetDay: DayId = legacy.day === "day2" ? "day2" : "day1";
      return {
        activeDay: targetDay,
        attendMode: targetDay,
        migratedFromV2: true,
        days: {
          day1: targetDay === "day1" ? { ...legacy, day: "day1" } : loaded.days.day1,
          day2: targetDay === "day2" ? { ...legacy, day: "day2" } : loaded.days.day2
        }
      };
    }
    return loaded;
  }
  if (!legacy) return null;
  const activeDay: DayId = legacy.day === "day2" ? "day2" : "day1";
  const otherDay: DayId = activeDay === "day1" ? "day2" : "day1";
  return {
    activeDay,
    attendMode: activeDay,
    migratedFromV2: true,
    days: {
      day1: activeDay === "day1" ? legacy : createEmptyTrip(otherDay),
      day2: activeDay === "day2" ? legacy : createEmptyTrip(otherDay)
    }
  };
}

export function saveStoredTrips(store: StoredTripsByDay) {
  let wroteV1 = false;
  try {
    localStorage.setItem(TRIPS_BY_DAY_STORAGE_KEY, JSON.stringify({ ...store, migratedFromV2: true }));
    wroteV1 = true;
  } catch {
    /* 存储受限 / 配额不足时继续尝试写入旧键兜底 */
  }
  const active = store.days[store.activeDay];
  if (active.stops.length > 0) {
    // 仅当当前日有站点时镜像到旧键，避免切换到空日期覆盖旧版备份
    saveStoredTrip(active);
  } else if (!wroteV1) {
    // 若新键写入失败，至少兜底保留另一天有站点的行程
    const otherDay: DayId = store.activeDay === "day1" ? "day2" : "day1";
    const other = store.days[otherDay];
    if (other.stops.length > 0) {
      saveStoredTrip(other);
    }
  }
}

/* ———————————————————— 分享编码 ———————————————————— */

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToUtf8(b64: string): string {
  const normalized = b64.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 ? "=".repeat(4 - (normalized.length % 4)) : "";
  const bin = atob(normalized + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** 分享时压缩字段：目录内条目省略长描述，导入时按 poiId 重新补全 */
export function compactTripForShare(trip: TripState): unknown {
  return {
    v: 2,
    t: trip.title,
    d: trip.day,
    k: trip.ticket,
    s: trip.ticketStatus,
    q: trip.queueMin,
    c: trip.crowd,
    m: trip.orderMode,
    og: trip.origin,
    ac: trip.avoidCrowd ? 1 : 0,
    cs: trip.coser ? 1 : 0,
    em: trip.exitMode === "portal" ? "p" : "r",
    am: trip.arrivalMode,
    at: trip.arrivalMin,
    dm: trip.departureMode,
    eo: trip.exitOrigin,
    p: trip.stops.map((stop) => {
      const poi = stop.poiId ? POI_BY_ID[stop.poiId] : undefined;
      return {
        u: stop.uid,
        i: stop.poiId,
        n: stop.name,
        c: stop.category,
        h: stop.hall,
        b: stop.block,
        o: stop.boothCode,
        x: stop.u,
        y: stop.v,
        gx: stop.gx,
        gy: stop.gy,
        e: stop.verified,
        r: stop.priority,
        w: stop.dwellMin,
        t: stop.window,
        m: stop.note,
        g: stop.budget,
        z: stop.custom ? stop.desc : poi ? undefined : stop.desc,
        l: stop.custom ? stop.sourceLabel : undefined,
        q: stop.custom ? stop.sourceUrl : undefined,
        ht: stop.hot ? 1 : undefined,
        vs: stop.visited ? 1 : undefined,
        tr: stop.isTour ? 1 : undefined,
        tb: stop.tourBoothCount,
        ts: stop.tourSpan
      };
    })
  };
}

export function uncompactTrip(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.p)) return null;
  const stops = r.p.map((item) => {
    if (!item || typeof item !== "object") return null;
    const s = item as Record<string, unknown>;
    return {
      uid: s.u,
      poiId: s.i,
      name: s.n,
      category: s.c,
      hall: s.h,
      block: s.b,
      boothCode: s.o,
      u: s.x,
      v: s.y,
      gx: s.gx,
      gy: s.gy,
      verified: s.e,
      priority: s.r,
      dwellMin: s.w,
      window: s.t,
      note: s.m,
      budget: s.g,
      desc: s.z,
      sourceLabel: s.l,
      sourceUrl: s.q,
      custom: !s.i,
      hot: s.ht === 1 || s.ht === true ? true : undefined,
      visited: s.vs === 1 || s.vs === true ? true : undefined,
      isTour: s.tr === 1 || s.tr === true ? true : undefined,
      tourBoothCount: s.tb,
      tourSpan: s.ts
    };
  });
  return {
    version: 2,
    title: r.t,
    day: r.d,
    ticket: r.k,
    ticketStatus: r.s,
    queueMin: r.q,
    crowd: r.c,
    origin: r.og,
    avoidCrowd: r.ac !== 0,
    coser: r.cs === 1,
    exitMode: r.em === "p" ? "portal" : "reference",
    arrivalMode: r.am,
    arrivalMin: r.at,
    departureMode: r.dm,
    exitOrigin: r.eo,
    orderMode: r.m,
    stops: stops.filter(Boolean),
    isSample: false
  };
}

export function encodeSharePayload(trip: TripState): string {
  return utf8ToBase64Url(JSON.stringify(compactTripForShare(trip)));
}

export function decodeSharePayload(payload: string): TripState | null {
  try {
    const json = JSON.parse(base64UrlToUtf8(payload));
    const raw = json && typeof json === "object" && "v" in json ? uncompactTrip(json) : json;
    return sanitizeTrip(raw);
  } catch {
    return null;
  }
}

export function buildShareUrl(trip: TripState): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#trip=${encodeSharePayload(trip)}`;
}

export function extractShareFromHash(hash: string): TripState | null {
  if (!hash || !hash.startsWith("#trip=")) return null;
  return decodeSharePayload(hash.slice("#trip=".length));
}

/* ———————————————————— 文本摘要 ———————————————————— */

export function tripSummaryText(trip: TripState, plan: RoutePlan): string {
  const lines: string[] = [];
  lines.push(`🔥 ${trip.title}｜CP33 参展路线`);
  lines.push(`📅 2026.12.26–27 · 国家会展中心（上海）`);
  lines.push(
    `🎫 ${trip.ticket === "vip" ? "单日 VIP 票（入场 9:40）" : "单日普通票（入场 10:00）"} · ${trip.day === "day1" ? "Day 1（12.26）" : "Day 2（12.27）"}`
  );
  lines.push("");
  if (plan.scheduled.length === 0) {
    lines.push("（还没有可定位的停靠点）");
  } else {
    const entryCp = ENTRY_CHECKPOINTS[plan.entryChannel];
    const channelText =
      trip.ticket === "vip"
        ? "VIP 通道（1/2 馆间）"
        : trip.coser
          ? "特殊着装 / COSER 普票通道（东登录厅）"
          : "普通票通道（7.1H 安检检票）";
    const preGateText =
      plan.preGateWaitMin > 0
        ? `到场 ${formatHHMM(plan.arrivalMin)}（开馆前候场 ${formatDuration(plan.preGateWaitMin)}）· `
        : "";
    lines.push(
      `⏱ ${preGateText}入场 ${formatHHMM(plan.departHubMin - plan.entryBufferMin)} 起 · 含 ${plan.entryBufferMin} 分钟入场缓冲 · 参考起点：${ORIGINS[plan.origin].label} · 入场通道：${channelText}（${entryCp.portal}）`
    );
    plan.scheduled.forEach((s, i) => {
      const w = s.stop.window ? `（时间窗 ${s.stop.window.start ?? ""}${s.stop.window.end ? `–${s.stop.window.end}` : ""}）` : "";
      const leg = plan.legs[i];
      let via = "";
      if (leg && leg.via !== "same-hall") {
        const cp = leg.entryChannel ? ENTRY_CHECKPOINTS[leg.entryChannel] : null;
        const outTxt = leg.gateOut
          ? `${gateDirection(leg.gateOut)} 出`
          : `从${cp ? cp.short : ORIGINS[plan.origin].short}出发`;
        const inTxt = leg.gateIn ? `${gateDirection(leg.gateIn)} 入` : "";
        via = `（${outTxt}${inTxt ? ` → ${inTxt}` : ""}）`;
      }
      const visitedTag = s.stop.visited ? " [✓已逛]" : "";
      lines.push(
        `${String(s.order).padStart(2, "0")}. ${formatHHMM(s.startMin)}–${formatHHMM(s.endMin)}｜${s.stop.name}${s.stop.boothCode ? `｜${s.stop.boothCode}` : ""}${w} · ${PRIORITY_META[s.stop.priority].label}${via}${visitedTag}`
      );
    });
    const visitedCount = trip.stops.filter((s) => s.visited).length;
    if (visitedCount > 0) {
      lines.push(`✅ 已打卡 ${visitedCount} / ${trip.stops.length} 站`);
    }
    lines.push("");
    if (plan.returnLeg) {
      const gate = plan.returnLeg.gateOut;
      const cp = plan.returnLeg.entryChannel ? ENTRY_CHECKPOINTS[plan.returnLeg.entryChannel] : null;
      const exit = plan.returnLeg.exitPortal ? EXIT_PORTALS[plan.returnLeg.exitPortal] : null;
      const outTxt = gate ? `${gateDirection(gate)} 出` : `从${ORIGINS[plan.origin].short}出发`;
      const exitTxt = exit ? ` → 从${exit.short}离场（${exit.transit}）` : cp ? ` → 从${cp.short}原路离场` : "";
      lines.push(`返程：${outTxt}${exitTxt} → ${ORIGINS[plan.origin].short}`);
    }
    lines.push(
      `🚶 预估步行 ${formatDistance(plan.totalDistanceM)} / ${formatDuration(plan.totalWalkMin)} · 停留 ${formatDuration(plan.totalDwellMin)}${plan.returnMin !== null ? ` · 预计 ${formatHHMM(plan.returnMin)} 回到 ${ORIGINS[plan.origin].short}` : ""}`
    );
  }
  if (plan.unplaced.length) {
    lines.push(`📍 待定位：${plan.unplaced.map((s) => s.name).join("、")}`);
  }
  lines.push("");
  lines.push("非官方工具 · 循火 CP33 v0.2.33-final（闭幕归档终版 · 基于 2026-12-24 终宣与官方单馆图，展期核验截至 2026-12-26）。");
  return lines.join("\n");
}

export function ensureSampleOrder(stops: Stop[]): Stop[] {
  const unplaced = stops.filter((s) => s.hall === "TBD");
  const placed = stops.filter((s) => s.hall !== "TBD");
  const orderIndex = new Map(SAMPLE_ORDER.map((id, i) => [id, i]));
  placed.sort((a, b) => (orderIndex.get(a.poiId ?? "") ?? 99) - (orderIndex.get(b.poiId ?? "") ?? 99));
  return [...placed, ...unplaced];
}

export function getEmptyTrip(): TripState {
  return createEmptyTrip();
}
