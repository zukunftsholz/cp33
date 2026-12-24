import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CircleAlert, Info, X } from "lucide-react";
import { IconButton, cn, useMediaQuery } from "./ui";

export type SheetSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASS: Record<SheetSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl"
};

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: SheetSize;
  /** 隐藏视觉标题但保留可访问名称时使用 */
  hideHeader?: boolean;
  className?: string;
  bodyClassName?: string;
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
  hideHeader = false,
  className,
  bodyClassName
}: SheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const reduceMotion = useReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 640px)");

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;

    const focusTimer = window.setTimeout(() => {
      const root = panelRef.current;
      if (!root) return;
      const auto = root.querySelector<HTMLElement>("[data-autofocus]");
      const focusables = getFocusable(root);
      (auto || focusables[0] || root).focus({ preventScroll: true });
    }, 70);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const root = panelRef.current;
      if (!root) return;
      const focusables = getFocusable(root);
      if (focusables.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (active === first || !root.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (typeof document === "undefined" || !open) return null;

  return createPortal(
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" aria-hidden={false}>
          <motion.div
            className="absolute inset-0 bg-scrim/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            onClick={() => onCloseRef.current()}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={cn(
              "relative z-10 flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-t-[32px] bg-surface-container-low text-on-surface shadow-lift outline-none sm:max-h-[min(88dvh,920px)] sm:rounded-[32px]",
              SIZE_CLASS[size],
              className
            )}
            initial={reduceMotion ? { opacity: 0 } : isDesktop ? { opacity: 0, y: 18, scale: 0.96 } : { opacity: 0, y: 56 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              reduceMotion
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 420, damping: 36, mass: 0.85, opacity: { duration: 0.2 } }
            }
          >
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-full bg-outline-variant" />
            </div>
            {!hideHeader && (
              <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pb-4 sm:pt-6">
                <div className="min-w-0">
                  <h2 id={titleId} className="text-[21px] font-extrabold leading-tight tracking-tight text-on-surface sm:text-[24px]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-1.5 text-[13px] leading-relaxed text-on-surface-variant">{subtitle}</p>
                  )}
                </div>
                <IconButton label="关闭" variant="tonal" size="md" onClick={() => onCloseRef.current()} className="-mr-1 -mt-1">
                  <X />
                </IconButton>
              </header>
            )}
            {hideHeader && (
              <>
                <h2 id={titleId} className="sr-only">
                  {title}
                </h2>
                <IconButton
                  label="关闭"
                  variant="tonal"
                  size="md"
                  onClick={() => onCloseRef.current()}
                  className="absolute right-4 top-4 z-20"
                >
                  <X />
                </IconButton>
              </>
            )}
            <div className={cn("thin-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6", bodyClassName)}>
              {children}
            </div>
            {footer && (
              <footer className="safe-bottom shrink-0 border-t border-outline-variant/60 bg-surface-container-low/95 px-5 pb-4 pt-3 backdrop-blur sm:px-6 sm:pb-5">
                {footer}
              </footer>
            )}
          </motion.div>
        </div>,
    document.body
  );
}

function getFocusable(root: HTMLElement): HTMLElement[] {
  const selector = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
  ].join(",");
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return el.offsetParent !== null || el === document.activeElement;
  });
}

/* ———————————————————— Snackbar ———————————————————— */

export interface ToastData {
  id: number;
  message: string;
  tone?: "default" | "success" | "danger" | "info";
  actionLabel?: string;
  onAction?: () => void;
}

export function Snackbar({ toast, onDismiss }: { toast: ToastData | null; onDismiss: () => void }) {
  if (typeof document === "undefined") return null;
  const Icon = toast?.tone === "success" ? Check : toast?.tone === "danger" ? CircleAlert : Info;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[calc(12px+env(safe-area-inset-top,0px))] z-[110] flex justify-center px-3 lg:bottom-7 lg:top-auto lg:px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 460, damping: 34, mass: 0.75 }}
            className="pointer-events-auto flex max-w-[min(94vw,620px)] items-center gap-3 rounded-[20px] bg-inverse-surface py-2.5 pl-4 pr-2.5 text-inverse-on-surface shadow-lift"
          >
            <Icon className="size-[18px] shrink-0 opacity-85" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-[13.5px] font-medium leading-snug">{toast.message}</p>
            {toast.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss();
                }}
                className="state-layer shrink-0 rounded-full px-3 py-2 text-[13px] font-bold text-inverse-primary"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              aria-label="关闭提示"
              onClick={onDismiss}
              className="state-layer grid size-8 shrink-0 place-items-center rounded-full opacity-70 hover:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}
