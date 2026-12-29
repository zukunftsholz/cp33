import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent, type ReactNode, type SetStateAction } from "react";
import {
  Award,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  ExternalLink,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  ListChecks,
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Route,
  Search,
  Share2,
  Sparkles,
  Sun,
  X
} from "lucide-react";
import { EVENT } from "../data/event";
import { HALLS } from "../data/map";
import { ALLCPP_WISHLIST_URL, OFFICIAL_HALL_IMAGES, normalizePrimaryZone } from "../lib/boothData";
import { copyExternalLink } from "../lib/toyLinks";
import { LOCAL_BUILD_ID, fetchRemoteVersion, readAutoRefresh, refreshLocalData } from "../lib/cacheSync";
import {
  INITIAL_USER_GEO,
  accuracyToMapUnits,
  coordsToMap,
  formatVenueDistance,
  readGeoDatum,
  writeGeoDatum,
  type GeoDatum,
  type UserGeoState
} from "../lib/geo";
import { formatDistance, formatDuration, formatHHMM } from "../lib/planner";
import { useApp, type SheetSnap } from "../state/AppContext";
import type { KnownHall, PageId, Stop } from "../types";
import { CampusMap2D } from "./MapView";
import { OfficialMapViewer, type OfficialMapKey } from "./OfficialMapViewer";
import { BrandMark } from "./Brand";
import { Badge, Button, ButtonGroup, ExpressiveLoadingIndicator, IconButton, SplitButton, cn } from "./ui";
import { HallChip } from "./meta";

const Venue3D = lazy(() => import("./Venue3D"));

const DRAWER_TABS: Array<{ id: Exclude<PageId, "map">; label: string; icon: typeof Route }> = [
  { id: "explore", label: "找摊", icon: Compass },
  { id: "plan", label: "行程", icon: Route },
  { id: "intel", label: "情报", icon: Newspaper },
  { id: "list", label: "清单", icon: ListChecks }
];

function detectWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Map3DBoundary extends Component<{ children: ReactNode; onFallback: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-surface-container px-6 text-center">
          <Box className="size-8 text-on-surface-variant" aria-hidden="true" />
          <p className="text-[14px] font-extrabold text-on-surface">3D 沙盘暂时无法加载</p>
          <Button variant="filled" leadingIcon={<MapIcon />} onClick={this.props.onFallback}>
            切回 2D 平面
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

function LayerPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "state-layer m3e-shape-morph m3e-morph-xs relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap px-2.5 text-[12px] font-bold after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] active:scale-[0.95] lg:after:hidden",
        active
          ? "rounded-[10px] bg-secondary-container text-on-secondary-container shadow-soft"
          : "rounded-full bg-surface-lowest/90 text-on-surface-variant hover:text-on-surface"
      )}
    >
      {active && <Check className="size-3 shrink-0" strokeWidth={3.2} aria-hidden="true" />}
      {children}
    </button>
  );
}

function toOfficialKey(h: string): OfficialMapKey {
  if (h === "1.1H" || h === "2.1H" || h === "3H" || h === "4.1H" || h === "5.1H" || h === "6.1H" || h === "8.1H") {
    return h;
  }
  return "all";
}

export function MapFirstShell({ children }: { children: ReactNode }) {
  const {
    page,
    setPage,
    trip,
    attendMode,
    plan,
    resolvedTheme,
    setThemePref,
    setCommandOpen,
    openShare,
    openMemorial,
    openEditStop,
    openAdd,
    addCustomStop,
    showToast,
    mapMode,
    setMapMode,
    officialKey,
    setOfficialKey,
    selectedHall,
    setSelectedHall,
    focusedBooth,
    clearFocusedBooth,
    drawerOpen,
    setDrawerOpen,
    sheetSnap,
    setSheetSnap,
    openDrawerTab,
    openOfficialHallMap,
    optimizeNow,
    setOrderMode,
    setTicket,
    setCoser
  } = useApp();

  const supports3D = useMemo(detectWebGL, []);
  const [showPaidArea, setShowPaidArea] = useState(true);
  const [showBooths, setShowBooths] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showAllGates, setShowAllGates] = useState(false);
  const [showFacilities, setShowFacilities] = useState(true);
  const [showPerimeterGates, setShowPerimeterGates] = useState(true);
  const [refreshingData, setRefreshingData] = useState(false);
  const [userGeo, setUserGeo] = useState<UserGeoState>(() => ({ ...INITIAL_USER_GEO, datum: readGeoDatum() }));
  const geoWatchRef = useRef<number | null>(null);
  const geoOutsideNotifiedRef = useRef(false);
  const rawFixRef = useRef<{ lat: number; lon: number; accuracy: number } | null>(null);
  const datumRef = useRef<GeoDatum>(readGeoDatum());

  function applyGeoFix(lat: number, lon: number, accuracy: number, datum: GeoDatum) {
    rawFixRef.current = { lat, lon, accuracy };
    const mapped = coordsToMap(lat, lon, datum);
    const accuracyU = accuracyToMapUnits(accuracy);
    if (mapped.inPerimeter) {
      geoOutsideNotifiedRef.current = false;
      setUserGeo({
        enabled: true,
        status: "inside",
        datum,
        point: mapped.point,
        hall: mapped.hall,
        accuracyM: accuracy,
        accuracyU,
        distanceToVenueM: mapped.distanceM,
        lat,
        lon,
        wgsLat: mapped.wgsLat,
        wgsLon: mapped.wgsLon
      });
    } else {
      setUserGeo({
        enabled: true,
        status: "outside",
        datum,
        point: null,
        hall: null,
        accuracyM: accuracy,
        accuracyU,
        distanceToVenueM: mapped.distanceM,
        lat,
        lon,
        wgsLat: mapped.wgsLat,
        wgsLon: mapped.wgsLon
      });
      if (!geoOutsideNotifiedRef.current) {
        geoOutsideNotifiedRef.current = true;
        showToast(
          `当前位于合围区外（距国展约 ${formatVenueDistance(mapped.distanceM)} · ${datum === "gcj02" ? "GCJ-02" : "WGS-84"}）`,
          { tone: "info" }
        );
      }
    }
  }

  function toggleGeoDatum() {
    const next: GeoDatum = datumRef.current === "wgs84" ? "gcj02" : "wgs84";
    datumRef.current = next;
    writeGeoDatum(next);
    geoOutsideNotifiedRef.current = false;
    const fix = rawFixRef.current;
    if (fix && userGeo.enabled) {
      applyGeoFix(fix.lat, fix.lon, fix.accuracy, next);
    } else {
      setUserGeo((prev) => ({ ...prev, datum: next }));
    }
    showToast(
      next === "gcj02" ? "已切换为 GCJ-02 火星坐标纠偏（适配微信/国内内置浏览器）" : "已切换为 WGS-84 标准 GPS 坐标",
      { tone: "info" }
    );
  }

  function stopUserGeo() {
    if (geoWatchRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchRef.current);
      geoWatchRef.current = null;
    }
    rawFixRef.current = null;
    geoOutsideNotifiedRef.current = false;
    setUserGeo({ ...INITIAL_USER_GEO, datum: datumRef.current });
  }

  function toggleUserGeo() {
    if (userGeo.enabled) {
      stopUserGeo();
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("当前浏览器不支持定位", { tone: "danger" });
      return;
    }
    geoOutsideNotifiedRef.current = false;
    setUserGeo({ ...INITIAL_USER_GEO, enabled: true, status: "locating", datum: datumRef.current });
    geoWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => applyGeoFix(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, datumRef.current),
      (err) => {
        stopUserGeo();
        showToast(
          err.code === err.PERMISSION_DENIED ? "未授予位置权限" : "定位失败，请检查 GPS 或稍后重试",
          { tone: "danger" }
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }

  useEffect(() => stopUserGeo, []);

  const activeUserLocation =
    userGeo.enabled && userGeo.status === "inside" && userGeo.point
      ? { point: userGeo.point, accuracyM: userGeo.accuracyM, accuracyU: userGeo.accuracyU, hall: userGeo.hall }
      : null;

  async function handleManualRefresh() {
    if (refreshingData) return;
    setRefreshingData(true);
    const res = await refreshLocalData();
    if (!res.ok) {
      setRefreshingData(false);
      showToast(res.offline ? "当前离线，联网后再试" : "刷新失败，请稍后重试", { tone: "danger" });
    }
  }

  useEffect(() => {
    let alive = true;
    async function checkOnlineUpdate() {
      if (!readAutoRefresh() || !navigator.onLine) return;
      const remote = await fetchRemoteVersion();
      if (!alive || !remote || remote.buildId === LOCAL_BUILD_ID) return;
      showToast(`发现新数据 v${remote.version}，点击更新`, {
        tone: "info",
        actionLabel: "立即刷新",
        onAction: () => {
          void refreshLocalData();
        }
      });
    }
    const timer = window.setTimeout(() => void checkOnlineUpdate(), 1800);
    const onOnline = () => void checkOnlineUpdate();
    window.addEventListener("online", onOnline);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [showToast]);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Normalize "map" page to "explore" inside the floating drawer since the map is ALWAYS visible
  const activeTab: Exclude<PageId, "map"> = page === "map" ? "explore" : page;
  const wideDrawer = activeTab === "intel" || activeTab === "list";
  const drawerWidth = wideDrawer ? 560 : 400;
  const mapInsetLeft = isDesktop && drawerOpen && mapMode !== "official" ? drawerWidth + 16 : 0;

  // Measure real mobile chrome & snapped sheet heights so 2D/3D vertical bounds stay exact on every viewport
  const mobileTopBarRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const [mobileTopInset, setMobileTopInset] = useState(148);
  const [mobileBottomInset, setMobileBottomInset] = useState(120);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startH: number;
    lastY: number;
    lastT: number;
    vy: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    if (isDesktop) return;
    const topEl = mobileTopBarRef.current;
    const sheetEl = mobileSheetRef.current;
    const measureTop = () => {
      if (!topEl) return;
      const rect = topEl.getBoundingClientRect();
      if (rect.height > 0) setMobileTopInset(Math.ceil(rect.bottom));
    };
    const measureSheet = () => {
      if (!sheetEl || dragRef.current) return;
      const rect = sheetEl.getBoundingClientRect();
      if (rect.height > 0) setMobileBottomInset(Math.ceil(rect.height));
    };
    measureTop();
    measureSheet();
    const ro = new ResizeObserver(() => {
      measureTop();
      measureSheet();
    });
    if (topEl) ro.observe(topEl);
    if (sheetEl) ro.observe(sheetEl);
    window.addEventListener("resize", measureTop);
    window.addEventListener("resize", measureSheet);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureTop);
      window.removeEventListener("resize", measureSheet);
    };
  }, [isDesktop, sheetSnap, mapMode]);

  const mapInsetTop = !isDesktop ? mobileTopInset : 0;
  const mapInsetBottom = !isDesktop ? mobileBottomInset : 0;

  const focusedInTrip = useMemo(() => {
    if (!focusedBooth?.boothCode) return undefined;
    const k = focusedBooth.boothCode.toLowerCase().replace(/\s+/g, "");
    return trip.stops.find((s) => s.boothCode?.toLowerCase().replace(/\s+/g, "") === k);
  }, [focusedBooth, trip.stops]);

  const hallStops = useMemo(
    () => (selectedHall ? plan.scheduled.filter((s) => s.stop.hall === selectedHall) : []),
    [selectedHall, plan.scheduled]
  );

  function handleSelectStop(stop: Stop) {
    openEditStop(stop.uid);
  }

  function handleSelectHall(h: KnownHall) {
    clearFocusedBooth();
    setSelectedHall(h);
  }

  function handleAddFocusedBooth(asHot = false) {
    if (!focusedBooth) return;
    if (focusedInTrip) {
      openEditStop(focusedInTrip.uid);
      return;
    }
    const isSummaryZone = /^\d+\s*摊/.test((focusedBooth.zone ?? "").trim());
    const zoneTag = isSummaryZone ? "" : normalizePrimaryZone(focusedBooth.zone);
    addCustomStop({
      name: `${focusedBooth.name}${zoneTag ? ` · ${zoneTag}` : ""}`.slice(0, 60),
      category: focusedBooth.category,
      hall: focusedBooth.hall,
      boothCode: focusedBooth.boothCode,
      u: focusedBooth.u,
      v: focusedBooth.v,
      gx: focusedBooth.gx,
      gy: focusedBooth.gy,
      sourceLabel: focusedBooth.sourceLabel ?? "CP33 终宣全量数据",
      desc: [
        focusedBooth.zone ? (isSummaryZone ? focusedBooth.zone : `专区/街道：${focusedBooth.zone}`) : "",
        focusedBooth.stampCond ? `集章：${focusedBooth.stampCond}` : "",
        focusedBooth.stampPrize ? `奖品：${focusedBooth.stampPrize}` : "",
        focusedBooth.alipay ? "支付宝碰一下打卡点" : ""
      ]
        .filter(Boolean)
        .join(" · "),
      priority: asHot || focusedBooth.stampCond ? "high" : "normal",
      hot: asHot ? true : undefined,
      dwellMin: focusedBooth.category === "enterprise" ? 15 : 10
    });
    showToast(`${asHot ? "已标热门：" : "已加入："}${focusedBooth.boothCode ? `${focusedBooth.boothCode} ` : ""}${focusedBooth.name}`, {
      tone: "success",
      actionLabel: "看行程",
      onAction: () => openDrawerTab("plan")
    });
  }

  function cycleSheet() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setSheetSnap(sheetSnap === "peek" ? "half" : sheetSnap === "half" ? "full" : "peek");
  }

  function sheetSnapHeights() {
    const vh = typeof window !== "undefined" ? window.visualViewport?.height ?? window.innerHeight : 800;
    const peekH = 120;
    const halfH = Math.max(peekH + 80, Math.round(vh * 0.48));
    const fullH = Math.max(halfH + 80, Math.round(vh * 0.84));
    return { peekH, halfH, fullH };
  }

  function onSheetPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const sheetEl = mobileSheetRef.current;
    if (!sheetEl) return;
    const startH = sheetEl.getBoundingClientRect().height;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClickRef.current = false;
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startH,
      lastY: e.clientY,
      lastT: performance.now(),
      vy: 0,
      moved: false
    };
  }

  function onSheetPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = d.startY - e.clientY; // positive when dragging UP
    if (!d.moved && Math.abs(dy) < 6) return;
    d.moved = true;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT);
    d.vy = (e.clientY - d.lastY) / dt; // negative = flicking UP
    d.lastY = e.clientY;
    d.lastT = now;
    const { peekH, fullH } = sheetSnapHeights();
    const rawH = d.startH + dy;
    const damped =
      rawH > fullH
        ? fullH + (rawH - fullH) * 0.22
        : rawH < peekH
          ? peekH - (peekH - rawH) * 0.22
          : rawH;
    setDragHeight(Math.round(damped));
  }

  function finishSheetDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const { moved, startH, startY, vy } = d;
    dragRef.current = null;
    if (!moved) return;
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
    const { peekH, halfH, fullH } = sheetSnapHeights();
    const endH = startH + (startY - e.clientY);
    let next: SheetSnap;
    if (vy < -0.45) {
      next = sheetSnap === "peek" ? "half" : "full";
    } else if (vy > 0.45) {
      next = sheetSnap === "full" ? "half" : "peek";
    } else {
      const dists: Array<[SheetSnap, number]> = [
        ["peek", Math.abs(endH - peekH)],
        ["half", Math.abs(endH - halfH)],
        ["full", Math.abs(endH - fullH)]
      ];
      dists.sort((a, b) => a[1] - b[1]);
      next = dists[0][0];
    }
    setDragHeight(null);
    setSheetSnap(next);
    const snappedH = next === "peek" ? peekH : next === "half" ? halfH : fullH;
    setMobileBottomInset(snappedH);
  }

  function handleMobileMapMode(next: "2d" | "3d" | "official") {
    setMapMode(next);
    if (!isDesktop && sheetSnap === "full") setSheetSnap("peek");
  }

  function handleMobileLayerToggle(setter: Dispatch<SetStateAction<boolean>>) {
    setter((v) => !v);
    if (!isDesktop && sheetSnap === "full") setSheetSnap("peek");
  }

  const channelLabel = trip.ticket === "vip" ? "VIP" : trip.coser ? "COSER" : "普票";
  const sheetHeightClass =
    sheetSnap === "peek"
      ? "h-[calc(120px+var(--safe-bottom))]"
      : sheetSnap === "half"
        ? "h-[48dvh]"
        : "h-[84dvh]";

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-background text-on-surface">
      {/* ———— 绝对中心：全视口交互地图画布 ———— */}
      <div className="fixed inset-0 z-0" data-map-canvas="true">
        {mapMode === "official" ? (
          <OfficialMapViewer
            activeKey={officialKey}
            onChangeKey={setOfficialKey}
            onSwitchTo2D={() => setMapMode("2d")}
            className={cn(
              "h-full w-full rounded-none p-2 pb-[calc(132px+var(--safe-bottom))] lg:pb-2 lg:pt-[108px]",
              sheetSnap === "peek"
                ? "pt-[calc(114px+var(--safe-top))]"
                : "pt-[calc(58px+var(--safe-top))]",
              isDesktop && drawerOpen && (wideDrawer ? "lg:pl-[584px]" : "lg:pl-[424px]")
            )}
          />
        ) : mapMode === "3d" && supports3D ? (
          <Map3DBoundary onFallback={() => setMapMode("2d")}>
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-surface-container">
                  <LoaderCircle className="size-7 animate-spin text-primary" aria-hidden="true" />
                </div>
              }
            >
              <Venue3D
                selectedHall={selectedHall}
                activeStopUid={null}
                onSelectHall={handleSelectHall}
                onSelectStop={handleSelectStop}
                showAllGates={showAllGates}
                showPerimeterGates={showPerimeterGates}
                onFallback={() => setMapMode("2d")}
                showSoftZones={false}
                showPaidArea={showPaidArea}
                showBooths={showBooths}
                userLocation={activeUserLocation}
                insetLeft={mapInsetLeft}
                insetTop={isDesktop ? 12 : mapInsetTop + 6}
                insetBottom={isDesktop ? 56 : mapInsetBottom}
              />
            </Suspense>
          </Map3DBoundary>
        ) : (
          <CampusMap2D
            className="rounded-none"
            insetLeft={mapInsetLeft}
            insetTop={mapInsetTop}
            insetBottom={mapInsetBottom}
            controlsClassName="!bottom-[calc(132px+var(--safe-bottom))] lg:!bottom-16 !right-2.5"
            selectedHall={selectedHall}
            onSelectHall={handleSelectHall}
            activeStopUid={null}
            onSelectStop={handleSelectStop}
            showAllGates={showAllGates}
            showSoftZones={false}
            showPerimeterGates={showPerimeterGates}
            showPaidArea={showPaidArea}
            showFacilities={showFacilities}
            showBooths={showBooths}
            showZones={showZones}
            userLocation={activeUserLocation}
          />
        )}
      </div>

      {/* ———— 桌面端：右上角悬浮模式切换 + 实时路线摘要胶囊 ———— */}
      <div className="pointer-events-none fixed right-3 top-3 z-20 hidden flex-col items-end gap-2 lg:flex">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-surface-lowest/92 p-1 shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/60">
          <ButtonGroup
            variant="connected"
            size="xs"
            tone="primary"
            ariaLabel="地图视图模式"
            value={mapMode}
            onChange={(m) => setMapMode(m)}
            options={[
              { value: "2d", label: "2D 平面", icon: <MapIcon className="size-3.5" aria-hidden="true" /> },
              { value: "3d", label: "3D 沙盘", icon: <Box className="size-3.5" aria-hidden="true" />, disabled: !supports3D },
              { value: "official", label: "官方馆图", icon: <ImageIcon className="size-3.5" aria-hidden="true" /> }
            ]}
          />
          <span className="mx-0.5 h-5 w-px bg-outline-variant/70" aria-hidden="true" />
          <button
            type="button"
            onClick={() => void copyExternalLink(ALLCPP_WISHLIST_URL, showToast, "AllCPP 心愿单")}
            aria-label="复制无差别同人站心愿单链接"
            title="复制 AllCPP 心愿单链接"
            className="state-layer m3e-shape-morph m3e-morph-sm inline-flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-primary active:scale-[0.92]"
          >
            <Heart className="size-4" aria-hidden="true" />
          </button>
          <IconButton
            size="sm"
            variant="ghost"
            selected={userGeo.enabled}
            label={userGeo.enabled ? "关闭实时定位" : "开启实时定位"}
            onClick={toggleUserGeo}
          >
            <Crosshair className={cn("size-4", userGeo.status === "locating" && "animate-pulse")} />
          </IconButton>
          <IconButton
            size="sm"
            variant="ghost"
            label="刷新本地数据"
            disabled={refreshingData}
            onClick={() => void handleManualRefresh()}
          >
            {refreshingData ? <ExpressiveLoadingIndicator size={16} label="刷新数据中" /> : <RefreshCw className="size-4" />}
          </IconButton>
          <IconButton
            size="sm"
            variant="ghost"
            selected={resolvedTheme === "dark"}
            label={resolvedTheme === "dark" ? "切换浅色" : "切换深色"}
            onClick={() => setThemePref(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </IconButton>
          <IconButton size="sm" variant="ghost" label="CP33 纪念回执" onClick={openMemorial}>
            <Award className="size-4" />
          </IconButton>
          <IconButton size="sm" variant="ghost" label="分享路书" onClick={openShare}>
            <Share2 className="size-4" />
          </IconButton>
        </div>

        {/* 悬浮实时路线胶囊（一键切通道 / M3E SplitButton 重排 / 打开行程） */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-surface-lowest/94 py-1 pl-3 pr-1 text-[11.5px] font-bold text-on-surface shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/65">
          <button
            type="button"
            onClick={() => openDrawerTab("plan")}
            className="state-layer m3e-shape-morph inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-1 py-0.5 hover:opacity-85"
          >
            <Route className="size-3.5 text-primary" aria-hidden="true" />
            {attendMode === "both" && (
              <span className="rounded-full bg-primary-container px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-on-primary-container">
                {trip.day === "day1" ? "12.26" : "12.27"}
              </span>
            )}
            <span className="tabular font-extrabold">{plan.scheduled.length} 站</span>
            <span className="opacity-45">·</span>
            <span className="tabular">{formatDistance(plan.totalDistanceM)}</span>
            <span className="opacity-45">·</span>
            <span className="tabular">{formatDuration(plan.totalWalkMin)}</span>
            {plan.returnMin !== null && (
              <>
                <span className="opacity-45">·</span>
                <span className="tabular font-extrabold text-primary">{formatHHMM(plan.returnMin)} 回</span>
              </>
            )}
          </button>
          <span className="h-3.5 w-px bg-outline-variant" aria-hidden="true" />
          <button
            type="button"
            title="点击切换入场通道：普票 → COSER → VIP"
            onClick={() => {
              if (trip.ticket === "regular" && !trip.coser) setCoser(true);
              else if (trip.ticket === "regular" && trip.coser) {
                setCoser(false);
                setTicket("vip");
              } else {
                setTicket("regular");
                setCoser(false);
              }
            }}
            className="state-layer m3e-shape-morph m3e-morph-xs shrink-0 whitespace-nowrap rounded-full bg-secondary-container px-2.5 py-1 text-[11px] font-extrabold text-on-secondary-container active:scale-[0.95]"
          >
            {channelLabel}
          </button>
          <SplitButton
            size="xs"
            variant="filled"
            label="重排"
            leadingIcon={<Sparkles className="size-3" aria-hidden="true" />}
            title="按最少步行重排路线"
            menuAriaLabel="路线排序方式"
            onClick={() => (trip.orderMode === "custom" ? setOrderMode("distance") : optimizeNow())}
            items={[
              {
                id: "distance",
                label: "最少步行优先",
                description: "TSP 优化全场总路程",
                icon: <Sparkles />,
                active: trip.orderMode === "distance",
                onSelect: () => {
                  setOrderMode("distance");
                  optimizeNow();
                }
              },
              {
                id: "priority",
                label: "必去优先级优先",
                description: "先冲必去再顾顺路",
                icon: <Flame />,
                active: trip.orderMode === "priority",
                onSelect: () => {
                  setOrderMode("priority");
                  optimizeNow();
                }
              },
              {
                id: "custom",
                label: "手动自定义顺序",
                description: "在行程中自由拖拽排序",
                icon: <Route />,
                active: trip.orderMode === "custom",
                onSelect: () => {
                  setOrderMode("custom");
                  openDrawerTab("plan");
                }
              },
              {
                id: "share",
                label: "分享路书",
                icon: <Share2 />,
                onSelect: openShare
              }
            ]}
          />
        </div>
      </div>

      {/* ———— 桌面端：收起状态时的左上角悬浮唤起胶囊 ———— */}
      {!drawerOpen && (
        <div className="fixed left-3 top-3 z-20 hidden items-center gap-2 lg:flex">
          <div className="flex items-center gap-1.5 rounded-full bg-surface-lowest/94 p-1.5 pr-2 shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/60">
            <BrandMark size={30} />
            <span className="shrink-0 whitespace-nowrap font-display text-[15px] font-extrabold text-on-surface">循火 CP33</span>
            <button
              type="button"
              onClick={() => openDrawerTab("explore")}
              className="state-layer ml-1 inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 text-[12px] font-extrabold text-on-primary"
            >
              <Search className="size-3.5" aria-hidden="true" /> 找摊
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="展开侧栏面板"
              className="state-layer grid size-8 place-items-center rounded-full bg-surface-container-high text-on-surface"
            >
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* ———— 桌面端：左侧悬浮工作抽屉（找摊 / 行程 / 情报 / 清单） ———— */}
      <aside
        aria-label="CP33 工作台面板"
        style={{ width: drawerWidth }}
        className={cn(
          "fixed bottom-3 left-3 top-3 z-20 hidden flex-col overflow-hidden rounded-[28px] bg-surface-lowest/92 shadow-strong backdrop-blur-xl ring-1 ring-outline-variant/65 transition-[transform,opacity,width] duration-200 lg:flex",
          !drawerOpen && "pointer-events-none -translate-x-[110%] opacity-0"
        )}
      >
        {/* 抽屉顶部栏 */}
        <div className="shrink-0 space-y-2.5 border-b border-outline-variant/55 px-3.5 pb-3 pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMapMode("2d");
                setSelectedHall(null);
                clearFocusedBooth();
              }}
              className="flex min-w-0 items-center gap-2 text-left"
              title="回到全馆地图视野"
            >
              <BrandMark size={30} />
              <span className="min-w-0">
                <span className="flex items-baseline gap-1">
                  <span className="font-display text-[17px] font-extrabold leading-none text-on-surface">循火</span>
                  <span className="font-display text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">CP33</span>
                  <span className="rounded-full bg-tertiary-container px-1.5 py-0.5 font-display text-[9px] font-extrabold uppercase tracking-[0.08em] text-on-tertiary-container">
                    FINAL
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[10px] font-semibold text-on-surface-variant">
                  终版归档 · 10,148 摊 · 225 企业
                </span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="快速命令搜索"
                className="state-layer inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[11px] font-bold text-on-surface-variant"
              >
                <Search className="size-3.5" aria-hidden="true" />
                <span>Ctrl K</span>
              </button>
              <IconButton
                size="sm"
                variant="ghost"
                label="收起侧栏看全图"
                onClick={() => setDrawerOpen(false)}
              >
                <PanelLeftClose className="size-4" />
              </IconButton>
            </div>
          </div>

          <nav aria-label="功能切换" className="grid grid-cols-4 gap-1 rounded-full bg-surface-container p-1">
            {DRAWER_TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPage(t.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "state-layer m3e-shape-morph m3e-morph-xs inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-full text-[12px] font-extrabold active:scale-[0.95]",
                    active
                      ? "bg-surface-lowest text-primary shadow-soft"
                      : "text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  {t.label}
                  {t.id === "plan" && trip.stops.length > 0 && (
                    <span className="tabular shrink-0 rounded-full bg-primary-container px-1 text-[10px] text-on-primary-container">
                      {trip.stops.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 抽屉内容区（独立滚动，不影响地图） */}
        <main id="main-content" className="@container thin-scrollbar min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
          {children}
        </main>
      </aside>

      {/* ———— 实时位置状态胶囊（开启定位后显示，支持一键切换 WGS-84 / GCJ-02 火星坐标纠偏） ———— */}
      {userGeo.enabled && mapMode !== "official" && (
        <div
          style={{ left: isDesktop && drawerOpen ? drawerWidth + 24 : 12 }}
          className={cn(
            "pointer-events-auto fixed z-20 inline-flex items-center gap-1.5 rounded-full bg-surface-lowest/95 py-1 pl-3 pr-1.5 text-[12px] font-extrabold text-on-surface shadow-soft ring-1 ring-[#1A73E8]/45 backdrop-blur-xl",
            isDesktop ? "bottom-[96px]" : "bottom-[calc(176px+var(--safe-bottom))]"
          )}
        >
          <span
            className={cn("size-2 shrink-0 rounded-full bg-[#1A73E8]", userGeo.status !== "outside" && "animate-pulse")}
            aria-hidden="true"
          />
          {userGeo.status === "inside" ? (
            <>
              <span className="whitespace-nowrap">{userGeo.hall ? `合围区内 · ${userGeo.hall}` : "合围区内"}</span>
              <span className="tabular whitespace-nowrap font-bold text-on-surface-variant">±{Math.round(userGeo.accuracyM)}m</span>
              <span className="hidden tabular whitespace-nowrap text-[11px] font-semibold text-on-surface-variant/80 sm:inline">
                ({userGeo.wgsLat.toFixed(5)}, {userGeo.wgsLon.toFixed(5)})
              </span>
            </>
          ) : userGeo.status === "outside" ? (
            <span className="whitespace-nowrap text-on-surface-variant">
              合围区外 · 距国展约 {formatVenueDistance(userGeo.distanceToVenueM)}
            </span>
          ) : (
            <span className="whitespace-nowrap text-on-surface-variant">定位中…</span>
          )}
          <button
            type="button"
            onClick={toggleGeoDatum}
            title="切换输入坐标系：标准 GPS (WGS-84) 或 国内内置浏览器火星坐标 (GCJ-02，约偏 480 m)"
            className="state-layer ml-0.5 shrink-0 whitespace-nowrap rounded-full bg-primary-container px-2 py-0.5 text-[11px] font-extrabold text-on-primary-container"
          >
            {userGeo.datum === "gcj02" ? "火星纠偏" : "WGS-84"}
          </button>
        </div>
      )}

      {/* ———— 地图悬浮图层胶囊（仅 2D / 3D 显示，官方馆图自动隐藏） ———— */}
      {mapMode !== "official" && (
        <div
          style={{ left: isDesktop && drawerOpen ? drawerWidth + 24 : 12 }}
          className="pointer-events-none fixed bottom-3 right-28 z-10 hidden items-center gap-1.5 lg:flex"
        >
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-full bg-surface-lowest/88 p-1 shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/55">
            <Layers className="ml-1.5 mr-0.5 size-3.5 text-on-surface-variant" aria-hidden="true" />
            <LayerPill active={showZones} onClick={() => setShowZones((v) => !v)}>专区</LayerPill>
            <LayerPill active={showBooths} onClick={() => setShowBooths((v) => !v)}>摊位</LayerPill>
            <LayerPill active={showPaidArea} onClick={() => setShowPaidArea((v) => !v)}>付费区</LayerPill>
            <LayerPill active={showFacilities} onClick={() => setShowFacilities((v) => !v)}>设施</LayerPill>
            <LayerPill active={showAllGates} onClick={() => setShowAllGates((v) => !v)}>馆门</LayerPill>
            <LayerPill active={showPerimeterGates} onClick={() => setShowPerimeterGates((v) => !v)}>外环</LayerPill>
          </div>
        </div>
      )}

      {/* ———— 悬浮定位卡片（摊位信标 / 选中展馆） ———— */}
      {(focusedBooth || selectedHall) && mapMode !== "official" && (
        <div
          className={cn(
            "fixed z-20 w-[min(320px,calc(100vw-24px))] rounded-[24px] bg-surface-lowest/95 p-3.5 shadow-strong backdrop-blur-xl ring-1 ring-outline-variant/70",
            isDesktop
              ? "bottom-16 right-[72px]"
              : sheetSnap === "peek"
                ? "bottom-[calc(132px+var(--safe-bottom))] left-3 right-3 w-auto"
                : "hidden"
          )}
        >
          {focusedBooth ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {focusedBooth.boothCode && (
                      <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-primary-container px-2 py-0.5 font-display text-[12px] font-extrabold tabular text-on-primary-container">
                        {focusedBooth.boothCode}
                      </span>
                    )}
                    <HallChip hall={focusedBooth.hall} className="!h-6 !text-[10.5px]" />
                    {focusedBooth.stampCond && <Badge tone="ember">★ 集章</Badge>}
                    {focusedBooth.alipay && <Badge tone="indigo">碰一下</Badge>}
                    {focusedBooth.allcppUrl && (
                      <button
                        type="button"
                        onClick={() => void copyExternalLink(focusedBooth.allcppUrl!, showToast, focusedBooth.name)}
                        aria-label={`复制 ${focusedBooth.name} 的无差别同人站链接`}
                        title="复制无差别同人站社团链接"
                        className="inline-flex h-6 items-center gap-1 rounded-[8px] bg-surface-container-high px-2 text-[11px] font-extrabold text-primary hover:bg-primary-container"
                      >
                        CPP
                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[14.5px] font-extrabold leading-snug text-on-surface">
                    {focusedBooth.name}
                  </p>
                  {focusedBooth.zone && (
                    <p className="mt-0.5 text-[11.5px] font-medium text-on-surface-variant">{focusedBooth.zone}</p>
                  )}
                  {focusedBooth.stampCond && (
                    <p className="mt-1 text-[11px] font-semibold text-primary">
                      集章：{focusedBooth.stampCond}
                      {focusedBooth.stampPrize ? ` · 礼：${focusedBooth.stampPrize}` : ""}
                    </p>
                  )}
                </div>
                <IconButton size="sm" variant="ghost" label="关闭定位卡" onClick={clearFocusedBooth}>
                  <X className="size-4" />
                </IconButton>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant={focusedInTrip ? "tonal" : "filled"}
                  className="min-w-[5.5rem] flex-1 shrink-0 whitespace-nowrap"
                  leadingIcon={focusedInTrip ? <Check /> : <Plus />}
                  onClick={() => handleAddFocusedBooth(false)}
                >
                  {focusedInTrip ? "编辑" : "加入"}
                </Button>
                {!focusedInTrip && (
                  <Button
                    size="sm"
                    variant="tonal"
                    leadingIcon={<Flame />}
                    onClick={() => handleAddFocusedBooth(true)}
                    className="shrink-0 whitespace-nowrap"
                  >
                    标记为热门
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outlined"
                  className="shrink-0 whitespace-nowrap"
                  leadingIcon={<ImageIcon />}
                  onClick={() => openOfficialHallMap(toOfficialKey(focusedBooth.hall))}
                >
                  馆图
                </Button>
              </div>
            </div>
          ) : selectedHall ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => openOfficialHallMap(toOfficialKey(selectedHall))}
                  title={`查看 ${selectedHall} 官方馆图原图`}
                  className="group relative h-[54px] w-[88px] shrink-0 overflow-hidden rounded-[12px] bg-surface-container ring-1 ring-outline-variant/60"
                >
                  <img
                    src={OFFICIAL_HALL_IMAGES[toOfficialKey(selectedHall)].src}
                    alt={`${selectedHall} 官方馆图缩略图`}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0 whitespace-nowrap rounded-[8px] bg-inverse-surface px-2 py-0.5 font-display text-[12px] font-extrabold text-inverse-on-surface">
                      {HALLS[selectedHall].name}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-on-surface-variant">
                      已排 {hallStops.length} 站
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-on-surface-variant">
                    {HALLS[selectedHall].blurb}
                  </p>
                </div>
                <IconButton size="sm" variant="ghost" label="关闭展馆卡" onClick={() => setSelectedHall(null)}>
                  <X className="size-4" />
                </IconButton>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant="filled"
                  className="min-w-[9rem] flex-1 whitespace-nowrap"
                  leadingIcon={<MapPin />}
                  onClick={() => openOfficialHallMap(toOfficialKey(selectedHall))}
                >
                  看 {selectedHall} 官方原图
                </Button>
                <Button
                  size="sm"
                  variant="tonal"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => openDrawerTab("explore")}
                >
                  搜摊位
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* ———— 移动端：顶部悬浮搜索 + 视图切换条 ———— */}
      <div
        ref={mobileTopBarRef}
        className="safe-top pointer-events-none fixed left-2.5 right-2.5 top-2.5 z-20 flex flex-col gap-1.5 lg:hidden"
      >
        {sheetSnap === "peek" && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-surface-lowest/94 p-1 shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/60">
            <div className="pl-1">
              <BrandMark size={30} />
            </div>
            <button
              type="button"
              onClick={() => {
                setPage("explore");
                setSheetSnap("full");
              }}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-surface-container-high px-3 text-left text-[13px] font-semibold text-on-surface-variant"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">搜 10,148 摊位 / 展位 / 专区…</span>
            </button>
            <IconButton
              size="md"
              variant="ghost"
              label="刷新本地数据"
              disabled={refreshingData}
              onClick={() => void handleManualRefresh()}
            >
              {refreshingData ? <ExpressiveLoadingIndicator size={18} label="刷新数据中" /> : <RefreshCw className="size-4" />}
            </IconButton>
            <IconButton
              size="md"
              variant="ghost"
              selected={resolvedTheme === "dark"}
              label={resolvedTheme === "dark" ? "切换浅色" : "切换深色"}
              onClick={() => setThemePref(resolvedTheme === "dark" ? "light" : "dark")}
            >
              {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </IconButton>
          </div>
        )}

        <div className="pointer-events-auto flex w-full items-center gap-0.5">
          <div className="flex shrink-0 items-center rounded-full bg-surface-lowest/94 p-0.5 shadow-medium backdrop-blur-xl ring-1 ring-outline-variant/55">
            <ButtonGroup
              variant="connected"
              size="xs"
              tone="primary"
              ariaLabel="移动端地图视图模式"
              showIconsOnMobile={false}
              value={mapMode}
              onChange={(m) => handleMobileMapMode(m)}
              options={[
                { value: "2d", label: "2D" },
                { value: "3d", label: "3D", disabled: !supports3D },
                { value: "official", label: "官方馆图" }
              ]}
            />
          </div>

          {mapMode !== "official" && (
            <div className="no-scrollbar -my-1.5 flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain py-1.5 [mask-image:linear-gradient(to_right,transparent,black_14px,black_calc(100%-14px),transparent)]">
              <div className="ml-auto flex w-max items-center gap-1.5 px-3.5">
                <LayerPill active={showZones} onClick={() => handleMobileLayerToggle(setShowZones)}>专区</LayerPill>
                <LayerPill active={showBooths} onClick={() => handleMobileLayerToggle(setShowBooths)}>摊位</LayerPill>
                <LayerPill active={showFacilities} onClick={() => handleMobileLayerToggle(setShowFacilities)}>设施</LayerPill>
                <LayerPill active={showPaidArea} onClick={() => handleMobileLayerToggle(setShowPaidArea)}>付费区</LayerPill>
                <button
                  type="button"
                  aria-pressed={userGeo.enabled}
                  aria-label={userGeo.enabled ? "关闭实时定位" : "开启实时定位"}
                  onClick={toggleUserGeo}
                  className={cn(
                    "state-layer relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] lg:after:hidden",
                    userGeo.enabled
                      ? "bg-primary text-on-primary shadow-soft"
                      : "bg-surface-lowest/90 text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  <Crosshair className={cn("size-3.5 shrink-0", userGeo.status === "locating" && "animate-pulse")} aria-hidden="true" />
                  定位
                </button>
                <button
                  type="button"
                  onClick={() => void copyExternalLink(ALLCPP_WISHLIST_URL, showToast, "AllCPP 心愿单")}
                  aria-label="复制无差别同人站心愿单链接"
                  className="state-layer relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-lowest/90 px-2.5 text-[12px] font-bold text-primary after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] hover:bg-primary-container/60 lg:after:hidden"
                >
                  <Heart className="size-3.5 shrink-0" aria-hidden="true" />
                  心愿单
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ———— 移动端：三档可拖拽底部抽屉（peek / half / full） ———— */}
      <div
        ref={mobileSheetRef}
        style={dragHeight !== null ? { height: `${dragHeight}px` } : undefined}
        className={cn(
          "safe-bottom fixed bottom-0 left-0 right-0 z-30 flex flex-col overflow-hidden rounded-t-[28px] bg-surface-lowest/96 shadow-strong backdrop-blur-xl ring-1 ring-outline-variant/65 lg:hidden",
          dragHeight === null ? "transition-[height] duration-250 ease-out motion-reduce:transition-none" : "transition-none",
          dragHeight === null && sheetHeightClass
        )}
      >
        <div className="shrink-0 border-b border-outline-variant/45 px-3 pb-2 pt-1">
          <button
            type="button"
            onClick={cycleSheet}
            onPointerDown={onSheetPointerDown}
            onPointerMove={onSheetPointerMove}
            onPointerUp={finishSheetDrag}
            onPointerCancel={finishSheetDrag}
            aria-label={sheetSnap === "full" ? "收起面板" : sheetSnap === "half" ? "全屏面板" : "展开面板"}
            className="mx-auto flex min-h-11 w-full cursor-grab touch-none select-none flex-col items-center justify-center gap-1 active:cursor-grabbing"
          >
            <span className="h-1 w-10 rounded-full bg-outline-variant" aria-hidden="true" />
            <span className="flex w-full items-center justify-between gap-2 px-1 text-[12px] font-bold text-on-surface-variant">
              <span className="tabular truncate whitespace-nowrap font-extrabold text-on-surface">
                {attendMode === "both" ? `${trip.day === "day1" ? "12.26" : "12.27"} · ` : ""}
                {plan.scheduled.length} 站 · {formatDistance(plan.totalDistanceM)} · {formatDuration(plan.totalWalkMin)}
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-primary">
                {sheetSnap === "full" ? "收起" : sheetSnap === "half" ? "全屏" : "展开"}
                {sheetSnap === "full" ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
              </span>
            </span>
          </button>

          <nav aria-label="移动端主导航" className="grid grid-cols-4 gap-1 rounded-full bg-surface-container p-1">
            {DRAWER_TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setPage(t.id);
                    if (sheetSnap === "peek") setSheetSnap("half");
                  }}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "state-layer m3e-shape-morph m3e-morph-sm inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-full text-[12.5px] font-extrabold active:scale-[0.95]",
                    active ? "bg-surface-lowest text-primary shadow-soft" : "text-on-surface-variant"
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        {sheetSnap !== "peek" && (
          <div className="@container thin-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
