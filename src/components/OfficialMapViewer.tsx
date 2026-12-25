import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ExternalLink, ImageOff, Minus, Plus, RotateCcw } from "lucide-react";
import { OFFICIAL_HALL_IMAGES } from "../lib/boothData";
import { openInAppImage } from "../lib/toyLinks";
import { Button, IconButton, cn } from "./ui";

const HALL_TABS = ["all", "1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "8.1H"] as const;
export type OfficialMapKey = (typeof HALL_TABS)[number];

export function OfficialMapViewer({
  activeKey,
  onChangeKey,
  onSwitchTo2D,
  className
}: {
  activeKey: OfficialMapKey;
  onChangeKey: (key: OfficialMapKey) => void;
  onSwitchTo2D?: () => void;
  className?: string;
}) {
  const meta = OFFICIAL_HALL_IMAGES[activeKey] ?? OFFICIAL_HALL_IMAGES.all;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [imgError, setImgError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const drag = useRef<{ id: number; startX: number; startY: number; ox: number; oy: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImgError(false);
  }, [activeKey]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * (e.deltaMode ? 0.08 : 0.0022));
      setZoom((z) => {
        const nz = Math.max(1, Math.min(6, z * factor));
        if (nz <= 1.01) setPan({ x: 0, y: 0 });
        return nz;
      });
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function dist(m: Map<number, { x: number; y: number }>) {
    const vals = [...m.values()];
    if (vals.length < 2) return 0;
    return Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      pinchStart.current = { dist: dist(pointers.current), zoom };
      drag.current = null;
    } else if (pointers.current.size === 1) {
      drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, ox: pan.x, oy: pan.y };
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current && pinchStart.current.dist > 10) {
      const nextZ = Math.max(1, Math.min(6, pinchStart.current.zoom * (dist(pointers.current) / pinchStart.current.dist)));
      setZoom(nextZ);
      if (nextZ <= 1.01) setPan({ x: 0, y: 0 });
      return;
    }
    if (drag.current && drag.current.id === e.pointerId && zoom > 1) {
      setPan({
        x: drag.current.ox + (e.clientX - drag.current.startX),
        y: drag.current.oy + (e.clientY - drag.current.startY)
      });
    }
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  return (
    <div className={cn("flex h-full flex-col gap-2 overflow-hidden rounded-[24px] bg-surface-container-low p-2", className)}>
      <div className="no-scrollbar -my-1.5 flex items-center gap-1.5 overflow-x-auto px-1 py-1.5">
        {HALL_TABS.map((k) => {
          const active = k === activeKey;
          return (
            <button
              key={k}
              type="button"
              onClick={() => onChangeKey(k)}
              aria-pressed={active}
              className={cn(
                "state-layer relative h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-[12px] font-bold transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] lg:after:hidden",
                active
                  ? "bg-primary text-on-primary shadow-soft"
                  : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
              )}
            >
              {OFFICIAL_HALL_IMAGES[k].label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => openInAppImage(meta.src, meta.label)}
          className="ml-auto inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-3 text-[12px] font-bold text-primary hover:bg-primary-container/60"
        >
          原图 <ExternalLink className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="px-1.5 text-[11px] font-medium text-on-surface-variant">
        {meta.note} · 滚轮 / 双指缩放，放大后拖拽平移（来源：官方网盘原图，原生宽度 4776px；CPP 官网 7728px 版为放大图，无额外细节）
      </p>

      <div
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden rounded-[18px] bg-white cursor-grab active:cursor-grabbing"
      >
        {imgError ? (
          <div className="flex max-w-xs flex-col items-center justify-center gap-3 px-6 text-center text-[#142636]">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#dff0f8] text-[#0a6494]">
              <ImageOff className="size-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[14px] font-extrabold">该馆高清官图尚未缓存</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#3a556a]">联网后可查看原图，或先切回 2D 矢量图继续找摊。</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                size="sm"
                variant="tonal"
                onClick={() => {
                  setImgError(false);
                  setRetryTick((t) => t + 1);
                }}
              >
                重试
              </Button>
              {onSwitchTo2D && (
                <Button size="sm" variant="filled" onClick={onSwitchTo2D}>
                  切回 2D 矢量图
                </Button>
              )}
            </div>
          </div>
        ) : (
          <img
            key={`${activeKey}-${retryTick}`}
            src={retryTick > 0 ? `${meta.src}${meta.src.includes("?") ? "&" : "?"}r=${retryTick}` : meta.src}
            alt={`CP33 官方终宣馆图：${meta.label}`}
            draggable={false}
            onError={() => setImgError(true)}
            onLoad={() => setImgError(false)}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: "center center"
            }}
            className="max-h-full max-w-full select-none object-contain transition-transform duration-75"
          />
        )}
        <div
          role="group"
          aria-label="馆图缩放控制"
          className="pointer-events-auto absolute bottom-3 right-3 flex flex-col gap-[2px] rounded-[24px] bg-surface-lowest/92 p-1 shadow-medium ring-1 ring-outline-variant/60 backdrop-blur"
        >
          <IconButton
            size="sm"
            variant="ghost"
            shape="square"
            label="放大"
            className="size-11 rounded-t-full rounded-b-[8px] lg:size-9"
            onClick={() => setZoom((z) => Math.min(6, +(z * 1.35).toFixed(2)))}
          >
            <Plus className="size-4" />
          </IconButton>
          <IconButton
            size="sm"
            variant="ghost"
            shape="square"
            label="缩小"
            className="size-11 rounded-[8px] lg:size-9"
            onClick={() =>
              setZoom((z) => {
                const nz = Math.max(1, +(z / 1.35).toFixed(2));
                if (nz <= 1.01) setPan({ x: 0, y: 0 });
                return nz;
              })
            }
          >
            <Minus className="size-4" />
          </IconButton>
          <IconButton
            size="sm"
            variant="ghost"
            shape="square"
            label="复位"
            className="size-11 rounded-t-[8px] rounded-b-full lg:size-9"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            <RotateCcw className="size-4" />
          </IconButton>
        </div>
        {zoom > 1.05 && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-surface-lowest/90 px-2.5 py-1 text-[11px] font-bold text-on-surface shadow-soft tabular">
            {Math.round(zoom * 100)}%
          </div>
        )}
      </div>
    </div>
  );
}
