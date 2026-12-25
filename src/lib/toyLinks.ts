export const AUTHOR_BILIBILI_UID = "262859";

export interface InAppImageState {
  src: string;
  title?: string;
}

type ShowToast = (
  message: string,
  opts?: { tone?: "default" | "success" | "danger"; actionLabel?: string; onAction?: () => void }
) => void;

type ImageListener = (state: InAppImageState | null) => void;

const listeners = new Set<ImageListener>();
let currentImage: InAppImageState | null = null;

function notify() {
  for (const fn of listeners) fn(currentImage);
}

export function subscribeInAppImage(listener: ImageListener): () => void {
  listeners.add(listener);
  listener(currentImage);
  return () => {
    listeners.delete(listener);
  };
}

export function openInAppImage(src: string, title?: string) {
  currentImage = { src, title };
  notify();
}

export function closeInAppImage() {
  currentImage = null;
  notify();
}

function isLocalImageUrl(url: string): boolean {
  return !/^https?:\/\//i.test(url) && /\.(?:webp|png|jpe?g|gif)$/i.test(url.split("?")[0]);
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

interface ToyNavigateSdk {
  isSupport?: (ability: string) => Promise<boolean>;
  navigate?: (req: { type: string; id: string; extra?: Record<string, string> }) => Promise<void>;
}

/**
 * Toy 专包：使用官方 toy.navigate 跳转到 B 站站内用户空间，禁止外链。
 */
export async function openBilibiliSpace(mid: string, showToast?: ShowToast): Promise<void> {
  const toy = typeof window !== "undefined" ? (window.toy as ToyNavigateSdk | undefined) : undefined;
  if (toy && typeof toy.navigate === "function") {
    try {
      const supported =
        typeof toy.isSupport === "function"
          ? await toy.isSupport("navigate.space").catch(() => toy.isSupport?.("navigate"))
          : true;
      if (supported) {
        await toy.navigate({ type: "space", id: String(mid) });
        return;
      }
    } catch {
      // fall through to copy hint
    }
  }
  const url = `https://space.bilibili.com/${mid}`;
  const copied = await copyText(url);
  showToast?.(copied ? `已复制 B 站主页链接（UID ${mid}）` : `请前往 B 站搜索 UID ${mid}`, {
    tone: copied ? "success" : "default"
  });
}

/**
 * Toy 专包：外部链接不直接跳转，统一改为复制到剪贴板并提示。
 */
export async function copyExternalLink(url: string, showToast?: ShowToast, label?: string): Promise<void> {
  const copied = await copyText(url);
  const name = label ? `「${label}」` : "链接";
  showToast?.(
    copied ? `Toy 环境不支持外链，已复制${name}链接` : `Toy 环境不支持跳转外链`,
    { tone: copied ? "success" : "default" }
  );
}

/**
 * Toy 专包：本地参考图走应用内预览弹窗；外部来源 URL 走复制链接。
 */
export function openSourceUrl(url: string, showToast?: ShowToast, label?: string): void {
  if (isLocalImageUrl(url)) {
    openInAppImage(url, label);
    return;
  }
  void copyExternalLink(url, showToast, label);
}
