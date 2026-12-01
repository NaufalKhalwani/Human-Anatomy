import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  fetchAssessmentAttemptDetailApi,
  fetchAssessmentAttemptsApi,
  fetchAssessmentDetailApi,
  fetchAssessmentsApi,
  submitAssessmentAttemptApi,
} from "../../services/api";

function mockJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Phase 3.3B Assessment API Client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches assessments list and detail without expecting answer keys", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: [
            {
              id: 1,
              slug: "skeletal-landmarks-check",
              title: "Skeletal Landmarks Check",
              description: "Osteology quiz",
              difficulty_level: "beginner",
              passing_score_pct: 70,
              sort_order: 1,
              question_count: 6,
            },
          ],
        })
      )
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: {
            id: 1,
            slug: "skeletal-landmarks-check",
            title: "Skeletal Landmarks Check",
            description: "Osteology quiz",
            difficulty_level: "beginner",
            passing_score_pct: 70,
            sort_order: 1,
            question_count: 1,
            max_score: 2,
            questions: [
              {
                id: 10,
                category_id: 1,
                question: "Identify the femur",
                question_type: "identify_3d",
                difficulty_level: "beginner",
                points: 2,
                sort_order: 1,
                options: [],
              },
            ],
          },
        })
      );

    const list = await fetchAssessmentsApi({ difficulty: "beginner" });
    expect(list).toHaveLength(1);
    expect(list[0].slug).toBe("skeletal-landmarks-check");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/assessments?difficulty=beginner");

    const detail = await fetchAssessmentDetailApi("skeletal-landmarks-check");
    expect(detail.questions).toHaveLength(1);
    expect("explanation" in detail.questions[0]).toBe(false);
    expect("structure_slug" in detail.questions[0]).toBe(false);
  });

  it("submits ONLY answers payload with Bearer token for server-side grading", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJsonResponse(
        {
          data: {
            id: 42,
            user_id: 7,
            assessment_id: 1,
            assessment_slug: "skeletal-landmarks-check",
            assessment_title: "Skeletal Landmarks Check",
            score: 9,
            max_score: 9,
            total_questions: 6,
            score_percent: 100,
            passing_score_pct: 70,
            passed: true,
            attempt_number: 1,
            completed_at: "2026-11-24T00:00:00Z",
            review: [],
          },
        },
        201
      )
    );

    const result = await submitAssessmentAttemptApi("jwt-token-abc", "skeletal-landmarks-check", [
      { question_id: 1, selected_option_id: 11 },
      { question_id: 2, selected_option_ids: [21, 22] },
      { question_id: 3, selected_structure_slug: "femur" },
    ]);

    expect(result.score_percent).toBe(100);
    expect(result.passed).toBe(true);

    const [, init] = fetchMock.mock.calls[0];
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer jwt-token-abc");
    const sentBody = JSON.parse(String(init?.body));
    expect(Object.keys(sentBody)).toEqual(["answers"]);
    expect(sentBody.score).toBeUndefined();
    expect(sentBody.passed).toBeUndefined();
  });

  it("fetches authenticated attempt history & single attempt review and surfaces ApiError on 404", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        mockJsonResponse({
          data: [
            {
              id: 42,
              user_id: 7,
              quiz_id: 1,
              assessment_id: 1,
              score: 9,
              max_score: 9,
              total_questions: 6,
              score_percent: 100,
              passed: true,
              attempt_number: 1,
              completed_at: "2026-11-24T00:00:00Z",
            },
          ],
        })
      )
      .mockResolvedValueOnce(mockJsonResponse({ error: "Assessment attempt not found" }, 404));

    const history = await fetchAssessmentAttemptsApi("jwt-token-abc");
    expect(history).toHaveLength(1);
    expect(history[0].attempt_number).toBe(1);

    await expect(fetchAssessmentAttemptDetailApi("jwt-token-abc", 999)).rejects.toThrow(ApiError);
  });
});
