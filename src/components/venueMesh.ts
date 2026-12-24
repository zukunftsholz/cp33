import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import type { BoothBlock } from "../lib/boothData";
import {
  ALL_GATES,
  ARCADES,
  COMMERCIAL_RING_BUILDINGS,
  ENTRANCE_HALLS,
  ENTRY_CHANNEL_LIST,
  EXIT_PORTAL_LIST,
  FLOOR_OUTLINES,
  FOUNTAIN,
  HALLS,
  HUB_RING,
  LANDMARK_BLOCKS,
  MAP_CENTER,
  METRO_EXITS,
  MIDDLE_RING,
  OUTER_RING,
  PAID_AREA,
  PATHS,
  PERIMETER_GATES,
  PETALS,
  PETAL_SECTION,
  PETAL_TIP,
  PLAZAS,
  SOFT_ZONES,
  arc,
  mix,
  offset,
  pointInPolygon,
  polar,
  zoneOutline,
  type Pt
} from "../data/map";
import type { EntryChannel, ExitPortalId, KnownHall } from "../types";

const length = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
const dir = (a: Pt, b: Pt) => ({ x: (b.x - a.x) / length(a, b), y: (b.y - a.y) / length(a, b) });
const normal = (u: Pt) => ({ x: -u.y, y: u.x });
const loop = (p: Pt[]) => [...p, p[0]];
const disk = (p: Pt, r: number, n = 48) =>
  Array.from({ length: n }, (_, i) => ({
    x: p.x + r * Math.cos((i * 2 * Math.PI) / n),
    y: p.y + r * Math.sin((i * 2 * Math.PI) / n)
  }));
export function palette(dark: boolean) {
  return dark
    ? {
        ground: "#000000",
        plaza: "#000d17",
        lane: "#000000",
        paint: "#3da8d8",
        walk: "#001b2e",
        metal: "#1a5275",
        roof: "#001626",
        glass: "#003554",
        edge: "#7cd4fa",
        light: "#ffd266",
        water: "#33b8eb",
        route: "#ff8736",
        exit: "#ffab5e",
        tones: { amber: "#ffca45", indigo: "#6ad0ff", ember: "#ff8238", teal: "#3fe8b0", gold: "#ffe066" }
      }
    : {
        ground: "#eaf5fb",
        plaza: "#f4fbfe",
        lane: "#95b6c9",
        paint: "#ffffff",
        walk: "#fafdff",
        metal: "#dcebf5",
        roof: "#cbe2f0",
        glass: "#1d6fa3",
        edge: "#ffffff",
        light: "#fbf7ca",
        water: "#4db8e8",
        route: "#d9540d",
        exit: "#9b5518",
        tones: { amber: "#d99b1c", indigo: "#2b8cc4", ember: "#d96a2b", teal: "#1e9b78", gold: "#c99a00" }
      };
}
type Palette = ReturnType<typeof palette>;

// One vertex-colour buffer per selectable building, not one draw call per mullion.
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  swatches = new Map<string, Color>();
  vertex(p: Pt, h: number, swatch: string) {
    this.positions.push(p.x - MAP_CENTER.x, h, p.y - MAP_CENTER.y);
    let c = this.swatches.get(swatch);
    if (!c) {
      c = new Color(swatch);
      this.swatches.set(swatch, c);
    }
    this.colors.push(c.r, c.g, c.b);
  }
  quad(a: Pt, b: Pt, c: Pt, d: Pt, low: number, high: number, color: string) {
    this.vertex(a, low, color);
    this.vertex(d, high, color);
    this.vertex(b, low, color);
    this.vertex(b, low, color);
    this.vertex(d, high, color);
    this.vertex(c, high, color);
  }
  face(poly: Pt[], y: number, color: string) {
    const v = poly.map((p) => new Vector2(p.x, p.y));
    for (const [a, b, c] of ShapeUtils.triangulateShape(v, [])) {
      this.vertex(poly[a], y, color);
      this.vertex(poly[c], y, color);
      this.vertex(poly[b], y, color);
    }
  }
  solid(poly: Pt[], low: number, high: number, color: string, top = color) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      this.quad(a, b, b, a, low, high, color);
    }
    this.face(poly, high, top);
  }
  strip(a: Pt, b: Pt, width: number, y: number, color: string) {
    if (length(a, b) < 0.01) return;
    const v = normal(dir(a, b)),
      r = width / 2;
    this.quad(offset(a, v, -r), offset(b, v, -r), offset(b, v, r), offset(a, v, r), y, y, color);
  }
  path(poly: Pt[], width: number, y: number, color: string) {
    for (let i = 1; i < poly.length; i++) this.strip(poly[i - 1], poly[i], width, y, color);
    for (const p of poly) this.face(disk(p, width / 2, 12), y, color);
  }
  bar(a: Pt, b: Pt, width: number, low: number, high: number, color: string) {
    if (length(a, b) < 0.01) return;
    const n = normal(dir(a, b)),
      r = width / 2;
    this.solid([offset(a, n, -r), offset(b, n, -r), offset(b, n, r), offset(a, n, r)], low, high, color);
  }
  post(p: Pt, width: number, low: number, high: number, color: string) {
    this.bar({ x: p.x - width / 2, y: p.y }, { x: p.x + width / 2, y: p.y }, width, low, high, color);
  }
  panel(a: Pt, b: Pt, c: Pt, d: Pt, height: (p: Pt) => number, color: string) {
    for (const p of [a, d, b, b, d, c]) this.vertex(p, height(p), color);
  }
  finish() {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}

// Decorative canopy posts must not cut through the approach to a door, even on a bevel.
function canopyPost(b: Batch, p: Pt, width: number, top: number, color: string) {
  for (const g of ALL_GATES) {
    const dx = p.x - g.point.x,
      dy = p.y - g.point.y;
    if (Math.abs(dx) > 17 || Math.abs(dy) > 17) continue;
    const along = dx * g.normal.x + dy * g.normal.y;
    const across = Math.abs(dx * g.normal.y - dy * g.normal.x);
    if (along > -7 && along < 8 && across < g.width / 2 + width) return;
  }
  b.post(p, width, 0.6, top, color);
}

function street(b: Batch, road: Pt[], w: number, c: Palette) {
  b.path(road, w, 0.34, c.lane);
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1],
      z = road[i],
      n = Math.ceil(length(a, z) / 12);
    for (let j = 0; j < n; j++) b.strip(mix(a, z, j / n), mix(a, z, (j + 0.53) / n), 0.86, 0.45, c.paint);
  }
}
export function groundMesh(c: Palette) {
  const b = new Batch();
  b.solid(OUTER_RING.slice(0, -1), -9, 0, c.lane, c.ground);
  for (const p of PLAZAS) {
    b.solid(p.polygon, 0, 0.22, c.plaza);
    b.path(loop(p.polygon), 1, 0.27, c.paint);
  }
  street(b, OUTER_RING, 16, c);
  street(b, MIDDLE_RING, 9, c);
  for (const p of PATHS) b.strip(p.a, p.b, p.width, 0.48, c.walk);
  b.face(disk(MAP_CENTER, 110, 96), 0.49, c.plaza);
  b.path(arc(HUB_RING.walk, 0, 360, 100), HUB_RING.walkWidth, 0.52, c.walk);
  for (const r of [25, 34, 84, 109]) b.path(arc(r, 0, 360, 96), 1, 0.56, c.lane);
  for (const { polygon } of ENTRANCE_HALLS) b.face(polygon, 0.49, c.walk);
  for (const { point: p } of METRO_EXITS) {
    b.solid(disk(p, 5, 16), 0.5, 3, c.glass, c.tones.teal);
    b.post(p, 1, 3, 8, c.metal);
    b.post(p, 3, 7, 9, c.tones.teal);
  }
  const f = FOUNTAIN;
  b.solid(disk(f.center, f.radius), 0.5, 2.4, c.metal, c.water);
  for (let i = 0; i < 12; i++) b.post(polar(9, i * 30), 0.8, 2.5, 5, c.light);
  b.solid(disk(f.center, 3), 2.5, 9, c.water, c.edge);
  return b.finish();
}
export function accessMesh(c: Palette) {
  const b = new Batch();
  for (const { point: p } of PERIMETER_GATES) {
    const nearest = [...OUTER_RING].sort((a, d) => length(p, a) - length(p, d));
    const index = OUTER_RING.indexOf(nearest[0]);
    const axis =
      index === 0 || index === OUTER_RING.length - 1
        ? { x: 0, y: 1 }
        : dir(OUTER_RING[index - 1], OUTER_RING[index + 1]);
    const u = normal(axis);
    const a = offset(p, u, -8),
      z = offset(p, u, 8);
    b.post(a, 2, 0.5, 8, c.metal);
    b.post(z, 2, 0.5, 8, c.metal);
    b.bar(a, z, 5, 8, 10, c.glass);
    b.bar(a, z, 5, 10, 11, c.light);
  }
  return b.finish();
}
export function softMesh() {
  const b = new Batch();
  for (const zone of SOFT_ZONES) {
    const pts = zoneOutline(zone.shape);
    b.face(pts, 0.83, "#bcb4e9");
    b.path(loop(pts), 1.4, 0.89, "#7464cf");
  }
  return b.finish();
}

/** 7.1H 屋顶斜纹：提示往届整馆排队（不随剖开屋顶渲染） */
function queueRoofHatch(b: Batch, c: Palette) {
  const hall = HALLS["7.1H"];
  const sector = PETALS.find((s) => s.right === "7.1H");
  if (!sector) return;
  const u = dir(MAP_CENTER, polar(100, sector.angle));
  const v = normal(u);
  const point = (r: number, t: number) => offset(offset(MAP_CENTER, u, r), v, t);
  const roof = (q: Pt) => {
    const x = q.x - MAP_CENTER.x;
    const y = q.y - MAP_CENTER.y;
    const r = x * u.x + y * u.y;
    const t = Math.abs(x * v.x + y * v.y);
    return 47 + 6 * Math.sin(((r - 86) / 365) * Math.PI) - 4 * Math.pow(t / 160, 2) + 1.4;
  };
  for (let r = 170; r <= 440; r += 24) {
    let startT: number | null = null;
    for (let t = -160; t <= 160; t += 4) {
      const inside = pointInPolygon(point(r, t), hall.polygon);
      if (inside && startT === null) startT = t;
      if ((!inside || t === 160) && startT !== null) {
        const endT = inside ? t : t - 4;
        if (endT - startT >= 8) {
          b.panel(point(r - 2.6, startT), point(r - 2.6, endT), point(r + 2.6, endT), point(r + 2.6, startT), roof, c.route);
        }
        startT = null;
      }
    }
  }
}

/**
 * 付费区（参考 CP2025SP「游客活动区域」）：沿 PAID_AREA 的金色虚线低围栏 + 三条入场参考线
 * （蓝 / 橙 / 绿，当前通道加粗并保留闸机立柱）+ 四个往届离场出口（独立棕色，激活出口加粗）
 * + 7.1H 屋顶斜纹（整馆排队提示）。
 */
export function paidMesh(
  c: Palette,
  activeChannel?: EntryChannel,
  activeExit?: ExitPortalId | null,
  cut = false
) {
  const b = new Batch();
  const ring = [...PAID_AREA, PAID_AREA[0]];
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      z = ring[i];
    const n = Math.max(1, Math.ceil(length(a, z) / 20));
    for (let j = 0; j < n; j++) {
      b.path([mix(a, z, j / n), mix(a, z, (j + 0.56) / n)], 1.8, 0.58, c.tones.gold);
    }
  }
  const colors: Record<string, string> = {
    regular: c.tones.indigo,
    coser: c.tones.amber,
    vip: c.tones.teal
  };
  function arrow3D(from: Pt, to: Pt, len: number, halfW: number, y: number, color: string) {
    const u = dir(from, to);
    const v = normal(u);
    const base = offset(to, u, -len);
    const waist = offset(to, u, -len * 0.72);
    b.face([to, offset(base, v, halfW), waist, offset(base, v, -halfW)], y, color);
  }
  for (const cp of ENTRY_CHANNEL_LIST) {
    const col = colors[cp.id];
    const active = !activeChannel || cp.id === activeChannel;
    b.path(cp.crossing, active ? 5.4 : 2.8, active ? 0.78 : 0.72, col);
    if (cp.crossing.length >= 2) {
      arrow3D(cp.crossing[cp.crossing.length - 2], cp.crossing[cp.crossing.length - 1], active ? 24 : 18, active ? 12 : 9, 0.9, col);
      if (cp.id === "regular") {
        arrow3D(cp.crossing[0], cp.crossing[1], 20, 10, 0.9, col);
      } else {
        arrow3D(cp.crossing[0], mix(cp.crossing[0], cp.crossing[cp.crossing.length - 1], 0.55), 18, 9, 0.9, col);
      }
    }
    if (!active) continue;
    const prev = cp.crossing[cp.crossing.length - 2] ?? cp.outside;
    const mid = mix(prev, cp.inside, 0.5);
    const u = dir(prev, cp.inside),
      v = normal(u);
    const p0 = offset(mid, v, -5.2),
      p1 = offset(mid, v, 5.2);
    b.post(p0, 1.4, 0.55, 6.4, c.metal);
    b.post(p1, 1.4, 0.55, 6.4, c.metal);
    b.bar(p0, p1, 1.3, 5.9, 6.8, col);
  }
  // 离场出口：独立暖棕色 + 向外箭头
  for (const ex of EXIT_PORTAL_LIST) {
    const active = ex.id === activeExit;
    b.path(ex.crossing, active ? 5 : 2.2, active ? 0.8 : 0.72, c.exit);
    if (ex.crossing.length >= 2) {
      arrow3D(ex.crossing[ex.crossing.length - 2], ex.crossing[ex.crossing.length - 1], active ? 24 : 18, active ? 12 : 9, 0.92, c.exit);
    }
    if (active) {
      b.post(ex.inside, 1.2, 0.55, 5.4, c.metal);
      b.post(ex.outside, 1.2, 0.55, 5.4, c.metal);
    }
  }
  if (!cut) queueRoofHatch(b, c);
  return b.finish();
}
export function routeMesh(points: Pt[], c: Palette) {
  const b = new Batch();
  b.path(points, 6, 1.05, c.edge);
  b.path(points, 3.5, 1.2, c.route);
  return b.finish();
}
export function highlightedGates(
  c: Palette,
  roles: Map<string, string>,
  selected?: KnownHall | null,
  all?: boolean
) {
  const b = new Batch();
  for (const g of ALL_GATES) {
    const used = roles.has(g.id);
    if (!used && !all && selected !== g.hall) continue;
    const t = normal(g.normal),
      a = offset(g.point, t, -g.width / 2),
      z = offset(g.point, t, g.width / 2);
    b.bar(a, z, 3, 8.2, 10.5, used ? c.route : c.light);
    b.strip(g.point, g.outside, Math.min(g.width, 6), 1.3, used ? c.route : c.light);
  }
  return b.finish();
}

// Subtract the projected openings from each wall before adding the upper spandrel.
function streetLevel(b: Batch, id: KnownHall, c: Palette, accent: string) {
  const { polygon, gates } = HALLS[id];
  b.face(polygon, 0.6, c.walk);
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      z = polygon[(i + 1) % polygon.length],
      u = dir(a, z),
      len = length(a, z);
    const openings = gates
      .filter((g) => Math.abs(length(a, g.point) + length(g.point, z) - len) < 1e-5)
      .sort((g, h) => length(a, g.point) - length(a, h.point));
    let cursor = 0;
    for (const g of openings) {
      const left = length(a, g.point) - g.width * 0.5;
      b.bar(offset(a, u, cursor), offset(a, u, left), 0.8, 0.6, 7, c.glass);
      cursor = left + g.width;
      const p = offset(g.point, g.normal, 1.2);
      const l = offset(p, u, -g.width / 2),
        r = offset(p, u, g.width / 2);
      b.bar(l, r, g.wide ? 5.6 : 3.6, 6.9, 7.8, accent);
      for (const end of [l, r]) b.post(offset(end, g.normal, 1), 0.55, 0.6, 7, c.edge);
    }
    b.bar(offset(a, u, cursor), z, 0.8, 0.6, 7, c.glass);
    b.bar(a, z, 1.1, 7, 8.2, c.metal);
  }
}

function curtain(b: Batch, poly: Pt[], lo: number, hi: number, c: Palette, pitch: number) {
  b.solid(poly, lo, hi, c.glass, c.metal);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      z = poly[(i + 1) % poly.length];
    const count = Math.ceil(length(a, z) / pitch);
    for (let j = 0; j < count; j++) b.post(mix(a, z, j / count), 1.05, lo, hi, c.metal);
  }
}

export function campusMesh(c: Palette, cut: boolean) {
  const b = new Batch();
  for (const { polygon, kind } of LANDMARK_BLOCKS) {
    const height = kind === "hotel" ? 42 : 40;
    curtain(b, polygon, 0.4, height, c, 6);
    for (let h = 5; h < height; h += 4.8) {
      for (let j = 0; j < polygon.length; j++)
        b.bar(polygon[j], polygon[(j + 1) % polygon.length], 1.35, h, h + 0.78, c.edge);
    }
    b.solid(polygon, height, height + 1.6, c.edge, c.roof);
  }
  for (const a of COMMERCIAL_RING_BUILDINGS) {
    curtain(b, a.polygon, 0.5, cut ? 9 : 32, c, 5);
    if (cut) continue;
    b.solid(a.polygon, 32, 34, c.metal, c.edge);
  }
  for (const { polygon } of ARCADES) {
    if (cut) {
      b.path(loop(polygon), 0.78, 0.69, c.lane);
      continue;
    }
    b.solid(polygon, 14, 19, c.glass, c.metal);
    for (const p of polygon.slice(1, -1)) canopyPost(b, p, 1.25, 14, c.edge);
  }
  for (const { polygon } of ENTRANCE_HALLS) {
    if (cut) {
      b.path(loop(polygon), 1.6, 0.69, c.glass);
      continue;
    }
    b.solid(polygon, 15, 17, c.edge, c.roof);
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        z = polygon[(i + 1) % polygon.length];
      const count = Math.ceil(length(a, z) / 13);
      for (let k = 0; k < count; k++) canopyPost(b, mix(a, z, k / count), 1.1, 15, c.metal);
    }
  }
  return b.finish();
}

export function buildingMesh(id: KnownHall, c: Palette, cut: boolean, selected: boolean) {
  const b = new Batch(),
    hall = HALLS[id],
    wall = FLOOR_OUTLINES[id];
  const accent = selected ? c.route : c.tones[hall.tone];
  streetLevel(b, id, c, accent);
  if (cut) {
    b.face(hall.polygon, 0.72, new Color(c.walk).lerp(new Color(accent), 0.42).getStyle());
    b.path(loop(hall.polygon), 1.7, 8.3, accent);
    return b.finish();
  }
  const h = hall.height3D;
  b.solid(hall.polygon, 8.2, 9.2, c.edge, c.metal);
  curtain(b, wall, 9.2, h, c, id === "NH" ? 4 : 8);
  if (id !== "3H") b.solid(wall, 15, 17, c.edge);
  for (let i = 0; i < wall.length; i++) b.bar(wall[i], wall[(i + 1) % wall.length], 1.6, h - 12, h - 4, accent);
  b.solid(wall, h, h + 1.3, c.edge, c.roof);
  if (id === "NH") {
    for (let j = 1; j <= 7; j++) b.strip(wall[j], wall[15 + (j < 4 ? 1 : 0)], 0.7, h + 1.5, c.edge);
  } else {
    // The 0 m diagonal aisle stays open below the shared petal roof.
    const sector = PETALS.find((s) => s.left === id || s.right === id)!;
    const u = dir(MAP_CENTER, polar(100, sector.angle)),
      v = normal(u);
    const sign = sector.left === id ? -1 : 1;
    const p = (r: number, t: number) => offset(offset(MAP_CENTER, u, r), v, t * sign);
    const height = (q: Pt) => {
      const x = q.x - MAP_CENTER.x,
        y = q.y - MAP_CENTER.y;
      const r = x * u.x + y * u.y,
        t = Math.abs(x * v.x + y * v.y);
      return 47 + 6 * Math.sin(((r - 86) / 365) * Math.PI) - 4 * Math.pow(t / 160, 2);
    };
    const metal = new Color(c.roof).lerp(new Color(accent), selected ? 0.58 : 0.22).getStyle();
    const cap = new Color(c.roof).lerp(new Color(c.glass), 0.35).getStyle();
    const seam = new Color(c.roof).lerp(new Color(c.glass), 0.62).getStyle();
    const lip = (a: Pt, z: Pt) => {
      b.quad(a, z, z, a, height(a) - 2.2, height(a), c.edge);
      const n = normal(dir(a, z));
      b.panel(
        offset(a, n, -1.3),
        offset(z, n, -1.3),
        offset(z, n, 1.3),
        offset(a, n, 1.3),
        (q) => height(q) + 0.35,
        c.edge
      );
    };
    const section = [...PETAL_SECTION];
    for (let i = 1; i < section.length; i++) {
      const [r0, w0] = section[i - 1],
        [r1, w1] = section[i];
      const a = [0, 7, 11, w0 * 0.48, w0 * 0.8, w0 * 0.8 + 1.3, w0];
      const z = [0, 7, 11, w1 * 0.48, w1 * 0.8, w1 * 0.8 + 1.3, w1];
      for (let j = 1; j < a.length; j++) {
        b.panel(
          p(r0, a[j - 1]),
          p(r0, a[j]),
          p(r1, z[j]),
          p(r1, z[j - 1]),
          height,
          j === 1 ? cap : j === 2 ? c.edge : j === 5 ? seam : metal
        );
        if (j > 2)
          b.panel(
            p(r0, a[j - 1]),
            p(r0, a[j]),
            p(r0 + 1, a[j]),
            p(r0 + 1, a[j - 1]),
            (q) => height(q) + 0.16,
            seam
          );
      }
      lip(p(r0, w0), p(r1, w1));
      for (let j = 0; j < 3; j++) {
        const q = mix(p(r0, w0 - 3), p(r1, w1 - 3), j / 3);
        if (r0 > 190) canopyPost(b, q, 1.45, height(q) - 0.5, c.metal);
      }
    }
    // The silvery outer band bends back in the centre over the fluted facade.
    for (let i = 1; i < PETAL_TIP.length; i++) {
      const [r0, w0] = PETAL_TIP[i - 1],
        [r1, w1] = PETAL_TIP[i];
      const a = p(r0, w0),
        z = p(r1, w1);
      b.panel(p(398, w0), a, z, p(398, w1), height, cap);
      lip(a, z);
      for (let k = 0; k < 4; k++) {
        const q = mix(a, z, k / 4);
        canopyPost(b, offset(q, u, -3), 1.2, height(q) - 1, c.edge);
        const t = w0 + ((w1 - w0) * k) / 4;
        b.panel(
          p(398, t),
          q,
          p(r0 + ((r1 - r0) * k) / 4, t - 0.53),
          p(398, t - 0.53),
          (q) => height(q) + 0.22,
          metal
        );
      }
    }
    b.panel(p(78, 0), p(78, 18), p(90, 31), p(90, 0), (q) => height(q) + 0.5, c.metal);
    b.quad(p(78, 0), p(78, 18), p(78, 18), p(78, 0), 32, 47, c.glass);
  }
  return b.finish();
}

export function boothBlocksMesh(blocks: BoothBlock[], c: Palette, dark: boolean) {
  const b = new Batch();
  for (const block of blocks) {
    const hall = HALLS[block.hall];
    if (!hall || block.hall === "7.1H") continue;
    const accent =
      block.kind === "special"
        ? c.route
        : block.kind === "indie"
          ? "#e05a4f"
          : block.kind === "creator"
            ? c.tones.amber
            : block.kind === "corp"
              ? c.tones.teal
              : c.tones[hall.tone];
    const topColor = dark
      ? new Color(accent).lerp(new Color("#001a2e"), block.kind === "special" ? 0.2 : 0.36).getStyle()
      : new Color(accent).lerp(new Color("#ffffff"), block.kind === "special" ? 0.24 : 0.42).getStyle();
    const wallColor = dark
      ? new Color(accent).multiplyScalar(block.kind === "special" ? 0.58 : 0.44).getStyle()
      : new Color(accent).lerp(new Color("#0e2b42"), 0.26).getStyle();
    const high =
      block.kind === "special"
        ? 6.4
        : block.kind === "corp"
          ? 4.8
          : block.kind === "indie"
            ? 3.8
            : block.kind === "creator"
              ? 3.5
              : 3.1;
    b.solid(block.polygon, 0.74, high, wallColor, topColor);
  }
  return b.finish();
}

export function upperCampus(c: Palette) {
  const b = new Batch();
  for (let i = 0; i < 4; i++) {
    const az = i * 90;
    const u = dir(MAP_CENTER, polar(100, az)),
      v = normal(u);
    const pt = (r: number, t: number) => offset(offset(MAP_CENTER, u, r), v, t);
    const h = i === 0 ? 31 : 28;
    // Four lower entrance canopies; the cruciform voids between them remain open.
    const cover = [
      pt(115, -36),
      pt(207, -48),
      pt(289, -82),
      pt(319, -77),
      pt(323, -44),
      pt(326, 0),
      pt(323, 44),
      pt(319, 77),
      pt(289, 82),
      pt(207, 48),
      pt(115, 36)
    ];
    b.solid(cover, h - 4, h, c.glass, c.roof);
    for (let j = -6; j <= 6; j++) {
      b.strip(pt(124, j * 5.4), pt(319, j * 11.6), 0.8, h + 0.25, c.metal);
      canopyPost(b, pt(316, j * 11.6), 1.45, h - 3, c.edge);
    }
    const cap = [...arc(87, az + 16, az + 74), ...arc(46, az + 74, az + 16)];
    b.solid(cap, 34, 39, c.metal, c.edge);
    for (let a = az + 16; a <= az + 74; a += 4) b.post(polar(46, a), 1.5, 1, 39, c.edge);
    const bridge = [...arc(86, az - 16, az + 16), ...arc(48, az + 16, az - 16)];
    b.solid(bridge, 27, 29, c.glass, c.roof);
    for (let a = az - 15; a <= az + 15; a += 2) b.bar(polar(49, a), polar(85, a), 0.86, 29, 30, c.metal);
  }
  return b.finish();
}
