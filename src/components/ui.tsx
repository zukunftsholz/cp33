import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { LoaderCircle } from "lucide-react";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ———————————————————— Button ———————————————————— */

type ButtonVariant = "filled" | "tonal" | "outlined" | "text" | "elevated" | "danger" | "inverse";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  filled: "bg-primary text-on-primary shadow-[0_10px_24px_-12px_rgb(185_56_5/0.6)]",
  tonal: "bg-secondary-container text-on-secondary-container",
  outlined: "bg-transparent text-on-surface shadow-[inset_0_0_0_1.5px_var(--md-outline-variant)]",
  text: "bg-transparent text-primary",
  elevated: "bg-surface-lowest text-on-surface shadow-soft",
  danger: "bg-error-container text-on-error-container",
  inverse: "bg-inverse-surface text-inverse-on-surface"
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-[13px] gap-1.5 rounded-full",
  md: "min-h-11 px-5 text-[14px] gap-2 rounded-full",
  lg: "min-h-13 px-6 text-[15px] gap-2.5 rounded-full"
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "filled",
    size = "md",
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
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "state-layer inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[0.01em]",
        "transition-[transform,box-shadow,background-color,color] duration-200 ease-[var(--ease-spring)]",
        "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        fullWidth && "w-full",
        className
      )}
      {...rest}
    >
      {loading ? (
        <LoaderCircle className="size-[18px] animate-spin" aria-hidden="true" />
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

/* ———————————————————— IconButton ———————————————————— */

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: "standard" | "tonal" | "filled" | "outlined" | "ghost";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

const ICON_BUTTON_VARIANT: Record<NonNullable<IconButtonProps["variant"]>, string> = {
  standard: "bg-transparent text-on-surface-variant hover:text-on-surface",
  tonal: "bg-surface-container-high text-on-surface-variant hover:text-on-surface",
  filled: "bg-primary text-on-primary",
  outlined: "bg-transparent text-on-surface shadow-[inset_0_0_0_1.5px_var(--md-outline-variant)]",
  ghost: "bg-transparent text-on-surface-variant hover:bg-surface-container-high"
};

const ICON_BUTTON_SIZE: Record<NonNullable<IconButtonProps["size"]>, string> = {
  sm: "size-9 [&>svg]:size-[18px]",
  md: "size-11 [&>svg]:size-[20px]",
  lg: "size-13 [&>svg]:size-[24px]"
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "standard", size = "md", className, children, type = "button", ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "state-layer inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-200 ease-[var(--ease-spring)] active:scale-90 disabled:pointer-events-none disabled:opacity-40",
        ICON_BUTTON_VARIANT[variant],
        ICON_BUTTON_SIZE[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ———————————————————— Chip ———————————————————— */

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
        "state-layer inline-flex h-10 shrink-0 select-none items-center justify-center gap-1.5 rounded-[14px] px-3.5 text-[13px] font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[var(--ease-spring)] active:scale-[0.96]",
        selected
          ? cn(CHIP_SELECTED[tone], "shadow-[0_6px_16px_-10px_rgb(0_0_0/0.45)]")
          : "bg-surface-container-low text-on-surface-variant shadow-[inset_0_0_0_1px_var(--md-outline-variant)] hover:bg-surface-container-high hover:text-on-surface",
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

/* ———————————————————— SegmentedControl ———————————————————— */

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

  function onKeyDown(e: React.KeyboardEvent, idx: number) {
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
        "inline-flex w-max items-center gap-0.5 rounded-full bg-surface-container-high p-1",
        fullWidth && "flex w-full",
        disabled && "pointer-events-none opacity-50",
        className
      )}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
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
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, idx)}
            className={cn(
              "relative isolate flex select-none items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-200 [&>svg]:size-4",
              size === "sm" ? "h-8 px-3 text-[12.5px]" : "h-10 px-4 text-[13.5px]",
              fullWidth ? "min-w-0 flex-1" : "shrink-0",
              selected ? "text-on-surface" : "text-on-surface-variant hover:text-on-surface"
            )}
          >
            {selected && (
              <motion.span
                aria-hidden="true"
                layoutId={`seg-${layoutId}`}
                className="absolute inset-0 -z-10 rounded-full bg-surface-lowest shadow-[0_2px_8px_-2px_rgb(0_0_0/0.18)]"
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 500, damping: 36, mass: 0.7 }
                }
              />
            )}
            {opt.icon && <span className="hidden shrink-0 items-center min-[420px]:inline-flex">{opt.icon}</span>}
            <span className={cn("truncate", !fullWidth && "whitespace-nowrap")}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ———————————————————— Switch ———————————————————— */

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  className
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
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
        "relative inline-flex h-8 w-13 shrink-0 items-center rounded-full p-1 transition-colors duration-200 active:scale-95 disabled:opacity-40",
        checked ? "bg-primary" : "bg-surface-highest shadow-[inset_0_0_0_2px_var(--md-outline)]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block rounded-full bg-surface-lowest shadow-[0_2px_5px_rgb(0_0_0/0.25)] transition-all duration-300 ease-[var(--ease-spring)]",
          checked ? "size-6 translate-x-5 bg-on-primary" : "size-5 translate-x-0.5"
        )}
      />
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
