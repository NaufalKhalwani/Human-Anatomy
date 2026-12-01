import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  createBookmarkApi,
  deleteBookmarkApi,
  fetchBookmarksApi,
  fetchLearningPathDetailApi,
  fetchLearningPathsFromApi,
  fetchLearningProgressApi,
  fetchLessonDetailApi,
  recordLearningProgressApi,
} from "../../services/api";

describe("Phase 3.1B.2 Learning, Progress & Bookmark API Client", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("fetches learning paths, path detail, and lesson detail from backend API", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 1, slug: "skeletal-foundations", title: "Axial & Appendicular Skeletal Foundations", lessons: [] }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { id: 1, slug: "skeletal-foundations", title: "Axial & Appendicular Skeletal Foundations", modules: [], lessons: [] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { id: 1, title: "Cranial Vault & Mandible Orientation", structures: [] },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const paths = await fetchLearningPathsFromApi();
    expect(paths).toHaveLength(1);
    expect(paths[0].slug).toBe("skeletal-foundations");

    const pathDetail = await fetchLearningPathDetailApi("skeletal-foundations");
    expect(pathDetail.slug).toBe("skeletal-foundations");

    const lesson = await fetchLessonDetailApi(1);
    expect(lesson.title).toContain("Cranial Vault");
  });

  it("sends Bearer token when fetching and recording learning progress", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { id: 10, user_id: 7, lesson_id: 1, completion_status: "completed" },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 10, user_id: 7, lesson_id: 1, completion_status: "completed" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    globalThis.fetch = fetchMock;

    const saved = await recordLearningProgressApi("jwt-token-123", 1, "completed");
    expect(saved.completion_status).toBe("completed");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer jwt-token-123");

    const list = await fetchLearningProgressApi("jwt-token-123");
    expect(list).toHaveLength(1);
    expect(list[0].lesson_id).toBe(1);
  });

  it("supports authenticated bookmark CRUD and surfaces ApiError on 404/offline", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { id: 5, user_id: 7, structure_id: 1, structure: { slug: "skull" } },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 5, user_id: 7, structure_id: 1, structure: { slug: "skull" } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Learning path not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        })
      );

    const created = await createBookmarkApi("jwt-token-123", "skull");
    expect(created.id).toBe(5);

    const list = await fetchBookmarksApi("jwt-token-123");
    expect(list).toHaveLength(1);

    await expect(deleteBookmarkApi("jwt-token-123", 5)).resolves.toBeUndefined();

    await expect(fetchLearningPathDetailApi("nonexistent")).rejects.toBeInstanceOf(ApiError);
  });
});
