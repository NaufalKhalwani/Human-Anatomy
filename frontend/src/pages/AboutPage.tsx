import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, FileCheck2 } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { FALLBACK_STRUCTURES } from "../data/anatomyCatalog";
import {
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  MODEL_VARIANTS,
  type ModelVariantId,
} from "../data/modelVariants";
import { fetchModularManifest, type ModularChunkManifest } from "../lib/chunkLoader";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import { useI18n } from "../store/useLanguageStore";

const STRUCTURE_LOOKUP = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES].map((s) => [s.slug, s])
);

export function AboutPage() {
  const [selectedVariant, setSelectedVariant] = useState<ModelVariantId>("male");
  const [manifests, setManifests] = useState<Partial<Record<ModelVariantId, ModularChunkManifest>>>({});
  const [error, setError] = useState<string | null>(null);
  const { language, t } = useI18n();
  const isID = language === "id";

  useEffect(() => {
    let cancelled = false;
    async function loadManifests() {
      try {
        const [maleManifest, femaleManifest] = await Promise.all([
          fetchModularManifest(MODEL_VARIANTS.male.manifestUrl),
          fetchModularManifest(MODEL_VARIANTS.female_hra.manifestUrl),
        ]);
        if (cancelled) return;
        setManifests({ male: maleManifest, female_hra: femaleManifest });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to inspect 3D manifests");
        }
      }
    }
    void loadManifests();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeManifest = manifests[selectedVariant];
  const activeMeta = MODEL_VARIANTS[selectedVariant];
  const desktopChunks = activeManifest?.lods.desktop ?? [];
  const mobileChunks = activeManifest?.lods.mobile ?? [];
  const verifiedSlugCount =
    activeManifest?.lods.desktop.reduce((acc, c) => acc + c.structureSlugs.length, 0) ?? 0;

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader title={t("about.title")} description={t("about.subtitle")} />

        <div className="grid gap-4 md:grid-cols-3">
          <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {isID ? "Standar Koordinat Anatomi" : "Anatomical Coordinate Standard"}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {isID
                ? "Seluruh mesh pria dan wanita mengikuti Posisi Anatomi Standar dalam koordinat metrik Y-up secara independen: Superior (+Y), Inferior (-Y), Anterior (+Z), Posterior (-Z), Kiri Subjek (+X), Kanan Subjek (-X)."
                : "Both reference models follow Standard Anatomical Position in independent Y-up metric coordinates: Superior (+Y), Inferior (-Y), Anterior (+Z), Posterior (-Z), Subject Left (+X), and Subject Right (-X)."}
            </p>
          </section>

          <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {isID ? "Provenansi Aset & Lisensi 3D" : "Dual 3D Asset Provenance & License"}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {isID
                ? "Model Pria berasal dari BodyParts3D v4.0 (DBCLS, 62 struktur), sedangkan model Wanita berasal dari HuBMAP Human Reference Atlas VH_F v4.9.0 (NIH/IU, 51 struktur di 10 sistem termasuk reproduksi, vaskular, neuroendokrin, & integumen) — keduanya berlisensi CC BY 4.0 International dengan Meshopt LOD modular, serta tetap menyediakan "
                : "The Male full-body reference uses BodyParts3D v4.0 (DBCLS, 62 structures) and the Female reference uses the HuBMAP Human Reference Atlas VH_F v4.9.0 library (NIH/IU, 51 independently segmented organs across 10 systems) — both under CC BY 4.0 International with modular Meshopt LOD streaming and the "}
              <Link
                to="/explorer?model=prototype"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                {isID ? "fallback prototipe Phase 1" : "Phase 1 prototype fallback"}
              </Link>
              .
            </p>
          </section>

          <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {isID ? "Referensi Akademik & Batas Klinis" : "Academic References & Boundaries"}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {isID
                ? "Terminologi dan kode TA98 selaras dengan Terminologia Anatomica dan Gray's Anatomy Edisi ke-42 serta ontologi UBERON. Platform ini khusus untuk edukasi anatomi dan tidak memberikan diagnosis klinis."
                : "Terminology and TA98 identifiers align with Terminologia Anatomica, Gray's Anatomy (42nd Edition), and UBERON ontologies. This platform is strictly educational and does not provide medical diagnosis."}
            </p>
          </section>
        </div>

        <section
          data-testid="about-manifest-inspector"
          className="mt-8 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-4">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  {isID
                    ? "Inspeksi Manifest Chunk GLB Modular Langsung"
                    : "Live Modular GLB Manifest Inspection"}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">{activeMeta.attribution}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Inspect reference model manifest"
                className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-0.5 text-xs"
              >
                {(
                  [
                    { id: "male", label: isID ? "Pria BodyParts3D (62)" : "Male BodyParts3D (62)" },
                    { id: "female_hra", label: isID ? "Wanita HuBMAP VH_F (51)" : "Female HuBMAP VH_F (51)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`about-variant-${tab.id}`}
                    onClick={() => setSelectedVariant(tab.id)}
                    className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 font-medium transition-colors ${
                      selectedVariant === tab.id
                        ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-sm)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeManifest ? (
                <Badge tone="success" mono>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  v{activeManifest.version} • {verifiedSlugCount} {t("common.structures")}
                </Badge>
              ) : null}
            </div>
          </div>

          {error ? (
            <StateNotice tone="danger" title="Inspection error" className="mt-4">
              {error}
            </StateNotice>
          ) : null}

          {!activeManifest && !error ? (
            <p className="mt-4 text-xs text-[var(--text-secondary)]">
              Inspecting <span className="font-mono-tech">{activeMeta.manifestUrl}</span>...
            </p>
          ) : null}

          {activeManifest ? (
            <>
              <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-3">
                  <dt className="text-[11px] text-[var(--text-muted)]">Desktop LOD Payload</dt>
                  <dd className="font-mono-tech mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {activeManifest.totals.desktop.totalMB} MB ({activeManifest.totals.desktop.chunkCount} chunks)
                  </dd>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-3">
                  <dt className="text-[11px] text-[var(--text-muted)]">Mobile LOD Payload</dt>
                  <dd className="font-mono-tech mt-1 text-sm font-semibold text-[var(--accent)]">
                    {activeManifest.totals.mobile.totalMB} MB ({activeManifest.totals.mobile.chunkCount} chunks)
                  </dd>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-3">
                  <dt className="text-[11px] text-[var(--text-muted)]">Desktop Triangles</dt>
                  <dd className="font-mono-tech mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {activeManifest.totals.desktop.totalTriangles.toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-3">
                  <dt className="text-[11px] text-[var(--text-muted)]">Mobile Triangles</dt>
                  <dd className="font-mono-tech mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {activeManifest.totals.mobile.totalTriangles.toLocaleString()}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 max-h-96 overflow-auto rounded-[var(--radius-sm)] border border-[var(--border)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 border-b border-[var(--divider)] bg-[var(--bg-surface-muted)] text-[11px] font-semibold text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2.5">System Chunk</th>
                      <th className="px-3 py-2.5">Meshes</th>
                      <th className="px-3 py-2.5 text-right">Desktop</th>
                      <th className="px-3 py-2.5 text-right">Mobile LOD</th>
                      <th className="px-3 py-2.5">SHA-256 Tag</th>
                      <th className="px-3 py-2.5 text-right">Inspector</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--divider)]">
                    {desktopChunks.map((chunk) => {
                      const mobileMatch = mobileChunks.find((m) => m.system === chunk.system);
                      const firstSlug = chunk.structureSlugs[0];
                      const firstMeta = firstSlug ? STRUCTURE_LOOKUP.get(firstSlug) : undefined;
                      return (
                        <tr key={chunk.system} className="hover:bg-[var(--bg-surface-muted)]/60">
                          <td className="px-3 py-2 font-medium capitalize text-[var(--text-primary)]">
                            {chunk.system}
                            <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                              {chunk.structureSlugs.join(", ")}
                            </span>
                          </td>
                          <td className="font-mono-tech px-3 py-2 text-[var(--text-secondary)]">
                            {chunk.meshCount}
                          </td>
                          <td className="font-mono-tech px-3 py-2 text-right text-[var(--text-primary)]">
                            {(chunk.fileSizeBytes / 1024).toFixed(1)} KB
                          </td>
                          <td className="font-mono-tech px-3 py-2 text-right text-[var(--text-secondary)]">
                            {mobileMatch ? `${(mobileMatch.fileSizeBytes / 1024).toFixed(1)} KB` : "—"}
                          </td>
                          <td className="font-mono-tech px-3 py-2 text-[11px] text-[var(--text-muted)]">
                            {chunk.sha256.slice(0, 12)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {firstSlug ? (
                              <Link
                                to={buildExplorerLessonUrl({
                                  structureSlug: firstSlug,
                                  modelVariant: selectedVariant,
                                })}
                                title={firstMeta?.name}
                                className="font-semibold text-[var(--accent)] hover:underline"
                              >
                                {isID ? "Buka" : "Focus"}
                              </Link>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </section>
      </PageContainer>
    </main>
  );
}
