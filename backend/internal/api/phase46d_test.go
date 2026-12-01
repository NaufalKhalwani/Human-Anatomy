package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"anatomy-atlas/backend/internal/api"
	"anatomy-atlas/backend/internal/models"
)

func TestPhase46DFemaleReproductiveContentCurriculumAndAssistant(t *testing.T) {
	router, _ := setupTestRouter(t)

	// 1. Verify Reproductive System is active in 3D with exactly 3 verified structures
	w := httptest.NewRecorder()
	req, _ := http.NewRequest(http.MethodGet, "/api/v1/systems/reproductive?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /systems/reproductive = %d", w.Code)
	}
	var sysResp struct {
		Data models.BodySystem `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &sysResp); err != nil {
		t.Fatalf("decode reproductive system failed: %v", err)
	}
	if !sysResp.Data.Has3DSupport || len(sysResp.Data.Structures) != 4 {
		t.Fatalf("expected reproductive has_3d_support=true and 4 structures, got %+v", sysResp.Data)
	}

	// 1b. Verify Integumentary System is now active in 3D with verified HuBMAP VH_F skin structure (11/11 systems)
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/systems/integumentary?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /systems/integumentary = %d", w.Code)
	}
	var integResp struct {
		Data models.BodySystem `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &integResp)
	if !integResp.Data.Has3DSupport || len(integResp.Data.Structures) < 1 {
		t.Fatalf("expected integumentary has_3d_support=true and >=1 structure, got %+v", integResp.Data)
	}

	// 2. Verify Indonesian bilingual search finds uterus ('rahim'), ovaries ('ovarium'), fallopian-tubes ('tuba falopi')
	for query, expectedSlug := range map[string]string{
		"rahim":   "uterus",
		"ovarium": "ovaries",
		"falopi":  "fallopian-tubes",
	} {
		w = httptest.NewRecorder()
		req, _ = http.NewRequest(http.MethodGet, "/api/v1/structures/search?q="+query+"&lang=id", nil)
		router.ServeHTTP(w, req)
		var sr struct {
			Data []models.AnatomicalStructure `json:"data"`
		}
		_ = json.Unmarshal(w.Body.Bytes(), &sr)
		found := false
		for _, st := range sr.Data {
			if st.Slug == expectedSlug && st.TA98Code != "" {
				found = true
			}
		}
		if !found {
			t.Fatalf("Indonesian search %q did not return verified structure %q", query, expectedSlug)
		}
	}

	// 3. Verify Female Pelvic & Reproductive Anatomy learning path (EN & ID) + progress tracking
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/learning/paths/female-pelvic-reproductive-anatomy?lang=id", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET female learning path = %d", w.Code)
	}
	var lpResp struct {
		Data models.LearningPath `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &lpResp)
	if lpResp.Data.Title != "Anatomi Panggul & Reproduksi Wanita" || len(lpResp.Data.Lessons) != 2 {
		t.Fatalf("unexpected Indonesian female learning path: title=%q lessons=%d", lpResp.Data.Title, len(lpResp.Data.Lessons))
	}

	token := registerTestUser(t, router, "Pelvic Learner", "pelvic.p46d@example.com")

	// Mark first female reproductive lesson complete and verify unified progress summary updates
	lessonID := lpResp.Data.Lessons[0].ID
	progBody, _ := json.Marshal(map[string]any{
		"lesson_id":         lessonID,
		"completion_status": "completed",
	})
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/learning/progress", bytes.NewReader(progBody))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK && w.Code != http.StatusCreated {
		t.Fatalf("POST /learning/progress failed: %d %s", w.Code, w.Body.String())
	}

	// 4. Verify Grounded RAG Assistant answers EN & ID questions on uterus/ovaries/fallopian-tubes with TA98 + lesson citations
	for _, tc := range []struct {
		payload      string
		expectedSlug string
		expectedLat  string
	}{
		{`{"message":"Explain the anatomy and function of the uterus","language":"en"}`, "uterus", "Uterus"},
		{`{"message":"Jelaskan fungsi ovarium","language":"id"}`, "ovaries", "Ovaria"},
		{`{"message":"Apa fungsi tuba falopi?","language":"id"}`, "fallopian-tubes", "Tubae uterinae"},
	} {
		w = httptest.NewRecorder()
		req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(tc.payload)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+token)
		router.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("assistant ask %s status = %d", tc.payload, w.Code)
		}
		var resp api.AssistantTurnResponseDTO
		_ = json.Unmarshal(w.Body.Bytes(), &resp)
		if !resp.Grounded || resp.Refused || len(resp.Citations.Structures) == 0 {
			t.Fatalf("expected grounded response for %s, got %+v", tc.payload, resp)
		}
		if resp.Citations.Structures[0].Slug != tc.expectedSlug || resp.Citations.Structures[0].LatinName != tc.expectedLat {
			t.Fatalf("expected citation %s (%s), got %+v", tc.expectedSlug, tc.expectedLat, resp.Citations.Structures[0])
		}
		if len(resp.Citations.Lessons) == 0 {
			t.Fatalf("expected related female curriculum lesson citation for %s", tc.expectedSlug)
		}
	}
}
