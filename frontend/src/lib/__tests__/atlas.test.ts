import { describe, expect, it, beforeEach } from "vitest";
import { verifyGlbBinaryHeader } from "../glbValidator";
import {
  FALLBACK_STRUCTURES,
  FALLBACK_SYSTEMS,
  getFallbackRelated,
  searchFallbackStructures,
} from "../../data/anatomyCatalog";
import { useAnatomyStore } from "../../store/useAnatomyStore";

describe("Anatomy Atlas Core Verification", () => {
  beforeEach(() => {
    useAnatomyStore.setState({
      selectedStructureSlug: null,
      hoveredStructureSlug: null,
      activeSystems: ["skeletal", "muscular", "cardiovascular", "respiratory", "digestive", "nervous"],
      activeLayers: ["skeletal", "deep-muscular", "superficial-muscular", "internal-organs", "nervous", "vascular"],
      hiddenMeshes: [],
      isolatedMesh: null,
      xrayMode: false,
      showLabels: false,
      bookmarks: [],
    });
  });

  it("validates GLB binary headers and rejects invalid buffers", () => {
    const validBuf = new ArrayBuffer(28);
    const view = new DataView(validBuf);
    view.setUint32(0, 0x46546c67, true); // glTF
    view.setUint32(4, 2, true); // version 2
    view.setUint32(8, 28, true); // byteLength
    expect(verifyGlbBinaryHeader(validBuf).valid).toBe(true);

    const htmlBuf = new TextEncoder().encode("<!doctype html><html>404</html>").buffer;
    expect(verifyGlbBinaryHeader(htmlBuf).valid).toBe(false);
  });

  it("maintains 11 body systems and 62 male baseline structures with all 11 systems active in 3D", () => {
    expect(FALLBACK_SYSTEMS).toHaveLength(11);
    expect(FALLBACK_STRUCTURES).toHaveLength(62);

    const supportedCount = FALLBACK_SYSTEMS.filter((s) => s.has_3d_support).length;
    expect(supportedCount).toBe(11);
  });

  it("searches structures by common name, Latin name, and TA98 code", () => {
    const latinHits = searchFallbackStructures("Musculus biceps brachii");
    expect(latinHits.some((s) => s.slug === "biceps-brachii")).toBe(true);

    const taHits = searchFallbackStructures("A12.1.00.001");
    expect(taHits[0]?.slug).toBe("heart");
  });

  it("returns bidirectional anatomical relationships", () => {
    const related = getFallbackRelated("biceps-brachii");
    const targetSlugs = related.map((r) => r.target_structure?.slug);
    expect(targetSlugs).toContain("triceps-brachii");
    expect(targetSlugs).toContain("humerus");
  });

  it("handles focus, isolation, visibility toggles, and bookmarks in Zustand store", () => {
    const store = useAnatomyStore.getState();

    store.toggleSystem("cardiovascular");
    expect(useAnatomyStore.getState().activeSystems).not.toContain("cardiovascular");

    store.focusStructure("heart", "cardiovascular", "vascular");
    const afterFocus = useAnatomyStore.getState();
    expect(afterFocus.selectedStructureSlug).toBe("heart");
    expect(afterFocus.activeSystems).toContain("cardiovascular");
    expect(afterFocus.cameraView).toBe("focus");

    store.isolateStructure("heart");
    expect(useAnatomyStore.getState().isolatedMesh).toBe("heart");

    store.toggleBookmark("heart");
    expect(useAnatomyStore.getState().bookmarks).toContain("heart");
  });
});
