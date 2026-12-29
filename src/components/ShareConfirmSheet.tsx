import { Share2 } from "lucide-react";
import { useApp } from "../state/AppContext";
import { Sheet } from "./Overlay";
import { Button } from "./ui";

export function ShareConfirmSheet() {
  const { pendingShare, trip, applyPendingShare, dismissPendingShare } = useApp();
  if (!pendingShare) return null;
  const targetLabel = pendingShare.day === "day2" ? "Day 2 · 12.27" : "Day 1 · 12.26";

  return (
    <Sheet
      open={Boolean(pendingShare)}
      onClose={dismissPendingShare}
      title="检测到分享的行程"
      subtitle={`你的 ${targetLabel} 已有本地保存的行程，请选择如何处理这份分享链接。`}
      size="sm"
    >
      <div className="space-y-4">
        <div className="rounded-[20px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-container text-on-primary-container">
              <Share2 className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-extrabold text-on-surface">
                {pendingShare.title || "CP33 分享行程"}
              </p>
              <p className="mt-1 text-[12.5px] font-medium text-on-surface-variant">
                分享日期：<strong className="text-on-surface">{targetLabel}</strong>，包含{" "}
                <strong className="tabular text-on-surface">{pendingShare.stops.length}</strong> 个站点；
                当前该日本地行程有 <strong className="tabular text-on-surface">{trip.stops.length}</strong> 个站点。
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button variant="filled" onClick={() => applyPendingShare("replace")}>
            替换 {targetLabel} 行程（可撤销）
          </Button>
          <Button variant="tonal" onClick={() => applyPendingShare("merge")}>
            合并站点到 {targetLabel} 行程
          </Button>
          <Button variant="text" onClick={dismissPendingShare}>
            取消，保留当前行程
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
