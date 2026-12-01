import { create } from "zustand";
import { normalizeLanguage, type Language } from "../i18n/types";
import { translate, type TranslationKey } from "../i18n/translations";

const LANGUAGE_STORAGE_KEY = "anatomy-atlas-language";

function readStoredLanguage(): Language {
  try {
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw) return normalizeLanguage(raw);
  } catch {
    // Ignore storage restriction
  }
  return "en";
}

function writeStoredLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage restriction
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("lang", lang);
  }
}

export interface LanguageStoreState {
  language: Language;
  setLanguage: (lang: Language) => void;
  syncFromUserPreference: (preferredLanguage: string | null | undefined) => void;
}

export const useLanguageStore = create<LanguageStoreState>((set) => ({
  language: readStoredLanguage(),
  setLanguage: (lang) => {
    const normalized = normalizeLanguage(lang);
    writeStoredLanguage(normalized);
    set({ language: normalized });
  },
  syncFromUserPreference: (preferredLanguage) => {
    if (!preferredLanguage) return;
    const normalized = normalizeLanguage(preferredLanguage);
    writeStoredLanguage(normalized);
    set({ language: normalized });
  },
}));

export function useI18n() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const t = (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(language, key, params);
  return { language, setLanguage, t };
}
