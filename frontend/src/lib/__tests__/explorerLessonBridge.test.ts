import { beforeEach, describe, expect, it } from "vitest";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import {
  buildExplorerLessonUrl,
  parseExplorerParams,
  sanitizeReturnTo,
} from "../explorerLinks";
import { useAnatomyStore } from "../../store/useAnatomyStore";

describe("Phase 3.2 Explorer Lesson Bridge", () => {
  beforeEach(() => {
    useAnatomyStore.getState().resetVisibility();
    useAnatomyStore.getState().selectStructure(null);
  });

  it("sanitizes returnTo paths and rejects unsafe external redirects", () => {
    expect(sanitizeReturnTo("/learning/skeletal-foundations/lessons/1")).toBe(
      "/learning/skeletal-foundations/lessons/1"
    );
    expect(sanitizeReturnTo("https://evil.example/phish")).toBeNull();
    expect(sanitizeReturnTo("//evil.example/path")).toBeNull();
    expect(sanitizeReturnTo("javascript:alert(1)")).toBeNull();
    expect(sanitizeReturnTo("/\\evil")).toBeNull();
    expect(sanitizeReturnTo("")).toBeNull();
    expect(sanitizeReturnTo(null)).toBeNull();
  });

  it("builds and round-trip parses explorer lesson deep links accurately", () => {
    const url = buildExplorerLessonUrl({
      structureSlug: "heart",
      lessonId: 13,
      returnTo: "/learning/cardiopulmonary-neuro/lessons/13",
    });

    expect(url).toContain("/explorer?");
    const qs = new URLSearchParams(url.split("?")[1]);
    const parsed = parseExplorerParams(qs);

    expect(parsed.structureSlug).toBe("heart");
    expect(parsed.lessonId).toBe("13");
    expect(parsed.returnTo).toBe("/learning/cardiopulmonary-neuro/lessons/13");
    expect(parsed.systemSlug).toBeNull();
  });

  it("ignores non-numeric lessonId values and strips unsafe returnTo on parse", () => {
    const qs = new URLSearchParams(
      "structure=skull&lessonId=abc&returnTo=https://malicious.site"
    );
    const parsed = parseExplorerParams(qs);
    expect(parsed.structureSlug).toBe("skull");
    expect(parsed.lessonId).toBeNull();
    expect(parsed.returnTo).toBeNull();
  });

  it("focuses every verified BodyParts3D structure and ensures hidden meshes become visible", () => {
    const verified = FALLBACK_STRUCTURES.filter((s) => s.has_3d_mesh);
    expect(verified).toHaveLength(62);

    for (const st of verified) {
      const store = useAnatomyStore.getState();
      // Hide structure and isolate a different one to ensure focusStructure restores visibility
      store.toggleMeshVisibility(st.slug);
      store.isolateStructure(st.slug === "heart" ? "skull" : "heart");

      const url = buildExplorerLessonUrl({
        structureSlug: st.slug,
        lessonId: 1,
        returnTo: "/learning/skeletal-foundations/lessons/1",
      });
      const parsed = parseExplorerParams(new URLSearchParams(url.split("?")[1]));
      expect(parsed.structureSlug).toBe(st.slug);

      useAnatomyStore.getState().focusStructure(st.slug, st.system?.slug, st.layer);
      const after = useAnatomyStore.getState();
      expect(after.selectedStructureSlug).toBe(st.slug);
      expect(after.cameraView).toBe("focus");
      expect(after.hiddenMeshes).not.toContain(st.slug);
      expect(after.isolatedMesh).toBeNull();
      if (st.system?.slug) {
        expect(after.activeSystems).toContain(st.system.slug);
      }
    }
  });
});
