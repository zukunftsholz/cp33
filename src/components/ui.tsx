import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, X } from "lucide-react";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ———————————————————— M3E MotionScheme.expressive() ———————————————————— */

export const M3E_MOTION = {
  /** 位置 / 尺寸 / 圆角 / 旋转的快速弹性弹簧（zeta ≈ 0.6） */
  fastSpatial: { type: "spring" as const, stiffness: 800, damping: 34, mass: 1 },
  /** 默认空间弹簧（zeta = 0.8，官方 M3E DefaultSpatial） */
  defaultSpatial: { type: "spring" as const, stiffness: 380, damping: 31, mass: 1 },
  /** 大容器 / 抽屉 / 页面级空间弹簧（zeta = 0.8） */
  slowSpatial: { type: "spring" as const, stiffness: 200, damping: 23, mass: 1 },
  /** 透明度 / 颜色等效果变化（无过冲） */
  fastEffects: { duration: 0.15, ease: [0.31, 0.94, 0.34, 1] as const },
  defaultEffects: { duration: 0.24, ease: [0.34, 0.88, 0.34, 1] as const }
};

/* ———————————————————— ExpressiveLoadingIndicator ———————————————————— */

export function ExpressiveLoadingIndicator({
  size = 18,
  contained = false,
  label = "加载中",
  className
}: {
  size?: number;
  contained?: boolean;
  label?: string;
  className?: string;
}) {
  const inner = (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center",
        !contained && className
      )}
      style={{ width: size, height: size }}
      role="status"
      aria-label={label}
    >
      <span
        aria-hidden="true"
        className="m3e-loading-spin inline-flex size-full items-center justify-center"
      >
        <span
          className="m3e-loading-pulse block size-[82%] bg-current"
          style={{ borderRadius: "36% 64% 60% 40% / 44% 38% 62% 56%" }}
        />
      </span>
    </span>
  );
  if (!contained) return inner;
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full bg-primary-container text-primary shadow-soft",
        className
      )}
      style={{ width: Math.round(size * 1.9), height: Math.round(size * 1.9) }}
    >
      {inner}
    </span>
  );
}

/* ———————————————————— Button (M3E) ———————————————————— */

type ButtonVariant = "filled" | "tonal" | "outlined" | "text" | "elevated" | "danger" | "inverse";
type ButtonSize = "xs" | "sm" | "md" | "lg";
type ButtonShape = "round" | "square";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  filled:
    "bg-primary text-on-primary shadow-[0_10px_24px_-12px_color-mix(in_oklab,var(--md-primary)_58%,transparent)]",
  tonal: "bg-secondary-container text-on-secondary-container",
  outlined: "bg-transparent text-on-surface shadow-[inset_0_0_0_1.5px_var(--md-outline-variant)]",
  text: "bg-transparent text-primary",
  elevated: "bg-surface-lowest text-on-surface shadow-soft",
  danger: "bg-error-container text-on-error-container",
  inverse: "bg-inverse-surface text-inverse-on-surface"
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  xs: "min-h-8 h-8 px-3 text-[12px] gap-1.5 m3e-morph-xs",
  sm: "min-h-10 h-10 px-4 text-[13.5px] gap-1.5 m3e-morph-sm",
  md: "min-h-11 px-5 text-[14px] gap-2 m3e-morph-md",
  lg: "min-h-14 px-6 text-[15px] gap-2.5 m3e-morph-lg"
};

const BUTTON_SHAPE_RADIUS: Record<ButtonShape, Record<ButtonSize, string>> = {
  round: {
    xs: "rounded-[16px]",
    sm: "rounded-[20px]",
    md: "rounded-[22px]",
    lg: "rounded-[28px]"
  },
  square: {
    xs: "rounded-[12px]",
    sm: "rounded-[12px]",
    md: "rounded-[16px]",
    lg: "rounded-[24px]"
  }
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  /** 可选切换态：启用后自动提供 aria-pressed 并按 M3E 规则进行圆↔方形态切换 */
  selected?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "filled",
    size = "md",
    shape = "round",
    selected,
    loading = false,
    leadingIcon,
    trailingIcon,
    fullWidth = false,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref
) {
  const isToggle = selected !== undefined;
  const effectiveShape: ButtonShape = isToggle ? (selected ? "square" : "round") : shape;
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-pressed={isToggle ? selected : rest["aria-pressed"]}
      aria-busy={loading || undefined}
      className={cn(
        "state-layer m3e-shape-morph inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[0.01em]",
        "active:scale-[0.97] disabled:pointer-events-none disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none",
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        BUTTON_SHAPE_RADIUS[effectiveShape][size],
        fullWidth && "w-full",
        className
      )}
      {...rest}
    >
      {loading ? (
        <ExpressiveLoadingIndicator size={size === "xs" ? 14 : 16} label="处理中" />
      ) : (
        leadingIcon && <span className="inline-flex shrink-0 items-center [&>svg]:size-[18px]">{leadingIcon}</span>
      )}
      <span className="truncate">{children}</span>
      {trailingIcon && !loading && (
        <span className="inline-flex shrink-0 items-center [&>svg]:size-[18px]">{trailingIcon}</span>
      )}
    </button>
  );
});

/* ———————————————————— IconButton (M3E) ———————————————————— */

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "standard" | "tonal" | "filled" | "outlined" | "ghost";
  size?: "xs" | "sm" | "md" | "lg";
  shape?: "round" | "square";
  width?: "narrow" | "default" | "wide";
  selected?: boolean;
  children: ReactNode;
}

const ICON_BUTTON_VARIANT: Record<NonNullable<IconButtonProps["variant"]>, string> = {
  standard: "bg-transparent text-on-surface-variant hover:text-on-surface",
  tonal: "bg-surface-container-high text-on-surface-variant hover:text-on-surface",
  filled: "bg-primary text-on-primary",
  outlined: "bg-transparent text-on-surface shadow-[inset_0_0_0_1.5px_var(--md-outline-variant)]",
  ghost: "bg-transparent text-on-surface-variant hover:bg-surface-container-high"
};

const ICON_BUTTON_SELECTED_VARIANT: Record<NonNullable<IconButtonProps["variant"]>, string> = {
  standard: "bg-primary-container text-primary",
  tonal: "bg-secondary text-on-secondary",
  filled: "bg-primary text-on-primary",
  outlined: "bg-inverse-surface text-inverse-on-surface shadow-none",
  ghost: "bg-primary-container text-primary"
};

const ICON_BUTTON_SIZE: Record<NonNullable<IconButtonProps["size"]>, string> = {
  xs: "h-8 min-w-8 [&>svg]:size-[16px] m3e-morph-xs",
  sm: "h-9 min-w-9 [&>svg]:size-[18px] m3e-morph-sm",
  md: "h-11 min-w-11 [&>svg]:size-[20px] m3e-morph-md",
  lg: "h-13 min-w-13 [&>svg]:size-[24px] m3e-morph-lg"
};

const ICON_BUTTON_WIDTH: Record<NonNullable<IconButtonProps["width"]>, string> = {
  narrow: "px-1.5",
  default: "aspect-square",
  wide: "px-3.5"
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    variant = "standard",
    size = "md",
    shape = "round",
    width = "default",
    selected,
    className,
    children,
    type = "button",
    ...rest
  },
  ref
) {
  const isToggle = selected !== undefined;
  const effectiveShape = isToggle ? (selected ? "square" : "round") : shape;
  const radiusClass =
    effectiveShape === "round"
      ? size === "xs"
        ? "rounded-[16px]"
        : size === "sm"
          ? "rounded-[18px]"
          : size === "md"
            ? "rounded-[22px]"
            : "rounded-[26px]"
      : size === "xs" || size === "sm"
        ? "rounded-[12px]"
        : size === "md"
          ? "rounded-[14px]"
          : "rounded-[20px]";
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={isToggle ? selected : rest["aria-pressed"]}
      className={cn(
        "state-layer m3e-shape-morph inline-flex shrink-0 items-center justify-center active:scale-[0.92] disabled:pointer-events-none disabled:opacity-38",
        isToggle && selected ? ICON_BUTTON_SELECTED_VARIANT[variant] : ICON_BUTTON_VARIANT[variant],
        ICON_BUTTON_SIZE[size],
        ICON_BUTTON_WIDTH[width],
        radiusClass,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ———————————————————— ButtonGroup (M3E Standard & Connected) ———————————————————— */

export interface ButtonGroupOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  hint?: string;
}

export interface ButtonGroupProps<T extends string> {
  options: Array<ButtonGroupOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "connected" | "standard";
  size?: "xs" | "sm" | "md";
  tone?: "primary" | "secondary" | "surface";
  fullWidth?: boolean;
  className?: string;
  disabled?: boolean;
  /** 允许在移动端保持紧凑不截断图标 */
  showIconsOnMobile?: boolean;
}

const GROUP_SELECTED_TONE = {
  primary: "bg-primary text-on-primary shadow-soft",
  secondary: "bg-secondary-container text-on-secondary-container shadow-soft",
  surface: "bg-surface-lowest text-primary shadow-soft"
};

export function ButtonGroup<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = "connected",
  size = "xs",
  tone = "primary",
  fullWidth = false,
  className,
  disabled = false,
  showIconsOnMobile = true
}: ButtonGroupProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  function onKeyDown(e: ReactKeyboardEvent, idx: number) {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const len = options.length;
    let next = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      do {
        next = (next + 1) % len;
      } while (options[next].disabled && next !== idx);
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      do {
        next = (next - 1 + len) % len;
      } while (options[next].disabled && next !== idx);
    }
    if (e.key === "Home") next = options.findIndex((o) => !o.disabled);
    if (e.key === "End") {
      for (let i = len - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          next = i;
          break;
        }
      }
    }
    if (next >= 0 && !options[next].disabled) {
      onChange(options[next].value);
      refs.current[next]?.focus();
    }
  }

  const heightClass = size === "xs" ? "h-8 px-3 text-[12px]" : size === "sm" ? "h-10 px-3.5 text-[13px]" : "h-11 px-4 text-[13.5px]";

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      onPointerUp={() => setPressedIdx(null)}
      onPointerLeave={() => setPressedIdx(null)}
      onPointerCancel={() => setPressedIdx(null)}
      className={cn(
        fullWidth ? "flex w-full items-center" : "inline-flex items-center",
        variant === "connected" ? "gap-[2px]" : "gap-2",
        disabled && "pointer-events-none opacity-45",
        className
      )}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const pos =
          options.length === 1 ? "only" : idx === 0 ? "first" : idx === options.length - 1 ? "last" : "middle";
        const expandedGrow = variant === "standard" && pressedIdx !== null ? (pressedIdx === idx ? 1.15 : 0.96) : 1;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            disabled={opt.disabled || disabled}
            aria-checked={selected}
            aria-label={opt.hint ? `${opt.label}：${opt.hint}` : opt.label}
            title={opt.hint}
            tabIndex={idx === activeIdx ? 0 : -1}
            data-pos={pos}
            data-selected={selected ? "true" : "false"}
            style={variant === "standard" && fullWidth ? { flexGrow: expandedGrow } : undefined}
            onPointerDown={() => setPressedIdx(idx)}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, idx)}
            className={cn(
              "state-layer relative inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap font-extrabold [&>svg]:size-3.5",
              "after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] lg:after:hidden",
              variant === "connected" ? "m3e-connected-btn" : "m3e-shape-morph rounded-full",
              variant === "standard" && (size === "xs" ? "m3e-morph-xs" : size === "sm" ? "m3e-morph-sm" : "m3e-morph-md"),
              heightClass,
              fullWidth ? "min-w-0 flex-1" : "shrink-0",
              selected
                ? GROUP_SELECTED_TONE[tone]
                : "bg-surface-container-high text-on-surface-variant hover:text-on-surface",
              "disabled:pointer-events-none disabled:opacity-38"
            )}
          >
            {opt.icon && (
              <span className={cn("shrink-0 items-center", showIconsOnMobile ? "inline-flex" : "hidden min-[420px]:inline-flex")}>
                {opt.icon}
              </span>
            )}
            <span className={cn(fullWidth && "truncate")}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ———————————————————— SplitButton (M3E SplitButtonLayout) ———————————————————— */

export interface SplitButtonMenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

export interface SplitButtonProps {
  label: ReactNode;
  leadingIcon?: ReactNode;
  onClick: () => void;
  items: SplitButtonMenuItem[];
  menuAriaLabel: string;
  variant?: "filled" | "tonal" | "outlined" | "hero";
  size?: "xs" | "sm" | "md";
  loading?: boolean;
  disabled?: boolean;
  align?: "left" | "right";
  title?: string;
  className?: string;
}

const SPLIT_VARIANT = {
  filled: {
    base: "bg-primary text-on-primary shadow-[0_6px_16px_-8px_color-mix(in_oklab,var(--md-primary)_55%,transparent)]",
    menu: "bg-surface-lowest text-on-surface ring-1 ring-outline-variant/65 shadow-lift"
  },
  tonal: {
    base: "bg-secondary-container text-on-secondary-container",
    menu: "bg-surface-lowest text-on-surface ring-1 ring-outline-variant/65 shadow-lift"
  },
  outlined: {
    base: "bg-transparent text-on-surface shadow-[inset_0_0_0_1.5px_var(--md-outline-variant)]",
    menu: "bg-surface-lowest text-on-surface ring-1 ring-outline-variant/65 shadow-lift"
  },
  hero: {
    base: "bg-[#F0C66F] text-[#072238] shadow-[0_8px_18px_-10px_rgba(240,198,111,0.55)]",
    menu: "bg-surface-lowest text-on-surface ring-1 ring-outline-variant/75 shadow-lift"
  }
};

export interface AnchoredMenuPosition {
  style: CSSProperties;
  placement: "top" | "bottom";
}

export function computeAnchoredMenuStyle(
  anchorRect: DOMRect,
  opts: {
    width: number;
    estimatedHeight: number;
    align: "left" | "right";
    gap?: number;
    margin?: number;
  }
): AnchoredMenuPosition {
  const gap = opts.gap ?? 6;
  const margin = opts.margin ?? 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const effectiveWidth = Math.min(opts.width, Math.max(140, vw - margin * 2));
  const rawLeft = opts.align === "right" ? anchorRect.right - effectiveWidth : anchorRect.left;
  const left = Math.max(margin, Math.min(vw - effectiveWidth - margin, rawLeft));
  const spaceBelow = vh - anchorRect.bottom - margin;
  const spaceAbove = anchorRect.top - margin;
  const openUp = spaceBelow < opts.estimatedHeight + gap && spaceAbove > spaceBelow;
  if (openUp) {
    return {
      placement: "top",
      style: {
        position: "fixed",
        left,
        bottom: Math.max(margin, vh - anchorRect.top + gap),
        width: effectiveWidth,
        maxHeight: Math.max(140, spaceAbove - gap)
      }
    };
  }
  return {
    placement: "bottom",
    style: {
      position: "fixed",
      left,
      top: Math.min(vh - margin, anchorRect.bottom + gap),
      width: effectiveWidth,
      maxHeight: Math.max(140, spaceBelow - gap)
    }
  };
}

export function SplitButton({
  label,
  leadingIcon,
  onClick,
  items,
  menuAriaLabel,
  variant = "filled",
  size = "xs",
  loading = false,
  disabled = false,
  align = "right",
  title,
  className
}: SplitButtonProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<AnchoredMenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduceMotion = useReducedMotion();

  const updateMenuPos = useCallback(() => {
    if (!rootRef.current) return;
    setMenuPos(
      computeAnchoredMenuStyle(rootRef.current.getBoundingClientRect(), {
        width: 208,
        estimatedHeight: Math.min(320, items.length * 52 + 12),
        align
      })
    );
  }, [align, items.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPos();
  }, [open, updateMenuPos]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      const firstEnabled = itemRefs.current.find((el) => el && !el.disabled);
      firstEnabled?.focus({ preventScroll: true });
    }, 30);
    const onDoc = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function onMenuKeyDown(e: ReactKeyboardEvent, idx: number) {
    const enabledIndexes = items.map((it, i) => (it.disabled ? -1 : i)).filter((i) => i >= 0);
    if (enabledIndexes.length === 0) return;
    const cur = enabledIndexes.indexOf(idx);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      itemRefs.current[enabledIndexes[(cur + 1) % enabledIndexes.length]]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      itemRefs.current[enabledIndexes[(cur - 1 + enabledIndexes.length) % enabledIndexes.length]]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      itemRefs.current[enabledIndexes[0]]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      itemRefs.current[enabledIndexes[enabledIndexes.length - 1]]?.focus();
    }
  }

  const hClass = size === "xs" ? "h-8" : size === "sm" ? "h-9" : "h-11";
  const minWClass = size === "xs" ? "min-w-[88px]" : size === "sm" ? "min-w-[108px]" : "min-w-[128px]";
  const leadPad = size === "xs" ? "pl-3 pr-2.5 text-[11.5px]" : size === "sm" ? "pl-3.5 pr-3 text-[12.5px]" : "pl-5 pr-3.5 text-[14px]";
  const trailWidth = size === "xs" ? "w-7" : size === "sm" ? "w-8" : "w-10";
  const tone = SPLIT_VARIANT[variant];
  const originClass =
    menuPos?.placement === "top"
      ? align === "right"
        ? "origin-bottom-right"
        : "origin-bottom-left"
      : align === "right"
        ? "origin-top-right"
        : "origin-top-left";
  const offsetY = menuPos?.placement === "top" ? 6 : -6;

  return (
    <div ref={rootRef} className={cn("relative inline-flex items-center gap-[2px]", minWClass, className)}>
      <button
        type="button"
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        title={title}
        onClick={onClick}
        className={cn(
          "state-layer m3e-shape-morph inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-l-[22px] rounded-r-[4px] font-extrabold active:scale-[0.97] active:rounded-[8px] disabled:pointer-events-none disabled:opacity-45",
          hClass,
          leadPad,
          tone.base
        )}
      >
        {loading ? (
          <ExpressiveLoadingIndicator size={13} label="处理中" />
        ) : (
          leadingIcon && <span className="inline-flex shrink-0 items-center [&>svg]:size-3.5">{leadingIcon}</span>
        )}
        <span className="truncate">{label}</span>
      </button>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`展开「${menuAriaLabel}」选项`}
        aria-haspopup="menu"
        aria-expanded={open}
        style={{
          borderTopLeftRadius: open ? 22 : 4,
          borderBottomLeftRadius: open ? 22 : 4,
          borderTopRightRadius: 22,
          borderBottomRightRadius: 22
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) updateMenuPos();
          setOpen((v) => !v);
        }}
        className={cn(
          "state-layer m3e-shape-morph inline-flex shrink-0 items-center justify-center active:scale-[0.94] disabled:pointer-events-none disabled:opacity-45",
          hClass,
          trailWidth,
          tone.base
        )}
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-200 ease-[var(--ease-m3e-spatial-fast)]",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && menuPos && (
              <motion.div
                ref={menuRef}
                role="menu"
                aria-label={menuAriaLabel}
                style={menuPos.style}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: offsetY }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: offsetY * 0.65 }}
                transition={reduceMotion ? { duration: 0.01 } : M3E_MOTION.fastSpatial}
                className={cn(
                  "z-[90] overflow-y-auto rounded-[20px] p-1.5",
                  originClass,
                  tone.menu
                )}
              >
                {items.map((item, idx) => (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onKeyDown={(e) => onMenuKeyDown(e, idx)}
                    onClick={() => {
                      setOpen(false);
                      triggerRef.current?.focus();
                      item.onSelect();
                    }}
                    className={cn(
                      "state-layer m3e-shape-morph flex min-h-10 w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[12.5px] font-bold active:rounded-[8px] disabled:pointer-events-none disabled:opacity-38",
                      item.danger
                        ? "text-error hover:bg-error-container/60"
                        : item.active
                          ? "bg-primary-container text-on-primary-container"
                          : "text-on-surface hover:bg-surface-container-high"
                    )}
                  >
                    {item.icon && <span className="inline-flex shrink-0 items-center [&>svg]:size-4">{item.icon}</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{item.label}</span>
                      {item.description && (
                        <span className="block truncate text-[10.5px] font-medium opacity-70">{item.description}</span>
                      )}
                    </span>
                    {item.active && <Check className="size-3.5 shrink-0" strokeWidth={2.8} aria-hidden="true" />}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

/* ———————————————————— Chip (M3E Filter / Assist) ———————————————————— */

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  leadingIcon?: ReactNode;
  tone?: "default" | "ember" | "indigo" | "gold" | "teal" | "neutral" | "success" | "danger";
}

const CHIP_SELECTED: Record<NonNullable<ChipProps["tone"]>, string> = {
  default: "bg-secondary-container text-on-secondary-container",
  ember: "bg-primary text-on-primary",
  indigo: "bg-secondary text-on-secondary",
  gold: "bg-tertiary-container text-on-tertiary-container",
  teal: "bg-success-container text-on-success-container",
  neutral: "bg-inverse-surface text-inverse-on-surface",
  success: "bg-success text-on-success",
  danger: "bg-error-container text-on-error-container"
};

export function Chip({
  selected = false,
  leadingIcon,
  tone = "default",
  className,
  children,
  type = "button",
  ...rest
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "state-layer m3e-shape-morph inline-flex h-10 shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap px-3.5 text-[13px] font-semibold active:scale-[0.96] active:rounded-[8px]",
        selected
          ? cn(CHIP_SELECTED[tone], "rounded-[20px] shadow-[0_6px_16px_-10px_rgb(0_0_0/0.38)]")
          : "rounded-[12px] bg-surface-container-low text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container-high hover:text-on-surface",
        className
      )}
      {...rest}
    >
      {leadingIcon && (
        <span className="inline-flex shrink-0 items-center [&>svg]:size-[16px]">{leadingIcon}</span>
      )}
      {children}
    </button>
  );
}

/* ———————————————————— Badge ———————————————————— */

export type BadgeTone = "ember" | "indigo" | "gold" | "teal" | "neutral" | "danger" | "success" | "outline";

const BADGE_TONE: Record<BadgeTone, string> = {
  ember: "bg-primary-container text-on-primary-container",
  indigo: "bg-secondary-container text-on-secondary-container",
  gold: "bg-tertiary-container text-on-tertiary-container",
  teal: "bg-success-container text-on-success-container",
  neutral: "bg-surface-container-high text-on-surface-variant",
  danger: "bg-error-container text-on-error-container",
  success: "bg-success-container text-on-success-container",
  outline: "bg-transparent text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)]"
};

export function Badge({
  tone = "neutral",
  className,
  children,
  icon
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold leading-none tracking-[0.01em] whitespace-nowrap [&>svg]:size-3",
        BADGE_TONE[tone],
        className
      )}
    >
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

/* ———————————————————— SegmentedControl (M3E Connected Button Group) ———————————————————— */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  hint?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
  disabled?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
  disabled = false
}: SegmentedControlProps<T>) {
  const layoutId = useId().replace(/:/g, "");
  const reduceMotion = useReducedMotion();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  function onKeyDown(e: ReactKeyboardEvent, idx: number) {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    let next = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % options.length;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + options.length) % options.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = options.length - 1;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn(
        "items-center gap-[2px] rounded-full bg-surface-container-high p-1",
        fullWidth ? "flex w-full" : "inline-flex w-max",
        disabled && "pointer-events-none opacity-45",
        className
      )}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const pos =
          options.length === 1 ? "only" : idx === 0 ? "first" : idx === options.length - 1 ? "last" : "middle";
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={opt.hint ? `${opt.label}：${opt.hint}` : opt.label}
            title={opt.hint}
            tabIndex={idx === activeIdx ? 0 : -1}
            data-pos={pos}
            data-selected={selected ? "true" : "false"}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, idx)}
            className={cn(
              "state-layer m3e-connected-btn relative isolate flex select-none items-center justify-center gap-1 font-semibold [&>svg]:size-4",
              size === "sm"
                ? fullWidth
                  ? "h-8 px-1.5 text-[12px]"
                  : "h-8 px-3 text-[12.5px]"
                : fullWidth
                  ? "h-10 px-2 text-[13px]"
                  : "h-10 px-4 text-[13.5px]",
              fullWidth ? "min-w-0 flex-1" : "shrink-0",
              selected ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
            )}
          >
            {selected && (
              <motion.span
                aria-hidden="true"
                layoutId={`seg-${layoutId}`}
                className="absolute inset-0 -z-10 rounded-full bg-surface-lowest shadow-[0_2px_8px_-2px_rgb(var(--shadow-color)/0.2)]"
                transition={reduceMotion ? { duration: 0 } : M3E_MOTION.fastSpatial}
              />
            )}
            {opt.icon && <span className="hidden shrink-0 items-center min-[420px]:inline-flex">{opt.icon}</span>}
            <span className="truncate whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ———————————————————— Switch (M3E: 52×32 track, 16→24→28 thumb + Check) ———————————————————— */

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  showUncheckedIcon = false,
  className
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  showUncheckedIcon?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "group relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full p-0 transition-colors duration-200 ease-[var(--ease-m3e-effects)] disabled:pointer-events-none disabled:opacity-38",
        checked ? "bg-primary" : "bg-surface-highest shadow-[inset_0_0_0_2px_var(--md-outline)]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid place-items-center rounded-full shadow-[0_2px_6px_rgb(var(--shadow-color)/0.24)] transition-[transform,width,height,background-color,color] duration-300 ease-[var(--ease-m3e-spatial-fast)]",
          checked
            ? "size-6 translate-x-[24px] bg-on-primary text-primary group-active:scale-[1.16]"
            : showUncheckedIcon
              ? "size-6 translate-x-[4px] bg-outline text-surface-lowest group-active:scale-[1.16]"
              : "size-4 translate-x-[8px] bg-outline text-transparent group-active:size-6 group-active:translate-x-[4px] group-active:scale-[1.12]"
        )}
      >
        {checked ? (
          <Check className="size-3.5" strokeWidth={3.2} />
        ) : showUncheckedIcon ? (
          <X className="size-3.5" strokeWidth={2.8} />
        ) : null}
      </span>
    </button>
  );
}

/* ———————————————————— Progress ———————————————————— */

export function ProgressBar({
  value,
  tone = "primary",
  className,
  label
}: {
  value: number;
  tone?: "primary" | "secondary" | "success" | "tertiary";
  className?: string;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const toneClass = {
    primary: "bg-primary",
    secondary: "bg-secondary",
    success: "bg-success",
    tertiary: "bg-tertiary"
  }[tone];
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-highest", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-[var(--ease-emphasized)]", toneClass)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 68,
  stroke = 7,
  tone = "primary",
  children,
  label
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: "primary" | "secondary" | "success" | "tertiary";
  children?: ReactNode;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const toneColor = {
    primary: "var(--md-primary)",
    secondary: "var(--md-secondary)",
    success: "var(--md-success)",
    tertiary: "var(--md-tertiary)"
  }[tone];
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `完成度 ${Math.round(pct)}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--md-surface-container-highest)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={toneColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          style={{ transition: "stroke-dashoffset 800ms var(--ease-emphasized)" }}
        />
      </svg>
      {children && (
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          {children}
        </span>
      )}
    </div>
  );
}

/* ———————————————————— EmptyState ———————————————————— */

export function EmptyState({
  icon,
  title,
  description,
  actions,
  className
}: {
  icon: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-m3-lg bg-surface-container-low px-6 py-12 text-center shadow-[inset_0_0_0_1px_var(--md-outline-variant)]",
        className
      )}
    >
      <div className="mb-4 grid size-16 place-items-center rounded-[24px] bg-primary-container text-on-primary-container [&>svg]:size-7">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-on-surface">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-on-surface-variant">{description}</p>
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

/* ———————————————————— Kbd ———————————————————— */

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-surface-container-high px-1.5 font-sans text-[10px] font-bold text-on-surface-variant shadow-[inset_0_-1px_0_var(--md-outline-variant)]">
      {children}
    </kbd>
  );
}

/* ———————————————————— useMediaQuery ———————————————————— */

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}
