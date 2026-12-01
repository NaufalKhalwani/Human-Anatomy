import { FlipHorizontal2, Layers, Pin, Scissors, X } from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import { ID_STRUCTURE_NAMES } from "../../i18n/contentTranslations";
import { MAX_PINNED_STRUCTURES, useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";
import type { ClippingAxis } from "../../types/anatomy";

const STRUCTURE_NAME_MAP = new Map(FALLBACK_STRUCTURES.map((s) => [s.slug, s.name]));

const CLIP_RANGES: Record<Exclude<ClippingAxis, "none">, { min: number; max: number; step: number }> = {
  sagittal: { min: -0.42, max: 0.42, step: 0.01 },
  coronal: { min: -0.28, max: 0.28, step: 0.01 },
  axial: { min: 0.05, max: 1.78, step: 0.01 },
};

const PEEL_LABELS = [
  "Full Body (All Layers)",
  "Peel Superficial Muscles",
  "Deep Viscera & Skeleton",
  "Skeletal & CNS Core",
];

interface SpatialToolsPanelProps {
  onClose: () => void;
}

export function SpatialToolsPanel({ onClose }: SpatialToolsPanelProps) {
  const clippingPlane = useAnatomyStore((s) => s.clippingPlane);
  const peelDepth = useAnatomyStore((s) => s.peelDepth);
  const pinnedMeshes = useAnatomyStore((s) => s.pinnedMeshes);
  const comparePinnedOnly = useAnatomyStore((s) => s.comparePinnedOnly);
  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);

  const setClippingAxis = useAnatomyStore((s) => s.setClippingAxis);
  const setClippingOffset = useAnatomyStore((s) => s.setClippingOffset);
  const toggleClippingInvert = useAnatomyStore((s) => s.toggleClippingInvert);
  const setPeelDepth = useAnatomyStore((s) => s.setPeelDepth);
  const togglePinStructure = useAnatomyStore((s) => s.togglePinStructure);
  const clearPinnedStructures = useAnatomyStore((s) => s.clearPinnedStructures);
  const toggleComparePinnedOnly = useAnatomyStore((s) => s.toggleComparePinnedOnly);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const { language, t } = useI18n();

  const getStructureName = (slug: string) =>
    language === "id" && ID_STRUCTURE_NAMES[slug]
      ? ID_STRUCTURE_NAMES[slug]
      : STRUCTURE_NAME_MAP.get(slug) ?? slug;

  const activeRange =
    clippingPlane.axis !== "none" ? CLIP_RANGES[clippingPlane.axis] : null;

  return (
    <div
      data-testid="spatial-tools-panel"
      role="region"
      aria-label={t("spatial.title")}
      className="pointer-events-auto w-[min(92vw,340px)] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-3.5 shadow-[var(--shadow-md)] space-y-3.5"
    >
      <div className="flex items-center justify-between border-b border-[var(--divider)] pb-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          {t("spatial.title")}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 1. Cross-Section Clipping Planes */}
      <div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Scissors className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            {t("spatial.clippingPlane")}
          </span>
          {clippingPlane.axis !== "none" && (
            <button
              type="button"
              data-testid="clip-invert-btn"
              onClick={toggleClippingInvert}
              className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <FlipHorizontal2 className="h-3 w-3" aria-hidden="true" />
              {t("spatial.invert")}
            </button>
          )}
        </div>

        <div className="mt-1.5 grid grid-cols-4 gap-1" role="group" aria-label={t("spatial.clippingPlane")}>
          {(["none", "sagittal", "coronal", "axial"] as const).map((axis) => (
            <button
              key={axis}
              type="button"
              data-testid={`clip-axis-${axis}`}
              onClick={() => setClippingAxis(axis)}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                clippingPlane.axis === axis
                  ? "bg-[var(--accent)] text-[var(--text-inverse)]"
                  : "border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t(`spatial.axis.${axis}`)}
            </button>
          ))}
        </div>

        {activeRange && (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="range"
              aria-label="Clipping plane position"
              data-testid="clip-offset-slider"
              min={activeRange.min}
              max={activeRange.max}
              step={activeRange.step}
              value={clippingPlane.offset}
              onChange={(e) => setClippingOffset(Number(e.target.value))}
              className="h-1.5 flex-1 accent-[var(--accent)]"
            />
            <span className="font-mono-tech w-12 text-right text-[10px] text-[var(--text-muted)]">
              {clippingPlane.offset.toFixed(2)}m
            </span>
          </div>
        )}
      </div>

      {/* 2. Reversible Peel-Layer Slider */}
      <div className="border-t border-[var(--divider)] pt-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Layers className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Anatomical Peel Depth
          </span>
          <span
            data-testid="peel-depth-label"
            className="text-[10px] font-medium text-[var(--accent)]"
          >
            {PEEL_LABELS[peelDepth] ?? PEEL_LABELS[0]}
          </span>
        </div>
        <input
          type="range"
          aria-label="Anatomical peel layer depth"
          data-testid="peel-layer-slider"
          min={0}
          max={3}
          step={1}
          value={peelDepth}
          onChange={(e) => setPeelDepth(Number(e.target.value))}
          className="mt-1.5 h-1.5 w-full accent-[var(--accent)]"
        />
      </div>

      {/* 3. Multi-Pin Anatomical Comparison */}
      <div className="border-t border-[var(--divider)] pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
            <Pin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            Multi-Pin Compare ({pinnedMeshes.length}/{MAX_PINNED_STRUCTURES})
          </span>
          {pinnedMeshes.length > 0 && (
            <button
              type="button"
              data-testid="clear-pins-btn"
              onClick={clearPinnedStructures}
              className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
            >
              Clear All
            </button>
          )}
        </div>

        {pinnedMeshes.length === 0 ? (
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Select a 3D structure and click <strong>Pin</strong> on the toolbar to compare up to{" "}
            {MAX_PINNED_STRUCTURES} structures side by side.
          </p>
        ) : (
          <>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {pinnedMeshes.map((slug) => (
                <span
                  key={slug}
                  data-testid={`pinned-chip-${slug}`}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-primary)]"
                >
                  <button
                    type="button"
                    onClick={() => focusStructure(slug)}
                    className="hover:text-[var(--accent)]"
                  >
                    {getStructureName(slug)}
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinStructure(slug)}
                    aria-label={`Unpin ${slug}`}
                    className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <button
              type="button"
              data-testid="compare-pinned-only-btn"
              onClick={toggleComparePinnedOnly}
              className={`mt-2 w-full rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                comparePinnedOnly
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                  : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]"
              }`}
            >
              {comparePinnedOnly ? t("explorer.exitIsolate") : t("spatial.comparePinned")}
            </button>
          </>
        )}

        {selectedSlug && !pinnedMeshes.includes(selectedSlug) && pinnedMeshes.length < MAX_PINNED_STRUCTURES && (
          <button
            type="button"
            data-testid="pin-selected-in-panel-btn"
            onClick={() => togglePinStructure(selectedSlug)}
            className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            + {t("spatial.pinSelected")}: {getStructureName(selectedSlug)}
          </button>
        )}
      </div>
    </div>
  );
}
