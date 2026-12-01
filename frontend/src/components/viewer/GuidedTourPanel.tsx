import { useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import { getGuidedTourBySlug } from "../../data/guidedTours";
import { FEMALE_EXPANSION_FALLBACK_STRUCTURES } from "../../data/modelVariants";
import { localizeGuidedTour, localizeStructure } from "../../i18n/contentTranslations";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";

const STRUCTURE_META_MAP = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES].map((s) => [s.slug, s])
);

interface GuidedTourPanelProps {
  onStepChange?: (tourSlug: string, stepIndex: number) => void;
  onExit?: () => void;
}

export function GuidedTourPanel({ onStepChange, onExit }: GuidedTourPanelProps) {
  const activeTourSlug = useAnatomyStore((s) => s.activeTourSlug);
  const activeStepIndex = useAnatomyStore((s) => s.activeTourStepIndex);
  const tourAutoPlaying = useAnatomyStore((s) => s.tourAutoPlaying);

  const setTourStepIndex = useAnatomyStore((s) => s.setTourStepIndex);
  const setTourAutoPlaying = useAnatomyStore((s) => s.setTourAutoPlaying);
  const exitTour = useAnatomyStore((s) => s.exitTour);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const isolateStructure = useAnatomyStore((s) => s.isolateStructure);
  const clearIsolation = useAnatomyStore((s) => s.clearIsolation);
  const { language, t } = useI18n();

  const rawTour = getGuidedTourBySlug(activeTourSlug);
  const tour = rawTour ? localizeGuidedTour(rawTour, language) : null;
  const totalSteps = tour?.steps.length ?? 0;
  const clampedIdx = tour ? Math.min(activeStepIndex, totalSteps - 1) : 0;
  const currentStep = tour ? tour.steps[clampedIdx] : null;

  // Apply the active tour step to the 3D scene (ensure variant & modular chunks load before focus)
  useEffect(() => {
    if (!tour || !currentStep) return;

    const st = useAnatomyStore.getState();
    if (st.modelVariant !== tour.modelVariant) {
      st.setModelVariant(tour.modelVariant, { preserveTour: true });
    }

    const latestSystems = useAnatomyStore.getState().activeSystems;
    const meta = STRUCTURE_META_MAP.get(currentStep.structureSlug);
    const neededSystems = new Set([...latestSystems, ...currentStep.requiredSystems]);
    if (meta?.system?.slug) neededSystems.add(meta.system.slug);

    useAnatomyStore.setState((state) => ({
      activeSystems: [...neededSystems],
      xrayMode: Boolean(currentStep.xray),
      isolatedMesh: currentStep.isolate ? currentStep.structureSlug : null,
      comparePinnedOnly: false,
      hiddenMeshes: state.hiddenMeshes.filter((m) => m !== currentStep.structureSlug),
    }));

    focusStructure(currentStep.structureSlug, meta?.system?.slug, meta?.layer);
    if (currentStep.isolate) {
      if (useAnatomyStore.getState().isolatedMesh !== currentStep.structureSlug) {
        isolateStructure(currentStep.structureSlug);
      }
    } else {
      clearIsolation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour?.slug, currentStep?.id]);

  // Auto-advance timer when playing (respects prefers-reduced-motion)
  useEffect(() => {
    if (!tour || !tourAutoPlaying) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setTourAutoPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      const st = useAnatomyStore.getState();
      if (st.activeTourStepIndex < totalSteps - 1) {
        const nextIdx = st.activeTourStepIndex + 1;
        setTourStepIndex(nextIdx);
        onStepChange?.(tour.slug, nextIdx);
      } else {
        setTourAutoPlaying(false);
      }
    }, 5500);

    return () => window.clearInterval(timer);
  }, [tour, tourAutoPlaying, totalSteps, setTourStepIndex, setTourAutoPlaying, onStepChange]);

  if (!tour || !currentStep) return null;

  const progressPct = Math.round(((clampedIdx + 1) / totalSteps) * 100);
  const rawStructureMeta = STRUCTURE_META_MAP.get(currentStep.structureSlug);
  const structureMeta = rawStructureMeta ? localizeStructure(rawStructureMeta, language) : undefined;

  function goToStep(nextIdx: number) {
    if (!tour) return;
    const bounded = Math.max(0, Math.min(totalSteps - 1, nextIdx));
    setTourStepIndex(bounded);
    onStepChange?.(tour.slug, bounded);
  }

  function handleRestart() {
    if (!tour) return;
    setTourAutoPlaying(false);
    setTourStepIndex(0);
    onStepChange?.(tour.slug, 0);
  }

  function handleExit() {
    exitTour();
    onExit?.();
  }

  return (
    <section
      aria-label="Guided 3D Anatomical Tour"
      data-testid="guided-tour-panel"
      className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              {tour.title}
            </span>
            <span
              data-testid="tour-step-counter"
              className="font-mono-tech rounded border border-[var(--border)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]"
            >
              {t("tours.stepOf", { current: clampedIdx + 1, total: totalSteps })}
            </span>
            {structureMeta && (
              <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                {structureMeta.name} ({structureMeta.ta98_code})
              </span>
            )}
          </div>

          <p className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
            {currentStep.title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {currentStep.narration}
          </p>
          {currentStep.clinicalPearl && (
            <p className="mt-0.5 text-[11px] italic text-[var(--text-muted)]">
              {t("tours.clinicalPearl")}: {currentStep.clinicalPearl}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={clampedIdx === 0}
            data-testid="tour-prev-btn"
            onClick={() => goToStep(clampedIdx - 1)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {t("tours.prev")}
          </button>

          <button
            type="button"
            data-testid="tour-play-pause-btn"
            onClick={() => setTourAutoPlaying(!tourAutoPlaying)}
            className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              tourAutoPlaying
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                : "border-[var(--border)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]"
            }`}
          >
            {tourAutoPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                {t("tours.pause")}
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                {t("tours.play")}
              </>
            )}
          </button>

          <button
            type="button"
            disabled={clampedIdx >= totalSteps - 1}
            data-testid="tour-next-btn"
            onClick={() => goToStep(clampedIdx + 1)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
          >
            {t("tours.next")}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="tour-restart-btn"
            onClick={handleRestart}
            title={t("tours.restart")}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("tours.restart")}</span>
          </button>

          <button
            type="button"
            data-testid="tour-exit-btn"
            onClick={handleExit}
            aria-label={t("tours.exit")}
            title={t("tours.exit")}
            className="rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Step progress bar */}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
        <div
          className="h-full bg-[var(--accent)] transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </section>
  );
}
