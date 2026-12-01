import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isJwtExpired, useAuthStore } from "../../store/useAuthStore";

function makeFakeJwt(expOffsetSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = btoa(
    JSON.stringify({
      user_id: 7,
      email: "learner@example.edu",
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    })
  );
  return `${header}.${payload}.signature`;
}

describe("Phase 3.1B.1 Authentication Store & JWT Client", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    useAuthStore.setState({
      user: null,
      token: null,
      status: "idle",
      isSubmitting: false,
      error: null,
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("checks JWT expiry safely without trusting malformed tokens", () => {
    expect(isJwtExpired(makeFakeJwt(3600))).toBe(false);
    expect(isJwtExpired(makeFakeJwt(-60))).toBe(true);
    expect(isJwtExpired("not-a-jwt")).toBe(true);
  });

  it("registers a new user, stores token in sessionStorage, and sets authenticated state", async () => {
    const token = makeFakeJwt(3600);
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          user: { id: 7, name: "Dr. Maya Lin", email: "maya@example.edu", preferred_language: "en" },
          token,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    const ok = await useAuthStore
      .getState()
      .register("Dr. Maya Lin", "maya@example.edu", "SecurePass123!");
    expect(ok).toBe(true);

    const state = useAuthStore.getState();
    expect(state.status).toBe("authenticated");
    expect(state.user?.email).toBe("maya@example.edu");
    expect(state.token).toBe(token);
    expect(sessionStorage.getItem("anatomy-atlas-auth-token")).toBe(token);
  });

  it("handles 401 invalid credentials and offline network errors gracefully on login", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Invalid credentials" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    const failed = await useAuthStore.getState().login("wrong@example.edu", "badpass");
    expect(failed).toBe(false);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().error).toBe("Invalid credentials");

    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const offline = await useAuthStore.getState().login("maya@example.edu", "SecurePass123!");
    expect(offline).toBe(false);
    expect(useAuthStore.getState().error).toContain("Unable to reach the Anatomy Atlas API server");
  });

  it("restores valid sessions via /auth/me and clears expired or rejected tokens", async () => {
    // 1. Expired token is cleared immediately without calling fetch
    const expired = makeFakeJwt(-120);
    sessionStorage.setItem("anatomy-atlas-auth-token", expired);
    const spy = vi.fn();
    globalThis.fetch = spy;

    await useAuthStore.getState().restoreSession();
    expect(spy).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(sessionStorage.getItem("anatomy-atlas-auth-token")).toBeNull();

    // 2. Valid token restores user via Authorization: Bearer
    const valid = makeFakeJwt(3600);
    sessionStorage.setItem("anatomy-atlas-auth-token", valid);
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          user: { id: 7, name: "Dr. Maya Lin", email: "maya@example.edu", preferred_language: "en" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await useAuthStore.getState().restoreSession();
    expect(useAuthStore.getState().status).toBe("authenticated");
    expect(useAuthStore.getState().user?.id).toBe(7);

    // 3. 401 from /auth/me clears stored token
    useAuthStore.setState({ status: "idle", user: null, token: null });
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Invalid or expired authentication token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    await useAuthStore.getState().restoreSession();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(sessionStorage.getItem("anatomy-atlas-auth-token")).toBeNull();
  });

  it("refreshes session tokens and clears state cleanly on logout even when offline", async () => {
    const initialToken = makeFakeJwt(1800);
    const refreshedToken = makeFakeJwt(7200);
    sessionStorage.setItem("anatomy-atlas-auth-token", initialToken);
    useAuthStore.setState({
      user: { id: 7, name: "Dr. Maya Lin", email: "maya@example.edu", preferred_language: "en" },
      token: initialToken,
      status: "authenticated",
    });

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ token: refreshedToken }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const refreshed = await useAuthStore.getState().refreshSession();
    expect(refreshed).toBe(true);
    expect(useAuthStore.getState().token).toBe(refreshedToken);
    expect(sessionStorage.getItem("anatomy-atlas-auth-token")).toBe(refreshedToken);

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline"));
    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(sessionStorage.getItem("anatomy-atlas-auth-token")).toBeNull();
  });
});
