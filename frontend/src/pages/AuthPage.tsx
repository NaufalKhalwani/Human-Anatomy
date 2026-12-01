import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { LogIn, UserPlus } from "lucide-react";
import { PageContainer } from "../components/ui/PageContainer";
import { StateNotice } from "../components/ui/StateNotice";
import { useAuthStore } from "../store/useAuthStore";
import { useI18n } from "../store/useLanguageStore";

type AuthMode = "login" | "register";

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const status = useAuthStore((s) => s.status);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const serverError = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const clearError = useAuthStore((s) => s.clearError);
  const { t } = useI18n();

  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from || "/account";

  useEffect(() => {
    clearError();
    setValidationError(null);
  }, [mode, clearError]);

  if (status === "authenticated") {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    clearError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setValidationError(t("auth.errEmail"));
      return;
    }

    if (mode === "register") {
      if (name.trim().length < 2) {
        setValidationError(t("auth.errName"));
        return;
      }
      if (password.length < 8 || password.length > 72) {
        setValidationError(t("auth.errPasswordLength"));
        return;
      }
      const ok = await register(name, trimmedEmail, password);
      if (ok) navigate(redirectTarget, { replace: true });
      return;
    }

    if (!password) {
      setValidationError(t("auth.errPasswordRequired"));
      return;
    }

    const ok = await login(trimmedEmail, password);
    if (ok) navigate(redirectTarget, { replace: true });
  };

  const activeError = validationError || serverError;

  return (
    <main className="py-12">
      <PageContainer size="narrow">
        <div className="mx-auto max-w-md rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {mode === "login" ? t("auth.signInTitle") : t("auth.registerTitle")}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {mode === "login" ? t("auth.signInSubtitle") : t("auth.registerSubtitle")}
          </p>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-surface-muted)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => setMode("login")}
              className={`rounded-[calc(var(--radius-sm)-2px)] py-2 text-xs font-semibold transition-colors ${
                mode === "login"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t("auth.tabSignIn")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => setMode("register")}
              className={`rounded-[calc(var(--radius-sm)-2px)] py-2 text-xs font-semibold transition-colors ${
                mode === "register"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t("auth.tabRegister")}
            </button>
          </div>

          {activeError ? (
            <StateNotice tone="danger" className="mt-5">
              {activeError}
            </StateNotice>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {mode === "register" ? (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[var(--text-primary)]"
                >
                  {t("auth.fullName")}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Maya Lin"
                  className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-background)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                {t("auth.email")}
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.edu"
                className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-background)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                {t("auth.password")}
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register"
                    ? t("auth.passwordPlaceholderRegister")
                    : t("auth.passwordPlaceholderLogin")
                }
                className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-background)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors"
            >
              {mode === "login" ? (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {isSubmitting ? t("auth.signingIn") : t("auth.tabSignIn")}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {isSubmitting ? t("auth.creatingAccount") : t("auth.tabRegister")}
                </>
              )}
            </button>
          </form>
        </div>
      </PageContainer>
    </main>
  );
}
