/** Logo mark: Concept D「指路星 / Northspark」by GPT-6.3-Astra max (source: research/logo/redesign_v2/concept-d.svg) */
export function BrandMark({
  size = 44,
  className = "",
  bare = false
}: {
  size?: number;
  className?: string;
  bare?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {!bare && <rect width="128" height="128" rx="28" fill="#FFD266" />}
      <path
        transform="rotate(15 64 64)"
        fill={bare ? "currentColor" : "#142636"}
        fillRule="evenodd"
        d="M64 15 Q80 48 113 64 Q80 80 64 113 Q48 80 15 64 Q48 48 64 15 Z M64 40 L80 76 L64 69 L48 76 Z"
      />
    </svg>
  );
}

export function BrandLockup({
  compact = false,
  className = ""
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <BrandMark size={compact ? 40 : 46} className="shrink-0 drop-shadow-[0_6px_14px_rgba(20,38,54,0.22)]" />
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-[22px] font-extrabold leading-none tracking-tight text-on-surface">
            循火
          </span>
          <span className="font-display text-[11px] font-bold uppercase leading-none tracking-[0.18em] text-primary">
            CP33
          </span>
        </div>
        {!compact && (
          <p className="mt-1 text-[11px] font-medium leading-none tracking-wide text-on-surface-variant">
            CP33 路线规划
          </p>
        )}
      </div>
    </div>
  );
}
