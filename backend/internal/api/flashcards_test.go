package api_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"anatomy-atlas/backend/internal/api"
	"anatomy-atlas/backend/internal/database"
	"anatomy-atlas/backend/internal/models"
)

func TestComputeNextFlashcardSchedule(t *testing.T) {
	base := time.Date(2026, 11, 24, 10, 0, 0, 0, time.UTC)

	// Again resets streak and schedules +10m
	streak, days, nextAt, err := api.ComputeNextFlashcardSchedule("again", 3, 12, base)
	if err != nil || streak != 0 || days != 0 || !nextAt.Equal(base.Add(10*time.Minute)) {
		t.Fatalf("unexpected again schedule: streak=%d days=%d nextAt=%v err=%v", streak, days, nextAt, err)
	}

	// Good progression: 1d -> 3d -> 6d -> 12d -> 24d -> 30d cap
	expectedGood := []int{1, 3, 6, 12, 24, 30}
	curStreak, curDays := 0, 0
	for i, want := range expectedGood {
		curStreak, curDays, nextAt, err = api.ComputeNextFlashcardSchedule("good", curStreak, curDays, base)
		if err != nil || curStreak != i+1 || curDays != want || !nextAt.Equal(base.Add(time.Duration(want)*24*time.Hour)) {
			t.Fatalf("good step %d: got streak=%d days=%d err=%v (want days=%d)", i+1, curStreak, curDays, err, want)
		}
	}

	// Easy progression: 4d -> 7d -> 14d -> 28d -> 56d -> 60d cap
	expectedEasy := []int{4, 7, 14, 28, 56, 60}
	curStreak, curDays = 0, 0
	for i, want := range expectedEasy {
		curStreak, curDays, nextAt, err = api.ComputeNextFlashcardSchedule("easy", curStreak, curDays, base)
		if err != nil || curStreak != i+1 || curDays != want || !nextAt.Equal(base.Add(time.Duration(want)*24*time.Hour)) {
			t.Fatalf("easy step %d: got streak=%d days=%d err=%v (want days=%d)", i+1, curStreak, curDays, err, want)
		}
	}

	if _, _, _, err := api.ComputeNextFlashcardSchedule("hard", 0, 0, base); err == nil {
		t.Fatal("expected error for invalid rating 'hard'")
	}
}

func TestPhase34AFlashcardEngineAndSecurity(t *testing.T) {
	router, db := setupTestRouter(t)

	// Third seed run proves strict idempotency
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("third idempotent seed failed: %v", err)
	}

	var deckCount, cardCount, distinctStructCount int64
	db.Model(&models.FlashcardDeck{}).Count(&deckCount)
	db.Model(&models.Flashcard{}).Count(&cardCount)
	db.Model(&models.Flashcard{}).Distinct("structure_id").Count(&distinctStructCount)
	if deckCount != 5 || cardCount != 41 || distinctStructCount != 41 {
		t.Fatalf("expected 5 decks, 41 cards, 41 distinct structures; got decks=%d cards=%d structs=%d",
			deckCount, cardCount, distinctStructCount)
	}

	// Zero unsupported structures referenced
	var unsupported int64
	db.Table("flashcards").
		Joins("JOIN anatomical_structures ON anatomical_structures.id = flashcards.structure_id").
		Where("anatomical_structures.has_3d_mesh = ?", false).
		Count(&unsupported)
	if unsupported != 0 {
		t.Fatalf("found %d flashcards referencing unsupported structures", unsupported)
	}

	// 1. Public deck list & detail
	req := httptest.NewRequest(http.MethodGet, "/api/v1/flashcards/decks", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /flashcards/decks, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/flashcards/decks/osteology-ta98-nomenclature", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET deck detail, got %d: %s", rec.Code, rec.Body.String())
	}
	var deckResp struct {
		Data struct {
			ID        uint               `json:"id"`
			CardCount int64              `json:"card_count"`
			Cards     []models.Flashcard `json:"cards"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &deckResp); err != nil || deckResp.Data.CardCount != 14 || len(deckResp.Data.Cards) != 14 {
		t.Fatalf("unexpected osteology deck payload: count=%d len=%d err=%v", deckResp.Data.CardCount, len(deckResp.Data.Cards), err)
	}
	firstCardID := deckResp.Data.Cards[0].ID

	tokenA := registerUserAndGetToken(t, router, "Flash User A", "flash-a@example.edu")
	tokenB := registerUserAndGetToken(t, router, "Flash User B", "flash-b@example.edu")

	// 2. Unauthenticated review write & read must fail with 401
	req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", firstCardID), strings.NewReader(`{"rating":"good"}`))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without JWT on POST review, got %d", rec.Code)
	}

	// 3. Reject invalid ratings and field manipulation attempts (400)
	for _, badBody := range []string{
		`{"rating":"hard"}`,
		`{"rating":""}`,
		`{"rating":"good","interval_days":999}`,
		`{"rating":"good","user_id":999}`,
		`{"rating":"good","streak":50}`,
	} {
		req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", firstCardID), strings.NewReader(badBody))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for bad review payload %s, got %d: %s", badBody, rec.Code, rec.Body.String())
		}
	}

	// 4. Unknown flashcard ID returns 404
	req = httptest.NewRequest(http.MethodPost, "/api/v1/flashcards/999999/review", strings.NewReader(`{"rating":"good"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for unknown flashcard ID, got %d", rec.Code)
	}

	// 5. Spaced-repetition lifecycle: good (1d) -> good (3d) -> again (0d) -> easy (4d)
	type reviewRespShape struct {
		Data struct {
			ID           uint   `json:"id"`
			Rating       string `json:"rating"`
			ReviewCount  int    `json:"review_count"`
			Streak       int    `json:"streak"`
			IntervalDays int    `json:"interval_days"`
		} `json:"data"`
	}

	steps := []struct {
		rating       string
		wantCode     int
		wantCount    int
		wantStreak   int
		wantInterval int
	}{
		{"good", http.StatusCreated, 1, 1, 1},
		{"good", http.StatusOK, 2, 2, 3},
		{"again", http.StatusOK, 3, 0, 0},
		{"easy", http.StatusOK, 4, 1, 4},
	}

	var reviewID uint
	for _, st := range steps {
		body, _ := json.Marshal(map[string]string{"rating": st.rating})
		req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", firstCardID), bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != st.wantCode {
			t.Fatalf("rating %s: expected HTTP %d, got %d: %s", st.rating, st.wantCode, rec.Code, rec.Body.String())
		}
		var rr reviewRespShape
		_ = json.Unmarshal(rec.Body.Bytes(), &rr)
		reviewID = rr.Data.ID
		if rr.Data.ReviewCount != st.wantCount || rr.Data.Streak != st.wantStreak || rr.Data.IntervalDays != st.wantInterval {
			t.Fatalf("rating %s: unexpected state %+v", st.rating, rr.Data)
		}
	}

	// 6. Ownership / IDOR enforcement
	req = httptest.NewRequest(http.MethodGet, "/api/v1/flashcards/reviews", nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on User B reviews list, got %d", rec.Code)
	}
	var listB struct {
		Data []map[string]any `json:"data"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &listB)
	if len(listB.Data) != 0 {
		t.Fatalf("IDOR FAILURE: User B saw %d reviews belonging to User A", len(listB.Data))
	}

	req = httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/v1/flashcards/reviews/%d", reviewID), nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("IDOR FAILURE: expected 404 when User B deletes User A review, got %d", rec.Code)
	}

	// Owner can delete their own review
	req = httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/v1/flashcards/reviews/%d", reviewID), nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 when owner deletes review, got %d", rec.Code)
	}
}
