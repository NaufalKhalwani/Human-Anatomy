import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Search,
  X,
} from "lucide-react";
import {
  getSystemPreferredVariant,
  isStructureInVariant,
  isSystemInVariant,
} from "../../data/modelVariants";
import { searchStructuresApi } from "../../services/api";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";
import type { AnatomicalStructure, BodySystem, LayerId } from "../../types/anatomy";

interface SystemsSidebarProps {
  systems: BodySystem[];
  structures: AnatomicalStructure[];
  onSelectCallback?: () => void;
}

const LAYER_OPTIONS: Array<{ id: LayerId; label: string; description: string }> = [
  { id: "superficial-muscular", label: "Superficial Muscular", description: "Outer skeletal muscles" },
  { id: "skeletal", label: "Skeletal Structures", description: "Cranium, spine, thorax, limbs" },
  { id: "internal-organs", label: "Internal Organs", description: "Trachea, lungs, liver, stomach" },
  { id: "vascular", label: "Vascular Structures", description: "Heart & great vessel roots" },
  { id: "nervous", label: "Nervous Structures", description: "Brain & brainstem" },
];

export function SystemsSidebar({ systems, structures, onSelectCallback }: SystemsSidebarProps) {
  const [activeTab, setActiveTab] = useState<"systems" | "layers" | "saved">("systems");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSystems, setExpandedSystems] = useState<string[]>(["skeletal", "muscular"]);
  const { language, t } = useI18n();

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const activeSystems = useAnatomyStore((s) => s.activeSystems);
  const activeLayers = useAnatomyStore((s) => s.activeLayers);
  const hiddenMeshes = useAnatomyStore((s) => s.hiddenMeshes);
  const xrayMode = useAnatomyStore((s) => s.xrayMode);
  const bookmarks = useAnatomyStore((s) => s.bookmarks);

  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);
  const toggleSystem = useAnatomyStore((s) => s.toggleSystem);
  const setOnlySystem = useAnatomyStore((s) => s.setOnlySystem);
  const activateAllSupportedSystems = useAnatomyStore((s) => s.activateAllSupportedSystems);
  const toggleLayer = useAnatomyStore((s) => s.toggleLayer);
  const applyLayerPreset = useAnatomyStore((s) => s.applyLayerPreset);
  const toggleMeshVisibility = useAnatomyStore((s) => s.toggleMeshVisibility);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const toggleXrayMode = useAnatomyStore((s) => s.toggleXrayMode);
  const resetVisibility = useAnatomyStore((s) => s.resetVisibility);

  const { data: searchResult } = useQuery({
    queryKey: ["search-structures", searchQuery, language],
    queryFn: () => searchStructuresApi(searchQuery),
    enabled: searchQuery.trim().length > 0,
  });

  const structuresBySystem = useMemo(() => {
    const map = new Map<string, AnatomicalStructure[]>();
    for (const st of structures) {
      const sysSlug = st.system?.slug || "";
      if (!map.has(sysSlug)) map.set(sysSlug, []);
      map.get(sysSlug)!.push(st);
    }
    return map;
  }, [structures]);

  const bookmarkedStructures = useMemo(
    () => structures.filter((st) => bookmarks.includes(st.slug)),
    [structures, bookmarks]
  );

  const handleChooseStructure = (st: AnatomicalStructure) => {
    const sysSlug = st.system?.slug || "";
    if (!isStructureInVariant(st.slug, modelVariant)) {
      setModelVariant(modelVariant === "male" ? "female_hra" : "male");
    }
    focusStructure(st.slug, sysSlug, st.layer);
    if (sysSlug && !expandedSystems.includes(sysSlug)) {
      setExpandedSystems((prev) => [...prev, sysSlug]);
    }
    setSearchQuery("");
    onSelectCallback?.();
  };

  const handleSwitchVariantForSystem = (sysSlug: string) => {
    const preferred = getSystemPreferredVariant(sysSlug);
    const target = preferred ?? (modelVariant === "male" ? "female_hra" : "male");
    if (modelVariant !== target) {
      setModelVariant(target);
    }
    setOnlySystem(sysSlug);
    if (!expandedSystems.includes(sysSlug)) {
      setExpandedSystems((prev) => [...prev, sysSlug]);
    }
  };

  const toggleExpand = (slug: string) => {
    setExpandedSystems((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const searchHits = searchResult?.data ?? [];

  return (
    <aside
      aria-label="Anatomical Systems Explorer"
      className="flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]"
    >
      {/* Global Anatomical Search */}
      <div className="relative border-b border-[var(--border-subtle)] p-3">
        <label htmlFor="anatomy-search" className="sr-only">
          Search anatomical structures
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id="anatomy-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("explorer.searchPlaceholder")}
            className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-primary)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Instant Search Results Dropdown */}
        {searchQuery.trim().length > 0 && (
          <div className="absolute left-3 right-3 top-12 z-30 max-h-72 overflow-y-auto rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg">
            {searchHits.length === 0 ? (
              <p className="p-3 text-xs text-[var(--text-muted)]">
                No validated anatomical structures match "{searchQuery}".
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {searchHits.map((hit) => (
                  <li key={hit.slug}>
                    <button
                      type="button"
                      onClick={() => handleChooseStructure(hit)}
                      className="w-full px-3 py-2 text-left hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {hit.name}
                        </span>
                        <span className="font-mono-tech text-[10px] text-[var(--accent-primary)]">
                          {hit.ta98_code}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] italic text-[var(--text-secondary)]">
                        {hit.latin_name} • {hit.region}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--text-muted)]">
                        {hit.description}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1">
        {(
          [
            { id: "systems", label: "Systems" },
            { id: "layers", label: "Layers" },
            { id: "saved", label: `Saved (${bookmarkedStructures.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-strong)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === "systems" && (
          <div className="space-y-2">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Body Systems ({systems.length})
              </span>
              <button
                type="button"
                onClick={activateAllSupportedSystems}
                className="text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
              >
                Enable All 3D
              </button>
            </div>

            {systems.map((sys) => {
              const sysStructures = structuresBySystem.get(sys.slug) ?? [];
              const supportedInActiveVariant =
                sys.has_3d_support && isSystemInVariant(sys.slug, modelVariant);
              const preferredVariant = getSystemPreferredVariant(sys.slug);
              const isActive = activeSystems.includes(sys.slug);
              const isExpanded = expandedSystems.includes(sys.slug);

              return (
                <div
                  key={sys.slug}
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <button
                      type="button"
                      disabled={!supportedInActiveVariant}
                      onClick={() => toggleExpand(sys.slug)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:opacity-75"
                    >
                      {supportedInActiveVariant ? (
                        isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                        )
                      ) : (
                        <span className="w-3.5 shrink-0" />
                      )}
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/15"
                        style={{ backgroundColor: sys.accent_color }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-[var(--text-primary)]">
                          {sys.name}
                        </span>
                        <span className="block truncate text-[10px] italic text-[var(--text-muted)]">
                          {sys.latin_name}
                        </span>
                      </span>
                    </button>

                    {supportedInActiveVariant ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setOnlySystem(sys.slug)}
                          title={`Isolate ${sys.name}`}
                          className="rounded px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        >
                          Solo
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSystem(sys.slug)}
                          aria-label={isActive ? `Hide ${sys.name}` : `Show ${sys.name}`}
                          className={`rounded p-1 transition-colors ${
                            isActive
                              ? "text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          {isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    ) : sys.has_3d_support && preferredVariant ? (
                      <button
                        type="button"
                        data-testid={`switch-variant-sys-${sys.slug}`}
                        onClick={() => handleSwitchVariantForSystem(sys.slug)}
                        className="rounded border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--text-inverse)] transition-colors"
                        title={
                          preferredVariant === "female_hra"
                            ? "Switch to Female VH_F reference model to inspect this system in 3D"
                            : "Switch to Male BodyParts3D reference model to inspect this system in 3D"
                        }
                      >
                        {preferredVariant === "female_hra" ? "Female VH_F" : "Male"}
                      </button>
                    ) : null}
                  </div>

                  {supportedInActiveVariant && isExpanded && sysStructures.length > 0 && (
                    <ul className="border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 divide-y divide-[var(--border-subtle)]/60">
                      {sysStructures.map((st) => {
                        const isSelected = selectedSlug === st.slug;
                        const isHidden = hiddenMeshes.includes(st.slug);

                        return (
                          <li key={st.slug} className="flex items-center justify-between gap-1 px-2.5 py-1.5">
                            <button
                              type="button"
                              onClick={() => handleChooseStructure(st)}
                              className={`min-w-0 flex-1 text-left text-xs transition-colors ${
                                isSelected
                                  ? "font-semibold text-[var(--accent-primary)]"
                                  : isHidden
                                    ? "text-[var(--text-muted)] opacity-55"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              }`}
                            >
                              <span className="block truncate">{st.name}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMeshVisibility(st.slug)}
                              aria-label={isHidden ? `Show ${st.name}` : `Hide ${st.name}`}
                              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                            >
                              {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "layers" && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                Dissection Presets
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={resetVisibility}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Full Body
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyLayerPreset(["skeletal", "internal-organs", "vascular", "nervous"])
                  }
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Skeleton + Organs
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerPreset(["superficial-muscular", "skeletal"])}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Musculoskeletal
                </button>
                <button
                  type="button"
                  onClick={() => applyLayerPreset(["internal-organs", "vascular"])}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  Visceral Only
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                Supported Model Layers
              </p>
              <div className="space-y-1.5">
                {LAYER_OPTIONS.map((layer) => {
                  const enabled = activeLayers.includes(layer.id);
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => toggleLayer(layer.id)}
                      className={`flex w-full items-center justify-between rounded border px-3 py-2 text-left transition-colors ${
                        enabled
                          ? "border-[var(--accent-primary)]/60 bg-[var(--bg-surface)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 opacity-65"
                      }`}
                    >
                      <span>
                        <span className="block text-xs font-medium text-[var(--text-primary)]">
                          {layer.label}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)]">
                          {layer.description}
                        </span>
                      </span>
                      <Layers
                        className={`h-4 w-4 ${
                          enabled ? "text-[var(--accent-primary)]" : "text-[var(--text-muted)]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  X-Ray Context Mode
                </span>
                <button
                  type="button"
                  onClick={toggleXrayMode}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${
                    xrayMode
                      ? "bg-[var(--accent-primary)] text-slate-950"
                      : "border border-[var(--border-strong)] text-[var(--text-secondary)]"
                  }`}
                >
                  {xrayMode ? "Enabled" : "Disabled"}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                Renders surrounding structures translucent so deep bones and organs stay visible in spatial context.
              </p>
            </div>
          </div>
        )}

        {activeTab === "saved" && (
          <div className="space-y-2">
            {bookmarkedStructures.length === 0 ? (
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center">
                <Bookmark className="mx-auto mb-2 h-5 w-5 text-[var(--text-muted)]" />
                <p className="text-xs font-medium text-[var(--text-primary)]">No Saved Structures</p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Select any 3D structure and click the bookmark icon to keep quick study shortcuts here.
                </p>
              </div>
            ) : (
              bookmarkedStructures.map((st) => (
                <button
                  key={st.slug}
                  type="button"
                  onClick={() => handleChooseStructure(st)}
                  className={`w-full rounded border p-2.5 text-left transition-colors ${
                    selectedSlug === st.slug
                      ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{st.name}</p>
                  <p className="mt-0.5 text-[11px] italic text-[var(--text-secondary)]">
                    {st.latin_name}
                  </p>
                  <p className="font-mono-tech mt-1 text-[10px] text-[var(--text-muted)]">
                    {st.system?.name} • {st.ta98_code}
                  </p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
