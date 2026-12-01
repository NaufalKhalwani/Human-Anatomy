import { verifyGlbBinaryHeader } from "./glbValidator";

export type ActiveLodTier = "desktop" | "mobile";

export interface ChunkManifestEntry {
  system: string;
  lod: ActiveLodTier;
  url: string;
  fileSizeBytes: number;
  meshCount: number;
  totalVertices: number;
  totalTriangles: number;
  sha256: string;
  structureSlugs: string[];
}

export interface ModularChunkManifest {
  version: string;
  generatedAt: string;
  totalStructures: number;
  systems: string[];
  lods: {
    desktop: ChunkManifestEntry[];
    mobile: ChunkManifestEntry[];
  };
  totals: Record<
    ActiveLodTier,
    {
      chunkCount: number;
      totalBytes: number;
      totalMB: number;
      totalVertices: number;
      totalTriangles: number;
    }
  >;
}

const manifestCache = new Map<string, Promise<ModularChunkManifest>>();
const chunkBufferCache = new Map<string, Promise<ArrayBuffer>>();

function getDefaultModelBaseUrl(): string {
  const configured = import.meta.env?.VITE_MODEL_BASE_URL;
  if (typeof configured === "string" && configured.trim() !== "") {
    return configured.trim().replace(/\/+$/, "");
  }
  return "/models";
}

/**
 * Resolves a model or manifest path against VITE_MODEL_BASE_URL (default "/models").
 * Preserves absolute http(s) URLs untouched and avoids duplicating the "/models" prefix.
 */
export function resolveModelUrl(assetPath: string, baseUrl = getDefaultModelBaseUrl()): string {
  if (/^https?:\/\//i.test(assetPath)) {
    return assetPath;
  }
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (assetPath.startsWith("/models/")) {
    return `${cleanBase}/${assetPath.slice("/models/".length)}`;
  }
  if (assetPath.startsWith("/")) {
    return `${cleanBase}${assetPath}`;
  }
  return `${cleanBase}/${assetPath}`;
}

/**
 * Appends an immutable SHA-256 version query parameter (`?v=<sha256[:12]>`) for CDN caching.
 */
export function buildVersionedChunkUrl(
  chunkUrl: string,
  sha256?: string,
  baseUrl = getDefaultModelBaseUrl()
): string {
  const resolved = resolveModelUrl(chunkUrl, baseUrl);
  const cleanHash = typeof sha256 === "string" ? sha256.trim().toLowerCase() : "";
  if (!cleanHash || !/^[a-f0-9]{8,64}$/.test(cleanHash)) {
    return resolved;
  }
  const versionTag = cleanHash.slice(0, 12);
  const sep = resolved.includes("?") ? "&" : "?";
  return `${resolved}${sep}v=${versionTag}`;
}

export function resolveEffectiveLod(
  lodMode: "auto" | "desktop" | "mobile",
  interactive = true
): ActiveLodTier {
  if (!interactive) return "mobile";
  if (typeof window !== "undefined") {
    const param = new URLSearchParams(window.location.search).get("lod");
    if (param === "mobile" || param === "desktop") return param;
  }
  if (lodMode === "mobile" || lodMode === "desktop") return lodMode;
  if (typeof window !== "undefined" && window.innerWidth < 768) {
    return "mobile";
  }
  return "desktop";
}

export function fetchModularManifest(manifestUrl: string): Promise<ModularChunkManifest> {
  const resolvedUrl = resolveModelUrl(manifestUrl);
  const cached = manifestCache.get(resolvedUrl);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(resolvedUrl);
    if (!res.ok) {
      manifestCache.delete(resolvedUrl);
      throw new Error(`Unable to fetch modular chunk manifest (${resolvedUrl}): HTTP ${res.status}`);
    }
    return (await res.json()) as ModularChunkManifest;
  })();

  manifestCache.set(resolvedUrl, promise);
  return promise;
}

export function fetchCachedChunkBuffer(chunkUrl: string, sha256?: string): Promise<ArrayBuffer> {
  const versionedUrl = buildVersionedChunkUrl(chunkUrl, sha256);
  const cached = chunkBufferCache.get(versionedUrl);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(versionedUrl);
    if (!res.ok) {
      chunkBufferCache.delete(versionedUrl);
      throw new Error(`Unable to fetch 3D system chunk (${versionedUrl}): HTTP ${res.status}`);
    }
    const buf = await res.arrayBuffer();
    const header = verifyGlbBinaryHeader(buf);
    if (!header.valid) {
      chunkBufferCache.delete(versionedUrl);
      throw new Error(`Invalid GLB chunk header for ${versionedUrl}: ${header.reason}`);
    }
    return buf;
  })();

  chunkBufferCache.set(versionedUrl, promise);
  return promise;
}

export function getCachedChunkCount(): number {
  return chunkBufferCache.size;
}

export function clearChunkCaches(): void {
  manifestCache.clear();
  chunkBufferCache.clear();
}
