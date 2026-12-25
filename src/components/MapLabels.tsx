import {
  ALL_GATES,
  ARCADES,
  COMMERCIAL_RING,
  ENTRANCE_HALLS,
  ENTRY_CHANNEL_LIST,
  EXIT_PORTAL_LIST,
  HALL_ORDER,
  HALLS,
  LANDMARK_BLOCKS,
  MAP_CENTER,
  METRO_17,
  METRO_EXITS,
  ORIGINS,
  PATHS,
  PERIMETER_GATES,
  PLAZAS,
  ROAD_LABELS,
  mix,
  offset,
  pointInPolygon,
  type HallGate,
  type Pt
} from "../data/map";
import { pointsToSvgPath, routePolyline, stopCoord } from "../lib/planner";
import type { KnownHall, RoutePlan, Stop } from "../types";

export interface MapOptions {
  selectedHall?: KnownHall | null;
  onSelectHall?: (hall: KnownHall) => void;
  activeStopUid?: string | null;
  onSelectStop?: (stop: Stop) => void;
  showAllGates?: boolean;
  showSoftZones?: boolean;
  showPerimeterGates?: boolean;
  showFacilities?: boolean;
  /** 可视化各馆物理摊位占位块（2D 始终，3D 仅在揭盖后显示） */
  showBooths?: boolean;
  /** 可视化同人一级分区（专区）凸包与标签（默认开启） */
  showZones?: boolean;
  /** 显示付费区（示意）与官方入场 / 离场检票口（默认开启） */
  showPaidArea?: boolean;
  /** 可选：用户在合围区内的实时位置坐标（仅当在 WALK_AREA 内时传入） */
  userLocation?: { point: Pt; accuracyM: number; accuracyU: number; hall?: KnownHall | null } | null;
  compact?: boolean;
  className?: string;
}
export function activeGateRoles(plan: RoutePlan) {
  const map = new Map<string, string>();
  for (const leg of [...plan.legs, plan.returnLeg]) {
    if (!leg) continue;
    for (const [gate, role] of [
      [leg.gateIn, "入"],
      [leg.gateOut, "出"]
    ] as const) {
      if (!gate) continue;
      const prev = map.get(gate.id);
      map.set(gate.id, prev && prev !== role ? "入/出" : role);
    }
  }
  return map;
}
export function cadLabel(g: HallGate) {
  return g.cadNumber ? "图" + String(g.cadNumber).padStart(2, "0") + (g.leaf ?? "") : "示意";
}
export interface Projection {
  width: number;
  height: number;
  scale: number;
  project: (p: Pt, elevation?: number) => Pt;
}
type Kind = "hall" | "stop" | "origin" | "gate" | "used" | "perimeter" | "metro" | "place" | "caption" | "entry" | "exit";
interface Label extends Pt {
  key: string;
  kind: Kind;
  w: number;
  h: number;
  text: string;
  size: number;
  anchor?: Pt;
  title?: string;
  active?: boolean;
  hot?: boolean;
  isTour?: boolean;
  closed?: boolean;
  drop?: string;
  exitWhen?: "before15" | "after15";
  portalId?: string;
  action?: () => void;
  inside?: Pt[];
}

// All collisions are tested in CSS pixels, after the camera transform. Never displace a route vertex.
export function MapLabels({
  plan,
  view,
  spatial,
  compact,
  selectedHall,
  onSelectHall,
  activeStopUid,
  onSelectStop,
  showAllGates,
  showPerimeterGates = true,
  showPaidArea = false
}: MapOptions & { plan: RoutePlan; view: Projection; spatial?: boolean }) {
  const { width, height, scale, project } = view;
  const small = width < 480;
  const detail = scale >= 0.86;
  const labels: Label[] = [];
  const marks: Array<{ key: string; p: Pt; used: boolean; title: string }> = [];
  const roles = activeGateRoles(plan);
  function put(item: Label, range = 0) {
    const { x, y, w, h } = item;
    if (!Number.isFinite(x + y) || x < -4 || y < -4 || x > width + 4 || y > height + 4) return;
    function fits(cx: number, cy: number) {
      if (cx - w / 2 < 1 || cy - h / 2 < 1 || cx + w / 2 > width - 1 || cy + h / 2 > height - 1) return false;
      if (!compact && small && cy + h / 2 > height - 118 && cx + w / 2 > width - 64)
        return false;
      if (!compact && small && cy + h / 2 > height - 54 && (spatial ? cx + w / 2 > width - 132 : true))
        return false;
      if (!compact && !small && cx + w / 2 > width - 60 && cy + h / 2 > height - 132) return false;
      if (spatial && cx - w / 2 < 188 && cy - h / 2 < 55) return false;
      if (
        !spatial &&
        !compact &&
        ((cx + w / 2 > width - 42 && cy - h / 2 < 58) || (cx - w / 2 < 164 && cy + h / 2 > height - 48))
      )
        return false;
      // Secondary text also has a painted halo; reserve space for it and for subpixel rounding.
      const gap = item.kind === "caption" || item.kind === "place" ? 6 : 2;
      return !labels.some(
        (l) => Math.abs(l.x - cx) < (l.w + w) / 2 + gap && Math.abs(l.y - cy) < (l.h + h) / 2 + gap
      );
    }
    if (fits(x, y)) {
      labels.push(item);
      return;
    }
    for (const restrict of item.inside ? [true, false] : [false])
      for (let r = 6; r <= range; r += 4) {
        for (let i = 0; i < 16; i++) {
          const a = ((i % 2 === 0 ? i / 2 : 8 + (i - 1) / 2) * Math.PI) / 8;
          const cx = x + Math.sin(a) * r,
            cy = y - Math.cos(a) * r;
          if (restrict && !pointInPolygon({ x: cx, y: cy }, item.inside!)) continue;
          if (fits(cx, cy)) {
            labels.push({ ...item, x: cx, y: cy, anchor: item.anchor ?? { x, y } });
            return;
          }
        }
      }
  }
  const size = compact ? 10 : small ? 11.5 : detail ? 19 : 16;
  const dot = compact ? 14 : small ? 17 : 22;
  const origin = project(plan.originPoint);
  const originLabel =
    plan.origin === "west"
      ? "起·2号线"
      : plan.origin === "north"
        ? "起·17号线"
        : plan.origin === "east"
          ? "起·东"
          : plan.origin === "south"
            ? "起·南"
            : "起·广场";
  const originText = compact ? "起" : originLabel;
  const shift = (plan.origin === "west" ? -1 : plan.origin === "east" ? 1 : 0) * (small ? 10 : 14);
  put(
    {
      key: "origin",
      kind: "origin",
      ...origin,
      x: origin.x + (compact ? 0 : shift),
      text: originText,
      size: dot * (compact ? 0.54 : 0.46),
      w: compact ? dot : Math.max(dot * 1.95, originText.length * dot * 0.5 + 8),
      h: dot + 2,
      title: "参考起点 / 返程点 · " + ORIGINS[plan.origin].label
    },
    18
  );
  for (const id of HALL_ORDER) {
    const hall = HALLS[id],
      selected = id === selectedHall;
    const p = project(hall.labelPos, hall.height3D + 4);
    put(
      {
        key: id,
        kind: "hall",
        ...p,
        text: id,
        w: Math.ceil(size * (id.length > 2 ? 2.5 : 1.65)) + 6,
        h: size + 7,
        size,
        title: hall.name,
        active: selected,
        action: onSelectHall && (spatial || scale < 1.35) ? () => onSelectHall(id) : undefined
      },
      18
    );
  }
  const visits = [...plan.scheduled].sort(
    (a, b) => Number(b.stop.uid === activeStopUid) - Number(a.stop.uid === activeStopUid)
  );
  const bounds = new Map(HALL_ORDER.map((id) => [id, HALLS[id].polygon.map((p) => project(p, 1.2))]));
  for (const { stop, order } of visits) {
    const pt = stopCoord(stop);
    if (!pt) continue;
    const active = activeStopUid === stop.uid;
    const d = dot + (active ? 4 : 0);
    put(
      {
        key: "stop-" + stop.uid,
        kind: "stop",
        ...project(pt, 1.2),
        size: d * 0.56,
        w: d + (order > 99 ? 8 : 0),
        h: d,
        text: String(order),
        inside: stop.hall === "TBD" ? undefined : bounds.get(stop.hall),
        title:
          "第 " +
          order +
          " 站 · " +
          (stop.hot ? "🔥 热门 · " : "") +
          (stop.isTour && (stop.tourBoothCount ?? 0) > 1 ? "巡礼 · " : "") +
          stop.name,
        active,
        hot: Boolean(stop.hot),
        isTour: Boolean(stop.isTour && (stop.tourBoothCount ?? 0) > 1),
        action: onSelectStop && (() => onSelectStop(stop))
      },
      compact ? 32 : 58
    );
  }
  if (!compact) {
    const gates = ALL_GATES.filter((g) => roles.has(g.id) || showAllGates || g.hall === selectedHall);
    gates.sort((a, b) => Number(roles.has(b.id)) - Number(roles.has(a.id)));
    for (const g of gates) {
      const role = roles.get(g.id);
      const p = project(g.point, 1);
      if (p.x < 0 || p.x > width || p.y < 0 || p.y > height) continue;
      const code = "G" + String(g.index).padStart(2, "0");
      const title = g.hall + " " + g.label + " · " + cadLabel(g) + (role ? " · " + role : "");
      marks.push({ key: g.id, p, used: !!role, title });
      if (role && scale > 0.76) {
        put(
          {
            key: g.id,
            kind: "used",
            ...p,
            text: code + " " + role,
            title,
            w: role.length > 1 ? 60 : 48,
            h: 17,
            size: 10
          },
          25
        );
      } else if (!role && scale >= 1.24) {
        put(
          {
            key: g.id,
            kind: "gate",
            ...project(offset(g.point, g.normal, -12 / scale), 1),
            anchor: p,
            text: code,
            title,
            w: 25,
            h: 14,
            size: 9
          },
          scale > 2 ? 16 : 0
        );
      }
    }
    if (showPaidArea) {
      const showAll = !small || scale >= 0.85;
      const activeEntry = plan.entryChannel;
      const activeExit = plan.returnLeg?.exitPortal ?? null;
      const entryFull: Record<string, string> = { regular: "普票入口", coser: "COSER 入口", vip: "VIP 入口" };
      const entryBrief: Record<string, string> = { regular: "普票进", coser: "COSER进", vip: "VIP进" };
      const exitFull: Record<string, string> = {
        "west-4-5": "西出口",
        "sw-5-6": "西南出口",
        "north-3-nh": "北出口",
        "east-1-8": "东出口"
      };
      const exitBrief: Record<string, string> = {
        "west-4-5": "西出",
        "sw-5-6": "西南出",
        "north-3-nh": "北出",
        "east-1-8": "东出"
      };
      for (const cp of ENTRY_CHANNEL_LIST) {
        const isActive = cp.id === activeEntry;
        if (!showAll && !isActive) continue;
        const lp =
          cp.id === "regular"
            ? { x: 688, y: 966 }
            : cp.id === "coser"
              ? { x: 856, y: 616 }
              : { x: 886, y: 326 };
        const text = showAll ? entryFull[cp.id] : entryBrief[cp.id];
        put(
          {
            key: "entry-" + cp.id,
            kind: "entry",
            ...project(lp, 1),
            w: text.length * (small ? 8.4 : 9.4) + (small ? 12 : 14),
            h: 19,
            size: showAll ? 10.5 : 10,
            text,
            active: isActive,
            portalId: cp.id,
            title: cp.label + "（CP33 官方入场路线）· " + cp.portal + (isActive ? " · 当前通道" : "")
          },
          34
        );
      }
      for (const ex of EXIT_PORTAL_LIST) {
        const isActive = ex.id === activeExit;
        if (!showAll && !isActive) continue;
        const lp =
          ex.id === "west-4-5"
            ? { x: 300, y: 672 }
            : ex.id === "sw-5-6"
              ? { x: 320, y: 924 }
              : ex.id === "north-3-nh"
                ? { x: 502, y: 304 }
                : { x: 826, y: 656 };
        const text = showAll ? exitFull[ex.id] : exitBrief[ex.id];
        put(
          {
            key: "exit-" + ex.id,
            kind: "exit",
            ...project(lp, 1),
            w: text.length * (small ? 8.4 : 9.4) + (small ? 12 : 14),
            h: 19,
            size: showAll ? 10.5 : 10,
            text,
            active: isActive,
            exitWhen: ex.openWhen,
            portalId: ex.id,
            title:
              ex.label +
              "（CP33 官方离场路线 · " +
              (ex.openWhen === "before15" ? "开放至 15:00 左右" : "约 15:00 起启用") +
              "）· " +
              ex.transit +
              (isActive ? " · 当前返程出口" : "")
          },
          ex.id === "east-1-8" ? 24 : 36
        );
      }
    }
    if (showPerimeterGates) {
      for (const { id, point } of PERIMETER_GATES) {
        const d = small ? 14 : 18;
        put(
          {
            key: "outer" + id,
            kind: "perimeter",
            ...project(point, 4),
            w: d,
            h: d,
            size: small ? 9 : 10,
            text: String(id),
            title: "外环 " + id + " 号出入口（CP33 官方未发布外环门开关清单）"
          },
          small ? 26 : 10
        );
      }
    }
    put(
      {
        key: "m17",
        kind: "metro",
        ...project(METRO_17),
        text: "17号线",
        size: 10,
        w: 46,
        h: 18,
        title: "17 号线国家会展中心站（原诸光路站）"
      },
      34
    );
    put(
      {
        key: "m2",
        kind: "metro",
        ...project({ x: 86, y: 576 }),
        text: "2号线",
        size: small ? 10 : 10.5,
        w: 42,
        h: 17,
        title: "2 号线国家会展中心站（非终点站，勿坐过站）"
      },
      small ? 14 : 26
    );
    for (const m of METRO_EXITS) {
      if (scale > 0.65 || m.role === "exit")
        put(
          {
            key: "metro" + m.id,
            kind: m.role === "exit" ? "exit" : "metro",
            ...project(m.point, 2),
            text: m.label,
            size: 10,
            w: Math.max(40, m.label.length * 8 + 14),
            h: 16,
            title: m.note
          },
          22
        );
    }
    function name(key: string, text: string, p: Pt, elevation = 0, kind: Kind = "place", s = small ? 10 : 12) {
      put(
        { key, kind, ...project(p, elevation), text, size: s, w: text.length * s + 6, h: s + 5 },
        kind === "place" && !small ? 10 : 0
      );
    }
    for (const e of ENTRANCE_HALLS) name(e.id, e.label, e.labelPos, 18);
    for (const p of PLAZAS) name(p.id, p.label, p.labelPos);
    if (!small || detail) {
      name("northLabel", "北登录厅", { x: MAP_CENTER.x, y: 370 }, 30, "caption", 10);
      for (const l of LANDMARK_BLOCKS) name(l.id, l.label, l.labelPos, 47, "caption", 11);
      name("hub", "中央广场", { ...MAP_CENTER, y: MAP_CENTER.y + 29 });
      for (const r of ROAD_LABELS) name(r.label, r.label, r.point, 0, "caption", 11);
    }
    if (detail) {
      name("ring", "中央环道", { ...MAP_CENTER, y: MAP_CENTER.y - 97 }, 0, "caption", 11);
      for (const { label, a, b } of PATHS) name(label, label, mix(a, b, 0.5), 0, "caption", 11);
      for (const b of [...COMMERCIAL_RING, ...ARCADES])
        name("commercial-" + b.id, "商业" + b.id[0], b.labelPos, 22, "caption", 10);
    }
  }
  const groundRoute =
    spatial && plan.legs.length > 0 ? pointsToSvgPath(routePolyline(plan).map((p) => project(p, 1.2))) : "";
  return (
    <svg
      className="venue-labels pointer-events-none absolute inset-0 size-full select-none"
      aria-label="展馆、站点与导览标注"
    >
      {groundRoute && (
        <path
          d={groundRoute}
          fill="none"
          stroke="var(--map-hub)"
          opacity=".84"
          strokeWidth={3.8}
          strokeLinecap="round"
          strokeDasharray="3 4"
        />
      )}
      {groundRoute && (
        <path
          d={groundRoute}
          fill="none"
          stroke="var(--map-route-start)"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray="3 4"
        />
      )}
      <circle cx={origin.x} cy={origin.y} r="2.75" fill="var(--md-inverse-surface)" />
      {labels.map(
        (l) =>
          l.anchor && (
            <g key={l.key} stroke="var(--map-hall-text)" strokeWidth="1.15" opacity=".82">
              <line x1={l.x} y1={l.y} x2={l.anchor.x} y2={l.anchor.y} />
              <circle cx={l.anchor.x} cy={l.anchor.y} r="1.5" />
            </g>
          )
      )}
      {marks.map(({ key, p, used, title }) => (
        <circle
          key={key}
          cx={p.x}
          cy={p.y}
          r={used ? 4 : 2.1}
          stroke="var(--map-hub)"
          strokeWidth="1.2"
          fill={used ? "var(--map-route-start)" : "var(--map-door)"}
        >
          <title>{title}</title>
        </circle>
      ))}
      {labels.map(({ key, x, y, w, h, text, kind, size, title, action, active, hot, isTour, closed, drop, exitWhen, portalId }) => (
        <g
          key={key}
          transform={"translate(" + x + " " + y + ")"}
          data-label={kind}
          data-active={active || undefined}
          data-hot={hot || undefined}
          data-tour={isTour || undefined}
          data-closed={closed || undefined}
          data-drop={drop || undefined}
          data-exit={exitWhen || undefined}
          data-portal={portalId || undefined}
          role={action ? "button" : undefined}
          aria-label={title ?? text}
          tabIndex={action ? -1 : undefined}
          onClick={action}
          onKeyDown={
            action
              ? (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    action();
                  }
                }
              : undefined
          }
        >
          <title>{title ?? text}</title>
          {kind === "stop" && hot && (
            <rect
              x={-w / 2 - 4}
              y={-h / 2 - 4}
              width={w + 8}
              height={h + 8}
              rx={(h + 8) / 2}
              fill="none"
              stroke="var(--md-tertiary)"
              strokeWidth={2.5}
              opacity={0.94}
            />
          )}
          {kind === "stop" && isTour && (
            <rect
              x={-w / 2 - (hot ? 7 : 3.5)}
              y={-h / 2 - (hot ? 7 : 3.5)}
              width={w + (hot ? 14 : 7)}
              height={h + (hot ? 14 : 7)}
              rx={(h + (hot ? 14 : 7)) / 2}
              fill="none"
              stroke="var(--md-secondary)"
              strokeWidth={2}
              strokeDasharray="3 2.5"
              opacity={0.92}
            />
          )}
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={kind === "hall" ? 6 : h / 2} />
          <text y={size * 0.345} fontSize={size} textAnchor="middle">
            {text}
          </text>
        </g>
      ))}
    </svg>
  );
}
