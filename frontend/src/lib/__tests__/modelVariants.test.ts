import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FEMALE_ACTIVE_SYSTEMS,
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  FEMALE_HRA_SLUGS,
  FEMALE_HRA_SYSTEMS,
  FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES,
  getSystemPreferredVariant,
  isStructureInVariant,
  MODEL_VARIANTS,
  normalizeModelVariant,
} from "../../data/modelVariants";
import { DEFAULT_ACTIVE_SYSTEMS, useAnatomyStore } from "../../store/useAnatomyStore";
import { buildExplorerLessonUrl } from "../explorerLinks";

describe("Phase 4.6C Dual Anatomical Model Variant Selection", () => {
  beforeEach(() => {
    localStorage.clear();
    useAnatomyStore.getState().setModelVariant("male");
  });

  it("normalizes variant parameters and preserves male as backward-compatible default", () => {
    expect(normalizeModelVariant(null)).toBe("male");
    expect(normalizeModelVariant("unknown")).toBe("male");
    expect(normalizeModelVariant("male")).toBe("male");
    expect(normalizeModelVariant("female_hra")).toBe("female_hra");
    expect(normalizeModelVariant("female")).toBe("female_hra");
    expect(useAnatomyStore.getState().modelVariant).toBe("male");
    expect(MODEL_VARIANTS.male.manifestUrl).toBe("/models/chunks/manifest.json");
    expect(MODEL_VARIANTS.female_hra.manifestUrl).toBe(
      "/models/chunks-female-hra/manifest.json"
    );
  });

  it("resets incompatible selection, isolation, pins, clipping, peel, and tours on variant switch while preserving overlapping structures", () => {
    const store = useAnatomyStore.getState();
    // Set up male-specific and overlapping state
    store.selectStructure("biceps-brachii");
    store.isolateStructure("biceps-brachii");
    store.togglePinStructure("biceps-brachii");
    store.togglePinStructure("heart");
    store.setPeelDepth(2);
    store.setClippingAxis("sagittal");
    store.startTour("cardiopulmonary-circulation", 1);

    // Switch to Female VH_F
    useAnatomyStore.getState().setModelVariant("female_hra");
    const afterFemale = useAnatomyStore.getState();

    expect(afterFemale.modelVariant).toBe("female_hra");
    expect(localStorage.getItem("anatomy-atlas-model-variant")).toBe("female_hra");
    expect(afterFemale.activeSystems).toEqual(DEFAULT_FEMALE_ACTIVE_SYSTEMS);
    expect(afterFemale.selectedStructureSlug).toBeNull(); // biceps-brachii pruned
    expect(afterFemale.isolatedMesh).toBeNull();
    expect(afterFemale.pinnedMeshes).toEqual(["heart"]); // overlapping structure preserved!
    expect(afterFemale.peelDepth).toBe(0);
    expect(afterFemale.clippingPlane.axis).toBe("none");
    expect(afterFemale.activeTourSlug).toBeNull();

    // Select female-only reproductive structure, then switch back to male
    afterFemale.selectStructure("uterus");
    useAnatomyStore.getState().setModelVariant("male");
    const afterMale = useAnatomyStore.getState();
    expect(afterMale.modelVariant).toBe("male");
    expect(afterMale.activeSystems).toEqual(DEFAULT_ACTIVE_SYSTEMS);
    expect(afterMale.selectedStructureSlug).toBeNull(); // uterus pruned on male
  });

  it("exposes verified female reproductive structure metadata and accurate variant membership", () => {
    expect(FEMALE_HRA_SLUGS.length).toBe(51);
    expect(isStructureInVariant("mammary-glands", "female_hra")).toBe(true);
    expect(isStructureInVariant("hypothalamus", "female_hra")).toBe(true);
    expect(isStructureInVariant("aorta", "female_hra")).toBe(true);
    expect(isStructureInVariant("renal-pelvis", "female_hra")).toBe(true);
    expect(isStructureInVariant("skin", "female_hra")).toBe(true);
    expect(isStructureInVariant("skin", "male")).toBe(false);
    expect(FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES.map((s) => s.slug)).toEqual([
      "uterus",
      "ovaries",
      "fallopian-tubes",
    ]);
    expect(isStructureInVariant("uterus", "female_hra")).toBe(true);
    expect(isStructureInVariant("uterus", "male")).toBe(false);
    expect(isStructureInVariant("biceps-brachii", "female_hra")).toBe(false);
    expect(isStructureInVariant("biceps-brachii", "male")).toBe(true);
    expect(isStructureInVariant("heart", "female_hra")).toBe(true);
    expect(isStructureInVariant("heart", "male")).toBe(true);

    // Lesson deep links for female reproductive structures automatically target female_hra
    const uterusUrl = buildExplorerLessonUrl({
      structureSlug: "uterus",
      lessonId: 23,
      returnTo: "/learning/female-pelvic-reproductive-anatomy/lessons/23",
    });
    expect(uterusUrl).toContain("modelVariant=female_hra");
    expect(uterusUrl).toContain("structure=uterus");

    // Male structures preserve backward-compatible default URL
    const bicepsUrl = buildExplorerLessonUrl({
      structureSlug: "biceps-brachii",
      lessonId: 1,
    });
    expect(bicepsUrl).not.toContain("modelVariant=female_hra");
  });

  it("supports Phase 4.9 expanded female fallback structures, preferred system variants, tour preservation, and female system isolation", () => {
    expect(FEMALE_EXPANSION_FALLBACK_STRUCTURES.length).toBe(16);
    expect(getSystemPreferredVariant("reproductive")).toBe("female_hra");
    expect(getSystemPreferredVariant("integumentary")).toBe("female_hra");
    expect(getSystemPreferredVariant("muscular")).toBe("male");
    expect(getSystemPreferredVariant("endocrine")).toBeNull();
    expect(getSystemPreferredVariant("cardiovascular")).toBeNull();

    const store = useAnatomyStore.getState();
    store.startTour("female-pelvic-reproductive", 1);
    store.setModelVariant("female_hra", { preserveTour: true });
    const withPreservedTour = useAnatomyStore.getState();
    expect(withPreservedTour.modelVariant).toBe("female_hra");
    expect(withPreservedTour.activeTourSlug).toBe("female-pelvic-reproductive");
    expect(withPreservedTour.activeTourStepIndex).toBe(1);

    withPreservedTour.toggleSystem("reproductive");
    withPreservedTour.activateAllSupportedSystems();
    expect(useAnatomyStore.getState().activeSystems).toEqual([...FEMALE_HRA_SYSTEMS]);
  });
});
