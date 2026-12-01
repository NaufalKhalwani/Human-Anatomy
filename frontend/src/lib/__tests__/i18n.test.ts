import { describe, expect, it, beforeEach } from "vitest";
import {
  EN_TRANSLATIONS,
  ID_TRANSLATIONS,
  translate,
  type TranslationKey,
} from "../../i18n/translations";
import {
  ID_GUIDED_TOURS,
  ID_STRUCTURE_NAMES,
  ID_SYSTEM_TRANSLATIONS,
  localizeGuidedTour,
  localizeStructure,
  localizeSystem,
} from "../../i18n/contentTranslations";
import { FALLBACK_STRUCTURES, FALLBACK_SYSTEMS } from "../../data/anatomyCatalog";
import { GUIDED_TOURS } from "../../data/guidedTours";
import { useLanguageStore } from "../../store/useLanguageStore";

describe("Phase 4.4 Bilingual Internationalization (EN / ID)", () => {
  beforeEach(() => {
    localStorage.clear();
    useLanguageStore.getState().setLanguage("en");
  });

  it("maintains 100% key parity and non-empty strings between EN and ID bundles", () => {
    const enKeys = Object.keys(EN_TRANSLATIONS).sort();
    const idKeys = Object.keys(ID_TRANSLATIONS).sort();
    expect(idKeys).toEqual(enKeys);

    for (const key of enKeys as TranslationKey[]) {
      expect(EN_TRANSLATIONS[key].trim().length).toBeGreaterThan(0);
      expect(ID_TRANSLATIONS[key].trim().length).toBeGreaterThan(0);
    }

    // Verify parameter interpolation & fallback behavior
    expect(translate("en", "tours.stepOf", { current: 2, total: 5 })).toBe("Step 2 / 5");
    expect(translate("id", "tours.stepOf", { current: 2, total: 5 })).toBe("Langkah 2 / 5");
  });

  it("covers all 11 systems, all 62 verified structures, and all 4 guided tours while preserving Latin & TA98", () => {
    for (const sys of FALLBACK_SYSTEMS) {
      expect(ID_SYSTEM_TRANSLATIONS[sys.slug]).toBeDefined();
      const loc = localizeSystem(sys, "id");
      expect(loc.name.length).toBeGreaterThan(0);
      expect(loc.latin_name).toBe(sys.latin_name);
    }

    for (const st of FALLBACK_STRUCTURES) {
      expect(ID_STRUCTURE_NAMES[st.slug]).toBeDefined();
      const loc = localizeStructure(st, "id");
      expect(loc.name).toBe(ID_STRUCTURE_NAMES[st.slug]);
      expect(loc.latin_name).toBe(st.latin_name);
      expect(loc.ta98_code).toBe(st.ta98_code);
    }

    for (const tour of GUIDED_TOURS) {
      expect(ID_GUIDED_TOURS[tour.slug]).toBeDefined();
      const locTour = localizeGuidedTour(tour, "id");
      expect(locTour.title).not.toBe(tour.title);
      for (const step of locTour.steps) {
        expect(step.title.length).toBeGreaterThan(0);
        expect(step.narration.length).toBeGreaterThan(0);
      }
    }
  });

  it("persists language preference to localStorage and syncs from user preference", () => {
    useLanguageStore.getState().setLanguage("id");
    expect(useLanguageStore.getState().language).toBe("id");
    expect(localStorage.getItem("anatomy-atlas-language")).toBe("id");

    useLanguageStore.getState().syncFromUserPreference("en-US");
    expect(useLanguageStore.getState().language).toBe("en");
    expect(localStorage.getItem("anatomy-atlas-language")).toBe("en");
  });
});
