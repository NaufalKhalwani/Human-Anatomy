export type Language = "en" | "id";

export const SUPPORTED_LANGUAGES: readonly Language[] = ["en", "id"] as const;

export function normalizeLanguage(raw: string | null | undefined): Language {
  if (!raw) return "en";
  const v = raw.trim().toLowerCase();
  if (v === "id" || v.startsWith("id-") || v.startsWith("id_")) {
    return "id";
  }
  return "en";
}
