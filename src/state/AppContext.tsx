import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { createEmptyTrip, createSampleTrip, makeStopFromPoi, makeUid, POI_BY_ID } from "../data/pois";
import { ORIGINS, resolveBlockAnchor } from "../data/map";
import { loadBoothBlocks } from "../lib/boothData";
import { registerIndoorBlocks } from "../lib/indoorNav";
import {
  LATEST_ARRIVAL_MIN,
  MAX_DWELL_MIN,
  MAX_QUEUE_MIN,
  getEarliestArrivalMeta,
  optimizeStopOrder,
  scheduleRoute,
  type RoutePlan
} from "../lib/planner";
import {
  CHECKLIST_STORAGE_KEY,
  THEME_STORAGE_KEY,
  extractShareFromHash,
  loadStoredTrip,
  sanitizeTrip,
  saveStoredTrip
} from "../lib/trip";
import type { ToastData } from "../components/Overlay";
import type {
  ArrivalMode,
  Category,
  ChecklistState,
  Crowd,
  CustomChecklistItem,
  DayId,
  DepartureMode,
  ExitMode,
  HallId,
  KnownHall,
  OrderMode,
  OriginId,
  PageId,
  Priority,
  Stop,
  TicketId,
  TicketStatus,
  TimeWindow,
  TripState
} from "../types";

export type ThemePref = "system" | "light" | "dark";
export type MapMode = "2d" | "3d" | "official";
export type OfficialMapKey = "all" | "1.1H" | "2.1H" | "3H" | "4.1H" | "5.1H" | "6.1H" | "8.1H";
export type SheetSnap = "peek" | "half" | "full";

export interface FocusedBooth {
  id: string;
  name: string;
  boothCode?: string;
  hall: HallId;
  u?: number;
  v?: number;
  gx?: number;
  gy?: number;
  zone?: string;
  category: Category;
  stampCond?: string;
  stampPrize?: string;
  alipay?: boolean;
  fig10Only?: boolean;
  poiId?: string;
  sourceLabel?: string;
  allcppId?: number;
  allcppUrl?: string;
}

export interface AddCustomStopInput {
  name: string;
  category: Category;
  hall: HallId;
  block?: string;
  boothCode?: string;
  u?: number;
  v?: number;
  gx?: number;
  gy?: number;
  desc?: string;
  sourceLabel?: string;
  priority: Priority;
  dwellMin: number;
  note?: string;
  sourceUrl?: string;
  window?: TimeWindow | null;
  hot?: boolean;
  isTour?: boolean;
  tourBoothCount?: number;
  tourSpan?: string;
}

export interface UpdateStopPatch {
  name?: string;
  category?: Category;
  hall?: HallId;
  block?: string;
  boothCode?: string;
  priority?: Priority;
  dwellMin?: number;
  window?: TimeWindow | null;
  note?: string;
  budget?: Stop["budget"];
  u?: number;
  v?: number;
  gx?: number;
  gy?: number;
  hot?: boolean;
  isTour?: boolean;
  tourBoothCount?: number;
  tourSpan?: string;
}

interface AppContextValue {
  themePref: ThemePref;
  setThemePref: (p: ThemePref) => void;
  resolvedTheme: "light" | "dark";

  trip: TripState;
  plan: RoutePlan;
  optimizing: boolean;
  setDay: (day: DayId) => void;
  setTicket: (ticket: TicketId) => void;
  setTicketStatus: (status: TicketStatus) => void;
  setQueueMin: (min: number) => void;
  setCrowd: (crowd: Crowd) => void;
  setOrigin: (origin: OriginId) => void;
  setAvoidCrowd: (avoid: boolean) => void;
  /** 普通票切换「特殊着装（COSER 普票）」通道：东登录厅核验入场 */
  setCoser: (coser: boolean) => void;
  /** 返程离场方式：reference=CP33 官方馆间出口（按约 15:00 分时切换）；portal=原入场口原路 */
  setExitMode: (mode: ExitMode) => void;
  setArrivalMode: (mode: ArrivalMode) => void;
  setArrivalMin: (min: number | undefined) => void;
  setDepartureMode: (mode: DepartureMode) => void;
  setExitOrigin: (origin: OriginId | undefined) => void;
  setTitle: (title: string) => void;
  setOrderMode: (mode: OrderMode) => void;
  optimizeNow: () => void;
  applyPlacedOrder: (orderedUids: string[]) => void;
  moveStop: (uid: string, dir: -1 | 1) => void;
  addPoi: (poiId: string) => void;
  addCustomStop: (input: AddCustomStopInput) => string;
  updateStop: (uid: string, patch: UpdateStopPatch) => void;
  toggleHot: (uid: string) => void;
  removeStop: (uid: string) => void;
  clearStops: () => void;
  loadSample: () => void;
  importTrip: (raw: unknown) => boolean;
  pendingShare: TripState | null;
  applyPendingShare: (mode: "replace" | "merge") => void;
  dismissPendingShare: () => void;
  isPoiInTrip: (poiId: string) => boolean;
  getStopByPoi: (poiId: string) => Stop | undefined;

  checklist: ChecklistState;
  toggleCheck: (id: string) => void;
  addCustomCheck: (label: string, group: "docs" | "gear") => void;
  removeCustomCheck: (id: string) => void;
  resetChecklist: () => void;

  toast: ToastData | null;
  showToast: (
    message: string,
    opts?: { tone?: ToastData["tone"]; actionLabel?: string; onAction?: () => void }
  ) => void;
  dismissToast: () => void;

  page: PageId;
  setPage: (p: PageId) => void;

  addOpen: boolean;
  openAdd: () => void;
  closeAdd: () => void;

  editStopUid: string | null;
  openEditStop: (uid: string) => void;
  closeEditStop: () => void;

  poiDetailId: string | null;
  openPoiDetail: (id: string) => void;
  closePoiDetail: () => void;

  shareOpen: boolean;
  openShare: () => void;
  closeShare: () => void;

  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;

  /** Official high-res hall image focus request */
  officialMapRequest: { key: OfficialMapKey; seq: number } | null;
  openOfficialHallMap: (key: OfficialMapKey) => void;
  clearOfficialMapRequest: () => void;

  /** Map-first workspace state */
  mapMode: MapMode;
  setMapMode: (m: MapMode) => void;
  officialKey: OfficialMapKey;
  setOfficialKey: (k: OfficialMapKey) => void;
  selectedHall: KnownHall | null;
  setSelectedHall: (h: KnownHall | null) => void;
  focusedBooth: FocusedBooth | null;
  focusBooth: (b: FocusedBooth) => void;
  clearFocusedBooth: () => void;
  mapFocusSeq: number;
  triggerMapCenter: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  sheetSnap: SheetSnap;
  setSheetSnap: (snap: SheetSnap) => void;
  openDrawerTab: (p: PageId) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

const FIRST_VISIT_KEY = "cp33.first_visit_done.v1";

function isFirstVisit(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(FIRST_VISIT_KEY) !== "1";
  } catch {
    return false;
  }
}

/* ———————————————————— 初始状态 ———————————————————— */

function readThemePref(): ThemePref {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    /* noop */
  }
  return "system";
}

function orderedSample() {
  const trip = createSampleTrip();
  trip.stops = optimizeStopOrder(trip.stops, trip.orderMode, trip.origin, trip);
  return trip;
}

function loadInitialTrip(): { trip: TripState; pendingShare: TripState | null; autoImportedShare: boolean } {
  const stored = loadStoredTrip();
  if (typeof window !== "undefined") {
    const shared = extractShareFromHash(window.location.hash);
    if (shared) {
      if (stored && stored.stops.length > 0 && !stored.isSample) {
        return { trip: stored, pendingShare: shared, autoImportedShare: false };
      }
      return { trip: shared, pendingShare: null, autoImportedShare: true };
    }
  }
  return { trip: stored ?? createEmptyTrip(), pendingShare: null, autoImportedShare: false };
}

function loadChecklist(): ChecklistState {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return { checked: {}, customItems: [] };
    const parsed = JSON.parse(raw) as Partial<ChecklistState>;
    const checked: Record<string, boolean> = {};
    if (parsed.checked && typeof parsed.checked === "object") {
      for (const [k, v] of Object.entries(parsed.checked)) {
        if (v === true) checked[k] = true;
      }
    }
    const customItems: CustomChecklistItem[] = [];
    if (Array.isArray(parsed.customItems)) {
      for (const item of parsed.customItems) {
        if (
          item &&
          typeof item === "object" &&
          typeof (item as CustomChecklistItem).id === "string" &&
          typeof (item as CustomChecklistItem).label === "string"
        ) {
          customItems.push({
            id: (item as CustomChecklistItem).id,
            label: (item as CustomChecklistItem).label.slice(0, 60),
            group: (item as CustomChecklistItem).group === "docs" ? "docs" : "gear"
          });
        }
      }
    }
    return { checked, customItems: customItems.slice(0, 60) };
  } catch {
    return { checked: {}, customItems: [] };
  }
}

const PAGE_TITLES: Record<PageId, string> = {
  plan: "行程",
  map: "展馆地图",
  explore: "发现展位",
  intel: "CP33 情报",
  list: "清单与预算"
};

/* ———————————————————— Provider ———————————————————— */

export function AppProvider({ children }: { children: ReactNode }) {
  /* Theme */
  const [themePref, setThemePrefState] = useState<ThemePref>(readThemePref);
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  const resolvedTheme: "light" | "dark" =
    themePref === "dark" || (themePref === "system" && systemDark) ? "dark" : "light";

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolvedTheme === "dark" ? "#000000" : "#F1F9FD");
  }, [resolvedTheme]);

  const setThemePref = useCallback((p: ThemePref) => {
    setThemePrefState(p);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, p);
    } catch {
      /* noop */
    }
  }, []);

  /* Toast */
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastTimer = useRef<number | null>(null);
  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);
  const showToast = useCallback<AppContextValue["showToast"]>((message, opts) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({
      id: Date.now() + Math.random(),
      message,
      tone: opts?.tone ?? "default",
      actionLabel: opts?.actionLabel,
      onAction: opts?.onAction
    });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      opts?.actionLabel ? 5600 : 3600
    );
  }, []);
  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  /* Trip */
  const initialRef = useRef<{ trip: TripState; pendingShare: TripState | null; autoImportedShare: boolean } | null>(null);
  if (!initialRef.current) initialRef.current = loadInitialTrip();
  const [trip, setTripState] = useState<TripState>(() => initialRef.current!.trip);
  const [pendingShare, setPendingShare] = useState<TripState | null>(() => initialRef.current!.pendingShare);
  const [optimizing, setOptimizing] = useState(false);
  const optimizeTimer = useRef<number | null>(null);
  const [indoorNavVer, setIndoorNavVer] = useState(0);

  // Register booth_blocks.json into the synchronous indoor visibility-graph router once loaded
  useEffect(() => {
    let alive = true;
    loadBoothBlocks()
      .then((blocks) => {
        if (!alive || blocks.length === 0) return;
        registerIndoorBlocks(blocks);
        setIndoorNavVer((v) => v + 1);
        setTripState((prev) =>
          prev.orderMode === "custom" || prev.stops.length < 2
            ? prev
            : { ...prev, stops: optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, prev) }
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const init = initialRef.current;
    if (!init) return;
    if (init.autoImportedShare || init.pendingShare) {
      const hadAuto = init.autoImportedShare;
      init.autoImportedShare = false;
      init.pendingShare = null;
      try {
        window.history.replaceState({ page: "plan", cp33: true }, "", `${window.location.pathname}${window.location.search}`);
      } catch {
        /* noop */
      }
      if (hadAuto) {
        showToast("已导入分享的 CP33 行程", { tone: "success" });
      }
    }
  }, [showToast]);

  useEffect(() => {
    saveStoredTrip(trip);
  }, [trip]);

  useEffect(
    () => () => {
      if (optimizeTimer.current) window.clearTimeout(optimizeTimer.current);
    },
    []
  );

  const plan = useMemo(
    () =>
      scheduleRoute(trip.stops, {
        ticket: trip.ticket,
        queueMin: trip.queueMin,
        crowd: trip.crowd,
        origin: trip.origin,
        avoidCrowd: trip.avoidCrowd,
        coser: trip.coser,
        exitMode: trip.exitMode,
        arrivalMode: trip.arrivalMode,
        arrivalMin: trip.arrivalMin,
        departureMode: trip.departureMode,
        exitOrigin: trip.exitOrigin
      }),
    [
      trip.stops,
      trip.ticket,
      trip.queueMin,
      trip.crowd,
      trip.origin,
      trip.avoidCrowd,
      trip.coser,
      trip.exitMode,
      trip.arrivalMode,
      trip.arrivalMin,
      trip.departureMode,
      trip.exitOrigin,
      indoorNavVer
    ]
  );

  const setDay = useCallback((day: DayId) => {
    setTripState((prev) => ({ ...prev, day }));
  }, []);
  const setTicket = useCallback((ticket: TicketId) => {
    setTripState((prev) => {
      const next = { ...prev, ticket };
      // 普通票 / VIP 票对应不同入场检票口（7.1H vs VIP 入口），非自定义顺序时按新通道重排
      if (next.orderMode === "custom") return next;
      return { ...next, stops: optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next) };
    });
  }, []);
  const setCoser = useCallback(
    (coser: boolean) => {
      setTripState((prev) => {
        const next = { ...prev, coser };
        if (next.orderMode === "custom" || next.ticket === "vip") return next;
        return { ...next, stops: optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next) };
      });
      showToast(
        coser ? "已切换为特殊着装 / COSER 普票通道：东登录厅安检检票入场" : "已切换为普通票通道：7.1H 安检检票后进入缓冲区",
        { tone: "success" }
      );
    },
    [showToast]
  );
  const setExitMode = useCallback(
    (exitMode: ExitMode) => {
      setTripState((prev) => {
        const next = { ...prev, exitMode };
        // 离场方式改变「起点→终点」的开放路径端点；非自定义顺序时重排
        if (next.orderMode === "custom") return next;
        return { ...next, stops: optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next) };
      });
      showToast(
        exitMode === "reference"
          ? "返程改为 CP33 官方馆间出口：西出口开放至 15:00 左右；约 15:00 起 5/6、3 馆/北登录厅、1/8 馆间（分时）"
          : "返程改为经入场检票口原路离场（简化假设）",
        { tone: "success" }
      );
    },
    [showToast]
  );
  const setTicketStatus = useCallback((ticketStatus: TicketStatus) => {
    setTripState((prev) => ({ ...prev, ticketStatus }));
  }, []);
  const setQueueMin = useCallback((queueMin: number) => {
    setTripState((prev) => ({
      ...prev,
      queueMin: Math.min(MAX_QUEUE_MIN, Math.max(0, Math.round(queueMin)))
    }));
  }, []);
  const setCrowd = useCallback((crowd: Crowd) => {
    setTripState((prev) => {
      const next = { ...prev, crowd };
      return {
        ...next,
        stops: prev.avoidCrowd ? optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next) : prev.stops
      };
    });
  }, []);
  const setOrigin = useCallback((origin: OriginId) => {
    setTripState((prev) => {
      const earliest = getEarliestArrivalMeta(prev.arrivalMode ?? "metro", origin, prev.ticket).min;
      const arrivalMin =
        typeof prev.arrivalMin === "number" ? Math.max(earliest, prev.arrivalMin) : prev.arrivalMin;
      const next = { ...prev, origin, arrivalMin };
      return {
        ...next,
        stops: prev.orderMode === "custom" ? prev.stops : optimizeStopOrder(prev.stops, prev.orderMode, origin, next),
        isSample: false
      };
    });
    showToast(`起点已切换为「${ORIGINS[origin].short}」，路线已按新起点重算`, { tone: "success" });
  }, [showToast]);
  const setArrivalMode = useCallback((arrivalMode: ArrivalMode) => {
    setTripState((prev) => {
      // 按官方交通建议自动匹配默认到达方位（保留地铁 2/17 自由切换，不覆写用户已选地铁口）
      let nextOrigin = prev.origin;
      if (arrivalMode === "metro") {
        if (prev.origin !== "west" && prev.origin !== "north" && prev.origin !== "central") nextOrigin = "west";
      } else if (arrivalMode === "bus") {
        nextOrigin = "south";
      } else if (arrivalMode === "taxi" || arrivalMode === "parking") {
        nextOrigin = prev.ticket === "vip" ? "north" : prev.coser ? "east" : "south";
      }
      const earliest = getEarliestArrivalMeta(arrivalMode, nextOrigin, prev.ticket).min;
      const arrivalMin =
        typeof prev.arrivalMin === "number" ? Math.max(earliest, prev.arrivalMin) : prev.arrivalMin;
      const next = { ...prev, arrivalMode, arrivalMin, origin: nextOrigin, isSample: false };
      return {
        ...next,
        stops: prev.orderMode === "custom" ? prev.stops : optimizeStopOrder(prev.stops, prev.orderMode, nextOrigin, next)
      };
    });
  }, []);
  const setArrivalMin = useCallback((arrivalMin: number | undefined) => {
    setTripState((prev) => {
      if (arrivalMin === undefined || !Number.isFinite(arrivalMin)) {
        return { ...prev, arrivalMin: undefined, isSample: false };
      }
      const earliest = getEarliestArrivalMeta(prev.arrivalMode ?? "metro", prev.origin, prev.ticket).min;
      const clamped = Math.max(earliest, Math.min(LATEST_ARRIVAL_MIN, Math.round(arrivalMin)));
      return { ...prev, arrivalMin: clamped, isSample: false };
    });
  }, []);
  const setDepartureMode = useCallback((departureMode: DepartureMode) => {
    setTripState((prev) => {
      let nextExitOrigin = prev.exitOrigin;
      if (departureMode === "wander") {
        nextExitOrigin = undefined;
      } else if (departureMode === "metro") {
        nextExitOrigin = prev.exitOrigin === "north" ? "north" : "west";
      } else if (departureMode === "bus") {
        nextExitOrigin = prev.exitOrigin === "north" ? "north" : "west";
      } else if (departureMode === "taxi") {
        nextExitOrigin = prev.exitOrigin === "east" ? "east" : "north";
      } else if (departureMode === "parking") {
        nextExitOrigin = prev.exitOrigin === "north" ? "north" : "south";
      }
      const next = { ...prev, departureMode, exitOrigin: nextExitOrigin, isSample: false };
      return {
        ...next,
        stops: prev.orderMode === "custom" ? prev.stops : optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next)
      };
    });
    if (departureMode === "wander") {
      showToast("已设为闲逛至 17:00 自然闭馆（无强制离场折返）", { tone: "success" });
    }
  }, [showToast]);
  const setExitOrigin = useCallback((exitOrigin: OriginId | undefined) => {
    setTripState((prev) => {
      const next = { ...prev, exitOrigin, isSample: false };
      return {
        ...next,
        stops: prev.orderMode === "custom" ? prev.stops : optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next)
      };
    });
  }, []);
  const setAvoidCrowd = useCallback((avoidCrowd: boolean) => {
    setTripState((prev) => {
      const next = { ...prev, avoidCrowd };
      return { ...next, stops: optimizeStopOrder(prev.stops, prev.orderMode, prev.origin, next) };
    });
  }, []);
  const setTitle = useCallback((title: string) => {
    setTripState((prev) => ({ ...prev, title: title.slice(0, 40) || "我的 CP33 路线" }));
  }, []);

  const runMode = useCallback(
    (mode: OrderMode, opts?: { instant?: boolean; silent?: boolean }) => {
      if (optimizeTimer.current) window.clearTimeout(optimizeTimer.current);
      const apply = () => {
        setTripState((prev) => ({
          ...prev,
          orderMode: mode,
          stops: optimizeStopOrder(prev.stops, mode, prev.origin, prev),
          isSample: false
        }));
        setOptimizing(false);
        if (!opts?.silent) {
          if (mode === "distance") showToast("已按最少步行为你重新排序", { tone: "success" });
          else if (mode === "priority") showToast("已按「热门 → 必去 → 优先 → 顺路 → 随缘」重新排序", { tone: "success" });
          else showToast("已切换为自定义顺序，可拖动站点调整");
        }
      };
      if (opts?.instant) {
        apply();
        return;
      }
      setOptimizing(true);
      optimizeTimer.current = window.setTimeout(apply, 520);
    },
    [showToast]
  );

  const setOrderMode = useCallback(
    (mode: OrderMode) => {
      if (mode === trip.orderMode) {
        if (mode === "custom") {
          showToast("当前已是自定义顺序，可拖动调整");
          return;
        }
        runMode(mode);
        return;
      }
      runMode(mode);
    },
    [trip.orderMode, runMode, showToast]
  );

  const optimizeNow = useCallback(() => {
    runMode(trip.orderMode);
  }, [runMode, trip.orderMode]);

  const applyPlacedOrder = useCallback((orderedUids: string[]) => {
    setTripState((prev) => {
      const placed = prev.stops.filter((s) => s.hall !== "TBD");
      const unplaced = prev.stops.filter((s) => s.hall === "TBD");
      const map = new Map(placed.map((s) => [s.uid, s]));
      const nextPlaced: Stop[] = [];
      for (const uid of orderedUids) {
        const s = map.get(uid);
        if (s) {
          nextPlaced.push(s);
          map.delete(uid);
        }
      }
      for (const s of placed) if (map.has(s.uid)) nextPlaced.push(s);
      const changed = nextPlaced.some((s, i) => s.uid !== placed[i]?.uid);
      if (!changed) return prev;
      return {
        ...prev,
        orderMode: "custom",
        stops: [...nextPlaced, ...unplaced],
        isSample: false
      };
    });
  }, []);

  const moveStop = useCallback((uid: string, dir: -1 | 1) => {
    setTripState((prev) => {
      const placed = prev.stops.filter((s) => s.hall !== "TBD");
      const unplaced = prev.stops.filter((s) => s.hall === "TBD");
      const pIdx = placed.findIndex((s) => s.uid === uid);
      if (pIdx >= 0) {
        const j = pIdx + dir;
        if (j < 0 || j >= placed.length) return prev;
        const next = [...placed];
        [next[pIdx], next[j]] = [next[j], next[pIdx]];
        return { ...prev, orderMode: "custom", stops: [...next, ...unplaced], isSample: false };
      }
      const uIdx = unplaced.findIndex((s) => s.uid === uid);
      if (uIdx < 0) return prev;
      const j = uIdx + dir;
      if (j < 0 || j >= unplaced.length) return prev;
      const nextU = [...unplaced];
      [nextU[uIdx], nextU[j]] = [nextU[j], nextU[uIdx]];
      return { ...prev, stops: [...placed, ...nextU], isSample: false };
    });
  }, []);

  const isPoiInTrip = useCallback(
    (poiId: string) => trip.stops.some((s) => s.poiId === poiId),
    [trip.stops]
  );
  const getStopByPoi = useCallback(
    (poiId: string) => trip.stops.find((s) => s.poiId === poiId),
    [trip.stops]
  );

  const addPoi = useCallback(
    (poiId: string) => {
      const poi = POI_BY_ID[poiId];
      if (!poi) return;
      let existed = false;
      setTripState((prev) => {
        const existing = prev.stops.find((s) => s.poiId === poiId);
        if (existing) {
          existed = true;
          return prev;
        }
        const newStop = makeStopFromPoi(poi);
        const placed = [...prev.stops.filter((s) => s.hall !== "TBD"), newStop];
        const unplaced = prev.stops.filter((s) => s.hall === "TBD");
        if (poi.hall === "TBD") {
          const all = [...prev.stops.filter((s) => s.hall !== "TBD"), ...unplaced, newStop];
          return { ...prev, stops: prev.orderMode === "custom" ? all : optimizeStopOrder(all, prev.orderMode, prev.origin, prev), isSample: false };
        }
        const all = [...placed, ...unplaced];
        return {
          ...prev,
          stops: prev.orderMode === "custom" ? all : optimizeStopOrder(all, prev.orderMode, prev.origin, prev),
          isSample: false
        };
      });
      if (existed) {
        showToast(`「${poi.name}」已在行程中`, { tone: "info" });
      } else {
        showToast(`已加入行程：${poi.name}`, {
          tone: "success",
          actionLabel: "看行程",
          onAction: () => setPageInternal("plan")
        });
      }
    },
    [showToast]
  );

  const addCustomStop = useCallback(
    (input: AddCustomStopInput) => {
      const uid = makeUid("custom");
      const placed = input.hall !== "TBD";
      const anchor = resolveBlockAnchor(input.block, uid);
      const stop: Stop = {
        uid,
        name: input.name.trim().slice(0, 80),
        category: input.category,
        hall: input.hall,
        block: input.block?.trim() || undefined,
        boothCode: input.boothCode?.trim().slice(0, 40) || undefined,
        u: placed ? (typeof input.u === "number" ? input.u : anchor.u) : undefined,
        v: placed ? (typeof input.v === "number" ? input.v : anchor.v) : undefined,
        gx: placed && typeof input.gx === "number" && Number.isFinite(input.gx) ? input.gx : undefined,
        gy: placed && typeof input.gy === "number" && Number.isFinite(input.gy) ? input.gy : undefined,
        desc: input.desc?.trim().slice(0, 400) || "",
        sourceLabel: input.sourceLabel?.trim().slice(0, 80) || "手动添加",
        sourceUrl: input.sourceUrl?.trim().slice(0, 500) || undefined,
        verified: input.sourceLabel ? "official" : "user",
        priority: input.priority,
        dwellMin: Math.min(MAX_DWELL_MIN, Math.max(0, Math.round(input.dwellMin))),
        window: input.window ?? null,
        note: input.note?.trim().slice(0, 500) || "",
        budget: null,
        custom: true,
        hot: input.hot ? true : undefined,
        isTour: input.isTour ? true : undefined,
        tourBoothCount: input.tourBoothCount,
        tourSpan: input.tourSpan
      };
      setTripState((prev) => {
        const placedList = [...prev.stops.filter((s) => s.hall !== "TBD"), ...(placed ? [stop] : [])];
        const unplacedList = [...prev.stops.filter((s) => s.hall === "TBD"), ...(placed ? [] : [stop])];
        const all = [...placedList, ...unplacedList];
        return {
          ...prev,
          stops: prev.orderMode === "custom" ? all : optimizeStopOrder(all, prev.orderMode, prev.origin, prev),
          isSample: false
        };
      });
      showToast(`已添加自定义地点：${stop.name}`, { tone: "success" });
      return uid;
    },
    [showToast]
  );

  const updateStop = useCallback((uid: string, patch: UpdateStopPatch) => {
    setTripState((prev) => {
      let needsReorder = false;
      const stops = prev.stops.map((s) => {
        if (s.uid !== uid) return s;
        const next: Stop = { ...s, ...patch };
        if ("window" in patch) next.window = patch.window ?? null;
        if ("budget" in patch) next.budget = patch.budget ?? null;
        if (next.hall === "TBD") {
          next.u = undefined;
          next.v = undefined;
        } else if (("hall" in patch || "block" in patch) && patch.u === undefined) {
          const anchor = resolveBlockAnchor(next.block, next.poiId ?? next.uid);
          next.u = anchor.u;
          next.v = anchor.v;
        }
        if ("hall" in patch || "block" in patch || "v" in patch) needsReorder = true;
        if (("priority" in patch || "hot" in patch) && prev.orderMode === "priority") needsReorder = true;
        if ("u" in patch && prev.orderMode !== "custom") needsReorder = true;
        // 停留或时间窗变化会改变离场时间；参考离场模式下跨过 15:00 可能换出口，需要重排
        if (
          ("dwellMin" in patch || "window" in patch) &&
          prev.exitMode === "reference" &&
          prev.orderMode === "distance"
        )
          needsReorder = true;
        return next;
      });
      const placed = stops.filter((s) => s.hall !== "TBD");
      const unplaced = stops.filter((s) => s.hall === "TBD");
      const ordered =
        needsReorder && prev.orderMode !== "custom"
          ? optimizeStopOrder(stops, prev.orderMode, prev.origin, prev)
          : [...placed, ...unplaced];
      return { ...prev, stops: ordered, isSample: false };
    });
  }, []);

  const toggleHot = useCallback(
    (uid: string) => {
      const target = trip.stops.find((s) => s.uid === uid);
      if (!target) return;
      const nextHot = !target.hot;
      const currentMode = trip.orderMode;
      setTripState((prev) => {
        const stops = prev.stops.map((s) =>
          s.uid !== uid
            ? s
            : {
                ...s,
                hot: nextHot ? true : undefined,
                priority: nextHot ? "must" : s.priority
              }
        );
        const ordered =
          prev.orderMode === "priority"
            ? optimizeStopOrder(stops, "priority", prev.origin, prev)
            : stops;
        return { ...prev, stops: ordered, isSample: false };
      });
      if (nextHot && currentMode !== "priority") {
        showToast(`已标热门：${target.name}`, {
          tone: "success",
          actionLabel: "先冲热门",
          onAction: () => {
            setTripState((prev) => ({
              ...prev,
              orderMode: "priority",
              stops: optimizeStopOrder(prev.stops, "priority", prev.origin, prev),
              isSample: false
            }));
          }
        });
      } else {
        showToast(nextHot ? `已标热门并前置：${target.name}` : `已取消热门：${target.name}`, {
          tone: "info"
        });
      }
    },
    [showToast, trip.stops, trip.orderMode]
  );

  const removeStop = useCallback(
    (uid: string) => {
      let removed: Stop | null = null;
      let removedIndex = -1;
      setTripState((prev) => {
        removedIndex = prev.stops.findIndex((s) => s.uid === uid);
        if (removedIndex < 0) return prev;
        removed = prev.stops[removedIndex];
        return { ...prev, stops: optimizeStopOrder(prev.stops.filter(s => s.uid !== uid),prev.orderMode,prev.origin,prev), isSample: false };
      });
      if (removed) {
        const stopName = (removed as Stop).name;
        const index = removedIndex;
        showToast(`已移除「${stopName}」`, {
          actionLabel: "撤销",
          onAction: () => {
            const restore = removed;
            if (!restore) return;
            setTripState((prev) => {
              if (prev.stops.some((s) => s.uid === restore.uid)) return prev;
              const next = [...prev.stops];
              next.splice(Math.min(index, next.length), 0, restore);
              const placed = next.filter((s) => s.hall !== "TBD");
              const unplaced = next.filter((s) => s.hall === "TBD");
              return {
                ...prev,
                stops:
                  prev.orderMode === "custom" ? [...placed, ...unplaced] : optimizeStopOrder(next, prev.orderMode, prev.origin, prev)
              };
            });
          }
        });
      }
    },
    [showToast]
  );

  const clearStops = useCallback(() => {
    let previous: TripState | null = null;
    setTripState((prev) => {
      previous = prev;
      return { ...prev, stops: [], isSample: false, orderMode: prev.orderMode };
    });
    showToast("已清空全部停靠点", {
      actionLabel: "撤销",
      onAction: () => {
        const snapshot = previous;
        if (!snapshot) return;
        setTripState((prev) => (prev.stops.length === 0 ? snapshot : prev));
      }
    });
  }, [showToast]);

  const loadSample = useCallback(() => {
    const sample = orderedSample();
    setTripState(sample);
    showToast("已载入示例行程（7 个终宣实测官方展位与活动）", { tone: "success" });
  }, [showToast]);

  const importTrip = useCallback(
    (raw: unknown) => {
      const next = sanitizeTrip(raw);
      if (!next) return false;
      next.isSample = false;
      setTripState(next);
      showToast("已导入行程", { tone: "success" });
      return true;
    },
    [showToast]
  );

  const applyPendingShare = useCallback(
    (mode: "replace" | "merge") => {
      if (!pendingShare) return;
      if (mode === "replace") {
        let previous: TripState | null = null;
        setTripState((prev) => {
          previous = prev;
          return { ...pendingShare, isSample: false };
        });
        setPendingShare(null);
        showToast("已替换为分享行程", {
          tone: "success",
          actionLabel: "撤销",
          onAction: () => {
            if (previous) setTripState(previous);
          }
        });
        return;
      }
      let addedCount = 0;
      setTripState((prev) => {
        const seenPoi = new Set(prev.stops.map((s) => s.poiId).filter(Boolean));
        const seenCode = new Set(
          prev.stops
            .map((s) => s.boothCode?.toLowerCase().replace(/\s+/g, ""))
            .filter(Boolean)
        );
        const seenKey = new Set(prev.stops.map((s) => `${s.hall}|${s.name.trim().toLowerCase()}`));
        const seenUids = new Set(prev.stops.map((s) => s.uid));
        const extras: Stop[] = [];
        for (const s of pendingShare.stops) {
          const codeKey = s.boothCode?.toLowerCase().replace(/\s+/g, "");
          const nameKey = `${s.hall}|${s.name.trim().toLowerCase()}`;
          if ((s.poiId && seenPoi.has(s.poiId)) || (codeKey && seenCode.has(codeKey)) || seenKey.has(nameKey)) {
            continue;
          }
          let uid = s.uid;
          while (seenUids.has(uid)) uid = makeUid("stop");
          seenUids.add(uid);
          if (s.poiId) seenPoi.add(s.poiId);
          if (codeKey) seenCode.add(codeKey);
          seenKey.add(nameKey);
          extras.push({ ...s, uid });
        }
        addedCount = extras.length;
        if (extras.length === 0) return prev;
        const merged = [...prev.stops, ...extras];
        const nextStops = prev.orderMode === "custom" ? merged : optimizeStopOrder(merged, prev.orderMode, prev.origin, prev);
        return { ...prev, stops: nextStops, isSample: false };
      });
      setPendingShare(null);
      showToast(addedCount > 0 ? `已合并 ${addedCount} 个新站点` : "分享中的站点均已存在", { tone: "success" });
    },
    [pendingShare, showToast]
  );

  const dismissPendingShare = useCallback(() => {
    setPendingShare(null);
  }, []);

  /* Checklist */
  const [checklist, setChecklist] = useState<ChecklistState>(loadChecklist);
  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checklist));
    } catch {
      /* noop */
    }
  }, [checklist]);
  const toggleCheck = useCallback((id: string) => {
    setChecklist((prev) => {
      const nextChecked = { ...prev.checked };
      if (nextChecked[id]) delete nextChecked[id];
      else nextChecked[id] = true;
      return { ...prev, checked: nextChecked };
    });
  }, []);
  const addCustomCheck = useCallback(
    (label: string, group: "docs" | "gear") => {
      const clean = label.trim().slice(0, 60);
      if (!clean) return;
      let duplicate = false;
      setChecklist((prev) => {
        if (prev.customItems.some((it) => it.label === clean && it.group === group)) {
          duplicate = true;
          return prev;
        }
        return {
          ...prev,
          customItems: [...prev.customItems, { id: makeUid("check"), label: clean, group }]
        };
      });
      if (duplicate) showToast("清单里已经有这一项了");
    },
    [showToast]
  );
  const removeCustomCheck = useCallback((id: string) => {
    setChecklist((prev) => {
      const checked = { ...prev.checked };
      delete checked[id];
      return { ...prev, checked, customItems: prev.customItems.filter((it) => it.id !== id) };
    });
  }, []);
  const resetChecklist = useCallback(() => {
    let previous: ChecklistState | null = null;
    setChecklist((prev) => {
      previous = prev;
      return { checked: {}, customItems: [] };
    });
    showToast("行前清单已重置", {
      actionLabel: "撤销",
      onAction: () => {
        const snapshot = previous;
        if (snapshot) setChecklist(snapshot);
      }
    });
  }, [showToast]);

  /* UI State — First visit defaults to "intel" (情报), subsequent visits default to "explore" (找摊) */
  const firstVisitRef = useRef<boolean | null>(null);
  if (firstVisitRef.current === null) firstVisitRef.current = isFirstVisit();
  const initialPage: PageId = firstVisitRef.current ? "intel" : "explore";
  const [page, setPageState] = useState<PageId>(initialPage);
  const pageRef = useRef<PageId>(initialPage);
  const [mapMode, setMapMode] = useState<MapMode>("2d");
  const [officialKey, setOfficialKey] = useState<OfficialMapKey>("all");
  const [selectedHall, setSelectedHallState] = useState<KnownHall | null>(null);
  const [focusedBooth, setFocusedBooth] = useState<FocusedBooth | null>(null);
  const [mapFocusSeq, setMapFocusSeq] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(initialPage === "intel" ? "half" : "peek");

  useEffect(() => {
    if (!firstVisitRef.current) return;
    try {
      localStorage.setItem(FIRST_VISIT_KEY, "1");
    } catch {
      /* noop */
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.history.replaceState({ ...(window.history.state || {}), page: pageRef.current, cp33: true }, "");
    } catch {
      /* 某些内嵌环境不允许改写 history，忽略即可 */
    }
    const onPopState = (e: PopStateEvent) => {
      const next = (e.state as { page?: string } | null)?.page;
      if (next && ["plan", "map", "explore", "intel", "list"].includes(next) && next !== pageRef.current) {
        pageRef.current = next as PageId;
        setPageState(next as PageId);
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const setPage = useCallback((p: PageId) => {
    if (pageRef.current === p) {
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    pageRef.current = p;
    try {
      window.history.pushState({ page: p, cp33: true }, "");
    } catch {
      /* noop */
    }
    setPageState(p);
    setDrawerOpen(true);
    setSheetSnap((prev) => (prev === "peek" ? "half" : prev));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
  }, []);
  const setPageInternal = setPage;

  useEffect(() => {
    document.title = `${PAGE_TITLES[page]} · 循火 CP33`;
  }, [page]);

  const [addOpen, setAddOpen] = useState(false);
  const openAdd = useCallback(() => {
    setPoiDetailId(null);
    setEditStopUid(null);
    setAddOpen(true);
  }, []);
  const closeAdd = useCallback(() => setAddOpen(false), []);

  const [editStopUid, setEditStopUid] = useState<string | null>(null);
  const openEditStop = useCallback((uid: string) => {
    setAddOpen(false);
    setPoiDetailId(null);
    setEditStopUid(uid);
  }, []);
  const closeEditStop = useCallback(() => setEditStopUid(null), []);

  const [poiDetailId, setPoiDetailId] = useState<string | null>(null);
  const openPoiDetail = useCallback((id: string) => {
    setAddOpen(false);
    setEditStopUid(null);
    setPoiDetailId(id);
  }, []);
  const closePoiDetail = useCallback(() => setPoiDetailId(null), []);

  const [shareOpen, setShareOpen] = useState(false);
  const openShare = useCallback(() => {
    setPoiDetailId(null);
    setEditStopUid(null);
    setAddOpen(false);
    setShareOpen(true);
  }, []);
  const closeShare = useCallback(() => setShareOpen(false), []);

  const [commandOpen, setCommandOpen] = useState(false);
  const [officialMapRequest, setOfficialMapRequest] = useState<{
    key: OfficialMapKey;
    seq: number;
  } | null>(null);
  const setSelectedHall = useCallback((h: KnownHall | null) => {
    setSelectedHallState(h);
    if (h) setMapFocusSeq((s) => s + 1);
  }, []);
  const focusBooth = useCallback((b: FocusedBooth) => {
    setFocusedBooth(b);
    if (b.hall !== "TBD") {
      setSelectedHallState(b.hall);
      setMapMode((prev) => (prev === "official" ? "2d" : prev));
      setMapFocusSeq((s) => s + 1);
    }
    setSheetSnap((prev) => (prev === "full" ? "half" : prev));
  }, []);
  const clearFocusedBooth = useCallback(() => setFocusedBooth(null), []);
  const triggerMapCenter = useCallback(() => setMapFocusSeq((s) => s + 1), []);
  const openDrawerTab = useCallback(
    (p: PageId) => {
      setPage(p);
      setDrawerOpen(true);
      setSheetSnap((prev) => (prev === "peek" ? "half" : prev));
    },
    [setPage]
  );
  const openOfficialHallMap = useCallback((key: OfficialMapKey) => {
    setOfficialKey(key);
    setMapMode("official");
    setOfficialMapRequest((prev) => ({ key, seq: (prev?.seq ?? 0) + 1 }));
    setSheetSnap("peek");
  }, []);
  const clearOfficialMapRequest = useCallback(() => setOfficialMapRequest(null), []);

  const value: AppContextValue = {
    themePref,
    setThemePref,
    resolvedTheme,
    trip,
    plan,
    optimizing,
    setDay,
    setTicket,
    setTicketStatus,
    setQueueMin,
    setCrowd,
    setOrigin,
    setAvoidCrowd,
    setCoser,
    setExitMode,
    setArrivalMode,
    setArrivalMin,
    setDepartureMode,
    setExitOrigin,
    setTitle,
    setOrderMode,
    optimizeNow,
    applyPlacedOrder,
    moveStop,
    addPoi,
    addCustomStop,
    updateStop,
    toggleHot,
    removeStop,
    clearStops,
    loadSample,
    importTrip,
    pendingShare,
    applyPendingShare,
    dismissPendingShare,
    isPoiInTrip,
    getStopByPoi,
    checklist,
    toggleCheck,
    addCustomCheck,
    removeCustomCheck,
    resetChecklist,
    toast,
    showToast,
    dismissToast,
    page,
    setPage,
    addOpen,
    openAdd,
    closeAdd,
    editStopUid,
    openEditStop,
    closeEditStop,
    poiDetailId,
    openPoiDetail,
    closePoiDetail,
    shareOpen,
    openShare,
    closeShare,
    commandOpen,
    setCommandOpen,
    officialMapRequest,
    openOfficialHallMap,
    clearOfficialMapRequest,
    mapMode,
    setMapMode,
    officialKey,
    setOfficialKey,
    selectedHall,
    setSelectedHall,
    focusedBooth,
    focusBooth,
    clearFocusedBooth,
    mapFocusSeq,
    triggerMapCenter,
    drawerOpen,
    setDrawerOpen,
    sheetSnap,
    setSheetSnap,
    openDrawerTab
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
