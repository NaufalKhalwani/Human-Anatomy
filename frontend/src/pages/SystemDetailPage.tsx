import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { getSystemPreferredVariant } from "../data/modelVariants";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import { fetchBodySystems, fetchStructures } from "../services/api";
import { useI18n } from "../store/useLanguageStore";

export function SystemDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { language, t } = useI18n();
  const isID = language === "id";

  const { data: systemsRes } = useQuery({
    queryKey: ["body-systems", language],
    queryFn: fetchBodySystems,
  });

  const { data: structuresRes, isLoading } = useQuery({
    queryKey: ["structures-by-system", slug, language],
    queryFn: () => fetchStructures(slug),
    enabled: Boolean(slug),
  });

  const system = systemsRes?.data.find((s) => s.slug === slug);
  const structures = structuresRes?.data ?? [];

  if (!system && !isLoading) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="warning" title={isID ? "Sistem tidak ditemukan" : "Body system not found"}>
            {isID
              ? "Sistem anatomi yang diminta tidak tersedia di katalog."
              : "The requested anatomical system does not exist in the current catalog."}{" "}
            <Link to="/systems" className="font-semibold text-[var(--accent)] hover:underline">
              {t("systems.backToSystems")}
            </Link>
          </StateNotice>
        </PageContainer>
      </main>
    );
  }

  const preferredVariant = system ? getSystemPreferredVariant(system.slug) : null;
  const explorerSystemHref = system
    ? preferredVariant
      ? `/explorer?modelVariant=${preferredVariant}&system=${encodeURIComponent(system.slug)}`
      : `/explorer?system=${encodeURIComponent(system.slug)}`
    : "/explorer";

  return (
    <main className="py-10">
      <PageContainer>
        <Link
          to="/systems"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t("systems.backToSystems")}
        </Link>

        {system ? (
          <header className="mt-4 border-b border-[var(--divider)] pb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="h-4 w-4 rounded-sm border border-black/15"
                  style={{ backgroundColor: system.accent_color }}
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  {system.name}
                </h1>
                <Badge tone={structures.length > 0 ? "success" : "neutral"} mono>
                  {structures.length > 0
                    ? `${structures.length} ${t("common.structures")}`
                    : t("common.pending3D")}
                </Badge>
              </div>
              <p className="mt-1 text-sm italic text-[var(--text-muted)]">{system.latin_name}</p>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                {system.description}
              </p>
            </div>

            {structures.length > 0 ? (
              <Link
                to={explorerSystemHref}
                data-testid="system-isolate-3d-link"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
              >
                {isID ? "Isolasi di Penjelajah 3D" : "Isolate in 3D Explorer"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </header>
        ) : null}

        <section className="mt-8">
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">
            {t("systems.structuresInSystem")} ({structures.length})
          </h2>

          {structures.length === 0 ? (
            <StateNotice
              tone="info"
              title={isID ? "Belum ada struktur terdaftar" : "No mapped structures"}
              className="mt-4"
            >
              {isID
                ? "Sistem ini belum memiliki entri struktur pada filter aktif."
                : "No anatomical structures are currently listed under this system filter."}
            </StateNotice>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--divider)] bg-[var(--bg-surface-muted)] text-[11px] font-semibold text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">{isID ? "Struktur" : "Structure"}</th>
                    <th className="px-4 py-3">{isID ? "Istilah Latin" : "Latin Term"}</th>
                    <th className="px-4 py-3">{isID ? "Regio" : "Region"}</th>
                    <th className="px-4 py-3">TA98</th>
                    <th className="px-4 py-3 text-right">{isID ? "Tampilan 3D" : "3D View"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--divider)]">
                  {structures.map((st) => (
                    <tr
                      key={st.slug}
                      className="hover:bg-[var(--bg-surface-muted)]/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {st.name}
                      </td>
                      <td className="px-4 py-3 italic text-[var(--text-secondary)]">
                        {st.latin_name}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{st.region}</td>
                      <td className="px-4 py-3 font-mono-tech text-[var(--accent)]">
                        {st.ta98_code}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={buildExplorerLessonUrl({ structureSlug: st.slug })}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                        >
                          {isID ? "Periksa" : "Inspect"}
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </PageContainer>
    </main>
  );
}
