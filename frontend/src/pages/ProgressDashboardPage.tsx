import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Layers,
  Lock,
  RefreshCw,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { ApiError, fetchLearningSummaryApi } from "../services/api";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";

export function ProgressDashboardPage() {
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const { language, t } = useI18n();

  const {
    data: summary,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["learning-summary", token, language],
    queryFn: () => fetchLearningSummaryApi(token!),
    enabled: Boolean(token),
    retry: false,
  });

  useEffect(() => {
    if (isError && error instanceof ApiError && error.status === 401) {
      void logout();
    }
  }, [isError, error, logout]);

  if (isLoading) {
    return (
      <main className="py-10">
        <PageContainer>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        </PageContainer>
      </main>
    );
  }

  if (isError || !summary) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="danger" title="Unable to load your learning progress">
            <p>{error instanceof Error ? error.message : "Failed to reach the API."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </StateNotice>
        </PageContainer>
      </main>
    );
  }

  const { lessons, assessments, flashcards, bookmarks, milestones } = summary;
  const unlockedMilestones = milestones.filter((m) => m.unlocked).length;

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader
          title={t("progress.title")}
          description={t("progress.subtitle")}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/learning"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {t("footer.learning")}
              </Link>
              <Link
                to="/explorer"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                {t("footer.explorer")}
              </Link>
            </div>
          }
        />

        {/* Top KPI Overview */}
        <section
          aria-label="Overall progress metrics"
          data-testid="progress-kpi-grid"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">{t("progress.lessonsCompleted")}</span>
              <BookOpen className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p
              data-testid="kpi-lessons-completed"
              className="mt-2 text-2xl font-semibold text-[var(--text-primary)]"
            >
              {lessons.completed_lessons} / {lessons.total_lessons}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {lessons.completion_pct}%
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">{t("progress.assessmentsPassed")}</span>
              <ClipboardCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p
              data-testid="kpi-assessments-passed"
              className="mt-2 text-2xl font-semibold text-[var(--text-primary)]"
            >
              {assessments.passed_assessments} / {assessments.total_assessments}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {assessments.total_attempts > 0
                ? `Avg ${assessments.average_score_pct}% • Best ${assessments.best_score_pct}%`
                : "No attempts submitted yet"}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">Flashcards Reviewed</span>
              <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p
              data-testid="kpi-flashcards-reviewed"
              className="mt-2 text-2xl font-semibold text-[var(--text-primary)]"
            >
              {flashcards.total_reviewed} / {flashcards.total_cards}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {flashcards.due_count} due • {flashcards.mastered_count} mastered
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">Saved 3D Bookmarks</span>
              <Bookmark className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p
              data-testid="kpi-bookmarks-count"
              className="mt-2 text-2xl font-semibold text-[var(--text-primary)]"
            >
              {bookmarks.count}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Synced across 3D Explorer & lessons
            </p>
          </div>
        </section>

        {/* Learning Paths Progress */}
        <section
          aria-label="Learning path progress"
          className="mt-8 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Learning Paths Progress
            </h2>
            <Link to="/learning" className="text-xs font-medium text-[var(--accent)] hover:underline">
              Browse all paths
            </Link>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {lessons.paths.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)]/40 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="accent">{p.difficulty_level}</Badge>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {p.completed_lessons} / {p.total_lessons} lessons ({p.completion_pct}%)
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">{p.title}</h3>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                    <div
                      className="h-full bg-[var(--accent)] transition-all"
                      style={{ width: `${p.completion_pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-[var(--text-muted)]">
                    {p.next_lesson_title ? `Next: ${p.next_lesson_title}` : "Path completed"}
                  </span>
                  <Link
                    to={
                      p.next_lesson_id
                        ? `/learning/${p.slug}/lessons/${p.next_lesson_id}`
                        : `/learning/${p.slug}`
                    }
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    {p.completed_lessons === 0
                      ? "Start"
                      : p.next_lesson_id
                      ? "Continue"
                      : "Review"}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Assessments & Saved 3D Bookmarks */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section
            aria-label="Recent assessment attempts"
            data-testid="progress-recent-assessments"
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Recent Assessments
              </h2>
              <Link to="/quizzes" className="text-xs font-medium text-[var(--accent)] hover:underline">
                All assessments
              </Link>
            </div>

            {assessments.recent_attempts.length === 0 ? (
              <div className="mt-4 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] p-5 text-center">
                <p className="text-xs text-[var(--text-secondary)]">
                  You have not submitted any assessments yet.
                </p>
                <Link
                  to="/quizzes"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)]"
                >
                  Take Your First Assessment
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--divider)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                {assessments.recent_attempts.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {att.assessment?.title || `Assessment #${att.assessment_id ?? att.quiz_id}`}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Attempt #{att.attempt_number} • {Math.round(att.score_percent)}%
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={att.passed ? "success" : "warning"}>
                        {att.passed ? "Passed" : "Review"}
                      </Badge>
                      <Link
                        to={`/quizzes/attempts/${att.id}`}
                        className="text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        Review
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            aria-label="Saved 3D anatomical bookmarks"
            data-testid="progress-bookmarks-section"
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Saved 3D Structures ({bookmarks.count})
              </h2>
              <Link to="/explorer" className="text-xs font-medium text-[var(--accent)] hover:underline">
                Open 3D Explorer
              </Link>
            </div>

            {bookmarks.items.length === 0 ? (
              <div className="mt-4 rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] p-5 text-center">
                <p className="text-xs text-[var(--text-secondary)]">
                  No 3D structures bookmarked yet. Save structures from lessons or the 3D Explorer.
                </p>
                <Link
                  to="/explorer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)]"
                >
                  Explore 3D Anatomy
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--divider)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                {bookmarks.items.map((bm) => {
                  const st = bm.structure;
                  if (!st) return null;
                  return (
                    <div
                      key={bm.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {st.name}
                          </span>
                          <span className="font-mono-tech text-[10px] text-[var(--accent)]">
                            {st.ta98_code}
                          </span>
                        </div>
                        <p className="truncate text-[11px] italic text-[var(--text-muted)]">
                          {st.latin_name}
                        </p>
                      </div>
                      <Link
                        to={buildExplorerLessonUrl({ structureSlug: st.slug })}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect in 3D
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Milestones */}
        <section
          aria-label="Learning milestones"
          data-testid="progress-milestones"
          className="mt-8 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Learning Milestones ({unlockedMilestones}/{milestones.length} unlocked)
              </h2>
            </div>
            <Link to="/flashcards" className="text-xs font-medium text-[var(--accent)] hover:underline">
              Study Flashcards
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {milestones.map((m) => (
              <div
                key={m.id}
                data-testid={`milestone-${m.id}`}
                data-unlocked={String(m.unlocked)}
                className={`rounded-[var(--radius-sm)] border p-3.5 ${
                  m.unlocked
                    ? "border-[var(--success)]/40 bg-[var(--success-soft)]/50"
                    : "border-[var(--border)] bg-[var(--bg-surface-muted)]/40 opacity-75"
                }`}
              >
                <div className="flex items-center gap-2">
                  {m.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{m.title}</span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{m.description}</p>
              </div>
            ))}
          </div>
        </section>
      </PageContainer>
    </main>
  );
}
