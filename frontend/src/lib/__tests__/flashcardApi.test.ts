import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  deleteFlashcardReviewApi,
  fetchFlashcardDeckDetailApi,
  fetchFlashcardDecksApi,
  fetchFlashcardReviewsApi,
  recordFlashcardReviewApi,
} from "../../services/api";

function mockJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase 3.4B Flashcard API Client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches flashcard decks and deck detail cleanly", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: [
            {
              id: 1,
              slug: "osteology-ta98-nomenclature",
              title: "Osteology & TA98 Nomenclature",
              description: "14 skeletal cards",
              difficulty_level: "beginner",
              sort_order: 1,
              card_count: 14,
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: {
            id: 1,
            slug: "osteology-ta98-nomenclature",
            title: "Osteology & TA98 Nomenclature",
            description: "14 skeletal cards",
            difficulty_level: "beginner",
            sort_order: 1,
            card_count: 1,
            cards: [
              {
                id: 101,
                deck_id: 1,
                slug: "fc-skull",
                prompt: "Identify the skull",
                answer: "Skull (Cranium, TA98 A02.1.00.001)",
                card_type: "osteology",
                sort_order: 1,
              },
            ],
          },
        })
      );

    const decks = await fetchFlashcardDecksApi({ difficulty: "beginner" });
    expect(decks).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/flashcards/decks?difficulty=beginner");

    const detail = await fetchFlashcardDeckDetailApi("osteology-ta98-nomenclature");
    expect(detail.cards).toHaveLength(1);
    expect(detail.cards[0].slug).toBe("fc-skull");
  });

  it("submits ONLY rating with Bearer JWT and trusts server-computed interval", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          data: {
            id: 9,
            user_id: 3,
            flashcard_id: 101,
            rating: "good",
            review_count: 1,
            streak: 1,
            interval_days: 1,
            next_review_at: "2026-11-25T10:00:00Z",
            reviewed_at: "2026-11-24T10:00:00Z",
          },
        },
        201
      )
    );

    const saved = await recordFlashcardReviewApi("jwt-flash-123", 101, "good");
    expect(saved.interval_days).toBe(1);
    expect(saved.streak).toBe(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/flashcards/101/review");
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer jwt-flash-123");
    const body = JSON.parse(String(init?.body));
    expect(Object.keys(body)).toEqual(["rating"]);
    expect(body.rating).toBe("good");
  });

  it("fetches authenticated reviews summary, deletes a review, and surfaces 401 ApiError", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: [
            {
              id: 9,
              user_id: 3,
              flashcard_id: 101,
              rating: "good",
              review_count: 1,
              streak: 1,
              interval_days: 1,
              next_review_at: "2026-11-25T10:00:00Z",
              reviewed_at: "2026-11-24T10:00:00Z",
            },
          ],
          summary: { total_reviewed: 1, due_count: 0, mastered_count: 0 },
        })
      )
      .mockResolvedValueOnce(mockJsonResponse({ deleted: true }, 200))
      .mockResolvedValueOnce(mockJsonResponse({ error: "Invalid or expired token" }, 401));

    const res = await fetchFlashcardReviewsApi("jwt-flash-123");
    expect(res.data).toHaveLength(1);
    expect(res.summary.total_reviewed).toBe(1);

    await expect(deleteFlashcardReviewApi("jwt-flash-123", 9)).resolves.toBeUndefined();
    await expect(fetchFlashcardReviewsApi("expired-token")).rejects.toThrow(ApiError);
  });
});
