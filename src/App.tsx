import { Component, lazy, Suspense, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { AppProvider, useApp } from "./state/AppContext";
import { MapFirstShell } from "./components/MapFirstShell";
import ExplorePage from "./pages/ExplorePage";
import { AddStopSheet } from "./components/AddStopSheet";
import { EditStopSheet } from "./components/EditStopSheet";
import { PoiDetailSheet } from "./components/PoiDetailSheet";
import { ShareSheet } from "./components/ShareSheet";
import { ShareConfirmSheet } from "./components/ShareConfirmSheet";
import { CommandPalette } from "./components/CommandPalette";
import { InAppImageModal } from "./components/InAppImageModal";
import { Snackbar } from "./components/Overlay";

const PlanPage = lazy(() => import("./pages/PlanPage"));
const IntelPage = lazy(() => import("./pages/IntelPage"));
const ListPage = lazy(() => import("./pages/ListPage"));
const MemorialCardSheet = lazy(() =>
  import("./components/MemorialCardSheet").then((m) => ({ default: m.MemorialCardSheet }))
);

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "未知错误" };
  }

  componentDidCatch(error: Error) {
    console.error("[AppErrorBoundary]", error);
  }

  handleClearAndReload = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center text-on-surface">
        <div className="max-w-sm rounded-[28px] bg-surface-container-low p-6 shadow-medium ring-1 ring-outline-variant/60">
          <h1 className="font-display text-[20px] font-extrabold">页面遇到意外错误</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-on-surface-variant">
            {this.state.message || "应用渲染异常，请尝试重新加载。"}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="state-layer h-11 rounded-full bg-primary px-5 text-[13.5px] font-bold text-on-primary"
            >
              重新加载
            </button>
            <button
              type="button"
              onClick={() => void this.handleClearAndReload()}
              className="state-layer h-11 rounded-full bg-surface-container-high px-5 text-[13.5px] font-bold text-on-surface"
            >
              清空本地缓存并重载
            </button>
          </div>
        </div>
      </div>
    );
  }
}

function DrawerLoading() {
  return (
    <div className="flex min-h-[200px] items-center justify-center gap-2 text-[13px] font-bold text-on-surface-variant" role="status">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
      加载中…
    </div>
  );
}

function RoutedApp() {
  const { page, toast, dismissToast } = useApp();
  const activeTab = page === "map" ? "explore" : page;

  return (
    <>
      <MapFirstShell>
        <Suspense fallback={<DrawerLoading />}>
          {activeTab === "explore" && <ExplorePage />}
          {activeTab === "plan" && <PlanPage />}
          {activeTab === "intel" && <IntelPage />}
          {activeTab === "list" && <ListPage />}
        </Suspense>
      </MapFirstShell>

      <AddStopSheet />
      <EditStopSheet />
      <PoiDetailSheet />
      <ShareSheet />
      <Suspense fallback={null}>
        <MemorialCardSheet />
      </Suspense>
      <ShareConfirmSheet />
      <CommandPalette />
      <InAppImageModal />
      <Snackbar toast={toast} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <RoutedApp />
      </AppProvider>
    </AppErrorBoundary>
  );
}
