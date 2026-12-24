import { assetUrl } from "./assetUrl";

export const AUTO_REFRESH_KEY = "cp33_auto_refresh_data";
export const LOCAL_BUILD_ID = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
export const LOCAL_APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.2.4";

export interface VersionManifest {
  version: string;
  buildId: string;
  builtAt: string;
}

export function readAutoRefresh(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_REFRESH_KEY);
    if (raw === "0" || raw === "false") return false;
  } catch {
    /* ignore */
  }
  return true;
}

export function writeAutoRefresh(enabled: boolean) {
  try {
    localStorage.setItem(AUTO_REFRESH_KEY, enabled ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export async function fetchRemoteVersion(): Promise<VersionManifest | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return null;
  try {
    const res = await fetch(`${assetUrl("data/version.json")}?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" }
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<VersionManifest>;
    if (!data.buildId || typeof data.buildId !== "string") return null;
    return {
      version: typeof data.version === "string" ? data.version : LOCAL_APP_VERSION,
      buildId: data.buildId,
      builtAt: typeof data.builtAt === "string" ? data.builtAt : ""
    };
  } catch {
    return null;
  }
}

/** 仅刷新静态缓存与 SW 数据文件，绝不清除 localStorage 中的用户行程与清单 */
export async function refreshLocalData(): Promise<{ ok: boolean; offline?: boolean }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, offline: true };
  }
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    const files = [
      "data/version.json",
      "data/circles.json",
      "data/enterprise.json",
      "data/final_extras.json",
      "data/booth_blocks.json",
      "data/primary_zones.json"
    ];
    await Promise.all(
      files.map((f) =>
        fetch(f === "data/version.json" ? `${assetUrl(f)}?t=${Date.now()}` : assetUrl(f), { cache: "reload" }).catch(
          () => null
        )
      )
    );
    window.location.reload();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
