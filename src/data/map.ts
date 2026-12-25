import type { EntryChannel, ExitPortalId, HallId, KnownHall, OriginId } from "../types";

/**
 * NECC guidefloor.jspx / floor00_b.jpg (2242 x 2562), half-pixel frame, north up.
 * Floor outlines are measured independently of CAD symbol positions. See research/tools/necc_measure.py.
 * The guide is a diagram, not a survey. Scale is estimated from 30,000 m² / 35,400 map units².
 */
export const MAP_W = 1121;
export const MAP_H = 1281;
export const MAP_CENTER: Pt = { x: 565.3, y: 634.2 };
export const MAP_METERS_PER_UNIT = 0.92;

export interface Pt { x: number; y: number }
export type HallTone = "amber" | "indigo" | "ember" | "teal" | "gold";
export const HALL_ORDER: KnownHall[] = ["1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "7.1H", "8.1H", "NH"];
export const OFFICIAL_HALLS = HALL_ORDER;
type Leaf = Exclude<KnownHall, "NH">;

function xy(...coords: number[]): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < coords.length; i += 2) pts.push({ x: coords[i], y: coords[i + 1] });
  return pts;
}
export function offset(p: Pt, dir: Pt, d: number): Pt {
  return { x: p.x + dir.x * d, y: p.y + dir.y * d };
}
export function mix(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
export function polar(radius: number, degrees: number): Pt {
  const a = degrees * Math.PI / 180;
  return { x: MAP_CENTER.x + Math.sin(a) * radius, y: MAP_CENTER.y - Math.cos(a) * radius };
}
export function arc(radius: number, start: number, end: number, steps = 24): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i) => polar(radius, start + (end - start) * i / steps));
}

// Upper storey only. Approximate half profiles from NECC's aerial film (12 s / 32 s).
// Rows are [distance along the diagonal, half span]. The end wraps the office/hotel crown.
export const PETAL_SECTION = [[78,18],[90,31],[106,54],[126,80],[150,105],[177,125],[202,137],
  [227,144],[252,149],[277,153],[302,156],[327,158],[352,159],[377,157],[398,151]] as const;
export const PETAL_TIP = [[398,151],[414,143],[428,133],[441,121],[452,106],[460,89],[464,72],
  [464,57],[462,43],[458,27],[455,13],[454,0]] as const;
export const PETALS = [
  {angle:45, left:"2.1H",right:"1.1H"}, {angle:135, left:"8.1H",right:"7.1H"},
  {angle:225, left:"6.1H",right:"5.1H"}, {angle:315,left:"4.1H",right:"3H"}
] as const;

// Control points in CAD traversal order, not compass order. Edge 0 faces the diagonal aisle,
// 2 the outer office, 4 the rear access road, 5 the bevel, 6 the short return, 7 the arcade.
export const FLOOR_OUTLINES: Record<KnownHall, Pt[]> = {
  "1.1H": xy(653.5,560, 846,367.5, 857,367.5, 941,451.5, 941,464.5, 800,605.5, 711.5,605.5, 705,611.8),
  "2.1H": xy(638.8,546, 831.8,353, 831.8,342, 748,258.3, 734.7,258.3, 594,399, 594,488, 587.7,494.3),
  "3H": xy(491.5,546, 298.3,352.8, 298.3,342.7, 382.7,258.3, 395.8,258.3, 536.8,399.3, 536.8,488, 543,494.3),
  "4.1H": xy(477.3,560, 284.5,367.2, 273.5,367.2, 189.5,451.2, 189.5,464.5, 330.5,605.5, 419,605.5, 425.4,611.9),
  "5.1H": xy(477.3,708, 284.5,900.8, 273,900.8, 189.5,817.3, 189.5,803.8, 330.3,663, 419,663, 425.5,656.5),
  "6.1H": xy(491.5,722.5, 298.5,915.5, 298.5,926.8, 382,1010.3, 395.5,1010.3, 536.8,869, 536.8,780, 543,773.8),
  "7.1H": xy(639,722.5, 831.8,915.3, 831.8,926.3, 748,1010, 734.7,1010, 594,869.3, 594,780, 587.7,773.8),
  "8.1H": xy(653.5,708, 846.2,900.7, 857,900.7, 941,816.7, 941,804, 800,663, 711.5,663, 705,656.5),
  NH: xy(493.3,309.5, 502.2,300.6, 522,302.8, 544,304.3, 565.3,305, 586,304.4, 607,303, 628.3,300.6,
    637.2,309.5, 622,326, 608,343, 597,358, 590.5,368.5, 586,378, 583.8,386.5, 583.8,404.5,
    546.8,404.5, 546.8,390, 545.1,381.5, 541.5,372.4, 534,360, 525.5,347.5, 514.5,333.5, 503,320)
};

export function pointInPolygon(pt: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function polygonCentroid(poly: Pt[]): { centroid: Pt; area: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % poly.length];
    const f = p0.x * p1.y - p1.x * p0.y;
    a += f;
    cx += (p0.x + p1.x) * f;
    cy += (p0.y + p1.y) * f;
  }
  a /= 2;
  if (Math.abs(a) < 1e-6) return { centroid: { ...poly[0] }, area: 0 };
  return { centroid: { x: cx / (6 * a), y: cy / (6 * a) }, area: Math.abs(a) };
}

export function polygonBounds(poly: Pt[]): { minX: number; minY: number; maxX: number; maxY: number } {
  return poly.reduce(
    (b, p) => ({
      minX: Math.min(b.minX, p.x),
      minY: Math.min(b.minY, p.y),
      maxX: Math.max(b.maxX, p.x),
      maxY: Math.max(b.maxY, p.y)
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  );
}

/** 让多边形顶点顺序统一为屏幕坐标下的顺时针（有符号面积为正） */
function ensureClockwise(poly: Pt[]): Pt[] {
  let signed = 0;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % poly.length];
    signed += p0.x * p1.y - p1.x * p0.y;
  }
  return signed >= 0 ? poly : [...poly].reverse();
}

function norm(v: Pt): Pt {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

/* ———————————————————— 馆门（每馆多扇大门） ———————————————————— */

export interface HallGate {
  id: string;
  hall: KnownHall;
  /** Screen-clockwise tool index. Never use it as a CAD door number. */
  index: number;
  cadNumber?: number;
  leaf?: "A" | "B";
  side: string;
  angle: number;
  point: Pt;
  normal: Pt;
  inside: Pt;
  outside: Pt;
  width: number;
  vestibule: number;
  wide: boolean;
  label: string;
}

const COMPASS_8 = ["北侧", "东北侧", "东侧", "东南侧", "南侧", "西南侧", "西侧", "西北侧"];
export function compassFromAngle(angle: number): string {
  return COMPASS_8[Math.round(angle / 45) % 8];
}

// Pixel survey in each landscape CAD (7.1 rotated 90° CCW). The four numbers in frame
// are the datum at the outer end, inner end, aisle wall and back wall. Each list follows
// the printed numbering. The last two symbols are on the cut and the return, NOT the arcade.
interface Survey {
  frame: [number, number, number, number];
  aisle: number[];
  end: number[];
  back: number[];
  // [start of cut X, door X, door Y, end of cut X, end of cut Y, return door X]
  cut: [number, number, number, number, number, number];
}
export const CAD_SURVEYS: Record<Leaf, Survey> = {
  "1.1H": { frame: [180,1540,802,264], aisle: [1508,1433,1327,1205,1040,873,752,586,420,298,191],
    end: [568,496], back: [294,416,586,748,867,1040], cut: [1177,1335,397,1482,518,1508] },
  "2.1H": { frame: [1488,127,807,269], aisle: [159,232,339,460,626,793,914,1081,1247,1368,1475],
    end: [573,501], back: [1371,1251,1081,917,797,627], cut: [401,334,356,185,477,159] },
  "3H": { frame: [184,2166,1190,411], aisle: [2099,1867,1665,1435,1205,1004,774,543,343,198],
    end: [1030,838,766,570], back: [354,542,774,1007,1205,1436], cut: [1697,1864,530,2027,741,2099] },
  "4.1H": { frame: [191,2172,496,1275], aisle: [2105,1873,1672,1442,1211,1011,780,549,348,204],
    end: [653,848,921,1118], back: [360,549,780,1019,1211,1442], cut: [1638,1865,1075,2029,924,2105] },
  "5.1H": { frame: [184,2166,1245,466], aisle: [2098,1867,1666,1435,1205,1004,774,543,342,198],
    end: [1088,892,819,623], back: [351,543,774,1016,1205,1435], cut: [1632,1859,667,2023,814,2098] },
  "6.1H": { frame: [186,2168,477,1256], aisle: [2100,1869,1668,1437,1207,1006,776,545,344,201],
    end: [633,830,903,1098], back: [355,545,776,1015,1206,1437], cut: [1699,1863,1136,2027,975,2100] },
  "7.1H": { frame: [159,2198,1260,457], aisle: [2127,1892,1680,1445,1208,1003,765,528,324,173],
    end: [1097,896,820,618], back: [332,526,765,1011,1207,1446], cut: [1716,1880,581,2053,775,2127] },
  "8.1H": { frame: [192,2174,490,1270], aisle: [2106,1875,1673,1444,1212,1012,782,551,350,205],
    end: [648,844,917,1113], back: [361,550,782,1023,1212,1444], cut: [1639,1866,1069,2031,884,2106] }
};

interface Opening {
  edge: number;
  t: number;
  width: number;
  depth: number;
  cadNumber?: number;
  split?: boolean;
}
function openings(id: KnownHall): Opening[] {
  if (id === "NH") {
    return [[2,.55],[5,.45],[10,.45],[15,.23],[15,.77],[20,.68]].map(([edge,t]) =>
      ({ edge, t, width: 8, depth: 0 }));
  }
  const { frame: [x0,x1,y0,y1], aisle, end, back, cut: [x2,x3,y3,x4,y4,x5] } = CAD_SURVEYS[id];
  const retrofitted = aisle.length === 11;
  const wide = retrofitted ? [1,5,8,12,13,16,19,20,21] : [1,4,7,11,12,13,14,17,20,22];
  const list: Opening[] = [];
  function add(edge: number, t: number) {
    const cadNumber = list.length + 1;
    const big = wide.includes(cadNumber);
    const split = retrofitted && cadNumber === 5;
    // Keep the guide's chamfers. Model projecting air locks separately from overhead canopies.
    const depth = edge === 6 ? 0 : edge === 5 ? 2.2 : edge === 2 ? 1.7 : retrofitted ? (big ? 3.4 : 3) : big ? 2.1 : 0;
    const width = split ? 15 : edge === 6 ? 7.3 : edge === 5 ? 6 : big ? (edge === 2 ? 7.2 : 10.4) : 4.2;
    list.push({edge, t: Math.max(.014, Math.min(.986, t)), cadNumber, depth, width, split});
  }
  aisle.forEach(x => add(0, (x1-x)/(x1-x0)));
  end.forEach(y => add(2, (y-y0)/(y1-y0)));
  back.forEach(x => add(4, (x-x0)/(x2-x0)));
  add(5, ((x3-x2)/(x4-x2) + (y3-y1)/(y4-y1)) / 2);
  add(6, (x5-x4)/(x1-x4));
  return list;
}

function buildShell(id: KnownHall) {
  const base = FLOOR_OUTLINES[id];
  const doors = openings(id);
  const cw = ensureClockwise(base) === base ? 1 : -1;
  const outline: Pt[] = [];
  const entries: Array<{ point: Pt; normal: Pt; door: Opening; leaf?: "A" | "B" }> = [];
  base.forEach((a, edge) => {
    const b = base[(edge+1)%base.length];
    const tangent = norm({x:b.x-a.x, y:b.y-a.y});
    const normal = {x:cw*tangent.y, y:-cw*tangent.x};
    outline.push(a);
    for (const door of doors.filter(d => d.edge === edge)) {
      const sill = mix(a, b, door.t);
      const face = offset(sill, normal, door.depth);
      if (door.depth) {
        const r = door.width/2 + .65;
        outline.push(offset(sill,tangent,-r), offset(face,tangent,-r), offset(face,tangent,r), offset(sill,tangent,r));
      }
      if (door.split) {
        // Two approach axes at the same broad no. 5 opening, never an invented CAD no. 22.
        entries.push({ point:offset(face,tangent,-3.75),normal,door,leaf:"A" },
          { point:offset(face,tangent,3.75),normal,door,leaf:"B" });
      } else entries.push({ point:face,normal,door });
    }
  });
  const polygon = ensureClockwise(outline);
  const { centroid } = polygonCentroid(polygon);
  const sorted = entries.map(entry => ({...entry, angle:
    (Math.atan2(entry.point.x-centroid.x, centroid.y-entry.point.y)*180/Math.PI+360)%360
  })).sort((a,b) => a.angle-b.angle);
  const gates: HallGate[] = sorted.map(({ point, normal, angle, door, leaf }, i) => {
    const index = i+1;
    const side = compassFromAngle(angle);
    const padded = String(index).padStart(2, "0");
    return {
      id: id + "-G" + padded, hall: id, index, side, angle, point, normal,
      inside: offset(point, normal, -6), outside: offset(point, normal, 5.5),
      wide: door.width >= 7, width: leaf ? 6.8 : door.width, vestibule: door.depth,
      cadNumber: door.cadNumber, leaf, label: side + " G" + padded
    };
  });
  return { polygon, centroid, gates };
}

export interface HallMeta {
  id: KnownHall;
  /** 标签用短名：1.1H / 3H / NH（北登录厅） */
  short: string;
  /** 2D/3D 大标题：1.1H / 3H / NH */
  mapTitle: string;
  /** 馆号代码：5.1H / 3H / NH */
  mapLabel: string;
  /** 副标题与下拉说明：企业展位 · 官方领取点 */
  mapSub: string;
  name: string;
  status: string;
  blurb: string;
  positionNote: string;
  tone: HallTone;
  polygon: Pt[];
  centroid: Pt;
  /** 由中心指向本馆的单位向量（馆内示意坐标 +u 方向） */
  outward: Pt;
  /** 馆名在 2D 地图上的推荐位置 */
  labelPos: Pt;
  /** 馆内示意坐标系沿径向 / 切向的半长（地图单位） */
  localHalfU: number;
  localHalfV: number;
  /** 檐口高度（地图单位，非实测） */
  height3D: number;
  gates: HallGate[];
  /** CAD 依据或示意；东北叶各 21 组，宽门分双轴 */
  gateCountSource: "cad-22" | "cad-21-split" | "schematic";
}

const HALL_META_TEXT: Record<
  KnownHall,
  Pick<
    HallMeta,
    | "short"
    | "mapTitle"
    | "mapLabel"
    | "mapSub"
    | "name"
    | "status"
    | "blurb"
    | "positionNote"
    | "tone"
    | "height3D"
    | "gateCountSource"
  >
> = {
  "1.1H": {
    short: "1.1H",
    mapTitle: "1.1H",
    mapLabel: "1.1H",
    mapSub: "同人壹 · 创摊/原创游戏",
    name: "1.1H",
    status: "终宣开放 · 同人壹馆",
    positionNote: "东北叶东南侧，隔东北道与 2.1H 相望，东临东登录厅。",
    blurb: "同人壹馆：A–S 排同人摊 + 东侧「创摊一」218 摊（官摊 创196）与「原创游戏一」57 摊；设咨询台（法律咨询）与 2 处国风画廊，21 处集章 ★。",
    tone: "indigo",
    height3D: 37,
    gateCountSource: "cad-21-split"
  },
  "2.1H": {
    short: "2.1H",
    mapTitle: "2.1H",
    mapLabel: "2.1H",
    mapSub: "同人贰 · 30章集章/环保",
    name: "2.1H",
    status: "终宣开放 · 同人贰馆",
    positionNote: "东北叶西北侧，隔东北道与 1.1H 相望，西邻会展北通道。",
    blurb: "同人贰馆：A–Z / 甲–己 排；大会咨询台负责常规 30 章集章抽奖，3 号门附近设可回收垃圾兑换处；34 处集章 ★。",
    tone: "indigo",
    height3D: 37,
    gateCountSource: "cad-21-split"
  },
  "3H": {
    short: "3H",
    mapTitle: "3H",
    mapLabel: "3H",
    mapSub: "同人叁 · 16m 医疗点",
    name: "3H",
    status: "终宣开放 · 同人叁馆",
    positionNote: "西北叶东北侧，隔西北道与 4.1H 相望，东邻会展北通道。",
    blurb: "同人叁馆：A–Z / 甲–己 排（叁L 含 00 号）；设咨询台，16 米层（4.2H 4 号门对面）设医疗点；27 处集章 ★。",
    tone: "amber",
    height3D: 40,
    gateCountSource: "cad-22"
  },
  "4.1H": {
    short: "4.1H",
    mapTitle: "4.1H",
    mapLabel: "4.1H",
    mapSub: "同人肆 · CPC/集邮兑换",
    name: "4.1H",
    status: "终宣开放 · 同人肆馆",
    positionNote: "西北叶西南侧，隔西北道与 3H 相望，南邻会展西通道。",
    blurb: "同人肆馆：A–Z / 甲–己 排（肆S 21–102 + 独立「小高」01–20）；含 CPC01–09（无差别同人站 CPC03）、作编交流专区、右上角 NFC 集邮兑换点与咨询台；28 处集章 ★。",
    tone: "amber",
    height3D: 37,
    gateCountSource: "cad-22"
  },
  "5.1H": {
    short: "5.1H",
    mapTitle: "5.1H",
    mapLabel: "5.1H",
    mapSub: "企业伍 · 票根/更衣/碰一下",
    name: "5.1H",
    status: "终宣开放 · 企业伍馆",
    positionNote: "西南叶西北侧，隔西南道与 6.1H 相望，北邻会展西通道。",
    blurb: "企业伍馆：CPS 35 席 + CPB 69 席（共 104 席）；含票根/特典领取处（CPB87）、COMIPLUS+（CPS71）、支付宝碰一下（CPB73）、男女更衣室、自然堂公益化妆间（CPS44）、国漫 33 年展（CPS47）及咨询台。",
    tone: "ember",
    height3D: 37,
    gateCountSource: "cad-22"
  },
  "6.1H": {
    short: "6.1H",
    mapTitle: "6.1H",
    mapLabel: "6.1H",
    mapSub: "企业陆 · 舞台/寄包/非遗",
    name: "6.1H",
    status: "终宣开放 · 企业陆馆",
    positionNote: "西南叶东南侧，隔西南道与 5.1H 相望，东邻会展南通道。",
    blurb: "企业陆馆：CPS 36 席 + CPA 76 席（共 112 席）；含 CPS31 舞台、寄包处、非遗焕新区（CPS33）、《大理寺日志》画展签售（CPS14）、《三体》20 周年（CPS36）、漫画向上（CPS34）及咨询台。9–15 号门空地为摄影区。",
    tone: "ember",
    height3D: 37,
    gateCountSource: "cad-22"
  },
  "7.1H": {
    short: "7.1H",
    mapTitle: "7.1H",
    mapLabel: "7.1H",
    mapSub: "普通票安检 / 缓冲区",
    name: "7.1H",
    status: "官方安检检票 · 不设展位",
    positionNote: "东南叶西南侧，隔东南道与 8.1H 相望，西邻会展南通道。",
    blurb: "官方终宣涂灰封闭：普通票由 2 号线 5/6 号口经南广场在 7.1H 安检检票后进入缓冲区，不设展位。",
    tone: "teal",
    height3D: 37,
    gateCountSource: "cad-22"
  },
  "8.1H": {
    short: "8.1H",
    mapTitle: "8.1H",
    mapLabel: "8.1H",
    mapSub: "同人捌 · 动画放映室",
    name: "8.1H",
    status: "终宣开放 · 同人捌馆",
    positionNote: "东南叶东北侧，隔东南道与 7.1H 相望，北邻会展东通道。",
    blurb: "同人捌馆：A–Z / 甲–壬 排；含限时动画放映室（CPG01）、2 处国风画廊与咨询台；32 处集章 ★。",
    tone: "teal",
    height3D: 37,
    gateCountSource: "cad-22"
  },
  NH: {
    short: "NH（北登录厅）",
    mapTitle: "NH",
    mapLabel: "NH",
    mapSub: "北登录厅（终宣未绘制）",
    name: "NH（北登录厅）",
    status: "终宣单馆/全馆图未绘制",
    blurb: "NECC 排期列出 NH，但终宣全馆图与 7 张单馆图均未绘制 NH 轮廓。暂保留作北广场边界地标，不设游客展位。",
    positionNote: "北侧中央，北接北广场，介于 3H 与 2.1H 之间。",
    tone: "gold",
    height3D: 29,
    gateCountSource: "schematic"
  }
};

export const HALLS: Record<KnownHall, HallMeta> = (() => {
  const out = {} as Record<KnownHall, HallMeta>;
  for (const id of HALL_ORDER) {
    const { polygon, centroid, gates } = buildShell(id);
    const base = FLOOR_OUTLINES[id];
    const outward = id === "NH" ? { x:0, y:-1 } : norm({ x:base[1].x-base[0].x, y:base[1].y-base[0].y });
    const labelPos = id === "NH" ? {x:565.3, y:328} : offset(centroid, outward, 66);
    out[id] = {
      id,
      ...HALL_META_TEXT[id],
      polygon,
      centroid,
      outward,
      labelPos,
      localHalfU: id === "NH" ? 26 : 96,
      localHalfV: id === "NH" ? 29 : 44,
      gates
    };
  }
  return out;
})();

export const HALL_GATES: Record<KnownHall, HallGate[]> = Object.fromEntries(
  HALL_ORDER.map((h) => [h, HALLS[h].gates])
) as Record<KnownHall, HallGate[]>;

export const ALL_GATES: HallGate[] = HALL_ORDER.flatMap((h) => HALLS[h].gates);

export function findGate(hall: KnownHall, index: number): HallGate | undefined {
  return HALLS[hall]?.gates.find((g) => g.index === index);
}

/** 馆门说明（简洁终宣口径） */
export const GATE_DISCLAIMER =
  "CP33 官方终宣馆图确认 7 个开放馆均为「7 扇开放双向门 + 2 扇外墙红叉关闭门」（无数字门号）；此处 G 编号仅作工具内部索引。";

/* ———————————————————— 馆内示意坐标 ———————————————————— */

/** 馆内示意分区：u 沿「中心→外侧」方向，v 沿切向（屏幕顺时针 90°） */
export const BLOCK_ANCHORS: Record<string, { u: number; v: number }> = {
  A区: { u: -0.52, v: -0.42 },
  B区: { u: 0.38, v: -0.42 },
  C区: { u: -0.52, v: 0.42 },
  D区: { u: 0.38, v: 0.42 },
  S区: { u: 0.42, v: 0.4 },
  舞台: { u: 0.02, v: 0.08 },
  入口: { u: -0.5, v: 0 },
  服务台: { u: -0.28, v: -0.06 },
  中央: { u: 0, v: 0 },
  北厅: { u: 0, v: -0.05 }
};

export function hashUnit(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

export function resolveBlockAnchor(block: string | undefined, seed: string): { u: number; v: number } {
  if (!block) return { u: 0, v: 0 };
  const cleaned = block.replace(/\s+/g, "");
  const addJitter = (base: { u: number; v: number }) => ({
    u: base.u + hashUnit(seed + ":u") * 0.1,
    v: base.v + hashUnit(seed + ":v") * 0.11
  });
  if (BLOCK_ANCHORS[cleaned]) return addJitter(BLOCK_ANCHORS[cleaned]);
  const m = cleaned.match(/([A-Za-z])区/);
  if (m) {
    const letter = m[1].toUpperCase();
    const idx = Math.max(0, letter.charCodeAt(0) - 65) % 4;
    const slots = [
      { u: -0.52, v: -0.42 },
      { u: 0.38, v: -0.42 },
      { u: -0.52, v: 0.42 },
      { u: 0.38, v: 0.42 }
    ][idx];
    return addJitter(slots);
  }
  return { u: hashUnit(seed + ":u") * 0.48, v: hashUnit(seed + ":v") * 0.48 };
}

/**
 * 把馆内示意坐标（u, v）映射到官方底图坐标。
 * +u 从中央广场指向展馆外侧；+v 为切向。超出馆轮廓时沿中心方向等比收回。
 */
export function hallToGlobal(hall: HallId, u: number, v: number): Pt {
  if (hall === "TBD") return { ...ORIGINS.central.point };
  const meta = HALLS[hall];
  const out = meta.outward;
  const tan = { x: -out.y, y: out.x };
  const bound = (n: number) => Number.isFinite(n) ? Math.max(-1,Math.min(1,n)) : 0;
  const along = bound(u) * meta.localHalfU;
  const side = bound(v) * meta.localHalfV;
  for (let i = 10; i > 0; i--) {
    const p = offset(offset(meta.centroid, out, along*i/10), tan, side*i/10);
    if (pointInPolygon(p, FLOOR_OUTLINES[hall])) return p;
  }
  return { ...meta.centroid };
}

export function hallShort(hall: HallId): string {
  if (hall === "TBD") return "馆位待定";
  return HALLS[hall].short;
}

export const HALL_BLOCK_OPTIONS = [
  { value: "A区", label: "A区（估算）" },
  { value: "B区", label: "B区（估算）" },
  { value: "C区", label: "C区（估算）" },
  { value: "D区", label: "D区（估算）" },
  { value: "S区", label: "S区（估算）" },
  { value: "舞台", label: "舞台 / 活动区" },
  { value: "服务台", label: "服务台 / 领取点" },
  { value: "中央", label: "馆内中央" }
];

/* ———————————————————— 起点 / 返程点 ———————————————————— */

export interface OriginDef {
  id: OriginId;
  label: string;
  short: string;
  point: Pt;
  blurb: string;
  /** 已进入付费区（跳进入场检票与安检步行），目前仅「中央广场」为 true */
  inside?: boolean;
}

export const ORIGINS: Record<OriginId, OriginDef> = {
  west: {
    id: "west",
    label: "2 号线 5 / 6 号口 · 西侧",
    short: "2 号线 5/6 号口",
    point: { x: 200, y: 625 },
    blurb:
      "入场从 5/6 号口出站（终点已西延至蟠祥路·国家会计学院）；散场经天桥从 9 号口进站。"
  },
  north: {
    id: "north",
    label: "17 号线 15 号口 · 北侧",
    short: "17 号线 15 号口",
    point: { x: 170, y: 118 },
    blurb:
      "17 号线国家会展中心站（原诸光路）15 号口通北广场 / VIP 入口；2、17 号线须出站换乘。"
  },
  east: {
    id: "east",
    label: "涞港路 · 东登录厅外",
    short: "涞港路",
    point: { x: 950, y: 635.5 },
    blurb:
      "东登录厅外，特殊着装普票入口与东出口（1/8 馆间）所在地，亦为特殊着装普票网约车推荐下客点。"
  },
  south: {
    id: "south",
    label: "南广场 · 7.1H 侧",
    short: "南广场",
    point: { x: 565, y: 1050 },
    blurb:
      "盈港东路 / 南广场侧，普通票由此进 7.1H 安检；网约车推荐盈港东路，停车推荐进博会 P3。"
  },
  central: {
    id: "central",
    label: "中央广场 · 已入场",
    short: "中央广场",
    point: { x: 565.3, y: 731 },
    blurb: "已入场，从中央环道南侧起算。",
    inside: true
  }
};

export const ORIGIN_LIST: OriginDef[] = (["west", "north", "south", "east", "central"] as OriginId[]).map(
  (id) => ORIGINS[id]
);

/* ———————————————————— 登录厅 / 广场 / 地标 / 外环门 ———————————————————— */

const WEST = xy(243.2,573,252.5,563.6,267,576,282,587.4,300,599.7,315,609,323,613.3,331,616,336,617.2,
  347.5,617.2,347.5,654.8,335,654.8,327,656.2,317,659.5,299,671,278,685.8,263,697.8,252.4,707.8,
  243.2,698.6,245.8,669.6,247.4,635.7,246.8,605.5,245.6,589);

export const ENTRANCE_HALLS = [
  { id: "west", label: "西登录厅", polygon: WEST, labelPos: {x:287,y:635.5} },
  { id: "east", label: "东登录厅", polygon: WEST.map(({x,y})=>({x:1130.6-x,y})).reverse(), labelPos:{x:844,y:635.5} },
  { id: "south", label: "南登录厅", polygon: xy(546.4,864,583.8,864,583.8,876,586,887,590,896,603,915,621,940,
    637.3,959,628.4,968.3,607,965.6,584,964.5,565.3,964.3,541,965,520,966.2,502,968.3,493.2,959,
    509,940,529,913,540,896,544.5,885,546.4,876), labelPos:{x:565.3,y:936} }
] as const;

export const PLAZAS = [
  { id: "north-square", label: "北广场", polygon: xy(133.7,81,135,77,139,75.5,757,165,766,168,773,173.5,781,182,
    787,191.5,792,204,793,211,790,216,785,217.4,761,216.7,739,219,711,225.5,671,239,435.5,239,
    410,226.5,396,220.5,371,215,345,212.5,133.7,212.5), labelPos:{x:458,y:177} },
  // The south forecourt has no surveyed edge on floor00_b: trace the apron inside the two access roads.
  { id: "south-square", label: "南广场", polygon: xy(392,1053,400,1044,449,1018,459,1016,482,1025,650,1025,
    674,1016,685,1019,731,1044,739,1054,737,1066,729,1072,702,1079,569,1111,555,1111,416,1077,398,1070),
    labelPos:{x:565,y:1060} }
];

export const LANDMARK_BLOCKS = [
  { id:"office-a", label:"办公楼 A", kind:"office", labelAngle:-45, labelPos:{x:251,y:320},
    polygon: xy(161.5,430,164,408,169.5,388,176.5,372,184,360.5,194.5,349.5,233.5,318,254,297,283.5,260,
      298,248.5,313.5,240,327.5,235.5,343,232,361.5,229.5,365,242,174.8,432.4) },
  { id:"office-b", label:"办公楼 B", kind:"office", labelAngle:45, labelPos:{x:879,y:320},
    polygon: xy(765.5,242,769,229.5,796.5,234,816.5,240,835,250.5,852.5,266,868,287,893,314.5,940.5,354,
      950,366,959.5,385,965,405,969,430,956,432.4) },
  { id:"hotel", label:"洲际酒店", kind:"hotel", labelAngle:45, labelPos:{x:251,y:948},
    polygon: xy(161.4,838,174.8,835.4,364.8,1025.5,361.5,1038.5,342.5,1036.6,327,1033,314.5,1028.5,
      302.5,1022.5,285.5,1010,271,992,252,970,236.5,953,192,916.5,181,903.5,174.2,891.5,168.5,877,164,859) },
  { id:"office-c", label:"办公楼 C", kind:"office", labelAngle:-45, labelPos:{x:879,y:948},
    polygon: xy(765.8,1025,956,835.5,969,838.4,965,864,959,884.5,947,906.5,937.5,917,901.5,946,882.5,964.5,
      844,1010.5,830,1021,815.5,1028.5,795,1034.5,769,1038.5) }
];

// Coordinates are the centers of the numbered discs, including the southern jog at 18/19.
export const PERIMETER_GATES = xy(598.25,1125.25,386.25,1078.25,281.75,1053.75,138.25,869.25,138.25,726.75,
  138.25,639.25,138.25,531.75,138.25,395.25,138.25,217.75,546.25,118.75,859.25,170.25,963.25,243.25,
  997.25,395.25,997.25,531.75,997.25,635.75,997.25,726.75,997.25,869.25,999.25,1026.75,997.25,1092.25,
  806.25,1180.75,747.25,1163.25).map((point,i)=>({id:i+1,point}));
export interface MetroExitPin {
  id: string;
  label: string;
  line: "2" | "17";
  role: "entry" | "exit";
  point: Pt;
  note: string;
}

/** 仅保留 CP33 官方入场/离场图明确标注的可用地铁口（2/3/4/8/13/14 等未在 CP33 官方动线图标示，是否开放以现场为准） */
export const METRO_EXITS: MetroExitPin[] = [
  {
    id: "2-6",
    label: "入·6号口",
    line: "2",
    role: "entry",
    point: { x: 150, y: 616 },
    note: "2 号线 6 号口：官方入场出站口（11/25–12/1 施工已结束）"
  },
  {
    id: "2-5",
    label: "入·5号口",
    line: "2",
    role: "entry",
    point: { x: 246.75, y: 616 },
    note: "2 号线 5 号口：官方入场出站口"
  },
  {
    id: "2-9",
    label: "出·9号口",
    line: "2",
    role: "exit",
    point: { x: 146, y: 648 },
    note: "2 号线 9 号口：官方离场图标注进站口（经 4/5 或 5/6 馆间天桥前往；现场以指引为准）"
  },
  {
    id: "17-15",
    label: "15号口",
    line: "17",
    role: "entry",
    point: { x: 136, y: 92 },
    note: "17 号线 15 号口（原诸光路站）：通北广场 / VIP；2、17 号线须出站换乘"
  }
];
export const METRO_17 = { x: 96, y: 58 };

export const OUTER_RING = xy(138.25,217.75,138.25,84,141,73,149,68,168,68,546.25,118.75,815,157,839,161,859.25,170.25,
  940,226,963.25,243.25,978,266,990,292,996,321,997.25,395.25,997.25,869.25,999.25,1026.75,997.25,1092.25,
  997,1170,993,1191,983,1202,966,1210,942,1211,913,1206,806.25,1180.75,747.25,1163.25,598.25,1125.25,
  566,1119,538,1115,386.25,1078.25,281.75,1053.75,243,1047,215,1033,185,1010,162,982,145,950,138.25,914,
  138.25,869.25,138.25,217.75);
export const MIDDLE_RING = xy(281,226,328,219,372,221,407,231,455,255,675,255,719,232,761,222,799,222,847,239,
  904,284,946,325,973,369,980,419,980,529,957,580,957,692,981,742,981,858,970,910,931,954,
  886,1000,838,1031,794,1045,747,1046,705,1034,656,1010,474,1010,425,1033,376,1046,336,1045,
  292,1035,252,1010,192,949,161,905,151,865,151,742,174,693,174,578,151,530,151,387,162,346,194,303,245,252,281,226);
export const ROAD_LABELS = [
  { label:"崧泽大道", point:{x:565,y:65}, angle:0 }, { label:"盈港东路", point:{x:565,y:1188}, angle:0 },
  { label:"诸光路", point:{x:69,y:636}, angle:-90 }, { label:"涞港路", point:{x:1063,y:636}, angle:90 }
];
export const PATHS = [
  { label:"西北道", a:{x:484.5,y:553}, b:{x:289,y:357.5}, angle:45, width:15 },
  { label:"东北道", a:{x:646,y:553}, b:{x:841.5,y:357.5}, angle:-45, width:15 },
  { label:"西南道", a:{x:484.5,y:715.3}, b:{x:289,y:910.8}, angle:-45, width:15 },
  { label:"东南道", a:{x:646,y:715.3}, b:{x:841.5,y:910.8}, angle:45, width:15 },
  { label:"会展北通道", a:{x:565.3,y:404.5}, b:{x:565.3,y:542}, angle:90, width:27 },
  { label:"会展南通道", a:{x:565.3,y:726}, b:{x:565.3,y:864}, angle:90, width:27 },
  { label:"会展西通道", a:{x:347.5,y:635.5}, b:{x:473,y:635.5}, angle:0, width:27 },
  { label:"会展东通道", a:{x:657.5,y:635.5}, b:{x:783.1,y:635.5}, angle:0, width:27 }
];

export const HUB_RING = { plaza:42, inner:51, outer:79.5, walk:96.5, walkWidth:28 };
export const COMMERCIAL_RING = ["B","C","D","A"].map((id,i) => {
  const a = i*90;
  return { id, polygon: [...arc(HUB_RING.outer,a+7.8,a+82.2),...arc(HUB_RING.inner,a+78,a+59,6),
    ...arc(HUB_RING.plaza,a+59,a+31,8),...arc(HUB_RING.inner,a+31,a+12,6)], labelPos:polar(64,a+45) };
});
/**
 * 中央商业内环体块（BW 经验修正）：商业内环不是不可穿越的整圈实体，体块之间有轴线开口，
 * 每块中间也留有门洞，可经门洞 / 中央广场穿行。为保留标签与索引，`COMMERCIAL_RING` 仍表示 4 个逻辑块；
 * 实际障碍、2D/3D 渲染使用按门洞拆开的 8 个 `COMMERCIAL_RING_BUILDINGS`（门洞位于每块中心角 ±8°，总宽 16°）。
 */
export const COMMERCIAL_RING_BUILDINGS = (["B","C","D","A"] as const).flatMap((id, i) => {
  const a = i * 90;
  const half = 8;
  const left = ensureClockwise([
    ...arc(HUB_RING.outer, a + 7.8, a + 45 - half, 14),
    ...arc(HUB_RING.plaza, a + 45 - half, a + 31, 4),
    ...arc(HUB_RING.inner, a + 31, a + 12, 6)
  ]);
  const right = ensureClockwise([
    ...arc(HUB_RING.outer, a + 45 + half, a + 82.2, 14),
    ...arc(HUB_RING.inner, a + 78, a + 59, 6),
    ...arc(HUB_RING.plaza, a + 59, a + 45 + half, 4)
  ]);
  return [
    { id: id + "1", polygon: left, labelPos: polar(64, a + 45 - half - 5) },
    { id: id + "2", polygon: right, labelPos: polar(64, a + 45 + half + 5) }
  ];
});
// Commercial frontages 1–8 are covered, walkable connectors at this level.
export const ARCADES = HALL_ORDER.slice(0,8).map((id,i) => {
  const wall = FLOOR_OUTLINES[id];
  const trim = xy(642.5,571,664,596,681,618.5,705,618.5);
  const reflected = i%2 === 1;
  const rot = (Math.floor((i+1)/2) * -Math.PI) / 2;
  const corners = trim.map(({x,y}) => {
    const u=x-MAP_CENTER.x, v=(y-MAP_CENTER.y)*(reflected?-1:1);
    return {x:MAP_CENTER.x+u*Math.cos(rot)-v*Math.sin(rot),y:MAP_CENTER.y+u*Math.sin(rot)+v*Math.cos(rot)};
  });
  return { id, polygon:ensureClockwise([wall[7],wall[0],...corners]), labelPos:mix(mix(wall[0], wall[7], .5), MAP_CENTER,.074) };
});

/* ———————————————————— 拥堵避让（不封路，但更慢 / 更挤） ———————————————————— */

export type SoftZoneShape =
  | { type: "circle"; center: Pt; radius: number }
  | { type: "capsule"; a: Pt; b: Pt; radius: number }
  | { type: "polyline"; points: Pt[]; radius: number };

function densifyPath(points: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

/** Same rounded ground contour in the 2D and 3D overlays. */
export function zoneOutline(shape: SoftZoneShape): Pt[] {
  if (shape.type === "circle") return arc(shape.radius,0,360,72).slice(0,-1).map(p =>
    ({x:p.x-MAP_CENTER.x+shape.center.x,y:p.y-MAP_CENTER.y+shape.center.y}));
  if (shape.type === "capsule") {
    const {a,b,radius} = shape;
    const heading=Math.atan2(b.y-a.y,b.x-a.x);
    function cap(center: Pt, start: number) {
      return Array.from({length:21},(_,i)=>{
        const t=start+i*Math.PI/20;
        return {x:center.x+radius*Math.cos(t),y:center.y+radius*Math.sin(t)};
      });
    }
    return [...cap(a,heading+Math.PI/2),...cap(b,heading-Math.PI/2)];
  }
  const pts = densifyPath(shape.points, 16);
  const radius = shape.radius;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * radius;
    const ny = (dx / len) * radius;
    left.push({ x: pts[i].x + nx, y: pts[i].y + ny });
    right.push({ x: pts[i].x - nx, y: pts[i].y - ny });
  }
  return [...left, ...right.reverse()];
}

export interface SoftZone {
  id: string;
  label: string;
  kind: "crowd" | "queue" | "gate" | "narrow" | "ingress";
  /** 权重：成本倍率 = 1 + 人流系数(crowd) × weight（开启「避开人流」时） */
  weight: number;
  shape: SoftZoneShape;
}

export const CROWD_SOFT_FACTOR: Record<"calm" | "normal" | "busy", number> = {
  calm: 0.4,
  normal: 1.0,
  busy: 1.8
};

/** 距中央广场最近的馆门门外点：用作热门馆入口前区中心 */
function hubFacingGate(hallId: KnownHall): Pt {
  return [...HALLS[hallId].gates].sort(
    (a, b) =>
      Math.hypot(a.outside.x - MAP_CENTER.x, a.outside.y - MAP_CENTER.y) -
      Math.hypot(b.outside.x - MAP_CENTER.x, b.outside.y - MAP_CENTER.y)
  )[0].outside;
}

/**
 * 拥堵避让区（权重为估算，不封路）：开启「避开拥堵」时按权重放大网格边成本。
 * 布局参考往届 CP2025SP 官方入场图与 2025 CPSP / BW / CIIE 经验：7.1H 整馆排队
 * （模型以 7.1H–8.1H 馆外通道等效，半径不超出 20.5 单位宽走廊）、COSER 核验区、
 * VIP 入口通道、三条往届参考步行带、中央环道、热门馆入口前区、馆间窄道与散场出口人流。
 */
export const SOFT_ZONES: SoftZone[] = [
  { id: "soft-central", label: "中央广场 / 中央环道换乘人流", kind: "crowd", weight: 0.16,
    shape: { type: "circle", center: MAP_CENTER, radius: 106 } },
  { id: "soft-regular-queue", label: "7.1H 普票馆内蛇形排队与安检缓冲区（CP33 官方入场路线）", kind: "queue", weight: 0.26,
    shape: { type: "polyline", points: [{x:740,y:988},{x:608,y:856},{x:622,y:840},{x:760,y:978},{x:778,y:960},{x:632,y:814},{x:650,y:796},{x:798,y:944},{x:812,y:928},{x:656,y:772},{x:620,y:716}], radius: 8.5 } },
  { id: "soft-coser-queue", label: "东登录厅 特殊着装 / COSER 安检检票区（官方橙色路线）", kind: "queue", weight: 0.2,
    shape: { type: "capsule", a: {x:798,y:635.5}, b: {x:876,y:635.5}, radius: 21 } },
  { id: "soft-vip-queue", label: "VIP 入口（2.1H–1.1H 之间通道）安检检票区（官方绿色路线）", kind: "queue", weight: 0.14,
    shape: { type: "capsule", a: {x:812,y:386}, b: {x:852,y:358}, radius: 15 } },
  { id: "soft-ingress-regular", label: "官方普通票步行带（2 号线 5/6 号口 → 西/南外环 → 南广场 → 7.1H 东南入口）", kind: "ingress", weight: 0.15,
    shape: { type: "polyline", points: [{x:174,y:578},{x:174,y:693},{x:151,y:742},{x:151,y:865},{x:161,y:905},{x:192,y:949},{x:252,y:1010},{x:292,y:1035},{x:336,y:1045},{x:376,y:1046},{x:425,y:1033},{x:474,y:1010},{x:656,y:1010},{x:705,y:1034},{x:747,y:1046}], radius: 17 } },
  { id: "soft-ingress-coser", label: "官方特殊着装普票步行带（西/南外环 → COSER 分流点 → 涞港路北上 → 东登录厅）", kind: "ingress", weight: 0.15,
    shape: { type: "polyline", points: [{x:474,y:1010},{x:656,y:1010},{x:705,y:1034},{x:747,y:1046},{x:794,y:1045},{x:838,y:1031},{x:886,y:1000},{x:931,y:954},{x:970,y:910},{x:981,y:858},{x:981,y:742},{x:957,y:692},{x:930,y:660},{x:902,y:635.5}], radius: 17 } },
  { id: "soft-ingress-vip", label: "官方 VIP 步行带（北广场 → 2 号馆与 1 号馆之间通道）", kind: "ingress", weight: 0.09,
    shape: { type: "polyline", points: [{x:281,y:226},{x:328,y:219},{x:372,y:221},{x:407,y:231},{x:455,y:255},{x:675,y:255},{x:719,y:232},{x:761,y:222},{x:799,y:222},{x:847,y:239},{x:904,y:284},{x:946,y:325},{x:973,y:369},{x:980,y:419}], radius: 17 } },
  ...(["5.1H","6.1H","4.1H","1.1H"] as const).map((id): SoftZone => ({
    id: "soft-" + id, label: id + " 入口前区（估算）", kind: "gate",
    weight: id === "4.1H" || id === "1.1H" ? 0.14 : 0.16,
    shape: { type: "circle", center: hubFacingGate(id), radius: 26 }
  })),
  ...PATHS.slice(0, 3).map(({ label, a, b }): SoftZone => ({
    id: "soft-" + label, label: label + "（馆间窄道，估算）", kind: "narrow", weight: 0.1,
    shape: { type: "capsule", a, b, radius: 9 }
  })),
  // 散场高峰（15:00 左右起）馆间出口与接驳人流（往届 CP2025SP 参考；权重为估算）
  ...([
    ["soft-exit-west", "西出口（4/5 馆间）散场人流（估算）", {x:356,y:635.5}],
    ["soft-exit-sw", "西南出口（5/6 馆间）散场 / 接驳人流（估算）", {x:294,y:912}],
    ["soft-exit-north", "北出口（3H 与北登录厅间）散场 / 接驳人流（估算）", {x:502,y:342}],
    ["soft-exit-east", "东出口（1/8 馆间）散场 / 天桥人流（估算）", {x:790,y:635.5}]
  ] as const).map(([id, label, c]): SoftZone => ({
    id, label, kind: "crowd", weight: 0.1,
    shape: { type: "circle", center: c, radius: 32 }
  }))
];

/* ———————————————————— CP33 官方入场 / 离场路线 · 付费区（估算） ———————————————————— */

export interface EntryCheckpoint {
  id: EntryChannel;
  /** 入口类型：馆门外侧安检口 / 登录厅核验口 / 馆间通道外端验证口（参考 CIIE / CP2025SP 做法） */
  kind: "hall-outer-door" | "login-hall" | "passage-mouth";
  /** 证据来源（情报页引用） */
  evidence: string;
  /** 检票口全名：常服普票入口（7.1H）/ COSER 普票入口（东登录厅）/ VIP 入口（1/2 馆间） */
  label: string;
  /** 紧凑短名：普票入口 / COSER 入口 / VIP 入口 */
  short: string;
  /** 位置说明 */
  portal: string;
  /** 检票后（付费区内一侧）接入外部网格的精确点 */
  inside: Pt;
  /** 检票前（排队 / 外环一侧）的精确点 */
  outside: Pt;
  /** 过检等效折线（outside → inside）：7.1H 整馆排队按馆外通道等效；其余为直线 */
  crossing: Pt[];
  /** ENTRY_LOOP 上的接入顶点（spur[0] 即该顶点） */
  ringEnd: number;
  /** ENTRY_LOOP 上入场路线应靠近的锚点顶点（用于选择外环方向） */
  ringAnchor: number;
  /** 外环弧线方向权重：越大越倾向经过 ringAnchor（默认 0.25；COSER 橙线取 0.9 以经东南角分流点） */
  ringAnchorWeight?: number;
  /** 外环顶点 → 检票口门外点的接驳折线（spur[0] = ENTRY_LOOP[ringEnd]） */
  spur: Pt[];
  metro: string;
  dropOff: string;
  parking: string;
  route: string;
  blurb: string;
}

/** 外环步行环（MIDDLE_RING 去掉闭合重复点），供入场 / 离场步行带使用 */
export const ENTRY_LOOP: Pt[] = MIDDLE_RING.slice(0, -1);

/**
 * CP33 官方《游客入场路线》图（2026-12-24 发布并本地存档）：
 * - 普通票：2 号线 5/6 号口出站 → 经南广场 → 在 7.1 馆安检检票 → 缓冲区；
 * - 特殊着装 / COSER 普票：经过分流点后走橙色路线 → 涞港路北上 → 东登录厅安检及检票；
 * - VIP（含特殊着装 VIP）：2 号线 5/6 号口 → 经北广场 → 2 号馆与 1 号馆之间通道，安检检票后可直接入场；
 *   17 号线 15 号口经地下通道 / 北广场也可到同入口。
 * 网约车下客：普通票 盈港东路、特殊着装普票 涞港路、VIP 崧泽大道。
 * 私家车：普通票 进博会 P3 地面停车场、特殊着装普票 P8 地面停车场、VIP / 摊主 北广场停车场。
 */
export const ENTRY_CHECKPOINTS: Record<EntryChannel, EntryCheckpoint> = {
  regular: {
    id: "regular",
    kind: "hall-outer-door",
    evidence:
      "CP33 官方《游客入场路线》（2026-12-24 存档）：普通票游客由地铁 5/6 号口出站，经南广场从 7.1H 南端（近 COSER 分流点）进入馆内蛇形排队与安检检票，再由 7.1H 西北内口进入中央广场 / 缓冲区。",
    label: "普通票入口（7.1H 安检检票）",
    short: "普票入口",
    portal: "7.1H 馆内蛇形排队 + 安检检票 · 官方蓝色路线：南广场 → 7.1H 南端入馆蛇形折返 → 7.1H 西北内口出至中央广场",
    inside: { x: 586.9, y: 780.8 },
    outside: { x: 756, y: 1024 },
    crossing: [
      { x: 756, y: 1024 },
      { x: 716.0, y: 978.2 },
      { x: 796.3, y: 897.9 },
      { x: 786.9, y: 888.5 },
      { x: 706.6, y: 968.8 },
      { x: 698.7, y: 960.8 },
      { x: 778.9, y: 880.6 },
      { x: 769.0, y: 870.6 },
      { x: 688.7, y: 950.9 },
      { x: 679.1, y: 941.3 },
      { x: 759.4, y: 861.0 },
      { x: 749.9, y: 851.6 },
      { x: 669.6, y: 931.8 },
      { x: 658.4, y: 920.6 },
      { x: 738.7, y: 840.4 },
      { x: 730.3, y: 831.9 },
      { x: 650.0, y: 912.2 },
      { x: 640.2, y: 902.4 },
      { x: 720.5, y: 822.1 },
      { x: 713.3, y: 815.0 },
      { x: 681.2, y: 847.2 },
      { x: 610.7, y: 776.7 },
      { x: 586.9, y: 780.8 }
    ],
    ringEnd: 24,
    ringAnchor: 24,
    spur: [MIDDLE_RING[24], { x: 756, y: 1024 }],
    metro: "2 号线 5 / 6 号口（终点站已延长，注意提前下车）",
    dropOff: "网约车 / 出租车：盈港东路（官方普通票推荐下客点）",
    parking: "进博会 P3 地面停车场（普通票推荐；蟠秀路与会恒路交叉口东 140 m）",
    route: "官方蓝色路线：2 号线 5/6 号口 → 西/南外环 → 南广场 → 7.1H 南端入馆蛇形排队安检 → 西北内口入中央广场",
    blurb:
      "官方普通票必须走 7.1H 排队馆：从南广场 / COSER 分流点旁进入 7.1H 南端，馆内 5 折蛇形排队安检后从西北内口进入中央广场（馆内折线为示意，排队耗时另计入场缓冲）。"
  },
  coser: {
    id: "coser",
    kind: "login-hall",
    evidence:
      "CP33 官方《游客入场路线》（2026-12-24 存档）：现场特殊着装普票游客经过分流点后，走橙色路线进入东登录厅安检及检票；COSER 普票入口在东登录厅（图面 14/16 号门之间）。",
    label: "COSER / 特殊着装普票入口（东登录厅）",
    short: "COSER 入口",
    portal: "东登录厅（涞港路侧）· 特殊着装普票在分流点后走橙色路线至此安检及检票",
    inside: { x: 770, y: 635.5 },
    outside: { x: 902, y: 635.5 },
    crossing: [{ x: 902, y: 635.5 }, { x: 770, y: 635.5 }],
    ringEnd: 16,
    ringAnchor: 20,
    ringAnchorWeight: 0.9,
    spur: [MIDDLE_RING[16], { x: 930, y: 660 }, { x: 902, y: 635.5 }],
    metro: "2 号线 5 / 6 号口（终点站已延长，注意提前下车）",
    dropOff: "网约车 / 出租车：涞港路（特殊着装普票推荐下客点）",
    parking: "进博会 P8 地面停车场（特殊着装普票推荐）",
    route: "官方橙色路线：2 号线 5/6 号口 → 南广场 → COSER 分流点 → 涞港路北上 → 东登录厅安检检票",
    blurb:
      "官方：现场特殊着装普票游客在分流点后走橙色路线，进入东登录厅安检及检票；普通票遇特殊着装分流同样走此口。"
  },
  vip: {
    id: "vip",
    kind: "passage-mouth",
    evidence:
      "CP33 官方《游客入场路线》（2026-12-24 存档）：由地铁 2 号线 5/6 号口出站 → 经北广场 → 行至 2 号馆和 1 号馆之间的通道；安检检票后无需进入缓冲区，可直接入场；特殊着装 VIP 同路线；地图另示 17 号线 15 号口 → 北广场 → 同入口。",
    label: "VIP 入口（1/2 馆间）",
    short: "VIP 入口",
    portal: "2.1H 与 1.1H 之间通道东北端 · VIP（含特殊着装 VIP）入口；安检后无需缓冲区可直接入场",
    inside: { x: 802, y: 397 },
    outside: { x: 862, y: 348 },
    crossing: [{ x: 862, y: 348 }, { x: 802, y: 397 }],
    ringEnd: 7,
    ringAnchor: 4,
    spur: [MIDDLE_RING[7], { x: 758, y: 248 }, { x: 800, y: 287 }, { x: 830, y: 321 }, { x: 850, y: 336 }, { x: 862, y: 348 }],
    metro: "2 号线 5 / 6 号口 · 17 号线 15 号口（经北广场）",
    dropOff: "网约车 / 出租车：崧泽大道（官方 VIP 推荐下客点）",
    parking: "北广场停车场（VIP / 摊主推荐；崧泽大道与国展外环北路交叉口南 100 m）",
    route: "官方绿色路线：2 号线 5/6 号口 → 北广场 → 2 号馆与 1 号馆之间通道；17 号线 15 号口 → 地下通道 / 北广场 → 同入口",
    blurb:
      "官方：VIP（含特殊着装 VIP）经北广场到 2 号馆与 1 号馆之间通道，安检检票后无需进入缓冲区，可直接入场。"
  }
};

export const ENTRY_CHANNEL_LIST: EntryCheckpoint[] = [
  ENTRY_CHECKPOINTS.regular,
  ENTRY_CHECKPOINTS.coser,
  ENTRY_CHECKPOINTS.vip
];

/* ———————————————————— 离场出口（CP33 官方《游客离场路线》） ———————————————————— */

export interface ExitPortal {
  id: ExitPortalId;
  label: string;
  short: string;
  portal: string;
  /** 付费区内一侧的精确点 */
  inside: Pt;
  /** 付费区外一侧的精确点 */
  outside: Pt;
  /** 出出口路径折线（inside → outside） */
  crossing: Pt[];
  /** ENTRY_LOOP 上的接入顶点（spur[0] 即该顶点） */
  ringEnd: number;
  /** 外环顶点 → 出口门外点的接驳折线（spur[0] = ENTRY_LOOP[ringEnd]） */
  spur: Pt[];
  /** CP33 官方离场图的开放时段：西出口开放至 15:00 左右，其余约 15:00 起启用 */
  openWhen: "before15" | "after15";
  transit: string;
  reference: string;
  blurb: string;
}

/**
 * CP33 官方《游客离场路线》图（2026-12-24 发布并本地存档）：
 * 西出口（4/5 馆间）开放至 15:00 左右、散场高峰时关闭；5/6 馆间、3 馆/北登录厅间、1/8 馆间约 15:00 起启用。
 * 接驳车：4/5 或 5/6 馆间 → 天桥 → 国展 P2 停车场（15:00 起）；3 馆/北登录厅间 → 北广场停车场（16:00 起）。
 * 地铁 2 号线：4/5 或 5/6 馆间 → 天桥 → 2 号线（9 号口）。
 * 网约车：3 馆/北登录厅间 → 北广场停车场 → 国展 P15 地面停车场；1/8 馆间 → 天桥 → 虹桥枢纽商圈（推荐定位丽宝广场）。
 * 现场可能根据人流提前调整，以实时广播与现场指引为准。
 */
export const EXIT_PORTALS: Record<ExitPortalId, ExitPortal> = {
  "west-4-5": {
    id: "west-4-5",
    label: "西出口（4/5 馆间）",
    short: "西出口（4/5 馆间）",
    portal: "4.1H 与 5.1H 之间通道外端 → 天桥 → 2 号线 9 号口 / 接驳车 → 国展 P2 停车场",
    inside: { x: 360, y: 635.5 },
    outside: { x: 238, y: 635.5 },
    crossing: [{ x: 360, y: 635.5 }, { x: 238, y: 635.5 }],
    ringEnd: 38,
    spur: [MIDDLE_RING[38], { x: 200, y: 600 }, { x: 225, y: 628 }, { x: 238, y: 635.5 }],
    openWhen: "before15",
    transit:
      "2 号线 9 号口 / 接驳车 → 国展 P2 停车场（15:00–19:00；接驳车 15:00 起） · 开放至 15:00 左右，散场高峰时关闭",
    reference:
      "CP33 官方《游客离场路线》：4/5 馆间西出口开放至 15:00 左右、散场高峰时关闭；可经天桥至地铁 2 号线，或乘接驳车至国展 P2 停车场。",
    blurb:
      "官方西出口开放至 15:00 左右，散场高峰时关闭；关闭后改走 5/6 馆间（西南）、3 馆/北登录厅间（北）或 1/8 馆间（东）。"
  },
  "sw-5-6": {
    id: "sw-5-6",
    label: "西南出口（5/6 馆间）",
    short: "西南出口（5/6 馆间）",
    portal: "5.1H 与 6.1H 之间通道外端 → 天桥 → 2 号线 9 号口 / 接驳车 → 国展 P2 停车场",
    inside: { x: 294, y: 912 },
    outside: { x: 282, y: 925 },
    crossing: [{ x: 294, y: 912 }, { x: 282, y: 925 }],
    ringEnd: 36,
    spur: [MIDDLE_RING[36], { x: 151, y: 812 }, { x: 175, y: 821 }, { x: 282, y: 925 }],
    openWhen: "after15",
    transit:
      "接驳车 / 2 号线 9 号口（经天桥 → 国展 P2 停车场，15:00–19:00；接驳车 15:00 起） · 15:00 左右启用",
    reference:
      "CP33 官方《游客离场路线》：5/6 馆间出口约 15:00 起、散场高峰时启用；乘接驳车经天桥至国展 P2 停车场（15:00 起接驳），或经天桥至地铁 2 号线。",
    blurb:
      "官方：5/6 馆间出口在 15:00 左右启用，适合乘接驳车 / 地铁 2 号线离场（均经天桥至国展 P2 停车场一侧）。"
  },
  "north-3-nh": {
    id: "north-3-nh",
    label: "北出口（3H / 北登录厅间）",
    short: "北出口（3馆 / 北登录厅间）",
    portal: "3H 与 NH（北登录厅）之间通道北口 → 北广场停车场 / 国展 P15 地面停车场",
    inside: { x: 502, y: 342 },
    outside: { x: 470, y: 292 },
    crossing: [{ x: 502, y: 342 }, { x: 486, y: 315 }, { x: 470, y: 292 }],
    ringEnd: 4,
    spur: [MIDDLE_RING[4], { x: 462, y: 272 }, { x: 470, y: 292 }],
    openWhen: "after15",
    transit:
      "接驳车 → 北广场停车场（16:00–19:00；接驳车 16:00 起） / 网约车 → 国展 P15 地面停车场 · 15:00 左右启用",
    reference:
      "CP33 官方《游客离场路线》：3 馆/北登录厅间出口约 15:00 起启用；接驳车至北广场停车场（16:00 起接驳服务）；网约车经北广场停车场至国展 P15 地面停车场。",
    blurb:
      "官方北出口在 15:00 左右启用；接驳车至北广场停车场（16:00 起接驳），网约车经北广场停车场至国展 P15 地面停车场；17 号线 15 号口位于北侧。"
  },
  "east-1-8": {
    id: "east-1-8",
    label: "东出口（1/8 馆间）",
    short: "东出口（1/8 馆间）",
    portal: "1.1H 与 8.1H 之间通道外端 → 天桥 → 虹桥枢纽商圈（步行约 800 m；丽宝广场 / 虹桥天街）",
    inside: { x: 770, y: 635.5 },
    outside: { x: 902, y: 635.5 },
    crossing: [{ x: 770, y: 635.5 }, { x: 902, y: 635.5 }],
    ringEnd: 16,
    spur: [MIDDLE_RING[16], { x: 930, y: 660 }, { x: 902, y: 635.5 }],
    openWhen: "after15",
    transit:
      "步行约 800 m → 虹桥枢纽商圈（丽宝广场 / 虹桥天街；靠近虹桥火车站、虹桥 2 号航站楼）· 网约车推荐定位丽宝广场 · 15:00 左右启用",
    reference:
      "CP33 官方《游客离场路线》：1/8 馆间出口约 15:00 起启用；过天桥步行约 800 米到达虹桥枢纽商圈，可在丽宝广场、虹桥天街等商业区休息聚餐或打车（推荐定位丽宝广场）。",
    blurb:
      "官方东出口在 15:00 左右启用；过天桥步行约 800 米到虹桥枢纽商圈（丽宝广场 / 虹桥天街），可在附近打车或前往虹桥火车站 / 2 号航站楼。"
  }
};

export const EXIT_PORTAL_LIST: ExitPortal[] = [
  EXIT_PORTALS["west-4-5"],
  EXIT_PORTALS["sw-5-6"],
  EXIT_PORTALS["north-3-nh"],
  EXIT_PORTALS["east-1-8"]
];

export const CP33_EXIT_RULE =
  "CP33 官方《游客离场路线》：西出口（4/5 馆间）开放至 15:00 左右、散场高峰时关闭；约 15:00 起改走 5/6 馆间、3 馆/北登录厅间（北出口）、1/8 馆间（东出口）。接驳车：4/5 或 5/6 → 天桥 → 国展 P2 停车场（15:00 起）；3 馆/北登录厅 → 北广场停车场（16:00 起）。地铁 2 号线：4/5 或 5/6 → 天桥；网约车：3 馆/北登录厅 → P15 地面停车场，或 1/8 → 虹桥枢纽商圈。现场可能按人流提前调整。";

/** 兼容旧导入名；内容已更新为 CP33 官方离场路线 */
export const CP2025SP_EXIT_RULE = CP33_EXIT_RULE;

export const EXIT_PORTALS_NOTE =
  "返程默认按 CP33 官方四个馆间出口与约 15:00 分时开关估算，可在「规划参数」切换为从原入场口离场；官方提示现场可能根据人流提前调整，以广播与现场指引为准。";

/**
 * 付费区（参考 CP2025SP 官方「游客活动区域」与 CP33 官方入场 / 离场路线）：8 个主馆 + 中央广场 / 环道 +
 * 馆间通道为检票后通行范围；NH（北登录厅）CP33 角色待官方公布，暂按北外南内处理
 * （只保留南侧 2 门、西侧 1 门与场内连通）；西 / 东 / 南登录厅、南 / 北广场、外环与停车场在外。
 * CP33 官方围栏与中央广场开放范围尚未公布，此形状仅作路线估算参考。
 */
export const PAID_AREA: Pt[] = xy(
  180,452, 198,432, 276,350, 378,242, 404,242,
  465,316, 514.5,333.5, 525.5,347.5, 534,360, 541.5,372.4, 545.1,381.5, 546.8,390, 546.8,404.5,
  583.8,404.5, 588,401, 612,375, 652,335, 692,295, 728,256, 756,246, 840,338,
  848,354, 866,360, 880,378, 954,450, 954,478, 812,622, 786,624, 783,635.5, 786,658, 804,664, 862,654,
  956,798, 956,832, 868,912, 848,930, 838,934, 760,1020, 724,1020, 672,966, 582,874, 540,880,
  442,970, 404,1020, 380,1020, 290,930, 176,812, 224,744, 322,654, 347,660,
  347,614, 324,612, 240,526, 182,468
);

/** 图2/图7 灰虚线「游客活动区域」像素描点（仅作展示图层；与路由掩码 PAID_AREA 分离） */
export const VISITOR_AREA_FIG2: Pt[] = xy(
  175.1,455.6, 386.6,243.9, 396.2,241.7, 404.6,247.2, 477.7,320.2,
  485.8,325.8, 640.6,325.8, 650.1,323.9, 730.5,243.9, 740.1,241.6,
  748.6,247.3, 952.9,451.6, 958.5,460.0, 956.3,469.5, 871.0,555.1,
  871.5,713.1, 951.2,793.7, 957.7,801.6, 957.5,811.5, 746.5,1023.5,
  737.4,1027.3, 728.3,1023.0, 647.9,943.1, 637.9,942.3, 483.4,943.1,
  403.0,1023.1, 394.0,1027.3, 384.9,1023.3, 174.0,811.3, 174.0,801.4,
  253.2,720.5, 254.5,710.6, 254.5,549.2, 178.9,473.6, 173.2,465.2
);

/** 付费区说明（按 Astra 复核：区分展示线与路由掩码） */
export const PAID_AREA_NOTE =
  "图2、图7灰虚线为游客活动区域示意，非检票围栏；付费区仅为路线估算，7.1H 用于安检缓冲，NH 不据此开放。";

/** 入场依据（简洁终宣口径） */
export const CP33_ENTRY_REFERENCE =
  "普通票：2 号线 5/6 号口 → 南广场 → 7.1H 安检检票进缓冲区；特殊着装普票：分流点 → 涞港路 → 东登录厅；VIP：北广场 → 2/1 馆间直入（17 号线 15 号口可达）。网约车：盈港东路 / 涞港路 / 崧泽大道；私家车：P3 / P8 / 北广场停车场。";

/** 二次入场口径（Official #CP33#参展须知） */
export const REENTRY_NOTE =
  "一票限一人一日内进出活动会场一次（禁止二次入场）；最晚入场 16:00，闭馆 17:00。";

/** 馆门是否朝向馆间对角道 / 十字主通道 / 中央广场（对称适用于 8 个主馆；NH 单独处理） */
export function gateFacesInnerCorridor(gate: HallGate): boolean {
  let bestD = Infinity;
  let qx = gate.outside.x;
  let qy = gate.outside.y;
  for (const p of PATHS) {
    const dx = p.b.x - p.a.x;
    const dy = p.b.y - p.a.y;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? ((gate.outside.x - p.a.x) * dx + (gate.outside.y - p.a.y) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = p.a.x + t * dx;
    const cy = p.a.y + t * dy;
    const d = Math.hypot(gate.outside.x - cx, gate.outside.y - cy);
    if (d < bestD) {
      bestD = d;
      qx = cx;
      qy = cy;
    }
  }
  const vx = gate.outside.x - gate.point.x;
  const vy = gate.outside.y - gate.point.y;
  const vLen = Math.hypot(vx, vy) || 1;
  const toPath = Math.hypot(qx - gate.point.x, qy - gate.point.y) || 1;
  const dotPath = (vx * (qx - gate.point.x) + vy * (qy - gate.point.y)) / (vLen * toPath);
  const dc = Math.hypot(gate.outside.x - MAP_CENTER.x, gate.outside.y - MAP_CENTER.y);
  const toCenter = Math.hypot(MAP_CENTER.x - gate.point.x, MAP_CENTER.y - gate.point.y) || 1;
  const dotCenter =
    (vx * (MAP_CENTER.x - gate.point.x) + vy * (MAP_CENTER.y - gate.point.y)) / (vLen * toCenter);
  return (bestD <= 34 && dotPath > 0.2) || (dc <= 150 && dotCenter > 0.2);
}

/**
 * 场内常用馆门：主馆按几何朝向取面向馆间道 / 十字通道 / 中央广场的门（8 馆对称，各 12–14 扇），
 * 朝外环、卸货区或登录厅背墙的门不作为场内常规出入口；NH 暂留南侧 2 门 + 西侧 1 门。
 * 这是几何筛选，不是当日开放馆门清单。往届 CP2025SP 七馆官方场馆图（2025-10）交叉印证：
 * 开放门只画在邻馆墙（每馆 5 处）与中央广场内侧（2 处），右侧外墙 2 门打红叉、无开放门。
 */
export function isInnerFacingGate(gate: HallGate): boolean {
  if (gate.hall === "NH") return pointInPolygon(gate.outside, PAID_AREA);
  return gateFacesInnerCorridor(gate);
}

/**
 * 往届 CP2025SP 官方七馆场馆图（2025-10-04 文件，图面 2025.10.07–08，用户提供并本地存档）：
 * 每馆 7 处橙色双向门开放（两套镜像模板）+ 右侧外墙 2 门打红叉关闭、无开放门。
 * 方向「top / bottom」按图面：top 为逆时针邻馆侧，bottom 为顺时针邻馆侧；不是 NECC CAD 门号。
 */
export interface Cp2025spHallDoorRef {
  template: "A" | "B";
  top: { to: string; count: number; note?: string };
  bottom: { to: string; count: number; note?: string };
  inner: number;
  outerClosed: number;
  note?: string;
}

export const CP2025SP_HALL_DOOR_REF: Partial<Record<KnownHall, Cp2025spHallDoorRef>> = {
  "1.1H": { template: "A", top: { to: "2.1H", count: 3 }, bottom: { to: "8.1H", count: 2 }, inner: 2, outerClosed: 2 },
  "2.1H": { template: "B", top: { to: "3H", count: 2 }, bottom: { to: "1.1H", count: 3 }, inner: 2, outerClosed: 2 },
  "3H": { template: "A", top: { to: "4.1H", count: 3 }, bottom: { to: "2.1H", count: 2 }, inner: 2, outerClosed: 2 },
  "4.1H": { template: "B", top: { to: "5.1H", count: 2 }, bottom: { to: "3H", count: 3 }, inner: 2, outerClosed: 2 },
  "5.1H": { template: "A", top: { to: "6.1H", count: 3 }, bottom: { to: "4.1H", count: 2 }, inner: 2, outerClosed: 2,
    note: "顶侧另有红箭头「前往出口」→ 5/6 馆间西南出口" },
  "6.1H": { template: "B", top: { to: "8.1H", count: 2, note: "跳过 7.1（往届排队馆）" }, bottom: { to: "5.1H", count: 3 }, inner: 2, outerClosed: 2,
    note: "底侧另有红箭头「前往出口」→ 5/6 馆间西南出口" },
  "8.1H": { template: "B", top: { to: "1.1H", count: 2 }, bottom: { to: "7.1H", count: 3, note: "图面误写「前往 8.1」；朝向 7.1 / 南侧缓冲" }, inner: 2, outerClosed: 2 }
};

const CPSP_ADJ_WAYFINDING: Record<string, string> = {
  "1.1H|2.1H": "往届馆图：邻馆侧长墙门互通（1.1H 3 门 ⇄ 2.1H 3 门）",
  "1.1H|8.1H": "往届馆图：邻馆侧长墙门互通（1.1H 2 门 ⇄ 8.1H 2 门）",
  "2.1H|3H": "往届馆图：邻馆侧长墙门互通（2.1H 2 门 ⇄ 3H 2 门）",
  "3H|4.1H": "往届馆图：邻馆侧长墙门互通（3H 3 门 ⇄ 4.1H 3 门）",
  "4.1H|5.1H": "往届馆图：邻馆侧长墙门互通（4.1H 2 门 ⇄ 5.1H 2 门）",
  "5.1H|6.1H": "往届馆图：邻馆侧长墙门互通（5.1H 3 门 ⇄ 6.1H 3 门；旁有出口）",
  "6.1H|8.1H": "往届馆图：6.1H 顶侧 2 门往 8.1H（经 7.1 侧；8.1H 底侧 3 门朝 7.1/缓冲）"
};

/** 往届 CP2025SP 场馆图的馆间走法提示；非相邻馆经中央广场内侧门 */
export function cpsp2025Wayfinding(from: HallId, to: HallId): string | null {
  if (from === to || from === "TBD" || to === "TBD" || from === "NH" || to === "NH") return null;
  if (from === "7.1H" || to === "7.1H") return null;
  const key = [from, to].sort().join("|");
  return CPSP_ADJ_WAYFINDING[key] ?? "往届馆图：经中央广场内侧 2 门穿行（可到对面馆）";
}

/** Walkable envelope follows the perimeter, not a bounding rectangle. */
export const WALK_AREA = OUTER_RING.slice(0,-1);
export const WALK_BOUNDS = polygonBounds(WALK_AREA);
/** 0 m guide has no dimensioned fountain: this is a schematic exclusion, not a measured basin. */
export const FOUNTAIN = { center: MAP_CENTER, radius: 15 };

/** Solid physical obstacles: exhibition halls, NH, landmark buildings, central commercial ring slices, and solid arcades (商业1-8). */
export const HARD_OBSTACLE_POLYGONS: Pt[][] = [
  ...HALL_ORDER.map(h=>HALLS[h].polygon), ...LANDMARK_BLOCKS.map(b=>b.polygon),
  ...COMMERCIAL_RING_BUILDINGS.map(b=>b.polygon),
  ...ARCADES.map(a=>a.polygon)
];

/**
 * 图2《全馆地图》明确绘制的散场高峰绕行线（绿色虚线）：
 * 4.1H–5.1H 馆间通道在散场高峰关闭后，可沿中央广场西侧外缘弧形绕行通行 4 馆 ↔ 5 馆。
 */
export const PEAK_DETOUR_4_5: Pt[] = xy(
  471.1,542.1, 482.6,551.4, 478.9,567.1, 471.7,582.0, 465.3,597.2,
  461.1,613.1, 459.6,629.7, 460.4,646.0, 463.7,662.1, 469.2,677.7,
  475.9,692.8, 481.4,708.2, 478.4,723.9
);

export interface VenueFacilityPin {
  id: string;
  label: string;
  kind: "info" | "bag" | "dressing" | "medical" | "tea" | "stamp" | "alipay";
  point: Pt;
  hall?: KnownHall;
  detail: string;
}

/** 经 GPT-6.3-Astra 仿射标定后的功能点位（11 处单馆原图 + 6 处图7） */
export const FINAL_FACILITIES: VenueFacilityPin[] = [
  { id: "fac-info-1", label: "咨询·法务", kind: "info", hall: "1.1H", point: { x: 766.7, y: 587.0 }, detail: "1.1H 咨询台（设免费知识产权法律咨询）" },
  { id: "fac-info-2", label: "咨询·30章", kind: "info", hall: "2.1H", point: { x: 610.2, y: 443.1 }, detail: "2.1H 咨询台（常规 30 章集章抽奖）" },
  { id: "fac-info-3", label: "咨询", kind: "info", hall: "3H", point: { x: 522.1, y: 470.3 }, detail: "3H 大会咨询台" },
  { id: "fac-info-4", label: "集邮/咨询", kind: "stamp", hall: "4.1H", point: { x: 425.3, y: 527.4 }, detail: "4.1H 右上角：CP 集邮簿兑换点（25 枚 NFC 邮票）+ 咨询台" },
  { id: "fac-info-5", label: "咨询", kind: "info", hall: "5.1H", point: { x: 409.9, y: 731.8 }, detail: "5.1H 大会咨询台" },
  { id: "fac-info-6", label: "咨询", kind: "info", hall: "6.1H", point: { x: 470.8, y: 786.2 }, detail: "6.1H 大会咨询台" },
  { id: "fac-info-8", label: "咨询", kind: "info", hall: "8.1H", point: { x: 765.3, y: 675.9 }, detail: "8.1H 大会咨询台" },
  { id: "fac-ticket-5", label: "票根/特典", kind: "stamp", hall: "5.1H", point: { x: 256.9, y: 753.3 }, detail: "5.1H CPB87：CPP 随票无料 & 收藏票根领取处（10:00–16:30）" },
  { id: "fac-alipay-5", label: "碰一下", kind: "alipay", hall: "5.1H", point: { x: 287.9, y: 749.0 }, detail: "5.1H CPB73：支付宝「碰一下」兑换点（每日 10:00–15:00）" },
  { id: "fac-dress-5", label: "更衣室", kind: "dressing", hall: "5.1H", point: { x: 290.6, y: 723.3 }, detail: "5.1H 北侧女更衣室 / 男更衣室（东邻 CPS44 公益化妆间）" },
  { id: "fac-bag-6", label: "寄包处", kind: "bag", hall: "6.1H", point: { x: 460.3, y: 918.8 }, detail: "6.1H 下排中偏左寄包处" },
  { id: "fac-sf", label: "顺丰寄存", kind: "bag", point: { x: 533.2, y: 664.2 }, detail: "中央商业圆环南侧偏西：顺丰寄存点" },
  { id: "fac-med", label: "医疗 16m", kind: "medical", point: { x: 419.0, y: 479.0 }, detail: "医疗点：3H 16 米层 / 4.2H 4 号门对面（AED 及救护车待命；非 0m 步行端点）" },
  { id: "fac-tea-nw", label: "姜茶", kind: "tea", point: { x: 547.6, y: 587.8 }, detail: "中央广场红糖姜茶免费派发点（西北）" },
  { id: "fac-tea-ne", label: "姜茶", kind: "tea", point: { x: 615.0, y: 612.5 }, detail: "中央广场红糖姜茶免费派发点（东北）" },
  { id: "fac-tea-se", label: "姜茶", kind: "tea", point: { x: 613.8, y: 643.7 }, detail: "中央广场红糖姜茶免费派发点（东南）" },
  { id: "fac-tea-sw", label: "姜茶", kind: "tea", point: { x: 551.2, y: 688.2 }, detail: "中央广场红糖姜茶免费派发点（西南）" }
];

export const HUB = MAP_CENTER;
