import {
  CROWD_SOFT_FACTOR,
  FOUNTAIN,
  HARD_OBSTACLE_POLYGONS,
  MAP_H,
  MAP_METERS_PER_UNIT,
  MAP_W,
  PAID_AREA,
  SOFT_ZONES,
  WALK_AREA,
  WALK_BOUNDS,
  ORIGINS,
  mix,
  offset,
  pointInPolygon,
  polygonBounds,
  type HallGate,
  type Pt,
  type SoftZone
} from "../data/map";
import type { Crowd } from "../types";

/**
 * 步行导航网格与馆门路径搜索。
 * 建筑障碍不可穿越；室外路径对建模轮廓保留保守安全余量（硬净空 + 贴墙惩罚）。
 */
export const NAV_CELL = 4;
export const OUTDOOR_CLEARANCE = 2.4;
export const WALL_COMFORT_MARGIN = 6.5;
const WALL_COMFORT_PENALTY = 0.65;
const COLS = Math.ceil(MAP_W / NAV_CELL);
const ROWS = Math.ceil(MAP_H / NAV_CELL);
const SIZE = COLS * ROWS;
const ORTH_M = NAV_CELL * MAP_METERS_PER_UNIT;
const DIAG_M = ORTH_M * Math.SQRT2;
const GATE_PENALTY_M = 14;

const OBSTACLE_BOUNDS = HARD_OBSTACLE_POLYGONS.map((poly) => ({ poly, bounds: polygonBounds(poly) }));

/* ———————————————————— 拥堵避让权重场 ———————————————————— */

function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return (px - ax) ** 2 + (py - ay) ** 2;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
}

function softZoneWeightAt(zone: SoftZone, x: number, y: number): number {
  const shape = zone.shape;
  if (shape.type === "circle") {
    const r = shape.radius;
    return (x - shape.center.x) ** 2 + (y - shape.center.y) ** 2 <= r * r ? zone.weight : 0;
  }
  if (shape.type === "capsule") {
    const { a, b, radius } = shape;
    return distToSegmentSq(x, y, a.x, a.y, b.x, b.y) <= radius * radius ? zone.weight : 0;
  }
  const r2 = shape.radius * shape.radius;
  const pts = shape.points;
  for (let i = 0; i < pts.length - 1; i++) {
    if (distToSegmentSq(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= r2) return zone.weight;
  }
  return 0;
}

function insideHardObstacle(x: number, y: number): boolean {
  if ((x - FOUNTAIN.center.x) ** 2 + (y - FOUNTAIN.center.y) ** 2 <= FOUNTAIN.radius * FOUNTAIN.radius) return true;
  for (const { poly, bounds } of OBSTACLE_BOUNDS) {
    if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) continue;
    if (pointInPolygon({ x, y }, poly)) return true;
  }
  return false;
}

export function isPointFree(pt: Pt): boolean {
  if (pt.x < WALK_BOUNDS.minX || pt.x > WALK_BOUNDS.maxX || pt.y < WALK_BOUNDS.minY || pt.y > WALK_BOUNDS.maxY) {
    return false;
  }
  return pointInPolygon(pt, WALK_AREA) && !insideHardObstacle(pt.x, pt.y);
}

function cross(a: Pt, b: Pt, c: Pt) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** Exact closed-segment test: even a grazing contact at a chamfer is not a shortcut. */
export function hitsBoundary(a: Pt, b: Pt, poly: Pt[]): boolean {
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x),
    y0 = Math.min(a.y, b.y),
    y1 = Math.max(a.y, b.y);
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const c = poly[j],
      d = poly[i];
    if (Math.max(c.x, d.x) < x0 || Math.min(c.x, d.x) > x1 || Math.max(c.y, d.y) < y0 || Math.min(c.y, d.y) > y1)
      continue;
    if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return true;
  }
  return false;
}

function distPointToPolySq(x: number, y: number, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegmentSq(x, y, poly[j].x, poly[j].y, poly[i].x, poly[i].y);
    if (d < best) best = d;
  }
  return best;
}

/** 距最近建筑轮廓、喷泉边缘或外环边界的保守距离（已扣除喷泉半径） */
export function outdoorClearanceAt(pt: Pt): number {
  const fDist = Math.hypot(pt.x - FOUNTAIN.center.x, pt.y - FOUNTAIN.center.y) - FOUNTAIN.radius;
  if (fDist <= 0) return fDist;
  let minSq = fDist * fDist;
  const maxR = WALL_COMFORT_MARGIN + 2;
  for (const { poly, bounds } of OBSTACLE_BOUNDS) {
    if (
      pt.x < bounds.minX - maxR ||
      pt.x > bounds.maxX + maxR ||
      pt.y < bounds.minY - maxR ||
      pt.y > bounds.maxY + maxR
    ) {
      continue;
    }
    const d2 = distPointToPolySq(pt.x, pt.y, poly);
    if (d2 < minSq) minSq = d2;
  }
  const outerSq = distPointToPolySq(pt.x, pt.y, WALK_AREA);
  if (outerSq < minSq) minSq = outerSq;
  return Math.sqrt(minSq);
}

/** Exact segment-to-point distance helper used for conservative edge clearance */
function segmentMinClearance(a: Pt, b: Pt): number {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 1.5));
  let best = Infinity;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const d = outdoorClearanceAt({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (d < best) best = d;
    if (best < OUTDOOR_CLEARANCE) return best;
  }
  return best;
}

function clearEdge(a: Pt, b: Pt, minClearance = 0): boolean {
  if (distToSegmentSq(FOUNTAIN.center.x, FOUNTAIN.center.y, a.x, a.y, b.x, b.y) <= (FOUNTAIN.radius + minClearance) ** 2)
    return false;
  for (const { poly, bounds } of OBSTACLE_BOUNDS) {
    if (
      Math.max(a.x, b.x) < bounds.minX - minClearance ||
      Math.min(a.x, b.x) > bounds.maxX + minClearance ||
      Math.max(a.y, b.y) < bounds.minY - minClearance ||
      Math.min(a.y, b.y) > bounds.maxY + minClearance
    )
      continue;
    if (hitsBoundary(a, b, poly)) return false;
  }
  if (hitsBoundary(a, b, WALK_AREA)) return false;
  if (minClearance > 0 && segmentMinClearance(a, b) < minClearance) return false;
  return true;
}

export function lineFree(a: Pt, b: Pt): boolean {
  return isPointFree(a) && isPointFree(b) && clearEdge(a, b);
}

const directions = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1]
];
const strides = directions.map(([dx, dy]) => dy * COLS + dx);

/** Cache legal links, not just free cell centers: thin door jambs fit between samples. */
interface NavGrid {
  blocked: Uint8Array;
  softWeight: Float32Array;
  wallPenalty: Float32Array;
  links: Uint8Array;
  paid: Uint8Array;
}
let gridCache: NavGrid | null = null;
function getGrid(): NavGrid {
  if (gridCache) return gridCache;
  const blocked = new Uint8Array(SIZE);
  const softWeight = new Float32Array(SIZE);
  const wallPenalty = new Float32Array(SIZE);
  const links = new Uint8Array(SIZE);
  const paid = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    const pt = cellCenter(i);
    if (!isPointFree(pt)) {
      blocked[i] = 1;
      continue;
    }
    const clr = outdoorClearanceAt(pt);
    if (clr < OUTDOOR_CLEARANCE) {
      blocked[i] = 1;
      continue;
    }
    if (clr < WALL_COMFORT_MARGIN) {
      const ratio = 1 - (clr - OUTDOOR_CLEARANCE) / (WALL_COMFORT_MARGIN - OUTDOOR_CLEARANCE);
      wallPenalty[i] = WALL_COMFORT_PENALTY * ratio * ratio;
    }
    if (pointInPolygon(pt, PAID_AREA)) paid[i] = 1;
    let w = 0;
    for (const zone of SOFT_ZONES) w += softZoneWeightAt(zone, pt.x, pt.y);
    softWeight[i] = Math.min(0.6, w);
  }
  for (let i = 0; i < SIZE; i++) {
    if (blocked[i]) continue;
    const a = cellCenter(i);
    for (let d = 0; d < 4; d++) {
      const j = i + strides[d];
      if (blocked[j]) continue;
      const [dx, dy] = directions[d];
      if (dx && dy && (blocked[i + dx] || blocked[i + dy * COLS])) continue;
      if (!clearEdge(a, cellCenter(j), OUTDOOR_CLEARANCE)) continue;
      links[i] |= 1 << d;
      links[j] |= 1 << (d + 4);
    }
  }
  // Only retain the component containing the west entrance, excluding enclosed pockets.
  const seen = new Uint8Array(SIZE);
  const start = ORIGINS.west.point;
  const queue = [Math.floor(start.y / NAV_CELL) * COLS + Math.floor(start.x / NAV_CELL)];
  seen[queue[0]] = 1;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    for (let d = 0; d < 8; d++) {
      const j = i + strides[d];
      if (links[i] & (1 << d) && !seen[j]) {
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  for (let i = 0; i < SIZE; i++) if (!seen[i]) blocked[i] = 1;
  gridCache = { blocked, softWeight, wallPenalty, links, paid };
  return gridCache;
}

function nearestFreeCell(
  pt: Pt,
  maxRing = 7,
  grid?: NavGrid,
  paidOnly = false,
  outsideOnly = false
): number {
  if (!isPointFree(pt)) return -1;
  const inPaid = pointInPolygon(pt, PAID_AREA);
  if (paidOnly && !inPaid) return -1;
  if (outsideOnly && inPaid) return -1;
  const g = grid ?? getGrid();
  const allowed = (idx: number) =>
    !g.blocked[idx] && (!paidOnly || g.paid[idx] === 1) && (!outsideOnly || g.paid[idx] === 0);
  const c0 = Math.max(0, Math.min(COLS - 1, Math.floor(pt.x / NAV_CELL)));
  const r0 = Math.max(0, Math.min(ROWS - 1, Math.floor(pt.y / NAV_CELL)));
  const centerIdx = r0 * COLS + c0;
  if (allowed(centerIdx) && clearEdge(pt, cellCenter(centerIdx))) return centerIdx;
  let best = -1;
  let bestD = Infinity;
  for (let ring = 1; ring <= maxRing; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
        const idx = r * COLS + c;
        if (!allowed(idx) || !clearEdge(pt, cellCenter(idx))) continue;
        const dx = (c + 0.5) * NAV_CELL - pt.x;
        const dy = (r + 0.5) * NAV_CELL - pt.y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = idx;
        }
      }
    }
    if (best !== -1) return best;
  }
  return best;
}

export function cellCenter(idx: number): Pt {
  const c = idx % COLS;
  const r = Math.floor(idx / COLS);
  return { x: (c + 0.5) * NAV_CELL, y: (r + 0.5) * NAV_CELL };
}

function chordInPaid(a: Pt, b: Pt): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 5));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    if (!pointInPolygon({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, PAID_AREA)) return false;
  }
  return true;
}

function chordOutsidePaid(a: Pt, b: Pt): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(len / 5));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    if (pointInPolygon({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, PAID_AREA)) return false;
  }
  return true;
}

/** Do not erase a conservative clearance detour or crowd detour with a wall-hugging chord. */
function simplifyPath(points: Pt[], grid: NavGrid, factor: number, paidOnly = false, outsideOnly = false): Pt[] {
  const pts = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 1e-6);
  const weight = (p: Pt) => {
    const idx = Math.floor(p.y / NAV_CELL) * COLS + Math.floor(p.x / NAV_CELL);
    return grid.wallPenalty[idx] + factor * grid.softWeight[idx];
  };
  const exposure = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    exposure.push(exposure[i - 1] + Math.hypot(a.x - b.x, a.y - b.y) * (weight(a) + weight(b)) * 0.5);
  }
  function acceptable(i: number, j: number) {
    const a = pts[i],
      b = pts[j];
    const reqClear = i === 0 || j === pts.length - 1 ? 0 : OUTDOOR_CLEARANCE;
    if (!clearEdge(a, b, reqClear)) return false;
    if (paidOnly && !chordInPaid(a, b)) return false;
    if (outsideOnly && !chordOutsidePaid(a, b)) return false;
    const len = Math.hypot(b.x - a.x, b.y - a.y),
      steps = Math.ceil(len / (NAV_CELL * 0.5));
    let w = 0;
    for (let k = 0; k < steps; k++) w += weight(mix(a, b, (k + 0.5) / steps));
    return (w * len) / steps <= exposure[j] - exposure[i] + 0.25;
  }
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1;) {
    let j = pts.length - 1;
    while (j > i + 1 && !acceptable(i, j)) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/* ———————————————————— 二叉堆 ———————————————————— */

class MinHeap {
  private idx: number[] = [];
  private cost: number[] = [];
  get size(): number {
    return this.idx.length;
  }
  clear() {
    this.idx.length = 0;
    this.cost.length = 0;
  }
  peekCost(): number {
    return this.cost.length ? this.cost[0] : Infinity;
  }
  push(node: number, c: number) {
    let i = this.cost.length;
    this.idx.push(node);
    this.cost.push(c);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cost[p] <= c) break;
      this.idx[i] = this.idx[p];
      this.cost[i] = this.cost[p];
      i = p;
    }
    this.idx[i] = node;
    this.cost[i] = c;
  }
  pop(): { node: number; cost: number } | null {
    const n = this.idx.length;
    if (n === 0) return null;
    const topNode = this.idx[0];
    const topCost = this.cost[0];
    const lastNode = this.idx.pop()!;
    const lastCost = this.cost.pop()!;
    if (n > 1) {
      let i = 0;
      const half = n - 1;
      while (i * 2 + 1 < half) {
        let child = i * 2 + 1;
        const right = child + 1;
        if (right < half && this.cost[right] < this.cost[child]) child = right;
        if (this.cost[child] >= lastCost) break;
        this.idx[i] = this.idx[child];
        this.cost[i] = this.cost[child];
        i = child;
      }
      this.idx[i] = lastNode;
      this.cost[i] = lastCost;
    }
    return { node: topNode, cost: topCost };
  }
}

/* ———————————————————— 搜索缓冲（避免每次分配 90k 数组） ———————————————————— */

const gCost = new Float64Array(SIZE).fill(Infinity);
const parentCell = new Int32Array(SIZE).fill(-1);
const srcOf = new Int32Array(SIZE).fill(-1);
const stamp = new Uint32Array(SIZE);
const closedStamp = new Uint32Array(SIZE);
let runId = 0;
const heap = new MinHeap();

/* ———————————————————— 对外：带馆门的多源最短路 ———————————————————— */

export interface GateCandidateSource {
  gate: HallGate | null;
  /** 门外的精确点（gate.outside），或起点精确坐标 */
  point: Pt;
  /** 离开起点 / 馆内走到该门洞的寻路代价（米），含 14 m 穿门折算与拥堵权重 */
  initCostM: number;
  /** 纯几何估算距离（不含 14 m 穿门折算）；缺省时取 initCostM */
  initRawM?: number;
}

export interface GateCandidateTarget {
  gate: HallGate | null;
  point: Pt;
  /** 从门洞走到目标 / 返程终点的寻路代价（米），含 14 m 穿门折算 */
  finalCostM: number;
  /** 纯几何估算距离（不含 14 m 穿门折算）；缺省时取 finalCostM */
  finalRawM?: number;
}

export interface GatedPathResult {
  found: boolean;
  /** 整段几何估算距离（米）：网格折线 + 连接线 + 馆内估算，不含拥堵倍率与 14 m 穿门折算 */
  distanceM: number;
  /** 寻路总代价（米）：含拥堵权重与 14 m 穿门折算，用于选路与排序 */
  costM: number;
  /** 仅外部网格上的加权步行代价（米） */
  exteriorCostM: number;
  /** 仅外部网格上的几何折线长度（米） */
  rawExteriorM: number;
  /** 完整点列：sources[i].point 的精确点 → 网格路径 → targets[j].point 的精确点 */
  points: Pt[];
  sourceIndex: number;
  targetIndex: number;
  sourceGate: HallGate | null;
  targetGate: HallGate | null;
}

const EMPTY_RESULT: GatedPathResult = {
  found: false,
  distanceM: 0,
  costM: 0,
  exteriorCostM: 0,
  rawExteriorM: 0,
  points: [],
  sourceIndex: -1,
  targetIndex: -1,
  sourceGate: null,
  targetGate: null
};

export function gatePenaltyM(): number {
  return GATE_PENALTY_M;
}

export interface NavSearchOptions {
  crowd: Crowd;
  avoidCrowd: boolean;
  /** 只允许在付费区（PAID_AREA，示意）内行走；用于检票后至离场前的路径 */
  withinPaid?: boolean;
  /** 只允许在付费区外行走；用于出口 → 起点的外场接驳路径 */
  outsidePaid?: boolean;
}

/**
 * 在外部步行网格上，从多个「出口候选 / 起点」到多个「入口候选 / 终点」做多源 Dijkstra。
 * 建筑障碍完全不可穿越；拥堵避让按 `avoidCrowd` 与 `crowd` 放大边成本。
 */
export function exteriorDistances(sources: GateCandidateSource[], points: Pt[], opts: NavSearchOptions) {
  const costs = new Float64Array(points.length).fill(Infinity);
  searchGatedPath(
    sources,
    points.map((point) => ({ point, gate: null, finalCostM: 0 })),
    opts,
    costs
  );
  return costs;
}

export function searchGatedPath(
  sources: GateCandidateSource[],
  targets: GateCandidateTarget[],
  opts: NavSearchOptions,
  collect?: Float64Array
): GatedPathResult {
  if (sources.length === 0 || targets.length === 0) return EMPTY_RESULT;
  const grid = getGrid();
  const paidOnly = Boolean(opts.withinPaid);
  const outsideOnly = Boolean(opts.outsidePaid) && !paidOnly;
  runId++;
  heap.clear();

  const targetByCell = new Map<number, { ti: number; finalCost: number }>();
  const factor = opts.avoidCrowd ? CROWD_SOFT_FACTOR[opts.crowd] : 0;
  const connector = (pt: Pt, idx: number) => {
    const c = cellCenter(idx);
    return Math.hypot(pt.x - c.x, pt.y - c.y) * MAP_METERS_PER_UNIT * (1 + factor * grid.softWeight[idx]);
  };
  for (let ti = 0; ti < targets.length; ti++) {
    const cell = nearestFreeCell(targets[ti].point, 5, grid, paidOnly, outsideOnly);

    if (cell < 0) continue;
    const finalCost = targets[ti].finalCostM + connector(targets[ti].point, cell);
    const prev = targetByCell.get(cell);
    if (!prev || finalCost < prev.finalCost) {
      targetByCell.set(cell, { ti, finalCost });
    }
  }
  if (targetByCell.size === 0) return EMPTY_RESULT;

  for (let si = 0; si < sources.length; si++) {
    const cell = nearestFreeCell(sources[si].point, 5, grid, paidOnly, outsideOnly);

    if (cell < 0) continue;
    const init = sources[si].initCostM + connector(sources[si].point, cell);
    if (stamp[cell] !== runId) {
      stamp[cell] = runId;
      gCost[cell] = init;
      parentCell[cell] = -1;
      srcOf[cell] = si;
      closedStamp[cell] = 0;
      heap.push(cell, init);
    } else if (init < gCost[cell] - 1e-9) {
      gCost[cell] = init;
      parentCell[cell] = -1;
      srcOf[cell] = si;
      heap.push(cell, init);
    }
  }
  if (heap.size === 0) return EMPTY_RESULT;

  let bestTotal = Infinity;
  let bestTargetCell = -1;
  let bestTargetIdx = -1;
  let bestSrcIdx = -1;

  while (heap.size > 0) {
    const top = heap.pop()!;
    if (!collect && top.cost >= bestTotal) break;
    const cur = top.node;
    if (closedStamp[cur] === runId) continue;
    if (top.cost > gCost[cur] + 1e-7) continue;
    closedStamp[cur] = runId;

    const hit = targetByCell.get(cur);
    if (hit) {
      if (collect) {
        targetByCell.delete(cur);
        if (!targetByCell.size) break;
      }
      const total = gCost[cur] + hit.finalCost;
      if (total < bestTotal) {
        bestTotal = total;
        bestTargetCell = cur;
        bestTargetIdx = hit.ti;
        bestSrcIdx = srcOf[cur];
      }
    }

    const links = grid.links[cur];
    for (let d = 0; d < 8; d++) {
      if (!(links & (1 << d))) continue;
      const nidx = cur + strides[d];
      if (paidOnly && !grid.paid[nidx]) continue;
      if (outsideOnly && grid.paid[nidx]) continue;
      if (closedStamp[nidx] === runId) continue;
      const step =
        (d % 2 ? DIAG_M : ORTH_M) *
        (1 + (grid.wallPenalty[cur] + grid.wallPenalty[nidx]) * 0.5 + factor * (grid.softWeight[cur] + grid.softWeight[nidx]) * 0.5);
      const ng = gCost[cur] + step;
      if (stamp[nidx] !== runId || ng < gCost[nidx] - 1e-9) {
        stamp[nidx] = runId;
        gCost[nidx] = ng;
        parentCell[nidx] = cur;
        srcOf[nidx] = srcOf[cur];
        heap.push(nidx, ng);
      }
    }
  }

  if (collect) {
    targets.forEach(({ point }, i) => {
      const cell = nearestFreeCell(point, 5, grid, paidOnly, outsideOnly);
      if (cell >= 0 && closedStamp[cell] === runId) collect[i] = gCost[cell] + connector(point, cell);
    });
    return EMPTY_RESULT;
  }
  if (bestTargetCell < 0) return EMPTY_RESULT;

  // 还原网格路径
  const revCells: number[] = [];
  let cur = bestTargetCell;
  let guard = 0;
  while (cur !== -1 && guard < SIZE + 10) {
    revCells.push(cur);
    cur = parentCell[cur];
    guard++;
  }
  const cellPath = revCells.reverse();
  const source = sources[bestSrcIdx];
  const target = targets[bestTargetIdx];
  if (!source || !target) return EMPTY_RESULT;

  // 纯几何长度：网格折线（不乘拥堵倍率与门折算）+ 两端连接线
  let rawExteriorM = 0;
  const firstCenter = cellCenter(cellPath[0]);
  const lastCenter = cellCenter(cellPath[cellPath.length - 1]);
  rawExteriorM += Math.hypot(source.point.x - firstCenter.x, source.point.y - firstCenter.y) * MAP_METERS_PER_UNIT;
  rawExteriorM += Math.hypot(target.point.x - lastCenter.x, target.point.y - lastCenter.y) * MAP_METERS_PER_UNIT;
  for (let k = 1; k < cellPath.length; k++) {
    const prev = cellCenter(cellPath[k - 1]);
    const cur = cellCenter(cellPath[k]);
    rawExteriorM += Math.hypot(cur.x - prev.x, cur.y - prev.y) * MAP_METERS_PER_UNIT;
  }
  const rawM =
    (source.initRawM ?? source.initCostM) + rawExteriorM + (target.finalRawM ?? target.finalCostM);

  const rawPoints: Pt[] = [{ ...source.point }, ...cellPath.map(cellCenter), { ...target.point }];
  const points = simplifyPath(rawPoints, grid, factor, paidOnly, outsideOnly);

  return {
    found: true,
    distanceM: rawM,
    costM: bestTotal,
    exteriorCostM: bestTotal - source.initCostM - target.finalCostM,
    rawExteriorM,
    points,
    sourceIndex: bestSrcIdx,
    targetIndex: bestTargetIdx,
    sourceGate: source.gate,
    targetGate: target.gate
  };
}

/** 调试/测试：返回各候选门当前是否可接入外部步行网 */
export function gateOutsideAccessible(gate: HallGate): boolean {
  const cell = nearestFreeCell(gate.outside, 2, getGrid());
  return cell >= 0 && lineFree(offset(gate.point, gate.normal, 0.01), gate.outside);
}

/** 馆内直线估算（按 1.16 的货架/展位绕行系数折算） */
export function interiorDistanceM(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y) * MAP_METERS_PER_UNIT * 1.16;
}

export { GATE_PENALTY_M };
