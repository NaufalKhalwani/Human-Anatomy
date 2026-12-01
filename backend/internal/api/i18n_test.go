package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"anatomy-atlas/backend/internal/database"
	"anatomy-atlas/backend/internal/models"
)

func TestPhase44BilingualSupportAndPreferencePersistence(t *testing.T) {
	router, db := setupTestRouter(t)

	// 1. Verify idempotent seeding of content_translations (85 rows: 11 systems + 62 structures + 4 paths + 4 assessments + 4 decks)
	var beforeCount int64
	if err := db.Model(&models.ContentTranslation{}).Count(&beforeCount).Error; err != nil {
		t.Fatalf("count content_translations failed: %v", err)
	}
	if beforeCount < 85 {
		t.Fatalf("expected at least 85 Indonesian content translations, got %d", beforeCount)
	}
	if err := database.SeedPhase44Translations(db); err != nil {
		t.Fatalf("re-seeding translations failed: %v", err)
	}
	var afterCount int64
	db.Model(&models.ContentTranslation{}).Count(&afterCount)
	if afterCount != beforeCount {
		t.Fatalf("translation seeding is not idempotent: before=%d after=%d", beforeCount, afterCount)
	}

	// 2. Verify Indonesian overlay on /systems?lang=id preserves Latin name
	w := httptest.NewRecorder()
	req, _ := http.NewRequest(http.MethodGet, "/api/v1/systems?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /systems?lang=id status = %d", w.Code)
	}
	var sysResp struct {
		Data []models.BodySystem `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &sysResp); err != nil {
		t.Fatalf("decode systems failed: %v", err)
	}
	foundSkeletal := false
	for _, s := range sysResp.Data {
		if s.Slug == "skeletal" {
			foundSkeletal = true
			if s.Name != "Sistem Rangka" {
				t.Fatalf("expected 'Sistem Rangka', got %q", s.Name)
			}
			if s.LatinName != "Systema skeletale" {
				t.Fatalf("Latin name must remain preserved, got %q", s.LatinName)
			}
		}
	}
	if !foundSkeletal {
		t.Fatalf("skeletal system missing from response")
	}

	// 3. Verify bilingual search in Indonesian ('jantung') returns heart with preserved Latin + TA98
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/structures/search?q=jantung&lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /structures/search?q=jantung status = %d", w.Code)
	}
	var searchResp struct {
		Data []models.AnatomicalStructure `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &searchResp); err != nil {
		t.Fatalf("decode search failed: %v", err)
	}
	foundHeart := false
	for _, st := range searchResp.Data {
		if st.Slug == "heart" {
			foundHeart = true
			if st.Name != "Jantung" || st.LatinName != "Cor" || st.TA98Code == "" {
				t.Fatalf("unexpected heart localization: name=%q latin=%q ta98=%q", st.Name, st.LatinName, st.TA98Code)
			}
		}
	}
	if !foundHeart {
		t.Fatalf("searching Indonesian 'jantung' did not return heart structure")
	}

	// 4. Verify fallback to English for unknown language (?lang=fr)
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/structures/heart?lang=fr", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /structures/heart?lang=fr status = %d", w.Code)
	}
	var structResp struct {
		Data models.AnatomicalStructure `json:"data"`
	}
	json.Unmarshal(w.Body.Bytes(), &structResp)
	if structResp.Data.Name != "Heart" {
		t.Fatalf("expected English fallback 'Heart', got %q", structResp.Data.Name)
	}

	// 5. Verify PATCH /api/v1/auth/me persists preferred_language & rejects invalid/unknown fields
	regBody := []byte(`{"name":"Bilingual Learner","email":"bilingual@example.com","password":"Password123!","preferred_language":"id"}`)
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/auth/register", bytes.NewReader(regBody))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("register status = %d body=%s", w.Code, w.Body.String())
	}
	var authResp struct {
		User  models.User `json:"user"`
		Token string      `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &authResp)
	if authResp.User.PreferredLanguage != "id" {
		t.Fatalf("expected registered preferred_language='id', got %q", authResp.User.PreferredLanguage)
	}

	// Unauthenticated PATCH must return 401
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPatch, "/api/v1/auth/me", bytes.NewReader([]byte(`{"preferred_language":"en"}`)))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 unauthenticated PATCH /auth/me, got %d", w.Code)
	}

	// Invalid language must return 400
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPatch, "/api/v1/auth/me", bytes.NewReader([]byte(`{"preferred_language":"de"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+authResp.Token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 invalid language, got %d", w.Code)
	}

	// Unknown field injection (e.g., email/id) must return 400
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPatch, "/api/v1/auth/me", bytes.NewReader([]byte(`{"preferred_language":"en","email":"hacked@example.com"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+authResp.Token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 unknown field in PATCH /auth/me, got %d", w.Code)
	}

	// Valid PATCH to 'en' succeeds and persists on GET /auth/me
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPatch, "/api/v1/auth/me", bytes.NewReader([]byte(`{"preferred_language":"en"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+authResp.Token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 PATCH /auth/me, got %d body=%s", w.Code, w.Body.String())
	}

	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
	req.Header.Set("Authorization", "Bearer "+authResp.Token)
	router.ServeHTTP(w, req)
	var meResp struct {
		User models.User `json:"user"`
	}
	json.Unmarshal(w.Body.Bytes(), &meResp)
	if meResp.User.PreferredLanguage != "en" {
		t.Fatalf("expected persisted preferred_language='en', got %q", meResp.User.PreferredLanguage)
	}
}
