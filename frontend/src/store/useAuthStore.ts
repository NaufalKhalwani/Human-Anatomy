import { create } from "zustand";
import {
  ApiError,
  fetchCurrentUserApi,
  loginApi,
  logoutApi,
  refreshTokenApi,
  registerApi,
  updatePreferredLanguageApi,
} from "../services/api";
import type { AuthStatus, AuthUser } from "../types/auth";
import type { Language } from "../i18n/types";
import { useLanguageStore } from "./useLanguageStore";

const AUTH_TOKEN_KEY = "anatomy-atlas-auth-token";

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restrictions in private browsing environments
  }
}

/**
 * Checks whether a JWT payload has a valid, non-expired numeric `exp` claim.
 * Signature verification is always enforced server-side.
 */
export function isJwtExpired(token: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number") return true;
    return payload.exp <= nowSeconds;
  } catch {
    return true;
  }
}

export interface AuthStoreState {
  user: AuthUser | null;
  token: string | null;
  status: AuthStatus;
  isSubmitting: boolean;
  error: string | null;

  restoreSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updatePreferredLanguage: (lang: Language) => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  user: null,
  token: null,
  status: "idle",
  isSubmitting: false,
  error: null,

  restoreSession: async () => {
    const currentStatus = get().status;
    if (currentStatus === "restoring") return;

    const stored = readStoredToken();
    if (!stored || isJwtExpired(stored)) {
      writeStoredToken(null);
      set({ user: null, token: null, status: "unauthenticated", error: null });
      return;
    }

    set({ status: "restoring", error: null });
    try {
      const user = await fetchCurrentUserApi(stored);
      useLanguageStore.getState().syncFromUserPreference(user.preferred_language);
      set({
        user,
        token: stored,
        status: "authenticated",
        error: null,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
        writeStoredToken(null);
        set({ user: null, token: null, status: "unauthenticated", error: null });
        return;
      }
      // Backend offline or transient network error: keep app usable in unauthenticated state
      set({
        user: null,
        token: null,
        status: "unauthenticated",
        error: null,
      });
    }
  },

  login: async (email, password) => {
    set({ isSubmitting: true, error: null });
    try {
      const res = await loginApi({
        email: email.trim(),
        password,
      });
      writeStoredToken(res.token);
      useLanguageStore.getState().syncFromUserPreference(res.user.preferred_language);
      set({
        user: res.user,
        token: res.token,
        status: "authenticated",
        isSubmitting: false,
        error: null,
      });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign in failed";
      set({ isSubmitting: false, error: message, status: "unauthenticated" });
      return false;
    }
  },

  register: async (name, email, password) => {
    set({ isSubmitting: true, error: null });
    try {
      const res = await registerApi({
        name: name.trim(),
        email: email.trim(),
        password,
        preferred_language: useLanguageStore.getState().language,
      });
      writeStoredToken(res.token);
      useLanguageStore.getState().syncFromUserPreference(res.user.preferred_language);
      set({
        user: res.user,
        token: res.token,
        status: "authenticated",
        isSubmitting: false,
        error: null,
      });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed";
      set({ isSubmitting: false, error: message, status: "unauthenticated" });
      return false;
    }
  },

  logout: async () => {
    const activeToken = get().token;
    writeStoredToken(null);
    set({
      user: null,
      token: null,
      status: "unauthenticated",
      isSubmitting: false,
      error: null,
    });
    if (activeToken) {
      try {
        await logoutApi(activeToken);
      } catch {
        // Local session is already cleared even if backend is unreachable
      }
    }
  },

  refreshSession: async () => {
    const activeToken = get().token;
    if (!activeToken) return false;

    try {
      const newToken = await refreshTokenApi(activeToken);
      writeStoredToken(newToken);
      set({ token: newToken, error: null });
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        writeStoredToken(null);
        set({
          user: null,
          token: null,
          status: "unauthenticated",
          error: "Your session expired. Please sign in again.",
        });
      }
      return false;
    }
  },

  updatePreferredLanguage: async (lang) => {
    useLanguageStore.getState().setLanguage(lang);
    const activeToken = get().token;
    if (!activeToken) return true;
    try {
      const updatedUser = await updatePreferredLanguageApi(activeToken, lang);
      set({ user: updatedUser });
      return true;
    } catch {
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));
