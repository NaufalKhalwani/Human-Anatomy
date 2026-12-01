package api

import (
	"log/slog"
	"time"

	"anatomy-atlas/backend/internal/config"
	"anatomy-atlas/backend/internal/middleware"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func NewRouter(db *gorm.DB, dbDriver string, cfg config.Config) *gin.Engine {
	if cfg.GinMode == "release" {
		gin.SetMode(gin.ReleaseMode)
	}

	router := gin.New()
	// Prevent X-Forwarded-For spoofing unless explicit reverse proxy CIDRs are configured.
	if len(cfg.TrustedProxies) > 0 {
		if err := router.SetTrustedProxies(cfg.TrustedProxies); err != nil {
			slog.Warn("invalid TRUSTED_PROXIES configuration; disabling proxy trust", "error", err.Error())
			_ = router.SetTrustedProxies(nil)
		}
	} else {
		_ = router.SetTrustedProxies(nil)
	}

	router.Use(middleware.RequestLogger(slog.Default()), gin.Recovery())
	router.Use(middleware.SecurityHeaders())
	router.Use(middleware.CORS(cfg.CORSAllowedOrigins))
	router.Use(middleware.MaxBodySize(cfg.MaxBodyBytes))

	h := NewHandler(db, dbDriver, cfg)

	// Unthrottled liveness and readiness probes for orchestrators and load balancers.
	router.GET("/healthz", h.Liveness)
	router.GET("/readyz", h.Readiness)

	v1 := router.Group("/api/v1")
	v1.Use(middleware.RateLimiter(240, time.Minute))
	{
		v1.GET("/health", h.Health)

		// Public Anatomy endpoints
		v1.GET("/systems", h.ListSystems)
		v1.GET("/systems/:id", h.GetSystem)
		v1.GET("/structures", h.ListStructures)
		v1.GET("/structures/search", h.SearchStructures)
		v1.GET("/structures/:id", h.GetStructure)
		v1.GET("/structures/:id/related", h.GetRelatedStructures)
		v1.GET("/models", h.ListModels)
		v1.GET("/models/:id", h.GetModel)

		// Public Learning & Assessment catalog endpoints
		v1.GET("/learning/paths", h.ListLearningPaths)
		v1.GET("/learning/paths/:id", h.GetLearningPath)
		v1.GET("/learning/lessons/:id", h.GetLesson)
		v1.GET("/assessments", h.ListAssessments)
		v1.GET("/assessments/:id", h.GetAssessment)
		v1.GET("/flashcards/decks", h.ListFlashcardDecks)
		v1.GET("/flashcards/decks/:id", h.GetFlashcardDeck)
		v1.GET("/quizzes", h.ListQuizzes)
		v1.GET("/quizzes/:id", h.GetQuiz)
		v1.GET("/assistant/status", h.AssistantStatus)

		// Auth routes with stricter rate limiting
		auth := v1.Group("/auth")
		auth.Use(middleware.RateLimiter(30, time.Minute))
		{
			auth.POST("/register", h.Register)
			auth.POST("/login", h.Login)
			auth.POST("/logout", h.Logout)
		}

		// Authenticated routes
		protected := v1.Group("")
		protected.Use(middleware.RequireAuth(cfg.JWTSecret))
		{
			protected.POST("/auth/refresh", h.RefreshToken)
			protected.GET("/auth/me", h.Me)
			protected.PATCH("/auth/me", h.UpdateProfile)
			protected.GET("/bookmarks", h.ListBookmarks)
			protected.POST("/bookmarks", h.CreateBookmark)
			protected.DELETE("/bookmarks/:id", h.DeleteBookmark)
			protected.POST("/learning/progress", h.RecordLearningProgress)
			protected.GET("/learning/progress", h.ListLearningProgress)
			protected.GET("/learning/summary", h.GetLearningSummary)
			protected.POST("/assessments/:id/attempts", h.SubmitAssessmentAttempt)
			protected.GET("/assessments/attempts", h.ListAssessmentAttempts)
			protected.GET("/assessments/attempts/:attemptId", h.GetAssessmentAttempt)
			protected.POST("/flashcards/:id/review", h.RecordFlashcardReview)
			protected.GET("/flashcards/reviews", h.ListFlashcardReviews)
			protected.DELETE("/flashcards/reviews/:reviewId", h.DeleteFlashcardReview)
			protected.POST("/quizzes/:id/attempts", h.SubmitAssessmentAttempt)
			protected.GET("/quizzes/attempts", h.ListAssessmentAttempts)

			assistant := protected.Group("/assistant")
			assistant.Use(middleware.RateLimiter(15, time.Minute))
			{
				assistant.POST("/ask", h.AskAssistant)
				assistant.GET("/history", h.ListAssistantHistory)
				assistant.DELETE("/history", h.ClearAssistantHistory)
			}
		}
	}

	return router
}
