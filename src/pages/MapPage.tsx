import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Box,
  Check,
  ChevronRight,
  Compass,
  DoorOpen,
  Image as ImageIcon,
  Info,
  Layers,
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  Route,
  Sparkles,
  X
} from "lucide-react";
import { OfficialMapViewer, type OfficialMapKey } from "../components/OfficialMapViewer";
import {
  CP33_EXIT_RULE,
  ENTRY_CHANNEL_LIST,
  ENTRY_CHECKPOINTS,
  EXIT_PORTALS,
  EXIT_PORTAL_LIST,
  HALLS,
  HALL_ORDER,
  ORIGINS,
  PAID_AREA_NOTE,
  isInnerFacingGate
} from "../data/map";
import { CATALOG } from "../data/pois";
import { CROWD_META, formatDistance, formatDuration, formatHHMM, legGateHint } from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { ExitMode, KnownHall, Stop } from "../types";
import { Badge, Button, EmptyState, IconButton, SegmentedControl, cn } from "../components/ui";
import { CampusMap2D } from "../components/MapView";
import { activeGateRoles as collectActiveGateRoles, cadLabel } from "../components/MapLabels";
import { CATEGORY_META, VerifiedBadge } from "../components/meta";

const Venue3D = lazy(() => import("../components/Venue3D"));

const HALL_TONE_BG: Record<string, string> = {
  amber: "bg-tertiary-container text-on-tertiary-container",
  indigo: "bg-secondary-container text-on-secondary-container",
  ember: "bg-primary-container text-on-primary-container",
  teal: "bg-success-container text-on-success-container",
  gold: "bg-tertiary-container text-on-tertiary-container"
};

function LayerToggle({
  active,
  onClick,
  children,
  title
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className={cn(
        "state-layer inline-flex h-8 items-center gap-1.5 rounded-full pl-2 pr-2.5 text-[11.5px] font-bold transition-colors",
        active
          ? "bg-secondary-container text-on-secondary-container"
          : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
      )}
    >
      <span
        className={cn(
          "grid size-3.5 shrink-0 place-items-center rounded-[5px] border transition-colors",
          active ? "border-secondary bg-secondary text-on-secondary" : "border-outline/55"
        )}
        aria-hidden="true"
      >
        {active && <Check className="size-2.5" strokeWidth={3.6} />}
      </span>
      {children}
    </button>
  );
}

class Map3DBoundary extends Component<{ children: ReactNode; onFallback: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    /* 3D 渲染失败时由 fallback 提示切换到 2D */
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[30px] bg-surface-container px-6 text-center">
          <div className="grid size-14 place-items-center rounded-[20px] bg-surface-container-high text-on-surface-variant">
            <Box className="size-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[15px] font-extrabold text-on-surface">3D 沙盘暂时无法加载</p>
            <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-on-surface-variant">
              可能是当前浏览器 / 设备未启用 WebGL，或图形资源不足。切换到 2D
              平面地图仍可完整查看展馆、馆门、站点与路线。
            </p>
          </div>
          <Button variant="filled" leadingIcon={<MapIcon />} onClick={this.props.onFallback}>
            切换到 2D 平面地图
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

function MapLoading() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[30px] bg-surface-container">
      <div className="grid size-14 place-items-center rounded-[20px] bg-primary-container text-on-primary-container">
        <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
      </div>
      <div className="text-center">
        <p className="text-[14px] font-extrabold text-on-surface">正在搭建 3D 四叶草沙盘…</p>
        <p className="mt-1 text-[12px] text-on-surface-variant">
          按官方底图轮廓建模 · 首次加载会多花一点时间，之后将离线缓存
        </p>
      </div>
    </div>
  );
}

function detectWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export default function MapPage() {
  const { trip, plan, openEditStop, openPoiDetail, isPoiInTrip, setPage, openAdd, setTicket, setCoser, setExitMode, officialMapRequest, clearOfficialMapRequest } =
    useApp();
  const supports3D = useMemo(detectWebGL, []);
  // 手机 / 小屏与「减少动态效果」默认 2D，省电且首开更快；可一键切 3D 或官方馆图
  const [viewMode, setViewMode] = useState<"2d" | "3d" | "official">(() => {
    if (!supports3D || typeof window === "undefined") return "2d";
    if (window.innerWidth < 768 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "2d";
    return "3d";
  });
  const [officialKey, setOfficialKey] = useState<OfficialMapKey>("all");
  const [selectedHall, setSelectedHall] = useState<KnownHall | null>(null);
  const [activeStopUid, setActiveStopUid] = useState<string | null>(null);
  const [showAllGates, setShowAllGates] = useState(false);
  const [showSoftZones, setShowSoftZones] = useState(true);
  const [showPerimeterGates, setShowPerimeterGates] = useState(true);
  const [showPaidArea, setShowPaidArea] = useState(true);
  const [showFacilities, setShowFacilities] = useState(true);
  const hallCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!officialMapRequest) return;
    setOfficialKey(officialMapRequest.key);
    setViewMode("official");
    clearOfficialMapRequest();
  }, [officialMapRequest, clearOfficialMapRequest]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of plan.scheduled) {
      if (s.stop.hall !== "TBD") m.set(s.stop.hall, (m.get(s.stop.hall) ?? 0) + 1);
    }
    return m;
  }, [plan.scheduled]);

  const activeGateRoles = useMemo(() => collectActiveGateRoles(plan), [plan]);
  const activeGateCount = activeGateRoles.size;

  function handleSelectHall(hall: KnownHall) {
    setSelectedHall(hall);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      window.setTimeout(() => {
        hallCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 90);
    }
  }

  function handleSelectStop(stop: Stop) {
    setActiveStopUid(stop.uid);
    openEditStop(stop.uid);
  }

  const selectedMeta = selectedHall ? HALLS[selectedHall] : null;
  const hallStops = selectedHall ? plan.scheduled.filter((s) => s.stop.hall === selectedHall) : [];
  const hallCatalog = selectedHall ? CATALOG.filter((p) => p.hall === selectedHall) : [];
  const hallUnplaced = selectedHall ? plan.unplaced.filter((s) => s.hall === selectedHall) : [];
  const originDef = ORIGINS[plan.origin];
  const schematicHallCount = 8;

  return (
    <div className="space-y-5">
      {/* 页头 */}
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
            国家会展中心（上海） · 0 米层
          </p>
          <h1 className="mt-2 font-display text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-on-surface sm:text-[38px]">
            展馆地图<span className="text-primary">与步行路线</span>
          </h1>
          <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-on-surface-variant">
            支持交互式 2D 平面、3D 沙盘与终宣 8 张官方超清馆图无缝切换；已标注 7 个开放馆（7.1H 为普票安检）、三通道入场、四出口分时离场、4↔5 馆间高峰绿虚线绕行与 17 处关键设施。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge tone="gold" icon={<Info />}>
            终宣 7 馆超清原图已接入
          </Badge>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* 地图主卡 */}
        <section className="min-w-0 rounded-[32px] bg-surface-low p-3 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)] lg:col-span-8">
          <div className="flex flex-col gap-3 px-2 pb-2.5 pt-1.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-container text-on-primary-container">
                <Layers className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-[15px] font-extrabold text-on-surface">国家会展中心（上海）</h2>
                <p className="truncate text-[11.5px] font-medium text-on-surface-variant">
                  9 个排期馆 · {plan.scheduled.length} 站 · 参考起点：{originDef.short}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <SegmentedControl
                options={[
                  { value: "2d", label: "2D 平面", icon: <MapIcon /> },
                  {
                    value: "3d",
                    label: "3D 沙盘",
                    icon: <Box />,
                    hint: supports3D ? "可拖动旋转的 3D 沙盘" : "当前浏览器不支持 WebGL"
                  },
                  { value: "official", label: "官方馆图", icon: <ImageIcon /> }
                ]}
                value={viewMode}
                onChange={(v) => {
                  if (v === "3d" && !supports3D) return;
                  setViewMode(v as "2d" | "3d" | "official");
                }}
                ariaLabel="地图视图模式"
                size="sm"
              />
            </div>
          </div>

          {/* 图层开关 */}
          <div
            className="flex flex-wrap items-center gap-1.5 px-1 pb-2.5 sm:px-2"
            role="group"
            aria-label="地图图层"
          >
            <span className="mr-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-on-surface-variant/75">
              图层
            </span>
            <LayerToggle
              active={showPaidArea}
              onClick={() => setShowPaidArea((v) => !v)}
              title="显示 / 隐藏付费区（参考往届「游客活动区域」）：8 个主馆 + 中央广场 / 环道 + 馆间通道；NH（北登录厅）暂按南 / 西侧连通。含 CP33 官方三个入场通道、四个分时离场出口与 7.1H 安检 / 缓冲区斜纹"
            >
              付费区
            </LayerToggle>
            <LayerToggle
              active={showSoftZones}
              onClick={() => setShowSoftZones((v) => !v)}
              title="显示 / 隐藏拥堵避让区：7.1H 安检 / 缓冲区、东登录厅特殊着装核验区、VIP 入口通道、三条官方步行带、中央环道、入口前区、馆间窄道与散场出口"
            >
              拥堵避让
            </LayerToggle>
            <LayerToggle
              active={showAllGates}
              onClick={() => setShowAllGates((v) => !v)}
              title="标出所有馆门位置，放大可查看 G 编号"
            >
              全部馆门
            </LayerToggle>
            <LayerToggle
              active={showFacilities}
              onClick={() => setShowFacilities((v) => !v)}
              title="显示 / 隐藏终宣设施点位（7 馆咨询台、寄包处、顺丰寄存、更衣室、医疗 16m、4 处姜茶、票根、碰一下）"
            >
              终宣设施
            </LayerToggle>
            <LayerToggle
              active={showPerimeterGates}
              onClick={() => setShowPerimeterGates((v) => !v)}
              title="显示 / 隐藏官方导览图的 21 个外环出入口编号"
            >
              外环出入口
            </LayerToggle>
          </div>

          <div className="relative h-[clamp(420px,112vw,620px)] sm:h-[600px] lg:h-[680px] xl:h-[740px]">
            {viewMode === "official" ? (
              <OfficialMapViewer activeKey={officialKey} onChangeKey={setOfficialKey} />
            ) : viewMode === "3d" && supports3D ? (
              <Map3DBoundary onFallback={() => setViewMode("2d")}>
                <Suspense fallback={<MapLoading />}>
                  <Venue3D
                    selectedHall={selectedHall}
                    activeStopUid={activeStopUid}
                    onSelectHall={handleSelectHall}
                    onSelectStop={handleSelectStop}
                    showAllGates={showAllGates}
                    showPerimeterGates={showPerimeterGates}
                    onFallback={() => setViewMode("2d")}
                    showSoftZones={showSoftZones}
                    showPaidArea={showPaidArea}
                  />
                </Suspense>
              </Map3DBoundary>
            ) : (
              <CampusMap2D
                selectedHall={selectedHall}
                onSelectHall={handleSelectHall}
                activeStopUid={activeStopUid}
                onSelectStop={handleSelectStop}
                showAllGates={showAllGates}
                showSoftZones={showSoftZones}
                showPerimeterGates={showPerimeterGates}
                showPaidArea={showPaidArea}
                showFacilities={showFacilities}
              />
            )}
          </div>

          <div className="mx-1 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[16px] bg-surface-container-low px-3 py-2 text-[10.5px] font-bold text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: "var(--map-paid-stroke)" }} aria-hidden="true" />
              付费区
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: "var(--map-entry-regular)" }} aria-hidden="true" />
              普票入口
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: "var(--map-entry-coser)" }} aria-hidden="true" />
              COSER 入口
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: "var(--map-entry-vip)" }} aria-hidden="true" />
              VIP 入口
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full opacity-80" style={{ background: "var(--map-exit)" }} aria-hidden="true" />
              离场出口（官方分时）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: "#1E8E3E" }} aria-hidden="true" />
              4↔5 高峰绕行（终宣图2）
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-[2px] opacity-70" style={{ background: "repeating-linear-gradient(45deg, var(--map-hall-text) 0 2px, transparent 2px 4px)" }} aria-hidden="true" />
              7.1H 安检 / 缓冲区（官方）
            </span>
          </div>
          <div className="flex flex-col gap-1.5 px-2.5 pb-1 pt-2.5 text-[11.5px] font-semibold text-on-surface-variant">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              <span className="inline-flex items-start gap-1.5">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {viewMode === "official"
                    ? "终宣 7 张 CPP 7728×3699 单馆原图 + 网盘《全馆地图》；滚轮 / 双指缩放，放大后拖拽平移。"
                    : viewMode === "3d"
                      ? "拖动旋转，双指或滚轮缩放。剖开屋顶可查看门廊与拥堵区，虚线为贴地路线。"
                      : "拖动平移，双指或滚轮缩放。"}
                  {viewMode !== "official" && " 绿虚线为散场高峰 4↔5 馆间绕行线，圆点为终宣设施（咨询台/寄包/更衣/医疗/姜茶/票根/碰一下）。"}
                </span>
              </span>
              {!supports3D && (
                <span className="text-[11px] font-bold text-on-surface-variant/80">
                  当前环境未启用 WebGL，已切换为 2D 平面。
                </span>
              )}
            </div>
            <p className="text-[10.5px] font-medium leading-relaxed text-on-surface-variant/80">
              依据：CP33 终宣图1/2/5/6/7 与 CPP 7728×3699 单馆超清原图（2026-12-24）；矢量轮廓按 NECC 0 米层导览图拟合。
            </p>
          </div>
        </section>

        {/* 右侧信息栏 */}
        <aside className="min-w-0 space-y-4 lg:col-span-4">
          {/* 展馆信息卡 */}
          <div
            ref={hallCardRef}
            className="scroll-mt-20 rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
          >
            {selectedMeta && selectedHall ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "grid size-12 shrink-0 place-items-center rounded-[18px] font-display text-[16px] font-extrabold",
                        HALL_TONE_BG[selectedMeta.tone]
                      )}
                    >
                      {selectedMeta.mapLabel}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-[18px] font-extrabold tracking-[-0.01em] text-on-surface">
                        {selectedMeta.name}
                      </h2>
                      <p className="mt-0.5 truncate text-[12px] font-semibold text-on-surface-variant">
                        {selectedMeta.status}
                      </p>
                    </div>
                  </div>
                  <IconButton label="取消聚焦展馆" variant="ghost" size="sm" onClick={() => setSelectedHall(null)}>
                    <X />
                  </IconButton>
                </div>

                <p className="mt-3 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-[12px] font-semibold leading-relaxed text-on-surface shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                  {selectedMeta.positionNote}
                </p>
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-on-surface-variant">{selectedMeta.blurb}</p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-[18px] bg-surface-container-low px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                    <p className="text-[10.5px] font-bold text-on-surface-variant">行程站点</p>
                    <p className="mt-1 font-display text-[20px] font-extrabold leading-none tabular text-on-surface">
                      {hallStops.length + hallUnplaced.length}
                      <span className="ml-1 text-[10.5px] font-bold text-on-surface-variant">个</span>
                    </p>
                  </div>
                  <div className="rounded-[18px] bg-surface-container-low px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                    <p className="text-[10.5px] font-bold text-on-surface-variant">门通行点</p>
                    <p className="mt-1 font-display text-[20px] font-extrabold leading-none tabular text-on-surface">
                      {selectedMeta.gates.length}
                    </p>
                  </div>
                  <div className="rounded-[18px] bg-surface-container-low px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                    <p className="text-[10.5px] font-bold text-on-surface-variant">官方地点</p>
                    <p className="mt-1 font-display text-[20px] font-extrabold leading-none tabular text-on-surface">
                      {hallCatalog.length}
                      <span className="ml-1 text-[10.5px] font-bold text-on-surface-variant">个</span>
                    </p>
                  </div>
                </div>

                {/* 馆门分布 */}
                <div className="mt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">
                      馆门 · G 顺时针索引
                    </h3>
                    <span className="shrink-0 text-[10.5px] font-bold text-on-surface-variant/80">
                      {selectedMeta.gateCountSource === "cad-22"
                        ? "馆图 01–22"
                        : selectedMeta.id === "NH"
                          ? "6 门推算"
                          : "馆图 01–21 · 05 分双点"}
                    </span>
                  </div>
                  <div
                    className="thin-scrollbar mt-2 grid max-h-[188px] grid-cols-2 gap-1 overflow-y-auto pr-1"
                    role="list"
                    aria-label={`${selectedMeta.name} 的馆门列表`}
                  >
                    {selectedMeta.gates.map((g) => {
                      const role = activeGateRoles.get(g.id);
                      const inner = isInnerFacingGate(g);
                      return (
                        <span
                          key={g.id}
                          role="listitem"
                          title={`${g.hall} ${g.label} · ${inner ? "内场侧门" : "外墙门（往届关闭 / 不作场内通行）"}${role ? ` · 当前路线 ${role}` : ""}（工具索引，开放情况以官方公告为准）`}
                          className={cn(
                            "inline-flex h-7 min-w-0 items-center justify-center gap-1 rounded-[10px] px-1 text-[11px] font-bold tabular",
                            role
                              ? "bg-primary text-on-primary"
                              : inner
                                ? "bg-surface-container-high text-on-surface-variant"
                                : "bg-surface-container-low text-on-surface-variant/55 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                          )}
                        >
                          G{String(g.index).padStart(2, "0")}
                          <span className="font-medium">{cadLabel(g)}</span>
                          <span className="truncate text-[10px] font-semibold opacity-80">
                            {g.side.replace("侧", "")}
                          </span>
                          {role && (
                            <span className="rounded-[5px] bg-on-primary/25 px-1 text-[9px] font-extrabold leading-[14px]">
                              {role}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[10.5px] font-medium leading-relaxed text-on-surface-variant/85">
                    {selectedMeta.id !== "NH"
                      ? `图号取自单馆平面图，G 号是工具索引。实线为内场侧门（${selectedMeta.gates.filter(isInnerFacingGate).length} 个），虚线为外墙门（${selectedMeta.gates.filter((g) => !isInnerFacingGate(g)).length} 个，往届不作场内通行）。`
                      : "NH 未取得馆图，按东北 / 西北各 1、南 2、东 1、西 1 布置 6 扇推算门。"}
                    当前路线用到的门以主题色高亮并标注「入 / 出」。往届 CP2025SP 七馆场馆图：每馆 7 处双向门开放（邻馆墙 5 + 中央广场内侧 2），右侧外墙 2 门打红叉关闭；CP33 实际开放馆门以官方终宣场地图与现场指引为准。
                  </p>
                </div>

                {hallStops.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">
                      本馆行程站点
                    </h3>
                    <div className="mt-2 space-y-1.5">
                      {hallStops.map((s) => (
                        <button
                          key={s.stop.uid}
                          type="button"
                          onClick={() => handleSelectStop(s.stop)}
                          onMouseEnter={() => setActiveStopUid(s.stop.uid)}
                          onFocus={() => setActiveStopUid(s.stop.uid)}
                          className="state-layer flex w-full items-center gap-2.5 rounded-[16px] bg-surface-container-low px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
                        >
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-display text-[12px] font-extrabold text-on-primary">
                            {s.order}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-bold text-on-surface">
                              {s.stop.name}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] font-semibold text-on-surface-variant">
                              {formatHHMM(s.startMin)}–{formatHHMM(s.endMin)}
                              {s.stop.boothCode ? ` · ${s.stop.boothCode}` : ""}
                            </span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {hallCatalog.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-wide text-on-surface-variant">
                      已收录的官方地点
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {hallCatalog.map((p) => {
                        const inTrip = isPoiInTrip(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => openPoiDetail(p.id)}
                            className={cn(
                              "state-layer inline-flex h-9 max-w-full items-center gap-1.5 rounded-full px-3 text-[11.5px] font-bold",
                              inTrip
                                ? "bg-success-container text-on-success-container"
                                : "bg-surface-container-high text-on-surface hover:bg-surface-highest"
                            )}
                            title={`查看：${p.name}`}
                          >
                            {inTrip ? (
                              <Check className="size-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span className="truncate">
                              {p.boothCode ? `${p.boothCode} · ` : ""}
                              {p.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {hallStops.length === 0 && hallUnplaced.length === 0 && hallCatalog.length === 0 && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-surface-container-low px-3.5 py-3 text-[12px] font-medium leading-relaxed text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      这个馆还没有已核验的公开展位信息。官方场地图 /
                      摊宣公布后，可以在「发现」或「自定义添加」里把摊位指定到本馆参与路线计算。
                    </span>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="tonal" size="sm" leadingIcon={<Compass />} onClick={() => setPage("explore")}>
                    去发现页看看
                  </Button>
                  <Button variant="outlined" size="sm" leadingIcon={<MapPin />} onClick={openAdd}>
                    手动添加本馆摊位
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[18px] font-extrabold tracking-[-0.01em] text-on-surface">展馆速览</h2>
                    <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">
                      点击地图上的展馆，或从下方选择，查看馆门方位、馆图编号和你的路线站点。
                    </p>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                    <MapIcon className="size-[18px]" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-1.5" role="group" aria-label="选择展馆">
                  {HALL_ORDER.map((h) => {
                    const meta = HALLS[h];
                    const c = counts.get(h) ?? 0;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHall(h)}
                        className="state-layer flex flex-col items-start gap-1 rounded-[18px] bg-surface-container-low px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-colors hover:bg-surface-container"
                      >
                        <span className="font-display text-[14px] font-extrabold leading-none text-on-surface">
                          {meta.mapLabel}
                        </span>
                        <span className="max-w-full truncate text-[10.5px] font-semibold leading-none text-on-surface-variant">
                          {c > 0 ? `已排 ${c} 站` : `${meta.gates.length} 门点 · ${meta.mapSub}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 读图与校正要点 */}
                <div className="mt-4 space-y-2.5 rounded-[22px] bg-primary-container/50 px-3.5 py-3.5 text-[12px] leading-relaxed text-on-primary-container">
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[9.5px] font-extrabold text-on-primary">
                      1
                    </span>
                    <span>
                      <b>步行边界</b>：{schematicHallCount} 个主馆 + NH 按官方底图拟合；办公楼 A/B/C、洲际酒店与喷泉不可穿越；中央商业内环按 BW 经验修正为可经门洞 / 中央广场穿行（模型将 4 个商业体块按门洞拆为 8 片，另留轴线开口），跨馆经馆间 / 馆外通道与馆门通行。NH（北登录厅）CP33 角色待官方公布，暂按南 / 西侧与场内连通、北 / 东侧为外场；7.1H 为 CP33 官方普通票安检检票 / 缓冲区。
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[9.5px] font-extrabold text-on-primary">
                      2
                    </span>
                    <span>
                      <b>馆门（几何筛选，非开放清单）</b>：8 个主馆各 22 个通行点、NH 6 个推算点。路线只使用朝向馆间道 / 十字通道 / 中央广场的内场门（8 馆对称各 12–14 扇，NH 南 2 + 西 1）——往届 CP2025SP 七馆场馆图显示开放门只在邻馆墙（每馆 5 处）与中央广场内侧（2 处），右侧外墙 2 门打红叉关闭、无开放门，与本工具筛选一致；地图上内场门实线、外墙门虚线淡化。朝外环、卸货区或登录厅背墙的门不作为场内常规出入口；当前路线用到的门高亮并标注「入 / 出」，当日开放情况以官方公告为准。
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-primary text-[9.5px] font-extrabold text-on-primary">
                      3
                    </span>
                    <span>
                      <b>付费区与拥堵避让</b>：参考往届「游客活动区域」，检票后可通行 8 个主馆 + 中央广场 / 环道 + 馆间通道；NH（北登录厅）在虚线外，暂按边界厅处理。CP33 官方路线：普通票在 7.1H 安检检票 / 缓冲区（模型沿馆内等效折线），特殊着装普票在东登录厅核验，VIP 在 2/1 馆间；另标出官方步行带、中央环道、入口前区、馆间窄道与散场出口；开启「避开拥堵」后按人流强度绕行，距离为几何估算、时间为拥堵折算。
                    </span>
                  </p>
                </div>

                <div className="mt-3 flex items-start gap-2.5 rounded-[20px] bg-surface-container-low px-3.5 py-3 text-[12px] font-medium leading-relaxed text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                  <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    5.1H / 6.1H 已官宣多个企业展位与舞台；4.1H 含原创 OC 出展企划；2.1H / 4.1H 设大会咨询台（贰馆 /
                    肆馆）。其余馆的具体用途以官方终宣为准。
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 入场验票 / 离场 */}
          <div className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-extrabold text-on-surface">入场验票 · 离场（CP33 官方路线）</h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant">
                  按 CP33 官方《游客入场路线》《游客离场路线》（2026-12-24）更新；付费区形状仍参考往届「游客活动区域」，现场以围栏、广播与指示牌为准。
                </p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-container-high text-on-surface-variant">
                <DoorOpen className="size-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {ENTRY_CHANNEL_LIST.map((cp) => {
                const current = plan.entryChannel === cp.id;
                return (
                  <div
                    key={cp.id}
                    className={cn(
                      "rounded-[18px] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]",
                      current ? "bg-secondary-container/60" : "bg-surface-container-low"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold text-on-surface">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: `var(--map-entry-${cp.id})` }}
                          aria-hidden="true"
                        />
                        {cp.label}
                      </span>
                      {current && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-on-primary">
                          {trip.ticket === "vip" ? "当前票种" : trip.coser ? "COSER 通道" : "常服通道"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11.5px] font-semibold text-on-surface-variant">{cp.portal}</p>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-on-surface-variant/85">
                      {cp.metro} · {cp.dropOff}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 rounded-[18px] bg-primary-container/45 px-3.5 py-2.5 text-[11px] leading-relaxed text-on-primary-container">
              <p className="text-[12px] font-extrabold">离场出口（独立于入口 · CP33 官方分时离场路线）</p>
              <div className="mt-1.5 space-y-1">
                {EXIT_PORTAL_LIST.map((ex) => {
                  const current = plan.returnLeg?.exitPortal === ex.id;
                  return (
                    <div
                      key={ex.id}
                      className={cn(
                        "rounded-[14px] px-2.5 py-1.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]",
                        current ? "bg-surface-lowest text-on-surface" : "bg-surface-lowest/55"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <span className="text-[11.5px] font-extrabold">
                          {ex.short} · {ex.openWhen === "before15" ? "约 15:00 前" : "约 15:00 起"}
                        </span>
                        {current && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-on-primary">
                            本次返程
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10.5px] leading-snug opacity-85">{ex.transit}</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed opacity-85">{CP33_EXIT_RULE}</p>
            </div>
            <div className="mt-3 rounded-[18px] bg-secondary-container/55 px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-on-secondary-container">
              官方下客 / 停车：网约车按票种定位 普通票「盈港东路」、特殊着装普票「涞港路」、VIP「崧泽大道」；私家车 普通票 P3 地面停车场、特殊着装普票 P8 地面停车场、VIP / 摊主 北广场停车场。
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-on-surface-variant/85">{PAID_AREA_NOTE}</p>
          </div>

          {/* 快捷切换 */}
          <div className="rounded-[30px] bg-surface-low p-4 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <h2 className="text-[13px] font-extrabold text-on-surface">快捷切换</h2>
            <div className="mt-2 space-y-2.5">
              <div>
                <p className="text-[10.5px] font-bold text-on-surface-variant">入场通道</p>
                <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="快捷切换入场通道">
                  {[
                    { key: "regular", label: "常服普票", active: trip.ticket === "regular" && !trip.coser, apply: () => { setTicket("regular"); setCoser(false); } },
                    { key: "coser", label: "COSER 普票", active: trip.ticket === "regular" && trip.coser, apply: () => { setTicket("regular"); setCoser(true); } },
                    { key: "vip", label: "VIP", active: trip.ticket === "vip", apply: () => setTicket("vip") }
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={item.active}
                      onClick={item.apply}
                      className={cn(
                        "state-layer inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-bold transition-colors",
                        item.active
                          ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                          : "bg-surface-container-low text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10.5px] font-bold text-on-surface-variant">离场方式</p>
                <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="快捷切换离场方式">
                  {[
                    { key: "reference" as ExitMode, label: "往届馆间出口" },
                    { key: "portal" as ExitMode, label: "入场口原路" }
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={trip.exitMode === item.key}
                      onClick={() => setExitMode(item.key)}
                      className={cn(
                        "state-layer inline-flex h-8 items-center rounded-full px-3 text-[11.5px] font-bold transition-colors",
                        trip.exitMode === item.key
                          ? "bg-secondary-container text-on-secondary-container shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--md-secondary)_45%,transparent)]"
                          : "bg-surface-container-low text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container"
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 路线摘要 */}
          <div className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-extrabold text-on-surface">当前路线</h2>
              <button
                type="button"
                onClick={() => setPage("plan")}
                className="state-layer inline-flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-bold text-primary"
              >
                回到行程
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-[18px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <p className="text-[10.5px] font-bold text-on-surface-variant">预估步行</p>
                <p className="mt-1 font-display text-[21px] font-extrabold leading-none tabular text-on-surface">
                  {plan.scheduled.length ? formatDistance(plan.totalDistanceM) : "—"}
                </p>
              </div>
              <div className="rounded-[18px] bg-surface-container-low px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <p className="text-[10.5px] font-bold text-on-surface-variant">预计返程</p>
                <p className="mt-1 font-display text-[21px] font-extrabold leading-none tabular text-on-surface">
                  {plan.returnMin !== null ? formatHHMM(plan.returnMin) : "—"}
                </p>
              </div>
              <div className="col-span-2 flex flex-col gap-1.5 rounded-[18px] bg-surface-container-low px-3.5 py-2.5 text-[11.5px] font-semibold text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span>
                    参考起点 <b className="text-on-surface">{originDef.short}</b> · {plan.scheduled.length} 站已定位
                    {plan.unplaced.length > 0 ? ` · ${plan.unplaced.length} 个待定位` : ""}
                  </span>
                  <span>
                    步行 {formatDuration(plan.totalWalkMin)} · 停留 {formatDuration(plan.totalDwellMin)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-on-surface-variant/85">
                  <span className="inline-flex items-center gap-1">
                    <DoorOpen className="size-3.5" aria-hidden="true" />经 {activeGateCount} 个馆门点（估算）
                  </span>
                  <span>
                    入场：{ENTRY_CHECKPOINTS[plan.entryChannel].label}
                    {originDef.inside ? "（已入场起点，跳过检票）" : ""}
                  </span>
                  <span>
                    离场：
                    {plan.returnLeg?.exitPortal
                      ? EXIT_PORTALS[plan.returnLeg.exitPortal].short
                      : plan.returnLeg?.entryChannel
                        ? `${ENTRY_CHECKPOINTS[plan.returnLeg.entryChannel].label} 原路`
                        : originDef.inside
                          ? "场内步行回中央广场"
                          : "—"}
                  </span>
                  <span>
                    拥堵避让：
                    {trip.avoidCrowd
                      ? `已开启 · ${CROWD_META[trip.crowd].label} ×${CROWD_META[trip.crowd].softFactor}`
                      : "未开启（仅建筑绕行）"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 路线站点列表 */}
          <div className="rounded-[30px] bg-surface-low p-5 shadow-soft shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-extrabold text-on-surface">路线站点</h2>
              <Badge tone="neutral">{trip.stops.length} 个地点</Badge>
            </div>

            {trip.stops.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon={<Route />}
                  title="还没有站点"
                  description="去「发现」页挑选官方已官宣展位或专区街道，添加后地图会立刻画出你的路线。"
                  actions={
                    <Button variant="filled" size="sm" leadingIcon={<Compass />} onClick={() => setPage("explore")}>
                      去发现页
                    </Button>
                  }
                  className="!py-8"
                />
              </div>
            ) : (
              <div className="thin-scrollbar mt-3 max-h-[480px] space-y-1.5 overflow-y-auto pr-1">
                {plan.scheduled.map((s, i) => {
                  const active = s.stop.uid === activeStopUid;
                  const hint = legGateHint(plan.legs[i]);
                  return (
                    <button
                      key={s.stop.uid}
                      type="button"
                      onClick={() => handleSelectStop(s.stop)}
                      onMouseEnter={() => setActiveStopUid(s.stop.uid)}
                      onMouseLeave={() => setActiveStopUid(null)}
                      onFocus={() => setActiveStopUid(s.stop.uid)}
                      aria-label={`第 ${s.order} 站：${s.stop.name}，${formatHHMM(s.startMin)} 开始。${hint ?? ""}。点击查看或编辑`}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[18px] px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_var(--md-outline-variant)] transition-colors",
                        active
                          ? "bg-secondary-container text-on-secondary-container"
                          : "bg-surface-container-low hover:bg-surface-container"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full font-display text-[12px] font-extrabold",
                          active ? "bg-surface-lowest text-on-secondary-container" : "bg-primary text-on-primary"
                        )}
                      >
                        {s.order}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold">{s.stop.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] font-semibold opacity-75">
                          {HALLS[s.stop.hall as KnownHall].short}
                          {s.stop.boothCode ? ` · ${s.stop.boothCode}` : ""} · {formatHHMM(s.startMin)}–
                          {formatHHMM(s.endMin)}
                        </span>
                        {hint && (
                          <span className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] font-semibold opacity-80">
                            <DoorOpen className="size-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{hint}</span>
                          </span>
                        )}
                      </span>
                      <ChevronRight className="size-4 shrink-0 opacity-60" aria-hidden="true" />
                    </button>
                  );
                })}
                {plan.unplaced.map((stop) => (
                  <button
                    key={stop.uid}
                    type="button"
                    onClick={() => handleSelectStop(stop)}
                    aria-label={`${stop.name}，馆位待定位。点击设置展馆`}
                    className="flex w-full items-center gap-2.5 rounded-[18px] bg-tertiary-container/55 px-3 py-2.5 text-left text-on-tertiary-container shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--md-tertiary)_25%,transparent)] transition-colors hover:bg-tertiary-container"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-lowest/70">
                      <MapPin className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold">{stop.name}</span>
                      <span className="mt-0.5 block truncate text-[11px] font-semibold opacity-80">
                        待定位 · 点击指定展馆
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 opacity-60" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
