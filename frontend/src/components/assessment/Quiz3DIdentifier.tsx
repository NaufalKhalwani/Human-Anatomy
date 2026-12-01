import { useEffect, useMemo } from "react";
import { RotateCcw, ScanEye, X } from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import {
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  isStructureInVariant,
  type ModelVariantId,
} from "../../data/modelVariants";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { AnatomyCanvas } from "../viewer/AnatomyCanvas";

interface Quiz3DIdentifierProps {
  selectedSlug: string;
  onSelectSlug: (slug: string) => void;
  preferredVariant?: ModelVariantId;
}

const ALL_3D_STRUCTURES = [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES]
  .filter((s) => s.has_3d_mesh)
  .sort((a, b) => a.name.localeCompare(b.name));

export function Quiz3DIdentifier({
  selectedSlug,
  onSelectSlug,
  preferredVariant = "male",
}: Quiz3DIdentifierProps) {
  const storeSelectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const xrayMode = useAnatomyStore((s) => s.xrayMode);
  const showLabels = useAnatomyStore((s) => s.showLabels);
  const selectStructure = useAnatomyStore((s) => s.selectStructure);
  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);
  const setCameraView = useAnatomyStore((s) => s.setCameraView);
  const toggleXrayMode = useAnatomyStore((s) => s.toggleXrayMode);
  const toggleLabels = useAnatomyStore((s) => s.toggleLabels);
  const resetVisibility = useAnatomyStore((s) => s.resetVisibility);

  // Align active 3D reference variant and prepare unlabelled canvas for assessment
  useEffect(() => {
    if (useAnatomyStore.getState().modelVariant !== preferredVariant) {
      setModelVariant(preferredVariant);
    } else {
      resetVisibility();
    }
    if (showLabels) {
      toggleLabels();
    }
    selectStructure(selectedSlug || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredVariant]);

  // Keep store selection synced when switching between identify_3d questions
  useEffect(() => {
    if ((selectedSlug || null) !== storeSelectedSlug) {
      selectStructure(selectedSlug || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);

  // Propagate 3D mesh clicks from AnatomyCanvas back into the assessment answer state
  useEffect(() => {
    if (storeSelectedSlug && storeSelectedSlug !== selectedSlug) {
      onSelectSlug(storeSelectedSlug);
    }
  }, [storeSelectedSlug, selectedSlug, onSelectSlug]);

  const variantStructures = useMemo(
    () => ALL_3D_STRUCTURES.filter((s) => isStructureInVariant(s.slug, modelVariant)),
    [modelVariant]
  );

  const selectedMeta = useMemo(
    () => ALL_3D_STRUCTURES.find((s) => s.slug === selectedSlug) ?? null,
    [selectedSlug]
  );

  return (
    <div className="space-y-3" data-testid="quiz-3d-identifier">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] px-3 py-2">
        <div className="text-xs text-[var(--text-secondary)]">
          Click the target structure directly on the 3D model (labels hidden during assessment).
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Quiz reference model"
            className="inline-flex rounded border border-[var(--border)] bg-[var(--bg-surface)] p-0.5 text-[11px]"
          >
            {(
              [
                { id: "male", label: "Male" },
                { id: "female_hra", label: "Female VH_F" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModelVariant(opt.id)}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  modelVariant === opt.id
                    ? "bg-[var(--accent)] text-[var(--text-inverse)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(["front", "back", "reset"] as const).map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => setCameraView(view)}
              className="rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium capitalize text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              {view === "reset" ? (
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset
                </span>
              ) : (
                view
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={toggleXrayMode}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
              xrayMode
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
            }`}
          >
            <ScanEye className="h-3 w-3" aria-hidden="true" />
            X-Ray
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)]">
        <AnatomyCanvas
          interactive={true}
          hideHoverTooltip={true}
          heightClass="h-[320px] sm:h-[380px] w-full"
        />
      </div>

      <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)]/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">Selected 3D Structure</p>
          {selectedMeta ? (
            <div className="mt-0.5 flex items-center gap-2">
              <span
                data-testid="selected-3d-structure-name"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                {selectedMeta.name}
              </span>
              <span className="text-[11px] italic text-[var(--text-muted)]">
                ({selectedMeta.latin_name})
              </span>
              <button
                type="button"
                onClick={() => {
                  selectStructure(null);
                  onSelectSlug("");
                }}
                aria-label="Clear selected 3D structure"
                className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              No structure selected yet — click on the 3D model or choose below.
            </p>
          )}
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="shrink-0 text-[11px]">Accessible picker:</span>
          <select
            aria-label="Select anatomical structure"
            data-testid="quiz-3d-structure-select"
            value={selectedSlug}
            onChange={(e) => {
              const slug = e.target.value;
              onSelectSlug(slug);
              selectStructure(slug || null);
            }}
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">-- Choose structure --</option>
            {variantStructures.map((st) => (
              <option key={st.slug} value={st.slug}>
                {st.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
