import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Info,
  Layers,
  Pin,
  RotateCcw,
  ScanEye,
  Scissors,
  Tag,
} from "lucide-react";
import { GUIDED_TOURS } from "../../data/guidedTours";
import { MODEL_VARIANTS, type ModelVariantId } from "../../data/modelVariants";
import { localizeGuidedTour } from "../../i18n/contentTranslations";
import type { TranslationKey } from "../../i18n/translations";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";
import type { CameraView, KnowledgeLevel } from "../../types/anatomy";
import { AnatomyAssistantPanel } from "../assistant/AnatomyAssistantPanel";
import { SpatialToolsPanel } from "./SpatialToolsPanel";

const VIEW_OPTIONS: Array<{ id: CameraView; key: TranslationKey }> = [
  { id: "front", key: "explorer.front" },
  { id: "back", key: "explorer.back" },
  { id: "left", key: "explorer.left" },
  { id: "right", key: "explorer.right" },
];

const KNOWLEDGE_LEVELS: Array<{ id: KnowledgeLevel; key: TranslationKey }> = [
  { id: "beginner", key: "common.difficulty.beginner" },
  { id: "intermediate", key: "common.difficulty.intermediate" },
  { id: "advanced", key: "common.difficulty.advanced" },
];

interface ViewerToolbarProps {
  initialAssistantOpen?: boolean;
}

function MarsGlyph() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="6.5" cy="9.5" r="4" />
      <path d="M9.4 6.6 13.5 2.5" />
      <path d="M10 2.5h3.5V6" />
    </svg>
  );
}

function VenusGlyph() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="8" cy="6" r="4" />
      <path d="M8 10v4.5" />
      <path d="M5.5 12.5h5" />
    </svg>
  );
}

export function ViewerToolbar({ initialAssistantOpen = false }: ViewerToolbarProps) {
  const [spatialOpen, setSpatialOpen] = useState(false);
  const [toursMenuOpen, setToursMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(initialAssistantOpen);
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const provenanceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialAssistantOpen) {
      setAssistantOpen(true);
      setSpatialOpen(false);
      setToursMenuOpen(false);
    }
  }, [initialAssistantOpen]);

  useEffect(() => {
    if (!provenanceOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (provenanceRef.current && !provenanceRef.current.contains(e.target as Node)) {
        setProvenanceOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProvenanceOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [provenanceOpen]);

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const activeTourSlug = useAnatomyStore((s) => s.activeTourSlug);
  const isolatedMesh = useAnatomyStore((s) => s.isolatedMesh);
  const pinnedMeshes = useAnatomyStore((s) => s.pinnedMeshes);
  const comparePinnedOnly = useAnatomyStore((s) => s.comparePinnedOnly);
  const peelDepth = useAnatomyStore((s) => s.peelDepth);
  const clippingPlane = useAnatomyStore((s) => s.clippingPlane);
  const lodMode = useAnatomyStore((s) => s.lodMode);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const hiddenMeshes = useAnatomyStore((s) => s.hiddenMeshes);
  const xrayMode = useAnatomyStore((s) => s.xrayMode);
  const showLabels = useAnatomyStore((s) => s.showLabels);
  const knowledgeLevel = useAnatomyStore((s) => s.knowledgeLevel);
  const validationReport = useAnatomyStore((s) => s.modelValidationReport);

  const setCameraView = useAnatomyStore((s) => s.setCameraView);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const isolateStructure = useAnatomyStore((s) => s.isolateStructure);
  const togglePinStructure = useAnatomyStore((s) => s.togglePinStructure);
  const toggleMeshVisibility = useAnatomyStore((s) => s.toggleMeshVisibility);
  const toggleXrayMode = useAnatomyStore((s) => s.toggleXrayMode);
  const toggleLabels = useAnatomyStore((s) => s.toggleLabels);
  const resetVisibility = useAnatomyStore((s) => s.resetVisibility);
  const setLodMode = useAnatomyStore((s) => s.setLodMode);
  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);
  const startTour = useAnatomyStore((s) => s.startTour);
  const setKnowledgeLevel = useAnatomyStore((s) => s.setKnowledgeLevel);
  const { language, t } = useI18n();

  const isSelectedHidden = selectedSlug ? hiddenMeshes.includes(selectedSlug) : false;
  const isSelectedPinned = selectedSlug ? pinnedMeshes.includes(selectedSlug) : false;
  const hasSpatialActive =
    clippingPlane.axis !== "none" || peelDepth > 0 || comparePinnedOnly || pinnedMeshes.length > 0;

  return (
    <>
      {/* Top right model variant switcher (Mars/Venus), provenance popover, LOD toggle & detail depth */}
      <div className="pointer-events-none absolute right-3 top-14 z-20 flex flex-wrap items-center justify-end gap-1.5 lg:top-3">
        <div
          data-testid="model-variant-selector"
          role="group"
          aria-label={t("variant.label")}
          className="pointer-events-auto inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
        >
          {(
            [
              { id: "male", label: t("variant.maleShort"), count: MODEL_VARIANTS.male.structureCount },
              {
                id: "female_hra",
                label: t("variant.femaleShort"),
                count: MODEL_VARIANTS.female_hra.structureCount,
              },
            ] as Array<{ id: ModelVariantId; label: string; count: number }>
          ).map((opt) => {
            const active = modelVariant === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`variant-btn-${opt.id}`}
                aria-pressed={active}
                title={
                  opt.id === "male"
                    ? MODEL_VARIANTS.male.attribution
                    : `${MODEL_VARIANTS.female_hra.attribution} — ${t("variant.femaleLimitation")}`
                }
                onClick={() => setModelVariant(opt.id)}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-[var(--text-inverse)] font-semibold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.id === "male" ? <MarsGlyph /> : <VenusGlyph />}
                <span>{opt.label}</span>
                <span className="font-mono-tech text-[10px] opacity-85">{opt.count}</span>
              </button>
            );
          })}
        </div>

        {/* Separated Provenance Info Popover Trigger */}
        <div className="pointer-events-auto relative" ref={provenanceRef}>
          <button
            type="button"
            data-testid="model-provenance-trigger"
            onClick={() => setProvenanceOpen((open) => !open)}
            aria-label={t("variant.provenanceTitle")}
            aria-expanded={provenanceOpen}
            aria-haspopup="dialog"
            title={t("variant.provenanceTitle")}
            className={`inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border transition-colors ${
              provenanceOpen
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {provenanceOpen && (
            <div
              data-testid="model-provenance-popover"
              role="dialog"
              aria-label={t("variant.provenanceTitle")}
              className="absolute right-0 top-full mt-1.5 w-[min(88vw,320px)] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-left"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[var(--divider)] pb-2">
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    {t("variant.provenanceTitle")}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--text-primary)]">
                    {validationReport?.modelUrl.includes("mvp")
                      ? "Prototype Fallback Model (29)"
                      : MODEL_VARIANTS[modelVariant].sourceName}
                  </p>
                </div>
                <span className="font-mono-tech rounded border border-[var(--border)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--accent)]">
                  CC BY 4.0
                </span>
              </div>

              <div className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  {modelVariant === "female_hra"
                    ? t("variant.femaleProvenance")
                    : t("variant.maleProvenance")}
                </p>
                <p>{MODEL_VARIANTS[modelVariant].attribution}</p>
                {modelVariant === "female_hra" && (
                  <p className="border-t border-[var(--divider)] pt-1.5 text-[var(--text-muted)]">
                    {t("variant.femaleLimitation")}
                  </p>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-[var(--divider)] pt-2">
                <Link
                  to="/about"
                  onClick={() => setProvenanceOpen(false)}
                  className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                >
                  {t("variant.inspectManifest")} →
                </Link>
                <button
                  type="button"
                  onClick={() => setProvenanceOpen(false)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {t("common.close")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Separated LOD Control */}
        {(!validationReport || !validationReport.modelUrl.includes("mvp")) && (
          <div
            data-testid="lod-control"
            className="pointer-events-auto inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
          >
            <button
              type="button"
              data-testid="lod-toggle-btn"
              onClick={() => setLodMode(lodMode === "mobile" ? "desktop" : "mobile")}
              title={t("variant.lodLabel")}
              className="font-mono-tech inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--bg-surface-muted)] transition-colors"
            >
              <span>{lodMode === "mobile" ? t("explorer.lodMobile") : t("explorer.lodDesktop")}</span>
            </button>
          </div>
        )}

        <div
          role="group"
          aria-label="Anatomical detail depth"
          className="pointer-events-auto inline-flex rounded-md border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
        >
          {KNOWLEDGE_LEVELS.map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setKnowledgeLevel(lvl.id)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                knowledgeLevel === lvl.id
                  ? "bg-[var(--accent)] text-[var(--text-inverse)] font-semibold"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t(lvl.key)}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom floating clinical camera & dissection controls */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-col items-center gap-2">
        {spatialOpen && <SpatialToolsPanel onClose={() => setSpatialOpen(false)} />}
        {assistantOpen && <AnatomyAssistantPanel onClose={() => setAssistantOpen(false)} />}

        {toursMenuOpen && (
          <div
            data-testid="guided-tours-picker"
            role="region"
            aria-label={t("tours.pickerTitle")}
            className="pointer-events-auto w-[min(92vw,360px)] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-3 shadow-[var(--shadow-md)] space-y-2"
          >
            <div className="flex items-center justify-between border-b border-[var(--divider)] pb-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {t("tours.pickerTitle")}
              </span>
              <button
                type="button"
                onClick={() => setToursMenuOpen(false)}
                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {t("common.close")}
              </button>
            </div>
            <div className="space-y-1.5">
              {GUIDED_TOURS.map((rawTour) => {
                const tour = localizeGuidedTour(rawTour, language);
                return (
                <button
                  key={tour.slug}
                  type="button"
                  data-testid={`start-tour-${tour.slug}`}
                  onClick={() => {
                    if (useAnatomyStore.getState().modelVariant !== rawTour.modelVariant) {
                      setModelVariant(rawTour.modelVariant);
                    }
                    startTour(tour.slug, 0);
                    setToursMenuOpen(false);
                  }}
                  className={`w-full rounded-[var(--radius-sm)] border px-3 py-2 text-left transition-colors ${
                    activeTourSlug === tour.slug
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {tour.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                      {tour.steps.length} {t("tours.steps")}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                    {tour.description}
                  </p>
                </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] p-1 shadow-[var(--shadow-md)]">
          {VIEW_OPTIONS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setCameraView(v.id)}
              className="rounded px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors"
            >
              {t(v.key)}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setCameraView("reset")}
            title={t("explorer.resetView")}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("explorer.resetView")}</span>
          </button>

          <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

          <button
            type="button"
            disabled={!selectedSlug}
            onClick={() => selectedSlug && focusStructure(selectedSlug)}
            title={t("explorer.focus")}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:pointer-events-none"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("explorer.focus")}</span>
          </button>

          <button
            type="button"
            disabled={!selectedSlug}
            onClick={() => selectedSlug && isolateStructure(selectedSlug)}
            title={t("explorer.isolate")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none ${
              isolatedMesh
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isolatedMesh ? t("explorer.exitIsolate") : t("explorer.isolate")}</span>
          </button>

          <button
            type="button"
            disabled={!selectedSlug}
            onClick={() => selectedSlug && toggleMeshVisibility(selectedSlug)}
            title={isSelectedHidden ? "Show selected structure" : "Hide selected structure"}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:pointer-events-none"
          >
            {isSelectedHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isSelectedHidden ? "Show" : "Hide"}</span>
          </button>

          <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleXrayMode}
            title="Toggle X-Ray context translucency"
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              xrayMode
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ScanEye className="h-3.5 w-3.5" />
            <span>{t("explorer.xray")}</span>
          </button>

          <button
            type="button"
            onClick={toggleLabels}
            title={t("explorer.labels")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              showLabels
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("explorer.labels")}</span>
          </button>

          <button
            type="button"
            disabled={!selectedSlug}
            data-testid="toolbar-pin-btn"
            onClick={() => selectedSlug && togglePinStructure(selectedSlug)}
            title={isSelectedPinned ? "Unpin structure from comparison" : "Pin structure for multi-structure comparison"}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none ${
              isSelectedPinned
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isSelectedPinned ? "Pinned" : "Pin"}</span>
          </button>

          <button
            type="button"
            data-testid="toolbar-spatial-btn"
            onClick={() => {
              setSpatialOpen((prev) => !prev);
              setToursMenuOpen(false);
              setAssistantOpen(false);
            }}
            title="Toggle clipping planes, peel-layer slider, and multi-pin comparison"
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              spatialOpen || hasSpatialActive
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("spatial.button")}</span>
          </button>

          <button
            type="button"
            data-testid="toolbar-tours-btn"
            onClick={() => {
              setToursMenuOpen((prev) => !prev);
              setSpatialOpen(false);
              setAssistantOpen(false);
            }}
            title={t("tours.pickerTitle")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              toursMenuOpen || activeTourSlug
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("tours.button")}</span>
          </button>

          <button
            type="button"
            data-testid="toolbar-assistant-btn"
            onClick={() => {
              setAssistantOpen((prev) => !prev);
              setSpatialOpen(false);
              setToursMenuOpen(false);
            }}
            title={t("assistant.title")}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              assistantOpen
                ? "bg-[var(--accent-primary)] text-slate-950"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("assistant.button")}</span>
          </button>

          {(isolatedMesh || hiddenMeshes.length > 0 || xrayMode || hasSpatialActive) && (
            <button
              type="button"
              onClick={resetVisibility}
              className="ml-0.5 rounded border border-[var(--border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {t("explorer.showAllSystems")}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
