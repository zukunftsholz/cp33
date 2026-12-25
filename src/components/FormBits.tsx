import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { IconButton, cn } from "./ui";

export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = 240,
  step = 5,
  label,
  unit = "分钟",
  disabled = false
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  unit?: string;
  disabled?: boolean;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full bg-surface-container-high p-1",
        disabled && "pointer-events-none opacity-50"
      )}
      role="group"
      aria-label={label}
    >
      <IconButton
        label={`减少${label}`}
        variant="tonal"
        size="sm"
        disabled={disabled || value <= min}
        onClick={() => onChange(clamp(value - step))}
        className="bg-surface-lowest"
      >
        <Minus />
      </IconButton>
      <label className="flex items-center gap-1 px-1">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-label={`${label}（${unit}）`}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(clamp(n));
          }}
          className="tabular w-12 appearance-none bg-transparent text-center font-display text-[16px] font-extrabold text-on-surface outline-none [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="shrink-0 whitespace-nowrap text-[11.5px] font-bold text-on-surface-variant">{unit}</span>
      </label>
      <IconButton
        label={`增加${label}`}
        variant="tonal"
        size="sm"
        disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + step))}
        className="bg-surface-lowest"
      >
        <Plus />
      </IconButton>
    </div>
  );
}

export function FormRow({
  label,
  hint,
  children,
  htmlFor
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="whitespace-nowrap text-[12.5px] font-extrabold tracking-wide text-on-surface">
            {label}
          </label>
        ) : (
          <span className="whitespace-nowrap text-[12.5px] font-extrabold tracking-wide text-on-surface">{label}</span>
        )}
        {hint && <span className="text-[11px] font-medium leading-snug text-on-surface-variant">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function SelectField({
  id,
  value,
  onChange,
  children,
  disabled = false,
  "aria-label": ariaLabel
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className="m3-input cursor-pointer appearance-none pr-10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {children}
      </select>
      <svg
        viewBox="0 0 20 20"
        className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 8l5 5 5-5" />
      </svg>
    </div>
  );
}
