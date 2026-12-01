package api_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"anatomy-atlas/backend/internal/models"
)

func TestPhase35LearningSummaryAggregationAndIsolation(t *testing.T) {
	router, db := setupTestRouter(t)

	// Unauthenticated request rejected with 401
	req := httptest.NewRequest(http.MethodGet, "/api/v1/learning/summary", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without JWT on GET /learning/summary, got %d", rec.Code)
	}

	tokenA := registerUserAndGetToken(t, router, "Summary User A", "summary-a@example.edu")
	tokenB := registerUserAndGetToken(t, router, "Summary User B", "summary-b@example.edu")

	type summaryShape struct {
		Data struct {
			Lessons struct {
				CompletedLessons int `json:"completed_lessons"`
				TotalLessons     int `json:"total_lessons"`
				CompletionPct    int `json:"completion_pct"`
			} `json:"lessons"`
			Assessments struct {
				TotalAttempts     int     `json:"total_attempts"`
				PassedAssessments int     `json:"passed_assessments"`
				TotalAssessments  int     `json:"total_assessments"`
				BestScorePct      float64 `json:"best_score_pct"`
			} `json:"assessments"`
			Flashcards struct {
				TotalCards    int `json:"total_cards"`
				TotalReviewed int `json:"total_reviewed"`
			} `json:"flashcards"`
			Bookmarks struct {
				Count int `json:"count"`
			} `json:"bookmarks"`
			Milestones []struct {
				ID       string `json:"id"`
				Unlocked bool   `json:"unlocked"`
			} `json:"milestones"`
		} `json:"data"`
	}

	// 1. Fresh user gets zeroed counts and full catalog totals
	req = httptest.NewRequest(http.MethodGet, "/api/v1/learning/summary", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on fresh summary, got %d: %s", rec.Code, rec.Body.String())
	}
	var emptySum summaryShape
	if err := json.Unmarshal(rec.Body.Bytes(), &emptySum); err != nil {
		t.Fatalf("unmarshal empty summary: %v", err)
	}
	if emptySum.Data.Lessons.CompletedLessons != 0 || emptySum.Data.Lessons.TotalLessons != 24 ||
		emptySum.Data.Assessments.TotalAssessments != 5 || emptySum.Data.Flashcards.TotalCards != 41 ||
		emptySum.Data.Bookmarks.Count != 0 {
		t.Fatalf("unexpected fresh summary: %+v", emptySum.Data)
	}

	// 2. User A completes 1 lesson, saves 1 bookmark, passes 1 assessment, reviews 3 flashcards
	var firstLesson models.Lesson
	db.Order("id ASC").First(&firstLesson)
	progBody, _ := json.Marshal(map[string]any{"lesson_id": firstLesson.ID, "completion_status": "completed"})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/learning/progress", bytes.NewReader(progBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on lesson progress, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/bookmarks", strings.NewReader(`{"structure_slug":"skull"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on bookmark, got %d", rec.Code)
	}

	var skel models.Assessment
	db.Preload("Questions.Options").Where("slug = ?", "skeletal-landmarks-check").First(&skel)
	var answers []map[string]any
	for _, q := range skel.Questions {
		if q.QuestionType == "identify_3d" {
			answers = append(answers, map[string]any{"question_id": q.ID, "selected_structure_slug": q.StructureSlug})
		} else {
			var ids []uint
			for _, o := range q.Options {
				if o.IsCorrect {
					ids = append(ids, o.ID)
				}
			}
			answers = append(answers, map[string]any{"question_id": q.ID, "selected_option_ids": ids})
		}
	}
	subBody, _ := json.Marshal(map[string]any{"answers": answers})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(subBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on assessment attempt, got %d", rec.Code)
	}

	var cards []models.Flashcard
	db.Order("id ASC").Limit(3).Find(&cards)
	for _, card := range cards {
		req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/v1/flashcards/%d/review", card.ID), strings.NewReader(`{"rating":"good"}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("expected 201 on flashcard review, got %d", rec.Code)
		}
	}

	// 3. Verify User A summary reflects all 4 streams + 4 unlocked milestones
	req = httptest.NewRequest(http.MethodGet, "/api/v1/learning/summary", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on populated summary, got %d", rec.Code)
	}
	var popSum summaryShape
	_ = json.Unmarshal(rec.Body.Bytes(), &popSum)
	if popSum.Data.Lessons.CompletedLessons != 1 ||
		popSum.Data.Assessments.TotalAttempts != 1 ||
		popSum.Data.Assessments.PassedAssessments != 1 ||
		popSum.Data.Assessments.BestScorePct != 100 ||
		popSum.Data.Flashcards.TotalReviewed != 3 ||
		popSum.Data.Bookmarks.Count != 1 {
		t.Fatalf("unexpected populated summary for User A: %+v", popSum.Data)
	}
	unlockedCount := 0
	for _, m := range popSum.Data.Milestones {
		if m.Unlocked {
			unlockedCount++
		}
	}
	if unlockedCount != 4 {
		t.Fatalf("expected 4 unlocked milestones for User A, got %d (%+v)", unlockedCount, popSum.Data.Milestones)
	}

	// 4. Strict User B isolation (anti-IDOR)
	req = httptest.NewRequest(http.MethodGet, "/api/v1/learning/summary", nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on User B summary, got %d", rec.Code)
	}
	var sumB summaryShape
	_ = json.Unmarshal(rec.Body.Bytes(), &sumB)
	if sumB.Data.Lessons.CompletedLessons != 0 ||
		sumB.Data.Assessments.TotalAttempts != 0 ||
		sumB.Data.Flashcards.TotalReviewed != 0 ||
		sumB.Data.Bookmarks.Count != 0 {
		t.Fatalf("ISOLATION FAILURE: User B saw User A activity: %+v", sumB.Data)
	}
}
