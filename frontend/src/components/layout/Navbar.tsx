import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, Moon, Search, Sun, X } from "lucide-react";
import { FALLBACK_STRUCTURES } from "../../data/anatomyCatalog";
import { FEMALE_EXPANSION_FALLBACK_STRUCTURES, isStructureInVariant } from "../../data/modelVariants";
import { localizeStructure } from "../../i18n/contentTranslations";
import { buildExplorerLessonUrl } from "../../lib/explorerLinks";
import { useAnatomyStore } from "../../store/useAnatomyStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useI18n } from "../../store/useLanguageStore";

interface NavbarProps {
  apiSource?: "api" | "fallback";
}

const ALL_SEARCHABLE_STRUCTURES = [...FALLBACK_STRUCTURES, ...FEMALE_EXPANSION_FALLBACK_STRUCTURES];

export function Navbar({ apiSource }: NavbarProps) {
  const theme = useAnatomyStore((s) => s.theme);
  const toggleTheme = useAnatomyStore((s) => s.toggleTheme);
  const authStatus = useAuthStore((s) => s.status);
  const authUser = useAuthStore((s) => s.user);
  const updatePreferredLanguage = useAuthStore((s) => s.updatePreferredLanguage);
  const { language, t } = useI18n();
  const isID = language === "id";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const isExplorer = location.pathname.startsWith("/explorer");
  const isCurriculumActive =
    location.pathname.startsWith("/learning") ||
    location.pathname.startsWith("/quizzes") ||
    location.pathname.startsWith("/flashcards") ||
    location.pathname.startsWith("/progress");

  const handleLanguageChange = (next: "en" | "id") => {
    if (next !== language) {
      void updatePreferredLanguage(next);
    }
  };

  useEffect(() => {
    setCurriculumOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCurriculumOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCurriculumOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const localized = ALL_SEARCHABLE_STRUCTURES.map((st) => localizeStructure(st, language));
    if (!q) return localized.slice(0, 8);
    return localized
      .filter(
        (st) =>
          st.name.toLowerCase().includes(q) ||
          st.latin_name.toLowerCase().includes(q) ||
          st.ta98_code.toLowerCase().includes(q) ||
          (st.system?.name.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 10);
  }, [searchQuery, language]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center rounded-md px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
      isActive
        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
    }`;

  const curriculumLinks = [
    {
      to: "/learning",
      label: isID ? "Pembelajaran" : "Learning Paths",
    },
    {
      to: "/quizzes",
      label: isID ? "Kuis & Asesmen" : "Quizzes & Assessments",
    },
    {
      to: "/flashcards",
      label: isID ? "Kartu Hafalan" : "Flashcards",
    },
    ...(authStatus === "authenticated"
      ? [{ to: "/progress", label: isID ? "Progres Belajar" : "Progress Dashboard" }]
      : []),
  ];

  const handleSelectStructure = (slug: string) => {
    setSearchOpen(false);
    setSearchQuery("");
    navigate(buildExplorerLessonUrl({ structureSlug: slug }));
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-baseline gap-2.5 text-[var(--text-primary)] shrink-0"
            >
              <span className="font-serif-editorial text-[22px] leading-none tracking-tight text-[var(--text-primary)]">
                Anatomy Atlas
              </span>
              <span className="font-mono-tech hidden text-[10px] tracking-wider uppercase text-[var(--text-muted)] xl:inline">
                TA98
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary Navigation">
              <NavLink to="/explorer" className={navLinkClass}>
                {isID ? "Penjelajah 3D" : "3D Explorer"}
              </NavLink>
              <NavLink to="/systems" className={navLinkClass}>
                {isID ? "Sistem Tubuh" : "Body Systems"}
              </NavLink>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setCurriculumOpen((open) => !open)}
                  aria-expanded={curriculumOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                    isCurriculumActive || curriculumOpen
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{isID ? "Kurikulum" : "Curriculum"}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${curriculumOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>

                {curriculumOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-1.5 w-52 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] py-1"
                  >
                    {curriculumLinks.map((sub) => (
                      <NavLink
                        key={sub.to}
                        to={sub.to}
                        role="menuitem"
                        className={({ isActive }) =>
                          `block px-3 py-2 text-[13px] transition-colors ${
                            isActive
                              ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
                          }`
                        }
                      >
                        {sub.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>

              <NavLink to="/about" className={navLinkClass}>
                {isID ? "Referensi TA98" : "TA98 Reference"}
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="quick-search-trigger"
              onClick={() => setSearchOpen(true)}
              aria-label={isID ? "Cari struktur atau kode TA98" : "Search structure or TA98 code"}
              className="hidden items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg-background)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors md:inline-flex"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {isID ? "Cari struktur / TA98" : "Search structure / TA98"}
              </span>
              <kbd className="font-mono-tech rounded border border-[var(--border)] bg-[var(--bg-surface)] px-1 text-[10px] text-[var(--text-muted)]">
                ⌘K
              </kbd>
            </button>

            {apiSource ? (
              <span
                className="font-mono-tech hidden rounded-md border border-[var(--border)] bg-[var(--bg-background)] px-2 py-1 text-[10px] uppercase text-[var(--text-muted)] 2xl:inline-flex"
                title={
                  apiSource === "api"
                    ? "Connected to Anatomy Atlas Go + PostgreSQL API"
                    : "Using verified local catalog"
                }
              >
                {apiSource === "api" ? t("nav.liveApi") : t("nav.localCatalog")}
              </span>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t("nav.switchThemeLight") : t("nav.switchThemeDark")}
              title={theme === "dark" ? t("nav.switchThemeLight") : t("nav.switchThemeDark")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-background)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <div
              data-testid="language-switcher"
              role="group"
              aria-label={t("nav.switchLanguage")}
              className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-background)] p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                data-testid="lang-btn-en"
                onClick={() => handleLanguageChange("en")}
                aria-pressed={language === "en"}
                className={`rounded px-2 py-0.5 transition-colors ${
                  language === "en"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-btn-id"
                onClick={() => handleLanguageChange("id")}
                aria-pressed={language === "id"}
                className={`rounded px-2 py-0.5 transition-colors ${
                  language === "id"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                ID
              </button>
            </div>

            {authStatus === "authenticated" && authUser ? (
              <Link
                to="/account"
                title={authUser.name}
                aria-label={`${t("nav.account")}: ${authUser.name}`}
                className="hidden items-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors sm:inline-flex"
              >
                <span className="max-w-[96px] truncate">{authUser.name}</span>
              </Link>
            ) : (
              <Link
                to="/auth"
                className="hidden items-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors sm:inline-flex"
              >
                {isID ? "Masuk" : t("nav.signIn")}
              </Link>
            )}

            {!isExplorer ? (
              <Link
                to="/explorer"
                className="hidden items-center rounded-md bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--text-inverse)] hover:bg-[var(--accent-hover)] transition-colors lg:inline-flex"
              >
                {isID ? "Mulai" : "Start"}
              </Link>
            ) : (
              <span className="hidden rounded-md border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[var(--accent)] lg:inline-flex">
                {t("nav.explorerActive")}
              </span>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={t("nav.toggleMenu")}
              aria-expanded={mobileMenuOpen}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchOpen(true);
              }}
              className="mb-2 flex w-full items-center justify-between rounded-md border border-[var(--border)] bg-[var(--bg-background)] px-3 py-2 text-xs text-[var(--text-muted)]"
            >
              <span>{isID ? "Cari struktur / TA98" : "Search structure / TA98"}</span>
              <span className="font-mono-tech text-[10px]">⌘K</span>
            </button>
            <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
              <NavLink
                to="/explorer"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-xs font-medium ${
                    isActive
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                  }`
                }
              >
                {isID ? "Penjelajah 3D" : "3D Explorer"}
              </NavLink>
              <NavLink
                to="/systems"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-xs font-medium ${
                    isActive
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                  }`
                }
              >
                {isID ? "Sistem Tubuh" : "Body Systems"}
              </NavLink>
              {curriculumLinks.map((sub) => (
                <NavLink
                  key={sub.to}
                  to={sub.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-md px-3 py-2 text-xs font-medium ${
                      isActive
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                    }`
                  }
                >
                  {sub.label}
                </NavLink>
              ))}
              <NavLink
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-xs font-medium ${
                    isActive
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
                  }`
                }
              >
                {isID ? "Referensi TA98" : "TA98 Reference"}
              </NavLink>
              <Link
                to={authStatus === "authenticated" ? "/account" : "/auth"}
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 rounded-md border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                {authStatus === "authenticated" && authUser
                  ? `${t("nav.account")} (${authUser.name})`
                  : isID
                  ? "Masuk / Daftar"
                  : t("nav.signInRegister")}
              </Link>
              <Link
                to="/explorer"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 flex items-center justify-center rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--text-inverse)]"
              >
                {isID ? "Mulai Eksplorasi" : "Start"}
              </Link>
            </nav>
          </div>
        ) : null}
      </header>

      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0F1216]/60 px-4 pt-20 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={isID ? "Pencarian cepat struktur anatomi" : "Quick anatomical structure search"}
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isID
                    ? "Ketik nama struktur, istilah Latin, atau kode TA98..."
                    : "Type structure name, Latin term, or TA98 code..."
                }
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label={t("common.close")}
                className="rounded-md border border-[var(--border)] px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
              {searchResults.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                  {t("explorer.noResults")}
                </p>
              ) : (
                searchResults.map((st) => {
                  const inMale = isStructureInVariant(st.slug, "male");
                  const inFemale = isStructureInVariant(st.slug, "female_hra");
                  return (
                    <button
                      key={st.slug}
                      type="button"
                      onClick={() => handleSelectStructure(st.slug)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[var(--bg-surface-muted)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {st.name}{" "}
                          <span className="font-serif-editorial ml-1 text-sm font-normal italic text-[var(--text-muted)]">
                            {st.latin_name}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {st.system?.name ?? st.region} ·{" "}
                          {inMale && inFemale
                            ? isID
                              ? "Pria + Wanita VH_F"
                              : "Male + Female VH_F"
                            : inFemale
                            ? isID
                              ? "Wanita VH_F"
                              : "Female VH_F"
                            : isID
                            ? "Pria"
                            : "Male"}
                        </p>
                      </div>
                      <span className="font-mono-tech shrink-0 text-[11px] font-medium text-[var(--accent)]">
                        {st.ta98_code}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
