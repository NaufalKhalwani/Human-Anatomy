import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bookmark,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  MousePointerClick,
  X,
} from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import { localizeStructure } from "../../i18n/contentTranslations";
import type { TranslationKey } from "../../i18n/translations";
import { fetchStructureDetail } from "../../services/api";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";
import type { AnatomicalStructure, StructureDetail } from "../../types/anatomy";

type DetailTab = "overview" | "anatomy" | "function" | "clinical" | "related" | "references";

const TABS: Array<{ id: DetailTab; key: TranslationKey }> = [
  { id: "overview", key: "explorer.tab.overview" },
  { id: "anatomy", key: "explorer.tab.anatomy" },
  { id: "function", key: "explorer.tab.function" },
  { id: "clinical", key: "explorer.tab.clinical" },
  { id: "related", key: "explorer.tab.related" },
  { id: "references", key: "explorer.tab.references" },
];

const QUICK_PICKS = ["heart", "biceps-brachii", "skull", "femur", "brain", "liver"];

function filterDetailsByTypes(details: StructureDetail[] | undefined, types: string[]) {
  if (!details) return [];
  return details.filter((d) => types.includes(d.detail_type));
}

export function AnatomyDetailPanel() {
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const knowledgeLevel = useAnatomyStore((s) => s.knowledgeLevel);
  const isolatedMesh = useAnatomyStore((s) => s.isolatedMesh);
  const hiddenMeshes = useAnatomyStore((s) => s.hiddenMeshes);
  const bookmarks = useAnatomyStore((s) => s.bookmarks);

  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const selectStructure = useAnatomyStore((s) => s.selectStructure);
  const isolateStructure = useAnatomyStore((s) => s.isolateStructure);
  const toggleMeshVisibility = useAnatomyStore((s) => s.toggleMeshVisibility);
  const toggleBookmark = useAnatomyStore((s) => s.toggleBookmark);
  const setKnowledgeLevel = useAnatomyStore((s) => s.setKnowledgeLevel);
  const { language, t } = useI18n();

  const { data: detailRes, isLoading } = useQuery({
    queryKey: ["structure-detail", selectedSlug, language],
    queryFn: () => fetchStructureDetail(selectedSlug!),
    enabled: Boolean(selectedSlug),
  });

  const structure: AnatomicalStructure | null = detailRes?.data ?? null;

  if (!selectedSlug) {
    const quickStructures = FALLBACK_STRUCTURES.filter((s) => QUICK_PICKS.includes(s.slug)).map(
      (s) => localizeStructure(s, language)
    );
    return (
      <aside
        aria-label="Anatomy Detail Panel"
        className="flex h-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 overflow-y-auto"
      >
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="mb-1.5 flex items-center gap-2 text-[var(--accent-primary)]">
            <MousePointerClick className="h-4 w-4" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t("explorer.detailsPanel")}
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {t("explorer.selectStructurePrompt")}
          </p>
        </div>

        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
            {t("home.landmarksHeading")}
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            {quickStructures.map((st) => (
              <button
                key={st.slug}
                type="button"
                onClick={() => focusStructure(st.slug, st.system?.slug, st.layer)}
                className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left hover:border-[var(--accent-primary)] transition-colors"
              >
                <span>
                  <span className="block text-xs font-medium text-[var(--text-primary)]">
                    {st.name}
                  </span>
                  <span className="block text-[11px] italic text-[var(--text-muted)]">
                    {st.latin_name}
                  </span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              </button>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  if (isLoading || !structure) {
    return (
      <aside className="flex h-full items-center justify-center border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-6">
        <p className="text-xs text-[var(--text-secondary)]">Loading anatomical record...</p>
      </aside>
    );
  }

  const isBookmarked = bookmarks.includes(structure.slug);
  const isHidden = hiddenMeshes.includes(structure.slug);
  const isIsolated = isolatedMesh === structure.slug;

  const anatomyDetails = filterDetailsByTypes(structure.details, [
    "origin",
    "insertion",
    "landmarks",
    "articulations",
    "anatomical_position",
    "internal_structures",
  ]);
  const functionDetails = filterDetailsByTypes(structure.details, [
    "actions",
    "innervation",
    "blood_supply",
    "pathway",
    "functional_classification",
  ]);
  const clinicalDetails = filterDetailsByTypes(structure.details, ["clinical_notes"]);
  const referenceDetails = filterDetailsByTypes(structure.details, ["references"]);
  const relatedList = structure.related_structures ?? [];

  return (
    <aside
      aria-label="Anatomy Detail Panel"
      className="flex h-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
    >
      {/* Header Metadata */}
      <div className="border-b border-[var(--border-subtle)] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-tech rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--accent-primary)]">
                {structure.ta98_code}
              </span>
              <span className="font-mono-tech rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                {structure.slug}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-semibold leading-snug text-[var(--text-primary)]">
              {structure.name}
            </h2>
            <p className="text-xs italic text-[var(--accent-primary)]">{structure.latin_name}</p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => toggleBookmark(structure.slug)}
              aria-label={isBookmarked ? "Remove bookmark" : "Bookmark structure"}
              className={`rounded border p-1.5 transition-colors ${
                isBookmarked
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Bookmark className="h-4 w-4" fill={isBookmarked ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              onClick={() => selectStructure(null)}
              aria-label="Clear selection"
              title="Clear selection"
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            {structure.system?.name}
          </span>
          <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            {structure.region}
          </span>
          <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 capitalize text-[var(--text-secondary)] border border-[var(--border-subtle)]">
            {structure.difficulty_level}
          </span>
        </div>

        {/* Direct 3D Mesh Controls */}
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => focusStructure(structure.slug, structure.system?.slug, structure.layer)}
            className="inline-flex items-center justify-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <Crosshair className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Focus
          </button>
          <button
            type="button"
            onClick={() => isolateStructure(structure.slug)}
            className={`inline-flex items-center justify-center gap-1 rounded border py-1.5 text-xs font-medium ${
              isIsolated
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-slate-950"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {isIsolated ? "Isolated" : "Isolate"}
          </button>
          <button
            type="button"
            onClick={() => toggleMeshVisibility(structure.slug)}
            className="inline-flex items-center justify-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {isHidden ? "Show" : "Hide"}
          </button>
        </div>
      </div>

      {/* 6 Required Detail Panel Tabs */}
      <div
        role="tablist"
        aria-label="Structure information tabs"
        className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-3 py-2"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-strong)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            {t(tab.key)}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 text-xs leading-relaxed">
        {activeTab === "overview" && (
          <div className="space-y-4">
            <section>
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("explorer.tab.overview")}
              </h3>
              <p className="mt-1 text-[var(--text-primary)]">{structure.description}</p>
            </section>
            <section>
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("explorer.field.location")}
              </h3>
              <p className="mt-1 text-[var(--text-secondary)]">{structure.location}</p>
            </section>
            <section>
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("explorer.field.primaryFunction")}
              </h3>
              <p className="mt-1 text-[var(--text-secondary)]">{structure.primary_function}</p>
            </section>
          </div>
        )}

        {activeTab === "anatomy" && (
          <div className="space-y-3">
            {knowledgeLevel === "beginner" && (
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[var(--text-secondary)]">
                  <strong>Location summary:</strong> {structure.location}
                </p>
                <button
                  type="button"
                  onClick={() => setKnowledgeLevel("intermediate")}
                  className="mt-2 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Switch to Intermediate / Advanced for origin, insertion, and landmarks
                </button>
              </div>
            )}

            {knowledgeLevel !== "beginner" &&
              (anatomyDetails.length > 0 ? (
                anatomyDetails.map((d) => (
                  <div
                    key={d.id}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <h3 className="text-xs font-semibold text-[var(--accent-primary)]">
                      {d.title}
                    </h3>
                    <p className="mt-1 text-[var(--text-primary)]">{d.content}</p>
                  </div>
                ))
              ) : (
                <p className="text-[var(--text-muted)]">
                  Detailed regional landmarks are summarized in Overview for this structure.
                </p>
              ))}
          </div>
        )}

        {activeTab === "function" && (
          <div className="space-y-3">
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <h3 className="text-xs font-semibold text-[var(--accent-primary)]">
                Primary Physiological Role
              </h3>
              <p className="mt-1 text-[var(--text-primary)]">{structure.primary_function}</p>
            </div>

            {knowledgeLevel === "advanced" ? (
              functionDetails.map((d) => (
                <div
                  key={d.id}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                >
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                    {d.title}
                  </h3>
                  <p className="mt-1 text-[var(--text-primary)]">{d.content}</p>
                </div>
              ))
            ) : (
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
                <p className="text-[11px] text-[var(--text-muted)]">
                  Neurovascular innervation and arterial supply details are displayed in Advanced mode.
                </p>
                <button
                  type="button"
                  onClick={() => setKnowledgeLevel("advanced")}
                  className="mt-1.5 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Enable Advanced Medical Mode
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "clinical" && (
          <div className="space-y-3">
            {clinicalDetails.length > 0 ? (
              clinicalDetails.map((d) => (
                <div
                  key={d.id}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3"
                >
                  <h3 className="text-xs font-semibold text-[var(--accent-primary)]">
                    {d.title}
                  </h3>
                  <p className="mt-1 text-[var(--text-primary)]">{d.content}</p>
                </div>
              ))
            ) : (
              <p className="text-[var(--text-muted)]">
                No specific clinical correlation notes logged for this structure yet.
              </p>
            )}
          </div>
        )}

        {activeTab === "related" && (
          <div className="space-y-2">
            {relatedList.length === 0 ? (
              <p className="text-[var(--text-muted)]">No linked structures recorded.</p>
            ) : (
              relatedList.map((rel) => {
                const target = rel.target_structure;
                if (!target) return null;
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => focusStructure(target.slug, target.system?.slug, target.layer)}
                    className="flex w-full items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-left hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <span>
                      <span className="block text-xs font-medium text-[var(--text-primary)]">
                        {target.name}
                      </span>
                      <span className="block text-[11px] italic text-[var(--text-muted)]">
                        {target.latin_name}
                      </span>
                      <span className="mt-1 inline-block rounded bg-[var(--bg-primary)] px-1.5 py-0.5 text-[10px] capitalize text-[var(--accent-primary)]">
                        {rel.relationship_type.replace(/_/g, " ")}
                      </span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)]" />
                  </button>
                );
              })
            )}
          </div>
        )}

        {activeTab === "references" && (
          <div className="space-y-3">
            {referenceDetails.map((d) => (
              <div
                key={d.id}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                  Academic Citations
                </h3>
                <p className="mt-1 text-[var(--text-primary)]">{d.content}</p>
              </div>
            ))}
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3 text-[11px] text-[var(--text-muted)]">
              Educational reference material only. Anatomy Atlas does not provide clinical diagnosis or medical treatment advice.
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
