package api_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"anatomy-atlas/backend/internal/api"
	"anatomy-atlas/backend/internal/config"
	"anatomy-atlas/backend/internal/database"
	"anatomy-atlas/backend/internal/models"
	"github.com/glebarez/sqlite"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupTestRouter(t *testing.T) (http.Handler, *gorm.DB) {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("failed to open in-memory sqlite: %v", err)
	}
	if err := database.AutoMigrateAll(db); err != nil {
		t.Fatalf("failed to migrate: %v", err)
	}
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("failed to seed: %v", err)
	}
	// Verify idempotent double-seeding
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("idempotent re-seed failed: %v", err)
	}

	cfg := config.Config{
		Port:               "8080",
		GinMode:            "test",
		JWTSecret:          "test-jwt-secret-key-for-unit-tests-only-32b",
		CORSAllowedOrigins: []string{"http://localhost:5173"},
	}
	return api.NewRouter(db, "sqlite", cfg), db
}

func registerUserAndGetToken(t *testing.T, router http.Handler, name, email string) string {
	t.Helper()
	payload, _ := json.Marshal(map[string]string{
		"name":     name,
		"email":    email,
		"password": "SecurePassword123",
	})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/register", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on register (%s), got %d: %s", email, rec.Code, rec.Body.String())
	}
	var resp struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil || resp.Token == "" {
		t.Fatalf("missing token for %s: %v", email, err)
	}
	return resp.Token
}

func TestHealthAndCoreAnatomyEndpoints(t *testing.T) {
	router, db := setupTestRouter(t)

	// Confirm exact counts after double-seed
	var sysCount, structCount, meshCount int64
	db.Model(&models.BodySystem{}).Count(&sysCount)
	db.Model(&models.AnatomicalStructure{}).Count(&structCount)
	db.Model(&models.ModelMesh{}).Count(&meshCount)
	if sysCount != 11 || structCount != 78 || meshCount != 78 {
		t.Fatalf("unexpected seeded counts: systems=%d structures=%d meshes=%d", sysCount, structCount, meshCount)
	}

	// 1. Health endpoint
	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /health, got %d", rec.Code)
	}
	var health map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &health); err != nil {
		t.Fatalf("invalid health JSON: %v", err)
	}
	if int(health["body_systems_count"].(float64)) != 11 || int(health["verified_meshes_count"].(float64)) != 78 {
		t.Fatalf("unexpected health telemetry: %+v", health)
	}

	// 2. Systems list and detail
	req = httptest.NewRequest(http.MethodGet, "/api/v1/systems", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /systems, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/systems/muscular", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /systems/muscular, got %d", rec.Code)
	}

	// 3. Structure detail by slug (biceps-brachii) and numeric ID
	req = httptest.NewRequest(http.MethodGet, "/api/v1/structures/biceps-brachii", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /structures/biceps-brachii, got %d", rec.Code)
	}
	var structResp struct {
		Data struct {
			Slug              string           `json:"slug"`
			LatinName         string           `json:"latin_name"`
			Details           []map[string]any `json:"details"`
			RelatedStructures []map[string]any `json:"related_structures"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &structResp); err != nil {
		t.Fatalf("invalid structure JSON: %v", err)
	}
	if structResp.Data.Slug != "biceps-brachii" || len(structResp.Data.Details) < 4 {
		t.Fatalf("unexpected biceps-brachii payload: %+v", structResp.Data)
	}

	// 4. Search endpoint + oversized query rejection
	req = httptest.NewRequest(http.MethodGet, "/api/v1/structures/search?q=femur", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on search, got %d", rec.Code)
	}

	tooLong := strings.Repeat("a", 101)
	req = httptest.NewRequest(http.MethodGet, "/api/v1/structures/search?q="+tooLong, nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for >100 char search query, got %d", rec.Code)
	}

	// 5. Related structures & models endpoints
	for _, path := range []string{
		"/api/v1/structures/biceps-brachii/related",
		"/api/v1/models",
		"/api/v1/models/human-anatomy-phase2",
		"/api/v1/models/human-anatomy-mvp",
		"/api/v1/learning/paths",
		"/api/v1/learning/lessons/1",
		"/api/v1/quizzes",
		"/api/v1/quizzes/1",
	} {
		req = httptest.NewRequest(http.MethodGet, path, nil)
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 on %s, got %d: %s", path, rec.Code, rec.Body.String())
		}
	}
}

func TestAuthBookmarksLearningQuizAndSecurity(t *testing.T) {
	router, _ := setupTestRouter(t)

	// Unauthenticated access to protected endpoints must fail with 401
	for _, ep := range []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/v1/auth/me"},
		{http.MethodGet, "/api/v1/bookmarks"},
		{http.MethodGet, "/api/v1/learning/progress"},
		{http.MethodGet, "/api/v1/quizzes/attempts"},
	} {
		req := httptest.NewRequest(ep.method, ep.path, nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401 for unauthenticated %s %s, got %d", ep.method, ep.path, rec.Code)
		}
	}

	// Tampered JWT must fail with 401
	req := httptest.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
	req.Header.Set("Authorization", "Bearer invalid.jwt.token")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for tampered JWT, got %d", rec.Code)
	}

	// Register two distinct users to verify IDOR protection
	tokenA := registerUserAndGetToken(t, router, "Dr. Nadia", "nadia@example.edu")
	tokenB := registerUserAndGetToken(t, router, "Dr. Arif", "arif@example.edu")

	// Login flow
	loginPayload := []byte(`{"email":"nadia@example.edu","password":"SecurePassword123"}`)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", bytes.NewReader(loginPayload))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on login, got %d", rec.Code)
	}

	// User A creates bookmark
	bmPayload := []byte(`{"structure_slug":"heart"}`)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/bookmarks", bytes.NewReader(bmPayload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on create bookmark, got %d: %s", rec.Code, rec.Body.String())
	}
	var bmCreateResp struct {
		Data struct {
			ID uint `json:"id"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &bmCreateResp); err != nil {
		t.Fatalf("invalid bookmark JSON: %v", err)
	}

	// User B attempts to delete User A's bookmark -> must be blocked (404)
	req = httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/v1/bookmarks/%d", bmCreateResp.Data.ID), nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for cross-user bookmark delete (IDOR check), got %d", rec.Code)
	}

	// User A records learning progress
	progPayload := []byte(`{"lesson_id":1,"completion_status":"completed"}`)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/learning/progress", bytes.NewReader(progPayload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on learning progress, got %d: %s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/learning/progress", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on list learning progress, got %d", rec.Code)
	}

	// User A attempting to spoof score on /quizzes/:id/attempts must be rejected (400)
	spoofPayload := []byte(`{"score":7,"total_questions":8}`)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/quizzes/1/attempts", bytes.NewReader(spoofPayload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when client spoofs score on quiz attempt, got %d: %s", rec.Code, rec.Body.String())
	}

	// User A lists quiz attempts (authenticated)
	req = httptest.NewRequest(http.MethodGet, "/api/v1/quizzes/attempts", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on list quiz attempts, got %d", rec.Code)
	}

	// CORS allowlist verification
	req = httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:5173" {
		t.Fatalf("expected allowed origin header, got %q", rec.Header().Get("Access-Control-Allow-Origin"))
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	req.Header.Set("Origin", "https://evil.example.com")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("disallowed origin unexpectedly echoed: %q", rec.Header().Get("Access-Control-Allow-Origin"))
	}
}

func TestConfigReleaseValidation(t *testing.T) {
	badCfg := config.Config{
		GinMode:            "release",
		JWTSecret:          "change-me-in-production-min-32-bytes",
		JWTSecretEphemeral: false,
	}
	if err := badCfg.Validate(); err == nil {
		t.Fatal("expected Validate() to reject placeholder JWT_SECRET in release mode")
	}

	ephemeralCfg := config.Config{
		GinMode:            "release",
		JWTSecret:          "0123456789abcdef0123456789abcdef",
		JWTSecretEphemeral: true,
	}
	if err := ephemeralCfg.Validate(); err == nil {
		t.Fatal("expected Validate() to reject ephemeral secret in release mode")
	}

	validCfg := config.Config{
		GinMode:            "release",
		DatabaseURL:        "postgres://anatomy_app:secret@postgres:5432/anatomy_atlas?sslmode=require",
		DBFallbackSQLite:   false,
		JWTSecret:          "explicit-production-secret-key-at-least-32-chars",
		JWTSecretEphemeral: false,
		CORSAllowedOrigins: []string{"https://anatomy-atlas.example.com"},
	}
	if err := validCfg.Validate(); err != nil {
		t.Fatalf("expected valid release config to pass, got %v", err)
	}
}

// TestPostgreSQLIntegration runs when TEST_POSTGRES_URL is set to verify real PostgreSQL migration, seeding, FKs, and querying.
func TestPostgreSQLIntegration(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("TEST_POSTGRES_URL"))
	if dsn == "" {
		t.Skip("TEST_POSTGRES_URL not set; skipping PostgreSQL integration test")
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("failed to connect to PostgreSQL: %v", err)
	}

	if err := database.AutoMigrateAll(db); err != nil {
		t.Fatalf("PostgreSQL AutoMigrate failed: %v", err)
	}
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("PostgreSQL SeedIfEmpty failed: %v", err)
	}
	// Verify idempotent second run on PostgreSQL
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("PostgreSQL second SeedIfEmpty failed: %v", err)
	}

	cfg := config.Config{
		Port:               "8080",
		GinMode:            "test",
		JWTSecret:          "postgres-integration-test-jwt-secret-32b",
		CORSAllowedOrigins: []string{"http://localhost:5173"},
	}
	router := api.NewRouter(db, "postgres", cfg)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on PG /health, got %d", rec.Code)
	}
	var health map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &health)
	if health["db_driver"] != "postgres" || int(health["verified_meshes_count"].(float64)) != 78 {
		t.Fatalf("unexpected PostgreSQL health payload: %+v", health)
	}

	// Check bidirectional related structures on PostgreSQL
	req = httptest.NewRequest(http.MethodGet, "/api/v1/structures/skull/related", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on PG related structures, got %d", rec.Code)
	}

	// Verify Phase 3.1A + 4.9 curriculum counts & structure coverage on PostgreSQL
	var pathCount, modCount, lessonCount, distinctStructCount int64
	db.Model(&models.LearningPath{}).Count(&pathCount)
	db.Model(&models.LearningModule{}).Count(&modCount)
	db.Model(&models.Lesson{}).Count(&lessonCount)
	db.Model(&models.LessonStructure{}).Distinct("structure_id").Count(&distinctStructCount)
	if pathCount != 5 || modCount != 12 || lessonCount != 24 || distinctStructCount != 40 {
		t.Fatalf("unexpected PG Phase 3.1A+4.6D curriculum counts: paths=%d modules=%d lessons=%d uniqueStructures=%d",
			pathCount, modCount, lessonCount, distinctStructCount)
	}

	// Verify composite unique index on lesson_structures rejects duplicate pair
	var firstLink models.LessonStructure
	if err := db.First(&firstLink).Error; err != nil {
		t.Fatalf("expected seeded lesson_structure: %v", err)
	}
	dupLink := models.LessonStructure{
		LessonID:    firstLink.LessonID,
		StructureID: firstLink.StructureID,
		SortOrder:   99,
	}
	if err := db.Create(&dupLink).Error; err == nil {
		t.Fatalf("expected unique constraint error on duplicate lesson_structures (lesson_id, structure_id)")
	}

	// Verify Phase 3.3A + 4.8 assessments & questions on PostgreSQL
	var assessCount, assessQCount int64
	db.Model(&models.Assessment{}).Count(&assessCount)
	db.Model(&models.QuizQuestion{}).Where("assessment_id IS NOT NULL").Count(&assessQCount)
	if assessCount != 5 || assessQCount != 28 {
		t.Fatalf("unexpected PG Phase 3.3A+4.8 assessment counts: assessments=%d questions=%d", assessCount, assessQCount)
	}

	// Verify server-side grading + persistence on PostgreSQL
	pgToken := registerUserAndGetToken(t, router, "PG Assessor", fmt.Sprintf("pg-assess-%d@example.edu", os.Getpid()))
	var skelAssessment models.Assessment
	if err := db.Preload("Questions.Options").Where("slug = ?", "skeletal-landmarks-check").First(&skelAssessment).Error; err != nil {
		t.Fatalf("load PG skeletal assessment: %v", err)
	}
	var pgAnswers []map[string]any
	for _, q := range skelAssessment.Questions {
		if q.QuestionType == "identify_3d" {
			pgAnswers = append(pgAnswers, map[string]any{
				"question_id":             q.ID,
				"selected_structure_slug": q.StructureSlug,
			})
		} else {
			var correctIDs []uint
			for _, o := range q.Options {
				if o.IsCorrect {
					correctIDs = append(correctIDs, o.ID)
				}
			}
			pgAnswers = append(pgAnswers, map[string]any{
				"question_id":         q.ID,
				"selected_option_ids": correctIDs,
			})
		}
	}
	pgSubBody, _ := json.Marshal(map[string]any{"answers": pgAnswers})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(pgSubBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+pgToken)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on PG assessment submission, got %d: %s", rec.Code, rec.Body.String())
	}

	// Verify Phase 3.4A + 4.8 flashcard decks, cards, and review persistence on PostgreSQL
	var deckCount, cardCount int64
	db.Model(&models.FlashcardDeck{}).Count(&deckCount)
	db.Model(&models.Flashcard{}).Count(&cardCount)
	if deckCount != 5 || cardCount != 41 {
		t.Fatalf("unexpected PG Phase 3.4A+4.8 flashcard counts: decks=%d cards=%d", deckCount, cardCount)
	}
	var firstCard models.Flashcard
	if err := db.First(&firstCard).Error; err != nil {
		t.Fatalf("load PG flashcard: %v", err)
	}
	req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", firstCard.ID), strings.NewReader(`{"rating":"good"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+pgToken)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on PG flashcard review, got %d: %s", rec.Code, rec.Body.String())
	}

	// Verify Phase 3.5 unified /learning/summary aggregation on PostgreSQL
	req = httptest.NewRequest(http.MethodGet, "/api/v1/learning/summary", nil)
	req.Header.Set("Authorization", "Bearer "+pgToken)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on PG /learning/summary, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestPhase31ACurriculumSchemaAndIdempotency(t *testing.T) {
	router, db := setupTestRouter(t)

	// Re-run seed a third time to prove strict idempotency
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("third idempotent seed failed: %v", err)
	}

	var pathCount, modCount, lessonCount, distinctStructCount int64
	db.Model(&models.LearningPath{}).Count(&pathCount)
	db.Model(&models.LearningModule{}).Count(&modCount)
	db.Model(&models.Lesson{}).Count(&lessonCount)
	db.Model(&models.LessonStructure{}).Distinct("structure_id").Count(&distinctStructCount)

	if pathCount != 5 || modCount != 12 || lessonCount != 24 {
		t.Fatalf("unexpected curriculum counts: paths=%d modules=%d lessons=%d", pathCount, modCount, lessonCount)
	}
	if distinctStructCount != 40 {
		t.Fatalf("expected all 40 verified 3D structures covered in lesson_structures, got %d", distinctStructCount)
	}

	// Ensure zero unsupported structures (has_3d_mesh = false) are referenced
	var unsupportedCount int64
	db.Table("lesson_structures").
		Joins("JOIN anatomical_structures ON anatomical_structures.id = lesson_structures.structure_id").
		Where("anatomical_structures.has_3d_mesh = ?", false).
		Count(&unsupportedCount)
	if unsupportedCount != 0 {
		t.Fatalf("found %d lesson links referencing unsupported structures", unsupportedCount)
	}

	// Verify composite unique indexes on lesson_structures, bookmarks, and user_progresses
	var firstLink models.LessonStructure
	db.First(&firstLink)
	if err := db.Create(&models.LessonStructure{
		LessonID:    firstLink.LessonID,
		StructureID: firstLink.StructureID,
	}).Error; err == nil {
		t.Fatalf("expected duplicate lesson_structures insert to fail unique index")
	}

	user := models.User{Name: "Test Learner", Email: "unique-check@example.com", PasswordHash: "hash"}
	if err := db.Create(&user).Error; err != nil {
		t.Fatalf("create user: %v", err)
	}
	if err := db.Create(&models.Bookmark{UserID: user.ID, StructureID: firstLink.StructureID}).Error; err != nil {
		t.Fatalf("create first bookmark: %v", err)
	}
	if err := db.Create(&models.Bookmark{UserID: user.ID, StructureID: firstLink.StructureID}).Error; err == nil {
		t.Fatalf("expected duplicate bookmark (user_id, structure_id) to fail unique index")
	}
	if err := db.Create(&models.UserProgress{UserID: user.ID, LessonID: firstLink.LessonID, CompletionStatus: "in_progress"}).Error; err != nil {
		t.Fatalf("create first progress: %v", err)
	}
	if err := db.Create(&models.UserProgress{UserID: user.ID, LessonID: firstLink.LessonID, CompletionStatus: "completed"}).Error; err == nil {
		t.Fatalf("expected duplicate user_progress (user_id, lesson_id) to fail unique index")
	}

	// Verify backward-compatible API payloads include modules, lessons, and structures
	req := httptest.NewRequest(http.MethodGet, "/api/v1/learning/paths/skeletal-foundations", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /learning/paths/skeletal-foundations, got %d", rec.Code)
	}
	var pathResp struct {
		Data models.LearningPath `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &pathResp); err != nil {
		t.Fatalf("unmarshal path response: %v", err)
	}
	if len(pathResp.Data.Modules) != 3 || len(pathResp.Data.Lessons) != 6 {
		t.Fatalf("expected 3 modules and 6 lessons on skeletal-foundations, got modules=%d lessons=%d",
			len(pathResp.Data.Modules), len(pathResp.Data.Lessons))
	}
	if len(pathResp.Data.Modules[0].Lessons) == 0 || len(pathResp.Data.Modules[0].Lessons[0].Structures) == 0 {
		t.Fatalf("expected preloaded module lessons and linked 3D structures")
	}
}
