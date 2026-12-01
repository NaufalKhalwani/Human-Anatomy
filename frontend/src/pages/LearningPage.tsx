import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Clock, Layers, LogIn, RefreshCw } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { fetchLearningPathsFromApi, fetchLearningProgressApi } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";

export function LearningPage() {
  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);
  const { language, t } = useI18n();

  const {
    data: paths,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["learning-paths-api", language],
    queryFn: fetchLearningPathsFromApi,
  });

  const { data: progressRecords = [] } = useQuery({
    queryKey: ["learning-progress", token],
    queryFn: () => fetchLearningProgressApi(token!),
    enabled: isAuthenticated,
  });

  const completedLessonIds = new Set(
    progressRecords
      .filter((p) => p.completion_status === "completed")
      .map((p) => p.lesson_id)
  );

  const pathList = paths ?? [];
  const totalLessons = pathList.reduce((acc, p) => acc + (p.lessons?.length ?? 0), 0);
  const totalCompleted = pathList.reduce(
    (acc, p) =>
      acc + (p.lessons ?? []).filter((l) => completedLessonIds.has(l.id)).length,
    0
  );

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader
          title={t("learning.title")}
          description={t("learning.subtitle")}
          actions={
            isAuthenticated ? (
              <Badge tone="success" mono>
                {totalCompleted}/{totalLessons} {t("common.lessons")}
              </Badge>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <LogIn className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {t("nav.signIn")}
              </Link>
            )
          }
        />

        {!isAuthenticated && !isLoading && !isError ? (
          <StateNotice tone="info" title="Guest Browsing Mode" className="mb-6">
            You can browse all learning paths, modules, and lessons freely.{" "}
            <Link to="/auth" className="font-semibold text-[var(--accent)] hover:underline">
              Sign in or create an account
            </Link>{" "}
            to persist lesson completions and synced bookmarks across sessions.
          </StateNotice>
        ) : null}

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-52 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
              >
                <div className="h-4 w-24 rounded bg-[var(--bg-surface-muted)]" />
                <div className="mt-3 h-5 w-2/3 rounded bg-[var(--bg-surface-muted)]" />
                <div className="mt-2 h-12 w-full rounded bg-[var(--bg-surface-muted)]" />
              </div>
            ))}
          </div>
        ) : null}

        {isError ? (
          <StateNotice tone="danger" title="Unable to load learning paths">
            <p>{error instanceof Error ? error.message : "Failed to reach learning API."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </StateNotice>
        ) : null}

        {!isLoading && !isError && pathList.length === 0 ? (
          <StateNotice tone="info" title="No learning paths available">
            Curriculum records have not been seeded in the connected database yet.
          </StateNotice>
        ) : null}

        {!isLoading && !isError && pathList.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {pathList.map((lp) => {
              const moduleCount = lp.modules?.length ?? 0;
              const lessonCount = lp.lessons?.length ?? 0;
              const completedCount = (lp.lessons ?? []).filter((l) =>
                completedLessonIds.has(l.id)
              ).length;
              const pct = lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;

              return (
                <article
                  key={lp.slug}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="accent">{lp.difficulty_level}</Badge>
                      <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {lp.estimated_minutes ?? 30} min
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                          {moduleCount} modules
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          {lessonCount} lessons
                        </span>
                      </div>
                    </div>

                    <h2 className="mt-3 text-xl font-semibold text-[var(--text-primary)]">
                      {lp.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {lp.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[var(--divider)] pt-4">
                    {isAuthenticated ? (
                      <div className="mb-3">
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>Progress</span>
                          <span>
                            {completedCount}/{lessonCount} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                          <div
                            className="h-full bg-[var(--accent)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <Link
                      to={`/learning/${lp.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      {completedCount > 0 ? "Continue Path" : "View Modules & Lessons"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </PageContainer>
    </main>
  );
}
