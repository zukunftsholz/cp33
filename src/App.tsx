import { lazy, Suspense } from "react";
import { LoaderCircle } from "lucide-react";
import { AppProvider, useApp } from "./state/AppContext";
import { MapFirstShell } from "./components/MapFirstShell";
import ExplorePage from "./pages/ExplorePage";
import { AddStopSheet } from "./components/AddStopSheet";
import { EditStopSheet } from "./components/EditStopSheet";
import { PoiDetailSheet } from "./components/PoiDetailSheet";
import { ShareSheet } from "./components/ShareSheet";
import { CommandPalette } from "./components/CommandPalette";
import { InAppImageModal } from "./components/InAppImageModal";
import { Snackbar } from "./components/Overlay";

const PlanPage = lazy(() => import("./pages/PlanPage"));
const IntelPage = lazy(() => import("./pages/IntelPage"));
const ListPage = lazy(() => import("./pages/ListPage"));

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
    <MapFirstShell>
      <Suspense fallback={<DrawerLoading />}>
        {activeTab === "explore" && <ExplorePage />}
        {activeTab === "plan" && <PlanPage />}
        {activeTab === "intel" && <IntelPage />}
        {activeTab === "list" && <ListPage />}
      </Suspense>

      <AddStopSheet />
      <EditStopSheet />
      <PoiDetailSheet />
      <ShareSheet />
      <CommandPalette />
      <InAppImageModal />
      <Snackbar toast={toast} onDismiss={dismissToast} />
    </MapFirstShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <RoutedApp />
    </AppProvider>
  );
}
