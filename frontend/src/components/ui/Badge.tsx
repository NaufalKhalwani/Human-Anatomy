import type { ReactNode } from "react";

type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "border-[var(--border)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]",
  accent:
    "border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]",
  success:
    "border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]",
  warning:
    "border-[var(--warning)]/35 bg-[var(--warning-soft)] text-[var(--warning)]",
  danger:
    "border-[var(--danger)]/35 bg-[var(--danger-soft)] text-[var(--danger)]",
  info:
    "border-[var(--info)]/35 bg-[var(--info-soft)] text-[var(--info)]",
};

export function Badge({
  children,
  tone = "neutral",
  mono = false,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-medium leading-tight ${
        mono ? "font-mono-tech" : ""
      } ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
