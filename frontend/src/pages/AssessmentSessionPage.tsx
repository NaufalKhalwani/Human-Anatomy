import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  RefreshCw,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { Quiz3DIdentifier } from "../components/assessment/Quiz3DIdentifier";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { FALLBACK_STRUCTURES } from "../data/anatomyCatalog";
import { FEMALE_EXPANSION_FALLBACK_STRUCTURES } from "../data/modelVariants";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import {
  fetchAssessmentAttemptDetailApi,
  fetchAssessmentDetailApi,
  submitAssessmentAttemptApi,
} from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type {
  AssessmentAnswerPayload,
  AssessmentQuestion,
  GradedAttemptResult,
} from "../types/anatomy";

interface LocalAnswerState {
  optionIds: number[];
  structureSlug: string;
}

const STRUCTURE_NAME_BY_SLUG = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES].map((s) => [s.slug, s.name])
);

function questionTypeLabel(type: AssessmentQuestion["question_type"]): string {
  switch (type) {
    case "multiple_choice":
      return "Multiple Choice";
    case "true_false":
      return "True / False";
    case "multi_select":
      return "Multi-Select";
    case "identify_3d":
      return "3D Identification";
  }
}

function isQuestionAnswered(q: AssessmentQuestion, state?: LocalAnswerState): boolean {
  if (!state) return false;
  if (q.question_type === "identify_3d") {
    return state.structureSlug.trim().length > 0;
  }
  return state.optionIds.length > 0;
}

export function AssessmentSessionPage() {
  const { assessmentSlug, attemptId } = useParams<{
    assessmentSlug?: string;
    attemptId?: string;
  }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);

  const isReviewRoute = Boolean(attemptId);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersByQId, setAnswersByQId] = useState<Record<number, LocalAnswerState>>({});
  const [submittedResult, setSubmittedResult] = useState<GradedAttemptResult | null>(null);

  const {
    data: assessment,
    isLoading: isAssessmentLoading,
    isError: isAssessmentError,
    error: assessmentError,
    refetch: refetchAssessment,
  } = useQuery({
    queryKey: ["assessment-detail", assessmentSlug],
    queryFn: () => fetchAssessmentDetailApi(assessmentSlug!),
    enabled: Boolean(assessmentSlug) && !isReviewRoute,
  });

  const {
    data: historicalAttempt,
    isLoading: isAttemptLoading,
    isError: isAttemptError,
    error: attemptError,
    refetch: refetchAttempt,
  } = useQuery({
    queryKey: ["assessment-attempt-detail", attemptId, token],
    queryFn: () => fetchAssessmentAttemptDetailApi(token!, attemptId!),
    enabled: isReviewRoute && isAuthenticated && Boolean(attemptId),
  });

  const submitMutation = useMutation({
    mutationFn: (payload: AssessmentAnswerPayload[]) =>
      submitAssessmentAttemptApi(token!, assessment!.slug, payload),
    onSuccess: (result) => {
      setSubmittedResult(result);
      void queryClient.invalidateQueries({ queryKey: ["assessment-attempts"] });
    },
  });

  const optionLabelMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const q of assessment?.questions ?? []) {
      for (const opt of q.options ?? []) {
        map.set(opt.id, opt.option_text);
      }
    }
    return map;
  }, [assessment]);

  const activeResult = isReviewRoute ? historicalAttempt ?? null : submittedResult;

  if ((isReviewRoute && isAttemptLoading) || (!isReviewRoute && isAssessmentLoading)) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="info">
            {isReviewRoute ? "Loading graded attempt..." : "Loading assessment..."}
          </StateNotice>
        </PageContainer>
      </main>
    );
  }

  if (isReviewRoute && (isAttemptError || !historicalAttempt)) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Assessments
          </Link>
          <StateNotice tone="danger" title="Unable to load attempt results" className="mt-4">
            <p>{attemptError instanceof Error ? attemptError.message : "Attempt not found."}</p>
            <button
              type="button"
              onClick={() => void refetchAttempt()}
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

  // Render Server-Graded Results & Explanations View
  if (activeResult) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Assessments
          </Link>

          <section
            data-testid="assessment-result-summary"
            className="mt-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={activeResult.passed ? "success" : "warning"}>
                    {activeResult.passed ? "Passed" : "Review Needed"}
                  </Badge>
                  <Badge tone="neutral">Attempt #{activeResult.attempt_number}</Badge>
                  <Badge tone="neutral">Pass threshold: {activeResult.passing_score_pct}%</Badge>
                </div>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {activeResult.assessment_title}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Completed {new Date(activeResult.completed_at).toLocaleString()}
                </p>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface-muted)] px-5 py-3 text-center">
                <div className="flex items-center justify-center gap-1.5 text-2xl font-bold text-[var(--text-primary)]">
                  <Award className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                  {Math.round(activeResult.score_percent)}%
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {activeResult.score} / {activeResult.max_score} pts
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--divider)] pt-4">
              <button
                type="button"
                data-testid="retake-assessment-btn"
                onClick={() => {
                  if (isReviewRoute && activeResult.assessment_slug) {
                    navigate(`/quizzes/${activeResult.assessment_slug}`);
                  } else {
                    setSubmittedResult(null);
                    setAnswersByQId({});
                    setCurrentIndex(0);
                    submitMutation.reset();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retake Assessment
              </button>
              <Link
                to="/quizzes"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                All Assessments & History
              </Link>
            </div>
          </section>

          <section aria-label="Question review and explanations" className="mt-6 space-y-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Detailed Review ({activeResult.review.length} Questions)
            </h2>
            {activeResult.review.map((item, idx) => (
              <article
                key={item.question_id}
                data-testid={`review-item-${idx}`}
                className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tech text-xs font-medium text-[var(--text-muted)]">
                      Q{idx + 1}
                    </span>
                    <Badge tone="neutral">{questionTypeLabel(item.question_type)}</Badge>
                    <Badge tone={item.is_correct ? "success" : "danger"}>
                      {item.is_correct ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      {item.points_earned}/{item.max_points} pts
                    </Badge>
                  </div>

                  {item.correct_structure_slug && (
                    <Link
                      to={buildExplorerLessonUrl({ structureSlug: item.correct_structure_slug })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Inspect in 3D Explorer
                    </Link>
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">
                  {item.question}
                </h3>

                <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                  {item.question_type === "identify_3d" ? (
                    <>
                      <p>
                        <strong className="text-[var(--text-primary)]">Your selection:</strong>{" "}
                        {item.selected_structure_slug
                          ? STRUCTURE_NAME_BY_SLUG.get(item.selected_structure_slug) ??
                            item.selected_structure_slug
                          : "Unanswered"}
                      </p>
                      <p>
                        <strong className="text-[var(--text-primary)]">Correct structure:</strong>{" "}
                        {item.correct_structure_slug
                          ? STRUCTURE_NAME_BY_SLUG.get(item.correct_structure_slug) ??
                            item.correct_structure_slug
                          : "—"}
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        <strong className="text-[var(--text-primary)]">Your answer:</strong>{" "}
                        {item.selected_option_ids && item.selected_option_ids.length > 0
                          ? item.selected_option_ids
                              .map((id) => optionLabelMap.get(id) ?? `Option #${id}`)
                              .join(", ")
                          : "Unanswered"}
                      </p>
                      {!item.is_correct && item.correct_option_ids && (
                        <p>
                          <strong className="text-[var(--text-primary)]">Correct answer:</strong>{" "}
                          {item.correct_option_ids
                            .map((id) => optionLabelMap.get(id) ?? `Option #${id}`)
                            .join(", ")}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Explanation: </strong>
                  {item.explanation}
                  {item.reference_text && (
                    <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                      Reference: {item.reference_text}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </section>
        </PageContainer>
      </main>
    );
  }

  if (isAssessmentError || !assessment || assessment.questions.length === 0) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Assessments
          </Link>
          <StateNotice tone="danger" title="Unable to load assessment" className="mt-4">
            <p>
              {assessmentError instanceof Error ? assessmentError.message : "Assessment not found."}
            </p>
            <button
              type="button"
              onClick={() => void refetchAssessment()}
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

  const questions = assessment.questions;
  const activeQuestion = questions[currentIndex] ?? questions[0];
  const activeAnswer = answersByQId[activeQuestion.id] ?? { optionIds: [], structureSlug: "" };
  const answeredCount = questions.filter((q) => isQuestionAnswered(q, answersByQId[q.id])).length;

  function setSingleOption(questionId: number, optionId: number) {
    setAnswersByQId((prev) => ({
      ...prev,
      [questionId]: { optionIds: [optionId], structureSlug: "" },
    }));
  }

  function toggleMultiOption(questionId: number, optionId: number) {
    setAnswersByQId((prev) => {
      const existing = prev[questionId]?.optionIds ?? [];
      const next = existing.includes(optionId)
        ? existing.filter((id) => id !== optionId)
        : [...existing, optionId];
      return {
        ...prev,
        [questionId]: { optionIds: next, structureSlug: "" },
      };
    });
  }

  function set3DStructure(questionId: number, slug: string) {
    setAnswersByQId((prev) => ({
      ...prev,
      [questionId]: { optionIds: [], structureSlug: slug },
    }));
  }

  function handleSubmit() {
    if (!isAuthenticated) {
      navigate("/auth", { state: { from: location } });
      return;
    }

    const payload: AssessmentAnswerPayload[] = [];
    for (const q of questions) {
      const ans = answersByQId[q.id];
      if (!ans) continue;
      if (q.question_type === "identify_3d") {
        if (ans.structureSlug.trim()) {
          payload.push({
            question_id: q.id,
            selected_structure_slug: ans.structureSlug.trim(),
          });
        }
      } else if (q.question_type === "multi_select") {
        if (ans.optionIds.length > 0) {
          payload.push({
            question_id: q.id,
            selected_option_ids: ans.optionIds,
          });
        }
      } else if (ans.optionIds.length === 1) {
        payload.push({
          question_id: q.id,
          selected_option_id: ans.optionIds[0],
        });
      }
    }

    if (payload.length === 0) return;
    submitMutation.mutate(payload);
  }

  return (
    <main className="py-10">
      <PageContainer size="narrow">
        <Link
          to="/quizzes"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Assessments
        </Link>

        <header className="mt-4 border-b border-[var(--divider)] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{assessment.difficulty_level}</Badge>
            <Badge tone="neutral">
              {answeredCount} / {questions.length} answered
            </Badge>
            <Badge tone="neutral">Pass: {assessment.passing_score_pct}%</Badge>
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {assessment.title}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{assessment.description}</p>
        </header>

        {/* Question Stepper */}
        <nav aria-label="Question navigation" className="mt-5 flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const answered = isQuestionAnswered(q, answersByQId[q.id]);
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`h-8 min-w-8 rounded-[var(--radius-sm)] border px-2 text-xs font-medium transition-colors ${
                  isCurrent
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                    : answered
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </nav>

        {/* Active Question Card */}
        <section
          data-testid="active-question-card"
          className="mt-5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-xs font-medium text-[var(--text-muted)]">
              Question {currentIndex + 1} of {questions.length}
            </span>
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{questionTypeLabel(activeQuestion.question_type)}</Badge>
              <Badge tone="neutral">{activeQuestion.points} pt{activeQuestion.points > 1 ? "s" : ""}</Badge>
            </div>
          </div>

          <h2 className="mt-3 text-base font-semibold leading-snug text-[var(--text-primary)]">
            {activeQuestion.question}
          </h2>

          {activeQuestion.question_type === "multi_select" && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Select all options that apply. Full credit requires selecting every correct option.
            </p>
          )}

          <div className="mt-4">
            {activeQuestion.question_type === "identify_3d" ? (
              <Quiz3DIdentifier
                selectedSlug={activeAnswer.structureSlug}
                preferredVariant={assessment.slug.includes("female") ? "female_hra" : "male"}
                onSelectSlug={(slug) => set3DStructure(activeQuestion.id, slug)}
              />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(activeQuestion.options ?? []).map((opt) => {
                  const isSelected = activeAnswer.optionIds.includes(opt.id);
                  const isMulti = activeQuestion.question_type === "multi_select";
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role={isMulti ? "checkbox" : "radio"}
                      aria-checked={isSelected}
                      onClick={() =>
                        isMulti
                          ? toggleMultiOption(activeQuestion.id, opt.id)
                          : setSingleOption(activeQuestion.id, opt.id)
                      }
                      className={`flex items-center gap-2.5 rounded-[var(--radius-sm)] border px-3.5 py-3 text-left text-xs transition-colors ${
                        isSelected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                          : "border-[var(--border)] bg-[var(--bg-surface-muted)]/50 text-[var(--text-primary)] hover:border-[var(--accent)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-4 w-4 shrink-0 items-center justify-center border text-[10px] ${
                          isMulti ? "rounded-[3px]" : "rounded-full"
                        } ${
                          isSelected
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--text-inverse)]"
                            : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        {isSelected ? "✓" : ""}
                      </span>
                      <span>{opt.option_text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {submitMutation.isError && (
          <StateNotice tone="danger" title="Submission failed" className="mt-4">
            {submitMutation.error instanceof Error
              ? submitMutation.error.message
              : "Could not submit assessment."}
          </StateNotice>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider)] pt-5">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </button>

          <div className="flex items-center gap-2">
            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                data-testid="next-question-btn"
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                Next Question
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              data-testid="submit-assessment-btn"
              disabled={answeredCount === 0 || submitMutation.isPending}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {submitMutation.isPending
                ? "Grading..."
                : isAuthenticated
                ? `Submit Assessment (${answeredCount}/${questions.length})`
                : "Sign In to Submit"}
            </button>
          </div>
        </div>
      </PageContainer>
    </main>
  );
}
