package api_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"anatomy-atlas/backend/internal/database"
	"anatomy-atlas/backend/internal/models"
)

func TestPhase33AAssessmentEngineGradingAndSecurity(t *testing.T) {
	router, db := setupTestRouter(t)

	// Third seed run confirms strict idempotency
	if err := database.SeedIfEmpty(db); err != nil {
		t.Fatalf("third idempotent seed failed: %v", err)
	}

	var assessCount, assessQCount int64
	db.Model(&models.Assessment{}).Count(&assessCount)
	db.Model(&models.QuizQuestion{}).Where("assessment_id IS NOT NULL").Count(&assessQCount)
	if assessCount != 5 || assessQCount != 28 {
		t.Fatalf("expected 5 assessments and 28 assessment questions, got %d and %d", assessCount, assessQCount)
	}

	// Verify all 4 required question types exist in seeded assessments
	var types []string
	db.Model(&models.QuizQuestion{}).Where("assessment_id IS NOT NULL").Distinct("question_type").Pluck("question_type", &types)
	typeSet := make(map[string]bool)
	for _, qt := range types {
		typeSet[qt] = true
	}
	for _, required := range []string{"multiple_choice", "true_false", "multi_select", "identify_3d"} {
		if !typeSet[required] {
			t.Fatalf("missing seeded question type %q (found: %v)", required, types)
		}
	}

	// 1. Public catalog & detail must NEVER leak is_correct, explanation, or identify_3d target structure_slug
	req := httptest.NewRequest(http.MethodGet, "/api/v1/assessments", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /assessments, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/assessments/skeletal-landmarks-check", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /assessments/skeletal-landmarks-check, got %d: %s", rec.Code, rec.Body.String())
	}
	rawAssessmentJSON := rec.Body.String()
	if strings.Contains(rawAssessmentJSON, `"is_correct"`) {
		t.Fatalf("SECURITY VIOLATION: GET /assessments/:id leaked is_correct: %s", rawAssessmentJSON)
	}
	if strings.Contains(rawAssessmentJSON, `"explanation"`) {
		t.Fatalf("SECURITY VIOLATION: GET /assessments/:id leaked explanation: %s", rawAssessmentJSON)
	}
	if strings.Contains(rawAssessmentJSON, `"structure_slug"`) {
		t.Fatalf("SECURITY VIOLATION: GET /assessments/:id leaked structure_slug: %s", rawAssessmentJSON)
	}

	// Legacy /quizzes endpoint must also strip is_correct and identify_3d structure_slug
	req = httptest.NewRequest(http.MethodGet, "/api/v1/quizzes", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on GET /quizzes, got %d", rec.Code)
	}
	if strings.Contains(rec.Body.String(), `"is_correct"`) {
		t.Fatalf("SECURITY VIOLATION: GET /quizzes leaked is_correct")
	}

	// Load ground truth from DB for grading assertions
	var skel models.Assessment
	if err := db.Preload("Questions.Options").Where("slug = ?", "skeletal-landmarks-check").First(&skel).Error; err != nil {
		t.Fatalf("load skeletal assessment: %v", err)
	}
	var musc models.Assessment
	if err := db.Preload("Questions.Options").Where("slug = ?", "muscular-mechanics-check").First(&musc).Error; err != nil {
		t.Fatalf("load muscular assessment: %v", err)
	}

	tokenA := registerUserAndGetToken(t, router, "Student A", "assess-a@example.edu")
	tokenB := registerUserAndGetToken(t, router, "Student B", "assess-b@example.edu")

	// 2. Unauthenticated submission & history must be rejected (401)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", strings.NewReader(`{"answers":[]}`))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without JWT on POST attempt, got %d", rec.Code)
	}

	// 3. Score / field manipulation must be strictly rejected (400)
	for _, badBody := range []string{
		`{"score":99,"answers":[]}`,
		`{"passed":true,"answers":[]}`,
		`{"user_id":999,"answers":[]}`,
		`{"answers":[{"question_id":1,"is_correct":true}]}`,
		`{"answers":[]}`,
	} {
		req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", strings.NewReader(badBody))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		rec = httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for manipulated payload %s, got %d: %s", badBody, rec.Code, rec.Body.String())
		}
	}

	// 4. Cross-assessment question_id and foreign option_id must be rejected (400)
	foreignQPayload, _ := json.Marshal(map[string]any{
		"answers": []map[string]any{
			{"question_id": musc.Questions[0].ID, "selected_option_id": musc.Questions[0].Options[0].ID},
		},
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(foreignQPayload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for cross-assessment question_id, got %d: %s", rec.Code, rec.Body.String())
	}

	foreignOptPayload, _ := json.Marshal(map[string]any{
		"answers": []map[string]any{
			{"question_id": skel.Questions[0].ID, "selected_option_id": musc.Questions[0].Options[0].ID},
		},
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(foreignOptPayload))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for foreign option_id, got %d: %s", rec.Code, rec.Body.String())
	}

	// 5. Perfect attempt across all 4 question types (Attempt #1)
	var perfectAnswers []map[string]any
	for _, q := range skel.Questions {
		switch q.QuestionType {
		case "identify_3d":
			perfectAnswers = append(perfectAnswers, map[string]any{
				"question_id":             q.ID,
				"selected_structure_slug": q.StructureSlug,
			})
		case "multi_select":
			var ids []uint
			for _, o := range q.Options {
				if o.IsCorrect {
					ids = append(ids, o.ID)
				}
			}
			perfectAnswers = append(perfectAnswers, map[string]any{
				"question_id":         q.ID,
				"selected_option_ids": ids,
			})
		default:
			for _, o := range q.Options {
				if o.IsCorrect {
					perfectAnswers = append(perfectAnswers, map[string]any{
						"question_id":        q.ID,
						"selected_option_id": o.ID,
					})
					break
				}
			}
		}
	}

	bodyPerfect, _ := json.Marshal(map[string]any{"answers": perfectAnswers})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(bodyPerfect))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on perfect attempt, got %d: %s", rec.Code, rec.Body.String())
	}

	var perfectResp struct {
		Data struct {
			ID            uint    `json:"id"`
			Score         int     `json:"score"`
			MaxScore      int     `json:"max_score"`
			ScorePercent  float64 `json:"score_percent"`
			Passed        bool    `json:"passed"`
			AttemptNumber int     `json:"attempt_number"`
			Review        []struct {
				QuestionType         string `json:"question_type"`
				IsCorrect            bool   `json:"is_correct"`
				CorrectStructureSlug string `json:"correct_structure_slug"`
				Explanation          string `json:"explanation"`
			} `json:"review"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &perfectResp); err != nil {
		t.Fatalf("decode perfect response: %v", err)
	}
	if perfectResp.Data.Score != perfectResp.Data.MaxScore || perfectResp.Data.ScorePercent != 100 || !perfectResp.Data.Passed || perfectResp.Data.AttemptNumber != 1 {
		t.Fatalf("unexpected perfect attempt grading: %+v", perfectResp.Data)
	}
	if len(perfectResp.Data.Review) != 6 {
		t.Fatalf("expected 6 graded review items, got %d", len(perfectResp.Data.Review))
	}

	// 6. Retake (Attempt #2) with partial multi-select (must be graded FALSE) & wrong 3D slug
	var mixedAnswers []map[string]any
	for _, q := range skel.Questions {
		switch q.QuestionType {
		case "identify_3d":
			mixedAnswers = append(mixedAnswers, map[string]any{
				"question_id":             q.ID,
				"selected_structure_slug": "heart", // wrong 3D mesh
			})
		case "multi_select":
			// Only select 1 of 2 correct options -> must grade false
			for _, o := range q.Options {
				if o.IsCorrect {
					mixedAnswers = append(mixedAnswers, map[string]any{
						"question_id":         q.ID,
						"selected_option_ids": []uint{o.ID},
					})
					break
				}
			}
		default:
			for _, o := range q.Options {
				if !o.IsCorrect {
					mixedAnswers = append(mixedAnswers, map[string]any{
						"question_id":        q.ID,
						"selected_option_id": o.ID,
					})
					break
				}
			}
		}
	}
	bodyMixed, _ := json.Marshal(map[string]any{"answers": mixedAnswers})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/assessments/skeletal-landmarks-check/attempts", bytes.NewReader(bodyMixed))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on retake attempt, got %d: %s", rec.Code, rec.Body.String())
	}
	var retakeResp struct {
		Data struct {
			Score         int     `json:"score"`
			ScorePercent  float64 `json:"score_percent"`
			Passed        bool    `json:"passed"`
			AttemptNumber int     `json:"attempt_number"`
		} `json:"data"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &retakeResp)
	if retakeResp.Data.Score != 0 || retakeResp.Data.Passed || retakeResp.Data.AttemptNumber != 2 {
		t.Fatalf("expected 0 score, passed=false, attempt_number=2 on wrong/partial retake, got %+v", retakeResp.Data)
	}

	// 7. IDOR & ownership enforcement: User A can read own attempt; User B gets 404 and empty list
	req = httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/v1/assessments/attempts/%d", perfectResp.Data.ID), nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for owner reading attempt, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, fmt.Sprintf("/api/v1/assessments/attempts/%d", perfectResp.Data.ID), nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("IDOR FAILURE: expected 404 when User B accesses User A attempt, got %d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/assessments/attempts", nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on User B attempts list, got %d", rec.Code)
	}
	var listB struct {
		Data []map[string]any `json:"data"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &listB)
	if len(listB.Data) != 0 {
		t.Fatalf("IDOR FAILURE: expected 0 attempts for User B, got %d", len(listB.Data))
	}
}
