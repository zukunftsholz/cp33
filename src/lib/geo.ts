import { HALL_ORDER, HALLS, WALK_AREA, pointInPolygon, type Pt } from "../data/map";
import type { KnownHall } from "../types";

/**
 * NECC Shanghai (国家会展中心（上海）) WGS84 → 示意地图坐标拟合参数。
 * 来源：OpenStreetMap way/1437146321（严格 WGS-84）45 顶点轮廓旋转对齐（rot = 31.2°）。
 * 仅用于合围区内参考位置提示，不作为精准室内导航定位。
 */
const REF_LAT = 31.1917646;
const REF_LON = 121.2974017;
const ROT_RAD = (31.2 * Math.PI) / 180;
const COS_ROT = Math.cos(ROT_RAD);
const SIN_ROT = Math.sin(ROT_RAD);
const M_PER_LAT = 110874;
const M_PER_LON = 111320 * Math.cos((REF_LAT * Math.PI) / 180);
const SX_M_PER_U = 0.9459;
const SY_M_PER_U = 1.1382;
const MAP_REF_X = 567.75;
const MAP_REF_Y = 649.75;

/** 坐标系标准：部分国内内置浏览器（微信/QQ/支付宝/夸克等）返回 GCJ-02 火星坐标，国展处相对 WGS-84 偏移约 480 m */
export type GeoDatum = "wgs84" | "gcj02";
const GEO_DATUM_KEY = "cp33_geo_datum_v1";

const GCJ_A = 6378245.0;
const GCJ_EE = 0.006693421622965943;

function outOfChina(lat: number, lon: number): boolean {
  return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLon(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
  return ret;
}

export function wgs84ToGcj02(lat: number, lon: number): { lat: number; lon: number } {
  if (outOfChina(lat, lon)) return { lat, lon };
  const dLatRaw = transformLat(lon - 105.0, lat - 35.0);
  const dLonRaw = transformLon(lon - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - GCJ_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  const dLat = (dLatRaw * 180.0) / (((GCJ_A * (1 - GCJ_EE)) / (magic * sqrtMagic)) * Math.PI);
  const dLon = (dLonRaw * 180.0) / ((GCJ_A / sqrtMagic) * Math.cos(radLat) * Math.PI);
  return { lat: lat + dLat, lon: lon + dLon };
}

/** 迭代反解 GCJ-02 → WGS-84（5 次迭代在国展处往返误差 < 0.001 m） */
export function gcj02ToWgs84(lat: number, lon: number): { lat: number; lon: number } {
  if (outOfChina(lat, lon)) return { lat, lon };
  let wLat = lat;
  let wLon = lon;
  for (let i = 0; i < 5; i++) {
    const g = wgs84ToGcj02(wLat, wLon);
    wLat += lat - g.lat;
    wLon += lon - g.lon;
  }
  return { lat: wLat, lon: wLon };
}

export function detectDefaultDatum(): GeoDatum {
  if (typeof navigator !== "undefined") {
    const ua = navigator.userAgent || "";
    if (/MicroMessenger|QQ\/|AlipayClient|Quark|UCBrowser|baiduboxapp|DingTalk|Lark/i.test(ua)) {
      return "gcj02";
    }
  }
  return "wgs84";
}

export function readGeoDatum(): GeoDatum {
  try {
    const saved = localStorage.getItem(GEO_DATUM_KEY);
    if (saved === "wgs84" || saved === "gcj02") return saved;
  } catch {
    /* ignore */
  }
  return detectDefaultDatum();
}

export function writeGeoDatum(datum: GeoDatum) {
  try {
    localStorage.setItem(GEO_DATUM_KEY, datum);
  } catch {
    /* ignore */
  }
}

export interface UserGeoState {
  enabled: boolean;
  status: "idle" | "locating" | "inside" | "outside" | "denied" | "error";
  datum: GeoDatum;
  point: Pt | null;
  hall: KnownHall | null;
  accuracyM: number;
  accuracyU: number;
  distanceToVenueM: number;
  lat: number;
  lon: number;
  wgsLat: number;
  wgsLon: number;
  errorMsg?: string;
}

export const INITIAL_USER_GEO: UserGeoState = {
  enabled: false,
  status: "idle",
  datum: "wgs84",
  point: null,
  hall: null,
  accuracyM: 0,
  accuracyU: 0,
  distanceToVenueM: 0,
  lat: 0,
  lon: 0,
  wgsLat: 0,
  wgsLon: 0
};

export function coordsToMap(
  lat: number,
  lon: number,
  datum: GeoDatum
): { point: Pt; distanceM: number; inPerimeter: boolean; hall: KnownHall | null; wgsLat: number; wgsLon: number } {
  const wgs = datum === "gcj02" ? gcj02ToWgs84(lat, lon) : { lat, lon };
  const mapped = wgs84ToMap(wgs.lat, wgs.lon);
  return { ...mapped, wgsLat: wgs.lat, wgsLon: wgs.lon };
}

export function wgs84ToMap(lat: number, lon: number): { point: Pt; distanceM: number; inPerimeter: boolean; hall: KnownHall | null } {
  const eastM = (lon - REF_LON) * M_PER_LON;
  const southM = -(lat - REF_LAT) * M_PER_LAT;
  const distanceM = Math.hypot(eastM, southM);
  const u = eastM * COS_ROT - southM * SIN_ROT;
  const v = eastM * SIN_ROT + southM * COS_ROT;
  const point: Pt = { x: MAP_REF_X + u / SX_M_PER_U, y: MAP_REF_Y + v / SY_M_PER_U };
  const inPerimeter = pointInPolygon(point, WALK_AREA);
  const hall = inPerimeter ? HALL_ORDER.find((h) => pointInPolygon(point, HALLS[h].polygon)) ?? null : null;
  return { point, distanceM, inPerimeter, hall };
}

export function formatVenueDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function accuracyToMapUnits(accuracyM: number): number {
  if (!Number.isFinite(accuracyM) || accuracyM <= 0) return 6;
  return Math.min(80, Math.max(4, accuracyM / SX_M_PER_U));
}
