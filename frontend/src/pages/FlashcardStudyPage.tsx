import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  HelpCircle,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import {
  ApiError,
  fetchFlashcardDeckDetailApi,
  fetchFlashcardReviewsApi,
  recordFlashcardReviewApi,
} from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import type { FlashcardRating, FlashcardReviewRecord } from "../types/anatomy";

export function FlashcardStudyPage() {
  const { deckSlug } = useParams<{ deckSlug: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);

  const [studyFilter, setStudyFilter] = useState<"all" | "due">("all");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<FlashcardReviewRecord | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const {
    data: deck,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["flashcard-deck-detail", deckSlug],
    queryFn: () => fetchFlashcardDeckDetailApi(deckSlug!),
    enabled: Boolean(deckSlug),
  });

  const { data: deckReviewsRes } = useQuery({
    queryKey: ["flashcard-reviews", token, deck?.id],
    queryFn: () => fetchFlashcardReviewsApi(token!, { deckId: deck!.id }),
    enabled: isAuthenticated && Boolean(deck?.id),
    retry: false,
  });

  const reviewByCardId = useMemo(() => {
    const map = new Map<number, FlashcardReviewRecord>();
    for (const r of deckReviewsRes?.data ?? []) {
      map.set(r.flashcard_id, r);
    }
    return map;
  }, [deckReviewsRes]);

  const studyCards = useMemo(() => {
    const all = deck?.cards ?? [];
    if (studyFilter === "all" || !isAuthenticated) return all;
    const nowMs = Date.now();
    return all.filter((card) => {
      const rev = reviewByCardId.get(card.id);
      if (!rev) return true;
      return new Date(rev.next_review_at).getTime() <= nowMs;
    });
  }, [deck, studyFilter, isAuthenticated, reviewByCardId]);

  const reviewMutation = useMutation({
    mutationFn: ({ cardId, rating }: { cardId: number; rating: FlashcardRating }) =>
      recordFlashcardReviewApi(token!, cardId, rating),
    onSuccess: (updated) => {
      setLastFeedback(updated);
      setSessionExpired(false);
      void queryClient.invalidateQueries({ queryKey: ["flashcard-reviews"] });
      setIsFlipped(false);
      setShowHint(false);
      if (currentIdx < studyCards.length - 1) {
        setCurrentIdx((i) => i + 1);
      } else {
        setSessionFinished(true);
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 401) {
        setSessionExpired(true);
        void logout();
      }
    },
  });

  if (isLoading) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="info">Loading flashcard deck...</StateNotice>
        </PageContainer>
      </main>
    );
  }

  if (isError || !deck) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to="/flashcards"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Flashcard Decks
          </Link>
          <StateNotice tone="danger" title="Unable to load deck" className="mt-4">
            <p>{error instanceof Error ? error.message : "Flashcard deck not found."}</p>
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

  const safeIdx = Math.min(currentIdx, Math.max(0, studyCards.length - 1));
  const activeCard = studyCards[safeIdx] ?? null;
  const activeReview = activeCard ? reviewByCardId.get(activeCard.id) : undefined;

  function resetSession() {
    setCurrentIdx(0);
    setIsFlipped(false);
    setShowHint(false);
    setSessionFinished(false);
    setLastFeedback(null);
  }

  return (
    <main className="py-10">
      <PageContainer size="narrow">
        <Link
          to="/flashcards"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Flashcard Decks
        </Link>

        <header className="mt-4 flex flex-col gap-3 border-b border-[var(--divider)] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{deck.difficulty_level}</Badge>
              <Badge tone="neutral">{deck.card_count} cards</Badge>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {deck.title}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{deck.description}</p>
          </div>

          {isAuthenticated && (
            <div
              role="group"
              aria-label="Filter cards in study session"
              className="inline-flex shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] p-0.5"
            >
              {(
                [
                  { id: "all", label: "All Cards" },
                  { id: "due", label: "Due / New" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStudyFilter(opt.id);
                    resetSession();
                  }}
                  className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 text-xs font-medium transition-colors ${
                    studyFilter === opt.id
                      ? "bg-[var(--accent)] text-[var(--text-inverse)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </header>

        {sessionExpired && (
          <StateNotice tone="warning" title="Your session expired" className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>Sign in again to continue saving spaced-repetition ratings.</p>
              <Link
                to="/auth"
                state={{ from: location }}
                className="rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)]"
              >
                Sign In Again
              </Link>
            </div>
          </StateNotice>
        )}

        {lastFeedback && (
          <div
            role="status"
            data-testid="review-feedback-banner"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            <span>
              Saved <strong className="uppercase">{lastFeedback.rating}</strong> — Streak{" "}
              <strong>{lastFeedback.streak}</strong> •{" "}
              {lastFeedback.interval_days > 0
                ? `Next review in ${lastFeedback.interval_days}d`
                : "Next review in 10 minutes"}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Server-scheduled ({new Date(lastFeedback.next_review_at).toLocaleString()})
            </span>
          </div>
        )}

        {studyCards.length === 0 ? (
          <StateNotice tone="success" title="All caught up!" className="mt-6">
            <p>No cards are currently due in this deck.</p>
            <button
              type="button"
              onClick={() => {
                setStudyFilter("all");
                resetSession();
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)]"
            >
              Study All Cards
            </button>
          </StateNotice>
        ) : sessionFinished ? (
          <section
            data-testid="flashcard-session-complete"
            className="mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-6 text-center"
          >
            <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--success)]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
              Study Session Complete
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              You reviewed all {studyCards.length} cards in {deck.title}. Your intervals are saved
              on the server.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={resetSession}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Study Deck Again
              </button>
              <Link
                to="/flashcards"
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                View Progress Dashboard
              </Link>
            </div>
          </section>
        ) : activeCard ? (
          <>
            <div className="mt-5 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-mono-tech font-medium">
                Card {safeIdx + 1} of {studyCards.length}
              </span>
              {activeReview ? (
                <span>
                  Last: <strong className="capitalize">{activeReview.rating}</strong> • Streak{" "}
                  {activeReview.streak}
                </span>
              ) : (
                <span>New card</span>
              )}
            </div>

            <article
              data-testid="flashcard-card"
              className="mt-2.5 flex min-h-[280px] flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{activeCard.card_type}</Badge>
                    <Badge tone={isFlipped ? "success" : "accent"}>
                      {isFlipped ? "Answer" : "Prompt"}
                    </Badge>
                  </div>
                  {activeCard.structure?.slug && (
                    <Link
                      to={buildExplorerLessonUrl({ structureSlug: activeCard.structure.slug })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Inspect in 3D
                    </Link>
                  )}
                </div>

                <h2 className="mt-4 text-base font-semibold leading-relaxed text-[var(--text-primary)] sm:text-lg">
                  {activeCard.prompt}
                </h2>

                {!isFlipped && activeCard.hint && (
                  <div className="mt-4">
                    {showHint ? (
                      <p className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Hint: </strong>
                        {activeCard.hint}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowHint(true)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
                      >
                        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Show Hint
                      </button>
                    )}
                  </div>
                )}

                {isFlipped && (
                  <div
                    data-testid="flashcard-answer"
                    className="mt-5 rounded-[var(--radius-sm)] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 text-sm leading-relaxed text-[var(--text-primary)]"
                  >
                    {activeCard.answer}
                  </div>
                )}
              </div>

              <div className="mt-6 border-t border-[var(--divider)] pt-4">
                {!isFlipped ? (
                  <button
                    type="button"
                    data-testid="flip-card-btn"
                    onClick={() => setIsFlipped(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Flip to Reveal Answer
                  </button>
                ) : isAuthenticated ? (
                  <div className="space-y-2">
                    <p className="text-center text-[11px] text-[var(--text-muted)]">
                      Rate your recall (next interval is computed by the server):
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={reviewMutation.isPending}
                        data-testid="rate-again-btn"
                        onClick={() =>
                          reviewMutation.mutate({ cardId: activeCard.id, rating: "again" })
                        }
                        className="rounded-[var(--radius-sm)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:border-[var(--danger)] disabled:opacity-50"
                      >
                        Again
                        <span className="block text-[10px] font-normal opacity-80">Reset (+10m)</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewMutation.isPending}
                        data-testid="rate-good-btn"
                        onClick={() =>
                          reviewMutation.mutate({ cardId: activeCard.id, rating: "good" })
                        }
                        className="rounded-[var(--radius-sm)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)] disabled:opacity-50"
                      >
                        Good
                        <span className="block text-[10px] font-normal opacity-80">Standard step</span>
                      </button>
                      <button
                        type="button"
                        disabled={reviewMutation.isPending}
                        data-testid="rate-easy-btn"
                        onClick={() =>
                          reviewMutation.mutate({ cardId: activeCard.id, rating: "easy" })
                        }
                        className="rounded-[var(--radius-sm)] border border-[var(--success)]/40 bg-[var(--success-soft)] px-3 py-2 text-xs font-semibold text-[var(--success)] hover:border-[var(--success)] disabled:opacity-50"
                      >
                        Easy
                        <span className="block text-[10px] font-normal opacity-80">Extended step</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to="/auth"
                      state={{ from: location }}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)]"
                    >
                      Sign In to Rate & Save Schedule
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFlipped(false);
                        setShowHint(false);
                        if (safeIdx < studyCards.length - 1) setCurrentIdx(safeIdx + 1);
                        else setSessionFinished(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
                    >
                      Next Card
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </article>

            {reviewMutation.isError && !sessionExpired && (
              <StateNotice tone="danger" title="Failed to save review" className="mt-4">
                {reviewMutation.error instanceof Error
                  ? reviewMutation.error.message
                  : "Please try again."}
              </StateNotice>
            )}

            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => {
                  setCurrentIdx((i) => Math.max(0, i - 1));
                  setIsFlipped(false);
                  setShowHint(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={safeIdx >= studyCards.length - 1}
                onClick={() => {
                  setCurrentIdx((i) => Math.min(studyCards.length - 1, i + 1));
                  setIsFlipped(false);
                  setShowHint(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-40"
              >
                Skip / Next
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : null}
      </PageContainer>
    </main>
  );
}
