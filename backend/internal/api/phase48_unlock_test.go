package api_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"anatomy-atlas/backend/internal/models"
)

func TestPhase48AllSystemsUnlockedAndFemaleAssessmentDeck(t *testing.T) {
	router, db := setupTestRouter(t)

	// 1. All 11 body systems must have has_3d_support = true
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/v1/systems?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /systems = %d", w.Code)
	}
	var sysList struct {
		Data []models.BodySystem `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &sysList); err != nil {
		t.Fatalf("decode systems: %v", err)
	}
	if len(sysList.Data) != 11 {
		t.Fatalf("expected 11 systems, got %d", len(sysList.Data))
	}
	for _, s := range sysList.Data {
		if !s.Has3DSupport || s.StructureCount == 0 {
			t.Fatalf("expected system %s active in 3D with >0 structures, got has_3d_support=%v count=%d",
				s.Slug, s.Has3DSupport, s.StructureCount)
		}
	}

	// 2. Verify 5th assessment ('female-pelvic-reproductive-check') grades uterus identify_3d cleanly
	token := registerUserAndGetToken(t, router, "Phase48 Tester", "p48@example.edu")
	var femaleAssess models.Assessment
	if err := db.Preload("Questions.Options").Where("slug = ?", "female-pelvic-reproductive-check").First(&femaleAssess).Error; err != nil {
		t.Fatalf("load female assessment: %v", err)
	}
	if len(femaleAssess.Questions) != 4 {
		t.Fatalf("expected 4 questions in female-pelvic-reproductive-check, got %d", len(femaleAssess.Questions))
	}

	var answers []map[string]any
	for _, q := range femaleAssess.Questions {
		if q.QuestionType == "identify_3d" {
			answers = append(answers, map[string]any{
				"question_id":             q.ID,
				"selected_structure_slug": "uterus",
			})
		} else {
			var correctIDs []uint
			for _, o := range q.Options {
				if o.IsCorrect {
					correctIDs = append(correctIDs, o.ID)
				}
			}
			answers = append(answers, map[string]any{
				"question_id":         q.ID,
				"selected_option_ids": correctIDs,
			})
		}
	}
	subBody, _ := json.Marshal(map[string]any{"answers": answers})
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/female-pelvic-reproductive-check/attempts", bytes.NewReader(subBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("POST female assessment attempt = %d: %s", w.Code, w.Body.String())
	}

	// 3. Verify 5th flashcard deck ('female-pelvic-reproductive-deck') has 6 cards & records review
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/v1/flashcards/decks/female-pelvic-reproductive-deck?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET female flashcard deck = %d: %s", w.Code, w.Body.String())
	}
	var deckResp struct {
		Data struct {
			Title string             `json:"title"`
			Cards []models.Flashcard `json:"cards"`
		} `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &deckResp)
	if len(deckResp.Data.Cards) != 6 || deckResp.Data.Title == "" {
		t.Fatalf("expected 6 cards and localized title, got len=%d title=%q", len(deckResp.Data.Cards), deckResp.Data.Title)
	}

	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", deckResp.Data.Cards[0].ID), bytes.NewReader([]byte(`{"rating":"easy"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("POST female flashcard review = %d: %s", w.Code, w.Body.String())
	}
}
