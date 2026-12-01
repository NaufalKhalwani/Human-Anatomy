import { afterEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_STRUCTURES, FALLBACK_SYSTEMS } from "../../data/anatomyCatalog";
import {
  buildVersionedChunkUrl,
  clearChunkCaches,
  fetchCachedChunkBuffer,
  fetchModularManifest,
  getCachedChunkCount,
  resolveEffectiveLod,
  resolveModelUrl,
} from "../chunkLoader";

function makeValidGlbBuffer(): ArrayBuffer {
  const buf = new ArrayBuffer(28);
  const view = new DataView(buf);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, 28, true);
  return buf;
}

describe("Phase 4.2 Modular 3D Assets & Mobile LOD", () => {
  afterEach(() => {
    clearChunkCaches();
    vi.restoreAllMocks();
  });

  it("covers 62 unique verified structures across 9 active 3D systems including endocrine and vascular", () => {
    const slugs = new Set(FALLBACK_STRUCTURES.map((s) => s.slug));
    expect(slugs.size).toBe(62);

    const endocrine = FALLBACK_SYSTEMS.find((s) => s.slug === "endocrine");
    expect(endocrine?.has_3d_support).toBe(true);
    expect(slugs.has("hypothalamus")).toBe(true);
    expect(slugs.has("pineal-gland")).toBe(true);
    expect(slugs.has("aorta")).toBe(true);
    expect(slugs.has("spinal-cord")).toBe(true);
    expect(slugs.has("colon")).toBe(true);
  });

  it("caches modular manifest and validated GLB chunk buffers across repeated calls", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            version: "4.2.0",
            generatedAt: "2026-11-24T00:00:00Z",
            totalStructures: 62,
            systems: ["skeletal"],
            lods: { desktop: [], mobile: [] },
            totals: {
              desktop: { chunkCount: 9, totalBytes: 5846192, totalMB: 5.58, totalVertices: 640917, totalTriangles: 213650 },
              mobile: { chunkCount: 9, totalBytes: 1712980, totalMB: 1.63, totalVertices: 170211, totalTriangles: 56740 },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(new Response(makeValidGlbBuffer(), { status: 200 }));

    const m1 = await fetchModularManifest("/models/chunks/manifest.json");
    const m2 = await fetchModularManifest("/models/chunks/manifest.json");
    expect(m1.version).toBe("4.2.0");
    expect(m2).toBe(m1);

    const b1 = await fetchCachedChunkBuffer("/models/chunks/mobile/skeletal.glb");
    const b2 = await fetchCachedChunkBuffer("/models/chunks/mobile/skeletal.glb");
    expect(b1.byteLength).toBe(28);
    expect(b2).toBe(b1);
    expect(getCachedChunkCount()).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("resolves effective LOD tier accurately for explicit modes and non-interactive previews", () => {
    expect(resolveEffectiveLod("desktop", true)).toBe("desktop");
    expect(resolveEffectiveLod("mobile", true)).toBe("mobile");
    expect(resolveEffectiveLod("desktop", false)).toBe("mobile");
  });

  it("rewrites model URLs against CDN base and appends immutable SHA-256 version tags", async () => {
    expect(resolveModelUrl("/models/chunks/manifest.json", "https://cdn.example.edu/models")).toBe(
      "https://cdn.example.edu/models/chunks/manifest.json"
    );
    expect(
      buildVersionedChunkUrl(
        "/models/chunks/desktop/skeletal.glb",
        "01e9d142e9678e1eabcdef01",
        "https://cdn.example.edu/models/"
      )
    ).toBe("https://cdn.example.edu/models/chunks/desktop/skeletal.glb?v=01e9d142e967");

    // Ignores non-hex sha256 values safely
    expect(buildVersionedChunkUrl("/models/chunks/desktop/skeletal.glb", "invalid!hash", "/models")).toBe(
      "/models/chunks/desktop/skeletal.glb"
    );

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(makeValidGlbBuffer(), { status: 200 }));

    const buf = await fetchCachedChunkBuffer(
      "/models/chunks/desktop/skeletal.glb",
      "01e9d142e9678e1e"
    );
    expect(buf.byteLength).toBe(28);
    expect(fetchMock).toHaveBeenCalledWith("/models/chunks/desktop/skeletal.glb?v=01e9d142e967");
  });
});
