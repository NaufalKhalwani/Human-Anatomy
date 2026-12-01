import { describe, expect, it } from "vitest";
import femaleManifestRaw from "../../../public/models/chunks-female-hra/manifest.json";
import maleManifestRaw from "../../../public/models/chunks/manifest.json";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import type { ModularChunkManifest } from "../chunkLoader";

interface FemaleHraManifest extends ModularChunkManifest {
  variant: string;
  source: {
    name: string;
    license: string;
    attribution: string;
  };
  normalizedBounds: {
    min: [number, number, number];
    max: [number, number, number];
    sizeMeters: [number, number, number];
  };
  structures: Array<{
    slug: string;
    name: string;
    latinName: string;
    ta98Code: string;
    ontologyIds: string[];
    system: string;
    isNewStructure: boolean;
  }>;
  sourceChecksums: Record<string, { url: string; bytes: number; sha256: string }>;
}

const manifest = femaleManifestRaw as unknown as FemaleHraManifest;
const maleManifest = maleManifestRaw as unknown as ModularChunkManifest;

describe("Phase 4.6B Female HRA Modular GLB Asset Pipeline", () => {
  it("generates a valid CC BY 4.0 Female HRA manifest compatible with ModularChunkManifest", () => {
    expect(manifest.variant).toBe("female_hra");
    expect(manifest.source.license).toBe("CC BY 4.0 International");
    expect(manifest.source.attribution).toContain("HuBMAP");
    expect(manifest.totalStructures).toBe(51);
    expect(manifest.systems).toContain("reproductive");
    expect(manifest.systems).toContain("endocrine");
    expect(manifest.systems).toContain("integumentary");
    expect(manifest.lods.desktop.length).toBe(manifest.systems.length);
    expect(manifest.lods.mobile.length).toBe(manifest.systems.length);
    expect(Object.keys(manifest.sourceChecksums).length).toBe(42);
    expect(manifest.totals.mobile.totalTriangles).toBeLessThan(
      manifest.totals.desktop.totalTriangles
    );
    expect(manifest.totals.mobile.totalBytes).toBeLessThan(
      manifest.totals.desktop.totalBytes
    );
  });

  it("maps overlapping organs to verified existing slugs, Latin names, and TA98 codes without breaking male assets", () => {
    // Male baseline must remain completely untouched
    expect(maleManifest.totalStructures).toBe(62);
    expect(maleManifest.systems.length).toBe(9);

    const existingBySlug = new Map(FALLBACK_STRUCTURES.map((s) => [s.slug, s]));
    for (const st of manifest.structures) {
      expect(st.ta98Code.length).toBeGreaterThan(4);
      expect(st.latinName.length).toBeGreaterThan(2);
      expect(st.ontologyIds.length).toBeGreaterThan(0);

      if (!st.isNewStructure) {
        const existing = existingBySlug.get(st.slug);
        expect(existing).toBeDefined();
        expect(st.latinName).toBe(existing!.latin_name);
        expect(st.ta98Code).toBe(existing!.ta98_code);
      } else {
        expect(manifest.systems).toContain(st.system);
      }
    }
  });
});
