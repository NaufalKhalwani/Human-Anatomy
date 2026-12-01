import { beforeEach, describe, expect, it } from "vitest";
import { isStructureInVariant } from "../../data/modelVariants";
import { GUIDED_TOURS, getGuidedTourBySlug } from "../../data/guidedTours";
import { useAnatomyStore } from "../../store/useAnatomyStore";

describe("Phase 4.3 & 4.8 Guided 3D Anatomical Tours", () => {
  beforeEach(() => {
    const s = useAnatomyStore.getState();
    s.exitTour();
    s.setModelVariant("male");
    s.resetVisibility();
    s.selectStructure(null);
  });

  it("grounds every tour step strictly in verified variant structure slugs", () => {
    expect(GUIDED_TOURS.length).toBe(6);
    expect(getGuidedTourBySlug("female-pelvic-reproductive")?.modelVariant).toBe("female_hra");
    expect(getGuidedTourBySlug("female-neuroendocrine-vascular")?.modelVariant).toBe("female_hra");

    for (const tour of GUIDED_TOURS) {
      expect(tour.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of tour.steps) {
        expect(isStructureInVariant(step.structureSlug, tour.modelVariant)).toBe(true);
        expect(step.requiredSystems.length).toBeGreaterThan(0);
        expect(step.narration.trim().length).toBeGreaterThan(20);
      }
    }
  });

  it("manages tour start, step navigation, play/pause, and clean exit in Zustand store", () => {
    const tour = getGuidedTourBySlug("cardiopulmonary-circulation");
    expect(tour).not.toBeNull();

    const store = useAnatomyStore.getState();
    store.startTour(tour!.slug, 0);
    expect(useAnatomyStore.getState().activeTourSlug).toBe(tour!.slug);
    expect(useAnatomyStore.getState().activeTourStepIndex).toBe(0);
    expect(useAnatomyStore.getState().tourAutoPlaying).toBe(false);

    store.setTourAutoPlaying(true);
    expect(useAnatomyStore.getState().tourAutoPlaying).toBe(true);

    store.setTourStepIndex(2);
    expect(useAnatomyStore.getState().activeTourStepIndex).toBe(2);

    store.exitTour();
    const after = useAnatomyStore.getState();
    expect(after.activeTourSlug).toBeNull();
    expect(after.activeTourStepIndex).toBe(0);
    expect(after.tourAutoPlaying).toBe(false);
    expect(after.isolatedMesh).toBeNull();
  });
});
