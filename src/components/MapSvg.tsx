import { useId, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  ARCADES,
  COMMERCIAL_RING_BUILDINGS,
  ENTRANCE_HALLS,
  ENTRY_CHANNEL_LIST,
  EXIT_PORTAL_LIST,
  FINAL_FACILITIES,
  FOUNTAIN,
  VISITOR_AREA_FIG2,
  PEAK_DETOUR_4_5,
  HALL_ORDER,
  hallToGlobal,
  HALLS,
  HUB_RING,
  LANDMARK_BLOCKS,
  MAP_CENTER,
  MAP_H,
  MAP_W,
  METRO_EXITS,
  MIDDLE_RING,
  OUTER_RING,
  PATHS,
  PERIMETER_GATES,
  PLAZAS,
  isInnerFacingGate,
  offset,
  type Pt
} from "../data/map";
import { loadBoothBlocks, type BoothBlock, type PrimaryZone } from "../lib/boothData";
import { pointsToSvgPath, routePolyline } from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { RoutePlan } from "../types";
import {
  BOOTH_MID_SCALE,
  BoothCanvasLayer,
  pickBoothAt,
  useMapBoothData,
  ZoneHullsSvgLayer,
  ZoneLabelsSvgLayer,
  zoneToFocusedBooth,
  type BoothHit
} from "./MapBoothLayer";
import { activeGateRoles, MapLabels, type MapOptions } from "./MapLabels";
import { cn } from "./ui";

export interface MapSvgProps extends MapOptions {
  view?: { zoom: number; x: number; y: number };
}
export const countActiveGates = (plan: RoutePlan) => activeGateRoles(plan).size;
const outline = (poly: Pt[]) => pointsToSvgPath(poly) + " Z";
function arrowPoints(from: Pt, to: Pt, len: number, halfW: number, pullback = 0): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return "";
  const ux = dx / d;
  const uy = dy / d;
  const tipX = to.x - ux * pullback;
  const tipY = to.y - uy * pullback;
  const baseX = tipX - ux * len;
  const baseY = tipY - uy * len;
  const nx = -uy * halfW;
  const ny = ux * halfW;
  const waistX = tipX - ux * (len * 0.72);
  const waistY = tipY - uy * (len * 0.72);
  return `${tipX.toFixed(1)},${tipY.toFixed(1)} ${(baseX + nx).toFixed(1)},${(baseY + ny).toFixed(1)} ${waistX.toFixed(1)},${waistY.toFixed(1)} ${(baseX - nx).toFixed(1)},${(baseY - ny).toFixed(1)}`;
}
const defaults = { zoom: 1, x: 0, y: 0 };

export function MapSvg({ className, view = defaults, ...options }: MapSvgProps) {
  const {
    compact,
    selectedHall,
    onSelectHall,
    showPerimeterGates = true,
    showPaidArea = true,
    showFacilities = true,
    showBooths = true,
    showZones = true,
    userLocation
  } = options;
  const paidVisible = Boolean(showPaidArea) && !compact;
  const { plan, focusedBooth, focusBooth, resolvedTheme } = useApp();
  const [boothBlocks, setBoothBlocks] = useState<BoothBlock[]>([]);
  const boothData = useMapBoothData(!compact && (showBooths || showZones));
  const [hoveredHit, setHoveredHit] = useState<BoothHit | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (compact || !showBooths) return;
    let alive = true;
    loadBoothBlocks().then((b) => alive && setBoothBlocks(b)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [compact, showBooths]);
  const focusPt =
    focusedBooth && focusedBooth.hall !== "TBD"
      ? typeof focusedBooth.gx === "number" && typeof focusedBooth.gy === "number"
        ? { x: focusedBooth.gx, y: focusedBooth.gy }
        : hallToGlobal(focusedBooth.hall, focusedBooth.u ?? 0, focusedBooth.v ?? 0)
      : null;
  const roles = activeGateRoles(plan);
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<{ width: number; height: number }>();
  const grid = useId();
  const queueHatch = useId();
  useLayoutEffect(() => {
    const el = ref.current!;
    function measure({ width, height }: DOMRectReadOnly) {
      if (width && height) resize((old) => old?.width === width && old.height === height ? old : { width, height });
    }
    measure(el.getBoundingClientRect());
    const observer = new ResizeObserver(([entry]) => {
      measure(entry.contentRect);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const surface = cn("venue-paper relative size-full overflow-hidden select-none", className);
  if (!size) return <div ref={ref} className={surface} />;
  const { width, height } = size;
  const scale = compact
    ? Math.min(width / 915, height / 980)
    : Math.min(width / MAP_W, height / MAP_H) * view.zoom;
  const left = MAP_CENTER.x - (width / 2 + view.x) / scale;
  const top = MAP_CENTER.y - (height / 2 + view.y) / scale;
  const viewW = width / scale;
  const viewH = height / scale;
  const viewBox = { left, top, width: viewW, height: viewH, scale };
  const project = (p: Pt) => ({ x: (p.x - left) * scale, y: (p.y - top) * scale });
  const route = pointsToSvgPath(routePolyline(plan));
  const { x: cx, y: cy } = MAP_CENTER;
  const gateHighlight = options.showAllGates || selectedHall;
  const boothsInteractive = !compact && showBooths && Boolean(boothData) && scale >= BOOTH_MID_SCALE;

  const setHovered = (next: BoothHit | null) => {
    const nextId = next?.id ?? null;
    if (hoveredIdRef.current !== nextId) {
      hoveredIdRef.current = nextId;
      setHoveredHit(next);
    }
  };

  const clientToGlobal = (clientX: number, clientY: number): Pt | null => {
    const el = ref.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: left + (clientX - rect.left) / scale, y: top + (clientY - rect.top) / scale };
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!boothsInteractive || !boothData) return;
    if ((e.target as Element | null)?.closest?.('[role="button"]')) return;
    const pt = clientToGlobal(e.clientX, e.clientY);
    if (!pt) return;
    const hit = pickBoothAt(boothData, pt.x, pt.y, scale);
    if (hit) {
      e.stopPropagation();
      focusBooth(hit.focused);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!boothsInteractive || !boothData || e.pointerType === "touch" || e.buttons !== 0) {
      if (hoveredIdRef.current !== null) setHovered(null);
      return;
    }
    if ((e.target as Element | null)?.closest?.('[role="button"]')) {
      setHovered(null);
      return;
    }
    const pt = clientToGlobal(e.clientX, e.clientY);
    if (!pt) return;
    setHovered(pickBoothAt(boothData, pt.x, pt.y, scale));
  };

  const handleSelectZone = (z: PrimaryZone) => {
    focusBooth(zoneToFocusedBooth(z));
  };

  return (
    <div
      ref={ref}
      className={cn(surface, hoveredHit && boothsInteractive && "cursor-pointer")}
      onClickCapture={handleClickCapture}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHovered(null)}
    >
      <svg
        className="absolute inset-0 size-full"
        viewBox={[left, top, viewW, viewH].join(" ")}
        aria-label="国家会展中心（上海）0 米层示意图"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <pattern id={grid} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1.15" fill="var(--map-dot)" opacity=".28" />
          </pattern>
          <pattern
            id={queueHatch}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--map-hall-text)" strokeWidth="1.5" opacity=".5" />
          </pattern>
        </defs>
        <rect x={left} y={top} width={width / scale} height={height / scale} fill={"url(#" + grid + ")"} />
        <path d={outline(OUTER_RING)} fill="var(--map-ground-1)" fillOpacity=".86" />
        {PLAZAS.map((p) => (
          <path
            key={p.id}
            d={outline(p.polygon)}
            fill="var(--map-plaza)"
            stroke="var(--map-office-stroke)"
            strokeWidth="1"
          />
        ))}
        {[OUTER_RING, MIDDLE_RING].map((poly, i) => (
          <g key={i} fill="none">
            <path d={outline(poly)} stroke="var(--map-road)" strokeWidth={i ? 10 : 16} opacity=".34" />
            <path d={outline(poly)} stroke="var(--map-road-band)" strokeWidth={i ? 8 : 14} />
            <path d={outline(poly)} stroke="var(--map-road)" strokeWidth="1.3" opacity=".7" strokeDasharray="8 7" />
          </g>
        ))}
        {PATHS.map((p) => (
          <path key={p.label} d={pointsToSvgPath([p.a, p.b])} stroke="var(--map-hub)" strokeWidth={p.width} />
        ))}
        <circle
          cx={cx}
          cy={cy}
          r={HUB_RING.walk}
          fill="var(--map-hub)"
          stroke="var(--map-road-band)"
          strokeWidth={HUB_RING.walkWidth}
        />
        <circle
          cx={cx}
          cy={cy}
          r={HUB_RING.walk}
          fill="none"
          stroke="var(--map-hall-stroke)"
          strokeWidth="1.7"
          strokeDasharray="5 6"
        />
        {ENTRANCE_HALLS.map((e) => (
          <path
            key={e.id}
            d={outline(e.polygon)}
            fill="var(--map-entrance-fill)"
            stroke="var(--map-entrance-stroke)"
            strokeWidth="1.7"
          />
        ))}
        {ARCADES.map((a) => (
          <path
            key={a.id}
            d={outline(a.polygon)}
            fill="var(--map-commercial)"
            stroke="var(--map-office-stroke)"
            strokeWidth="1.5"
          />
        ))}
        {paidVisible && (
          <path
            d={outline(VISITOR_AREA_FIG2)}
            fill="var(--map-paid-fill)"
            stroke="var(--map-paid-stroke)"
            strokeWidth="1.6"
            strokeDasharray="8 6"
            strokeLinejoin="round"
          >
            <title>游客活动区域 / 付费区（终宣图 2/7 灰虚线，非实测检票围栏）</title>
          </path>
        )}
        {LANDMARK_BLOCKS.map((b) => (
          <path
            key={b.id}
            d={outline(b.polygon)}
            strokeWidth="1.5"
            stroke="var(--map-office-stroke)"
            fill="var(--map-office)"
          />
        ))}
        {COMMERCIAL_RING_BUILDINGS.map((c) => (
          <path
            key={c.id}
            d={outline(c.polygon)}
            fill="var(--map-commercial)"
            stroke="var(--map-office-stroke)"
            strokeWidth="1.6"
          />
        ))}
        <circle
          cx={cx}
          cy={cy}
          r={FOUNTAIN.radius}
          strokeWidth="2"
          fill="var(--map-fountain)"
          stroke="var(--map-fountain-stroke)"
        />
        <circle cx={cx} cy={cy} r={FOUNTAIN.radius * 0.6} fill="none" stroke="var(--map-hub)" strokeWidth="2" />
        {HALL_ORDER.map((id) => {
          const h = HALLS[id],
            selected = selectedHall === id;
          const d = outline(h.polygon);
          const tone = "var(--map-" + (selected ? "selected" : h.tone);
          const hallSelectable = Boolean(onSelectHall) && scale < BOOTH_MID_SCALE;
          return (
            <g
              key={id}
              onClick={hallSelectable ? () => onSelectHall!(id) : undefined}
              className={hallSelectable ? "cursor-pointer" : undefined}
              pointerEvents={hallSelectable ? undefined : "none"}
            >
              <title>{h.name}</title>
              <path d={d} transform="translate(0 3)" fill="var(--map-shadow)" opacity=".12" />
              <path
                className="venue-footprint"
                d={d}
                fill={tone + "-fill)"}
                stroke={tone + "-stroke)"}
                strokeWidth={selected ? Math.min(4, 3.2 / scale) : Math.min(2, 1.8 / scale)}
              />
              {id === "7.1H" && (
                <path
                  d={d}
                  fill={"url(#" + queueHatch + ")"}
                  stroke="none"
                  opacity=".62"
                  pointerEvents="none"
                >
                  <title>7.1H 普通票安检检票 / 缓冲区</title>
                </path>
              )}
              {!compact && showBooths && boothBlocks.length > 0 && id !== "7.1H" && (
                <g pointerEvents="none">
                  {boothBlocks
                    .filter((b) => b.hall === id)
                    .map((b, idx) => {
                      const isPartitionedKind = b.kind === "doujin" || b.kind === "creator" || b.kind === "indie";
                      const useNeutralBase = showZones && Boolean(boothData) && isPartitionedKind;
                      const fill = useNeutralBase
                        ? "var(--map-hub)"
                        : b.kind === "special"
                          ? "var(--md-tertiary)"
                          : b.kind === "indie"
                            ? "var(--md-error)"
                            : b.kind === "creator"
                              ? "var(--md-secondary)"
                              : b.kind === "corp"
                                ? "var(--md-primary)"
                                : tone + "-stroke)";
                      const fillOp = useNeutralBase
                        ? 0.82
                        : b.kind === "special"
                          ? 0.36
                          : b.kind === "indie"
                            ? 0.34
                            : b.kind === "creator"
                              ? 0.32
                              : b.kind === "corp"
                                ? 0.32
                                : 0.28;
                      const stroke = useNeutralBase ? "var(--map-hall-stroke)" : fill;
                      const strokeOp = useNeutralBase ? 0.55 : 0.72;
                      return (
                        <path
                          key={`${id}-bb-${idx}`}
                          d={outline(b.polygon)}
                          fill={fill}
                          fillOpacity={fillOp}
                          stroke={stroke}
                          strokeWidth={Math.min(0.9, 0.72 / Math.max(1, scale * 0.5))}
                          strokeOpacity={strokeOp}
                        />
                      );
                    })}
                </g>
              )}
              {!compact &&
                h.gates.map((g) => {
                  const tangent = { x: g.normal.y, y: -g.normal.x };
                  const active = roles.has(g.id),
                    highlighted = active || selected || options.showAllGates;
                  // 内场侧门（邻馆 / 中央广场）实线；外墙门虚线淡化（往届 CP2025SP 图：外墙 2 门关闭，无开放门）
                  const inner = isInnerFacingGate(g);
                  return (
                    <path
                      key={g.id}
                      d={pointsToSvgPath([
                        offset(g.point, tangent, -g.width / 2),
                        offset(g.point, tangent, g.width / 2)
                      ])}
                      stroke={active ? "var(--map-route-start)" : "var(--map-door)"}
                      strokeWidth={highlighted ? 3.6 : inner ? 2.2 : 1.5}
                      strokeLinecap="butt"
                      strokeDasharray={inner ? undefined : "1.5 1.3"}
                      opacity={highlighted ? (inner ? 1 : 0.55) : gateHighlight ? (inner ? 0.28 : 0.12) : inner ? 0.55 : 0.22}
                    >
                      <title>{g.hall + " " + g.label + (inner ? " · 内场侧门" : " · 外墙门（不作场内通行）")}</title>
                    </path>
                  );
                })}
            </g>
          );
        })}
        {!compact && showZones && boothData && (
          <ZoneHullsSvgLayer
            zones={boothData.zones}
            zonePaths={boothData.zonePaths}
            viewBox={viewBox}
            focusedBooth={focusedBooth}
            selectedHall={selectedHall}
            onSelectZone={handleSelectZone}
          />
        )}
        {!compact &&
          showPerimeterGates &&
          PERIMETER_GATES.map((g) => (
            <circle key={g.id} cx={g.point.x} cy={g.point.y} r={Math.min(4, 3.2 / scale)} fill="var(--map-road)">
              <title>外环 {g.id} 号门（CP33 官方未发布外环门开关清单）</title>
            </circle>
          ))}
        {!compact &&
          METRO_EXITS.map((e) => (
            <circle
              key={e.id}
              cx={e.point.x}
              cy={e.point.y}
              r={Math.min(5, 3.4 / scale)}
              strokeWidth={1 / scale}
              stroke="var(--map-hub)"
              fill={e.role === "exit" ? "var(--map-exit)" : "var(--map-metro)"}
            >
              <title>{e.note}</title>
            </circle>
          ))}
      </svg>
      {!compact && showBooths && boothData && (
        <BoothCanvasLayer
          data={boothData}
          viewBox={viewBox}
          screenWidth={width}
          screenHeight={height}
          focusedBooth={focusedBooth}
          hoveredHit={boothsInteractive ? hoveredHit : null}
          resolvedTheme={resolvedTheme}
        />
      )}
      <svg
        className="pointer-events-none absolute inset-0 size-full"
        viewBox={[left, top, viewW, viewH].join(" ")}
        aria-hidden="true"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {plan.legs.length > 0 && (
          <g fill="none" pointerEvents="none">
            <path
              d={route}
              stroke="var(--map-hub)"
              strokeWidth={compact ? 3.6 : 6}
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={route}
              stroke="var(--map-route-start)"
              strokeWidth={compact ? 2 : 3.5}
              vectorEffect="non-scaling-stroke"
            />
            {!compact && (
              <path
                d={route}
                stroke="var(--map-route-dash)"
                strokeDasharray="2 9"
                strokeWidth="1.25"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        )}
        {paidVisible &&
          ENTRY_CHANNEL_LIST.map((cp) => {
            const col = `var(--map-entry-${cp.id})`;
            const active = cp.id === plan.entryChannel;
            const pts = cp.crossing;
            const tipLen = active ? 22 : 17;
            const tipW = active ? 10.5 : 8.2;
            const arrows: Array<[Pt, Pt, number]> = [];
            if (pts.length >= 2) {
              // End arrow pointing INTO the venue
              arrows.push([pts[pts.length - 2], pts[pts.length - 1], 0.5]);
              if (cp.id === "regular" && pts.length > 4) {
                arrows.push([pts[0], pts[1], 4]);
                const mid = Math.floor(pts.length / 2);
                arrows.push([pts[mid - 1], pts[mid], 0]);
              } else {
                const midPt = { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 };
                arrows.push([pts[0], midPt, 0]);
              }
            }
            return (
              <g key={`portal-${cp.id}`} pointerEvents="none" opacity={active ? 1 : 0.78}>
                <title>{cp.label}：{cp.portal}</title>
                <path
                  d={pointsToSvgPath(pts)}
                  fill="none"
                  stroke={col}
                  strokeWidth={active ? 4.4 : 3.0}
                  strokeDasharray="3 3.4"
                  strokeLinecap="round"
                />
                <circle cx={cp.outside.x} cy={cp.outside.y} r={active ? 4.5 : 3.2} fill="var(--map-hub)" stroke={col} strokeWidth="2.2" />
                {arrows.map(([a, b, pb], i) => (
                  <polygon
                    key={i}
                    points={arrowPoints(a, b, i === 0 ? tipLen : tipLen * 0.86, i === 0 ? tipW : tipW * 0.86, pb)}
                    fill={col}
                    stroke="var(--map-hub)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          })}
        {paidVisible &&
          EXIT_PORTAL_LIST.map((ex) => {
            const active = plan.returnLeg?.exitPortal === ex.id;
            const pts = ex.crossing;
            const tipLen = active ? 22 : 17;
            const tipW = active ? 10.5 : 8.2;
            const arrows: Array<[Pt, Pt, number]> = [];
            if (pts.length >= 2) {
              arrows.push([pts[pts.length - 2], pts[pts.length - 1], 0]);
              if (Math.hypot(ex.outside.x - ex.inside.x, ex.outside.y - ex.inside.y) > 45) {
                const midPt = { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 };
                arrows.push([pts[0], midPt, 0]);
              }
            }
            return (
              <g key={`exit-${ex.id}`} pointerEvents="none" opacity={active ? 1 : 0.82}>
                <title>{ex.label}：{ex.portal}</title>
                <path
                  d={pointsToSvgPath(pts)}
                  fill="none"
                  stroke="var(--map-exit)"
                  strokeWidth={active ? 4.2 : 2.8}
                  strokeDasharray="2.4 3.4"
                  strokeLinecap="round"
                />
                <circle cx={ex.inside.x} cy={ex.inside.y} r={active ? 4.8 : 3.5} fill="var(--map-hub)" stroke="var(--map-exit)" strokeWidth="2.2" />
                {arrows.map(([a, b, pb], i) => (
                  <polygon
                    key={i}
                    points={arrowPoints(a, b, i === 0 ? tipLen : tipLen * 0.86, i === 0 ? tipW : tipW * 0.86, pb)}
                    fill="var(--map-exit)"
                    stroke="var(--map-hub)"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          })}
        {paidVisible && (
          <g pointerEvents="none">
            <title>散场高峰 4/5 馆间通道关闭后，可沿中央广场西侧绿色虚线双向绕行通行 4 馆 ↔ 5 馆（终宣图2）</title>
            <path
              d={pointsToSvgPath(PEAK_DETOUR_4_5)}
              fill="none"
              stroke="#1E8E3E"
              strokeWidth={Math.min(3.5, 2.4 / scale)}
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
            {PEAK_DETOUR_4_5.length >= 2 && (
              <>
                <polygon
                  points={arrowPoints(PEAK_DETOUR_4_5[1], PEAK_DETOUR_4_5[0], 14, 7)}
                  fill="#1E8E3E"
                  stroke="var(--map-hub)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <polygon
                  points={arrowPoints(PEAK_DETOUR_4_5[PEAK_DETOUR_4_5.length - 2], PEAK_DETOUR_4_5[PEAK_DETOUR_4_5.length - 1], 14, 7)}
                  fill="#1E8E3E"
                  stroke="var(--map-hub)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
              </>
            )}
          </g>
        )}
        {!compact && userLocation && (
          <g pointerEvents="none" data-layer="user-location">
            <title>
              实时位置{userLocation.hall ? ` · ${userLocation.hall}` : " · 合围区内"}（±{Math.round(userLocation.accuracyM)} m）
            </title>
            <circle
              cx={userLocation.point.x}
              cy={userLocation.point.y}
              r={userLocation.accuracyU}
              fill="#1A73E8"
              fillOpacity={0.14}
              stroke="#1A73E8"
              strokeOpacity={0.45}
              strokeWidth={1.2 / scale}
            />
            <circle
              cx={userLocation.point.x}
              cy={userLocation.point.y}
              r={Math.max(4 / scale, 3)}
              fill="#1A73E8"
              opacity={0.28}
            >
              <animate
                attributeName="r"
                values={`${5 / scale};${16 / scale};${5 / scale}`}
                dur="2.2s"
                repeatCount="indefinite"
              />
              <animate attributeName="opacity" values="0.45;0.05;0.45" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <circle
              cx={userLocation.point.x}
              cy={userLocation.point.y}
              r={6.2 / scale}
              fill="#1A73E8"
              stroke="#FFFFFF"
              strokeWidth={2 / scale}
            />
          </g>
        )}
        {!compact &&
          showFacilities &&
          FINAL_FACILITIES.map((fac) => {
            const fill =
              fac.kind === "medical"
                ? "#D93025"
                : fac.kind === "tea"
                  ? "#F9AB00"
                  : fac.kind === "bag"
                    ? "#1A73E8"
                    : fac.kind === "dressing"
                      ? "#1E8E3E"
                      : fac.kind === "alipay"
                        ? "#1677FF"
                        : fac.kind === "stamp"
                          ? "var(--md-tertiary)"
                          : "var(--md-primary)";
            return (
              <g key={fac.id}>
                <title>{fac.detail}</title>
                <circle
                  cx={fac.point.x}
                  cy={fac.point.y}
                  r={Math.min(6, Math.max(3.6, 4.6 / scale))}
                  fill={fill}
                  stroke="var(--map-hub)"
                  strokeWidth={Math.max(1, 1.4 / scale)}
                />
                {scale >= 0.95 && (
                  <text
                    x={fac.point.x}
                    y={fac.point.y - 9 / scale}
                    textAnchor="middle"
                    fontSize={10 / scale}
                    fontWeight="800"
                    fill="var(--map-hall-text)"
                    stroke="var(--map-hub)"
                    strokeWidth={2.4 / scale}
                    paintOrder="stroke"
                  >
                    {fac.label}
                  </text>
                )}
              </g>
            );
          })}
        {!compact && focusPt && focusedBooth && (
          <g pointerEvents="none">
            <title>定位：{focusedBooth.boothCode ? `${focusedBooth.boothCode} ` : ""}{focusedBooth.name}</title>
            <circle cx={focusPt.x} cy={focusPt.y} r={18 / scale} fill="var(--md-tertiary)" opacity="0.26">
              <animate attributeName="r" values={`${12 / scale};${28 / scale};${12 / scale}`} dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.42;0.04;0.42" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <circle cx={focusPt.x} cy={focusPt.y} r={7.5 / scale} fill="var(--md-tertiary)" stroke="var(--map-hub)" strokeWidth={2.2 / scale} />
            <circle cx={focusPt.x} cy={focusPt.y} r={2.6 / scale} fill="var(--md-on-tertiary)" />
          </g>
        )}
      </svg>
      {!compact && showZones && boothData && (
        <ZoneLabelsSvgLayer
          zones={boothData.zones}
          viewBox={viewBox}
          screenWidth={width}
          screenHeight={height}
          focusedBooth={focusedBooth}
          selectedHall={selectedHall}
          onSelectZone={handleSelectZone}
        />
      )}
      <MapLabels {...options} plan={plan} view={{ width, height, scale, project }} />
    </div>
  );
}
