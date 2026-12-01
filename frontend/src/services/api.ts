import {
  FALLBACK_LEARNING_PATHS,
  FALLBACK_QUIZ_QUESTIONS,
  FALLBACK_STRUCTURES,
  FALLBACK_SYSTEMS,
  getFallbackRelated,
  getFallbackStructure,
  searchFallbackStructures,
} from "../data/anatomyCatalog";
import type {
  AnatomicalStructure,
  AnatomyModelRecord,
  AssessmentAnswerPayload,
  AssessmentAttemptSummary,
  AssessmentDetail,
  AssessmentSummary,
  AssistantMessageItem,
  AssistantStatusResponse,
  AssistantTurnResponse,
  BodySystem,
  BookmarkRecord,
  FlashcardDeckDetail,
  FlashcardDeckSummary,
  FlashcardRating,
  FlashcardReviewRecord,
  FlashcardReviewsResponse,
  GradedAttemptResult,
  LearningPath,
  LearningSummaryResponse,
  Lesson,
  QuizQuestion,
  RelatedStructureItem,
  UserProgressRecord,
} from "../types/anatomy";
import type { AuthResponse, AuthUser } from "../types/auth";
import {
  ID_STRUCTURE_NAMES,
  localizeStructure,
  localizeSystem,
} from "../i18n/contentTranslations";
import { FEMALE_EXPANSION_FALLBACK_STRUCTURES } from "../data/modelVariants";

const ALL_FALLBACK_STRUCTURES = [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES];
import type { Language } from "../i18n/types";
import { useLanguageStore } from "../store/useLanguageStore";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ||
  (import.meta.env.DEV ? "http://localhost:8080/api/v1" : "/api/v1");

function appendLangParam(url: string, lang: Language): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}lang=${encodeURIComponent(lang)}`;
}

export interface ApiResult<T> {
  data: T;
  source: "api" | "fallback";
}

// Circuit-breaker prevents repeated 2s TCP connection-refused stalls when the backend is offline
let apiOfflineUntil = 0;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 1200): Promise<T> {
  if (Date.now() < apiOfflineUntil) {
    throw new Error("API cooldown active");
  }
  const lang = useLanguageStore.getState().language;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(appendLangParam(url, lang), { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`API returned HTTP ${res.status}`);
    }
    apiOfflineUntil = 0;
    return (await res.json()) as T;
  } catch (err) {
    // Only trip circuit-breaker on network/timeout errors, not valid HTTP 4xx responses
    if (!(err instanceof Error && err.message.startsWith("API returned HTTP"))) {
      apiOfflineUntil = Date.now() + 30_000;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBodySystems(): Promise<ApiResult<BodySystem[]>> {
  const lang = useLanguageStore.getState().language;
  try {
    const payload = await fetchJsonWithTimeout<{ data: BodySystem[] }>(`${API_BASE_URL}/systems`);
    return { data: payload.data, source: "api" };
  } catch {
    return { data: FALLBACK_SYSTEMS.map((s) => localizeSystem(s, lang)), source: "fallback" };
  }
}

export async function fetchBodySystemBySlug(slug: string): Promise<ApiResult<BodySystem | null>> {
  const lang = useLanguageStore.getState().language;
  try {
    const payload = await fetchJsonWithTimeout<{ data: BodySystem }>(
      `${API_BASE_URL}/systems/${encodeURIComponent(slug)}`
    );
    return { data: payload.data, source: "api" };
  } catch {
    const sys = FALLBACK_SYSTEMS.find((s) => s.slug === slug) ?? null;
    if (!sys) return { data: null, source: "fallback" };
    return {
      data: {
        ...localizeSystem(sys, lang),
        structures: ALL_FALLBACK_STRUCTURES.filter((st) => st.system?.slug === sys.slug).map((st) =>
          localizeStructure(st, lang)
        ),
      },
      source: "fallback",
    };
  }
}

export async function fetchStructures(systemSlug?: string): Promise<ApiResult<AnatomicalStructure[]>> {
  const lang = useLanguageStore.getState().language;
  try {
    const qs = systemSlug ? `?system=${encodeURIComponent(systemSlug)}` : "";
    const payload = await fetchJsonWithTimeout<{ data: AnatomicalStructure[] }>(
      `${API_BASE_URL}/structures${qs}`
    );
    return { data: payload.data, source: "api" };
  } catch {
    const filtered = systemSlug
      ? ALL_FALLBACK_STRUCTURES.filter((s) => s.system?.slug === systemSlug)
      : ALL_FALLBACK_STRUCTURES;
    return { data: filtered.map((s) => localizeStructure(s, lang)), source: "fallback" };
  }
}

export async function fetchStructureDetail(slug: string): Promise<ApiResult<AnatomicalStructure | null>> {
  const lang = useLanguageStore.getState().language;
  try {
    const payload = await fetchJsonWithTimeout<{ data: AnatomicalStructure }>(
      `${API_BASE_URL}/structures/${encodeURIComponent(slug)}`
    );
    return { data: payload.data, source: "api" };
  } catch {
    const femaleFallback = FEMALE_EXPANSION_FALLBACK_STRUCTURES.find((s) => s.slug === slug);
    if (femaleFallback) {
      return { data: localizeStructure(femaleFallback, lang), source: "fallback" };
    }
    const fallback = getFallbackStructure(slug);
    return { data: fallback ? localizeStructure(fallback, lang) : null, source: "fallback" };
  }
}

export async function searchStructuresApi(query: string): Promise<ApiResult<AnatomicalStructure[]>> {
  const trimmed = query.trim();
  if (!trimmed) return { data: [], source: "fallback" };
  const lang = useLanguageStore.getState().language;
  try {
    const payload = await fetchJsonWithTimeout<{ data: AnatomicalStructure[] }>(
      `${API_BASE_URL}/structures/search?q=${encodeURIComponent(trimmed)}`
    );
    return { data: payload.data, source: "api" };
  } catch {
    const qLower = trimmed.toLowerCase();
    const baseMatches = searchFallbackStructures(trimmed);
    const seen = new Set(baseMatches.map((m) => m.slug));
    const extraMatches = ALL_FALLBACK_STRUCTURES.filter((s) => {
      if (seen.has(s.slug)) return false;
      const idName = ID_STRUCTURE_NAMES[s.slug]?.toLowerCase() || "";
      return (
        idName.includes(qLower) ||
        s.name.toLowerCase().includes(qLower) ||
        s.latin_name.toLowerCase().includes(qLower) ||
        s.ta98_code.toLowerCase().includes(qLower)
      );
    });
    return {
      data: [...baseMatches, ...extraMatches].map((s) => localizeStructure(s, lang)),
      source: "fallback",
    };
  }
}

export async function fetchRelatedStructures(slug: string): Promise<ApiResult<RelatedStructureItem[]>> {
  try {
    const payload = await fetchJsonWithTimeout<{ data: RelatedStructureItem[] }>(
      `${API_BASE_URL}/structures/${encodeURIComponent(slug)}/related`
    );
    return { data: payload.data, source: "api" };
  } catch {
    return { data: getFallbackRelated(slug), source: "fallback" };
  }
}

export async function fetchModels(): Promise<ApiResult<AnatomyModelRecord[]>> {
  try {
    const payload = await fetchJsonWithTimeout<{ data: AnatomyModelRecord[] }>(`${API_BASE_URL}/models`);
    return { data: payload.data, source: "api" };
  } catch {
    return { data: [], source: "fallback" };
  }
}

export async function fetchLearningPaths(): Promise<ApiResult<LearningPath[]>> {
  try {
    const payload = await fetchJsonWithTimeout<{ data: LearningPath[] }>(
      `${API_BASE_URL}/learning/paths`
    );
    return { data: payload.data, source: "api" };
  } catch {
    return { data: FALLBACK_LEARNING_PATHS, source: "fallback" };
  }
}

export async function fetchQuizzes(): Promise<ApiResult<QuizQuestion[]>> {
  try {
    const payload = await fetchJsonWithTimeout<{ data: QuizQuestion[] }>(`${API_BASE_URL}/quizzes`);
    return { data: payload.data, source: "api" };
  } catch {
    return { data: FALLBACK_QUIZ_QUESTIONS, source: "fallback" };
  }
}


export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

async function authRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: Record<string, unknown>;
    token?: string | null;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const { method = "GET", body, token, timeoutMs = 5000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const lang = useLanguageStore.getState().language;
  const finalUrl =
    method === "GET" ? appendLangParam(`${API_BASE_URL}${path}`, lang) : `${API_BASE_URL}${path}`;

  try {
    const res = await fetch(finalUrl, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        typeof payload?.error === "string" && payload.error.trim()
          ? payload.error
          : `Request failed (HTTP ${res.status})`;
      throw new ApiError(msg, res.status, false);
    }

    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      "Unable to reach the Anatomy Atlas API server. Please ensure the backend service is running.",
      0,
      true
    );
  } finally {
    clearTimeout(timer);
  }
}

export function registerApi(input: {
  name: string;
  email: string;
  password: string;
  preferred_language?: Language;
}): Promise<AuthResponse> {
  return authRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function updatePreferredLanguageApi(
  token: string,
  preferredLanguage: Language
): Promise<AuthUser> {
  const res = await authRequest<{ user: AuthUser }>("/auth/me", {
    method: "PATCH",
    token,
    body: { preferred_language: preferredLanguage },
  });
  return res.user;
}

export function loginApi(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return authRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export function logoutApi(token: string | null): Promise<{ message: string }> {
  return authRequest<{ message: string }>("/auth/logout", {
    method: "POST",
    token,
  });
}

export async function fetchCurrentUserApi(token: string): Promise<AuthUser> {
  const payload = await authRequest<{ user: AuthUser }>("/auth/me", {
    method: "GET",
    token,
  });
  return payload.user;
}

export async function refreshTokenApi(token: string): Promise<string> {
  const payload = await authRequest<{ token: string }>("/auth/refresh", {
    method: "POST",
    token,
  });
  return payload.token;
}


export async function fetchLearningPathsFromApi(): Promise<LearningPath[]> {
  const payload = await authRequest<{ data: LearningPath[] }>("/learning/paths");
  return payload.data ?? [];
}

export async function fetchLearningPathDetailApi(idOrSlug: string): Promise<LearningPath> {
  const payload = await authRequest<{ data: LearningPath }>(
    `/learning/paths/${encodeURIComponent(idOrSlug)}`
  );
  return payload.data;
}

export async function fetchLessonDetailApi(lessonId: number | string): Promise<Lesson> {
  const payload = await authRequest<{ data: Lesson }>(
    `/learning/lessons/${encodeURIComponent(String(lessonId))}`
  );
  return payload.data;
}

export async function fetchLearningProgressApi(token: string): Promise<UserProgressRecord[]> {
  const payload = await authRequest<{ data: UserProgressRecord[] }>("/learning/progress", {
    method: "GET",
    token,
  });
  return payload.data ?? [];
}

export async function recordLearningProgressApi(
  token: string,
  lessonId: number,
  completionStatus: "in_progress" | "completed"
): Promise<UserProgressRecord> {
  const payload = await authRequest<{ data: UserProgressRecord }>("/learning/progress", {
    method: "POST",
    token,
    body: {
      lesson_id: lessonId,
      completion_status: completionStatus,
    },
  });
  return payload.data;
}

export async function fetchBookmarksApi(token: string): Promise<BookmarkRecord[]> {
  const payload = await authRequest<{ data: BookmarkRecord[] }>("/bookmarks", {
    method: "GET",
    token,
  });
  return payload.data ?? [];
}

export async function createBookmarkApi(
  token: string,
  structureSlug: string
): Promise<BookmarkRecord> {
  const payload = await authRequest<{ data: BookmarkRecord }>("/bookmarks", {
    method: "POST",
    token,
    body: { structure_slug: structureSlug },
  });
  return payload.data;
}

export async function deleteBookmarkApi(token: string, bookmarkId: number): Promise<void> {
  await authRequest<{ deleted: boolean }>(`/bookmarks/${bookmarkId}`, {
    method: "DELETE",
    token,
  });
}


// ==================== Assessment Engine API (Phase 3.3B) ====================

export async function fetchAssessmentsApi(filters?: {
  path?: string;
  difficulty?: string;
}): Promise<AssessmentSummary[]> {
  const qs = new URLSearchParams();
  if (filters?.path) qs.set("path", filters.path);
  if (filters?.difficulty) qs.set("difficulty", filters.difficulty);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const payload = await authRequest<{ data: AssessmentSummary[] }>(`/assessments${suffix}`);
  return payload.data ?? [];
}

export async function fetchAssessmentDetailApi(
  idOrSlug: string | number
): Promise<AssessmentDetail> {
  const payload = await authRequest<{ data: AssessmentDetail }>(
    `/assessments/${encodeURIComponent(String(idOrSlug))}`
  );
  return payload.data;
}

export async function submitAssessmentAttemptApi(
  token: string,
  idOrSlug: string | number,
  answers: AssessmentAnswerPayload[]
): Promise<GradedAttemptResult> {
  const payload = await authRequest<{ data: GradedAttemptResult }>(
    `/assessments/${encodeURIComponent(String(idOrSlug))}/attempts`,
    {
      method: "POST",
      token,
      body: { answers },
    }
  );
  return payload.data;
}

export async function fetchAssessmentAttemptsApi(
  token: string,
  assessmentId?: number
): Promise<AssessmentAttemptSummary[]> {
  const suffix = assessmentId ? `?assessment_id=${assessmentId}` : "";
  const payload = await authRequest<{ data: AssessmentAttemptSummary[] }>(
    `/assessments/attempts${suffix}`,
    {
      method: "GET",
      token,
    }
  );
  return payload.data ?? [];
}

export async function fetchAssessmentAttemptDetailApi(
  token: string,
  attemptId: string | number
): Promise<GradedAttemptResult> {
  const payload = await authRequest<{ data: GradedAttemptResult }>(
    `/assessments/attempts/${encodeURIComponent(String(attemptId))}`,
    {
      method: "GET",
      token,
    }
  );
  return payload.data;
}


// ==================== Flashcard Engine API (Phase 3.4B) ====================

export async function fetchFlashcardDecksApi(filters?: {
  path?: string;
  difficulty?: string;
}): Promise<FlashcardDeckSummary[]> {
  const qs = new URLSearchParams();
  if (filters?.path) qs.set("path", filters.path);
  if (filters?.difficulty) qs.set("difficulty", filters.difficulty);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const payload = await authRequest<{ data: FlashcardDeckSummary[] }>(`/flashcards/decks${suffix}`);
  return payload.data ?? [];
}

export async function fetchFlashcardDeckDetailApi(
  idOrSlug: string | number
): Promise<FlashcardDeckDetail> {
  const payload = await authRequest<{ data: FlashcardDeckDetail }>(
    `/flashcards/decks/${encodeURIComponent(String(idOrSlug))}`
  );
  return payload.data;
}

export async function recordFlashcardReviewApi(
  token: string,
  flashcardId: number,
  rating: FlashcardRating
): Promise<FlashcardReviewRecord> {
  const payload = await authRequest<{ data: FlashcardReviewRecord }>(
    `/flashcards/${flashcardId}/review`,
    {
      method: "POST",
      token,
      body: { rating },
    }
  );
  return payload.data;
}

export async function fetchFlashcardReviewsApi(
  token: string,
  options?: { deckId?: number; dueOnly?: boolean }
): Promise<FlashcardReviewsResponse> {
  const qs = new URLSearchParams();
  if (options?.deckId) qs.set("deck_id", String(options.deckId));
  if (options?.dueOnly) qs.set("due_only", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const payload = await authRequest<FlashcardReviewsResponse>(`/flashcards/reviews${suffix}`, {
    method: "GET",
    token,
  });
  return {
    data: payload.data ?? [],
    summary: payload.summary ?? { total_reviewed: 0, due_count: 0, mastered_count: 0 },
  };
}

export async function deleteFlashcardReviewApi(token: string, reviewId: number): Promise<void> {
  await authRequest<{ deleted: boolean }>(`/flashcards/reviews/${reviewId}`, {
    method: "DELETE",
    token,
  });
}


// ==================== Unified Learning Progress Summary (Phase 3.5) ====================

export async function fetchLearningSummaryApi(token: string): Promise<LearningSummaryResponse> {
  const payload = await authRequest<{ data: LearningSummaryResponse }>("/learning/summary", {
    method: "GET",
    token,
  });
  return payload.data;
}


// ==================== Grounded Educational Anatomy Assistant (Phase 4.5) ====================

export async function fetchAssistantStatusApi(): Promise<AssistantStatusResponse> {
  return authRequest<AssistantStatusResponse>("/assistant/status", { method: "GET" });
}

export async function fetchAssistantHistoryApi(token: string): Promise<AssistantMessageItem[]> {
  const payload = await authRequest<{ data: AssistantMessageItem[] }>("/assistant/history", {
    method: "GET",
    token,
  });
  return payload.data ?? [];
}

export async function askAssistantApi(
  token: string,
  input: {
    message: string;
    language: Language;
    context_structure_slug?: string;
  }
): Promise<AssistantTurnResponse> {
  const body: Record<string, unknown> = {
    message: input.message,
    language: input.language,
  };
  if (input.context_structure_slug) {
    body.context_structure_slug = input.context_structure_slug;
  }
  return authRequest<AssistantTurnResponse>("/assistant/ask", {
    method: "POST",
    token,
    body,
    timeoutMs: 20000,
  });
}

export async function clearAssistantHistoryApi(token: string): Promise<void> {
  await authRequest<{ cleared: boolean }>("/assistant/history", {
    method: "DELETE",
    token,
  });
}
