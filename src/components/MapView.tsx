import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { HALLS, MAP_CENTER, MAP_METERS_PER_UNIT, MAP_W, MAP_H, hallToGlobal, type Pt } from "../data/map";
import { useApp } from "../state/AppContext";
import { IconButton, cn } from "./ui";
import { MapSvg, type MapSvgProps } from "./MapSvg";
export { MapSvg };
export type CampusMap2DProps = Omit<MapSvgProps, "compact" | "view"> & {
  /** Extra horizontal inset occupied by a floating desktop drawer (px) */
  insetLeft?: number;
  /** Extra top inset occupied by floating mobile search + mode/layer bars (px) */
  insetTop?: number;
  /** Extra bottom inset occupied by a mobile bottom sheet (px) */
  insetBottom?: number;
  controlsClassName?: string;
};
const home = { zoom: 1, x: 0, y: 0 };
function panBounds(
  scale: number,
  width: number,
  height: number,
  insetLeft: number,
  insetTop: number,
  insetBottom: number
) {
  const W = scale * MAP_W;
  const H = scale * MAP_H;
  const visW = Math.max(1, width - insetLeft);
  const visH = Math.max(1, height - insetTop - insetBottom);
  // Desktop left edge stays clear of the open drawer (L = insetLeft); right edge aligns with viewport width (R = width).
  const minX = W <= visW ? insetLeft / 2 : (width - W) / 2;
  const maxX = W <= visW ? insetLeft / 2 : insetLeft + (W - width) / 2;
  // Mobile visible vertical band is [insetTop, height - insetBottom]; allow panning both north/south edges clear of chrome.
  const minY = H <= visH ? (insetTop - insetBottom) / 2 : (height - H) / 2 - insetBottom;
  const maxY = H <= visH ? (insetTop - insetBottom) / 2 : insetTop + (H - height) / 2;
  return { minX, maxX, minY, maxY };
}

function adjust(
  view: typeof home,
  el: HTMLElement,
  ratio: number,
  target: Pt,
  prev = target,
  insetLeft = 0,
  insetTop = 0,
  insetBottom = 0
) {
  const width = el.clientWidth,
    height = el.clientHeight;
  const zoom = Math.max(1, Math.min(view.zoom * ratio, 24));
  const scale = Math.min(width / MAP_W, height / MAP_H) * zoom;
  const b = panBounds(scale, width, height, insetLeft, insetTop, insetBottom);
  const nextX = target.x - width / 2 + ((view.x - prev.x + width / 2) * zoom) / view.zoom;
  const nextY = target.y - height / 2 + ((view.y - prev.y + height / 2) * zoom) / view.zoom;
  return {
    zoom,
    x: Math.min(b.maxX, Math.max(b.minX, nextX)),
    y: Math.min(b.maxY, Math.max(b.minY, nextY))
  };
}
function gesture(pointers: Map<number, Pt>) {
  const [a, b = a] = pointers.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
}
export function CampusMap2D({
  className,
  insetLeft = 0,
  insetTop = 0,
  insetBottom = 0,
  controlsClassName,
  ...props
}: CampusMap2DProps) {
  const { focusedBooth, selectedHall, mapFocusSeq } = useApp();
  const panel = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(() => ({ zoom: 1, x: insetLeft * 0.5, y: (insetTop - insetBottom) * 0.5 }));
  const [unit, setUnit] = useState(0.5);
  const pointers = useRef(new Map<number, Pt>());
  const dragged = useRef(false);

  const insetsRef = useRef({ left: insetLeft, top: insetTop, bottom: insetBottom });
  insetsRef.current = { left: insetLeft, top: insetTop, bottom: insetBottom };

  // Re-clamp immediately whenever the desktop drawer or mobile chrome/sheet height changes
  useEffect(() => {
    const el = panel.current;
    if (!el || mapFocusSeq > 0) return;
    setView((v) =>
      v.zoom <= 1.05
        ? adjust({ zoom: 1, x: insetLeft * 0.5, y: (insetTop - insetBottom) * 0.5 }, el, 1, { x: 0, y: 0 }, { x: 0, y: 0 }, insetLeft, insetTop, insetBottom)
        : adjust(v, el, 1, { x: 0, y: 0 }, { x: 0, y: 0 }, insetLeft, insetTop, insetBottom)
    );
  }, [insetLeft, insetTop, insetBottom, mapFocusSeq]);

  // Also re-clamp zoomed views cleanly when drawer/chrome insets change while focused on a booth/hall
  useEffect(() => {
    const el = panel.current;
    if (!el || !mapFocusSeq) return;
    setView((v) => adjust(v, el, 1, { x: 0, y: 0 }, { x: 0, y: 0 }, insetLeft, insetTop, insetBottom));
  }, [insetLeft, insetTop, insetBottom]); // eslint-disable-line react-hooks/exhaustive-deps

  // Smoothly pan & zoom to focusedBooth or selectedHall whenever user clicks from search/map
  useEffect(() => {
    if (!mapFocusSeq || !panel.current) return;
    const el = panel.current;
    const width = el.clientWidth;
    const height = el.clientHeight;
    if (!width || !height) return;
    let targetPt: Pt | null = null;
    let minZoom = 1;
    if (focusedBooth && focusedBooth.hall !== "TBD") {
      targetPt =
        typeof focusedBooth.gx === "number" && typeof focusedBooth.gy === "number"
          ? { x: focusedBooth.gx, y: focusedBooth.gy }
          : hallToGlobal(focusedBooth.hall, focusedBooth.u ?? 0, focusedBooth.v ?? 0);
      minZoom = focusedBooth.id.startsWith("zone-") ? 2.4 : 3.1;
    } else if (selectedHall && HALLS[selectedHall]) {
      targetPt = HALLS[selectedHall].centroid;
      minZoom = 2.25;
    }
    if (!targetPt) return;
    const baseScale = Math.min(width / MAP_W, height / MAP_H);
    const desiredScreenX = insetLeft > 0 ? insetLeft + (width - insetLeft) / 2 : width / 2;
    const desiredScreenY = insetTop + Math.max(0, height - insetTop - insetBottom) / 2;
    setView((v) => {
      // Preserve deep zoom and avoid jumping when the user clicks a booth/zone already comfortably inside the viewport
      if (v.zoom >= minZoom) {
        const curScale = baseScale * v.zoom;
        const curSx = (targetPt.x - MAP_CENTER.x) * curScale + width / 2 + v.x;
        const curSy = (targetPt.y - MAP_CENTER.y) * curScale + height / 2 + v.y;
        const safeLeft = insetLeft > 0 ? insetLeft + 56 : 56;
        const safeRight = width - 56;
        const safeTop = insetTop + 44;
        const safeBottom = height - insetBottom - 44;
        if (curSx >= safeLeft && curSx <= safeRight && curSy >= safeTop && curSy <= safeBottom) {
          return v;
        }
      }
      const targetZoom = Math.max(v.zoom, minZoom);
      const scale = baseScale * targetZoom;
      const rawX = desiredScreenX - width / 2 - (targetPt.x - MAP_CENTER.x) * scale;
      const rawY = desiredScreenY - height / 2 - (targetPt.y - MAP_CENTER.y) * scale;
      const b = panBounds(scale, width, height, insetLeft, insetTop, insetBottom);
      return {
        zoom: targetZoom,
        x: Math.min(b.maxX, Math.max(b.minX, rawX)),
        y: Math.min(b.maxY, Math.max(b.minY, rawY))
      };
    });
  }, [mapFocusSeq, focusedBooth, selectedHall, insetLeft, insetTop, insetBottom]);
  useEffect(() => {
    const el = panel.current!;
    const resize = new ResizeObserver(() => {
      setUnit(Math.min(el.clientWidth / MAP_W, el.clientHeight / MAP_H));
      setView((v) =>
        adjust(
          v,
          el,
          1,
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          insetsRef.current.left,
          insetsRef.current.top,
          insetsRef.current.bottom
        )
      );
    });
    resize.observe(el);
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      setView((v) =>
        adjust(
          v,
          el,
          Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.002)),
          { x: e.clientX - b.left, y: e.clientY - b.top },
          undefined,
          insetsRef.current.left,
          insetsRef.current.top,
          insetsRef.current.bottom
        )
      );
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      resize.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, []);
  function zoom(ratio: number) {
    const el = panel.current!;
    const centerX = insetLeft > 0 ? insetLeft + (el.clientWidth - insetLeft) / 2 : el.clientWidth / 2;
    const centerY = insetTop + Math.max(0, el.clientHeight - insetTop - insetBottom) / 2;
    setView((v) => adjust(v, el, ratio, { x: centerX, y: centerY }, undefined, insetLeft, insetTop, insetBottom));
  }
  const position = (e: PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  function up(e: PointerEvent) {
    pointers.current.delete(e.pointerId);
  }
  const distance = [200, 100, 50, 25, 10, 5, 2].find((m) => (m * unit * view.zoom) / MAP_METERS_PER_UNIT <= 92) ?? 2;
  return (
    <div className={cn("@container relative size-full overflow-hidden rounded-[24px]", className)}>
      <div
        ref={panel}
        className="size-full touch-none cursor-grab active:cursor-grabbing"
        data-venue="2d"
        onPointerDown={(e) => {
          if (e.button !== 0 || pointers.current.size >= 2) return;
          if (!pointers.current.size) dragged.current = false;
          pointers.current.set(e.pointerId, position(e));
          // Capture on the hit element until the drag threshold, then on the stable panel.
          if (pointers.current.size === 2) {
            // Both touch contacts must survive label removal as the zoom level changes.
            dragged.current = true;
            for (const id of pointers.current.keys()) e.currentTarget.setPointerCapture(id);
          } else (e.target as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const map = pointers.current,
            old = map.get(e.pointerId);
          if (!old) return;
          const p = position(e);
          if (!dragged.current && Math.hypot(p.x - old.x, p.y - old.y) < 4) return;
          if (!dragged.current) e.currentTarget.setPointerCapture(e.pointerId);
          dragged.current = true;
          const prev = gesture(map);
          map.set(e.pointerId, p);
          const curr = gesture(map),
            el = e.currentTarget;
          setView((v) =>
            adjust(
              v,
              el,
              prev.d > 5 ? curr.d / prev.d : 1,
              curr,
              prev,
              insetsRef.current.left,
              insetsRef.current.top,
              insetsRef.current.bottom
            )
          );
        }}
        onClickCapture={(e) => {
          if (dragged.current && e.detail) e.stopPropagation();
        }}
        onPointerCancel={up}
        onPointerUp={up}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) up(e);
        }}
      >
        <MapSvg {...props} view={view} />
      </div>
      <div
        role="group"
        aria-label="地图缩放控制"
        className={cn(
          "absolute bottom-3 right-3 flex flex-col items-center gap-[2px] rounded-[24px] bg-surface-lowest/95 p-1 shadow-medium ring-1 ring-outline-variant/60",
          controlsClassName
        )}
      >
        <IconButton
          label="放大地图"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-t-full rounded-b-[8px] lg:size-9"
          disabled={view.zoom >= 24}
          onClick={() => zoom(1.5)}
        >
          <Plus />
        </IconButton>
        <IconButton
          label="缩小地图"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-[8px] lg:size-9"
          disabled={view.zoom <= 1}
          onClick={() => zoom(1 / 1.5)}
        >
          <Minus />
        </IconButton>
        <IconButton
          label="重置地图"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-t-[8px] rounded-b-full lg:size-9"
          onClick={() => {
            const el = panel.current;
            if (!el) return;
            setView(
              adjust(
                { zoom: 1, x: insetLeft * 0.5, y: (insetTop - insetBottom) * 0.5 },
                el,
                1,
                { x: 0, y: 0 },
                { x: 0, y: 0 },
                insetLeft,
                insetTop,
                insetBottom
              )
            );
          }}
        >
          <RotateCcw />
        </IconButton>
      </div>
      <div
        style={{ left: insetLeft > 0 ? insetLeft + 12 : 12 }}
        className={cn(
          "pointer-events-none absolute flex items-end gap-2 whitespace-nowrap rounded-xl bg-surface-lowest/90 px-3 py-2 text-[12px] font-bold tabular shadow-soft",
          insetLeft > 0 ? "bottom-12" : "bottom-[calc(132px+var(--safe-bottom))] lg:bottom-3"
        )}
      >
        <span
          className="whitespace-nowrap border-x border-b border-current px-1 text-center"
          style={{ minWidth: (distance * unit * view.zoom) / MAP_METERS_PER_UNIT }}
        >
          约 {distance} m
        </span>
        {Math.round(view.zoom * 100)}%
      </div>
      <div className="pointer-events-none absolute top-[154px] lg:top-[104px] right-3 lg:right-4 text-center text-[12px] font-black text-on-surface-variant">
        北
        <svg viewBox="0 0 20 26" width="20" fill="currentColor">
          <path d="M10 0 19 25 10 20 1 25Z" />
          <path d="M10 4 16 21 10 18Z" fill="var(--map-hub)" />
        </svg>
      </div>
    </div>
  );
}
