import { EVENT, TICKETS } from "../data/event";
import type { DayId, KnownHall, TripState } from "../types";
import { budgetSummary, combinedBudgetSummary, formatDistance, formatDuration, type RoutePlan } from "./planner";

export type MemorialTheme = "night" | "day";

export interface MemorialHighlightStop {
  name: string;
  hall: string;
  boothCode?: string;
  visited: boolean;
  hot: boolean;
}

export interface MemorialSummary {
  mode: "trip" | "archive";
  title: string;
  dayLabel: string;
  ticketLabel: string;
  stampTitle: string;
  stopCount: number;
  placedCount: number;
  visitedCount: number;
  hotCount: number;
  tourCount: number;
  halls: KnownHall[];
  distanceM: number;
  walkMin: number;
  dwellMin: number;
  estSteps: number;
  plannedBudget: number;
  boughtBudget: number;
  highlightStops: MemorialHighlightStop[];
}

const HALL_DISPLAY_ORDER: KnownHall[] = [
  "1.1H",
  "2.1H",
  "3H",
  "4.1H",
  "5.1H",
  "6.1H",
  "8.1H",
  "7.1H",
  "NH"
];

const OPEN_HALLS: KnownHall[] = ["1.1H", "2.1H", "3H", "4.1H", "5.1H", "6.1H", "8.1H"];

const PRIORITY_RANK = { must: 0, high: 1, normal: 2, low: 3 } as const;

export function buildMemorialSummary(trip: TripState, plan: RoutePlan): MemorialSummary {
  const stopCount = trip.stops.length;
  const mode: "trip" | "archive" = stopCount > 0 ? "trip" : "archive";
  const placedCount = plan.scheduled.length;
  const visitedCount = trip.stops.filter((s) => s.visited).length;
  const hotCount = trip.stops.filter((s) => s.hot).length;
  const tourCount = trip.stops.filter((s) => s.isTour).length;

  const hallSet = new Set<KnownHall>();
  for (const s of plan.scheduled) {
    if (s.stop.hall !== "TBD") hallSet.add(s.stop.hall);
  }
  const halls = HALL_DISPLAY_ORDER.filter((h) => hallSet.has(h));
  const openHallVisited = halls.filter((h) => OPEN_HALLS.includes(h)).length;

  const distanceM = plan.totalDistanceM;
  const walkMin = plan.totalWalkMin;
  const dwellMin = plan.totalDwellMin;
  const estSteps = Math.max(0, Math.round(distanceM / 0.72));

  const budget = budgetSummary(trip.stops, trip.ticket);
  const ticket = TICKETS[trip.ticket];
  const dayLabel = trip.day === "day1" ? "Day 1 · 12.26 周六" : "Day 2 · 12.27 周日";
  const ticketLabel =
    trip.ticket === "vip"
      ? `${ticket.short} ¥${ticket.price}`
      : trip.coser
        ? `${ticket.short}（COSER）¥${ticket.price}`
        : `${ticket.short} ¥${ticket.price}`;

  let stampTitle = "薪火传承 · 闭幕馆藏";
  if (mode === "trip") {
    if (openHallVisited >= 7) stampTitle = "全馆制霸巡礼者";
    else if (stopCount > 0 && visitedCount === stopCount) stampTitle = "满贯打卡达成";
    else if (distanceM >= 4000) stampTitle = "四叶草暴走旅人";
    else if (tourCount >= 1) stampTitle = "专区深度巡礼者";
    else stampTitle = "循火同行 · 冬日纪念";
  }

  const ranked = [...trip.stops].map((s, idx) => {
    const order = plan.scheduled.find((p) => p.stop.uid === s.uid)?.order ?? 999 + idx;
    return { s, order };
  });
  ranked.sort((a, b) => {
    const av = a.s.visited ? 0 : 1;
    const bv = b.s.visited ? 0 : 1;
    if (av !== bv) return av - bv;
    const ah = a.s.hot ? 0 : 1;
    const bh = b.s.hot ? 0 : 1;
    if (ah !== bh) return ah - bh;
    const ap = PRIORITY_RANK[a.s.priority];
    const bp = PRIORITY_RANK[b.s.priority];
    if (ap !== bp) return ap - bp;
    return a.order - b.order;
  });

  const highlightStops: MemorialHighlightStop[] = ranked.slice(0, 6).map(({ s }) => ({
    name: s.name,
    hall: s.hall === "TBD" ? "待定位" : s.hall,
    boothCode: s.boothCode,
    visited: Boolean(s.visited),
    hot: Boolean(s.hot)
  }));

  return {
    mode,
    title: mode === "archive" ? "COMICUP 33 闭幕数字馆藏" : trip.title,
    dayLabel,
    ticketLabel,
    stampTitle,
    stopCount,
    placedCount,
    visitedCount,
    hotCount,
    tourCount,
    halls,
    distanceM,
    walkMin,
    dwellMin,
    estSteps,
    plannedBudget: budget.plannedTotal,
    boughtBudget: budget.boughtTotal,
    highlightStops
  };
}

export function buildCombinedMemorialSummary(
  days: Record<DayId, TripState>,
  plans: Record<DayId, RoutePlan>
): MemorialSummary {
  const allEntries = (["day1", "day2"] as const).map((day) => ({
    day,
    trip: days[day],
    plan: plans[day]
  }));
  const taggedStops = allEntries.flatMap(({ day, trip, plan }) =>
    trip.stops.map((s, idx) => ({
      day,
      s,
      order: plan.scheduled.find((p) => p.stop.uid === s.uid)?.order ?? 999 + idx
    }))
  );
  const stopCount = taggedStops.length;
  const mode: "trip" | "archive" = stopCount > 0 ? "trip" : "archive";
  const placedCount = plans.day1.scheduled.length + plans.day2.scheduled.length;
  const visitedCount = taggedStops.filter((x) => x.s.visited).length;
  const hotCount = taggedStops.filter((x) => x.s.hot).length;
  const tourCount = taggedStops.filter((x) => x.s.isTour).length;

  const hallSet = new Set<KnownHall>();
  for (const { plan } of allEntries) {
    for (const s of plan.scheduled) {
      if (s.stop.hall !== "TBD") hallSet.add(s.stop.hall);
    }
  }
  const halls = HALL_DISPLAY_ORDER.filter((h) => hallSet.has(h));
  const openHallVisited = halls.filter((h) => OPEN_HALLS.includes(h)).length;

  const distanceM = plans.day1.totalDistanceM + plans.day2.totalDistanceM;
  const walkMin = plans.day1.totalWalkMin + plans.day2.totalWalkMin;
  const dwellMin = plans.day1.totalDwellMin + plans.day2.totalDwellMin;
  const estSteps = Math.max(0, Math.round(distanceM / 0.72));

  const budget = combinedBudgetSummary(
    allEntries.map(({ day, trip }) => ({ day, stops: trip.stops, ticket: trip.ticket }))
  );

  let stampTitle = "薪火传承 · 闭幕馆藏";
  if (mode === "trip") {
    if (openHallVisited >= 7) stampTitle = "双日全馆制霸巡礼者";
    else if (stopCount > 0 && visitedCount === stopCount) stampTitle = "双日满贯打卡达成";
    else if (distanceM >= 6000) stampTitle = "双日暴走四叶草旅人";
    else stampTitle = "双日循火 · 冬日全勤";
  }

  const bothHaveStops = days.day1.stops.length > 0 && days.day2.stops.length > 0;
  taggedStops.sort((a, b) => {
    const av = a.s.visited ? 0 : 1;
    const bv = b.s.visited ? 0 : 1;
    if (av !== bv) return av - bv;
    const ah = a.s.hot ? 0 : 1;
    const bh = b.s.hot ? 0 : 1;
    if (ah !== bh) return ah - bh;
    const ap = PRIORITY_RANK[a.s.priority];
    const bp = PRIORITY_RANK[b.s.priority];
    if (ap !== bp) return ap - bp;
    return a.order - b.order;
  });

  const highlightStops: MemorialHighlightStop[] = taggedStops.slice(0, 6).map(({ day, s }) => {
    const prefix = bothHaveStops ? (day === "day1" ? "[D1] " : "[D2] ") : "";
    return {
      name: `${prefix}${s.name}`,
      hall: s.hall === "TBD" ? "待定位" : s.hall,
      boothCode: s.boothCode,
      visited: Boolean(s.visited),
      hot: Boolean(s.hot)
    };
  });

  return {
    mode,
    title: mode === "archive" ? "COMICUP 33 闭幕数字馆藏" : "我的 CP33 双日参展足迹",
    dayLabel: "Day 1 + Day 2 · 12.26–12.27 双日",
    ticketLabel: `双日票务 ¥${budget.ticketCost}`,
    stampTitle,
    stopCount,
    placedCount,
    visitedCount,
    hotCount,
    tourCount,
    halls,
    distanceM,
    walkMin,
    dwellMin,
    estSteps,
    plannedBudget: budget.plannedTotal,
    boughtBudget: budget.boughtTotal,
    highlightStops
  };
}

export function buildMemorialRepoText(summary: MemorialSummary, customNote?: string): string {
  const note = customNote?.trim();
  const lines: string[] = [];

  if (summary.mode === "archive") {
    lines.push("✦ COMICUP 33 圆满闭幕 · 循火数字馆藏回执");
    lines.push(`${EVENT.dates} · ${EVENT.venue}`);
    lines.push("称号：薪火传承 · 闭幕馆藏");
    lines.push("封存规模：10,148 同人摊位 · 225 企业展位 · 219 一级分区 · 7 开放馆");
  } else {
    lines.push(`✦ 我的 CP33 参展回执｜${summary.title}`);
    lines.push(`${EVENT.dates}（${summary.dayLabel}）· ${EVENT.venue}`);
    lines.push(`称号：${summary.stampTitle}`);
    const statsParts = [
      `共 ${summary.stopCount} 站`,
      summary.visitedCount > 0 ? `已打卡 ${summary.visitedCount} 站` : null,
      summary.placedCount > 0 ? `步行 ${formatDistance(summary.distanceM)}（约 ${summary.estSteps.toLocaleString("zh-CN")} 步）` : null,
      summary.halls.length > 0 ? `展馆 ${summary.halls.join("/")}` : null,
      `预算 ¥${summary.plannedBudget}`
    ].filter(Boolean);
    lines.push(statsParts.join(" · "));
    if (summary.highlightStops.length > 0) {
      lines.push(
        `印象站点：${summary.highlightStops
          .slice(0, 4)
          .map((s) => `${s.visited ? "✓" : ""}${s.boothCode ? `${s.boothCode} ` : ""}${s.name}`)
          .join("、")}`
      );
    }
  }

  if (note) {
    lines.push(`“${note}”`);
  }
  lines.push("");
  lines.push(`${EVENT.tagline} · ${EVENT.theme}，我们下一届见。`);
  lines.push("#CP33 #COMICUP33 #循火CP33");
  lines.push("（非官方工具 · v0.2.33-final 闭幕归档终版 · cp33.mutou.dev）");
  return lines.join("\n");
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 0 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawNorthsparkMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  bgColor: string,
  starColor: string
) {
  ctx.save();
  roundedRectPath(ctx, x, y, size, size, size * 0.22);
  ctx.fillStyle = bgColor;
  ctx.fill();

  const s = size / 128;
  ctx.translate(x + 64 * s, y + 64 * s);
  ctx.rotate((15 * Math.PI) / 180);
  ctx.scale(s, s);
  ctx.translate(-64, -64);

  ctx.beginPath();
  ctx.moveTo(64, 15);
  ctx.quadraticCurveTo(80, 48, 113, 64);
  ctx.quadraticCurveTo(80, 80, 64, 113);
  ctx.quadraticCurveTo(48, 80, 15, 64);
  ctx.quadraticCurveTo(48, 48, 64, 15);
  ctx.closePath();

  ctx.moveTo(64, 40);
  ctx.lineTo(80, 76);
  ctx.lineTo(64, 69);
  ctx.lineTo(48, 76);
  ctx.closePath();

  ctx.fillStyle = starColor;
  ctx.fill("evenodd");
  ctx.restore();
}

interface Palette {
  bgTop: string;
  bgMid: string;
  bgBot: string;
  cardBg: string;
  cardBorder: string;
  glowA: string;
  glowB: string;
  ink: string;
  inkMuted: string;
  inkSoft: string;
  accent: string;
  accentSoft: string;
  gold: string;
  goldBg: string;
  goldText: string;
  success: string;
  successBg: string;
  metricBg: string;
  metricBorder: string;
  divider: string;
  notchBg: string;
  ringColor: string;
  hallInactiveBg: string;
  hallInactiveText: string;
  hallActiveBg: string;
  hallActiveText: string;
  sealRing: string;
}

const PALETTES: Record<MemorialTheme, Palette> = {
  night: {
    bgTop: "#051523",
    bgMid: "#082238",
    bgBot: "#0B2F4D",
    cardBg: "#0A253C",
    cardBorder: "rgba(143, 207, 236, 0.30)",
    glowA: "rgba(143, 207, 236, 0.22)",
    glowB: "rgba(255, 210, 102, 0.16)",
    ink: "#EEF9FF",
    inkMuted: "rgba(205, 238, 255, 0.78)",
    inkSoft: "rgba(184, 230, 255, 0.56)",
    accent: "#7CD4FA",
    accentSoft: "rgba(124, 212, 250, 0.16)",
    gold: "#FFD266",
    goldBg: "rgba(255, 210, 102, 0.18)",
    goldText: "#FFE8A8",
    success: "#42E6A4",
    successBg: "rgba(66, 230, 164, 0.16)",
    metricBg: "rgba(255, 255, 255, 0.055)",
    metricBorder: "rgba(143, 207, 236, 0.18)",
    divider: "rgba(143, 207, 236, 0.34)",
    notchBg: "#051523",
    ringColor: "rgba(143, 207, 236, 0.11)",
    hallInactiveBg: "rgba(255, 255, 255, 0.05)",
    hallInactiveText: "rgba(184, 230, 255, 0.45)",
    hallActiveBg: "#7CD4FA",
    hallActiveText: "#051C2C",
    sealRing: "#FFD266"
  },
  day: {
    bgTop: "#E7F4FB",
    bgMid: "#F1F9FD",
    bgBot: "#D9EDF8",
    cardBg: "#FEFEFE",
    cardBorder: "rgba(10, 100, 148, 0.22)",
    glowA: "rgba(10, 100, 148, 0.14)",
    glowB: "rgba(240, 198, 111, 0.28)",
    ink: "#142636",
    inkMuted: "#3A556A",
    inkSoft: "#5E7C94",
    accent: "#0A6494",
    accentSoft: "#CDEEFF",
    gold: "#C27808",
    goldBg: "#FFF1C9",
    goldText: "#734200",
    success: "#0D7356",
    successBg: "#C6F3E3",
    metricBg: "#F1F9FD",
    metricBorder: "rgba(10, 100, 148, 0.16)",
    divider: "rgba(10, 100, 148, 0.24)",
    notchBg: "#E6F3FA",
    ringColor: "rgba(10, 100, 148, 0.075)",
    hallInactiveBg: "#EAF4F9",
    hallInactiveText: "#7A98B0",
    hallActiveBg: "#0A6494",
    hallActiveText: "#FFFFFF",
    sealRing: "#C27808"
  }
};

export async function renderMemorialCardPng(
  summary: MemorialSummary,
  opts: { theme: MemorialTheme; customNote?: string }
): Promise<string> {
  try {
    if (typeof document !== "undefined" && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => setTimeout(resolve, 600))
      ]);
    }
  } catch {
    /* ignore font readiness errors */
  }

  const W = 1080;
  const noteText = opts.customNote?.trim() ?? "";
  const stopRows = summary.mode === "trip" ? summary.highlightStops.length : 4;
  const noteHeight = noteText ? 98 : 0;
  const H = 1220 + stopRows * 74 + noteHeight;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法创建画布上下文");
  }

  const p = PALETTES[opts.theme];
  const fontFamily = '"Outfit Variable", "Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", sans-serif';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, p.bgTop);
  bg.addColorStop(0.5, p.bgMid);
  bg.addColorStop(1, p.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient glows
  const gA = ctx.createRadialGradient(W * 0.88, H * 0.08, 20, W * 0.88, H * 0.08, 520);
  gA.addColorStop(0, p.glowA);
  gA.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gA;
  ctx.fillRect(0, 0, W, H);

  const gB = ctx.createRadialGradient(W * 0.12, H * 0.86, 20, W * 0.12, H * 0.86, 520);
  gB.addColorStop(0, p.glowB);
  gB.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gB;
  ctx.fillRect(0, 0, W, H);

  // Ticket card container
  const padX = 56;
  const padY = 56;
  const cardX = padX;
  const cardY = padY;
  const cardW = W - padX * 2;
  const cardH = H - padY * 2;

  ctx.save();
  ctx.shadowColor = opts.theme === "night" ? "rgba(0,0,0,0.45)" : "rgba(12,42,64,0.16)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  roundedRectPath(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.restore();

  // Clip decorative clover geometry inside card
  ctx.save();
  roundedRectPath(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.clip();

  ctx.save();
  ctx.translate(cardX + cardW - 110, cardY + 130);
  ctx.strokeStyle = p.ringColor;
  ctx.lineWidth = 2;
  [110, 175, 240].forEach((r, idx) => {
    ctx.beginPath();
    if (idx === 0) ctx.setLineDash([4, 12]);
    else ctx.setLineDash([]);
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.rotate(Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    roundedRectPath(ctx, -36, -155, 72, 108, 22);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // Card border
  roundedRectPath(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const innerX = cardX + 60;
  const innerW = cardW - 120;
  let y = cardY + 58;

  // Header brand + version pill
  drawNorthsparkMark(ctx, innerX, y, 76, "#FFD266", "#142636");

  ctx.fillStyle = p.ink;
  ctx.font = `800 38px ${fontFamily}`;
  ctx.textBaseline = "top";
  ctx.fillText("循火 · COMICUP 33", innerX + 98, y + 6);

  ctx.fillStyle = p.inkMuted;
  ctx.font = `700 21px ${fontFamily}`;
  ctx.fillText("2026 上海动漫文化博览会 · 非官方归档", innerX + 98, y + 50);

  const pillText = "v0.2.33-final · 闭幕归档";
  ctx.font = `800 20px ${fontFamily}`;
  const pillW = ctx.measureText(pillText).width + 38;
  const pillX = innerX + innerW - pillW;
  roundedRectPath(ctx, pillX, y + 16, pillW, 44, 22);
  ctx.fillStyle = p.goldBg;
  ctx.fill();
  ctx.strokeStyle = p.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = p.goldText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, pillX + pillW / 2, y + 38);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  y += 126;

  // Stamp title badge
  ctx.font = `800 22px ${fontFamily}`;
  const stampBadgeText = `✦ ${summary.stampTitle}`;
  const sbW = ctx.measureText(stampBadgeText).width + 40;
  roundedRectPath(ctx, innerX, y, sbW, 46, 23);
  ctx.fillStyle = p.accentSoft;
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.textBaseline = "middle";
  ctx.fillText(stampBadgeText, innerX + 20, y + 23);
  ctx.textBaseline = "top";

  y += 66;

  // Main title
  ctx.fillStyle = p.ink;
  ctx.font = `800 54px ${fontFamily}`;
  const mainTitle = truncateText(ctx, summary.title, innerW);
  ctx.fillText(mainTitle, innerX, y);

  y += 74;

  // Date & Venue
  ctx.fillStyle = p.inkMuted;
  ctx.font = `700 24px ${fontFamily}`;
  const metaLine =
    summary.mode === "archive"
      ? `${EVENT.dates} · ${EVENT.venue} · 全展数字馆藏封存`
      : `${summary.dayLabel} · ${summary.ticketLabel} · ${EVENT.venue}`;
  ctx.fillText(truncateText(ctx, metaLine, innerW), innerX, y);

  y += 68;

  // Perforated ticket divider with notches
  const notchR = 24;
  ctx.save();
  ctx.strokeStyle = p.divider;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(cardX + notchR + 14, y);
  ctx.lineTo(cardX + cardW - notchR - 14, y);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = p.notchBg;
  ctx.beginPath();
  ctx.arc(cardX, y, notchR, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, y, notchR, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();

  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cardX, y, notchR, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cardX + cardW, y, notchR, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  y += 48;

  // 2x2 KPI metrics
  const metrics: Array<{ label: string; value: string; sub: string }> =
    summary.mode === "archive"
      ? [
          { label: "同人 / 创 / 游摊位", value: "10,148", sub: "CPP 10,087 + 终宣补录 61" },
          { label: "企业展位", value: "225", sub: "5.1H / 6.1H 等官方馆图收录" },
          { label: "一级同人分区", value: "219", sub: "归纳自 606 条专区街道" },
          { label: "开放展馆", value: "7 馆", sub: "7.1H 为普通票安检缓冲区" }
        ]
      : [
          {
            label: "行程站点",
            value: `${summary.stopCount} 站`,
            sub:
              summary.visitedCount > 0
                ? `已打卡 ${summary.visitedCount} 站${summary.hotCount > 0 ? ` · 热门 ${summary.hotCount}` : ""}`
                : summary.hotCount > 0
                  ? `含 ${summary.hotCount} 个热门优先`
                  : `已定位 ${summary.placedCount} 站`
          },
          {
            label: "预估步行",
            value: summary.placedCount > 0 ? formatDistance(summary.distanceM).replace(/^约\s*/, "") : "—",
            sub:
              summary.placedCount > 0
                ? `约 ${summary.estSteps.toLocaleString("zh-CN")} 步 · ${formatDuration(summary.walkMin)}`
                : "添加展馆站点后测算"
          },
          {
            label: "踏足展馆",
            value: `${summary.halls.filter((h) => OPEN_HALLS.includes(h)).length} / 7 馆`,
            sub: summary.halls.length > 0 ? summary.halls.join(" · ") : "待添加站点"
          },
          {
            label: "参展预算",
            value: `¥${summary.plannedBudget.toLocaleString("zh-CN")}`,
            sub: summary.boughtBudget > 0 ? `已付/预约 ¥${summary.boughtBudget}` : `含 ${summary.ticketLabel}`
          }
        ];

  const gap = 22;
  const boxW = (innerW - gap) / 2;
  const boxH = 148;
  metrics.forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = innerX + col * (boxW + gap);
    const by = y + row * (boxH + gap);

    roundedRectPath(ctx, bx, by, boxW, boxH, 26);
    ctx.fillStyle = p.metricBg;
    ctx.fill();
    ctx.strokeStyle = p.metricBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.inkSoft;
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText(m.label, bx + 28, by + 24);

    ctx.fillStyle = p.ink;
    ctx.font = `800 44px ${fontFamily}`;
    ctx.fillText(truncateText(ctx, m.value, boxW - 56), bx + 28, by + 56);

    ctx.fillStyle = p.inkMuted;
    ctx.font = `600 19px ${fontFamily}`;
    ctx.fillText(truncateText(ctx, m.sub, boxW - 56), bx + 28, by + 110);
  });

  y += boxH * 2 + gap + 38;

  // Open halls badge row
  ctx.fillStyle = p.inkSoft;
  ctx.font = `800 20px ${fontFamily}`;
  ctx.fillText(
    summary.mode === "archive" ? "开放展馆全收录（7 开放馆）" : "展馆足迹（7 开放馆）",
    innerX,
    y
  );
  y += 38;

  const hallGap = 14;
  const hallW = (innerW - hallGap * (OPEN_HALLS.length - 1)) / OPEN_HALLS.length;
  OPEN_HALLS.forEach((h, i) => {
    const hx = innerX + i * (hallW + hallGap);
    const active = summary.mode === "archive" || summary.halls.includes(h);
    roundedRectPath(ctx, hx, y, hallW, 54, 16);
    ctx.fillStyle = active ? p.hallActiveBg : p.hallInactiveBg;
    ctx.fill();
    if (!active) {
      ctx.strokeStyle = p.metricBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = active ? p.hallActiveText : p.hallInactiveText;
    ctx.font = `800 22px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(h, hx + hallW / 2, y + 27);
  });
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  y += 90;

  // Highlight stops / Archive highlights
  ctx.fillStyle = p.inkSoft;
  ctx.font = `800 20px ${fontFamily}`;
  ctx.fillText(
    summary.mode === "archive" ? "终版数字馆藏内容" : `印象站点（${summary.highlightStops.length}）`,
    innerX,
    y
  );
  y += 40;

  const listItems: Array<{ badge: string; title: string; right: string; checked?: boolean }> =
    summary.mode === "archive"
      ? [
          { badge: "2D/3D", title: "四叶草 2D 矢量图 & 3D 可揭盖沙盘", right: "离线可用" },
          { badge: "原图", title: "官方网盘 7 开放馆 4776px 原生馆图", right: "可缩放对照" },
          { badge: "瞬搜", title: "双向「中译中」别名检索与摊位号反查", right: "10,373 摊位" },
          { badge: "攻略", title: "终宣时间线、集章系统与 5 条接驳归档", right: "核验至 12/26" }
        ]
      : summary.highlightStops.map((s) => ({
          badge: s.hall,
          title: s.boothCode ? `${s.boothCode} · ${s.name}` : s.name,
          right: s.visited ? "✓ 已逛" : s.hot ? "热门" : "已排",
          checked: s.visited
        }));

  listItems.forEach((item) => {
    roundedRectPath(ctx, innerX, y, innerW, 60, 18);
    ctx.fillStyle = item.checked ? p.successBg : p.metricBg;
    ctx.fill();
    ctx.strokeStyle = item.checked ? p.success : p.metricBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hall / tag chip
    roundedRectPath(ctx, innerX + 16, y + 12, 86, 36, 12);
    ctx.fillStyle = p.accentSoft;
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.font = `800 18px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.badge, innerX + 59, y + 30);

    // Status pill right
    ctx.textAlign = "right";
    ctx.fillStyle = item.checked ? p.success : p.inkSoft;
    ctx.font = `800 19px ${fontFamily}`;
    ctx.fillText(item.right, innerX + innerW - 22, y + 30);

    // Title
    ctx.textAlign = "left";
    ctx.fillStyle = p.ink;
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillText(truncateText(ctx, item.title, innerW - 250), innerX + 120, y + 30);

    ctx.textBaseline = "top";
    y += 74;
  });

  // Optional note box
  if (noteText) {
    y += 14;
    roundedRectPath(ctx, innerX, y, innerW, 74, 20);
    ctx.fillStyle = p.goldBg;
    ctx.fill();
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = p.goldText;
    ctx.font = `700 24px ${fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, `“${noteText}”`, innerW - 56), innerX + 28, y + 37);
    ctx.textBaseline = "top";
    y += 98;
  }

  // Footer
  const footerY = cardY + cardH - 122;
  ctx.strokeStyle = p.metricBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 24);
  ctx.lineTo(innerX + innerW, footerY - 24);
  ctx.stroke();

  ctx.fillStyle = p.ink;
  ctx.font = `800 26px ${fontFamily}`;
  ctx.fillText(`${EVENT.tagline} · ${EVENT.theme}`, innerX, footerY);

  ctx.fillStyle = p.inkSoft;
  ctx.font = `600 20px ${fontFamily}`;
  ctx.fillText("cp33.mutou.dev · 非官方观众向工具 · 纯本地离线生成", innerX, footerY + 40);

  // Commemorative circular seal
  const sx = innerX + innerW - 62;
  const sy = footerY + 28;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((-12 * Math.PI) / 180);
  ctx.strokeStyle = p.sealRing;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 41, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = p.sealRing;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 18px ${fontFamily}`;
  ctx.fillText("CP33", 0, -10);
  ctx.font = `800 14px ${fontFamily}`;
  ctx.fillText("FINAL", 0, 12);
  ctx.restore();

  return canvas.toDataURL("image/png");
}
