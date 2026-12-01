import { describe, expect, it, vi, afterEach } from "vitest";
import {
  askAssistantApi,
  clearAssistantHistoryApi,
  fetchAssistantHistoryApi,
  fetchAssistantStatusApi,
} from "../../services/api";

describe("Phase 4.5 Grounded Educational Anatomy Assistant API client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches assistant status without sending any credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        available: true,
        mode: "grounded_rag_local",
        supported_languages: ["en", "id"],
        verified_structures: 62,
        educational_only: true,
        rate_limit_per_min: 15,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const status = await fetchAssistantStatusApi();
    expect(status.available).toBe(true);
    expect(status.verified_structures).toBe(62);
    expect(status.educational_only).toBe(true);
  });

  it("sends authenticated grounded ask requests with language & 3D context slug and manages history", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          mode: "grounded_rag_local",
          grounded: true,
          refused: false,
          disclaimer: "Educational anatomy study only",
          citations: {
            structures: [
              {
                slug: "heart",
                name: "Jantung",
                latin_name: "Cor",
                ta98_code: "A12.1.00.001",
                has_3d_mesh: true,
              },
            ],
            lessons: [],
            references: ["Terminologia Anatomica (TA98: A12.1.00.001 — Cor)"],
          },
          user_message: { id: 1, role: "user", content: "Jelaskan fungsi jantung", language: "id", citations: { structures: [], lessons: [], references: [] }, refused: false, created_at: "2026-11-24T00:00:00Z" },
          assistant_message: { id: 2, role: "assistant", content: "**Jantung** (*Cor*)", language: "id", citations: { structures: [], lessons: [], references: [] }, refused: false, created_at: "2026-11-24T00:00:00Z" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [{ id: 1, role: "user", content: "Jelaskan fungsi jantung" }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ cleared: true }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const turn = await askAssistantApi("jwt-token", {
      message: "Jelaskan fungsi jantung",
      language: "id",
      context_structure_slug: "heart",
    });
    expect(turn.grounded).toBe(true);
    expect(turn.citations.structures[0].latin_name).toBe("Cor");

    const history = await fetchAssistantHistoryApi("jwt-token");
    expect(history).toHaveLength(1);

    await clearAssistantHistoryApi("jwt-token");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
