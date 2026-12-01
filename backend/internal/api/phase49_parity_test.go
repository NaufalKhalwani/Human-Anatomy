package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"anatomy-atlas/backend/internal/database"
	"anatomy-atlas/backend/internal/models"
)

func TestPhase49FemaleAnatomyParityAndNewStructures(t *testing.T) {
	router, db := setupTestRouter(t)

	// Confirm double-seed idempotency across 78 structures
	if err := database.SeedPhase49FemaleParity(db); err != nil {
		t.Fatalf("second SeedPhase49FemaleParity run failed: %v", err)
	}

	var totalStructs int64
	db.Model(&models.AnatomicalStructure{}).Count(&totalStructs)
	if totalStructs != 78 {
		t.Fatalf("expected 78 total anatomical structures, got %d", totalStructs)
	}

	var femaleModel models.AnatomyModel
	if err := db.Where("name = ?", "human-anatomy-female-hra").First(&femaleModel).Error; err != nil {
		t.Fatalf("missing human-anatomy-female-hra model: %v", err)
	}
	if femaleModel.Version != "4.9.0" || femaleModel.FileSize != 3145748 {
		t.Fatalf("unexpected female model v4.9.0 telemetry: version=%s file_size=%d", femaleModel.Version, femaleModel.FileSize)
	}

	// Verify all 5 new Phase 4.9 female structures are retrievable with details, relations, and Indonesian localization
	expected := []struct {
		slug     string
		ta98     string
		idSearch string
	}{
		{"intervertebral-disks", "A03.2.02.003", "diskus"},
		{"oral-cavity", "A05.1.00.001", "mulut"},
		{"greater-omentum", "A10.1.02.202", "omentum"},
		{"renal-pelvis", "A08.1.05.001", "pelvis renalis"},
		{"adipose-tissue", "A16.0.03.001", "adiposa"},
	}

	for _, item := range expected {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/structures/"+item.slug+"?lang=id", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 for /structures/%s, got %d", item.slug, rec.Code)
		}
		var detailRes struct {
			Data struct {
				Slug     string `json:"slug"`
				TA98Code string `json:"ta98_code"`
				Details  []any  `json:"details"`
			} `json:"data"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &detailRes); err != nil {
			t.Fatalf("unmarshal /structures/%s: %v", item.slug, err)
		}
		if detailRes.Data.TA98Code != item.ta98 || len(detailRes.Data.Details) < 2 {
			t.Fatalf("unexpected detail for %s: %+v", item.slug, detailRes.Data)
		}

		// Verify bidirectional relations endpoint
		relReq := httptest.NewRequest(http.MethodGet, "/api/v1/structures/"+item.slug+"/related", nil)
		relRec := httptest.NewRecorder()
		router.ServeHTTP(relRec, relReq)
		if relRec.Code != http.StatusOK {
			t.Fatalf("expected 200 on related for %s, got %d", item.slug, relRec.Code)
		}
		var relPayload struct {
			Data []any `json:"data"`
		}
		_ = json.Unmarshal(relRec.Body.Bytes(), &relPayload)
		if len(relPayload.Data) == 0 {
			t.Fatalf("expected at least 1 relationship for %s", item.slug)
		}

		// Verify bilingual ID search
		sReq := httptest.NewRequest(http.MethodGet, "/api/v1/structures/search?q="+url.QueryEscape(item.idSearch)+"&lang=id", nil)
		sRec := httptest.NewRecorder()
		router.ServeHTTP(sRec, sReq)
		if sRec.Code != http.StatusOK {
			t.Fatalf("search for %s failed: %d", item.idSearch, sRec.Code)
		}
		if !bytes.Contains(sRec.Body.Bytes(), []byte(item.slug)) {
			t.Fatalf("expected search q=%s&lang=id to return %s, got %s", item.idSearch, item.slug, sRec.Body.String())
		}
	}

	// Verify Grounded Assistant answers for newly added female renal pelvis structure
	token := registerUserAndGetToken(t, router, "Phase 4.9 Tester", "phase49@example.edu")
	body := []byte(`{"message":"Apa fungsi pelvis renalis pada ginjal?","language":"id"}`)
	aReq := httptest.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader(body))
	aReq.Header.Set("Content-Type", "application/json")
	aReq.Header.Set("Authorization", "Bearer "+token)
	aRec := httptest.NewRecorder()
	router.ServeHTTP(aRec, aReq)
	if aRec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /assistant/ask, got %d: %s", aRec.Code, aRec.Body.String())
	}
	if !bytes.Contains(aRec.Body.Bytes(), []byte(`"renal-pelvis"`)) {
		t.Fatalf("expected assistant citation for renal-pelvis, got %s", aRec.Body.String())
	}
}
