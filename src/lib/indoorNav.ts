import { HALLS, MAP_METERS_PER_UNIT, pointInPolygon, polygonBounds, type Pt } from "../data/map";
import type { KnownHall } from "../types";
import { hitsBoundary } from "./nav";

export interface IndoorObstacle {
  hall: KnownHall;
  polygon: Pt[];
}

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface ObstaclePoly {
  poly: Pt[];
  bounds: Bounds;
}

interface GraphEdge {
  to: number;
  len: number;
  weight: number;
}

interface HallGraph {
  blocks: ObstaclePoly[];
  hallPoly: Pt[];
  nodes: Pt[];
  adj: GraphEdge[][];
  mainComp: Uint8Array;
}

const EPS = 1e-6;
const CORNER_PUSHES = [0.24, 0.14, 0.08, 0.03];
const ANCHOR_PUSHES = [0.42, 0.24, 0.14, 0.06];
const NARROW_CLEARANCE = 0.6; // half-aisle < 0.6 u => aisle width < ~1.2 u (~1.1 m)
const NARROW_WEIGHT = 1.24;
const NODE_DEDUPE_DIST = 0.16;

let navVersion = 0;
const rawBlocksByHall = new Map<KnownHall, ObstaclePoly[]>();
const graphCache = new Map<KnownHall, HallGraph>();
const pathCache = new Map<string, { points: Pt[]; cost: number }>();

function signedArea(poly: Pt[]): number {
  let s = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    s += poly[j].x * poly[i].y - poly[i].x * poly[j].y;
  }
  return s * 0.5;
}

/** Ensure positive signed area (CW in screen Y-down coords) so edge outward normal is (dy/len, -dx/len). */
function normalizeCw(poly: Pt[]): Pt[] {
  const clean: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-4) clean.push(p);
  }
  if (clean.length > 1) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 1e-4) clean.pop();
  }
  if (clean.length < 3) return clean;
  return signedArea(clean) >= 0 ? clean : clean.reverse();
}

export function registerIndoorBlocks(blocks: ReadonlyArray<IndoorObstacle>): void {
  rawBlocksByHall.clear();
  graphCache.clear();
  pathCache.clear();
  for (const b of blocks) {
    const poly = normalizeCw(b.polygon);
    if (poly.length < 3) continue;
    let list = rawBlocksByHall.get(b.hall);
    if (!list) {
      list = [];
      rawBlocksByHall.set(b.hall, list);
    }
    list.push({ poly, bounds: polygonBounds(poly) });
  }
  navVersion++;
}

export function getIndoorNavVersion(): number {
  return navVersion;
}

export function hasIndoorBlocks(hall: KnownHall): boolean {
  const list = rawBlocksByHall.get(hall);
  return Boolean(list && list.length > 0);
}

function cross(a: Pt, b: Pt, c: Pt): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function distToSegSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 <= 1e-12) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  const qx = ax + t * dx;
  const qy = ay + t * dy;
  return (px - qx) ** 2 + (py - qy) ** 2;
}

function closestPointOnSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): Pt {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 <= 1e-12) return { x: ax, y: ay };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return { x: ax + t * dx, y: ay + t * dy };
}

function distToPolyEdgeSq(x: number, y: number, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegSq(x, y, poly[j].x, poly[j].y, poly[i].x, poly[i].y);
    if (d < best) best = d;
  }
  return best;
}

function pointStrictlyInsideBlock(p: Pt, blk: ObstaclePoly, tol = 1e-4): boolean {
  const b = blk.bounds;
  if (p.x <= b.minX + tol || p.x >= b.maxX - tol || p.y <= b.minY + tol || p.y >= b.maxY - tol) return false;
  if (!pointInPolygon(p, blk.poly)) return false;
  return distToPolyEdgeSq(p.x, p.y, blk.poly) > tol * tol;
}

function pointInsideOrNearAny(p: Pt, blocks: ObstaclePoly[], pad = 0.02): boolean {
  const padSq = pad * pad;
  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const b = blk.bounds;
    if (p.x < b.minX - pad || p.x > b.maxX + pad || p.y < b.minY - pad || p.y > b.maxY + pad) continue;
    if (pointInPolygon(p, blk.poly)) return true;
    if (pad > 0 && distToPolyEdgeSq(p.x, p.y, blk.poly) < padSq) return true;
  }
  return false;
}

/** Exact test for whether closed segment [a,b] enters the interior of polygon `blk` (touching exterior edge is allowed). */
export function segmentHitsBlockInterior(a: Pt, b: Pt, blk: ObstaclePoly): boolean {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  const bd = blk.bounds;
  if (x1 < bd.minX + EPS || x0 > bd.maxX - EPS || y1 < bd.minY + EPS || y0 > bd.maxY - EPS) return false;

  const poly = blk.poly;
  const n = poly.length;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const ts: number[] = [0, 1];

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const c = poly[j];
    const d = poly[i];
    if (Math.max(c.x, d.x) < x0 - EPS || Math.min(c.x, d.x) > x1 + EPS || Math.max(c.y, d.y) < y0 - EPS || Math.min(c.y, d.y) > y1 + EPS) {
      continue;
    }
    const o1 = cross(a, b, c);
    const o2 = cross(a, b, d);
    const o3 = cross(c, d, a);
    const o4 = cross(c, d, b);

    // Proper crossing definitely enters the polygon interior
    if ((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) {
      if ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS)) return true;
    }

    const ex = d.x - c.x;
    const ey = d.y - c.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) > 1e-10) {
      const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / denom;
      const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / denom;
      if (t > EPS && t < 1 - EPS && u >= -EPS && u <= 1 + EPS) {
        ts.push(t);
      }
    }
  }

  ts.sort((p, q) => p - q);
  for (let k = 0; k < ts.length - 1; k++) {
    const t0 = ts[k];
    const t1 = ts[k + 1];
    if (t1 - t0 < 1e-5) continue;
    const tm = (t0 + t1) * 0.5;
    const mid = { x: a.x + dx * tm, y: a.y + dy * tm };
    if (pointStrictlyInsideBlock(mid, blk, 1e-4)) return true;
  }
  return false;
}

function segmentHitsAnyInterior(a: Pt, b: Pt, blocks: ObstaclePoly[]): boolean {
  for (let i = 0; i < blocks.length; i++) {
    if (segmentHitsBlockInterior(a, b, blocks[i])) return true;
  }
  return false;
}

function isSegmentFree(a: Pt, b: Pt, blocks: ObstaclePoly[], hallPoly: Pt[]): boolean {
  if (hitsBoundary(a, b, hallPoly)) return false;
  return !segmentHitsAnyInterior(a, b, blocks);
}

function edgeWeightFactor(a: Pt, b: Pt, blocks: ObstaclePoly[]): number {
  const x0 = Math.min(a.x, b.x) - NARROW_CLEARANCE;
  const x1 = Math.max(a.x, b.x) + NARROW_CLEARANCE;
  const y0 = Math.min(a.y, b.y) - NARROW_CLEARANCE;
  const y1 = Math.max(a.y, b.y) + NARROW_CLEARANCE;
  const near: ObstaclePoly[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const bd = blocks[i].bounds;
    if (bd.maxX >= x0 && bd.minX <= x1 && bd.maxY >= y0 && bd.minY <= y1) near.push(blocks[i]);
  }
  if (near.length === 0) return 1;
  const nc2 = NARROW_CLEARANCE * NARROW_CLEARANCE;
  const samples = [0.25, 0.5, 0.75];
  for (let s = 0; s < samples.length; s++) {
    const t = samples[s];
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    for (let i = 0; i < near.length; i++) {
      if (distToPolyEdgeSq(px, py, near[i].poly) < nc2) return NARROW_WEIGHT;
    }
  }
  return 1;
}

function buildHallGraph(hall: KnownHall): HallGraph | null {
  const blocks = rawBlocksByHall.get(hall);
  if (!blocks || blocks.length === 0) return null;
  const hallPoly = HALLS[hall].polygon;
  const nodes: Pt[] = [];

  for (let bi = 0; bi < blocks.length; bi++) {
    const poly = blocks[bi].poly;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const curr = poly[i];
      // Skip corners buried strictly inside an overlapping sibling block
      let buried = false;
      for (let bj = 0; bj < blocks.length; bj++) {
        if (bi !== bj && pointStrictlyInsideBlock(curr, blocks[bj], 0.02)) {
          buried = true;
          break;
        }
      }
      if (buried) continue;

      const prev = poly[(i - 1 + n) % n];
      const next = poly[(i + 1) % n];
      const dx1 = curr.x - prev.x;
      const dy1 = curr.y - prev.y;
      const l1 = Math.hypot(dx1, dy1);
      const dx2 = next.x - curr.x;
      const dy2 = next.y - curr.y;
      const l2 = Math.hypot(dx2, dy2);
      if (l1 < 1e-4 || l2 < 1e-4) continue;

      // Skip nearly straight seam vertices (do not generate tangent turns)
      const cosAng = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
      if (cosAng > 0.996) continue;

      const n1x = dy1 / l1;
      const n1y = -dx1 / l1;
      const n2x = dy2 / l2;
      const n2y = -dx2 / l2;
      let bx = n1x + n2x;
      let by = n1y + n2y;
      const bLen = Math.hypot(bx, by);
      if (bLen < 1e-4) continue;
      bx /= bLen;
      by /= bLen;
      const dot = Math.max(0.45, bx * n2x + by * n2y);
      const scale = Math.min(1.65, 1 / dot);

      let chosen: Pt | null = null;
      for (let pIdx = 0; pIdx < CORNER_PUSHES.length; pIdx++) {
        const d = CORNER_PUSHES[pIdx] * scale;
        const cand = { x: curr.x + bx * d, y: curr.y + by * d };
        if (!pointInPolygon(cand, hallPoly)) continue;
        if (pointInsideOrNearAny(cand, blocks, 0.015)) continue;
        chosen = cand;
        break;
      }
      if (!chosen) continue;

      let dup = false;
      for (let k = 0; k < nodes.length; k++) {
        if (Math.hypot(nodes[k].x - chosen.x, nodes[k].y - chosen.y) < NODE_DEDUPE_DIST) {
          dup = true;
          break;
        }
      }
      if (!dup) nodes.push(chosen);
    }
  }

  const adj: GraphEdge[][] = Array.from({ length: nodes.length }, () => []);
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if (!isSegmentFree(a, b, blocks, hallPoly)) continue;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const weight = len * edgeWeightFactor(a, b, blocks);
      adj[i].push({ to: j, len, weight });
      adj[j].push({ to: i, len, weight });
    }
  }

  // Identify largest connected component so snapped aisle points are guaranteed reachable
  const compId = new Int32Array(nodes.length);
  compId.fill(-1);
  let bestComp = -1;
  let bestSize = 0;
  let nextComp = 0;
  const queue: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (compId[i] !== -1) continue;
    compId[i] = nextComp;
    queue.length = 0;
    queue.push(i);
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      const edges = adj[u];
      for (let ei = 0; ei < edges.length; ei++) {
        const v = edges[ei].to;
        if (compId[v] === -1) {
          compId[v] = nextComp;
          queue.push(v);
        }
      }
    }
    if (queue.length > bestSize) {
      bestSize = queue.length;
      bestComp = nextComp;
    }
    nextComp++;
  }
  const mainComp = new Uint8Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    if (compId[i] === bestComp) mainComp[i] = 1;
  }

  return { blocks, hallPoly, nodes, adj, mainComp };
}

function getHallGraph(hall: KnownHall): HallGraph | null {
  if (!hasIndoorBlocks(hall)) return null;
  let g = graphCache.get(hall);
  if (!g) {
    g = buildHallGraph(hall) ?? undefined;
    if (g) graphCache.set(hall, g);
  }
  return g ?? null;
}

function canReachMainGraph(pt: Pt, graph: HallGraph): boolean {
  const { nodes, mainComp, blocks, hallPoly } = graph;
  for (let i = 0; i < nodes.length; i++) {
    if (mainComp[i] === 1 && isSegmentFree(pt, nodes[i], blocks, hallPoly)) {
      return true;
    }
  }
  return false;
}

/** Snap a point inside a booth block or trapped seam to the nearest free aisle point connected to the main visibility graph. */
function snapToAisle(p: Pt, graph: HallGraph): Pt {
  const { blocks, hallPoly, nodes, mainComp } = graph;
  const containing: ObstaclePoly[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const bd = blk.bounds;
    if (p.x < bd.minX - 0.02 || p.x > bd.maxX + 0.02 || p.y < bd.minY - 0.02 || p.y > bd.maxY + 0.02) continue;
    if (pointInPolygon(p, blk.poly)) containing.push(blk);
  }
  if (containing.length === 0 && canReachMainGraph(p, graph)) return p;

  let best: Pt | null = null;
  let bestDistSq = Infinity;
  if (containing.length > 0) {
    for (let bi = 0; bi < containing.length; bi++) {
      const poly = containing[bi].poly;
      const n = poly.length;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const c = poly[j];
        const d = poly[i];
        const ex = d.x - c.x;
        const ey = d.y - c.y;
        const eLen = Math.hypot(ex, ey);
        if (eLen < 1e-4) continue;
        const nx = ey / eLen;
        const ny = -ex / eLen;
        const q = closestPointOnSeg(p.x, p.y, c.x, c.y, d.x, d.y);
        for (let k = 0; k < ANCHOR_PUSHES.length; k++) {
          const push = ANCHOR_PUSHES[k];
          const cand = { x: q.x + nx * push, y: q.y + ny * push };
          if (!pointInPolygon(cand, hallPoly)) continue;
          if (pointInsideOrNearAny(cand, blocks, 0.015)) continue;
          const dSq = (cand.x - p.x) ** 2 + (cand.y - p.y) ** 2;
          if (dSq >= bestDistSq) continue;
          if (!canReachMainGraph(cand, graph)) continue;
          bestDistSq = dSq;
          best = cand;
          break;
        }
      }
    }
    if (best) return best;
  }

  // Radial fallback for tightly enclosed seam points (inside or outside a block)
  for (let r = 0.4; r <= 8.0; r += 0.4) {
    for (let k = 0; k < 16; k++) {
      const ang = (k * Math.PI) / 8;
      const cand = { x: p.x + Math.cos(ang) * r, y: p.y + Math.sin(ang) * r };
      if (!pointInPolygon(cand, hallPoly)) continue;
      if (pointInsideOrNearAny(cand, blocks, 0.015)) continue;
      if (canReachMainGraph(cand, graph)) return cand;
    }
  }

  // Final guaranteed-reachable fallback: nearest node in the main connected component
  let nearestNode: Pt | null = null;
  let nearestSq = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    if (mainComp[i] !== 1) continue;
    const dSq = (nodes[i].x - p.x) ** 2 + (nodes[i].y - p.y) ** 2;
    if (dSq < nearestSq) {
      nearestSq = dSq;
      nearestNode = nodes[i];
    }
  }
  return nearestNode ?? p;
}

/** Tiny binary min-heap for A* search over visibility graph. */
function runAStar(graph: HallGraph, startPt: Pt, endPt: Pt): Pt[] | null {
  const { blocks, hallPoly, nodes, adj } = graph;
  const n = nodes.length;
  const startId = n;
  const endId = n + 1;

  const startEdges: GraphEdge[] = [];
  for (let i = 0; i < n; i++) {
    if (isSegmentFree(startPt, nodes[i], blocks, hallPoly)) {
      const len = Math.hypot(nodes[i].x - startPt.x, nodes[i].y - startPt.y);
      startEdges.push({ to: i, len, weight: len * edgeWeightFactor(startPt, nodes[i], blocks) });
    }
  }
  if (startEdges.length === 0) return null;

  const endEdgeWeight = new Float64Array(n);
  endEdgeWeight.fill(-1);
  let hasEnd = false;
  for (let i = 0; i < n; i++) {
    if (isSegmentFree(nodes[i], endPt, blocks, hallPoly)) {
      const len = Math.hypot(endPt.x - nodes[i].x, endPt.y - nodes[i].y);
      endEdgeWeight[i] = len * edgeWeightFactor(nodes[i], endPt, blocks);
      hasEnd = true;
    }
  }
  if (!hasEnd) return null;

  const total = n + 2;
  const gScore = new Float64Array(total);
  gScore.fill(Infinity);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const closed = new Uint8Array(total);

  const heapNode: number[] = [];
  const heapF: number[] = [];
  const push = (id: number, f: number) => {
    let idx = heapNode.length;
    heapNode.push(id);
    heapF.push(f);
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (heapF[p] <= f) break;
      heapNode[idx] = heapNode[p];
      heapF[idx] = heapF[p];
      idx = p;
    }
    heapNode[idx] = id;
    heapF[idx] = f;
  };
  const pop = (): number => {
    const top = heapNode[0];
    const lastId = heapNode.pop()!;
    const lastF = heapF.pop()!;
    const len = heapNode.length;
    if (len > 0) {
      let idx = 0;
      while (true) {
        const l = idx * 2 + 1;
        const r = l + 1;
        let smallest = idx;
        if (l < len && heapF[l] < (smallest === idx ? lastF : heapF[smallest])) smallest = l;
        if (r < len && heapF[r] < (smallest === idx ? lastF : heapF[smallest])) smallest = r;
        if (smallest === idx) break;
        heapNode[idx] = heapNode[smallest];
        heapF[idx] = heapF[smallest];
        idx = smallest;
      }
      heapNode[idx] = lastId;
      heapF[idx] = lastF;
    }
    return top;
  };

  gScore[startId] = 0;
  push(startId, Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y));

  while (heapNode.length > 0) {
    const u = pop();
    if (closed[u]) continue;
    closed[u] = 1;
    if (u === endId) break;

    const gu = gScore[u];
    const edges = u === startId ? startEdges : adj[u];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (closed[e.to]) continue;
      const ng = gu + e.weight;
      if (ng < gScore[e.to]) {
        gScore[e.to] = ng;
        parent[e.to] = u;
        const p = nodes[e.to];
        push(e.to, ng + Math.hypot(endPt.x - p.x, endPt.y - p.y));
      }
    }
    if (u < n && endEdgeWeight[u] >= 0 && !closed[endId]) {
      const ng = gu + endEdgeWeight[u];
      if (ng < gScore[endId]) {
        gScore[endId] = ng;
        parent[endId] = u;
        push(endId, ng);
      }
    }
  }

  if (parent[endId] === -1) return null;
  const rev: Pt[] = [endPt];
  let cur = parent[endId];
  while (cur !== -1 && cur !== startId) {
    rev.push(nodes[cur]);
    cur = parent[cur];
  }
  rev.push(startPt);
  rev.reverse();
  return rev;
}

function dedupePts(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.05) out.push(p);
  }
  return out;
}

function polylineLengthM(pts: Pt[]): number {
  let u = 0;
  for (let i = 1; i < pts.length; i++) {
    u += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return u * MAP_METERS_PER_UNIT;
}

/** Route inside a hall around booth_blocks.json via per-hall 45°-aware visibility graph; returns null when blocks aren't loaded or no path is found. */
export function findIndoorPath(hall: KnownHall, a: Pt, b: Pt): { points: Pt[]; cost: number } | null {
  const graph = getHallGraph(hall);
  if (!graph) return null;

  const key = `${hall}|${a.x.toFixed(2)},${a.y.toFixed(2)}|${b.x.toFixed(2)},${b.y.toFixed(2)}`;
  const cached = pathCache.get(key);
  if (cached) return cached;

  const revKey = `${hall}|${b.x.toFixed(2)},${b.y.toFixed(2)}|${a.x.toFixed(2)},${a.y.toFixed(2)}`;
  const revCached = pathCache.get(revKey);
  if (revCached) {
    const flipped = { points: revCached.points.slice().reverse(), cost: revCached.cost };
    pathCache.set(key, flipped);
    return flipped;
  }

  let result: { points: Pt[]; cost: number } | null = null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 0.05) {
    result = { points: [a], cost: 0 };
  } else {
    const sa = snapToAisle(a, graph);
    const sb = snapToAisle(b, graph);
    if (isSegmentFree(sa, sb, graph.blocks, graph.hallPoly)) {
      const pts = dedupePts([a, sa, sb, b]);
      result = { points: pts, cost: polylineLengthM(pts) };
    } else {
      const mid = runAStar(graph, sa, sb);
      if (mid) {
        const pts = dedupePts([a, ...mid, b]);
        result = { points: pts, cost: polylineLengthM(pts) };
      }
    }
  }

  if (result) {
    if (pathCache.size > 4000) pathCache.clear();
    pathCache.set(key, result);
  }
  return result;
}
