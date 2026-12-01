import { beforeEach, describe, expect, it } from "vitest";
import {
  ALL_LAYERS,
  MAX_PINNED_STRUCTURES,
  PEEL_DEPTH_LAYERS,
  useAnatomyStore,
} from "../../store/useAnatomyStore";

describe("Phase 4.1 Advanced Spatial Explorer Store", () => {
  beforeEach(() => {
    const s = useAnatomyStore.getState();
    s.resetVisibility();
    s.clearPinnedStructures();
    s.selectStructure(null);
  });

  it("manages sagittal, coronal, and axial clipping planes with offset and invert", () => {
    const store = useAnatomyStore.getState();
    store.setClippingAxis("sagittal");
    expect(useAnatomyStore.getState().clippingPlane).toEqual({
      axis: "sagittal",
      offset: 0,
      inverted: false,
    });

    store.setClippingOffset(0.18);
    store.toggleClippingInvert();
    expect(useAnatomyStore.getState().clippingPlane).toEqual({
      axis: "sagittal",
      offset: 0.18,
      inverted: true,
    });

    store.setClippingAxis("axial");
    expect(useAnatomyStore.getState().clippingPlane).toEqual({
      axis: "axial",
      offset: 1.05,
      inverted: false,
    });

    store.resetClipping();
    expect(useAnatomyStore.getState().clippingPlane.axis).toBe("none");
  });

  it("reversibly peels anatomical layers from depth 0 to 3 and back to 0", () => {
    const store = useAnatomyStore.getState();
    store.setPeelDepth(1);
    expect(useAnatomyStore.getState().peelDepth).toBe(1);
    expect(useAnatomyStore.getState().activeLayers).not.toContain("superficial-muscular");

    store.setPeelDepth(2);
    expect(useAnatomyStore.getState().activeLayers).not.toContain("deep-muscular");
    expect(useAnatomyStore.getState().activeLayers).toContain("internal-organs");

    store.setPeelDepth(3);
    expect(useAnatomyStore.getState().activeLayers).toEqual(PEEL_DEPTH_LAYERS[3]);

    // Fully reversible back to 0
    store.setPeelDepth(0);
    expect(useAnatomyStore.getState().peelDepth).toBe(0);
    expect(useAnatomyStore.getState().activeLayers).toEqual(ALL_LAYERS);
  });

  it("supports multi-pin anatomical comparison up to max limit and clean exit", () => {
    const store = useAnatomyStore.getState();
    const slugs = ["biceps-brachii", "triceps-brachii", "humerus", "clavicle", "scapula"];
    for (const slug of slugs) {
      store.togglePinStructure(slug);
    }
    expect(useAnatomyStore.getState().pinnedMeshes).toHaveLength(MAX_PINNED_STRUCTURES);
    expect(useAnatomyStore.getState().pinnedMeshes).not.toContain("scapula");

    store.toggleComparePinnedOnly();
    expect(useAnatomyStore.getState().comparePinnedOnly).toBe(true);

    // Unpinning one keeps compare mode active
    store.togglePinStructure("clavicle");
    expect(useAnatomyStore.getState().pinnedMeshes).toHaveLength(3);
    expect(useAnatomyStore.getState().comparePinnedOnly).toBe(true);

    // Clearing pins exits compare mode automatically
    store.clearPinnedStructures();
    expect(useAnatomyStore.getState().pinnedMeshes).toHaveLength(0);
    expect(useAnatomyStore.getState().comparePinnedOnly).toBe(false);
  });
});
