export interface ToySafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ToyContainerState {
  deviceType?: "phone" | "tablet" | "desktop" | "unknown";
  viewport?: { width: number; height: number };
  safeArea: ToySafeArea;
  orientation?: "portrait" | "landscape";
  immersive?: boolean;
  changedFields?: string[];
}

interface ToySdk {
  isSupport?: (ability: string) => Promise<boolean>;
  getContainerState?: () => Promise<ToyContainerState>;
  onContainerChange?: (listener: (state: ToyContainerState) => void) => () => void;
}

declare global {
  interface Window {
    toy?: ToySdk;
  }
}

function clampPx(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

function applySafeArea(safeArea?: Partial<ToySafeArea>) {
  if (!safeArea) return;
  const root = document.documentElement;
  root.dataset.toySdk = "1";
  root.style.setProperty("--toy-safe-top", `${clampPx(safeArea.top)}px`);
  root.style.setProperty("--toy-safe-right", `${clampPx(safeArea.right)}px`);
  root.style.setProperty("--toy-safe-bottom", `${clampPx(safeArea.bottom)}px`);
  root.style.setProperty("--toy-safe-left", `${clampPx(safeArea.left)}px`);
}

/**
 * 仅在 BUILD_TARGET=toy 构建的 Bilibili App 容器内启用官方 safeArea 适配：
 * - 不使用 window.innerHeight 或 CSS env(safe-area-inset-*) 自行估算；
 * - 直接读取 window.toy.getContainerState().safeArea（CSS px，top 已计入右上角胶囊按钮）；
 * - 通过 window.toy.onContainerChange 持续响应旋转、沉浸态与可用尺寸变化；
 * - Web 端 / 非支持环境静默回退到普通布局，不会抛未捕获异常。
 */
export function initToySafeArea(): () => void {
  if (!__IS_TOY__ || typeof window === "undefined") return () => {};

  let disposed = false;
  let unsubscribe: (() => void) | null = null;
  let onResize: (() => void) | null = null;
  let onLoad: (() => void) | null = null;
  let started = false;

  const start = () => {
    if (started || disposed) return;
    const toy = window.toy;
    if (!toy || typeof toy.isSupport !== "function") return;
    started = true;

    const syncOnce = async () => {
      try {
        if (!toy.getContainerState) return;
        const state = await toy.getContainerState();
        if (!disposed && state?.safeArea) applySafeArea(state.safeArea);
      } catch {
        // Web 端或旧版客户端不支持容器状态时保持默认布局
      }
    };

    void (async () => {
      try {
        const canGet = await toy.isSupport?.("getContainerState");
        if (canGet && !disposed) {
          await syncOnce();
        }
        const canWatch = await toy.isSupport?.("onContainerChange");
        if (canWatch && toy.onContainerChange && !disposed) {
          unsubscribe = toy.onContainerChange((next) => {
            if (!disposed && next?.safeArea) applySafeArea(next.safeArea);
          });
        } else if (canGet && !disposed) {
          // 兜底：无变化事件支持时在 resize / 旋转后重新拉取
          onResize = () => {
            void syncOnce();
          };
          window.addEventListener("resize", onResize);
          window.addEventListener("orientationchange", onResize);
        }
      } catch {
        // 静默忽略不支持环境
      }
    })();
  };

  start();
  if (!started && document.readyState !== "complete") {
    onLoad = () => start();
    window.addEventListener("load", onLoad, { once: true });
  }

  return () => {
    disposed = true;
    if (onLoad) {
      window.removeEventListener("load", onLoad);
      onLoad = null;
    }
    if (unsubscribe) {
      try {
        unsubscribe();
      } catch {
        // ignore
      }
      unsubscribe = null;
    }
    if (onResize) {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      onResize = null;
    }
  };
}
