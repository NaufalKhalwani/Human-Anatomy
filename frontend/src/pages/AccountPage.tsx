import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Globe, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { PageContainer } from "../components/ui/PageContainer";
import { PageHeader } from "../components/ui/PageHeader";
import { StateNotice } from "../components/ui/StateNotice";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";
import type { Language } from "../i18n/types";

export function AccountPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const refreshSession = useAuthStore((s) => s.refreshSession);
  const updatePreferredLanguage = useAuthStore((s) => s.updatePreferredLanguage);
  const { language, t } = useI18n();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [savingLang, setSavingLang] = useState(false);
  const navigate = useNavigate();

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusMessage(null);
    const ok = await refreshSession();
    setRefreshing(false);
    setStatusMessage(ok ? t("account.refreshSuccess") : t("account.refreshFailed"));
  };

  const handleLanguageSelect = async (next: Language) => {
    setSavingLang(true);
    setStatusMessage(null);
    const ok = await updatePreferredLanguage(next);
    setSavingLang(false);
    setStatusMessage(ok ? t("account.languageSaved") : t("account.languageSaveError"));
  };

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  return (
    <main className="py-10">
      <PageContainer size="narrow">
        <PageHeader
          title={t("account.title")}
          description={t("account.subtitle")}
          actions={
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--danger)] hover:text-[var(--danger)] transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {t("account.signOut")}
            </button>
          }
        />

        {statusMessage ? (
          <StateNotice tone="info" className="mb-6">
            {statusMessage}
          </StateNotice>
        ) : null}

        <section className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] pb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {t("account.profileTitle")}
              </h2>
            </div>
            <Badge tone="success">{t("account.activeJwt")}</Badge>
          </div>

          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--text-muted)]">{t("account.name")}</dt>
              <dd className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                {user?.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">{t("account.email")}</dt>
              <dd className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                {user?.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">{t("account.preferredLanguage")}</dt>
              <dd className="mt-1.5 flex items-center gap-2">
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-0.5 text-xs">
                  <button
                    type="button"
                    data-testid="account-lang-en"
                    disabled={savingLang}
                    onClick={() => void handleLanguageSelect("en")}
                    className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 font-medium transition-colors ${
                      language === "en"
                        ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-sm)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t("common.language.en")}
                  </button>
                  <button
                    type="button"
                    data-testid="account-lang-id"
                    disabled={savingLang}
                    onClick={() => void handleLanguageSelect("id")}
                    className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 font-medium transition-colors ${
                      language === "id"
                        ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-sm)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {t("common.language.id")}
                  </button>
                </div>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--text-muted)]">{t("account.accountId")}</dt>
              <dd className="mt-1 font-mono-tech text-sm text-[var(--text-secondary)]">
                #{user?.id}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--divider)] pt-5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {refreshing ? t("account.refreshing") : t("account.refreshToken")}
            </button>
            <Link
              to="/explorer"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              {t("nav.openExplorer")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </PageContainer>
    </main>
  );
}
