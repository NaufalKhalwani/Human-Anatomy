import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import {
  ApiError,
  deleteFlashcardReviewApi,
  fetchFlashcardDecksApi,
  fetchFlashcardReviewsApi,
} from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";
import type { KnowledgeLevel } from "../types/anatomy";

export function FlashcardsPage() {
  const [difficulty, setDifficulty] = useState<KnowledgeLevel | "">("");
  const queryClient = useQueryClient();

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);
  const { language, t } = useI18n();

  const {
    data: decks = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["flashcard-decks", difficulty, language],
    queryFn: () => fetchFlashcardDecksApi(difficulty ? { difficulty } : undefined),
  });

  const {
    data: reviewsRes,
    isError: isReviewsError,
    error: reviewsError,
  } = useQuery({
    queryKey: ["flashcard-reviews", token],
    queryFn: () => fetchFlashcardReviewsApi(token!),
    enabled: isAuthenticated,
    retry: false,
  });

  // Gracefully clear expired sessions on 401
  useEffect(() => {
    if (isReviewsError && reviewsError instanceof ApiError && reviewsError.status === 401) {
      void logout();
    }
  }, [isReviewsError, reviewsError, logout]);

  const deleteReviewMutation = useMutation({
    mutationFn: (reviewId: number) => deleteFlashcardReviewApi(token!, reviewId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["flashcard-reviews"] });
    },
  });

  const reviews = reviewsRes?.data ?? [];
  const summary = reviewsRes?.summary ?? { total_reviewed: 0, due_count: 0, mastered_count: 0 };

  const totalCatalogCards = useMemo(
    () => decks.reduce((acc, d) => acc + d.card_count, 0),
    [decks]
  );

  const reviewedByDeckId = useMemo(() => {
    const map = new Map<number, { reviewed: number; due: number }>();
    const nowMs = Date.now();
    for (const r of reviews) {
      const deckId = r.flashcard?.deck_id;
      if (!deckId) continue;
      const cur = map.get(deckId) ?? { reviewed: 0, due: 0 };
      const isDue = new Date(r.next_review_at).getTime() <= nowMs;
      map.set(deckId, {
        reviewed: cur.reviewed + 1,
        due: cur.due + (isDue ? 1 : 0),
      });
    }
    return map;
  }, [reviews]);

  const deckSlugById = useMemo(
    () => new Map(decks.map((d) => [d.id, d.slug])),
    [decks]
  );

  return (
    <main className="py-10">
      <PageContainer>
        <PageHeader
          title={t("flashcards.title")}
          description={t("flashcards.subtitle")}
          actions={
            <div
              role="group"
              aria-label="Filter deck difficulty"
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

        {!isAuthenticated ? (
          <StateNotice tone="info" title="Sign in to track spaced-repetition reviews" className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>
                You can browse and flip all flashcard decks as a guest. Sign in to record Again /
                Good / Easy ratings and persist your server-scheduled review intervals.
              </p>
              <Link
                to="/auth"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              >
                Sign In
              </Link>
            </div>
          </StateNotice>
        ) : (
          <section
            aria-label="Flashcard review progress dashboard"
            data-testid="flashcard-progress-dashboard"
            className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Cards Reviewed</p>
              <p
                data-testid="stat-total-reviewed"
                className="mt-1 text-2xl font-semibold text-[var(--text-primary)]"
              >
                {summary.total_reviewed}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                of {totalCatalogCards} cards in view
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Due for Review</p>
              <p
                data-testid="stat-due-count"
                className="mt-1 text-2xl font-semibold text-[var(--text-primary)]"
              >
                {summary.due_count}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Scheduled ready now
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Mastered (Streak ≥ 2)</p>
              <p
                data-testid="stat-mastered-count"
                className="mt-1 text-2xl font-semibold text-[var(--text-primary)]"
              >
                {summary.mastered_count}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Consecutive Good/Easy ratings
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Active Decks</p>
              <p className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                {decks.length}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Linked to verified 3D anatomy
              </p>
            </div>
          </section>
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
          <StateNotice tone="danger" title="Unable to load flashcard decks">
            <p>{error instanceof Error ? error.message : "Failed to reach the flashcard API."}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </StateNotice>
        ) : decks.length === 0 ? (
          <StateNotice tone="info" title="No flashcard decks found">
            No decks match the selected difficulty filter.
          </StateNotice>
        ) : (
          <section aria-label="Flashcard deck catalog" className="grid gap-4 md:grid-cols-2">
            {decks.map((deck) => {
              const deckStats = reviewedByDeckId.get(deck.id);
              const pct =
                deck.card_count > 0 && deckStats
                  ? Math.round((deckStats.reviewed / deck.card_count) * 100)
                  : 0;
              return (
                <article
                  key={deck.id}
                  data-testid={`flashcard-deck-${deck.slug}`}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{deck.difficulty_level}</Badge>
                        <Badge tone="neutral">{deck.card_count} cards</Badge>
                      </div>
                      {deckStats && deckStats.due > 0 ? (
                        <Badge tone="warning">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {deckStats.due} due
                        </Badge>
                      ) : deckStats && deckStats.reviewed === deck.card_count ? (
                        <Badge tone="success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Reviewed
                        </Badge>
                      ) : null}
                    </div>

                    <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                      {deck.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {deck.description}
                    </p>

                    {isAuthenticated && (
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>
                            {deckStats?.reviewed ?? 0} / {deck.card_count} reviewed
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                          <div
                            className="h-full bg-[var(--accent)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--divider)] pt-4">
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      Spaced repetition
                    </span>
                    <Link
                      to={`/flashcards/${deck.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
                    >
                      Study Deck
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {isAuthenticated && reviews.length > 0 && (
          <section
            aria-label="Scheduled review history"
            data-testid="flashcard-review-list"
            className="mt-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Your Scheduled Reviews ({reviews.length})
              </h2>
            </div>

            <div className="mt-4 divide-y divide-[var(--divider)] rounded-[var(--radius-sm)] border border-[var(--border)]">
              {reviews.map((rev) => {
                const deckSlug = rev.flashcard ? deckSlugById.get(rev.flashcard.deck_id) : undefined;
                const isDue = new Date(rev.next_review_at).getTime() <= Date.now();
                return (
                  <div
                    key={rev.id}
                    data-testid={`review-row-${rev.id}`}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {rev.flashcard?.structure?.name || rev.flashcard?.slug || `Card #${rev.flashcard_id}`}
                        </span>
                        <Badge
                          tone={
                            rev.rating === "again"
                              ? "danger"
                              : rev.rating === "easy"
                              ? "success"
                              : "accent"
                          }
                        >
                          {rev.rating}
                        </Badge>
                        <Badge tone="neutral">Streak {rev.streak}</Badge>
                        <Badge tone={isDue ? "warning" : "neutral"}>
                          {isDue
                            ? "Due now"
                            : rev.interval_days > 0
                            ? `Next in ${rev.interval_days}d`
                            : "Next in 10m"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Reviewed {rev.review_count}× • Next review:{" "}
                        {new Date(rev.next_review_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {deckSlug && (
                        <Link
                          to={`/flashcards/${deckSlug}`}
                          className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                        >
                          Open Deck
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={deleteReviewMutation.isPending}
                        onClick={() => deleteReviewMutation.mutate(rev.id)}
                        aria-label={`Reset review for card ${rev.flashcard_id}`}
                        data-testid={`reset-review-${rev.id}`}
                        className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--danger)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </PageContainer>
    </main>
  );
}
