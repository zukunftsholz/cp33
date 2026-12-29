import { TICKETS } from "../data/event";
import {
  ALL_GATES,
  ENTRY_CHANNEL_LIST,
  ENTRY_CHECKPOINTS,
  EXIT_PORTALS,
  EXIT_PORTAL_LIST,
  ENTRY_LOOP,
  ORIGIN_LIST,
  CROWD_SOFT_FACTOR,
  HALLS,
  MAP_METERS_PER_UNIT,
  ORIGINS,
  PAID_AREA,
  hallToGlobal,
  isInnerFacingGate,
  pointInPolygon,
  resolveBlockAnchor,
  type EntryCheckpoint,
  type ExitPortal,
  type HallGate,
  type Pt
} from "../data/map";
import { findIndoorPath } from "./indoorNav";
import {
  GATE_PENALTY_M,
  exteriorDistances,
  hitsBoundary,
  lineFree,
  type NavSearchOptions,
  interiorDistanceM,
  searchGatedPath,
  type GateCandidateSource,
  type GateCandidateTarget
} from "./nav";
import type {
  ArrivalMode,
  BudgetCategory,
  Crowd,
  DayId,
  DepartureMode,
  EntryChannel,
  ExitMode,
  GateRef,
  KnownHall,
  OrderMode,
  OriginId,
  Priority,
  RouteLeg,
  RoutePlan,
  RouteWarning,
  ScheduledStop,
  Stop,
  TicketId,
  TimeWindow
} from "../types";

export type { GateRef, RouteLeg, RoutePlan, ScheduledStop } from "../types";
export type Point = Pt;

export const MAX_QUEUE_MIN = 90;
export const MAX_DWELL_MIN = 240;
/** 不鼓励夜排：非地铁交通方式最早支持 06:00 抵达落客点 / 出口 */
export const EARLIEST_DROP_OFF_MIN = 6 * 60;
/** 官方最晚入场时间 16:00 */
export const LATEST_ARRIVAL_MIN = 16 * 60;

export interface EarliestArrivalMeta {
  min: number;
  note: string;
  presetLabel: string;
}

/**
 * 获取当前到达方式与起点允许的最早到场时间（分钟，Asia/Shanghai）。
 * - 非地铁（公交 / 出租网约 / 停车场）：最早 06:00（不鼓励夜排）
 * - 地铁 2 号线 5/6 号口（国家会展中心站）：往蟠祥路方向（市区→国展）首班 06:09 到站
 *   （往浦东方向首班 05:28，因不鼓励夜排仍不早于 06:00）
 * - 地铁 17 号线 15 号口（国家会展中心站）：往西岑方向（虹桥→国展）首班 06:03 到站
 *   （往虹桥火车站方向首班 06:13）
 * - 已入场 · 中央广场：按票种开闸时间
 */
export function getEarliestArrivalMeta(
  arrivalMode: ArrivalMode = "metro",
  origin: OriginId = "west",
  ticket: TicketId = "regular"
): EarliestArrivalMeta {
  if (origin === "central") {
    const open = TICKETS[ticket].entryMin;
    return {
      min: open,
      note: `已入场，按票种开闸 ${formatHHMM(open)} 起算`,
      presetLabel: `开馆 ${formatHHMM(open)}`
    };
  }
  if (arrivalMode === "metro") {
    if (origin === "north") {
      return {
        min: 6 * 60 + 3,
        note: "17号线国家会展中心站往西岑方向首班 06:03 到站（往虹桥方向首班 06:13）",
        presetLabel: "首班 06:03"
      };
    }
    return {
      min: 6 * 60 + 9,
      note: "2号线国家会展中心站往蟠祥路方向首班 06:09 到站（不鼓励夜排，最早 06:00 起）",
      presetLabel: "首班 06:09"
    };
  }
  return {
    min: EARLIEST_DROP_OFF_MIN,
    note: "不鼓励夜排，落客点 / 停车场最早支持 06:00 起算",
    presetLabel: "最早 06:00"
  };
}

export const PRIORITY_ORDER: Priority[] = ["must", "high", "normal", "low"];

export const PRIORITY_META: Record<Priority, { label: string; short: string; description: string; rank: number }> =
  {
    must: { label: "必去", short: "必去", description: "最想买/最不能错过的目标，路线优先照顾", rank: 0 },
    high: { label: "优先", short: "优先", description: "很想去，时间允许就安排", rank: 1 },
    normal: { label: "顺路", short: "顺路", description: "有兴趣，适合顺路看看", rank: 2 },
    low: { label: "随缘", short: "随缘", description: "有空再去，赶时间可跳过", rank: 3 }
  };

export const ORDER_MODE_META: Record<OrderMode, { label: string; short: string; description: string }> = {
  distance: {
    label: "最少步行",
    short: "少走路",
    description: "从所选起点出发，按馆内分布、馆门与通道估算步行距离，自动找出少走回头路的访问顺序。"
  },
  priority: {
    label: "按优先级",
    short: "优先级",
    description: "先冲手动标记的「热门」摊位/企业，再按 必去 → 优先 → 顺路 → 随缘 就近串联。"
  },
  custom: {
    label: "自定义",
    short: "自定义",
    description: "保持你拖动或手动调整后的顺序，只按当前顺序计算馆门、路径与时间线。"
  }
};

export const CROWD_META: Record<Crowd, { label: string; speed: number; hint: string; softFactor: number }> = {
  calm: { label: "舒适", speed: 72, hint: "步行 72 米/分钟 · 拥堵系数 ×0.4", softFactor: CROWD_SOFT_FACTOR.calm },
  normal: {
    label: "正常",
    speed: 62,
    hint: "步行 62 米/分钟 · 拥堵系数 ×1.0",
    softFactor: CROWD_SOFT_FACTOR.normal
  },
  busy: {
    label: "大客流",
    speed: 50,
    hint: "步行 50 米/分钟 · 拥堵系数 ×1.8",
    softFactor: CROWD_SOFT_FACTOR.busy
  }
};

/** 兼容旧导出名 */
export const UNIT_METERS = MAP_METERS_PER_UNIT;

/* ———————————————————— 坐标与馆内示意定位 ———————————————————— */

export function stopCoord(stop: Stop): Point | null {
  if (stop.hall === "TBD") return null;
  if (typeof stop.gx === "number" && Number.isFinite(stop.gx) && typeof stop.gy === "number" && Number.isFinite(stop.gy)) {
    return { x: stop.gx, y: stop.gy };
  }
  const anchor = resolveBlockAnchor(stop.block, stop.uid || stop.poiId || stop.name);
  const u = stop.u ?? anchor.u;
  const v = stop.v ?? anchor.v;
  return hallToGlobal(stop.hall, u, v);
}

export function haversineUnits(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function walkMinutes(distanceM: number, crowd: Crowd): number {
  if (distanceM <= 0) return 0;
  return Math.max(1, Math.round(distanceM / CROWD_META[crowd].speed));
}

/* ———————————————————— 顺序优化（起点为所选入口） ———————————————————— */

interface SolveNode {
  stop: Stop;
  coord: Point;
}
type Distance = (i: number, j: number) => number;

// Route around booth_blocks.json aisles when registered; otherwise fall back to wall-checked chord/centroid.
function indoor(hall: KnownHall, a: Point, b: Point) {
  const routed = findIndoorPath(hall, a, b);
  if (routed) return routed;
  const { polygon, centroid } = HALLS[hall];
  if (!hitsBoundary(a, b, polygon)) return { points: [a, b], cost: interiorDistanceM(a, b) };
  return { points: [a, centroid, b], cost: interiorDistanceM(a, centroid) + interiorDistanceM(centroid, b) };
}

/**
 * 场内可用馆门：按朝向取面向馆间道 / 十字通道 / 中央广场的馆门（8 馆对称，各 12–14 扇；
 * NH 暂留南 2 + 西 1）。朝外环、卸货区或登录厅背墙的门不作为场内常规出入口。
 * 这是几何筛选，不代表 CP33 当日开放馆门清单。
 */
function exits(stop: Stop | null, p: Point): GateCandidateSource[] {
  if (!stop || stop.hall === "TBD") return [{ gate: null, point: p, initCostM: 0, initRawM: 0 }];
  const hall = stop.hall;
  const inner = HALLS[hall].gates.filter(isInnerFacingGate);
  const gates = inner.length ? inner : HALLS[hall].gates;
  return gates.map((gate) => {
    const path = indoor(hall, p, gate.inside);
    return {
      gate,
      point: gate.outside,
      initCostM: path.cost + GATE_PENALTY_M,
      initRawM: path.cost
    };
  });
}

// One grid traversal per source, not one per pair. The compact rows can be reused
// across reordered trips; the origin is always node n. Intra-hall travel needs no door.
const costRows = new Map<string, Float64Array>();
const freeCostRows = new Map<string, Float64Array>();
const endpoints = [
  ...ALL_GATES.map((g) => g.outside),
  ...ORIGIN_LIST.map((o) => o.point),
  ...ENTRY_CHANNEL_LIST.map((c) => c.inside),
  ...EXIT_PORTAL_LIST.map((e) => e.inside)
];
/** 坐标字符串 key，避免重构复制点对象后 Map 引用失效 */
const ptKey = (p: Point) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
const endpointIndex = new Map(endpoints.map((p, i) => [ptKey(p), i]));

/** 当前票种 / COSER 选项对应的游客入场通道（VIP 一律走 VIP 入口，含 COSER） */
export function entryChannelOf(ticket: TicketId, coser = false): EntryChannel {
  if (ticket === "vip") return "vip";
  return coser ? "coser" : "regular";
}

/** 起点是否在付费区外、需要经检票口入场（中央广场为已入场，直接场内搜索） */
function usesEntryPortal(origin: OriginId): boolean {
  return !ORIGINS[origin].inside;
}

type SearchOpts = NavSearchOptions & {
  ticket?: TicketId;
  coser?: boolean;
  exitMode?: ExitMode;
  departureMode?: DepartureMode;
  exitOrigin?: OriginId;
  /** 入场缓冲（分钟），用于排序时评估真实离场时段（默认 20） */
  queueMin?: number;
};

/** 入口 / 出口在 ENTRY_LOOP 上的投影描述（供外环入场、离场步行共用） */
interface LoopPortal {
  ringEnd: number;
  ringAnchor?: number;
  ringAnchorWeight?: number;
  spur: Pt[];
  outside: Pt;
}

/**
 * 计算节点间步行成本矩阵：节点 0..n-1；起点固定为 start（索引 n），终点为 end（索引 n+1）。
 * reference 离场模式下「起点→终点」是一条开放路径（检票口内侧 → 最可能使用的馆间出口内侧），
 * 其余模式 start === end（闭环 / 回到原点）。外部入场 / 离场步行是固定常数，不影响排序。
 */
function regularEntryFork(): Point {
  const cross = ENTRY_CHECKPOINTS.regular.crossing;
  return cross.length >= 3 ? cross[cross.length - 3] : ENTRY_CHECKPOINTS.regular.inside;
}

/** 普票经 7.1H 蛇形排队完毕后，动态评估从西北门 G19 还是北门 G20 出缓冲馆更近 */
function regularEntrySources(): GateCandidateSource[] {
  const fork = regularEntryFork();
  const gates = ["7.1H-G19", "7.1H-G20"]
    .map((id) => HALLS["7.1H"].gates.find((g) => g.id === id))
    .filter((g): g is HallGate => Boolean(g));
  if (gates.length === 0) {
    return [{ gate: null, point: ENTRY_CHECKPOINTS.regular.inside, initCostM: 0, initRawM: 0 }];
  }
  return gates.map((gate) => {
    const d = interiorDistanceM(fork, gate.inside);
    return { gate, point: gate.outside, initCostM: d, initRawM: d };
  });
}

function costMatrix(
  nodes: SolveNode[],
  start: Point,
  end: Point,
  opts: NavSearchOptions,
  startSources?: GateCandidateSource[]
): Distance {
  const n = nodes.length,
    size = n + 2;
  const matrix = new Float64Array(size * size).fill(Infinity);
  const all: Array<{ stop: Stop | null; coord: Point }> = [
    ...nodes,
    { stop: null, coord: start },
    { stop: null, coord: end }
  ];
  const candidates = all.map(({ stop, coord }, idx) =>
    idx === n && startSources ? startSources : exits(stop, coord)
  );
  for (let i = 0; i < size; i++) {
    const { stop, coord } = all[i];
    const key = [
      i === n && startSources ? "R71" : stop?.hall ?? "O",
      coord.x,
      coord.y,
      opts.avoidCrowd ? opts.crowd : "off"
    ].join(":");
    let row = costRows.get(key);
    let freeRow: Float64Array | undefined;
    for (let j = i + 1; j < size; j++) {
      const other = all[j];
      let best = Infinity;
      if (stop && other.stop && stop.hall !== "TBD" && stop.hall === other.stop.hall) {
        best = indoor(stop.hall, coord, other.coord).cost;
      } else {
        if (!row) {
          row = exteriorDistances(candidates[i], endpoints, { ...opts, withinPaid: true });
          if (costRows.size >= 420) costRows.delete(costRows.keys().next().value!);
          costRows.set(key, row);
        }
        for (const target of candidates[j])
          best = Math.min(best, row[endpointIndex.get(ptKey(target.point))!] + target.initCostM);
        if (!Number.isFinite(best)) {
          // 付费区网格个别点不可达时的兜底（与 solveLeg 的 fallback 一致）
          if (!freeRow) {
            freeRow = freeCostRows.get(key);
            if (!freeRow) {
              freeRow = exteriorDistances(candidates[i], endpoints, opts);
              if (freeCostRows.size >= 420) freeCostRows.delete(freeCostRows.keys().next().value!);
              freeCostRows.set(key, freeRow);
            }
          }
          for (const target of candidates[j])
            best = Math.min(best, freeRow[endpointIndex.get(ptKey(target.point))!] + target.initCostM);
        }
      }
      matrix[i * size + j] = matrix[j * size + i] = best;
    }
  }
  return (i, j) => matrix[i * size + j];
}

/** 精确开链 TSP（Held-Karp）：从起点 n 出发访问全部站点，终点为 n+1（≤13 站） */
function exactPath(n: number, dist: Distance): number[] {
  if (n === 0) return [];
  const size = 1 << n;
  const dp = new Float64Array(size * n).fill(Infinity);
  const parent = new Int16Array(size * n).fill(-1);
  for (let i = 0; i < n; i++) dp[(1 << i) * n + i] = dist(n, i);
  for (let mask = 1; mask < size; mask++) {
    for (let last = 0; last < n; last++) {
      const cur = dp[mask * n + last];
      if (!Number.isFinite(cur)) continue;
      for (let next = 0; next < n; next++) {
        if (mask & (1 << next)) continue;
        const pos = (mask | (1 << next)) * n + next;
        const cost = cur + dist(last, next);
        if (cost < dp[pos] - 1e-8) {
          dp[pos] = cost;
          parent[pos] = last;
        }
      }
    }
  }
  let mask = size - 1,
    last = 0;
  for (let i = 1; i < n; i++) {
    if (dp[mask * n + i] + dist(i, n + 1) < dp[mask * n + last] + dist(last, n + 1) - 1e-8) last = i;
  }
  const order: number[] = [];
  while (last !== -1) {
    order.push(last);
    const prev = parent[mask * n + last];
    mask ^= 1 << last;
    last = prev;
  }
  return order.reverse();
}

/** 最近邻 + 2-opt 开链近似（起点 n、终点 n+1 固定；>13 站使用） */
function approximatePath(n: number, dist: Distance): number[] {
  const remaining = new Set(Array.from({ length: n }, (_, i) => i));
  const order = [n];
  while (remaining.size) {
    let best = -1,
      min = Infinity;
    for (const i of remaining) {
      const d = dist(order[order.length - 1], i);
      if (d < min) {
        min = d;
        best = i;
      }
    }
    if (best < 0) return Array.from({ length: n }, (_, i) => i);
    order.push(best);
    remaining.delete(best);
  }
  order.push(n + 1);
  for (let pass = 0; pass < 65; pass++) {
    let changed = false;
    for (let i = 1; i < n; i++)
      for (let j = i + 1; j <= n; j++) {
        const a = order[i - 1],
          b = order[i],
          c = order[j],
          d = order[j + 1];
        if (dist(a, c) + dist(b, d) + 1e-8 < dist(a, b) + dist(c, d)) {
          order.splice(i, j - i + 1, ...order.slice(i, j + 1).reverse());
          changed = true;
        }
      }
    if (!changed) break;
  }
  return order.slice(1, -1);
}

/** 出口外的外场接驳路径缓存（exit.outside → origin，限付费区外；按人流设置区分） */
const exitApproachCache = new Map<string, OutsideApproach>();

/**
 * 出口外场接驳：从出口门外点到起点，只走付费区外（outsidePaid 网格），
 * 避免旧「外环环线 + 固定 spur」在酒店 / 办公楼窄巷处绕远。失败时退回外环弧线方案。
 */
function buildExitOutsideApproach(
  origin: OriginId,
  exit: ExitPortal,
  crowd: Crowd,
  avoidCrowd: boolean
): OutsideApproach {
  const key = [origin, exit.id, crowd, avoidCrowd ? "1" : "0"].join("|");
  const hit = exitApproachCache.get(key);
  if (hit) return hit;
  const originPoint = ORIGINS[origin].point;
  const res = searchGatedPath(
    [{ gate: null, point: originPoint, initCostM: 0 }],
    [{ gate: null, point: exit.outside, finalCostM: 0 }],
    { crowd, avoidCrowd, outsidePaid: true }
  );
  let approach: OutsideApproach;
  if (res.found) {
    // 网格返回 origin → exit.outside；离场需要反向 exit.outside → origin
    approach = {
      points: [...res.points].reverse().map((p) => ({ x: p.x, y: p.y })),
      distanceM: res.distanceM,
      costM: res.costM
    };
  } else {
    const fb = buildLoopApproach(origin, exit, 0);
    approach = { points: [...fb.points].reverse(), distanceM: fb.distanceM, costM: fb.costM };
  }
  if (exitApproachCache.size > 300) exitApproachCache.delete(exitApproachCache.keys().next().value!);
  exitApproachCache.set(key, approach);
  return approach;
}

export function optimizeStopOrder(
  stops: Stop[],
  mode: OrderMode,
  origin: OriginId = "west",
  opts: SearchOpts = { crowd: "normal", avoidCrowd: true }
): Stop[] {
  const unplaced = stops.filter((s) => s.hall === "TBD");
  const placed = stops.filter((s) => s.hall !== "TBD");
  if (mode === "custom" || placed.length <= 1) return [...placed, ...unplaced];
  const nodes = placed.map((stop) => ({ stop, coord: stopCoord(stop)! }));
  const n = nodes.length;
  const channel = entryChannelOf(opts.ticket ?? "regular", opts.coser ?? false);
  const portalOrigin = usesEntryPortal(origin);
  const startCoord = portalOrigin ? ENTRY_CHECKPOINTS[channel].inside : ORIGINS[origin].point;
  const exitMode: ExitMode = opts.exitMode === "portal" ? "portal" : "reference";
  const isWander = opts.departureMode === "wander";
  const exitOrigin: OriginId = opts.exitOrigin ?? origin;

  const startSources = portalOrigin && channel === "regular" ? regularEntrySources() : undefined;

  const solveOrder = (endCoord: Point, openEnd = false): Stop[] | null => {
    const rawDist = costMatrix(nodes, startCoord, endCoord, opts, startSources);
    const dist: Distance = openEnd ? (i, j) => (j === n + 1 || i === n + 1 ? 0 : rawDist(i, j)) : rawDist;
    const order = n <= 13 ? exactPath(n, dist) : approximatePath(n, dist);
    if (order.length !== n) return null;
    // 闭环（起点=终点）两个方向成本相同：并列时保留输入顺序更靠前的站点在前。
    if (
      !openEnd &&
      Math.hypot(startCoord.x - endCoord.x, startCoord.y - endCoord.y) < 1e-6 &&
      order[0] > order[n - 1]
    )
      order.reverse();
    return order.map((i) => placed[i]);
  };

  if (mode === "distance") {
    if (isWander) {
      const ordered = solveOrder(startCoord, true);
      return [...(ordered ?? placed), ...unplaced];
    }
    if (portalOrigin && exitMode === "reference") {
      // 两个可能的离场时段（15:00 前西出口 / 15:00 后三个出口）分别以其开放路径终点求解，
      // 再用真实时间线（含入场缓冲与到出口步行）比较总距离，避免默认示例被排向未开放的出口。
      let best: { ordered: Stop[]; distanceM: number; costM: number } | null = null;
      for (const exit of EXIT_PORTAL_LIST) {
        const ordered = solveOrder(exit.inside);
        if (!ordered) continue;
        const plan = scheduleRoute(ordered, {
          ticket: opts.ticket ?? "regular",
          queueMin: opts.queueMin ?? 20,
          crowd: opts.crowd,
          origin,
          avoidCrowd: opts.avoidCrowd,
          coser: opts.coser ?? false,
          exitMode: "reference",
          departureMode: opts.departureMode,
          exitOrigin
        });
        if (plan.scheduled.length !== n) continue;
        const distanceM = plan.totalDistanceM;
        const costM = plan.totalCostM;
        if (
          !best ||
          distanceM < best.distanceM - 0.5 ||
          (Math.abs(distanceM - best.distanceM) <= 0.5 && costM < best.costM - 0.5)
        ) {
          best = { ordered, distanceM, costM };
        }
      }
      return [...(best ? best.ordered : placed), ...unplaced];
    }
    const ordered = solveOrder(startCoord);
    return [...(ordered ?? placed), ...unplaced];
  }

  const dist = costMatrix(nodes, startCoord, startCoord, opts, startSources);
  const ordered: Stop[] = [];
  let cursor = n;
  // 先冲手动标记「热门」的摊位 / 企业（内部仍按优先级与就近串联）
  const hotGroup = placed.map((_, i) => i).filter((i) => placed[i].hot === true);
  for (const tier of PRIORITY_ORDER) {
    const sub = hotGroup.filter((i) => placed[i].priority === tier);
    while (sub.length) {
      const next = sub.reduce((a, b) => (dist(cursor, b) < dist(cursor, a) ? b : a));
      ordered.push(placed[next]);
      sub.splice(sub.indexOf(next), 1);
      cursor = next;
    }
  }
  for (const tier of PRIORITY_ORDER) {
    const group = placed.map((_, i) => i).filter((i) => !placed[i].hot && placed[i].priority === tier);
    while (group.length) {
      const next = group.reduce((a, b) => (dist(cursor, b) < dist(cursor, a) ? b : a));
      ordered.push(placed[next]);
      group.splice(group.indexOf(next), 1);
      cursor = next;
    }
  }
  return [...ordered, ...unplaced];
}

/* ———————————————————— 时间工具 ———————————————————— */

export function parseHHMM(value: string | undefined | null): number | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function formatHHMM(totalMin: number): string {
  const safe = Math.max(0, Math.round(totalMin));
  const h = Math.floor(safe / 60) % 24;
  const m = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} 小时` : `${h} 小时 ${r} 分`;
}

/** 粗粒度展示：≥1 km 取 0.1 km；100–999 m 取整到 50 m；更短取整到 10 m */
export function formatDistance(m: number): string {
  if (!Number.isFinite(m) || m <= 0) return "0 m";
  if (m >= 1000) return `约 ${(m / 1000).toFixed(1)} km`;
  if (m >= 100) return `约 ${Math.round(m / 50) * 50} m`;
  return `约 ${Math.max(10, Math.round(m / 10) * 10)} m`;
}

export function windowLabel(window: TimeWindow | null | undefined): string {
  if (!window) return "";
  const s = window.start ? window.start : "";
  const e = window.end ? window.end : "";
  if (s && e) return `${s}–${e}`;
  if (s) return `${s} 起`;
  if (e) return `${e} 前`;
  return "时间窗";
}

/* ———————————————————— 馆门路径求解 ———————————————————— */

export interface ScheduleSettings {
  ticket: TicketId;
  queueMin: number;
  crowd: Crowd;
  origin?: OriginId;
  avoidCrowd?: boolean;
  /** 普通票走「特殊着装（COSER 普票）」通道（东登录厅）；VIP 票自动忽略 */
  coser?: boolean;
  /** 返程离场方式：reference=CP33 官方四个馆间出口（约 15:00 分时切换）；portal=经入场检票口原路 */
  exitMode?: ExitMode;
  /** 离场交通方式（wander 表示闲逛至 17:00 自然闭馆，不计算返程步行） */
  departureMode?: DepartureMode;
  /** 离场目标方位（可选，默认同 origin） */
  exitOrigin?: OriginId;
  /** 到达交通方式（用于确定地铁首班到站 / 非地铁最早 06:00 约束） */
  arrivalMode?: ArrivalMode;
  /** 预计抵达落客点 / 地铁出口时间（分钟，缺省按票种开闸时间） */
  arrivalMin?: number;
}

function gateRef(gate: HallGate | null | undefined): GateRef | null {
  if (!gate) return null;
  return { hall: gate.hall, id: gate.id, index: gate.index, side: gate.side, label: gate.label };
}

function dedupePoints(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const last = out[out.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.08) out.push({ x: p.x, y: p.y });
  }
  return out;
}

function polylineLengthM(points: Point[]): number {
  let units = 0;
  for (let i = 0; i < points.length - 1; i++) {
    units += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  return units * MAP_METERS_PER_UNIT;
}

interface OutsideApproach {
  points: Point[];
  /** 几何估算距离（米） */
  distanceM: number;
  /** 寻路代价（米），外场按实际网格加权；纯外环弧线时与 distanceM 相同 */
  costM: number;
}

/** 线段采样点全部位于付费区外 */
function segmentOutsidePaid(a: Point, b: Point): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 4));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    if (pointInPolygon({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, PAID_AREA)) return false;
  }
  return true;
}

/**
 * 付费区外步行：起点 → 外环入场环（ENTRY_LOOP）→ 接驳 spur → 检票口 / 出口门外点。
 * - 若起点到门外点直线可达、全程在付费区外，且不需要经过外环锚点（如起点就在同一侧），直接短接；
 * - 否则从最近且可见的 4 个外环顶点分别枚举顺 / 逆时针弧，连同连接线一起计分，消除「先反走再掉头」；
 * - 锚点权重让 COSER 橙线优先经过 17/18 号门附近分流点；离场出口 anchorWeight=0 只取最短外环。
 */
function buildLoopApproach(origin: OriginId, portal: LoopPortal, anchorWeight?: number): OutsideApproach {
  const originPoint = ORIGINS[origin].point;
  const weight = anchorWeight ?? portal.ringAnchorWeight ?? 0.25;
  const directLenM =
    Math.hypot(portal.outside.x - originPoint.x, portal.outside.y - originPoint.y) * MAP_METERS_PER_UNIT;
  if (
    lineFree(originPoint, portal.outside) &&
    segmentOutsidePaid(originPoint, portal.outside) &&
    (weight < 0.5 || directLenM <= 150)
  ) {
    const points = dedupePoints([originPoint, portal.outside]);
    const distanceM = polylineLengthM(points);
    return { points, distanceM, costM: distanceM };
  }
  const loop = ENTRY_LOOP;
  const L = loop.length;
  const end = ((portal.ringEnd % L) + L) % L;
  const anchor = loop[(((portal.ringAnchor ?? portal.ringEnd) % L) + L) % L];
  const starts = loop
    .map((p, i) => ({ i, d: Math.hypot(p.x - originPoint.x, p.y - originPoint.y) }))
    .filter((s) => lineFree(originPoint, loop[s.i]))
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  if (!starts.length) {
    let bi = 0;
    let bd = Infinity;
    loop.forEach((p, i) => {
      const d = Math.hypot(p.x - originPoint.x, p.y - originPoint.y);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    starts.push({ i: bi, d: bd });
  }
  let best: { points: Point[]; distanceM: number; score: number } | null = null;
  for (const st of starts) {
    const arcs: number[][] = [];
    const forward: number[] = [];
    for (let i = st.i, guard = 0; guard <= L; guard++) {
      forward.push(i);
      if (i === end) break;
      i = (i + 1) % L;
    }
    arcs.push(forward);
    const backward: number[] = [];
    for (let i = st.i, guard = 0; guard <= L; guard++) {
      backward.push(i);
      if (i === end) break;
      i = (i - 1 + L) % L;
    }
    arcs.push(backward);
    for (const arc of arcs) {
      let arcUnits = 0;
      for (let k = 0; k < arc.length - 1; k++) {
        arcUnits += Math.hypot(loop[arc[k + 1]].x - loop[arc[k]].x, loop[arc[k + 1]].y - loop[arc[k]].y);
      }
      const anchorDist = Math.min(
        ...arc.map((i) => Math.hypot(loop[i].x - anchor.x, loop[i].y - anchor.y))
      );
      const raw: Point[] = [originPoint, ...arc.map((i) => loop[i]), ...portal.spur.slice(1), portal.outside];
      const points = dedupePoints(raw);
      const distanceM = polylineLengthM(points);
      const score = st.d + arcUnits + anchorDist * weight;
      if (!best || score < best.score - 1e-6) best = { points, distanceM, score };
    }
  }
  return { points: best!.points, distanceM: best!.distanceM, costM: best!.distanceM };
}

/** 入场外部步行（按入场通道的官方路线锚点） */
function buildOutsideApproach(origin: OriginId, channel: EntryChannel): OutsideApproach {
  return buildLoopApproach(origin, ENTRY_CHECKPOINTS[channel]);
}

/** 起点 → 票种对应检票口（外环入场步行 + 过检）→ 第一站（馆门选择 + 硬/拥堵避让网格） */
function solveEntryLeg(
  origin: OriginId,
  to: Stop,
  channel: EntryChannel,
  crowd: Crowd,
  avoidCrowd: boolean
): RouteLeg | null {
  const cp = ENTRY_CHECKPOINTS[channel];
  const toCoord = stopCoord(to);
  if (!toCoord) return null;
  const targets: GateCandidateTarget[] = exits(to, toCoord).map(
    ({ gate, point, initCostM, initRawM }) => ({
      gate,
      point,
      finalCostM: initCostM,
      finalRawM: initRawM
    })
  );
  const isRegular = channel === "regular";
  const sources: GateCandidateSource[] = isRegular
    ? regularEntrySources()
    : [{ gate: null, point: cp.inside, initCostM: 0 }];
  let insideRes = searchGatedPath(sources, targets, { crowd, avoidCrowd, withinPaid: true });
  if (!insideRes.found) {
    insideRes = searchGatedPath(sources, targets, { crowd, avoidCrowd });
  }
  if (!insideRes.found) return null;
  const approach = buildOutsideApproach(origin, channel);
  const srcGate = insideRes.sourceGate;
  const tgtGate = insideRes.targetGate;
  const useFork = isRegular && srcGate && cp.crossing.length >= 3;
  // 过检等效折线（outside → 7.1H 排队终点 → 动态选出的 G19/G20）；其余通道为直线
  const cross = useFork
    ? cp.crossing.slice(0, -2)
    : cp.crossing.length >= 2
      ? cp.crossing
      : [cp.outside, cp.inside];
  const crossM = polylineLengthM(cross);
  const points: Point[] = useFork
    ? [...approach.points, ...cross.slice(1), srcGate.inside, srcGate.point, ...insideRes.points]
    : [...approach.points, ...cross.slice(1), ...insideRes.points];
  let interiorM = 0;
  if (tgtGate) {
    const path = indoor(tgtGate.hall, tgtGate.inside, toCoord);
    points.push(tgtGate.point, ...path.points);
    interiorM += path.cost;
  }
  const distanceM = approach.distanceM + crossM + insideRes.distanceM;
  const costM = approach.costM + crossM + insideRes.costM;
  return {
    fromHub: true,
    toHub: false,
    fromStopUid: undefined,
    toStopUid: to.uid,
    distanceM,
    costM,
    walkMin: walkMinutes(costM, crowd),
    sameHall: false,
    fromHall: "TBD",
    toHall: to.hall,
    points: dedupePoints(points),
    gateOut: useFork ? gateRef(srcGate) : null,
    gateIn: gateRef(tgtGate),
    via: "entry",
    entryChannel: channel,
    interiorDistanceM: Math.round(interiorM)
  };
}

/** 最后一站 → 入场检票口内侧 → 过检折线反向 → 外环 → 起点（「经入场口原路」简化模式） */
function solveReturnViaPortal(
  from: Stop,
  origin: OriginId,
  channel: EntryChannel,
  crowd: Crowd,
  avoidCrowd: boolean
): RouteLeg | null {
  const cp = ENTRY_CHECKPOINTS[channel];
  const fromCoord = stopCoord(from);
  if (!fromCoord) return null;
  const sources = exits(from, fromCoord);
  let res = searchGatedPath(sources, [{ gate: null, point: cp.inside, finalCostM: 0 }], {
    crowd,
    avoidCrowd,
    withinPaid: true
  });
  if (!res.found) {
    res = searchGatedPath(sources, [{ gate: null, point: cp.inside, finalCostM: 0 }], {
      crowd,
      avoidCrowd
    });
  }
  if (!res.found) return null;
  const srcGate = res.sourceGate;
  const approach = buildOutsideApproach(origin, channel);
  const cross = cp.crossing.length >= 2 ? cp.crossing : [cp.outside, cp.inside];
  const crossM = polylineLengthM(cross);
  const points: Point[] = [];
  let interiorM = 0;
  if (srcGate) {
    const path = indoor(srcGate.hall, fromCoord, srcGate.inside);
    points.push(...path.points, srcGate.point);
    interiorM += path.cost;
  }
  points.push(...res.points);
  // res.points 已终止于 cp.inside；复用过检 / 排队折线反向（inside → outside），再接 reverse(approach)
  points.push(...[...cross].reverse().slice(1));
  const back = [...approach.points].reverse();
  points.push(...back.slice(1));
  const distanceM = res.distanceM + crossM + approach.distanceM;
  const costM = res.costM + crossM + approach.costM;
  return {
    fromHub: false,
    toHub: true,
    fromStopUid: from.uid,
    toStopUid: undefined,
    distanceM,
    costM,
    walkMin: walkMinutes(costM, crowd),
    sameHall: false,
    fromHall: from.hall,
    toHall: "TBD",
    points: dedupePoints(points),
    gateOut: gateRef(srcGate),
    gateIn: null,
    via: "return",
    entryChannel: channel,
    exitPortal: null,
    interiorDistanceM: Math.round(interiorM)
  };
}

/**
 * 最后一站 → 馆间出口内侧 → 过出口 → 外环 → 起点（reference 模式，按 CP2025SP 官方离场攻略的
 * 出口位置与时段开关；CP33 离场方案未公布，属参考示意）。
 */
function solveReturnViaExit(
  from: Stop,
  origin: OriginId,
  exit: ExitPortal,
  crowd: Crowd,
  avoidCrowd: boolean
): RouteLeg | null {
  const fromCoord = stopCoord(from);
  if (!fromCoord) return null;
  const sources = exits(from, fromCoord);
  let res = searchGatedPath(sources, [{ gate: null, point: exit.inside, finalCostM: 0 }], {
    crowd,
    avoidCrowd,
    withinPaid: true
  });
  if (!res.found) {
    res = searchGatedPath(sources, [{ gate: null, point: exit.inside, finalCostM: 0 }], {
      crowd,
      avoidCrowd
    });
  }
  if (!res.found) return null;
  const srcGate = res.sourceGate;
  const cross = exit.crossing.length >= 2 ? exit.crossing : [exit.inside, exit.outside];
  const crossM = polylineLengthM(cross);
  // 出口门外点 → 起点：优先用只走付费区外的外场网格最短路；失败退回外环弧线
  const approach = buildExitOutsideApproach(origin, exit, crowd, avoidCrowd);
  const points: Point[] = [];
  let interiorM = 0;
  if (srcGate) {
    const path = indoor(srcGate.hall, fromCoord, srcGate.inside);
    points.push(...path.points, srcGate.point);
    interiorM += path.cost;
  }
  points.push(...res.points);
  points.push(...cross.slice(1));
  // approach.points 已是 exit.outside → origin，跳过与 cross 末端重复的 outside
  points.push(...approach.points.slice(1));
  const distanceM = res.distanceM + crossM + approach.distanceM;
  const costM = res.costM + crossM + approach.costM;
  return {
    fromHub: false,
    toHub: true,
    fromStopUid: from.uid,
    toStopUid: undefined,
    distanceM,
    costM,
    walkMin: walkMinutes(costM, crowd),
    sameHall: false,
    fromHall: from.hall,
    toHall: "TBD",
    points: dedupePoints(points),
    gateOut: gateRef(srcGate),
    gateIn: null,
    via: "return",
    entryChannel: null,
    exitPortal: exit.id,
    interiorDistanceM: Math.round(interiorM)
  };
}

/** reference 离场段缓存（同一末站 / 起点 / 出口 / 人流设置） */
const exitLegCache = new Map<string, RouteLeg>();

function cachedReturnViaExit(
  from: Stop,
  origin: OriginId,
  exit: ExitPortal,
  crowd: Crowd,
  avoidCrowd: boolean
): RouteLeg | null {
  const c = stopCoord(from);
  if (!c) return null;
  const key = [from.uid, from.hall, c.x, c.y, origin, crowd, avoidCrowd ? "1" : "0", exit.id].join("|");
  const hit = exitLegCache.get(key);
  if (hit) return { ...hit, points: hit.points };
  const leg = solveReturnViaExit(from, origin, exit, crowd, avoidCrowd);
  if (leg) {
    if (exitLegCache.size > 300) exitLegCache.delete(exitLegCache.keys().next().value!);
    exitLegCache.set(key, leg);
  }
  return leg;
}

/** 末站 → 出口内侧的步行耗时（分钟），用于判断抵达出口时刻是否早于 15:00 */
const reachExitCache = new Map<string, number | null>();

function reachExitMinutes(
  from: Stop,
  exit: ExitPortal,
  crowd: Crowd,
  avoidCrowd: boolean
): number | null {
  const c = stopCoord(from);
  if (!c) return null;
  const key = [from.uid, from.hall, c.x, c.y, exit.id, crowd, avoidCrowd ? "1" : "0"].join("|");
  const hit = reachExitCache.get(key);
  if (hit !== undefined) return hit;
  const sources = exits(from, c);
  let res = searchGatedPath(sources, [{ gate: null, point: exit.inside, finalCostM: 0 }], {
    crowd,
    avoidCrowd,
    withinPaid: true
  });
  if (!res.found) {
    res = searchGatedPath(sources, [{ gate: null, point: exit.inside, finalCostM: 0 }], {
      crowd,
      avoidCrowd
    });
  }
  const minutes = res.found ? walkMinutes(res.costM, crowd) : null;
  if (reachExitCache.size > 400) reachExitCache.delete(reachExitCache.keys().next().value!);
  reachExitCache.set(key, minutes);
  return minutes;
}

/**
 * 往届 CP2025SP 离场图：约 15:00 前西出口（4/5 馆间）开放；约 15:00 起西出口关闭，
 * 西南（5/6 馆间）、北（3H 与北登录厅间）、东（1/8 馆间）启用。
 * 用「末站结束 + 走到出口内侧的耗时」判断能否赶上西出口（严格早于 15:00），
 * 再在开放候选中选寻路代价最小者。
 */
function pickReferenceReturn(
  from: Stop,
  origin: OriginId,
  finishMin: number,
  crowd: Crowd,
  avoidCrowd: boolean
): RouteLeg | null {
  const west = EXIT_PORTALS["west-4-5"];
  const tWest = reachExitMinutes(from, west, crowd, avoidCrowd);
  const westUsable = tWest !== null && finishMin + tWest < 15 * 60;
  const pickBest = (exits: ExitPortal[]) => {
    let best: RouteLeg | null = null;
    for (const exit of exits) {
      const leg = cachedReturnViaExit(from, origin, exit, crowd, avoidCrowd);
      const legCost = leg ? (leg.costM ?? leg.distanceM) : Infinity;
      const bestCost = best ? (best.costM ?? best.distanceM) : Infinity;
      if (
        leg &&
        (!best ||
          legCost < bestCost - 0.01 ||
          (Math.abs(legCost - bestCost) <= 0.01 && leg.distanceM < best.distanceM))
      )
        best = leg;
    }
    return best;
  };
  const lateExits = EXIT_PORTAL_LIST.filter((e) => e.openWhen === "after15");
  if (westUsable) return pickBest([west]) ?? pickBest(lateExits);
  return pickBest(lateExits);
}

/**
 * 计算一段路的真实折线：
 * - 同馆：馆内直达（按 1.16 绕行系数）；
 * - 起点→首站 / 末站→起点（场外起点）：经票种对应的往届参考检票口（普票 7.1H、
 *   COSER 东登录厅、VIP 1/2 馆间），沿外环参考步行带到检票口；
 * - 跨馆 / 馆→馆：枚举出发馆与到达馆的内场可用馆门，由 nav 多源 Dijkstra
 *   在外部步行网格上选最优「出馆门 + 场馆建筑绕行 + 入馆门」组合。
 */
function solveLeg(
  from: Stop | null,
  to: Stop | null,
  originPoint: Point,
  crowd: Crowd,
  avoidCrowd: boolean,
  origin: OriginId = "west",
  channel: EntryChannel = "regular"
): RouteLeg | null {
  const fromCoord = from ? stopCoord(from) : originPoint;
  const toCoord = to ? stopCoord(to) : originPoint;
  if (!fromCoord || !toCoord) return null;

  const fromHall = from?.hall ?? "TBD";
  const toHall = to?.hall ?? "TBD";
  const fromHub = !from;
  const toHub = !to;

  // 起点 → 首站：经票种对应检票口入场（中央广场「已入场」起点跳过）
  if (fromHub && to && usesEntryPortal(origin)) {
    const viaPortal = solveEntryLeg(origin, to, channel, crowd, avoidCrowd);
    if (viaPortal) return viaPortal;
  }
  // 末站 → 起点：portal 模式经入场检票口原路离场并沿外环返回（reference 模式在 scheduleRoute 中按出口单独求解）
  if (toHub && from && usesEntryPortal(origin)) {
    const viaPortal = solveReturnViaPortal(from, origin, channel, crowd, avoidCrowd);
    if (viaPortal) return viaPortal;
  }

  // 同馆直达（含相同位置）
  if (from && to && from.hall === to.hall && from.hall !== "TBD") {
    const path = indoor(from.hall, fromCoord, toCoord);
    const distM = path.cost;
    return {
      fromHub: false,
      toHub: false,
      fromStopUid: from.uid,
      toStopUid: to.uid,
      distanceM: distM,
      costM: distM,
      walkMin: walkMinutes(distM, crowd),
      sameHall: true,
      fromHall,
      toHall,
      points: dedupePoints(path.points),
      gateOut: null,
      gateIn: null,
      via: "same-hall",
      entryChannel: null,
      interiorDistanceM: distM
    };
  }

  const sources = exits(from, fromCoord);
  const targets: GateCandidateTarget[] = exits(to, toCoord).map(
    ({ gate, point, initCostM, initRawM }) => ({
      gate,
      point,
      finalCostM: initCostM,
      finalRawM: initRawM
    })
  );
  let result = searchGatedPath(sources, targets, { crowd, avoidCrowd, withinPaid: true });
  if (!result.found) result = searchGatedPath(sources, targets, { crowd, avoidCrowd });
  if (!result.found) return null;

  const srcGate = result.sourceGate;
  const tgtGate = result.targetGate;
  let interiorM = 0;
  const points: Point[] = [];
  if (srcGate) {
    const path = indoor(srcGate.hall, fromCoord, srcGate.inside);
    points.push(...path.points, srcGate.point);
    interiorM += path.cost;
  }
  points.push(...result.points);
  if (tgtGate) {
    const path = indoor(tgtGate.hall, tgtGate.inside, toCoord);
    points.push(tgtGate.point, ...path.points);
    interiorM += path.cost;
  }
  const distanceM = result.distanceM;
  const costM = result.costM;
  return {
    fromHub,
    toHub,
    fromStopUid: from?.uid,
    toStopUid: to?.uid,
    distanceM,
    costM,
    walkMin: walkMinutes(costM, crowd),
    sameHall: false,
    fromHall,
    toHall,
    points: dedupePoints(points),
    gateOut: gateRef(srcGate),
    gateIn: gateRef(tgtGate),
    via: toHub ? "return" : fromHub ? "entry" : "corridor",
    entryChannel: null,
    interiorDistanceM: Math.round(interiorM)
  };
}

/** 模块级轻量缓存：同一对起终点、同一模式与拥堵避让设置下复用最近一次路径 */
const legCache = new Map<string, RouteLeg>();

function cachedLeg(
  from: Stop | null,
  to: Stop | null,
  origin: OriginId,
  originPoint: Point,
  crowd: Crowd,
  avoidCrowd: boolean,
  channel: EntryChannel = "regular"
): RouteLeg | null {
  const cFrom = from ? stopCoord(from) : originPoint;
  const cTo = to ? stopCoord(to) : originPoint;
  if (!cFrom || !cTo) return null;
  const key = [
    from?.uid ?? `origin:${origin}`,
    from?.hall ?? "O",
    cFrom.x,
    cFrom.y,
    ">",
    to?.uid ?? `origin:${origin}`,
    to?.hall ?? "O",
    cTo.x,
    cTo.y,
    crowd,
    avoidCrowd ? "1" : "0",
    channel
  ].join("|");
  const hit = legCache.get(key);
  let leg: RouteLeg | null;
  if (hit) {
    leg = { ...hit, points: hit.points };
  } else {
    leg = solveLeg(from, to, originPoint, crowd, avoidCrowd, origin, channel);
    if (leg) {
      if (legCache.size > 600) {
        const firstKey = legCache.keys().next().value;
        if (firstKey !== undefined) legCache.delete(firstKey);
      }
      legCache.set(key, leg);
    }
  }
  if (!leg) return null;
  // 停靠点 uid 随行程变化，缓存命中时仍需回填当前 uid
  return { ...leg, fromStopUid: from?.uid, toStopUid: to?.uid };
}

/* ———————————————————— 时间线计算 ———————————————————— */

export function scheduleRoute(stops: Stop[], settings: ScheduleSettings): RoutePlan {
  const { ticket, queueMin, crowd } = settings;
  const origin: OriginId = settings.origin ?? "west";
  const avoidCrowd = settings.avoidCrowd ?? true;
  const channel = entryChannelOf(ticket, settings.coser ?? false);
  const exitMode: ExitMode = settings.exitMode === "portal" ? "portal" : "reference";
  const departureMode: DepartureMode = settings.departureMode ?? "metro";
  const arrivalMode: ArrivalMode = settings.arrivalMode ?? "metro";
  const exitOrigin: OriginId = settings.exitOrigin ?? origin;
  const entryCp = ENTRY_CHECKPOINTS[channel];
  const originDef = ORIGINS[origin];
  const originPoint = originDef.point;
  const ticketInfo = TICKETS[ticket];
  const earliestMeta = getEarliestArrivalMeta(arrivalMode, origin, ticket);
  const rawArrivalMin =
    typeof settings.arrivalMin === "number" && Number.isFinite(settings.arrivalMin)
      ? Math.round(settings.arrivalMin)
      : ticketInfo.entryMin;
  const arrivalMin = Math.max(earliestMeta.min, Math.min(LATEST_ARRIVAL_MIN, rawArrivalMin));
  const preGateWaitMin = Math.max(0, ticketInfo.entryMin - arrivalMin);
  const entryBufferMin = Math.max(0, Math.round(queueMin));
  const departHubMin = Math.max(arrivalMin, ticketInfo.entryMin) + entryBufferMin;

  const placed = stops.filter((s) => s.hall !== "TBD");
  const unplaced = stops.filter((s) => s.hall === "TBD");
  const warnings: RouteWarning[] = [];

  const legs: RouteLeg[] = [];
  let prevStop: Stop | null = null;
  for (const stop of placed) {
    const leg = cachedLeg(prevStop, stop, origin, originPoint, crowd, avoidCrowd, channel);
    if (!leg) {
      unplaced.push(...placed.splice(legs.length));
      warnings.push({
        id: "disconnected",
        severity: "danger",
        title: "未找到安全的通行路径",
        detail: "路线已在断点前停止，请调整起点或站点。"
      });
      break;
    }
    legs.push(leg);
    prevStop = stop;
  }

  const scheduled: ScheduledStop[] = [];
  let currentMin = departHubMin;
  let totalDistanceM = 0;
  let totalCostM = 0;
  let totalWalkMin = 0;
  let totalDwellMin = 0;
  let totalWaitMin = 0;

  for (let i = 0; i < placed.length; i++) {
    const stop = placed[i];
    const leg = legs[i];
    if (!leg) continue;
    const walkMin = leg.walkMin;
    const arrival = currentMin + walkMin;
    let start = arrival;
    let wait = 0;
    let waitReason: string | undefined;
    let windowLate = false;
    const wStart = parseHHMM(stop.window?.start);
    const wEnd = parseHHMM(stop.window?.end);
    if (wStart !== null && arrival < wStart) {
      start = wStart;
      wait = wStart - arrival;
      waitReason = "等待时间窗开始";
    }
    if (wEnd !== null && arrival > wEnd) windowLate = true;
    const dwell = Math.max(0, Math.round(stop.dwellMin || 0));
    const end = start + dwell;
    scheduled.push({
      stop,
      order: i + 1,
      arriveMin: arrival,
      startMin: start,
      endMin: end,
      waitMin: wait,
      walkBeforeM: leg.distanceM,
      walkBeforeMin: walkMin,
      waitReason,
      windowLate
    });
    totalDistanceM += leg.distanceM;
    totalCostM += leg.costM ?? leg.distanceM;
    totalWalkMin += walkMin;
    totalDwellMin += dwell;
    totalWaitMin += wait;
    currentMin = end;
  }

  // 返程段在参观时间线确定后计算：wander 模式闲逛至 17:00 自然闭馆（无强制离场折返步行）
  const lastStopEndMin = currentMin;
  let returnLeg: RouteLeg | null = null;
  if (prevStop && departureMode !== "wander") {
    returnLeg =
      usesEntryPortal(exitOrigin) && exitMode === "reference"
        ? pickReferenceReturn(prevStop, exitOrigin, lastStopEndMin, crowd, avoidCrowd)
        : cachedLeg(prevStop, null, exitOrigin, ORIGINS[exitOrigin].point, crowd, avoidCrowd, channel);
  }
  let finishMin: number | null = null;
  let returnMin: number | null = null;
  if (prevStop && departureMode === "wander") {
    finishMin = lastStopEndMin;
    returnMin = Math.max(lastStopEndMin, 17 * 60);
    const roamMin = 17 * 60 - lastStopEndMin;
    if (roamMin > 0) {
      warnings.push({
        id: "wander-close",
        severity: "info",
        title: `闲逛至 17:00 自然闭馆`,
        detail: `最后一站结束后还有约 ${formatDuration(roamMin)} 自由逛展时间，无强制离场折返步行。`
      });
    }
  } else if (prevStop && returnLeg) {
    totalDistanceM += returnLeg.distanceM;
    totalCostM += returnLeg.costM ?? returnLeg.distanceM;
    totalWalkMin += returnLeg.walkMin;
    finishMin = lastStopEndMin;
    returnMin = finishMin + returnLeg.walkMin;
  }
  if (scheduled.length > 0 && preGateWaitMin > 0) {
    warnings.push({
      id: "early-queue",
      severity: "info",
      title: `提前到场候场 ${formatDuration(preGateWaitMin)}`,
      detail: `${formatHHMM(arrivalMin)} 抵达${originDef.short}，需候场排队至 ${ticketInfo.entry} 开闸，再预留 ${entryBufferMin} 分钟安检入场。官方不鼓励夜排，请注意保暖。`
    });
  }
  if (scheduled.length > 0 && departHubMin > 16 * 60) {
    warnings.push({
      id: "late-entry",
      severity: "danger",
      title: "入场缓冲后已过 16:00 最晚入场",
      detail: `预计 ${formatHHMM(departHubMin)} 才开始步行入场，已晚于 16:00 最晚入场时间。请缩短入场缓冲、提前出发或删减前面的停留。`
    });
  }

  for (const s of scheduled) {
    if (s.windowLate) {
      warnings.push({
        id: `late-${s.stop.uid}`,
        severity: "danger",
        title: `可能错过「${s.stop.name}」的时间窗`,
        detail: `预计 ${formatHHMM(s.arriveMin)} 到达，晚于时间窗 ${windowLabel(s.stop.window)}。建议提高优先级、调整顺序，或确认是否仍可参与。`,
        stopUid: s.stop.uid
      });
    }
    const wEnd = parseHHMM(s.stop.window?.end);
    if (wEnd !== null && s.arriveMin <= wEnd && s.endMin > wEnd) {
      warnings.push({
        id: `over-window-${s.stop.uid}`,
        severity: "warning",
        title: `停留会超出「${s.stop.name}」时间窗`,
        detail: `预计 ${formatHHMM(s.arriveMin)} 到达，停留后 ${formatHHMM(s.endMin)} 离开，超过时间窗结束 ${formatHHMM(wEnd)}；可缩短停留或提前到达。`,
        stopUid: s.stop.uid
      });
    }
  }
  if (
    finishMin !== null &&
    usesEntryPortal(origin) &&
    exitMode === "reference" &&
    finishMin >= 14 * 60 + 35 &&
    finishMin <= 15 * 60 + 20
  ) {
    warnings.push({
      id: "exit-window",
      severity: "warning",
      title: "临近 15:00 出口切换窗口",
      detail:
        "往届西出口约 15:00 关闭，西南 / 北 / 东出口约 15:00 启用；本路线按抵达出口的时刻选择，现场可能提前调整，请留意广播与指示牌。"
    });
  }
  if (scheduled.some((s) => s.waitMin > 0)) {
    const totalWait = scheduled.reduce((sum, s) => sum + s.waitMin, 0);
    warnings.push({
      id: "window-wait",
      severity: "info",
      title: `时间窗带来 ${totalWait} 分钟等待`,
      detail: "路线会按时间窗顺延开始时间。可把附近顺路点排到前面，或稍晚出发。"
    });
  }
  const endCheckMin = departureMode === "wander" ? (prevStop ? lastStopEndMin : null) : returnMin;
  if (endCheckMin !== null && endCheckMin > 17 * 60) {
    warnings.push({
      id: "after-close",
      severity: "danger",
      title: "预计闭馆（17:00）后结束",
      detail:
        departureMode === "wander"
          ? `当前最后一站预计 ${formatHHMM(endCheckMin)} 结束，已超过 17:00 闭馆时间。请删减站点或缩短停留。`
          : `当前路线预计 ${formatHHMM(endCheckMin)} 回到${ORIGINS[exitOrigin].short}。请删减站点、缩短停留时间或切换到「最少步行」；16:00 后停止入场，17:00 闭馆。`
    });
  } else if (endCheckMin !== null && endCheckMin > 16 * 60 + 20 && scheduled.length >= 6) {
    warnings.push({
      id: "too-tight",
      severity: "warning",
      title: "节奏偏满，建议留 20% 机动",
      detail:
        departureMode === "wander"
          ? `最后一站预计 ${formatHHMM(endCheckMin)} 结束，接近 17:00 闭馆；建议把 1–2 个「顺路 / 随缘」站点设为备选。`
          : `预计 ${formatHHMM(endCheckMin)} 回到${ORIGINS[exitOrigin].short}，热门摊位排队、找摊与限流会让实际用时更长。建议把 1–2 个「顺路 / 随缘」站点设为备选。`
    });
  }
  if (unplaced.length > 0 && !warnings.some((w) => w.id === "disconnected")) {
    warnings.push({
      id: "unplaced",
      severity: "warning",
      title: `${unplaced.length} 个地点待定位`,
      detail: "在站点详情里手动选择所在馆号，它就会加入路线与时间线。"
    });
  }
  if (ticket === "regular" && queueMin < 15 && placed.length >= 4) {
    warnings.push({
      id: "queue-short",
      severity: "info",
      title: "入场缓冲较短",
      detail: "普通票 10:00 起入场，热门展位与特典领取建议至少预留 20 分钟排队、安检与找馆时间。"
    });
  }
  if (scheduled.length > 0 && usesEntryPortal(origin)) {
    const exit = returnLeg?.exitPortal ? EXIT_PORTALS[returnLeg.exitPortal] : null;
    const returnNote = exit
      ? `返程走 CP33 官方馆间出口：${exit.short}。`
      : exitMode === "reference"
        ? `返程按原入场口回到${originDef.short}。`
        : `返程从原入场口回到${originDef.short}。`;
    warnings.push({
      id: "entry-portal",
      severity: "info",
      title: `入场：${entryCp.short}`,
      detail: `${entryCp.blurb} ${returnNote}`
    });
  }
  if (avoidCrowd && placed.length >= 3) {
    warnings.push({
      id: "soft-obstacles",
      severity: "info",
      title: `已开启拥堵避让（${CROWD_META[crowd].label} ×${CROWD_META[crowd].softFactor}）`,
      detail:
        "优先绕开排队区、核验区、中央环道、入口前区与馆间窄道；距离按几何估算，时间按人流折算。"
    });
  }
  if (scheduled.length === 0 && unplaced.length === 0) {
    warnings.push({
      id: "empty",
      severity: "info",
      title: "还没有停靠点",
      detail: "去「发现」页加入已官宣展位、专区街道，或添加你自己的摊位号，路线会自动生成。"
    });
  }

  return {
    scheduled,
    unplaced,
    legs,
    returnLeg,
    totalDistanceM,
    totalCostM,
    totalWalkMin,
    totalDwellMin,
    totalWaitMin,
    entryBufferMin,
    arrivalMin,
    preGateWaitMin,
    earliestArrivalMin: earliestMeta.min,
    finishMin,
    returnMin,
    departHubMin,
    origin,
    originPoint,
    entryChannel: channel,
    exitMode,
    warnings
  };
}

/** 馆门全名（含内部 G 索引，仅详情 / 调试用）：`5.1H 北侧 G01` */
export function formatGate(gate: GateRef | null | undefined): string {
  return gate ? `${gate.hall} ${gate.label}` : "";
}

/** 面向用户的方位描述（不使用现场不存在的 G 编号）：`5.1H 北侧` */
export function gateDirection(gate: GateRef | null | undefined): string {
  return gate ? `${gate.hall} ${gate.side}` : "";
}

/** 某一段路线的馆门 / 付费区说明（站点卡片用） */
export function legGateHint(leg: RouteLeg | undefined | null): string | null {
  if (!leg) return null;
  if (leg.via === "same-hall") return "同馆步行";
  const cp = leg.entryChannel ? ENTRY_CHECKPOINTS[leg.entryChannel] : null;
  if (leg.fromHub && cp) {
    const outHint = leg.gateOut ? `（经 ${gateDirection(leg.gateOut)} 出缓冲馆）` : "";
    return leg.gateIn
      ? `从${cp.short}入场${outHint} · 经 ${gateDirection(leg.gateIn)} 入馆`
      : `从${cp.short}入场${outHint}`;
  }
  if (leg.toHub && leg.exitPortal) {
    const ex = EXIT_PORTALS[leg.exitPortal];
    return leg.gateOut
      ? `经 ${gateDirection(leg.gateOut)} 出馆 · 从${ex.short}离场`
      : `从${ex.short}离场`;
  }
  if (leg.toHub && cp) {
    return leg.gateOut
      ? `经 ${gateDirection(leg.gateOut)} 出馆 · 从${cp.short}离场`
      : `从${cp.short}离场`;
  }
  if (leg.gateOut && leg.gateIn) return `${gateDirection(leg.gateOut)} 出 → ${gateDirection(leg.gateIn)} 入`;
  if (leg.gateIn) return `经 ${gateDirection(leg.gateIn)} 入馆`;
  if (leg.gateOut) return `经 ${gateDirection(leg.gateOut)} 出馆`;
  return null;
}

/** 汇总整条路线的连续折线（起点 → 各站 → 回起点），供 2D/3D 渲染 */
export function routePolyline(plan: RoutePlan): Point[] {
  const pts: Point[] = [{ ...plan.originPoint }];
  for (const leg of plan.legs) {
    for (const p of leg.points) {
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.08) pts.push(p);
    }
  }
  if (plan.returnLeg) {
    for (const p of plan.returnLeg.points) {
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.08) pts.push(p);
    }
  }
  return pts;
}

/** 折线路径转 SVG（直线段 + 圆角连接；不做会切角的样条平滑） */
export function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

/** 兼容旧导出：装饰性样条平滑（不再用于穿建筑的步行路径） */
export function smoothPath(points: Point[]): string {
  if (points.length <= 2) return pointsToSvgPath(points);
  const d: string[] = [`M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d.push(
      `C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }
  return d.join(" ");
}

/* ———————————————————— 预算 ———————————————————— */

export const BUDGET_META: Record<BudgetCategory, { label: string; emoji: string; tone: string }> = {
  book: {
    label: "同人本 / 刊物",
    emoji: "📚",
    tone: "bg-[#FFE5CC] text-[#6B2B00] dark:bg-[#2B1200] dark:text-[#FFCB99]"
  },
  goods: {
    label: "周边 / 谷子",
    emoji: "🎁",
    tone: "bg-[#D5EEFF] text-[#053A5C] dark:bg-[#00233D] dark:text-[#99DBFF]"
  },
  food: { label: "餐饮", emoji: "🍜", tone: "bg-[#CCF5E6] text-[#074A34] dark:bg-[#002B1C] dark:text-[#7CF0C4]" },
  transport: {
    label: "交通",
    emoji: "🚇",
    tone: "bg-[#FFF1BD] text-[#593A00] dark:bg-[#2E2000] dark:text-[#FFE082]"
  },
  other: {
    label: "其他 / 应急",
    emoji: "🧰",
    tone: "bg-[#E2EFF7] text-[#28485E] dark:bg-[#001829] dark:text-[#A3D5F2]"
  }
};

export interface BudgetSummary {
  ticketCost: number;
  items: Array<{ stop: Stop; category: BudgetCategory; amount: number; bought: boolean }>;
  byCategory: Array<{ category: BudgetCategory; amount: number }>;
  plannedTotal: number;
  boughtTotal: number;
  remaining: number;
}

export function budgetSummary(stops: Stop[], ticket: TicketId): BudgetSummary {
  const ticketCost = TICKETS[ticket].price;
  const items: BudgetSummary["items"] = [];
  const catMap = new Map<BudgetCategory, number>();
  let plannedTotal = ticketCost;
  let boughtTotal = ticketCost;
  for (const stop of stops) {
    if (!stop.budget || !Number.isFinite(stop.budget.amount) || stop.budget.amount <= 0) continue;
    const amount = Math.round(stop.budget.amount);
    items.push({ stop, category: stop.budget.category, amount, bought: stop.budget.bought });
    plannedTotal += amount;
    if (stop.budget.bought) boughtTotal += amount;
    catMap.set(stop.budget.category, (catMap.get(stop.budget.category) ?? 0) + amount);
  }
  const byCategory = (Object.keys(BUDGET_META) as BudgetCategory[])
    .map((category) => ({ category, amount: catMap.get(category) ?? 0 }))
    .filter((x) => x.amount > 0);
  return { ticketCost, items, byCategory, plannedTotal, boughtTotal, remaining: 0 };
}

export interface CombinedBudgetItem {
  day: DayId;
  stop: Stop;
  category: BudgetCategory;
  amount: number;
  bought: boolean;
}

export interface CombinedBudgetSummary {
  ticketCost: number;
  ticketsByDay: Array<{ day: DayId; ticket: TicketId; price: number }>;
  items: CombinedBudgetItem[];
  byCategory: Array<{ category: BudgetCategory; amount: number }>;
  plannedTotal: number;
  boughtTotal: number;
}

export function combinedBudgetSummary(
  entries: Array<{ day: DayId; stops: Stop[]; ticket: TicketId }>
): CombinedBudgetSummary {
  let ticketCost = 0;
  let plannedTotal = 0;
  let boughtTotal = 0;
  const ticketsByDay: CombinedBudgetSummary["ticketsByDay"] = [];
  const items: CombinedBudgetItem[] = [];
  const catMap = new Map<BudgetCategory, number>();

  for (const entry of entries) {
    const price = TICKETS[entry.ticket].price;
    ticketCost += price;
    plannedTotal += price;
    boughtTotal += price;
    ticketsByDay.push({ day: entry.day, ticket: entry.ticket, price });

    for (const stop of entry.stops) {
      if (!stop.budget || !Number.isFinite(stop.budget.amount) || stop.budget.amount <= 0) continue;
      const amount = Math.round(stop.budget.amount);
      items.push({ day: entry.day, stop, category: stop.budget.category, amount, bought: stop.budget.bought });
      plannedTotal += amount;
      if (stop.budget.bought) boughtTotal += amount;
      catMap.set(stop.budget.category, (catMap.get(stop.budget.category) ?? 0) + amount);
    }
  }

  const byCategory = (Object.keys(BUDGET_META) as BudgetCategory[])
    .map((category) => ({ category, amount: catMap.get(category) ?? 0 }))
    .filter((x) => x.amount > 0);

  return { ticketCost, ticketsByDay, items, byCategory, plannedTotal, boughtTotal };
}
