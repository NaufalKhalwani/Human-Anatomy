import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, RefreshCw } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { fetchLearningPathDetailApi, fetchLearningProgressApi } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";

function parseJsonStringArray(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function LearningPathDetailPage() {
  const { pathSlug } = useParams<{ pathSlug: string }>();
  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);

  const {
    data: path,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["learning-path-detail", pathSlug],
    queryFn: () => fetchLearningPathDetailApi(pathSlug!),
    enabled: Boolean(pathSlug),
  });

  const { data: progressRecords = [] } = useQuery({
    queryKey: ["learning-progress", token],
    queryFn: () => fetchLearningProgressApi(token!),
    enabled: isAuthenticated,
  });

  const progressByLessonId = new Map(
    progressRecords.map((p) => [p.lesson_id, p.completion_status])
  );

  if (isLoading) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <StateNotice tone="info">Loading learning path...</StateNotice>
        </PageContainer>
      </main>
    );
  }

  if (isError || !path) {
    return (
      <main className="py-10">
        <PageContainer size="narrow">
          <Link
            to="/learning"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Learning Paths
          </Link>
          <StateNotice tone="danger" title="Unable to load learning path" className="mt-4">
            <p>{error instanceof Error ? error.message : "Learning path not found."}</p>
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

  const objectives = parseJsonStringArray(path.objectives_json);
  const relatedSystems = parseJsonStringArray(path.related_systems_json);
  const modules = path.modules ?? [];
  const totalLessons = path.lessons?.length ?? 0;
  const completedLessons = (path.lessons ?? []).filter(
    (l) => progressByLessonId.get(l.id) === "completed"
  ).length;
  const pct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return (
    <main className="py-10">
      <PageContainer size="narrow">
        <Link
          to="/learning"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All Learning Paths
        </Link>

        <header className="mt-4 border-b border-[var(--divider)] pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{path.difficulty_level}</Badge>
            <Badge tone="neutral">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {path.estimated_minutes ?? 30} min
            </Badge>
            {relatedSystems.map((sys) => (
              <Badge key={sys} tone="neutral">
                {sys}
              </Badge>
            ))}
          </div>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            {path.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {path.description}
          </p>

          {isAuthenticated ? (
            <div className="mt-5 max-w-md">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Path Completion</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {completedLessons}/{totalLessons} lessons ({pct}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : null}
        </header>

        {objectives.length > 0 ? (
          <section className="mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Learning Objectives
            </h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {objectives.map((obj) => (
                <li key={obj}>{obj}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-8 space-y-5">
          {modules.map((mod, mIdx) => {
            const modDone = mod.lessons.filter(
              (l) => progressByLessonId.get(l.id) === "completed"
            ).length;

            return (
              <div
                key={mod.slug}
                className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)]"
              >
                <div className="border-b border-[var(--divider)] bg-[var(--bg-surface-muted)] px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      Module {mIdx + 1}: {mod.title}
                    </h2>
                    {isAuthenticated ? (
                      <Badge tone={modDone === mod.lessons.length ? "success" : "neutral"}>
                        {modDone}/{mod.lessons.length} complete
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{mod.description}</p>
                </div>

                <div className="divide-y divide-[var(--divider)]">
                  {mod.lessons.map((lesson) => {
                    const status = progressByLessonId.get(lesson.id);
                    const isDone = status === "completed";
                    const structCount = lesson.structures?.length ?? 0;

                    return (
                      <div
                        key={lesson.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 shrink-0" aria-hidden="true">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                            ) : (
                              <Circle className="h-4 w-4 text-[var(--text-muted)]" />
                            )}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {lesson.title}
                              </h3>
                              {status === "in_progress" ? (
                                <Badge tone="warning">In Progress</Badge>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {lesson.description}
                            </p>
                            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                              {lesson.estimated_minutes ?? 8} min • {structCount} linked 3D{" "}
                              {structCount === 1 ? "structure" : "structures"}
                            </p>
                          </div>
                        </div>

                        <Link
                          to={`/learning/${path.slug}/lessons/${lesson.id}`}
                          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors sm:self-center"
                        >
                          {isDone ? "Review Lesson" : "Start Lesson"}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </PageContainer>
    </main>
  );
}
