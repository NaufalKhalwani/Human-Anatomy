import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  History,
  RefreshCw,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { fetchAssessmentAttemptsApi, fetchAssessmentsApi } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";
import type { KnowledgeLevel } from "../types/anatomy";

export function QuizPage() {
  const [difficulty, setDifficulty] = useState<KnowledgeLevel | "">("");

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);
  const { language, t } = useI18n();

  const {
    data: assessments = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["assessments", difficulty, language],
    queryFn: () => fetchAssessmentsApi(difficulty ? { difficulty } : undefined),
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["assessment-attempts", token],
    queryFn: () => fetchAssessmentAttemptsApi(token!),
    enabled: isAuthenticated,
  });

  const bestByAssessmentId = useMemo(() => {
    const map = new Map<number, { bestPct: number; count: number; passed: boolean }>();
    for (const att of attempts) {
      const aId = att.assessment_id ?? att.quiz_id;
      const cur = map.get(aId);
      if (!cur) {
        map.set(aId, { bestPct: att.score_percent, count: 1, passed: att.passed });
      } else {
        map.set(aId, {
          bestPct: Math.max(cur.bestPct, att.score_percent),
          count: cur.count + 1,
          passed: cur.passed || att.passed,
        });
      }
    }
    return map;
  }, [attempts]);

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader
          title={t("quizzes.title")}
          description={t("quizzes.subtitle")}
          actions={
            <div
              role="group"
              aria-label="Filter assessment difficulty"
              className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
            >
              {(
                [
                  { id: "", label: t("common.viewAll") },
                  { id: "beginner", label: t("common.difficulty.beginner") },
                  { id: "intermediate", label: t("common.difficulty.intermediate") },
                  { id: "advanced", label: t("common.difficulty.advanced") },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id || "all"}
                  type="button"
                  onClick={() => setDifficulty(opt.id)}
                  className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
                    difficulty === opt.id
                      ? "bg-[var(--accent)] text-[var(--text-inverse)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        />

        {!isAuthenticated && (
          <StateNotice tone="info" title="Sign in to save graded attempts" className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                You can preview any assessment as a guest. Sign in to submit answers for server-side
                grading, view explanations, and track retake history.
              </p>
              <Link
                to="/auth"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              >
                Sign In
              </Link>
            </div>
          </StateNotice>
        )}

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
              />
            ))}
          </div>
        ) : isError ? (
          <StateNotice tone="danger" title="Unable to load assessments">
            <p>{error instanceof Error ? error.message : "Failed to reach the assessment API."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </StateNotice>
        ) : assessments.length === 0 ? (
          <StateNotice tone="info" title="No assessments found">
            No assessments match the selected difficulty filter.
          </StateNotice>
        ) : (
          <section aria-label="Assessment catalog" className="grid gap-4 md:grid-cols-2">
            {assessments.map((assessment) => {
              const stats = bestByAssessmentId.get(assessment.id);
              return (
                <article
                  key={assessment.id}
                  data-testid={`assessment-card-${assessment.slug}`}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{assessment.difficulty_level}</Badge>
                        <Badge tone="neutral">{assessment.question_count} questions</Badge>
                        <Badge tone="neutral">Pass: {assessment.passing_score_pct}%</Badge>
                      </div>
                      {stats?.passed && (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Best {Math.round(stats.bestPct)}%
                        </Badge>
                      )}
                    </div>

                    <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                      {assessment.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {assessment.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--divider)] pt-4">
                    <span className="text-xs text-[var(--text-muted)]">
                      {stats
                        ? `${stats.count} ${stats.count === 1 ? "attempt" : "attempts"} • Best ${Math.round(stats.bestPct)}%`
                        : "Server-graded • Unlimited retakes"}
                    </span>
                    <Link
                      to={`/quizzes/${assessment.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {stats ? "Retake Assessment" : "Start Assessment"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {isAuthenticated && (
          <section
            aria-label="Assessment attempt history"
            data-testid="attempt-history-section"
            className="mt-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Your Attempt History ({attempts.length})
              </h2>
            </div>

            {attempts.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Complete any assessment above to see your graded scores, explanations, and retake
                progress here.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[var(--divider)] rounded-[var(--radius-sm)] border border-[var(--border)]">
                {attempts.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {att.assessment?.title || `Assessment #${att.assessment_id ?? att.quiz_id}`}
                        </span>
                        <Badge tone="neutral">Attempt #{att.attempt_number}</Badge>
                        <Badge tone={att.passed ? "success" : "warning"}>
                          {att.passed ? "Passed" : "Review Needed"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Score: {att.score}/{att.max_score || att.total_questions} (
                        {Math.round(att.score_percent)}%) •{" "}
                        {new Date(att.completed_at).toLocaleString()}
                      </p>
                    </div>
                    <Link
                      to={`/quizzes/attempts/${att.id}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      Review Results
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </PageContainer>
    </main>
  );
}
