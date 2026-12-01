import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, fetchLearningSummaryApi } from "../../services/api";

function mockJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase 3.5 Unified Learning Summary API Client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches authenticated learning summary with Bearer token", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({
        data: {
          lessons: {
            completed_lessons: 2,
            in_progress_lessons: 1,
            total_lessons: 22,
            completion_pct: 9,
            paths: [],
          },
          assessments: {
            total_attempts: 1,
            passed_assessments: 1,
            total_assessments: 4,
            average_score_pct: 100,
            best_score_pct: 100,
            recent_attempts: [],
          },
          flashcards: {
            total_cards: 35,
            total_reviewed: 3,
            due_count: 1,
            mastered_count: 1,
          },
          bookmarks: { count: 2, items: [] },
          milestones: [
            { id: "first-lesson", title: "First Lesson", description: "Done", unlocked: true },
          ],
        },
      })
    );

    const summary = await fetchLearningSummaryApi("jwt-summary-123");
    expect(summary.lessons.completed_lessons).toBe(2);
    expect(summary.assessments.passed_assessments).toBe(1);
    expect(summary.flashcards.total_reviewed).toBe(3);
    expect(summary.bookmarks.count).toBe(2);
    expect(summary.milestones[0].unlocked).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/learning/summary");
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer jwt-summary-123");
  });

  it("throws ApiError on 401 expired token", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse({ error: "Invalid or expired token" }, 401)
    );
    await expect(fetchLearningSummaryApi("expired-token")).rejects.toThrow(ApiError);
  });
});
