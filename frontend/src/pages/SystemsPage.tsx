import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { FEMALE_HRA_SYSTEMS, getSystemPreferredVariant, MALE_SYSTEMS } from "../data/modelVariants";
import { fetchBodySystems } from "../services/api";
import { useI18n } from "../store/useLanguageStore";

export function SystemsPage() {
  const { language, t } = useI18n();
  const isID = language === "id";
  const { data: systemsRes, isLoading } = useQuery({
    queryKey: ["body-systems", language],
    queryFn: fetchBodySystems,
  });

  const systems = systemsRes?.data ?? [];
  const interactiveSystems = systems.filter((s) => s.has_3d_support || s.structure_count > 0);
  const unavailableSystems = systems.filter((s) => !s.has_3d_support && s.structure_count === 0);

  const getVariantLabel = (slug: string) => {
    const inMale = MALE_SYSTEMS.includes(slug);
    const inFemale = FEMALE_HRA_SYSTEMS.includes(slug);
    if (inMale && inFemale) return isID ? "Pria + Wanita VH_F" : "Male + Female VH_F";
    if (inFemale) return isID ? "Wanita VH_F" : "Female VH_F";
    return isID ? "Pria BodyParts3D" : "Male BodyParts3D";
  };

  const getExplorerSystemUrl = (slug: string) => {
    const preferred = getSystemPreferredVariant(slug);
    if (preferred) {
      return `/explorer?modelVariant=${preferred}&system=${encodeURIComponent(slug)}`;
    }
    return `/explorer?system=${encodeURIComponent(slug)}`;
  };

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader
          title={t("systems.title")}
          description={t("systems.subtitle")}
          actions={
            <Link
              to="/explorer"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              {t("nav.openExplorer")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        />

        {isLoading ? (
          <StateNotice tone="info">{t("common.loading")}</StateNotice>
        ) : (
          <div className="space-y-10">
            <section aria-labelledby="interactive-systems-heading">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2
                  id="interactive-systems-heading"
                  className="text-xl font-semibold text-[var(--text-primary)]"
                >
                  {isID
                    ? `Sistem Tubuh 3D Aktif (${interactiveSystems.length})`
                    : `Active 3D Body Systems (${interactiveSystems.length})`}
                </h2>
                <Badge tone="success">
                  {interactiveSystems.length} / {systems.length || 11} {t("common.active3D")}
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {interactiveSystems.map((sys) => {
                  const meshTotal = Math.max(
                    sys.structure_count,
                    sys.slug === "integumentary" ? 1 : sys.structure_count
                  );
                  return (
                    <article
                      key={sys.slug}
                      data-testid={`system-card-${sys.slug}`}
                      className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-sm border border-black/15"
                              style={{ backgroundColor: sys.accent_color }}
                              aria-hidden="true"
                            />
                            <h3 className="truncate text-base font-semibold text-[var(--text-primary)]">
                              {sys.name}
                            </h3>
                          </div>
                          <Badge tone="accent" mono>
                            {meshTotal} {t("common.structures")}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs italic text-[var(--text-muted)]">
                          {sys.latin_name}
                        </p>
                        <p className="mt-2 text-[11px] font-medium text-[var(--accent)]">
                          {getVariantLabel(sys.slug)}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {sys.description}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[var(--divider)] pt-3">
                        <Link
                          to={`/systems/${sys.slug}`}
                          className="text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                        >
                          {isID ? "Lihat Struktur" : "View Structures"}
                        </Link>
                        <Link
                          to={getExplorerSystemUrl(sys.slug)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                        >
                          {isID ? "Jelajahi di 3D" : "Explore in 3D"}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {unavailableSystems.length > 0 ? (
              <section aria-labelledby="unavailable-systems-heading">
                <h2
                  id="unavailable-systems-heading"
                  className="mb-4 text-lg font-semibold text-[var(--text-primary)]"
                >
                  {isID
                    ? `Sistem Lainnya (${unavailableSystems.length})`
                    : `Additional Catalog Systems (${unavailableSystems.length})`}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {unavailableSystems.map((sys) => (
                    <article
                      key={sys.slug}
                      className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-5"
                    >
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {sys.name}
                      </h3>
                      <p className="mt-1 text-xs italic text-[var(--text-muted)]">
                        {sys.latin_name}
                      </p>
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">{sys.description}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </PageContainer>
    </main>
  );
}
