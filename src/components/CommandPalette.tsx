import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Award,
  Box,
  CalendarDays,
  Compass,
  CornerDownLeft,
  ListChecks,
  LoaderCircle,
  MapPin,
  Moon,
  Newspaper,
  Plus,
  Search,
  Share2,
  Sparkles,
  Sun,
  X,
  type LucideIcon
} from "lucide-react";
import { CATALOG } from "../data/pois";
import { FLAG_ALIPAY, FLAG_STAMP, allcppCircleUrl, loadCircles, loadEnterprise, normalizePrimaryZone, type CircleRow, type EnterpriseBooth } from "../lib/boothData";
import { expandSearchToken, normalizeSearch } from "../lib/search";
import { ORDER_MODE_META } from "../lib/planner";
import { useApp } from "../state/AppContext";
import { Kbd, cn } from "./ui";
import { Sheet } from "./Overlay";
import { CATEGORY_META, HallChip, VerifiedBadge } from "./meta";

interface CommandItem {
  key: string;
  kind: "action" | "poi";
  label: string;
  hint?: string;
  icon?: LucideIcon;
  iconNode?: ReactNode;
  keywords: string;
  run: () => void;
}

const normalize = normalizeSearch;

export function CommandPalette() {
  const {
    commandOpen,
    setCommandOpen,
    trip,
    dayStopCounts,
    resolvedTheme,
    setThemePref,
    setPage,
    setDay,
    setOrderMode,
    optimizeNow,
    openAdd,
    openShare,
    openMemorial,
    openPoiDetail,
    addCustomStop,
    focusBooth,
    showToast,
    loadSample,
    addOpen,
    shareOpen,
    editStopUid,
    poiDetailId,
    optimizing
  } = useApp();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [circles, setCircles] = useState<CircleRow[] | null>(null);
  const [enterprises, setEnterprises] = useState<EnterpriseBooth[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!commandOpen) return;
    if (!circles) loadCircles().then((p) => setCircles(p.items)).catch(() => {});
    if (!enterprises) loadEnterprise().then((p) => setEnterprises(p.items)).catch(() => {});
  }, [commandOpen, circles, enterprises]);

  /* 全局快捷键：⌘/Ctrl+K 或 / */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (commandOpen) {
          setCommandOpen(false);
        } else if (!addOpen && !shareOpen && !editStopUid && !poiDetailId) {
          setCommandOpen(true);
        }
        return;
      }
      if (e.key === "/" && !typing && !commandOpen && !addOpen && !shareOpen && !editStopUid && !poiDetailId) {
        e.preventDefault();
        setCommandOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandOpen, setCommandOpen, addOpen, shareOpen, editStopUid, poiDetailId]);

  useEffect(() => {
    if (commandOpen) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [commandOpen]);

  const perkCounts = useMemo(() => {
    if (!circles || !enterprises) return { stamp: 173, alipay: 103 };
    let stamp = 0;
    let alipay = 0;
    for (const r of circles) {
      if ((r[4] & FLAG_STAMP) !== 0) stamp++;
      if ((r[4] & FLAG_ALIPAY) !== 0) alipay++;
    }
    for (const b of enterprises) {
      if (b.stamp) stamp++;
      if (b.alipay) alipay++;
    }
    return { stamp, alipay };
  }, [circles, enterprises]);

  const actions = useMemo<CommandItem[]>(() => {
    return [
      {
        key: "act-optimize",
        kind: "action",
        label: trip.orderMode === "custom" ? "一键优化为「最少步行」" : "重新优化当前路线",
        hint: optimizing ? "正在优化…" : ORDER_MODE_META[trip.orderMode].label,
        icon: optimizing ? LoaderCircle : Sparkles,
        keywords: "优化 规划 路线 排序 最少步行 重新 optimize",
        run: () => {
          setPage("plan");
          if (trip.orderMode === "custom") setOrderMode("distance");
          else optimizeNow();
        }
      },
      {
        key: "act-map",
        kind: "action",
        label: "打开 3D 四叶草展馆沙盘",
        hint: "2D / 3D 地图",
        icon: Box,
        keywords: "地图 3d 沙盘 展馆 模型 map",
        run: () => setPage("map")
      },
      {
        key: "act-explore",
        kind: "action",
        label: "去找摊页瞬搜 10,148+ 摊位与企业展位",
        hint: `含 ${perkCounts.stamp} 枚集章 ★ / ${perkCounts.alipay} 个碰一下`,
        icon: Compass,
        keywords: "找摊 发现 展位 专区 街道 目录 explore booth",
        run: () => setPage("explore")
      },
      {
        key: "act-add",
        kind: "action",
        label: "添加自定义摊位 / 地点",
        hint: "手动添加",
        icon: Plus,
        keywords: "添加 新建 自定义 摊位 地点 add",
        run: () => runThen(() => openAdd())
      },
      {
        key: "act-memorial",
        kind: "action",
        label: "生成 CP33 参展纪念回执卡",
        hint: "闭幕终版 · 导出 PNG 长图 / 复制战报",
        icon: Award,
        keywords: "纪念 战报 闭幕 归档 回执 长图 票根 repo final memorial",
        run: () => runThen(() => openMemorial())
      },
      {
        key: "act-share",
        kind: "action",
        label: "分享 / 导出 / 导入行程",
        hint: "路书与 JSON 备份",
        icon: Share2,
        keywords: "分享 导出 导入 备份 打印 share export import",
        run: () => runThen(() => openShare())
      },
      {
        key: "act-intel",
        kind: "action",
        label: "查看 CP33 情报：票务、入场、交通",
        hint: "官方口径与来源",
        icon: Newspaper,
        keywords: "情报 票务 入场 交通 来源 攻略 intel",
        run: () => setPage("intel")
      },
      {
        key: "act-list",
        kind: "action",
        label: "打开清单与预算",
        hint: "行前准备",
        icon: ListChecks,
        keywords: "清单 预算 行前 准备 打包 list budget",
        run: () => setPage("list")
      },
      {
        key: "act-day",
        kind: "action",
        label: `切换到 ${trip.day === "day1" ? "Day 2（12.27 周日）" : "Day 1（12.26 周六）"}`,
        hint:
          trip.day === "day1"
            ? `当前 Day 1 · Day 2 有 ${dayStopCounts.day2} 站`
            : `当前 Day 2 · Day 1 有 ${dayStopCounts.day1} 站`,
        icon: CalendarDays,
        keywords: "日期 切换 day1 day2 26 27 周六 周日",
        run: () => setDay(trip.day === "day1" ? "day2" : "day1")
      },
      {
        key: "act-theme",
        kind: "action",
        label: `切换到${resolvedTheme === "dark" ? "浅色" : "深色"}外观`,
        hint: "主题",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        keywords: "主题 外观 深色 浅色 暗色 theme dark light",
        run: () => setThemePref(resolvedTheme === "dark" ? "light" : "dark")
      },
      {
        key: "act-sample",
        kind: "action",
        label: "载入示例行程",
        hint: "7 个终宣实测官方展位与活动",
        icon: Sparkles,
        keywords: "示例 样例 sample 重置",
        run: () => {
          setPage("plan");
          loadSample();
        }
      }
    ];
  }, [
    trip.orderMode,
    trip.day,
    dayStopCounts,
    resolvedTheme,
    optimizing,
    setPage,
    setOrderMode,
    optimizeNow,
    openAdd,
    openShare,
    openMemorial,
    setDay,
    setThemePref,
    loadSample,
    perkCounts
  ]);

  function runThen(fn: () => void) {
    setCommandOpen(false);
    window.setTimeout(fn, 100);
  }

  const q = query.trim();
  const tokenGroups = useMemo(() => {
    if (!q) return [];
    return q.split(/\s+/).filter(Boolean).map(expandSearchToken).filter((g) => g.length > 0);
  }, [q]);

  const actionResults = useMemo(() => {
    if (!tokenGroups.length) return actions.slice(0, 6);
    return actions.filter((a) => {
      const hay = normalize(`${a.label} ${a.hint ?? ""} ${a.keywords}`);
      return tokenGroups.every((grp) => grp.some((t) => hay.includes(t)));
    });
  }, [actions, tokenGroups]);

  const poiResults = useMemo(() => {
    if (!tokenGroups.length) return CATALOG.filter((p) => p.featured).slice(0, 6);
    const scored: Array<{ poi: (typeof CATALOG)[number]; score: number }> = [];
    for (const poi of CATALOG) {
      const name = normalize(poi.name);
      const normAliases = poi.aliases.map(normalize);
      const aliases = normAliases.join(" ");
      const code = normalize(`${poi.boothCode ?? ""} ${poi.tags.join(" ")} ${poi.subtitle}`);
      const desc = normalize(`${poi.desc} ${poi.category} ${CATEGORY_META[poi.category].label}`);
      let score = 0;
      let matchedAll = true;
      for (const grp of tokenGroups) {
        let best = -1;
        for (const nt of grp) {
          if (name === nt || normAliases.includes(nt)) best = Math.max(best, 120);
          else if (name.includes(nt)) best = Math.max(best, 80);
          else if (aliases.includes(nt)) best = Math.max(best, 62);
          else if (code.includes(nt)) best = Math.max(best, 42);
          else if (desc.includes(nt)) best = Math.max(best, 20);
        }
        if (best < 0) {
          matchedAll = false;
          break;
        }
        score += best;
      }
      if (!matchedAll) continue;
      // 连续整串匹配加权
      if (name.includes(normalize(q))) score += 45;
      if (poi.featured) score += 6;
      scored.push({ poi, score });
    }
    scored.sort((a, b) => b.score - a.score || a.poi.name.localeCompare(b.poi.name, "zh-CN"));
    return scored.slice(0, 8).map((x) => x.poi);
  }, [tokenGroups, q]);

  const boothResults = useMemo(() => {
    if (!tokenGroups.length) return [] as CommandItem[];
    const hits: CommandItem[] = [];
    if (enterprises) {
      for (const b of enterprises) {
        const hay = normalize(`${b.code} ${b.name} ${b.logos.join(" ")} ${b.hall}`);
        if (tokenGroups.every((grp) => grp.some((t) => hay.includes(t)))) {
          hits.push({
            key: `ent-${b.code}`,
            kind: "action",
            label: `${b.code} · ${b.name}`,
            hint: `定位地图 · ${b.hall}${b.stamp ? " · ★集章" : ""}`,
            icon: MapPin,
            keywords: hay,
            run: () => {
              focusBooth({
                id: `ent-${b.code}`,
                name: b.name,
                boothCode: b.code,
                hall: b.hall,
                u: b.u,
                v: b.v,
                gx: b.gx,
                gy: b.gy,
                category: b.code === "CPS31" || b.code === "CPG01" ? "stage" : "enterprise",
                stampCond: b.stamp?.cond,
                stampPrize: b.stamp?.prize,
                alipay: b.alipay
              });
            }
          });
          if (hits.length >= 4) break;
        }
      }
    }
    if (circles && hits.length < 8) {
      for (const row of circles) {
        const [pos, name, zone, hall, flags, u, v, sc, gx, gy, cid] = row;
        const hay = normalize(`${pos} ${name} ${zone} ${hall}`);
        if (tokenGroups.every((grp) => grp.some((t) => hay.includes(t)))) {
          hits.push({
            key: `cir-${pos}-${name}`,
            kind: "action",
            label: `${pos} · ${name}`,
            hint: `定位地图 · ${hall}${normalizePrimaryZone(zone) ? ` · ${normalizePrimaryZone(zone)}` : ""}`,
            icon: MapPin,
            keywords: hay,
            run: () => {
              focusBooth({
                id: `cir-${pos}`,
                name,
                boothCode: pos,
                hall,
                u,
                v,
                gx,
                gy,
                zone,
                category: pos.startsWith("游") ? "special" : "zone",
                stampCond: sc,
                alipay: (flags & 1) !== 0,
                allcppId: typeof cid === "number" ? cid : undefined,
                allcppUrl: allcppCircleUrl(cid, name)
              });
            }
          });
          if (hits.length >= 8) break;
        }
      }
    }
    return hits;
  }, [tokenGroups, enterprises, circles, focusBooth, addCustomStop, showToast, setPage]);

  const flat: CommandItem[] = useMemo(() => {
    const a: CommandItem[] = actionResults.map((x) => ({ ...x }));
    const p: CommandItem[] = poiResults.map((poi) => {
      const meta = CATEGORY_META[poi.category];
      return {
        key: `poi-${poi.id}`,
        kind: "poi",
        label: poi.name,
        hint: poi.subtitle,
        icon: meta.icon,
        keywords: poi.aliases.join(" "),
        run: () => runThen(() => openPoiDetail(poi.id))
      };
    });
    return [...boothResults, ...a, ...p];
  }, [boothResults, actionResults, poiResults, openPoiDetail]);

  useEffect(() => {
    setActiveIndex(0);
  }, [q]);

  useEffect(() => {
    if (!commandOpen) return;
    const el = itemRefs.current[activeIndex];
    if (el) el.scrollIntoView({ block: "nearest" });
  }, [activeIndex, commandOpen]);

  const hasResults = flat.length > 0;

  function execute(item: CommandItem | undefined) {
    if (!item) return;
    if (item.kind === "action") {
      // actions 自己决定何时关闭（打开其他面板的 action 会先关再延迟打开）
      const isSheetAction = ["act-add", "act-share", "act-memorial"].includes(item.key);
      if (!isSheetAction) setCommandOpen(false);
      item.run();
    } else {
      item.run();
    }
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (hasResults) setActiveIndex((i) => (i + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (hasResults) setActiveIndex((i) => (i - 1 + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      execute(flat[activeIndex]);
    } else if (e.key === "Home") {
      if (hasResults) {
        e.preventDefault();
        setActiveIndex(0);
      }
    } else if (e.key === "End") {
      if (hasResults) {
        e.preventDefault();
        setActiveIndex(flat.length - 1);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setCommandOpen(false);
    }
  }

  const boothOffset = 0;
  const actionOffset = boothResults.length;
  const poiOffset = boothResults.length + actionResults.length;

  return (
    <Sheet
      open={commandOpen}
      onClose={() => setCommandOpen(false)}
      title="搜索与快捷操作"
      subtitle="搜索展位、专区街道、IP 社区译名，或直接执行操作。支持方向键与回车。"
      size="md"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
          <input
            ref={inputRef}
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-autocomplete="list"
            aria-activedescendant={hasResults ? `command-item-${activeIndex}` : undefined}
            aria-label="搜索展位、专区或操作"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="例：刀剑乱舞 / CPS60 / 3D / 分享"
            className="m3-input h-13 !rounded-full !pl-11 !pr-11 !text-[15px]"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="state-layer absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-on-surface-variant"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div ref={listRef} id="command-results" role="listbox" aria-label="搜索结果" className="thin-scrollbar max-h-[52dvh] space-y-3 overflow-y-auto pr-0.5">
          {!hasResults && (
            <div className="rounded-[22px] bg-surface-container-low px-5 py-8 text-center shadow-[inset_0_0_0_1px_var(--md-outline-variant)]">
              <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface-container-high text-on-surface-variant">
                <Search className="size-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-[14px] font-extrabold text-on-surface">没有找到「{q}」</p>
              <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">
                试试搜 IP 名、社区译名（如「刀剑乱舞」「鬼灭之刃」）、展位号（如 CPS60），或直接添加自定义地点。
              </p>
              <button
                type="button"
                onClick={() => runThen(() => openAdd())}
                className="state-layer mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-bold text-on-primary"
              >
                <Plus className="size-4" aria-hidden="true" />
                添加「{q.slice(0, 16)}」为自定义地点
              </button>
            </div>
          )}

          {boothResults.length > 0 && (
            <div role="group" aria-label="摊位与展位直搜">
              <p className="px-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-on-surface-variant/75">
                摊位直达 · 回车加入行程（{boothResults.length}）
              </p>
              <div className="space-y-1">
                {boothResults.map((item, idx) => {
                  const flatIdx = boothOffset + idx;
                  const active = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.key}
                      ref={(el) => {
                        itemRefs.current[flatIdx] = el;
                      }}
                      id={`command-item-${flatIdx}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => execute(item)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-[16px] px-3 py-2 text-left transition-colors",
                        active ? "bg-primary-container text-on-primary-container" : "text-on-surface hover:bg-surface-container-high"
                      )}
                    >
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", active ? "bg-surface-lowest/85" : "bg-primary-container/60 text-on-primary-container")}>
                        <Plus className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-extrabold">{item.label}</span>
                        {item.hint && <span className="mt-0.5 block truncate text-[11px] font-semibold opacity-75">{item.hint}</span>}
                      </span>
                      {active && <CornerDownLeft className="size-4 shrink-0 opacity-65" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {actionResults.length > 0 && (
            <div role="group" aria-label="快捷操作">
              <p className="px-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-on-surface-variant/75">
                {tokenGroups.length ? "操作" : "常用操作"}
              </p>
              <div className="space-y-1">
                {actionResults.map((item, idx) => {
                  const flatIdx = actionOffset + idx;
                  const active = flatIdx === activeIndex;
                  const Icon = item.icon ?? Sparkles;
                  return (
                    <button
                      key={item.key}
                      ref={(el) => {
                        itemRefs.current[flatIdx] = el;
                      }}
                      id={`command-item-${flatIdx}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => execute(item)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-left transition-colors",
                        active ? "bg-secondary-container text-on-secondary-container" : "text-on-surface hover:bg-surface-container-high"
                      )}
                    >
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", active ? "bg-surface-lowest/85" : "bg-surface-container-high")}>
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-bold">{item.label}</span>
                        {item.hint && <span className="mt-0.5 block truncate text-[11.5px] font-medium opacity-70">{item.hint}</span>}
                      </span>
                      {active && <CornerDownLeft className="size-4 shrink-0 opacity-65" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {poiResults.length > 0 && (
            <div role="group" aria-label="展位与专区">
              <p className="px-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-on-surface-variant/75">
                {tokenGroups.length ? `展位与专区（${poiResults.length}）` : "推荐展位与专区"}
              </p>
              <div className="space-y-1">
                {poiResults.map((poi, idx) => {
                  const flatIdx = poiOffset + idx;
                  const active = flatIdx === activeIndex;
                  const meta = CATEGORY_META[poi.category];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={poi.id}
                      ref={(el) => {
                        itemRefs.current[flatIdx] = el;
                      }}
                      id={`command-item-${flatIdx}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => runThen(() => openPoiDetail(poi.id))}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-[16px] px-3 py-2.5 text-left transition-colors",
                        active ? "bg-secondary-container text-on-secondary-container" : "text-on-surface hover:bg-surface-container-high"
                      )}
                    >
                      <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", active ? "bg-surface-lowest/85" : meta.solid)}>
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="truncate text-[13.5px] font-extrabold">{poi.name}</span>
                          <HallChip hall={poi.hall} boothCode={poi.boothCode} className="h-6 !px-2 !text-[10.5px]" />
                          <VerifiedBadge verified={poi.verified} />
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] font-medium opacity-70">{poi.subtitle}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="hidden items-center justify-between gap-2 border-t border-outline-variant/60 pt-3 text-[11px] font-semibold text-on-surface-variant sm:flex">
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><Kbd>↑</Kbd><Kbd>↓</Kbd> 选择</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><Kbd>Enter</Kbd> 打开</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><Kbd>Esc</Kbd> 关闭</span>
          </span>
          <span className="inline-flex items-center gap-1 text-on-surface-variant/70">
            <MapPin className="size-3.5" aria-hidden="true" />
            未找到的摊位可手动添加
          </span>
        </div>
      </div>
    </Sheet>
  );
}
