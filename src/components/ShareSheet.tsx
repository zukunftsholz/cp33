import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Link2,
  Printer,
  ShieldCheck,
  Upload
} from "lucide-react";
import { TICKETS } from "../data/event";
import {
  buildShareUrl,
  decodeSharePayload,
  tripSummaryText,
  uncompactTrip
} from "../lib/trip";
import { formatDistance, formatHHMM } from "../lib/planner";
import { useApp } from "../state/AppContext";
import { Button } from "./ui";
import { Sheet } from "./Overlay";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.setAttribute("readonly", "true");
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function ShareSheet() {
  const {
    shareOpen,
    closeShare,
    openMemorial,
    trip,
    tripsByDay,
    attendMode,
    plan,
    importTrip,
    importTripsStore,
    showToast,
    loadSample
  } = useApp();
  const [copied, setCopied] = useState<"link" | "text" | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (shareOpen) {
      setCopied(null);
      setError("");
      setImportText("");
      setImportOpen(false);
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [shareOpen]);

  const shareUrl = shareOpen ? buildShareUrl(trip) : "";
  const summaryText = useMemo(() => tripSummaryText(trip, plan), [trip, plan]);

  function flashCopied(kind: "link" | "text") {
    setCopied(kind);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(null), 2200);
  }

  async function handleCopyLink() {
    const ok = await copyText(shareUrl);
    if (ok) {
      flashCopied("link");
      showToast("已复制分享链接，发给同好即可导入行程", { tone: "success" });
    } else {
      showToast("浏览器未允许自动复制，请手动选中链接复制", { tone: "danger" });
    }
  }

  async function handleCopyText() {
    const ok = await copyText(summaryText);
    if (ok) {
      flashCopied("text");
      showToast("已复制文字路书，可粘贴到微信 / 备忘录", { tone: "success" });
    } else {
      showToast("浏览器未允许自动复制，请手动复制下方文本", { tone: "danger" });
    }
  }

  function handleExport() {
    try {
      const payload = {
        app: "xunhuo-cp33-route",
        exportedAt: new Date().toISOString(),
        version: 3,
        trip,
        tripsByDay: {
          activeDay: trip.day,
          attendMode,
          days: tripsByDay
        }
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
      a.download = `xunhuo-cp33-route-${trip.day}-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("已导出 JSON 备份", { tone: "success" });
    } catch {
      showToast("导出失败，请重试或使用复制分享链接", { tone: "danger" });
    }
  }

  function tryImport(text: string): boolean {
    setError("");
    const rawText = text.trim();
    if (!rawText) {
      setError("请粘贴分享链接、JSON 文本，或选择导出的 JSON 文件");
      return false;
    }
    try {
      let raw: unknown;
      if (rawText.includes("#trip=")) {
        const payload = rawText.split("#trip=")[1].split("&")[0];
        raw = decodeSharePayload(payload);
      } else if (rawText.startsWith("http://") || rawText.startsWith("https://")) {
        setError("这个链接里没有行程数据（缺少 #trip= 部分），请确认复制的完整分享链接");
        return false;
      } else {
        const obj = JSON.parse(rawText) as Record<string, unknown>;
        if (obj && typeof obj === "object" && "tripsByDay" in obj) {
          const ok = importTripsStore(obj.tripsByDay);
          if (!ok) {
            setError("无法识别这份双日备份：请确认是循火导出的 JSON");
            return false;
          }
          setImportText("");
          setImportOpen(false);
          window.setTimeout(() => closeShare(), 180);
          return true;
        }
        if (obj && typeof obj === "object" && "trip" in obj) raw = obj.trip;
        else if (obj && typeof obj === "object" && obj.v === 2 && "p" in obj) raw = uncompactTrip(obj);
        else raw = obj;
      }
      if (!raw) throw new Error("empty");
      const ok = importTrip(raw);
      if (!ok) {
        setError("无法识别这份数据：请确认是循火导出的 JSON 或完整分享链接");
        return false;
      }
      setImportText("");
      setImportOpen(false);
      window.setTimeout(() => closeShare(), 180);
      return true;
    } catch {
      setError("解析失败：请确认粘贴的是完整 JSON 或分享链接，且内容没有断开");
      return false;
    }
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError("文件过大（超过 512 KB），不像是行程 JSON 备份");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => tryImport(String(reader.result ?? ""));
    reader.onerror = () => setError("读取文件失败，请重试");
    reader.readAsText(file);
  }

  return (
    <Sheet
      open={shareOpen}
      onClose={closeShare}
      title="分享 · 导出 · 导入"
      subtitle="行程只保存在你的浏览器本地。分享链接会把行程数据编码在 # 之后，不会上传任何服务器。"
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] font-medium leading-snug text-on-surface-variant">
            现场信号差？出发前导出 JSON 或保存离线卡片，更安心。
          </p>
          <Button variant="tonal" onClick={closeShare} className="sm:min-w-32">
            完成
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* 行程摘要 */}
        <div className="rounded-[24px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">路线快照</p>
              <h3 className="mt-1 text-[18px] font-extrabold leading-snug text-on-surface">{trip.title}</h3>
              <p className="mt-1 text-[12px] font-semibold text-on-surface-variant">
                {trip.day === "day1" ? "Day 1 · 12.26 周六" : "Day 2 · 12.27 周日"} · {TICKETS[trip.ticket].name} ¥{TICKETS[trip.ticket].price} · 入场 {TICKETS[trip.ticket].entry}
                {trip.ticket === "regular" && trip.coser ? " · COSER" : ""}
              </p>
            </div>
            {trip.isSample && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-tertiary-container px-2.5 py-1 text-[11px] font-bold text-on-tertiary-container">示例行程</span>
            )}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-[16px] bg-surface-lowest px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <p className="whitespace-nowrap text-[10.5px] font-bold text-on-surface-variant">停靠点</p>
              <p className="mt-1 whitespace-nowrap font-display text-[19px] font-extrabold leading-none tabular text-on-surface">
                {plan.scheduled.length}
                <span className="ml-0.5 text-[11px] font-bold text-on-surface-variant">站</span>
              </p>
            </div>
            <div className="rounded-[16px] bg-surface-lowest px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <p className="whitespace-nowrap text-[10.5px] font-bold text-on-surface-variant">预估步行</p>
              <p className="mt-1 whitespace-nowrap font-display text-[19px] font-extrabold leading-none tabular text-on-surface">
                {plan.scheduled.length ? formatDistance(plan.totalDistanceM) : "—"}
              </p>
            </div>
            <div className="rounded-[16px] bg-surface-lowest px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <p className="whitespace-nowrap text-[10.5px] font-bold text-on-surface-variant">预计返程</p>
              <p className="mt-1 whitespace-nowrap font-display text-[19px] font-extrabold leading-none tabular text-on-surface">
                {plan.returnMin !== null ? formatHHMM(plan.returnMin) : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* 纪念回执快捷入口 */}
        <Button
          variant="tonal"
          size="lg"
          leadingIcon={<Award />}
          fullWidth
          onClick={() => {
            closeShare();
            window.setTimeout(openMemorial, 120);
          }}
        >
          生成 CP33 参展纪念回执图 (PNG)
        </Button>

        {/* 导出与复制 */}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="filled" size="lg" leadingIcon={copied === "link" ? <ShieldCheck /> : <Link2 />} onClick={handleCopyLink} fullWidth>
            {copied === "link" ? "链接已复制" : "复制分享链接"}
          </Button>
          <Button variant="tonal" size="lg" leadingIcon={copied === "text" ? <ShieldCheck /> : <Copy />} onClick={handleCopyText} fullWidth>
            {copied === "text" ? "路书已复制" : "复制文字路书"}
          </Button>
          <Button variant="outlined" size="lg" leadingIcon={<Download />} onClick={handleExport} fullWidth>
            导出 JSON 备份
          </Button>
          <Button
            variant="outlined"
            size="lg"
            leadingIcon={<Printer />}
            onClick={() => {
              closeShare();
              window.setTimeout(() => window.print(), 260);
            }}
            fullWidth
          >
            打印 / 存为 PDF
          </Button>
        </div>

        <div className="rounded-[20px] bg-surface-container-low px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <label htmlFor="share-link-preview" className="text-[11.5px] font-extrabold text-on-surface-variant">
            分享链接预览
          </label>
          <textarea
            id="share-link-preview"
            readOnly
            value={shareUrl}
            rows={2}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1.5 w-full resize-none break-all rounded-[14px] bg-surface-lowest px-3 py-2 font-mono text-[10.5px] leading-relaxed text-on-surface-variant outline-none shadow-[inset_0_0_0_1px_var(--md-outline-variant)] focus:shadow-[inset_0_0_0_2px_var(--md-primary)]"
          />
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-on-surface-variant/85">
            <ExternalLink className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>对方打开链接后会自动载入同一份行程（含日期、票种、停靠点、时间窗、备注与预算）。链接较长是正常的。</span>
          </p>
        </div>

        {/* 导入 */}
        <div className="rounded-[24px] bg-surface-container-low p-4 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-extrabold text-on-surface">接手同好的行程 / 换设备</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant">
                导入 JSON 备份，或粘贴对方发来的分享链接 / JSON 文本。导入会替换当前行程。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleFile} aria-label="选择行程 JSON 文件" />
              <Button variant="tonal" size="sm" leadingIcon={<FileJson />} onClick={() => fileRef.current?.click()}>
                选择 JSON 文件
              </Button>
              <Button
                variant="outlined"
                size="sm"
                leadingIcon={<Upload />}
                onClick={() => {
                  setImportOpen((v) => !v);
                  setError("");
                }}
                aria-expanded={importOpen}
              >
                {importOpen ? "收起粘贴框" : "粘贴导入"}
              </Button>
            </div>
          </div>
          {importOpen && (
            <div className="mt-3 space-y-2">
              <label htmlFor="import-text" className="sr-only">
                粘贴分享链接或 JSON
              </label>
              <textarea
                id="import-text"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  if (error) setError("");
                }}
                rows={4}
                placeholder="粘贴分享链接、JSON 备份内容，或形如 #trip=… 的数据"
                className="m3-input break-all font-mono text-[11.5px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 text-[11px] text-on-surface-variant">导入前建议先导出备份；当前行程会被替换。</p>
                <Button variant="filled" size="sm" className="shrink-0 whitespace-nowrap" leadingIcon={<Upload />} onClick={() => tryImport(importText)}>
                  解析并导入
                </Button>
              </div>
            </div>
          )}
          {error && (
            <p className="mt-2 rounded-[14px] bg-error-container px-3 py-2 text-[12px] font-bold text-on-error-container" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-[11px] leading-relaxed text-on-surface-variant/80">
            没有行程？<button type="button" className="whitespace-nowrap font-bold text-primary underline-offset-2 hover:underline" onClick={() => { loadSample(); }}>载入示例行程</button>
            。示例不会覆盖已保存的 JSON 备份。
          </p>
        </div>
      </div>
    </Sheet>
  );
}
