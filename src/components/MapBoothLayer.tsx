import { useEffect, useMemo, useRef, useState } from "react";
import {
  allcppCircleUrl,
  buildPrimaryZones,
  FLAG_ALIPAY,
  FLAG_FIG10_ONLY,
  FLAG_STAMP,
  loadCircles,
  loadEnterprise,
  loadPrimaryZones,
  normalizePrimaryZone,
  resolveCircleGlobal,
  resolveEnterpriseGlobal,
  type EnterpriseBooth,
  type PrimaryZone
} from "../lib/boothData";
import { pointsToSvgPath } from "../lib/planner";
import { HALLS, MAP_H, MAP_W } from "../data/map";
import type { KnownHall } from "../types";
import type { FocusedBooth } from "../state/AppContext";

export const BOOTH_MID_SCALE = 1.35;
export const BOOTH_DEEP_SCALE = 2.1;
export const BOOTH_DETAIL_SCALE = 3.2;
const BOOTH_NAME_SCALE = 5.2;

type BoothKind = "regular" | "creator" | "indie" | "alipay" | "stamp";

export interface IndexedCircle {
  id: string;
  pos: string;
  name: string;
  zone: string;
  primaryZone: string;
  hall: KnownHall;
  flags: number;
  u: number;
  v: number;
  gx: number;
  gy: number;
  stampCond?: string;
  cid?: number;
  kind: BoothKind;
  priority: number;
}

export interface IndexedEnterprise {
  id: string;
  booth: EnterpriseBooth;
  hall: KnownHall;
  gx: number;
  gy: number;
  category: "stage" | "enterprise";
  kind: "regular" | "stage" | "alipay" | "stamp";
}

const GRID_CELL = 24;
const GRID_COLS = Math.ceil(MAP_W / GRID_CELL);
const GRID_ROWS = Math.ceil(MAP_H / GRID_CELL);

export interface MapBoothDataset {
  circles: IndexedCircle[];
  enterprises: IndexedEnterprise[];
  zones: PrimaryZone[];
  zoneById: Map<string, PrimaryZone>;
  circleGrid: Int32Array[];
  entGrid: Int32Array[];
  zonePaths: Map<string, string[]>;
}

function buildSpatialGrid<T extends { gx: number; gy: number }>(items: T[]): Int32Array[] {
  const buckets: number[][] = Array.from({ length: GRID_COLS * GRID_ROWS }, () => []);
  for (let i = 0; i < items.length; i++) {
    const c = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(items[i].gx / GRID_CELL)));
    const r = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(items[i].gy / GRID_CELL)));
    buckets[r * GRID_COLS + c].push(i);
  }
  return buckets.map((b) => (b.length ? Int32Array.from(b) : new Int32Array(0)));
}

function forEachInRect(
  grid: Int32Array[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  fn: (idx: number) => void
) {
  const c0 = Math.max(0, Math.floor(minX / GRID_CELL));
  const c1 = Math.min(GRID_COLS - 1, Math.floor(maxX / GRID_CELL));
  const r0 = Math.max(0, Math.floor(minY / GRID_CELL));
  const r1 = Math.min(GRID_ROWS - 1, Math.floor(maxY / GRID_CELL));
  for (let r = r0; r <= r1; r++) {
    const rowOff = r * GRID_COLS;
    for (let c = c0; c <= c1; c++) {
      const bucket = grid[rowOff + c];
      for (let k = 0; k < bucket.length; k++) fn(bucket[k]);
    }
  }
}

export interface BoothHit {
  id: string;
  gx: number;
  gy: number;
  isEnterprise: boolean;
  label: string;
  code: string;
  sub?: string;
  stamp: boolean;
  alipay: boolean;
  focused: FocusedBooth;
}

let cachedDataset: MapBoothDataset | null = null;
let loadingDataset: Promise<MapBoothDataset> | null = null;

function classifyCircle(pos: string, primaryZone: string, flags: number): { kind: BoothKind; priority: number } {
  if ((flags & FLAG_STAMP) !== 0) return { kind: "stamp", priority: 4 };
  if ((flags & FLAG_ALIPAY) !== 0) return { kind: "alipay", priority: 3 };
  if (pos.startsWith("游") || primaryZone.includes("独立游戏") || primaryZone.includes("开发者")) {
    return { kind: "indie", priority: 2 };
  }
  if (pos.startsWith("创") || primaryZone.includes("创摊") || primaryZone.includes("创作者")) {
    return { kind: "creator", priority: 1 };
  }
  return { kind: "regular", priority: 0 };
}

function loadMapBoothDataset(): Promise<MapBoothDataset> {
  if (cachedDataset) return Promise.resolve(cachedDataset);
  if (!loadingDataset) {
    loadingDataset = Promise.all([loadCircles(), loadEnterprise(), loadPrimaryZones().catch(() => null)])
      .then(([circlePack, entPack, precomputedZones]) => {
        const circles: IndexedCircle[] = [];
        for (const row of circlePack.items) {
          const [pos, name, zone, hall, flags, u, v, stampCond, , , cid] = row;
          if (hall === "TBD") continue;
          const pt = resolveCircleGlobal(row);
          if (!pt) continue;
          const primaryZone = normalizePrimaryZone(zone);
          const { kind, priority } = classifyCircle(pos, primaryZone, flags);
          circles.push({
            id: `cir-${pos}`,
            pos,
            name,
            zone,
            primaryZone,
            hall,
            flags,
            u,
            v,
            gx: pt.x,
            gy: pt.y,
            stampCond: stampCond || undefined,
            cid: typeof cid === "number" ? cid : undefined,
            kind,
            priority
          });
        }
        // Sort so special booths draw cleanly on top of regular booths
        circles.sort((a, b) => a.priority - b.priority);

        const enterprises: IndexedEnterprise[] = [];
        for (const booth of entPack.items) {
          if (booth.hall === "TBD") continue;
          const pt = resolveEnterpriseGlobal(booth);
          if (!pt) continue;
          const isStage = booth.code === "CPS31" || booth.code === "CPG01";
          const kind = booth.stamp ? "stamp" : booth.alipay ? "alipay" : isStage ? "stage" : "regular";
          enterprises.push({
            id: `ent-${booth.code}`,
            booth,
            hall: booth.hall,
            gx: pt.x,
            gy: pt.y,
            category: isStage ? "stage" : "enterprise",
            kind
          });
        }

        const zones = precomputedZones && precomputedZones.length > 0 ? precomputedZones : buildPrimaryZones(circlePack.items);
        const zoneById = new Map<string, PrimaryZone>();
        const zonePaths = new Map<string, string[]>();
        for (const z of zones) {
          zoneById.set(z.id, z);
          zonePaths.set(z.id, z.hulls.map((poly) => `${pointsToSvgPath(poly)} Z`));
        }

        const circleGrid = buildSpatialGrid(circles);
        const entGrid = buildSpatialGrid(enterprises);
        const dataset: MapBoothDataset = { circles, enterprises, zones, zoneById, circleGrid, entGrid, zonePaths };
        cachedDataset = dataset;
        return dataset;
      })
      .catch((err) => {
        loadingDataset = null;
        throw err;
      });
  }
  return loadingDataset;
}

export function useMapBoothData(enabled: boolean): MapBoothDataset | null {
  const [data, setData] = useState<MapBoothDataset | null>(() => (enabled ? cachedDataset : null));
  useEffect(() => {
    if (!enabled) return;
    if (cachedDataset) {
      setData(cachedDataset);
      return;
    }
    let alive = true;
    loadMapBoothDataset()
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled]);
  return enabled ? data : null;
}

export function zoneToFocusedBooth(z: PrimaryZone): FocusedBooth {
  return {
    id: `zone-${z.id}`,
    name: z.name,
    boothCode: z.span || undefined,
    hall: z.hall,
    u: z.u,
    v: z.v,
    gx: z.cx,
    gy: z.cy,
    zone: `${z.boothCount} 摊 · 建议 ${z.suggestedDwellMin} 分`,
    category: "zone",
    sourceLabel: "CP33 一级专区聚合"
  };
}

function circleToHit(c: IndexedCircle): BoothHit {
  return {
    id: c.id,
    gx: c.gx,
    gy: c.gy,
    isEnterprise: false,
    code: c.pos,
    label: c.name,
    sub: c.primaryZone || undefined,
    stamp: (c.flags & FLAG_STAMP) !== 0,
    alipay: (c.flags & FLAG_ALIPAY) !== 0,
    focused: {
      id: c.id,
      name: c.name,
      boothCode: c.pos,
      hall: c.hall,
      u: c.u,
      v: c.v,
      gx: c.gx,
      gy: c.gy,
      zone: c.zone || undefined,
      category: c.pos.startsWith("游") ? "special" : "zone",
      stampCond: c.stampCond,
      alipay: (c.flags & FLAG_ALIPAY) !== 0,
      fig10Only: (c.flags & FLAG_FIG10_ONLY) !== 0,
      sourceLabel: "CP33 终宣全量数据",
      allcppId: c.cid,
      allcppUrl: allcppCircleUrl(c.cid, c.name)
    }
  };
}

function enterpriseToHit(e: IndexedEnterprise): BoothHit {
  const b = e.booth;
  return {
    id: e.id,
    gx: e.gx,
    gy: e.gy,
    isEnterprise: true,
    code: b.code,
    label: b.name,
    sub: b.stamp ? "集章" : b.alipay ? "碰一下" : undefined,
    stamp: Boolean(b.stamp),
    alipay: Boolean(b.alipay),
    focused: {
      id: e.id,
      name: b.name,
      boothCode: b.code,
      hall: e.hall,
      u: b.u,
      v: b.v,
      gx: e.gx,
      gy: e.gy,
      category: e.category,
      stampCond: b.stamp?.cond,
      stampPrize: b.stamp?.prize,
      alipay: b.alipay,
      sourceLabel: "CP33 企业展位数据"
    }
  };
}

export function pickBoothAt(data: MapBoothDataset, gx: number, gy: number, scale: number): BoothHit | null {
  if (scale < BOOTH_MID_SCALE) return null;
  const entR = Math.max(2.1, Math.min(5.2, 9 / scale));
  let bestEnt: IndexedEnterprise | null = null;
  let bestEntD = entR;
  forEachInRect(data.entGrid, gx - entR, gy - entR, gx + entR, gy + entR, (i) => {
    const e = data.enterprises[i];
    const dx = e.gx - gx;
    if (dx > bestEntD || dx < -bestEntD) return;
    const dy = e.gy - gy;
    if (dy > bestEntD || dy < -bestEntD) return;
    const d = Math.hypot(dx, dy);
    if (d <= bestEntD) {
      bestEntD = d;
      bestEnt = e;
    }
  });
  if (bestEnt) return enterpriseToHit(bestEnt);

  const cirR = Math.max(0.75, Math.min(2.4, 7.5 / scale));
  let bestCir: IndexedCircle | null = null;
  let bestCirD = cirR;
  forEachInRect(data.circleGrid, gx - cirR, gy - cirR, gx + cirR, gy + cirR, (i) => {
    const c = data.circles[i];
    const dx = c.gx - gx;
    if (dx > bestCirD || dx < -bestCirD) return;
    const dy = c.gy - gy;
    if (dy > bestCirD || dy < -bestCirD) return;
    const d = Math.hypot(dx, dy);
    if (d < bestCirD) {
      bestCirD = d;
      bestCir = c;
    }
  });
  return bestCir ? circleToHit(bestCir) : null;
}

export function isZoneActive(z: PrimaryZone, focusedBooth: FocusedBooth | null): boolean {
  if (!focusedBooth) return false;
  if (focusedBooth.id === `zone-${z.id}`) return true;
  if (focusedBooth.hall === z.hall && focusedBooth.zone) {
    const primary = normalizePrimaryZone(focusedBooth.zone);
    if (primary === z.name) return true;
  }
  return false;
}

function minZoneCountForScale(scale: number): number {
  if (scale < BOOTH_MID_SCALE) return 15;
  if (scale < BOOTH_DEEP_SCALE) return 5;
  return 2;
}

function intersectsBounds(
  b: { minX: number; minY: number; maxX: number; maxY: number },
  left: number,
  top: number,
  right: number,
  bottom: number,
  pad: number
): boolean {
  return b.maxX >= left - pad && b.minX <= right + pad && b.maxY >= top - pad && b.minY <= bottom + pad;
}

export interface MapViewBox {
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
}

export function ZoneHullsSvgLayer({
  zones,
  zonePaths,
  viewBox,
  focusedBooth,
  selectedHall,
  onSelectZone
}: {
  zones: PrimaryZone[];
  zonePaths?: Map<string, string[]>;
  viewBox: MapViewBox;
  focusedBooth: FocusedBooth | null;
  selectedHall?: KnownHall | null;
  onSelectZone: (z: PrimaryZone) => void;
}) {
  const { left, top, width, height, scale } = viewBox;
  const right = left + width;
  const bottom = top + height;
  const minCount = minZoneCountForScale(scale);
  const overview = scale < BOOTH_MID_SCALE;
  const deep = scale >= BOOTH_DEEP_SCALE;

  const visibleZones = useMemo(
    () =>
      zones.filter((z) => {
        if (z.hulls.length === 0) return false;
        const active = isZoneActive(z, focusedBooth);
        if (!active && z.boothCount < minCount) return false;
        return intersectsBounds(z.fullBounds, left, top, right, bottom, 10);
      }),
    [zones, focusedBooth, minCount, left, top, right, bottom]
  );

  return (
    <g data-layer="primary-zones">
      {visibleZones.map((z) => {
        const active = isZoneActive(z, focusedBooth);
        const inSelectedHall = selectedHall === z.hall;
        const tone = `var(--zone-${z.toneIndex})`;
        const fillOpacity = active
          ? 0.24
          : overview
            ? inSelectedHall || !selectedHall
              ? 0.14
              : 0.06
            : deep
              ? 0.045
              : 0.085;
        const strokeOpacity = active ? 0.92 : overview ? (inSelectedHall || !selectedHall ? 0.56 : 0.22) : deep ? 0.42 : 0.48;
        const strokeW = active ? Math.max(1.2, 2.2 / scale) : Math.max(0.55, 1.15 / scale);
        const interactive = overview || active;

        return (
          <g
            key={z.id}
            pointerEvents={interactive ? "auto" : "none"}
            className={interactive ? "cursor-pointer" : undefined}
            onClick={
              interactive
                ? (e) => {
                    e.stopPropagation();
                    onSelectZone(z);
                  }
                : undefined
            }
          >
            {interactive && (
              <title>
                {z.hall} · {z.name}（{z.boothCount} 摊）
              </title>
            )}
            {(zonePaths?.get(z.id) ?? z.hulls.map((poly) => `${pointsToSvgPath(poly)} Z`)).map((d, i) => (
              <path
                key={i}
                d={d}
                fill={tone}
                fillOpacity={fillOpacity}
                stroke={tone}
                strokeOpacity={strokeOpacity}
                strokeWidth={strokeW}
                strokeDasharray={deep && !active ? `${Math.max(1.8, 3.8 / scale)} ${Math.max(1.2, 2.4 / scale)}` : undefined}
                strokeLinejoin="round"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

function truncateText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

interface Palette {
  primary: string;
  secondary: string;
  tertiary: string;
  error: string;
  success: string;
  mapHub: string;
  hallText: string;
  onPrimary: string;
  surfaceLowest: string;
  outlineVariant: string;
}

function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const get = (k: string, fb: string) => s.getPropertyValue(k).trim() || fb;
  return {
    primary: get("--md-primary", "#0d74a8"),
    secondary: get("--md-secondary", "#a86500"),
    tertiary: get("--md-tertiary", "#cc520e"),
    error: get("--md-error", "#b3261e"),
    success: get("--md-success", "#0d7356"),
    mapHub: get("--map-hub", "#fafdff"),
    hallText: get("--map-hall-text", "#102433"),
    onPrimary: get("--md-on-primary", "#ffffff"),
    surfaceLowest: get("--md-surface-container-lowest", "#fefefe"),
    outlineVariant: get("--md-outline-variant", "#b9d6e7")
  };
}

interface Box2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function overlapsAny(boxes: Box2D[], x1: number, y1: number, x2: number, y2: number, gap = 2): boolean {
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (x2 + gap >= b.x1 && x1 - gap <= b.x2 && y2 + gap >= b.y1 && y1 - gap <= b.y2) return true;
  }
  return false;
}

export function BoothCanvasLayer({
  data,
  viewBox,
  screenWidth,
  screenHeight,
  focusedBooth,
  hoveredHit,
  resolvedTheme
}: {
  data: MapBoothDataset;
  viewBox: MapViewBox;
  screenWidth: number;
  screenHeight: number;
  focusedBooth: FocusedBooth | null;
  hoveredHit: BoothHit | null;
  resolvedTheme: "light" | "dark";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef<Palette | null>(null);
  const lastThemeRef = useRef<string>("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || screenWidth <= 0 || screenHeight <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(screenWidth * dpr);
    const targetH = Math.round(screenHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, screenWidth, screenHeight);

    const { left, top, width, height, scale } = viewBox;
    if (scale < BOOTH_MID_SCALE) return;

    if (!paletteRef.current || lastThemeRef.current !== resolvedTheme) {
      paletteRef.current = readPalette();
      lastThemeRef.current = resolvedTheme;
    }
    const pal = paletteRef.current;
    const isDark = resolvedTheme === "dark";
    const right = left + width;
    const bottom = top + height;
    const pad = 4;
    const deep = scale >= BOOTH_DEEP_SCALE;
    const detail = scale >= BOOTH_DETAIL_SCALE;
    const showNames = scale >= BOOTH_NAME_SCALE;
    const toSx = (gx: number) => (gx - left) * scale;
    const toSy = (gy: number) => (gy - top) * scale;

    const kindColor = (kind: BoothKind): string => {
      if (kind === "stamp") return pal.tertiary;
      if (kind === "alipay") return pal.secondary;
      if (kind === "indie") return pal.error;
      if (kind === "creator") return pal.success;
      return pal.primary;
    };

    // 1. Collect visible circles via spatial grid (avoids scanning all 10k rows per frame)
    const visibleCircles: IndexedCircle[] = [];
    forEachInRect(data.circleGrid, left - pad, top - pad, right + pad, bottom + pad, (i) => {
      const c = data.circles[i];
      if (c.gx >= left - pad && c.gx <= right + pad && c.gy >= top - pad && c.gy <= bottom + pad) {
        visibleCircles.push(c);
      }
    });
    if (visibleCircles.length > 1) visibleCircles.sort((a, b) => a.priority - b.priority);

    // 2. Draw doujin booths
    if (!deep) {
      // Mid zoom: crisp colored dots
      const baseR = Math.max(1.05, Math.min(2.6, 0.49 * scale));
      const specialR = Math.max(1.25, Math.min(3.1, 0.56 * scale));
      let activeKind: BoothKind | null = null;
      ctx.beginPath();
      for (let i = 0; i < visibleCircles.length; i++) {
        const c = visibleCircles[i];
        if (c.kind !== activeKind) {
          if (activeKind !== null) ctx.fill();
          activeKind = c.kind;
          ctx.fillStyle = kindColor(activeKind);
          ctx.globalAlpha = activeKind === "regular" ? (isDark ? 0.84 : 0.78) : 0.96;
          ctx.beginPath();
        }
        const sx = toSx(c.gx);
        const sy = toSy(c.gy);
        const r = c.kind === "stamp" || c.kind === "alipay" ? specialR : baseR;
        ctx.moveTo(sx + r, sy);
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
      }
      if (activeKind !== null) ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Deep zoom: 45°-aligned rounded chips matching all 5 doujin halls
      const side = Math.min(18, Math.max(2.1, 0.94 * scale));
      const half = side / 2;
      const rx = Math.max(0.5, side * 0.19);
      const strokeW = Math.min(1.15, Math.max(0.45, scale * 0.08));

      for (let i = 0; i < visibleCircles.length; i++) {
        const c = visibleCircles[i];
        const sx = toSx(c.gx);
        const sy = toSy(c.gy);
        const isSelected = focusedBooth?.id === c.id;
        const isHovered = hoveredHit?.id === c.id;
        const color = kindColor(c.kind);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        roundedRectPath(ctx, -half, -half, side, side, rx);
        ctx.fillStyle = color;
        ctx.globalAlpha = isSelected || isHovered ? 1 : c.kind === "regular" ? (isDark ? 0.82 : 0.74) : 0.95;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = isSelected || isHovered ? pal.hallText : pal.mapHub;
        ctx.lineWidth = isSelected || isHovered ? Math.max(1.8, strokeW * 2) : strokeW;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Draw enterprise booths (slightly larger rounded diamonds) via spatial grid
    const visibleEnts: IndexedEnterprise[] = [];
    const ePad = pad + 4;
    forEachInRect(data.entGrid, left - ePad, top - ePad, right + ePad, bottom + ePad, (i) => {
      const e = data.enterprises[i];
      if (e.gx >= left - ePad && e.gx <= right + ePad && e.gy >= top - ePad && e.gy <= bottom + ePad) {
        visibleEnts.push(e);
      }
    });

    const entSide = Math.max(5.6, Math.min(28, 2.75 * scale));
    const entHalf = entSide / 2;
    const entRx = Math.max(1.2, entSide * 0.22);
    for (let i = 0; i < visibleEnts.length; i++) {
      const e = visibleEnts[i];
      const sx = toSx(e.gx);
      const sy = toSy(e.gy);
      const isSelected = focusedBooth?.id === e.id;
      const isHovered = hoveredHit?.id === e.id;
      const fill =
        e.kind === "stamp"
          ? pal.tertiary
          : e.kind === "alipay"
            ? pal.secondary
            : e.kind === "stage"
              ? pal.error
              : pal.primary;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      roundedRectPath(ctx, -entHalf, -entHalf, entSide, entSide, entRx);
      ctx.fillStyle = fill;
      ctx.globalAlpha = isSelected || isHovered ? 1 : isDark ? 0.9 : 0.88;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = isSelected || isHovered ? pal.hallText : pal.mapHub;
      ctx.lineWidth = isSelected || isHovered ? 2.4 : Math.max(1.1, Math.min(1.8, scale * 0.22));
      ctx.stroke();
      ctx.restore();
    }

    // 4. Crisp collision-culled labels (enterprise + deep doujin codes/names)
    const boxes: Box2D[] = [];
    const fontFamily = '"Outfit Variable", "Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    // Reserve hover pill box first so no background label collides with it
    if (hoveredHit) {
      const hsx = toSx(hoveredHit.gx);
      const hsy = toSy(hoveredHit.gy);
      const badge = `${hoveredHit.stamp ? "★ " : ""}${hoveredHit.alipay ? "碰 " : ""}`;
      const text = `${badge}${hoveredHit.code} ${truncateText(hoveredHit.label, 14)}`;
      ctx.font = `800 11.5px ${fontFamily}`;
      const tw = ctx.measureText(text).width + 16;
      const th = 22;
      const py = hsy - (hoveredHit.isEnterprise ? entHalf + 18 : deep ? Math.min(18, Math.max(10, 0.7 * scale)) + 14 : 16);
      const clampedX = Math.max(tw / 2 + 6, Math.min(screenWidth - tw / 2 - 6, hsx));
      const clampedY = Math.max(th / 2 + 6, py);
      boxes.push({ x1: clampedX - tw / 2 - 2, y1: clampedY - th / 2 - 2, x2: clampedX + tw / 2 + 2, y2: clampedY + th / 2 + 2 });
    }

    // Enterprise code-only compact labels (full name remains in hover pill & callout card)
    const entFontSize = deep ? 8.5 : 8;
    ctx.font = `700 ${entFontSize}px ${fontFamily}`;
    for (let i = 0; i < visibleEnts.length; i++) {
      const e = visibleEnts[i];
      const sx = toSx(e.gx);
      const sy = toSy(e.gy);
      const text = e.booth.code;
      const tw = ctx.measureText(text).width + 4;
      const th = entFontSize + 3;
      const ly = sy - entHalf * 1.15 - th / 2 - 1.5;
      const x1 = sx - tw / 2;
      const y1 = ly - th / 2;
      const x2 = sx + tw / 2;
      const y2 = ly + th / 2;
      if (x1 < 4 || x2 > screenWidth - 4 || y1 < 4 || y2 > screenHeight - 4) continue;
      if (overlapsAny(boxes, x1, y1, x2, y2, 2)) continue;
      boxes.push({ x1, y1, x2, y2 });
      ctx.strokeStyle = pal.mapHub;
      ctx.lineWidth = 2.4;
      ctx.strokeText(text, sx, ly);
      ctx.fillStyle = pal.hallText;
      ctx.globalAlpha = 0.88;
      ctx.fillText(text, sx, ly);
      ctx.globalAlpha = 1;
    }

    // Doujin booth code-only micro labels on deep zoom (scale >= 3.2), kept subtle beneath zone pills
    if (detail) {
      const lblFont = showNames ? 8.5 : 7.5;
      ctx.font = `700 ${lblFont}px ${fontFamily}`;
      const chipOff = Math.min(18, Math.max(4, 0.72 * scale)) + lblFont * 0.65;
      for (let pass = 1; pass >= 0; pass--) {
        for (let i = visibleCircles.length - 1; i >= 0; i--) {
          const c = visibleCircles[i];
          const isSelected = focusedBooth?.id === c.id;
          const isPriority = isSelected || c.priority > 0;
          if ((pass === 1) !== isPriority) continue;
          const sx = toSx(c.gx);
          const sy = toSy(c.gy);
          if (sx < -40 || sx > screenWidth + 40 || sy < -20 || sy > screenHeight + 20) continue;
          const text = c.pos.replace(/^[壹贰叁肆捌]/, "");
          const tw = ctx.measureText(text).width + 3;
          const th = lblFont + 2;
          const ly = sy - chipOff;
          const x1 = sx - tw / 2;
          const y1 = ly - th / 2;
          const x2 = sx + tw / 2;
          const y2 = ly + th / 2;
          if (x1 < 4 || x2 > screenWidth - 4 || y1 < 4 || y2 > screenHeight - 4) continue;
          if (!isSelected && overlapsAny(boxes, x1, y1, x2, y2, 2)) continue;
          boxes.push({ x1, y1, x2, y2 });
          ctx.strokeStyle = pal.mapHub;
          ctx.lineWidth = 2.2;
          ctx.strokeText(text, sx, ly);
          ctx.fillStyle = isSelected ? pal.tertiary : c.priority > 0 ? kindColor(c.kind) : pal.hallText;
          ctx.globalAlpha = isSelected ? 1 : 0.82;
          ctx.fillText(text, sx, ly);
          ctx.globalAlpha = 1;
        }
      }
    }

    // 5. Render hovered booth highlight ring + crisp floating tooltip pill last (always on top)
    if (hoveredHit) {
      const hsx = toSx(hoveredHit.gx);
      const hsy = toSy(hoveredHit.gy);
      const ringR = hoveredHit.isEnterprise ? entHalf * 1.48 + 3 : deep ? Math.min(18, Math.max(4, 0.72 * scale)) + 4 : 6.5;
      ctx.beginPath();
      ctx.arc(hsx, hsy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = pal.hallText;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const badge = `${hoveredHit.stamp ? "★ " : ""}${hoveredHit.alipay ? "碰 " : ""}`;
      const text = `${badge}${hoveredHit.code} ${truncateText(hoveredHit.label, 14)}`;
      ctx.font = `800 11.5px ${fontFamily}`;
      const tw = ctx.measureText(text).width + 16;
      const th = 22;
      const py = hsy - (hoveredHit.isEnterprise ? entHalf + 18 : deep ? Math.min(18, Math.max(10, 0.7 * scale)) + 14 : 16);
      const cx = Math.max(tw / 2 + 6, Math.min(screenWidth - tw / 2 - 6, hsx));
      const cy = Math.max(th / 2 + 6, py);

      roundedRectPath(ctx, cx - tw / 2, cy - th / 2, tw, th, th / 2);
      ctx.fillStyle = pal.surfaceLowest;
      ctx.globalAlpha = 0.96;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = hoveredHit.stamp ? pal.tertiary : hoveredHit.alipay ? pal.secondary : pal.primary;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = pal.hallText;
      ctx.fillText(text, cx, cy + 0.5);
    }
  }, [data, viewBox, screenWidth, screenHeight, focusedBooth, hoveredHit, resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden="true"
    />
  );
}

interface ZonePill {
  zone: PrimaryZone;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  active: boolean;
}

export function ZoneLabelsSvgLayer({
  zones,
  viewBox,
  screenWidth,
  screenHeight,
  focusedBooth,
  selectedHall,
  onSelectZone
}: {
  zones: PrimaryZone[];
  viewBox: MapViewBox;
  screenWidth: number;
  screenHeight: number;
  focusedBooth: FocusedBooth | null;
  selectedHall?: KnownHall | null;
  onSelectZone: (z: PrimaryZone) => void;
}) {
  const { left, top, width, height, scale } = viewBox;
  const minCount = minZoneCountForScale(scale);
  const overview = scale < BOOTH_MID_SCALE;
  const mid = scale >= BOOTH_MID_SCALE && scale < BOOTH_DEEP_SCALE;
  const small = screenWidth < 480;

  const pills = useMemo(() => {
    const out: ZonePill[] = [];
    const fontSize = small ? 9.5 : 10.5;
    const h = fontSize + 8;

    // Order active zone first, then selectedHall zones, then descending boothCount
    const candidates = zones.filter((z) => {
      const active = isZoneActive(z, focusedBooth);
      if (!active && z.boothCount < minCount) return false;
      const right = left + width;
      const bottom = top + height;
      return z.cx >= left - 40 && z.cx <= right + 40 && z.cy >= top - 24 && z.cy <= bottom + 24;
    });

    candidates.sort((a, b) => {
      const aa = Number(isZoneActive(a, focusedBooth));
      const ba = Number(isZoneActive(b, focusedBooth));
      if (aa !== ba) return ba - aa;
      const ah = Number(a.hall === selectedHall);
      const bh = Number(b.hall === selectedHall);
      if (ah !== bh) return bh - ah;
      return b.boothCount - a.boothCount;
    });

    for (const z of candidates) {
      const sx = (z.cx - left) * scale;
      const sy = (z.cy - top) * scale;
      const active = isZoneActive(z, focusedBooth);
      const shortName = truncateText(z.name, overview ? 8 : 10);
      const text = mid || active ? `${shortName} ${z.boothCount}` : shortName;
      // Estimate pill width conservatively for CJK + tabular numerals
      let est = 14;
      for (let i = 0; i < text.length; i++) {
        est += text.charCodeAt(i) > 127 ? fontSize * 1.02 : fontSize * 0.6;
      }
      const w = Math.ceil(est);
      if (sx - w / 2 < 4 || sx + w / 2 > screenWidth - 4 || sy - h / 2 < 4 || sy + h / 2 > screenHeight - 4) {
        continue;
      }
      // Keep clear of bottom-right zoom buttons
      if (sx + w / 2 > screenWidth - 76 && sy + h / 2 > screenHeight - 150) continue;
      // Keep clear of the hall label box (rectangular check matching MapLabels hall pill dimensions)
      const hallPt = HALLS[z.hall]?.labelPos;
      if (hallPt) {
        const hx = (hallPt.x - left) * scale;
        const hy = (hallPt.y - top) * scale;
        if (Math.abs(sx - hx) < w / 2 + 28 && Math.abs(sy - hy) < h / 2 + 16) continue;
      }
      // Keep clear of 2号线 / 起·2号线 badges on compact overview screens
      if (overview) {
        const m2x = (86 - left) * scale;
        const m2y = (576 - top) * scale;
        if (Math.abs(sx - m2x) < w / 2 + 24 && Math.abs(sy - m2y) < h / 2 + 12) continue;
        const ox = (137 - left) * scale;
        const oy = (635 - top) * scale;
        if (Math.abs(sx - ox) < w / 2 + 30 && Math.abs(sy - oy) < h / 2 + 14) continue;
      }
      // Collision cull in CSS pixels
      const gap = overview ? 4 : 5;
      if (
        out.some(
          (p) => Math.abs(p.x - sx) < (p.w + w) / 2 + gap && Math.abs(p.y - sy) < (p.h + h) / 2 + gap
        )
      ) {
        continue;
      }
      out.push({ zone: z, x: sx, y: sy, w, h, text, active });
      if (out.length >= (overview ? 34 : 52)) break;
    }
    return out;
  }, [zones, left, top, width, height, scale, screenWidth, screenHeight, focusedBooth, selectedHall, minCount, overview, mid, small]);

  if (pills.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full select-none"
      aria-label="一级专区标注"
    >
      {pills.map(({ zone: z, x, y, w, h, text, active }) => {
        const tone = `var(--zone-${z.toneIndex})`;
        return (
          <g
            key={z.id}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
            role="button"
            tabIndex={0}
            aria-label={`${z.hall} ${z.name}（${z.boothCount} 摊）`}
            className="pointer-events-auto cursor-pointer outline-none"
            opacity={active ? 1 : overview ? 0.94 : mid ? 0.9 : 0.78}
            onClick={(e) => {
              e.stopPropagation();
              onSelectZone(z);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onSelectZone(z);
              }
            }}
          >
            <title>{`${z.hall} · ${z.name}（${z.boothCount} 摊${z.span ? ` · ${z.span}` : ""}）`}</title>
            <rect
              x={-w / 2}
              y={-h / 2}
              width={w}
              height={h}
              rx={h / 2}
              fill={active ? tone : "var(--map-hub)"}
              fillOpacity={active ? 0.96 : 0.9}
              stroke={tone}
              strokeWidth={active ? 2 : 1.3}
            />
            <text
              y={3.6}
              fontSize={small ? 9.5 : 10.5}
              fontWeight="800"
              textAnchor="middle"
              fill={active ? "var(--md-surface)" : "var(--map-hall-text)"}
            >
              {text}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
