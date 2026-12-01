import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

type NoticeTone = "info" | "warning" | "success" | "danger";

interface StateNoticeProps {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<
  NoticeTone,
  { wrapper: string; iconColor: string; Icon: typeof Info }
> = {
  info: {
    wrapper: "border-[var(--info)]/30 bg-[var(--info-soft)] text-[var(--text-primary)]",
    iconColor: "text-[var(--info)]",
    Icon: Info,
  },
  warning: {
    wrapper: "border-[var(--warning)]/35 bg-[var(--warning-soft)] text-[var(--text-primary)]",
    iconColor: "text-[var(--warning)]",
    Icon: AlertTriangle,
  },
  success: {
    wrapper: "border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--text-primary)]",
    iconColor: "text-[var(--success)]",
    Icon: CheckCircle2,
  },
  danger: {
    wrapper: "border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--text-primary)]",
    iconColor: "text-[var(--danger)]",
    Icon: XCircle,
  },
};

export function StateNotice({
  tone = "info",
  title,
  children,
  className = "",
}: StateNoticeProps) {
  const { wrapper, iconColor, Icon } = TONE_STYLES[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "status" : undefined}
      className={`flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-xs leading-relaxed ${wrapper} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-[var(--text-primary)]">{title}</p> : null}
        <div className={title ? "mt-0.5 text-[var(--text-secondary)]" : "text-[var(--text-secondary)]"}>
          {children}
        </div>
      </div>
    </div>
  );
}
