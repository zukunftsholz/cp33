import { useEffect, useMemo, useRef, useState } from "react";
import { Award, Check, Copy, Download, LoaderCircle, Sparkles } from "lucide-react";
import {
  buildCombinedMemorialSummary,
  buildMemorialRepoText,
  buildMemorialSummary,
  renderMemorialCardPng,
  type MemorialTheme
} from "../lib/memorialCard";
import type { AttendMode } from "../types";
import { useApp } from "../state/AppContext";
import { Sheet } from "./Overlay";
import { Button, SegmentedControl } from "./ui";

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

export function MemorialCardSheet() {
  const { memorialOpen, closeMemorial, attendMode, tripsByDay, plansByDay, showToast, loadSample, setPage } = useApp();
  const [scope, setScope] = useState<AttendMode>(attendMode);
  const [theme, setTheme] = useState<MemorialTheme>("night");
  const [customNote, setCustomNote] = useState("");
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderErr, setRenderErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (memorialOpen) {
      setScope(attendMode);
    }
  }, [memorialOpen, attendMode]);

  const summary = useMemo(
    () =>
      scope === "both"
        ? buildCombinedMemorialSummary(tripsByDay, plansByDay)
        : buildMemorialSummary(tripsByDay[scope], plansByDay[scope]),
    [scope, tripsByDay, plansByDay]
  );
  const repoText = useMemo(
    () => buildMemorialRepoText(summary, customNote),
    [summary, customNote]
  );

  useEffect(() => {
    if (!memorialOpen) return;
    let alive = true;
    setRendering(true);
    setRenderErr(null);
    const timer = window.setTimeout(() => {
      renderMemorialCardPng(summary, { theme, customNote })
        .then((url) => {
          if (!alive) return;
          setPngUrl(url);
          setRendering(false);
        })
        .catch((err: Error) => {
          if (!alive) return;
          setRenderErr(err?.message || "纪念图生成失败，请稍后重试");
          setRendering(false);
        });
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [memorialOpen, summary, theme, customNote]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function handleDownloadPng() {
    if (!pngUrl) return;
    try {
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = "xunhuo-cp33-memorial-final.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast("已开始保存纪念回执图 (PNG)", { tone: "success" });
    } catch {
      showToast("浏览器限制自动下载，请直接长按或右键保存图片", { tone: "info" });
    }
  }

  async function handleCopyRepo() {
    const ok = await copyText(repoText);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
      showToast("已复制战报文字，可粘贴到微博 / 小红书 / 朋友圈", { tone: "success" });
    } else {
      showToast("浏览器未允许自动复制，请手动复制", { tone: "danger" });
    }
  }

  return (
    <Sheet
      open={memorialOpen}
      onClose={closeMemorial}
      title="CP33 参展纪念回执"
      subtitle="本地离线渲染 · 不上传任何数据"
      size="lg"
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            variant="filled"
            size="lg"
            fullWidth
            leadingIcon={<Download />}
            disabled={!pngUrl || rendering}
            onClick={handleDownloadPng}
          >
            保存纪念图 (PNG)
          </Button>
          <Button
            variant="tonal"
            size="lg"
            fullWidth
            leadingIcon={copied ? <Check /> : <Copy />}
            onClick={() => void handleCopyRepo()}
          >
            {copied ? "已复制战报" : "复制战报文字"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* 空行程提示：展示全展数字馆藏卡 */}
        {summary.mode === "archive" && (
          <div className="rounded-[20px] bg-secondary-container/75 p-3.5 text-on-secondary-container">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[12px] bg-surface-lowest/55">
                <Award className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold">当前展示：全展数字馆藏卡</p>
                <p className="mt-0.5 text-[12px] leading-relaxed opacity-85">
                  你尚未添加个人行程，已自动生成 CP33 闭幕馆藏纪念卡。你也可以先载入示例行程或添加去过的摊位。
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    size="xs"
                    variant="filled"
                    leadingIcon={<Sparkles />}
                    onClick={() => loadSample()}
                  >
                    载入示例行程体验
                  </Button>
                  <Button
                    size="xs"
                    variant="outlined"
                    onClick={() => {
                      closeMemorial();
                      setPage("plan");
                    }}
                  >
                    去行程页添加站点
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 双日模式下可选生成范围 */}
        {attendMode === "both" && (
          <div>
            <p className="mb-1.5 text-[11.5px] font-extrabold text-on-surface-variant">生成范围</p>
            <SegmentedControl
              options={[
                { value: "both", label: "双日合集" },
                { value: "day1", label: "Day 1 · 12.26" },
                { value: "day2", label: "Day 2 · 12.27" }
              ]}
              value={scope}
              onChange={(v) => setScope(v as AttendMode)}
              ariaLabel="选择纪念回执生成范围"
              size="sm"
              fullWidth
            />
          </div>
        )}

        {/* 样式切换与寄语 */}
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
          <div>
            <p className="mb-1.5 text-[11.5px] font-extrabold text-on-surface-variant">卡面风格</p>
            <SegmentedControl
              options={[
                { value: "night", label: "冬夜冰星" },
                { value: "day", label: "冬日晴空" }
              ]}
              value={theme}
              onChange={(v) => setTheme(v as MemorialTheme)}
              ariaLabel="切换纪念卡风格"
              size="sm"
            />
          </div>
          <div>
            <label htmlFor="memorial-note" className="mb-1.5 block text-[11.5px] font-extrabold text-on-surface-variant">
              留一句展后寄语（可选，最多 40 字）
            </label>
            <input
              id="memorial-note"
              type="text"
              maxLength={40}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="冬日暖阳，创作火种，下一届见！"
              className="m3-input !min-h-10 !rounded-full !text-[13px]"
            />
          </div>
        </div>

        {/* 图片预览 */}
        <div className="overflow-hidden rounded-[24px] bg-surface-container p-2 shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
          {renderErr ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 px-4 text-center text-[13px] font-bold text-error">
              <p>{renderErr}</p>
            </div>
          ) : pngUrl ? (
            <div className="relative">
              <img
                src={pngUrl}
                alt="CP33 参展纪念回执预览"
                className="mx-auto block w-full max-w-[440px] rounded-[18px] shadow-medium"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center rounded-[18px] bg-scrim/30 backdrop-blur-[1px]">
                  <span className="inline-flex items-center gap-2 rounded-full bg-surface-lowest px-3.5 py-2 text-[12px] font-bold text-on-surface shadow-medium">
                    <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden="true" />
                    更新预览中…
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[300px] items-center justify-center gap-2 text-[13px] font-bold text-on-surface-variant">
              <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
              正在本地生成纪念回执…
            </div>
          )}
        </div>

        <p className="text-center text-[11.5px] font-semibold text-on-surface-variant">
          手机端 / 内置浏览器亦可长按图片保存 · 所有内容均在浏览器本地渲染
        </p>
      </div>
    </Sheet>
  );
}
