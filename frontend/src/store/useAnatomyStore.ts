import { create } from "zustand";
import {
  DEFAULT_FEMALE_ACTIVE_SYSTEMS,
  FEMALE_HRA_SYSTEMS,
  isStructureInVariant,
  normalizeModelVariant,
  type ModelVariantId,
} from "../data/modelVariants";
import type {
  CameraView,
  ClippingAxis,
  ClippingPlaneState,
  KnowledgeLevel,
  LayerId,
  ModelValidationSummary,
} from "../types/anatomy";

export const DEFAULT_ACTIVE_SYSTEMS = [
  "skeletal",
  "muscular",
  "cardiovascular",
  "respiratory",
  "digestive",
  "nervous",
  "urinary",
  "lymphatic",
  "endocrine",
];

export const ALL_LAYERS: LayerId[] = [
  "skeletal",
  "deep-muscular",
  "superficial-muscular",
  "internal-organs",
  "nervous",
  "vascular",
];

const THEME_STORAGE_KEY = "anatomy-atlas-theme";
const BOOKMARKS_STORAGE_KEY = "anatomy-atlas-bookmarks";
const MODEL_VARIANT_STORAGE_KEY = "anatomy-atlas-model-variant";

function readInitialModelVariant(): ModelVariantId {
  try {
    return normalizeModelVariant(localStorage.getItem(MODEL_VARIANT_STORAGE_KEY));
  } catch {
    return "male";
  }
}

function readInitialTheme(): "dark" | "light" {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage errors in restricted environments
  }
  return "light";
}

function readInitialBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const PEEL_DEPTH_LAYERS: Record<number, LayerId[]> = {
  0: [...ALL_LAYERS],
  1: ["skeletal", "deep-muscular", "internal-organs", "nervous", "vascular"],
  2: ["skeletal", "internal-organs", "nervous", "vascular"],
  3: ["skeletal", "nervous"],
};

export const CLIPPING_DEFAULT_OFFSETS: Record<ClippingAxis, number> = {
  none: 0,
  sagittal: 0,
  coronal: 0,
  axial: 1.05,
};

export const MAX_PINNED_STRUCTURES = 4;

export interface AnatomyStoreState {
  selectedStructureSlug: string | null;
  hoveredStructureSlug: string | null;
  activeSystems: string[];
  activeLayers: LayerId[];
  hiddenMeshes: string[];
  isolatedMesh: string | null;
  pinnedMeshes: string[];
  comparePinnedOnly: boolean;
  peelDepth: number;
  clippingPlane: ClippingPlaneState;
  lodMode: "auto" | "desktop" | "mobile";
  modelVariant: ModelVariantId;
  activeTourSlug: string | null;
  activeTourStepIndex: number;
  tourAutoPlaying: boolean;
  xrayMode: boolean;
  showLabels: boolean;
  cameraView: CameraView;
  cameraTrigger: number;
  knowledgeLevel: KnowledgeLevel;
  theme: "dark" | "light";
  bookmarks: string[];
  modelValidationReport: ModelValidationSummary | null;
  modelLoadError: string | null;

  selectStructure: (slug: string | null) => void;
  setHoveredStructure: (slug: string | null) => void;
  ensureStructureVisible: (slug: string, systemSlug: string, layer?: string) => void;
  toggleSystem: (slug: string) => void;
  setOnlySystem: (slug: string) => void;
  activateAllSupportedSystems: () => void;
  toggleLayer: (layer: LayerId) => void;
  applyLayerPreset: (layers: LayerId[]) => void;
  setPeelDepth: (depth: number) => void;
  toggleMeshVisibility: (slug: string) => void;
  isolateStructure: (slug: string) => void;
  clearIsolation: () => void;
  togglePinStructure: (slug: string) => void;
  clearPinnedStructures: () => void;
  toggleComparePinnedOnly: () => void;
  setClippingAxis: (axis: ClippingAxis) => void;
  setClippingOffset: (offset: number) => void;
  toggleClippingInvert: () => void;
  resetClipping: () => void;
  setLodMode: (mode: "auto" | "desktop" | "mobile") => void;
  setModelVariant: (variant: ModelVariantId, options?: { preserveTour?: boolean }) => void;
  startTour: (tourSlug: string, stepIndex?: number) => void;
  setTourStepIndex: (stepIndex: number) => void;
  setTourAutoPlaying: (playing: boolean) => void;
  exitTour: () => void;
  resetVisibility: () => void;
  setCameraView: (view: CameraView) => void;
  focusStructure: (slug: string, systemSlug?: string, layer?: string) => void;
  toggleXrayMode: () => void;
  toggleLabels: () => void;
  setKnowledgeLevel: (level: KnowledgeLevel) => void;
  toggleBookmark: (slug: string) => void;
  setBookmarks: (slugs: string[]) => void;
  toggleTheme: () => void;
  setModelValidationReport: (report: ModelValidationSummary) => void;
  setModelLoadError: (err: string | null) => void;
}

const INITIAL_MODEL_VARIANT = readInitialModelVariant();

export const useAnatomyStore = create<AnatomyStoreState>((set) => ({
  selectedStructureSlug: null,
  hoveredStructureSlug: null,
  activeSystems:
    INITIAL_MODEL_VARIANT === "female_hra"
      ? [...DEFAULT_FEMALE_ACTIVE_SYSTEMS]
      : [...DEFAULT_ACTIVE_SYSTEMS],
  activeLayers: [...ALL_LAYERS],
  hiddenMeshes: [],
  isolatedMesh: null,
  pinnedMeshes: [],
  comparePinnedOnly: false,
  peelDepth: 0,
  clippingPlane: { axis: "none", offset: 0, inverted: false },
  lodMode: "auto",
  modelVariant: INITIAL_MODEL_VARIANT,
  activeTourSlug: null,
  activeTourStepIndex: 0,
  tourAutoPlaying: false,
  xrayMode: false,
  showLabels: false,
  cameraView: "reset",
  cameraTrigger: 0,
  knowledgeLevel: "intermediate",
  theme: readInitialTheme(),
  bookmarks: readInitialBookmarks(),
  modelValidationReport: null,
  modelLoadError: null,

  selectStructure: (slug) => set({ selectedStructureSlug: slug }),

  setHoveredStructure: (slug) => set({ hoveredStructureSlug: slug }),

  ensureStructureVisible: (slug, systemSlug, layer) =>
    set((state) => {
      const activeSystems = state.activeSystems.includes(systemSlug)
        ? state.activeSystems
        : [...state.activeSystems, systemSlug];
      const activeLayers =
        layer && ALL_LAYERS.includes(layer as LayerId) && !state.activeLayers.includes(layer as LayerId)
          ? [...state.activeLayers, layer as LayerId]
          : state.activeLayers;
      const hiddenMeshes = state.hiddenMeshes.filter((m) => m !== slug);
      const isolatedMesh = state.isolatedMesh && state.isolatedMesh !== slug ? null : state.isolatedMesh;

      return { activeSystems, activeLayers, hiddenMeshes, isolatedMesh };
    }),

  toggleSystem: (slug) =>
    set((state) => ({
      isolatedMesh: null,
      activeSystems: state.activeSystems.includes(slug)
        ? state.activeSystems.filter((s) => s !== slug)
        : [...state.activeSystems, slug],
    })),

  setOnlySystem: (slug) =>
    set({
      activeSystems: [slug],
      activeLayers: [...ALL_LAYERS],
      hiddenMeshes: [],
      isolatedMesh: null,
    }),

  activateAllSupportedSystems: () =>
    set((state) => ({
      activeSystems:
        state.modelVariant === "female_hra"
          ? [...FEMALE_HRA_SYSTEMS]
          : [...DEFAULT_ACTIVE_SYSTEMS],
      activeLayers: [...ALL_LAYERS],
      hiddenMeshes: [],
      isolatedMesh: null,
    })),

  toggleLayer: (layer) =>
    set((state) => ({
      isolatedMesh: null,
      activeLayers: state.activeLayers.includes(layer)
        ? state.activeLayers.filter((l) => l !== layer)
        : [...state.activeLayers, layer],
    })),

  applyLayerPreset: (layers) =>
    set({
      activeLayers: [...layers],
      isolatedMesh: null,
      comparePinnedOnly: false,
      hiddenMeshes: [],
    }),

  setPeelDepth: (depth) => {
    const clamped = Math.max(0, Math.min(3, Math.round(depth)));
    set({
      peelDepth: clamped,
      activeLayers: [...(PEEL_DEPTH_LAYERS[clamped] ?? ALL_LAYERS)],
      isolatedMesh: null,
      comparePinnedOnly: false,
      hiddenMeshes: [],
    });
  },

  toggleMeshVisibility: (slug) =>
    set((state) => ({
      hiddenMeshes: state.hiddenMeshes.includes(slug)
        ? state.hiddenMeshes.filter((m) => m !== slug)
        : [...state.hiddenMeshes, slug],
    })),

  isolateStructure: (slug) =>
    set((state) => ({
      isolatedMesh: state.isolatedMesh === slug ? null : slug,
      comparePinnedOnly: false,
      hiddenMeshes: state.hiddenMeshes.filter((m) => m !== slug),
    })),

  clearIsolation: () => set({ isolatedMesh: null }),

  togglePinStructure: (slug) =>
    set((state) => {
      if (state.pinnedMeshes.includes(slug)) {
        const next = state.pinnedMeshes.filter((m) => m !== slug);
        return {
          pinnedMeshes: next,
          comparePinnedOnly: next.length === 0 ? false : state.comparePinnedOnly,
        };
      }
      if (state.pinnedMeshes.length >= MAX_PINNED_STRUCTURES) {
        return state;
      }
      return {
        pinnedMeshes: [...state.pinnedMeshes, slug],
        hiddenMeshes: state.hiddenMeshes.filter((m) => m !== slug),
      };
    }),

  clearPinnedStructures: () => set({ pinnedMeshes: [], comparePinnedOnly: false }),

  toggleComparePinnedOnly: () =>
    set((state) => {
      if (state.pinnedMeshes.length === 0) {
        return { comparePinnedOnly: false };
      }
      const next = !state.comparePinnedOnly;
      return {
        comparePinnedOnly: next,
        isolatedMesh: next ? null : state.isolatedMesh,
      };
    }),

  setClippingAxis: (axis) =>
    set({
      clippingPlane: {
        axis,
        offset: CLIPPING_DEFAULT_OFFSETS[axis],
        inverted: false,
      },
    }),

  setClippingOffset: (offset) =>
    set((state) => ({
      clippingPlane: { ...state.clippingPlane, offset },
    })),

  toggleClippingInvert: () =>
    set((state) => ({
      clippingPlane: { ...state.clippingPlane, inverted: !state.clippingPlane.inverted },
    })),

  resetClipping: () =>
    set({
      clippingPlane: { axis: "none", offset: 0, inverted: false },
    }),

  setLodMode: (mode) => set({ lodMode: mode }),

  setModelVariant: (variant, options) =>
    set((state) => {
      const normalized = normalizeModelVariant(variant);
      try {
        localStorage.setItem(MODEL_VARIANT_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage restrictions
      }
      const nextSystems =
        normalized === "female_hra"
          ? [...DEFAULT_FEMALE_ACTIVE_SYSTEMS]
          : [...DEFAULT_ACTIVE_SYSTEMS];
      const nextSelected =
        state.selectedStructureSlug && isStructureInVariant(state.selectedStructureSlug, normalized)
          ? state.selectedStructureSlug
          : null;
      const nextIsolated =
        state.isolatedMesh && isStructureInVariant(state.isolatedMesh, normalized)
          ? state.isolatedMesh
          : null;
      const nextPinned = state.pinnedMeshes.filter((slug) =>
        isStructureInVariant(slug, normalized)
      );
      const nextHidden = state.hiddenMeshes.filter((slug) =>
        isStructureInVariant(slug, normalized)
      );

      return {
        modelVariant: normalized,
        activeSystems: nextSystems,
        activeLayers: [...ALL_LAYERS],
        selectedStructureSlug: nextSelected,
        hoveredStructureSlug: null,
        isolatedMesh: nextIsolated,
        pinnedMeshes: nextPinned,
        comparePinnedOnly: nextPinned.length > 0 ? state.comparePinnedOnly : false,
        hiddenMeshes: nextHidden,
        peelDepth: 0,
        clippingPlane: { axis: "none", offset: 0, inverted: false },
        activeTourSlug: options?.preserveTour ? state.activeTourSlug : null,
        activeTourStepIndex: options?.preserveTour ? state.activeTourStepIndex : 0,
        tourAutoPlaying: options?.preserveTour ? state.tourAutoPlaying : false,
        xrayMode: false,
        cameraView: "reset",
        cameraTrigger: state.cameraTrigger + 1,
        modelLoadError: null,
      };
    }),

  startTour: (tourSlug, stepIndex = 0) =>
    set({
      activeTourSlug: tourSlug,
      activeTourStepIndex: Math.max(0, stepIndex),
      tourAutoPlaying: false,
    }),

  setTourStepIndex: (stepIndex) =>
    set({
      activeTourStepIndex: Math.max(0, stepIndex),
    }),

  setTourAutoPlaying: (playing) => set({ tourAutoPlaying: playing }),

  exitTour: () =>
    set({
      activeTourSlug: null,
      activeTourStepIndex: 0,
      tourAutoPlaying: false,
      isolatedMesh: null,
      xrayMode: false,
    }),

  resetVisibility: () =>
    set((state) => ({
      activeSystems:
        state.modelVariant === "female_hra"
          ? [...DEFAULT_FEMALE_ACTIVE_SYSTEMS]
          : [...DEFAULT_ACTIVE_SYSTEMS],
      activeLayers: [...ALL_LAYERS],
      hiddenMeshes: [],
      isolatedMesh: null,
      comparePinnedOnly: false,
      peelDepth: 0,
      clippingPlane: { axis: "none", offset: 0, inverted: false },
      xrayMode: false,
    })),

  setCameraView: (view) =>
    set((state) => ({
      cameraView: view,
      cameraTrigger: state.cameraTrigger + 1,
    })),

  focusStructure: (slug, systemSlug, layer) =>
    set((state) => {
      const activeSystems =
        systemSlug && !state.activeSystems.includes(systemSlug)
          ? [...state.activeSystems, systemSlug]
          : state.activeSystems;
      const activeLayers =
        layer && ALL_LAYERS.includes(layer as LayerId) && !state.activeLayers.includes(layer as LayerId)
          ? [...state.activeLayers, layer as LayerId]
          : state.activeLayers;

      return {
        selectedStructureSlug: slug,
        activeSystems,
        activeLayers,
        hiddenMeshes: state.hiddenMeshes.filter((m) => m !== slug),
        isolatedMesh: state.isolatedMesh && state.isolatedMesh !== slug ? null : state.isolatedMesh,
        cameraView: "focus",
        cameraTrigger: state.cameraTrigger + 1,
      };
    }),

  toggleXrayMode: () => set((state) => ({ xrayMode: !state.xrayMode })),

  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),

  setKnowledgeLevel: (level) => set({ knowledgeLevel: level }),

  toggleBookmark: (slug) =>
    set((state) => {
      const next = state.bookmarks.includes(slug)
        ? state.bookmarks.filter((b) => b !== slug)
        : [...state.bookmarks, slug];
      try {
        localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return { bookmarks: next };
    }),

  setBookmarks: (slugs) => {
    const unique = [...new Set(slugs)];
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // Ignore storage quota issues
    }
    set({ bookmarks: unique });
  },

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
        document.documentElement.setAttribute("data-theme", next);
      } catch {
        // Ignore DOM/storage issues in tests
      }
      return { theme: next };
    }),

  setModelValidationReport: (report) => set({ modelValidationReport: report, modelLoadError: null }),

  setModelLoadError: (err) => set({ modelLoadError: err }),
}));
