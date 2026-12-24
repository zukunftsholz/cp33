import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  ARCADES,
  COMMERCIAL_RING_BUILDINGS,
  ENTRANCE_HALLS,
  ENTRY_CHANNEL_LIST,
  EXIT_PORTAL_LIST,
  FINAL_FACILITIES,
  FOUNTAIN,
  PAID_AREA,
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
import { loadBoothBlocks, type BoothBlock } from "../lib/boothData";
import { pointsToSvgPath, routePolyline } from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { RoutePlan } from "../types";
import { activeGateRoles, MapLabels, type MapOptions } from "./MapLabels";
import { cn } from "./ui";

export interface MapSvgProps extends MapOptions {
  view?: { zoom: number; x: number; y: number };
}
export const countActiveGates = (plan: RoutePlan) => activeGateRoles(plan).size;
const outline = (poly: Pt[]) => pointsToSvgPath(poly) + " Z";
const defaults = { zoom: 1, x: 0, y: 0 };

export function MapSvg({ className, view = defaults, ...options }: MapSvgProps) {
  const { compact, selectedHall, onSelectHall, showPerimeterGates = true, showPaidArea = true, showFacilities = true, showBooths = true } = options;
  const paidVisible = Boolean(showPaidArea) && !compact;
  const { plan, focusedBooth } = useApp();
  const [boothBlocks, setBoothBlocks] = useState<BoothBlock[]>([]);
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
      ? hallToGlobal(focusedBooth.hall, focusedBooth.u ?? 0, focusedBooth.v ?? 0)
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
    : Math.min(width / MAP_W, (height - (width < 480 ? 48 : 0)) / MAP_H) * view.zoom;
  const left = MAP_CENTER.x - (width / 2 + view.x) / scale;
  const top = MAP_CENTER.y - (height / 2 + view.y - (!compact && width < 480 ? 20 : 0)) / scale;
  const project = (p: Pt) => ({ x: (p.x - left) * scale, y: (p.y - top) * scale });
  const route = pointsToSvgPath(routePolyline(plan));
  const { x: cx, y: cy } = MAP_CENTER;
  const gateHighlight = options.showAllGates || selectedHall;
  return (
    <div ref={ref} className={surface}>
      <svg
        className="absolute inset-0 size-full"
        viewBox={[left, top, width / scale, height / scale].join(" ")}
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
            strokeDasharray="3 3"
          />
        ))}
        {paidVisible && (
          <path
            d={outline(PAID_AREA)}
            fill="var(--map-paid-fill)"
            stroke="var(--map-paid-stroke)"
            strokeWidth="1.6"
            strokeDasharray="8 6"
            strokeLinejoin="round"
          >
            <title>付费区（示意）</title>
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
          return (
            <g
              key={id}
              onClick={onSelectHall ? () => onSelectHall(id) : undefined}
              className={onSelectHall ? "cursor-pointer" : undefined}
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
                    .map((b, idx) => (
                      <path
                        key={`${id}-bb-${idx}`}
                        d={outline(b.polygon)}
                        fill={b.kind === "special" ? "var(--md-tertiary)" : tone + "-stroke)"}
                        fillOpacity={b.kind === "special" ? 0.34 : b.kind === "corp" ? 0.28 : 0.24}
                        stroke={b.kind === "special" ? "var(--md-tertiary)" : tone + "-stroke)"}
                        strokeWidth={Math.min(0.85, 0.75 / Math.max(1, scale * 0.5))}
                        strokeOpacity={b.kind === "special" ? 0.72 : 0.55}
                      />
                    ))}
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
            return (
              <g key={`portal-${cp.id}`} pointerEvents="none" opacity={active ? 1 : 0.36}>
                <title>{cp.label}（CP33 官方入场路线）：{cp.portal}</title>
                <path
                  d={pointsToSvgPath(cp.crossing)}
                  fill="none"
                  stroke={col}
                  strokeWidth={active ? 4.4 : 2.6}
                  strokeDasharray="2.4 3.2"
                  strokeLinecap="round"
                />
                <circle cx={cp.outside.x} cy={cp.outside.y} r={active ? 4 : 2.8} fill="var(--map-hub)" stroke={col} strokeWidth="2" />
                <circle cx={cp.inside.x} cy={cp.inside.y} r={active ? 5.6 : 4} fill={col} stroke="var(--map-hub)" strokeWidth="2" />
              </g>
            );
          })}
        {paidVisible &&
          EXIT_PORTAL_LIST.map((ex) => {
            const active = plan.returnLeg?.exitPortal === ex.id;
            return (
              <g key={`exit-${ex.id}`} pointerEvents="none" opacity={active ? 1 : 0.36}>
                <title>{ex.label}（CP33 官方离场路线）：{ex.portal}</title>
                <path
                  d={pointsToSvgPath(ex.crossing)}
                  fill="none"
                  stroke="var(--map-exit)"
                  strokeWidth={active ? 3.8 : 2.4}
                  strokeDasharray="1.6 3.6"
                  strokeLinecap="round"
                />
                <circle cx={ex.inside.x} cy={ex.inside.y} r={active ? 5 : 3.6} fill="var(--map-hub)" stroke="var(--map-exit)" strokeWidth="2.2" />
                <circle cx={ex.outside.x} cy={ex.outside.y} r={active ? 3.6 : 2.6} fill="var(--map-exit)" stroke="var(--map-hub)" strokeWidth="1.6" />
              </g>
            );
          })}
        {paidVisible && (
          <g pointerEvents="none">
            <title>散场高峰 4/5 馆间通道关闭后，可沿中央广场西侧绿色虚线绕行通行 4 馆 ↔ 5 馆（终宣图2）</title>
            <path
              d={pointsToSvgPath(PEAK_DETOUR_4_5)}
              fill="none"
              stroke="#1E8E3E"
              strokeWidth={Math.min(3.5, 2.4 / scale)}
              strokeDasharray="5 4"
              strokeLinecap="round"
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
                    y={fac.point.y - Math.max(6, 7 / scale)}
                    textAnchor="middle"
                    fontSize={Math.max(6.5, 9.5 / scale)}
                    fontWeight="800"
                    fill="var(--map-hall-text)"
                    stroke="var(--map-hub)"
                    strokeWidth={Math.max(1.8, 2.6 / scale)}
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
            <circle cx={focusPt.x} cy={focusPt.y} r={Math.max(11, 20 / scale)} fill="var(--md-tertiary)" opacity="0.26">
              <animate attributeName="r" values={`${Math.max(9, 14 / scale)};${Math.max(20, 32 / scale)};${Math.max(9, 14 / scale)}`} dur="1.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.42;0.04;0.42" dur="1.8s" repeatCount="indefinite" />
            </circle>
            <circle cx={focusPt.x} cy={focusPt.y} r={Math.max(5.5, 8.5 / scale)} fill="var(--md-tertiary)" stroke="var(--map-hub)" strokeWidth={Math.max(1.8, 2.6 / scale)} />
            <circle cx={focusPt.x} cy={focusPt.y} r={Math.max(2, 3 / scale)} fill="var(--md-on-tertiary)" />
          </g>
        )}
      </svg>
      <MapLabels {...options} plan={plan} view={{ width, height, scale, project }} />
    </div>
  );
}
