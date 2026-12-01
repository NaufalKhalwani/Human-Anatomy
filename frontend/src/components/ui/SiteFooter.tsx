import { Link } from "react-router-dom";
import { PageContainer } from "./PageContainer";
import { useI18n } from "../../store/useLanguageStore";

export function SiteFooter() {
  const { language, t } = useI18n();
  const isID = language === "id";

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-12">
      <PageContainer>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link to="/" className="inline-flex items-baseline gap-2.5 text-[var(--text-primary)]">
              <span className="font-serif-editorial text-2xl tracking-tight">Anatomy Atlas</span>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                MONOGRAFI 3D
              </span>
            </Link>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              {isID
                ? "Atlas pendidikan anatomi manusia 3D berorientasi presisi klinis. Disusun untuk keperluan pembelajaran struktur, topografi, dan nomenklatur medis, bukan untuk diagnosis klinis."
                : "Educational 3D human anatomy monograph calibrated for structural inspection, topography, and Terminologia Anatomica reference. Educational use only."}
            </p>
          </div>

          <nav aria-label="Footer explore links" className="lg:col-span-2">
            <p className="font-mono-tech text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {isID ? "Eksplorasi" : "Explore"}
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link
                  to="/explorer"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Penjelajah 3D" : t("footer.explorer")}
                </Link>
              </li>
              <li>
                <Link
                  to="/systems"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Sistem Tubuh" : t("footer.systems")}
                </Link>
              </li>
              <li>
                <Link
                  to="/explorer?tour=cardiopulmonary-circulation&step=1"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Tur 3D Terpandu" : "Guided 3D Tours"}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Footer curriculum links" className="lg:col-span-2">
            <p className="font-mono-tech text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {isID ? "Kurikulum" : "Curriculum"}
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link
                  to="/learning"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Pembelajaran" : t("footer.learning")}
                </Link>
              </li>
              <li>
                <Link
                  to="/quizzes"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Kuis & Asesmen" : t("footer.quizzes")}
                </Link>
              </li>
              <li>
                <Link
                  to="/flashcards"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Kartu Hafalan" : t("nav.flashcards")}
                </Link>
              </li>
              <li>
                <Link
                  to="/progress"
                  className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  {isID ? "Progres Belajar" : t("nav.progress")}
                </Link>
              </li>
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <p className="font-mono-tech text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {isID ? "Referensi & Standar" : "References"}
            </p>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li>
                <Link to="/about" className="hover:text-[var(--accent)] transition-colors">
                  {isID ? "Referensi TA98 & Manifest" : t("footer.about")}
                </Link>
              </li>
              <li>Terminologia Anatomica (TA98)</li>
              <li>Gray&apos;s Anatomy, 42nd Edition</li>
              <li>HuBMAP HRA · BodyParts3D v4.0</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--border)] pt-5 font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>BODYPARTS3D v4.0 (DBCLS) · HUBMAP HRA VH_F v4.9.0 · CC BY 4.0 INTERNATIONAL</p>
          <p>78 VERIFIED 3D STRUCTURES · MALE 62 + FEMALE 51 · TA98 ALIGNED</p>
        </div>
      </PageContainer>
    </footer>
  );
}
