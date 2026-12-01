import { FEMALE_ONLY_SLUGS } from "../data/modelVariants";

export interface ExplorerLessonParams {
  structureSlug: string | null;
  systemSlug: string | null;
  lessonId: string | null;
  returnTo: string | null;
}

/**
 * Only allow relative in-app paths to prevent open-redirect URLs in returnTo.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  return trimmed;
}

export function buildExplorerLessonUrl(options: {
  structureSlug: string;
  lessonId?: number | string | null;
  returnTo?: string | null;
  modelVariant?: "male" | "female_hra" | null;
}): string {
  const params = new URLSearchParams();
  const isFemaleOnly = FEMALE_ONLY_SLUGS.has(options.structureSlug);
  const resolvedVariant = options.modelVariant ?? (isFemaleOnly ? "female_hra" : null);
  if (resolvedVariant) {
    params.set("modelVariant", resolvedVariant);
  }
  params.set("structure", options.structureSlug);
  if (options.lessonId !== undefined && options.lessonId !== null && String(options.lessonId).trim() !== "") {
    params.set("lessonId", String(options.lessonId));
  }
  const safeReturn = sanitizeReturnTo(options.returnTo);
  if (safeReturn) {
    params.set("returnTo", safeReturn);
  }
  return `/explorer?${params.toString()}`;
}

export function parseExplorerParams(searchParams: URLSearchParams): ExplorerLessonParams {
  const rawStructure = searchParams.get("structure")?.trim() || null;
  const rawSystem = searchParams.get("system")?.trim() || null;
  const rawLessonId = searchParams.get("lessonId")?.trim() || null;
  const lessonId = rawLessonId && /^\d+$/.test(rawLessonId) ? rawLessonId : null;
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));

  return {
    structureSlug: rawStructure,
    systemSlug: rawSystem,
    lessonId,
    returnTo,
  };
}
