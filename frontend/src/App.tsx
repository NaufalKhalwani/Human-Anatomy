import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Navbar } from "./components/layout/Navbar";
import { RequireAuth } from "./components/auth/RequireAuth";
import { SiteFooter } from "./components/ui/SiteFooter";
import { HomePage } from "./pages/HomePage";
import { SystemsPage } from "./pages/SystemsPage";
import { SystemDetailPage } from "./pages/SystemDetailPage";
import { fetchBodySystems } from "./services/api";
import { useAnatomyStore } from "./store/useAnatomyStore";
import { useAuthStore } from "./store/useAuthStore";
import { useI18n } from "./store/useLanguageStore";

const ExplorerPage = lazy(() =>
  import("./pages/ExplorerPage").then((m) => ({ default: m.ExplorerPage }))
);
const LearningPage = lazy(() =>
  import("./pages/LearningPage").then((m) => ({ default: m.LearningPage }))
);
const LearningPathDetailPage = lazy(() =>
  import("./pages/LearningPathDetailPage").then((m) => ({
    default: m.LearningPathDetailPage,
  }))
);
const LessonDetailPage = lazy(() =>
  import("./pages/LessonDetailPage").then((m) => ({
    default: m.LessonDetailPage,
  }))
);
const QuizPage = lazy(() =>
  import("./pages/QuizPage").then((m) => ({ default: m.QuizPage }))
);
const AssessmentSessionPage = lazy(() =>
  import("./pages/AssessmentSessionPage").then((m) => ({
    default: m.AssessmentSessionPage,
  }))
);
const FlashcardsPage = lazy(() =>
  import("./pages/FlashcardsPage").then((m) => ({
    default: m.FlashcardsPage,
  }))
);
const FlashcardStudyPage = lazy(() =>
  import("./pages/FlashcardStudyPage").then((m) => ({
    default: m.FlashcardStudyPage,
  }))
);
const ProgressDashboardPage = lazy(() =>
  import("./pages/ProgressDashboardPage").then((m) => ({
    default: m.ProgressDashboardPage,
  }))
);
const AboutPage = lazy(() =>
  import("./pages/AboutPage").then((m) => ({ default: m.AboutPage }))
);
const AuthPage = lazy(() =>
  import("./pages/AuthPage").then((m) => ({ default: m.AuthPage }))
);
const AccountPage = lazy(() =>
  import("./pages/AccountPage").then((m) => ({ default: m.AccountPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function RouteLoaderFallback() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[var(--bg-background)]">
      <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        {t("common.loadingModule")}
      </div>
    </div>
  );
}

function AppShell() {
  const theme = useAnatomyStore((s) => s.theme);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const { language } = useI18n();
  const location = useLocation();
  const isExplorer = location.pathname.startsWith("/explorer");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("lang", language);
    void queryClient.invalidateQueries();
  }, [language]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const { data: systemsRes } = useQuery({
    queryKey: ["body-systems"],
    queryFn: fetchBodySystems,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-background)] text-[var(--text-primary)]">
      <Navbar apiSource={systemsRes?.source} />
      <div className="flex-1">
        <Suspense fallback={<RouteLoaderFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explorer" element={<ExplorerPage />} />
            <Route path="/systems" element={<SystemsPage />} />
            <Route path="/systems/:slug" element={<SystemDetailPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/learning/:pathSlug" element={<LearningPathDetailPage />} />
            <Route path="/learning/:pathSlug/lessons/:lessonId" element={<LessonDetailPage />} />
            <Route path="/quizzes" element={<QuizPage />} />
            <Route path="/quizzes/:assessmentSlug" element={<AssessmentSessionPage />} />
            <Route
              path="/quizzes/attempts/:attemptId"
              element={
                <RequireAuth>
                  <AssessmentSessionPage />
                </RequireAuth>
              }
            />
            <Route path="/flashcards" element={<FlashcardsPage />} />
            <Route path="/flashcards/:deckSlug" element={<FlashcardStudyPage />} />
            <Route
              path="/progress"
              element={
                <RequireAuth>
                  <ProgressDashboardPage />
                </RequireAuth>
              }
            />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route
              path="/account"
              element={
                <RequireAuth>
                  <AccountPage />
                </RequireAuth>
              }
            />
          </Routes>
        </Suspense>
      </div>
      {!isExplorer ? <SiteFooter /> : null}
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
