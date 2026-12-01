import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import { useI18n } from "../../store/useLanguageStore";

interface RequireAuthProps {
  children: ReactNode;
}

export function RequireAuth({ children }: RequireAuthProps) {
  const status = useAuthStore((s) => s.status);
  const { t } = useI18n();
  const location = useLocation();

  if (status === "idle" || status === "restoring") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[var(--bg-background)]">
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          {t("common.verifyingSession")}
        </div>
      </div>
    );
  }

  if (status !== "authenticated") {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/auth" replace state={{ from }} />;
  }

  return <>{children}</>;
}
