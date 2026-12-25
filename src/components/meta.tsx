import {
  BadgeCheck,
  BookmarkCheck,
  Building2,
  Compass,
  Info,
  MapPin,
  Megaphone,
  Pencil,
  Sparkles,
  Store,
  Waypoints,
  type LucideIcon
} from "lucide-react";
import type { Category, HallId, Priority, Verified } from "../types";
import { HALLS } from "../data/map";
import { Badge, type BadgeTone, cn } from "./ui";

export const CATEGORY_META: Record<
  Category,
  { label: string; short: string; icon: LucideIcon; tone: BadgeTone; solid: string }
> = {
  enterprise: {
    label: "企业展位",
    short: "企业",
    icon: Store,
    tone: "ember",
    solid: "bg-primary-container text-on-primary-container"
  },
  zone: {
    label: "专区街道",
    short: "专区",
    icon: Waypoints,
    tone: "indigo",
    solid: "bg-secondary-container text-on-secondary-container"
  },
  stage: {
    label: "舞台活动",
    short: "舞台",
    icon: Megaphone,
    tone: "gold",
    solid: "bg-tertiary-container text-on-tertiary-container"
  },
  special: {
    label: "特别企划",
    short: "企划",
    icon: Sparkles,
    tone: "teal",
    solid: "bg-success-container text-on-success-container"
  },
  service: {
    label: "服务点",
    short: "服务",
    icon: Info,
    tone: "neutral",
    solid: "bg-surface-container-high text-on-surface-variant"
  },
  custom: {
    label: "自定义地点",
    short: "自定义",
    icon: MapPin,
    tone: "neutral",
    solid: "bg-surface-container-high text-on-surface-variant"
  }
};

export const VERIFIED_META: Record<
  Verified,
  { label: string; short: string; icon: LucideIcon; tone: BadgeTone; description: string }
> = {
  official: {
    label: "已收录展位",
    short: "",
    icon: BadgeCheck,
    tone: "success",
    description: "馆号 / 展位号来自官方公告或核验清单。"
  },
  "official-zone": {
    label: "终宣收录 · 已定位专区",
    short: "官方专区",
    icon: BookmarkCheck,
    tone: "gold",
    description: "名称收录于官方《专区街道汇总》，馆号已对照终宣馆图与 CPP 社团表核验。"
  },
  "official-corp": {
    label: "官方渠道 · 企业展位",
    short: "官方渠道",
    icon: BadgeCheck,
    tone: "gold",
    description: "来自 COMICUP 官方终宣图8/图9 或参展方官方渠道。"
  },
  user: {
    label: "手动添加",
    short: "手动添加",
    icon: Pencil,
    tone: "neutral",
    description: "由你手动添加的地点，位置与信息以官方公布为准。"
  }
};

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = CATEGORY_META[category].icon;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}

export function VerifiedBadge({
  verified,
  short = true,
  className
}: {
  verified: Verified;
  short?: boolean;
  className?: string;
}) {
  if (verified === "official") return null;
  const meta = VERIFIED_META[verified];
  const Icon = meta.icon;
  return (
    <Badge tone={meta.tone} icon={<Icon />} className={className}>
      {short ? meta.short : meta.label}
    </Badge>
  );
}

export function HallChip({
  hall,
  boothCode,
  block,
  className,
  showApprox
}: {
  hall: HallId;
  boothCode?: string;
  block?: string;
  className?: string;
  showApprox?: boolean;
}) {
  if (hall === "TBD") {
    return (
      <span
        className={cn(
          "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 text-[12px] font-bold text-on-surface-variant",
          className
        )}
      >
        <MapPin className="size-3.5" aria-hidden="true" />
        未定位
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-inverse-surface px-2.5 text-[12px] font-bold text-inverse-on-surface",
        className
      )}
      title={`${HALLS[hall].name}${showApprox ? " · 馆内位置为估算" : ""}`}
    >
      <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{HALLS[hall].short}</span>
      {(boothCode || block) && (
        <span className="truncate font-semibold text-inverse-on-surface/75">
          {boothCode ?? block}
        </span>
      )}
    </span>
  );
}

export const PRIORITY_STYLE: Record<
  Priority,
  { chip: string; dot: string; ring: string; text: string }
> = {
  must: {
    chip: "bg-primary-container text-on-primary-container",
    dot: "bg-primary",
    ring: "ring-primary/30",
    text: "text-on-primary-container"
  },
  high: {
    chip: "bg-tertiary-container text-on-tertiary-container",
    dot: "bg-tertiary",
    ring: "ring-tertiary/30",
    text: "text-on-tertiary-container"
  },
  normal: {
    chip: "bg-secondary-container text-on-secondary-container",
    dot: "bg-secondary",
    ring: "ring-secondary/30",
    text: "text-on-secondary-container"
  },
  low: {
    chip: "bg-surface-container-high text-on-surface-variant",
    dot: "bg-outline",
    ring: "ring-outline/25",
    text: "text-on-surface-variant"
  }
};

export const HALL_PILL: Record<
  Exclude<HallId, "TBD">,
  { bg: string; text: string }
> = {
  "1.1H": { bg: "bg-secondary-container", text: "text-on-secondary-container" },
  "2.1H": { bg: "bg-secondary-container", text: "text-on-secondary-container" },
  "3H": { bg: "bg-success-container", text: "text-on-success-container" },
  "4.1H": { bg: "bg-secondary-container", text: "text-on-secondary-container" },
  "5.1H": { bg: "bg-primary-container", text: "text-on-primary-container" },
  "6.1H": { bg: "bg-primary-container", text: "text-on-primary-container" },
  "7.1H": { bg: "bg-secondary-container", text: "text-on-secondary-container" },
  "8.1H": { bg: "bg-secondary-container", text: "text-on-secondary-container" },
  NH: { bg: "bg-tertiary-container", text: "text-on-tertiary-container" }
};

export const PAGE_ICONS: Record<string, LucideIcon> = {
  plan: Compass,
  map: MapPin,
  explore: Building2,
  intel: Info,
  list: Waypoints
};
