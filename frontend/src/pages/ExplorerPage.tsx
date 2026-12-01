import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronUp,
  FileText,
  PanelLeft,
  X,
} from "lucide-react";
import { AnatomyDetailPanel } from "../components/explorer/AnatomyDetailPanel";
import { SystemsSidebar } from "../components/explorer/SystemsSidebar";
import { AnatomyCanvas } from "../components/viewer/AnatomyCanvas";
import { GuidedTourPanel } from "../components/viewer/GuidedTourPanel";
import { ViewerToolbar } from "../components/viewer/ViewerToolbar";
import { FALLBACK_STRUCTURES } from "../data/anatomyCatalog";
import { getGuidedTourBySlug } from "../data/guidedTours";
import {
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  getSystemPreferredVariant,
  isStructureInVariant,
  MODEL_VARIANTS,
  normalizeModelVariant,
} from "../data/modelVariants";
import { localizeStructure } from "../i18n/contentTranslations";
import { parseExplorerParams } from "../lib/explorerLinks";
import { fetchBodySystems, fetchLessonDetailApi, fetchStructures } from "../services/api";
import { useAnatomyStore } from "../store/useAnatomyStore";
import { useI18n } from "../store/useLanguageStore";

export function ExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileDetailExpanded, setMobileDetailExpanded] = useState(false);
  const [missingStructureSlug, setMissingStructureSlug] = useState<string | null>(null);
  const [variantMismatchSlug, setVariantMismatchSlug] = useState<string | null>(null);
  const prevUrlSlugRef = useRef<string | null>(null);

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const selectStructure = useAnatomyStore((s) => s.selectStructure);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const setOnlySystem = useAnatomyStore((s) => s.setOnlySystem);
  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);
  const startTour = useAnatomyStore((s) => s.startTour);
  const { language, t } = useI18n();

  const { structureSlug, systemSlug, lessonId, returnTo } = useMemo(
    () => parseExplorerParams(searchParams),
    [searchParams]
  );
  const urlModelVariantRaw = searchParams.get("modelVariant")?.trim() || null;
  const urlTourSlug = searchParams.get("tour")?.trim() || null;
  const urlTourStepRaw = searchParams.get("step");
  const urlTourStep = urlTourStepRaw && /^\d+$/.test(urlTourStepRaw) ? Number(urlTourStepRaw) : 0;
  const urlAssistantOpen =
    searchParams.get("assistant") === "1" || searchParams.get("assistant") === "true";

  // Apply ?modelVariant=male|female_hra URL deep link
  useEffect(() => {
    if (!urlModelVariantRaw) return;
    const target = normalizeModelVariant(urlModelVariantRaw);
    if (useAnatomyStore.getState().modelVariant !== target) {
      setModelVariant(target);
    }
  }, [urlModelVariantRaw, setModelVariant]);

  // Apply ?tour=<slug>&step=<n> URL deep links
  useEffect(() => {
    if (!urlTourSlug) return;
    const tour = getGuidedTourBySlug(urlTourSlug);
    if (!tour) return;
    const bounded = Math.max(0, Math.min(tour.steps.length - 1, urlTourStep));
    const st = useAnatomyStore.getState();
    if (st.activeTourSlug !== tour.slug || st.activeTourStepIndex !== bounded) {
      startTour(tour.slug, bounded);
    }
  }, [urlTourSlug, urlTourStep, startTour]);

  const { data: systemsRes } = useQuery({
    queryKey: ["body-systems", language],
    queryFn: fetchBodySystems,
  });
  const { data: structuresRes } = useQuery({
    queryKey: ["structures-all", language],
    queryFn: () => fetchStructures(),
  });
  const {
    data: activeLesson,
    isLoading: isLessonLoading,
    isError: isLessonError,
  } = useQuery({
    queryKey: ["lesson-detail", lessonId],
    queryFn: () => fetchLessonDetailApi(lessonId!),
    enabled: Boolean(lessonId),
    retry: false,
  });

  const systems = systemsRes?.data ?? [];
  const baseStructures = structuresRes?.data ?? FALLBACK_STRUCTURES;
  const structures = useMemo(() => {
    if (modelVariant !== "female_hra") return baseStructures;
    const localizedFemaleHra = FEMALE_EXPANSION_FALLBACK_STRUCTURES.map((s) =>
      localizeStructure(s, language)
    );
    const seen = new Set(baseStructures.map((s) => s.slug));
    const merged = [
      ...localizedFemaleHra.filter((s) => !seen.has(s.slug)),
      ...baseStructures,
    ];
    return merged.filter((s) => isStructureInVariant(s.slug, "female_hra"));
  }, [baseStructures, modelVariant, language]);

  // Sync ?structure=<slug> and ?system=<slug> deep links and browser Back/Forward history
  useEffect(() => {
    if (structureSlug) {
      if (!isStructureInVariant(structureSlug, modelVariant)) {
        setVariantMismatchSlug(structureSlug);
        setMissingStructureSlug(null);
        selectStructure(null);
        prevUrlSlugRef.current = structureSlug;
        return;
      }
      setVariantMismatchSlug(null);
      const match = structures.find((s) => s.slug === structureSlug);
      if (match && match.has_3d_mesh !== false) {
        setMissingStructureSlug(null);
        focusStructure(match.slug, match.system?.slug, match.layer);
      } else {
        setMissingStructureSlug(structureSlug);
        selectStructure(null);
      }
      prevUrlSlugRef.current = structureSlug;
      return;
    }

    setMissingStructureSlug(null);
    setVariantMismatchSlug(null);
    if (prevUrlSlugRef.current !== null) {
      selectStructure(null);
      prevUrlSlugRef.current = null;
    }

    if (systemSlug) {
      if (!urlModelVariantRaw) {
        const preferred = getSystemPreferredVariant(systemSlug);
        if (preferred && useAnatomyStore.getState().modelVariant !== preferred) {
          setModelVariant(preferred);
        }
      }
      setOnlySystem(systemSlug);
    }
  }, [
    structureSlug,
    systemSlug,
    urlModelVariantRaw,
    structures,
    modelVariant,
    focusStructure,
    selectStructure,
    setModelVariant,
    setOnlySystem,
  ]);

  // Close mobile bottom sheet when selection is cleared
  useEffect(() => {
    if (!selectedSlug) {
      setMobileDetailExpanded(false);
    }
  }, [selectedSlug]);

  const selectedMeta = selectedSlug
    ? structures.find((s) => s.slug === selectedSlug) ?? null
    : null;

  const lessonStructures = (activeLesson?.structures ?? [])
    .map((ls) => ls.structure)
    .filter((st): st is NonNullable<typeof st> => Boolean(st && st.has_3d_mesh !== false));

  const safeReturnUrl = returnTo ?? "/learning";

  function handleSelectLessonStructure(slug: string) {
    const next = new URLSearchParams(searchParams);
    next.set("structure", slug);
    setSearchParams(next, { replace: false });
  }

  function handleExitLessonContext() {
    const next = new URLSearchParams(searchParams);
    next.delete("lessonId");
    next.delete("returnTo");
    setSearchParams(next, { replace: false });
  }

  function handleClearMissingStructure() {
    setMissingStructureSlug(null);
    const next = new URLSearchParams(searchParams);
    next.delete("structure");
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] w-full flex-col overflow-hidden bg-[var(--bg-background)]">
      {/* Variant Mismatch Graceful Recovery Banner */}
      {variantMismatchSlug && (
        <section
          role="status"
          data-testid="variant-missing-structure-notice"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--warning)]/35 bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            {t("variant.missingInVariant", {
              slug: variantMismatchSlug,
              variant: MODEL_VARIANTS[modelVariant].subjectLabel,
            })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="switch-variant-for-structure-btn"
              onClick={() => {
                const target = modelVariant === "female_hra" ? "male" : "female_hra";
                setModelVariant(target);
                const next = new URLSearchParams(searchParams);
                next.set("modelVariant", target);
                setSearchParams(next, { replace: true });
              }}
              className="rounded-[var(--radius-sm)] bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
            >
              {modelVariant === "female_hra"
                ? t("variant.switchToMale")
                : t("variant.switchToFemale")}
            </button>
            <button
              type="button"
              onClick={() => {
                setVariantMismatchSlug(null);
                const next = new URLSearchParams(searchParams);
                next.delete("structure");
                setSearchParams(next, { replace: true });
              }}
              aria-label={t("common.close")}
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Contextual Lesson Banner (normal flex flow so it never collides with 3D controls) */}
      {lessonId && (
        <section
          aria-label="Lesson Study Context"
          data-testid="explorer-lesson-banner"
          className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link
                to={safeReturnUrl}
                data-testid="return-to-lesson-link"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Return to Lesson
              </Link>

              <div className="flex min-w-0 items-center gap-1.5 text-xs">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                {isLessonLoading ? (
                  <span className="truncate text-[var(--text-secondary)]">
                    Loading lesson context...
                  </span>
                ) : activeLesson ? (
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    Studying: {activeLesson.title}
                  </span>
                ) : isLessonError ? (
                  <span className="truncate text-[var(--text-secondary)]">
                    Lesson context unavailable (ID {lessonId})
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-1.5">
              {lessonStructures.length > 0 && (
                <div
                  role="group"
                  aria-label="Lesson anatomical structures"
                  className="flex max-w-full items-center gap-1 overflow-x-auto py-0.5"
                >
                  {lessonStructures.map((st) => {
                    const isActive = selectedSlug === st.slug;
                    return (
                      <button
                        key={st.slug}
                        type="button"
                        onClick={() => handleSelectLessonStructure(st.slug)}
                        className={`shrink-0 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isActive
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                            : "border-[var(--border)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {st.name}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={handleExitLessonContext}
                aria-label="Exit lesson context"
                title="Exit lesson context"
                className="shrink-0 rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Guided 3D Anatomical Tour Bar */}
      <GuidedTourPanel
        onStepChange={(slug, idx) => {
          const next = new URLSearchParams(searchParams);
          next.set("tour", slug);
          next.set("step", String(idx));
          setSearchParams(next, { replace: false });
        }}
        onExit={() => {
          if (searchParams.has("tour") || searchParams.has("step")) {
            const next = new URLSearchParams(searchParams);
            next.delete("tour");
            next.delete("step");
            setSearchParams(next, { replace: true });
          }
        }}
      />

      {/* Missing / Unmapped Structure Notice */}
      {missingStructureSlug && (
        <div
          role="status"
          data-testid="missing-structure-notice"
          className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--warning)]/30 bg-[var(--warning-soft)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <span>
              Structure <code className="font-mono-tech font-semibold">{missingStructureSlug}</code>{" "}
              is not available in the verified 3D model. Select any available mesh from the sidebar or 3D viewport.
            </span>
          </div>
          <button
            type="button"
            onClick={handleClearMissingStructure}
            className="rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Panel Explorer Workspace */}
      <div className="relative flex min-h-0 flex-1 w-full overflow-hidden">
        {/* Desktop Left Sidebar */}
        <div className="hidden h-full w-[296px] shrink-0 lg:block">
          <SystemsSidebar systems={systems} structures={structures} />
        </div>

        {/* Center Interactive 3D Viewport */}
        <main className="relative flex-1 min-w-0 h-full">
          <AnatomyCanvas interactive={true} />
          <ViewerToolbar initialAssistantOpen={urlAssistantOpen} />

          {/* Mobile Top Drawer Trigger */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
            >
              <PanelLeft className="h-3.5 w-3.5 text-[var(--accent)]" />
              Systems & Search
            </button>
            <button
              type="button"
              onClick={() => setMobileDetailExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--accent)]" />
              Details
            </button>
          </div>
        </main>

        {/* Desktop Right Detail Panel */}
        <div className="hidden h-full w-[360px] shrink-0 lg:block">
          <AnatomyDetailPanel />
        </div>
      </div>

      {/* Mobile Collapsible Systems Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-[86vw] max-w-xs flex-col border-r border-[var(--border)] bg-[var(--bg-secondary)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Anatomy Navigator
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close anatomy navigator"
                className="rounded p-1 text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <SystemsSidebar
                systems={systems}
                structures={structures}
                onSelectCallback={() => setMobileDrawerOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Compact Selection Peek Bar (sits cleanly above multi-row bottom toolbar) */}
      {selectedMeta && !mobileDetailExpanded && (
        <div className="fixed inset-x-3 bottom-24 z-30 flex items-center justify-between gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 shadow-md lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
              {selectedMeta.name}
            </p>
            <p className="truncate text-[11px] italic text-[var(--accent-primary)]">
              {selectedMeta.latin_name}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileDetailExpanded(true)}
              className="rounded bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-slate-950"
            >
              Open Details
            </button>
            <button
              type="button"
              onClick={() => selectStructure(null)}
              aria-label="Clear selected structure"
              className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Detail Panel */}
      {mobileDetailExpanded && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex max-h-[62vh] flex-col rounded-t-md border-t border-[var(--border-strong)] bg-[var(--bg-secondary)] shadow-md lg:hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Anatomical Details
            </span>
            <div className="flex items-center gap-2">
              {selectedSlug && (
                <button
                  type="button"
                  onClick={() => selectStructure(null)}
                  className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileDetailExpanded(false)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-secondary)]"
              >
                <ChevronUp className="h-3.5 w-3.5 rotate-180" />
                Minimize
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AnatomyDetailPanel />
          </div>
        </div>
      )}
    </div>
  );
}
