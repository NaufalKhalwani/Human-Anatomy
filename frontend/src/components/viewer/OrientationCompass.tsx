import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useI18n } from "../../store/useLanguageStore";
import type { TranslationKey } from "../../i18n/translations";

export interface CameraOrientationAngles {
  /** Azimuth in degrees: 0 = Anterior (+Z), 90 = Anatomical Left (+X), 180 = Posterior (-Z), -90 = Right (-X) */
  azimuthDeg: number;
  /** Elevation in degrees: positive = looking from Superior (+Y) */
  elevationDeg: number;
}

function resolveFacingKey(azimuthDeg: number, elevationDeg: number): TranslationKey {
  if (elevationDeg > 55) return "compass.superior";
  if (elevationDeg < -55) return "compass.inferior";
  const norm = ((azimuthDeg % 360) + 360) % 360;
  if (norm >= 315 || norm < 45) return "compass.anterior";
  if (norm >= 45 && norm < 135) return "compass.leftLateral";
  if (norm >= 135 && norm < 225) return "compass.posterior";
  return "compass.rightLateral";
}

interface OrientationCompassProps {
  orientation: CameraOrientationAngles;
}

export function OrientationCompass({ orientation }: OrientationCompassProps) {
  const setCameraView = useAnatomyStore((s) => s.setCameraView);
  const { t } = useI18n();
  const facing = t(resolveFacingKey(orientation.azimuthDeg, orientation.elevationDeg));

  return (
    <div
      data-testid="orientation-compass"
      aria-label={`Anatomical orientation: ${facing}`}
      className="pointer-events-auto hidden md:flex flex-col items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface-elevated)]/95 p-2 shadow-[var(--shadow-sm)]"
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <svg
          viewBox="0 0 64 64"
          className="h-14 w-14"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1.25"
          />
          <g transform={`rotate(${-orientation.azimuthDeg} 32 32)`}>
            {/* Anterior (+Z) pointer */}
            <line
              x1="32"
              y1="32"
              x2="32"
              y2="10"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="32" cy="10" r="3" fill="var(--accent)" />
            {/* Posterior (-Z) tick */}
            <line
              x1="32"
              y1="32"
              x2="32"
              y2="52"
              stroke="var(--text-muted)"
              strokeWidth="1.25"
              strokeDasharray="2 2"
            />
            {/* Lateral R/L axis */}
            <line
              x1="12"
              y1="32"
              x2="52"
              y2="32"
              stroke="var(--text-muted)"
              strokeWidth="1.25"
            />
            <text
              x="32"
              y="7"
              textAnchor="middle"
              fill="var(--accent)"
              fontSize="7"
              fontWeight="700"
            >
              A
            </text>
            <text
              x="32"
              y="61"
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="7"
              fontWeight="600"
            >
              P
            </text>
            <text
              x="57"
              y="34.5"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="7"
              fontWeight="600"
            >
              L
            </text>
            <text
              x="7"
              y="34.5"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="7"
              fontWeight="600"
            >
              R
            </text>
          </g>
        </svg>
      </div>

      <span
        data-testid="compass-facing-label"
        className="font-mono-tech text-[10px] font-semibold text-[var(--text-primary)]"
      >
        {facing}
      </span>

      <div className="flex items-center gap-0.5">
        {(
          [
            { view: "front", label: "A" },
            { view: "back", label: "P" },
            { view: "left", label: "L" },
            { view: "right", label: "R" },
          ] as const
        ).map((item) => (
          <button
            key={item.view}
            type="button"
            onClick={() => setCameraView(item.view)}
            title={`Snap to ${item.view} view`}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
