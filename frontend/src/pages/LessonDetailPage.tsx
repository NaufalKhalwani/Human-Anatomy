import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  RefreshCw,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { buildExplorerLessonUrl } from "../lib/explorerLinks";
import {
  createBookmarkApi,
  deleteBookmarkApi,
  fetchBookmarksApi,
  fetchLearningPathDetailApi,
  fetchLearningProgressApi,
  fetchLessonDetailApi,
  recordLearningProgressApi,
} from "../services/api";
import { useAnatomyStore } from "../store/useAnatomyStore";
import { useAuthStore } from "../store/useAuthStore";

function parseObjectives(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseCheckpointPrompt(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { prompt?: unknown };
    return typeof parsed.prompt === "string" ? parsed.prompt : null;
  } catch {
    return null;
  }
}

export function LessonDetailPage() {
  const { pathSlug, lessonId } = useParams<{ pathSlug: string; lessonId: string }>();
  const queryClient = useQueryClient();

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);

  const localBookmarks = useAnatomyStore((s) => s.bookmarks);
  const toggleLocalBookmark = useAnatomyStore((s) => s.toggleBookmark);
  const setLocalBookmarks = useAnatomyStore((s) => s.setBookmarks);

  const {
    data: lesson,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["lesson-detail", lessonId],
    queryFn: () => fetchLessonDetailApi(lessonId!),
    enabled: Boolean(lessonId),
  });

  const { data: path } = useQuery({
    queryKey: ["learning-path-detail", pathSlug],
    queryFn: () => fetchLearningPathDetailApi(pathSlug!),
    enabled: Boolean(pathSlug),
  });

  const { data: progressRecords = [] } = useQuery({
    queryKey: ["learning-progress", token],
    queryFn: () => fetchLearningProgressApi(token!),
    enabled: isAuthenticated,
  });

  const { data: serverBookmarks = [] } = useQuery({
    queryKey: ["bookmarks", token],
    queryFn: async () => {
      const items = await fetchBookmarksApi(token!);
      const slugs = items
        .map((b) => b.structure?.slug)
        .filter((s): s is string => typeof s === "string");
      setLocalBookmarks(slugs);
      return items;
    },
    enabled: isAuthenticated,
  });

  const progressMutation = useMutation({
    mutationFn: (status: "in_progress" | "completed") =>
      recordLearningProgressApi(token!, lesson!.id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["learning-progress"] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: async (structureSlug: string) => {
      if (!isAuthenticated || !token) {
        toggleLocalBookmark(structureSlug);
        return;
      }
      const existing = serverBookmarks.find((b) => b.structure?.slug === structureSlug);
      if (existing) {
        await deleteBookmarkApi(token, existing.id);
      } else {
        await createBookmarkApi(token, structureSlug);
      }
    },
    onSuccess: () => {
      if (isAuthenticated) {
        void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      }
    },
  });

  if (isLoading) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="info">Loading lesson content...</StateNotice>
        </PageContainer>
      </main>
    );
  }

  if (isError || !lesson) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to={pathSlug ? `/learning/${pathSlug}` : "/learning"}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Path
          </Link>
          <StateNotice tone="danger" title="Unable to load lesson" className="mt-4">
            <p>{error instanceof Error ? error.message : "Lesson not found."}</p>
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

  const currentProgress = progressRecords.find((p) => p.lesson_id === lesson.id);
  const isCompleted = currentProgress?.completion_status === "completed";
  const objectives = parseObjectives(lesson.objectives_json);
  const checkpointPrompt = parseCheckpointPrompt(lesson.checkpoint_json);
  const linkedStructures = lesson.structures ?? [];

  const orderedLessons = path?.lessons ?? [];
  const currentIdx = orderedLessons.findIndex((l) => l.id === lesson.id);
  const prevLesson = currentIdx > 0 ? orderedLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < orderedLessons.length - 1
      ? orderedLessons[currentIdx + 1]
      : null;

  return (
    <main className="py-10">
      <PageContainer size="narrow">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <Link to="/learning" className="hover:text-[var(--accent)]">
            Learning Paths
          </Link>
          <span>/</span>
          <Link to={`/learning/${pathSlug}`} className="hover:text-[var(--accent)]">
            {path?.title || pathSlug}
          </Link>
          <span>/</span>
          <span className="text-[var(--text-primary)]">{lesson.title}</span>
        </nav>

        <header className="mt-4 border-b border-[var(--divider)] pb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {lesson.estimated_minutes ?? 8} min
              </Badge>
              {isCompleted ? <Badge tone="success">Completed</Badge> : null}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {lesson.title}
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{lesson.description}</p>
          </div>

          {isAuthenticated ? (
            <button
              type="button"
              disabled={progressMutation.isPending}
              onClick={() =>
                progressMutation.mutate(isCompleted ? "in_progress" : "completed")
              }
              className={`inline-flex shrink-0 items-center gap-2 rounded-[var(--radius-sm)] px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                isCompleted
                  ? "border border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]"
                  : "bg-[var(--accent)] text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {progressMutation.isPending
                ? "Saving..."
                : isCompleted
                ? "Completed (Mark In Progress)"
                : "Mark Lesson Complete"}
            </button>
          ) : (
            <Link
              to="/auth"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Sign In to Track Completion
            </Link>
          )}
        </header>

        {progressMutation.isError ? (
          <StateNotice tone="danger" className="mt-4">
            Failed to save progress. Please try again.
          </StateNotice>
        ) : null}

        {objectives.length > 0 ? (
          <section className="mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Lesson Objectives
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {objectives.map((obj) => (
                <li key={obj}>{obj}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <article className="mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Anatomical Overview
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {lesson.content}
          </p>

          {checkpointPrompt ? (
            <div className="mt-6 rounded-[var(--radius-sm)] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4">
              <p className="text-xs font-semibold text-[var(--accent)]">Knowledge Checkpoint</p>
              <p className="mt-1 text-sm text-[var(--text-primary)]">{checkpointPrompt}</p>
            </div>
          ) : null}

          {lesson.references_text ? (
            <p className="mt-6 border-t border-[var(--divider)] pt-4 text-xs text-[var(--text-muted)]">
              <strong className="text-[var(--text-secondary)]">References:</strong>{" "}
              {lesson.references_text}
            </p>
          ) : null}
        </article>

        <section className="mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Linked 3D Anatomical Structures ({linkedStructures.length})
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Inspect each structure directly in the 3D Explorer or bookmark it for quick review.
          </p>

          <div className="mt-4 divide-y divide-[var(--divider)] rounded-[var(--radius-sm)] border border-[var(--border)]">
            {linkedStructures.map((ls) => {
              const st = ls.structure;
              if (!st) return null;
              const isBookmarked = isAuthenticated
                ? serverBookmarks.some((b) => b.structure?.slug === st.slug)
                : localBookmarks.includes(st.slug);

              return (
                <div
                  key={ls.id}
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {st.name}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[var(--accent)]">
                        {st.ta98_code}
                      </span>
                    </div>
                    <p className="text-xs italic text-[var(--text-muted)]">{st.latin_name}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={bookmarkMutation.isPending}
                      onClick={() => bookmarkMutation.mutate(st.slug)}
                      aria-label={isBookmarked ? `Remove bookmark for ${st.name}` : `Bookmark ${st.name}`}
                      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isBookmarked
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                      {isBookmarked ? "Bookmarked" : "Bookmark"}
                    </button>
                    {st.has_3d_mesh !== false ? (
                      <Link
                        to={buildExplorerLessonUrl({
                          structureSlug: st.slug,
                          lessonId: lesson.id,
                          returnTo: pathSlug ? `/learning/${pathSlug}/lessons/${lesson.id}` : "/learning",
                        })}
                        className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect in 3D
                      </Link>
                    ) : (
                      <Badge tone="neutral">3D Pending</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <nav
          aria-label="Lesson pagination"
          className="mt-8 flex items-center justify-between gap-4 border-t border-[var(--divider)] pt-6"
        >
          {prevLesson ? (
            <Link
              to={`/learning/${pathSlug}/lessons/${prevLesson.id}`}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {prevLesson.title}
            </Link>
          ) : (
            <span />
          )}

          {nextLesson ? (
            <Link
              to={`/learning/${pathSlug}/lessons/${nextLesson.id}`}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
            >
              {nextLesson.title}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to={`/learning/${pathSlug}`}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              Back to Path Overview
            </Link>
          )}
        </nav>
      </PageContainer>
    </main>
  );
}
