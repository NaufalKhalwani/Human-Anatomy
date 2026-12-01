import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Bot,
  Crosshair,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import {
  FEMALE_EXPANSION_FALLBACK_STRUCTURES,
  isStructureInVariant,
} from "../../data/modelVariants";
import { localizeStructure } from "../../i18n/contentTranslations";
import {
  askAssistantApi,
  clearAssistantHistoryApi,
  fetchAssistantHistoryApi,
} from "../../services/api";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useI18n } from "../../store/useLanguageStore";
import { StateNotice } from "../ui/StateNotice";

const STRUCTURE_META = new Map(
  [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES].map((s) => [s.slug, s])
);

interface AnatomyAssistantPanelProps {
  onClose: () => void;
}

export function AnatomyAssistantPanel({ onClose }: AnatomyAssistantPanelProps) {
  const [draft, setDraft] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const authStatus = useAuthStore((s) => s.status);
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = authStatus === "authenticated" && Boolean(token);

  const selectedSlug = useAnatomyStore((s) => s.selectedStructureSlug);
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);
  const focusStructure = useAnatomyStore((s) => s.focusStructure);
  const { language, t } = useI18n();
  const queryClient = useQueryClient();

  const rawContextMeta = selectedSlug ? STRUCTURE_META.get(selectedSlug) : undefined;
  const contextMeta = rawContextMeta ? localizeStructure(rawContextMeta, language) : undefined;

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["assistant-history", token],
    queryFn: () => fetchAssistantHistoryApi(token!),
    enabled: isAuthenticated,
  });

  const askMutation = useMutation({
    mutationFn: (message: string) =>
      askAssistantApi(token!, {
        message,
        language,
        context_structure_slug: selectedSlug || undefined,
      }),
    onSuccess: () => {
      setDraft("");
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ["assistant-history", token] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Unable to reach assistant.");
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => clearAssistantHistoryApi(token!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assistant-history", token] });
    },
  });

  useEffect(() => {
    setErrorMsg(null);
  }, [language]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !isAuthenticated || askMutation.isPending) return;
    askMutation.mutate(trimmed);
  };

  const handleFocusCitation = (slug: string, systemSlug?: string) => {
    if (!isStructureInVariant(slug, modelVariant)) {
      setModelVariant(modelVariant === "male" ? "female_hra" : "male");
    }
    const meta = STRUCTURE_META.get(slug);
    focusStructure(slug, systemSlug || meta?.system?.slug, meta?.layer);
  };

  const samples = [t("assistant.sample1"), t("assistant.sample2"), t("assistant.sample3")];

  return (
    <div
      data-testid="anatomy-assistant-panel"
      role="region"
      aria-label={t("assistant.title")}
      className="pointer-events-auto flex max-h-[min(72vh,520px)] w-[min(94vw,420px)] flex-col rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-md)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--divider)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {t("assistant.title")}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {isAuthenticated && history.length > 0 && (
            <button
              type="button"
              data-testid="assistant-clear-btn"
              disabled={clearMutation.isPending}
              onClick={() => clearMutation.mutate()}
              title={t("assistant.clear")}
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              {t("assistant.clear")}
            </button>
          )}
          <button
            type="button"
            data-testid="assistant-close-btn"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Educational disclaimer & 3D context chip */}
      <div className="border-b border-[var(--divider)] bg-[var(--bg-surface)] px-3.5 py-2 text-[11px] text-[var(--text-secondary)]">
        <p>{t("assistant.disclaimer")}</p>
        {contextMeta && (
          <p className="mt-1 font-mono-tech text-[10px] text-[var(--accent)]">
            {t("assistant.contextLabel")}: {contextMeta.name} ({contextMeta.latin_name} • {contextMeta.ta98_code})
          </p>
        )}
      </div>

      {/* Conversation Body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
        {!isAuthenticated ? (
          <StateNotice tone="info">
            <p>{t("assistant.signInRequired")}</p>
            <Link
              to="/auth"
              className="mt-2 inline-flex rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)]"
            >
              {t("nav.signIn")}
            </Link>
          </StateNotice>
        ) : isLoading ? (
          <p className="text-center text-[var(--text-muted)]">{t("common.loading")}</p>
        ) : history.length === 0 ? (
          <div className="space-y-2">
            <p className="text-[11px] text-[var(--text-secondary)]">{t("assistant.subtitle")}</p>
            <div className="flex flex-wrap gap-1.5">
              {samples.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => askMutation.mutate(q)}
                  className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-left text-[11px] text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          history.map((msg) => (
            <div
              key={msg.id}
              data-testid={`assistant-msg-${msg.role}`}
              className={`rounded-[var(--radius-sm)] border p-2.5 ${
                msg.role === "user"
                  ? "ml-6 border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : msg.refused
                    ? "mr-3 border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--text-primary)]"
                    : "mr-3 border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              }`}
            >
              {msg.refused && (
                <div className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--warning)]">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  {t("assistant.refusalBadge")}
                </div>
              )}
              <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>

              {msg.role === "assistant" && msg.citations?.structures?.length > 0 && (
                <div className="mt-2 border-t border-[var(--divider)] pt-2">
                  <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                    {t("assistant.citedStructures")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {msg.citations.structures.map((st) => (
                      <button
                        key={st.slug}
                        type="button"
                        data-testid={`assistant-cite-${st.slug}`}
                        onClick={() => handleFocusCitation(st.slug, st.system_slug)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)] hover:border-[var(--accent)]"
                      >
                        <Crosshair className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>{st.name}</span>
                        <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">
                          {st.ta98_code}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {msg.role === "assistant" && msg.citations?.lessons?.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {msg.citations.lessons.map((ls) => (
                    <Link
                      key={ls.id}
                      to={ls.path_slug ? `/learning/${ls.path_slug}/lessons/${ls.id}` : "/learning"}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <BookOpen className="h-2.5 w-2.5" aria-hidden="true" />
                      {ls.title}
                    </Link>
                  ))}
                </div>
              )}

              {msg.role === "assistant" && msg.citations?.references?.length > 0 && (
                <p className="mt-1.5 font-mono-tech text-[9px] text-[var(--text-muted)]">
                  {t("assistant.references")}: {msg.citations.references[0]}
                </p>
              )}
            </div>
          ))
        )}

        {errorMsg && <StateNotice tone="danger">{errorMsg}</StateNotice>}
      </div>

      {/* Input Form */}
      {isAuthenticated && (
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-1.5 border-t border-[var(--divider)] p-2.5"
        >
          <input
            type="text"
            data-testid="assistant-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("assistant.placeholder")}
            maxLength={1000}
            className="flex-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-background)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            data-testid="assistant-submit-btn"
            disabled={askMutation.isPending || draft.trim().length < 2}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{askMutation.isPending ? t("assistant.sending") : t("assistant.send")}</span>
          </button>
        </form>
      )}
    </div>
  );
}
