import { assetUrl } from "./assetUrl";

export const AUTO_REFRESH_KEY = "cp33_auto_refresh_data";
export const LOCAL_BUILD_ID = typeof __BUILD_ID__ !== "undefined" ? __BUILD_ID__ : "dev";
export const LOCAL_APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.2.33-final";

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

/** 仅刷新静态缓存与 SW 数据文件，绝不清除 localStorage 中的用户行程与清单。
 *  先完整拉取并校验 JSON 完整性，全部成功后才更新缓存与刷新页面，防止展馆弱网下销毁可用离线包。 */
export async function refreshLocalData(): Promise<{ ok: boolean; offline?: boolean }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, offline: true };
  }
  const files = [
    "data/version.json",
    "data/circles.json",
    "data/enterprise.json",
    "data/final_extras.json",
    "data/booth_blocks.json",
    "data/primary_zones.json"
  ];
  try {
    // 1. 先探测网络并校验全部数据文件可拉取、可解析，失败则完全不动现有离线缓存
    await Promise.all(
      files.map(async (f) => {
        const url = f === "data/version.json" ? `${assetUrl(f)}?t=${Date.now()}` : assetUrl(f);
        const res = await fetch(url, { cache: "no-store", headers: { "Cache-Control": "no-cache" } });
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${f}`);
        const text = await res.text();
        const parsed: unknown = JSON.parse(text);
        if (f === "data/version.json") {
          const v = parsed as Partial<VersionManifest>;
          if (!v || typeof v.buildId !== "string") throw new Error("Invalid version.json");
        }
      })
    );

    // 2. 确认网络健康且新数据完整后，再更新 SW 与刷新缓存
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    window.location.reload();
    return { ok: true };
  } catch {
    return { ok: false, offline: typeof navigator !== "undefined" ? !navigator.onLine : false };
  }
}
