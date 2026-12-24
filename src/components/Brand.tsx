import { useId } from "react";

/** Logo mark designed by GPT-6.3-Astra (source: research/logo/cp33-logo-astra.svg) */
export function BrandMark({ size = 44, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`cp33-bg-${id}`} x1="7" y1="3" x2="41" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0B3A5C" />
          <stop offset="0.52" stopColor="#072944" />
          <stop offset="1" stopColor="#051A2C" />
        </linearGradient>
        <linearGradient id={`cp33-flame-${id}`} x1="19" y1="10" x2="30" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FBF7CA" />
          <stop offset="0.42" stopColor="#F0C66F" />
          <stop offset="0.76" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#E06D14" />
        </linearGradient>
        <linearGradient id={`cp33-core-${id}`} x1="22" y1="19" x2="26" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEFEFE" />
          <stop offset="1" stopColor="#8FCFEC" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#cp33-bg-${id})`} />
      <rect x="2.5" y="2.5" width="43" height="43" rx="12.5" stroke="#8FCFEC" strokeWidth="1.2" strokeOpacity="0.82" />
      <path
        d="M24 24C19 18 15 12 18 10C21 8 24 11 24 16C24 11 27 8 30 10C33 12 29 18 24 24C30 19 36 15 38 18C40 21 37 24 32 24C37 24 40 27 38 30C36 33 30 29 24 24C29 30 33 36 30 38C27 40 24 37 24 32C24 37 21 40 18 38C15 36 19 30 24 24C18 29 12 33 10 30C8 27 11 24 16 24C11 24 8 21 10 18C12 15 18 19 24 24Z"
        fill="#0D74A8"
        fillOpacity="0.24"
        stroke="#8FCFEC"
        strokeWidth="1.25"
        strokeLinejoin="round"
        strokeOpacity="0.68"
      />
      <path
        d="M10.5 37.5C14.5 35.4 15.9 31.6 18.3 28.9C20.5 26.4 22.2 25.6 24 24C27.4 21 30.6 16.7 36.8 12.2"
        stroke="#8FCFEC"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.95"
      />
      <circle cx="10.5" cy="37.5" r="1.7" fill="#0D74A8" stroke="#8FCFEC" strokeWidth="0.9" />
      <path
        d="M24 8.3L27 17.2L31.5 22C31.2 29.1 28.1 33.5 24 33.5C19.9 33.5 16.8 30.2 16.5 25.2C16.3 21.7 18.2 19.2 21.2 16.8L24 8.3Z"
        fill={`url(#cp33-flame-${id})`}
        stroke="#F0C66F"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      <path
        d="M24 18.3C26.3 21.1 27.7 23.5 27.7 25.7C27.7 28.5 26.1 30.4 24 30.4C21.9 30.4 20.3 28.5 20.3 25.7C20.3 23.7 22 21.3 24 18.3Z"
        fill={`url(#cp33-core-${id})`}
      />
      <circle cx="24" cy="26.2" r="1.35" fill="#0D74A8" />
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
      <BrandMark size={compact ? 40 : 46} className="shrink-0 drop-shadow-[0_8px_18px_rgba(13,116,168,0.3)]" />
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
