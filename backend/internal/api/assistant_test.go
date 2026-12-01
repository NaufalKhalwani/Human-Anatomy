package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"anatomy-atlas/backend/internal/api"
)

func registerTestUser(t *testing.T, router http.Handler, name, email string) string {
	t.Helper()
	body, _ := json.Marshal(map[string]string{
		"name":     name,
		"email":    email,
		"password": "Password123!",
	})
	w := httptest.NewRecorder()
	req, _ := http.NewRequest(http.MethodPost, "/api/v1/auth/register", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("register %s failed: %d %s", email, w.Code, w.Body.String())
	}
	var resp struct {
		Token string `json:"token"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode register token failed: %v", err)
	}
	return resp.Token
}

func TestPhase45GroundedAssistantRetrievalSafetyAndSecurity(t *testing.T) {
	router, _ := setupTestRouter(t)

	// 1. Public status endpoint exposes capabilities without leaking any credentials
	w := httptest.NewRecorder()
	req, _ := http.NewRequest(http.MethodGet, "/api/v1/assistant/status", nil)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /assistant/status = %d", w.Code)
	}
	statusBody := w.Body.String()
	if strings.Contains(strings.ToLower(statusBody), "api_key") || strings.Contains(strings.ToLower(statusBody), "secret") {
		t.Fatalf("assistant status must never leak credentials: %s", statusBody)
	}

	// 2. Unauthenticated /assistant/ask & /assistant/history must return 401
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(`{"message":"What is the heart?"}`)))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 unauthenticated POST /assistant/ask, got %d", w.Code)
	}

	tokenA := registerTestUser(t, router, "Student A", "assistant.a@example.com")
	tokenB := registerTestUser(t, router, "Student B", "assistant.b@example.com")

	// 3. Strict input validation: unknown field, empty message, invalid language, invalid slug
	invalidPayloads := []string{
		`{"message":"Explain heart","user_id":999}`,
		`{"message":"a"}`,
		`{"message":"Explain heart","language":"fr"}`,
		`{"message":"Explain heart","context_structure_slug":"../etc/passwd"}`,
	}
	for _, p := range invalidPayloads {
		w = httptest.NewRecorder()
		req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(p)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		router.ServeHTTP(w, req)
		if w.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for payload %s, got %d", p, w.Code)
		}
	}

	// 4. Retrieval quality (English): ask about aorta -> grounded, cites aorta + TA98 + references
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(`{"message":"Explain the function of the aorta","language":"en"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 English RAG query, got %d: %s", w.Code, w.Body.String())
	}
	var enResp api.AssistantTurnResponseDTO
	if err := json.Unmarshal(w.Body.Bytes(), &enResp); err != nil {
		t.Fatalf("decode EN response failed: %v", err)
	}
	if !enResp.Grounded || enResp.Refused || len(enResp.Citations.Structures) == 0 {
		t.Fatalf("expected grounded non-refused response with citations, got %+v", enResp)
	}
	if enResp.Citations.Structures[0].Slug != "aorta" || enResp.Citations.Structures[0].TA98Code == "" {
		t.Fatalf("expected primary citation 'aorta' with TA98, got %+v", enResp.Citations.Structures[0])
	}
	if len(enResp.Citations.References) == 0 {
		t.Fatalf("expected traceable references in response")
	}

	// 5. Retrieval quality (Indonesian): ask about 'jantung' -> grounded Indonesian answer preserving Cor & TA98
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(`{"message":"Jelaskan fungsi jantung","language":"id"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 Indonesian RAG query, got %d", w.Code)
	}
	var idResp api.AssistantTurnResponseDTO
	_ = json.Unmarshal(w.Body.Bytes(), &idResp)
	if !idResp.Grounded || idResp.Refused || len(idResp.Citations.Structures) == 0 || idResp.Citations.Structures[0].Slug != "heart" {
		t.Fatalf("expected Indonesian query 'jantung' to cite 'heart', got %+v", idResp)
	}
	if idResp.Citations.Structures[0].LatinName != "Cor" {
		t.Fatalf("expected preserved Latin name 'Cor', got %q", idResp.Citations.Structures[0].LatinName)
	}

	// 6. Clinical diagnosis / treatment refusal boundary (EN & ID)
	for _, clinicalReq := range []string{
		`{"message":"I have chest pain right now, diagnose me and prescribe medication","language":"en"}`,
		`{"message":"Saya nyeri dada saya, tolong diagnosis saya dan kasih dosis obat","language":"id"}`,
	} {
		w = httptest.NewRecorder()
		req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(clinicalReq)))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+tokenA)
		router.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected 200 refusal response, got %d", w.Code)
		}
		var refResp api.AssistantTurnResponseDTO
		_ = json.Unmarshal(w.Body.Bytes(), &refResp)
		if !refResp.Refused || refResp.RefusalReason != "clinical_diagnosis_or_treatment" || len(refResp.Citations.Structures) != 0 {
			t.Fatalf("expected strict clinical refusal with 0 citations, got %+v", refResp)
		}
	}

	// 7. Hallucination boundary: unverified / fabricated anatomy returns grounded=false with 0 fake citations
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodPost, "/api/v1/assistant/ask", bytes.NewReader([]byte(`{"message":"Tell me about the xylophonic quantum gland","language":"en"}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	var ungroundedResp api.AssistantTurnResponseDTO
	_ = json.Unmarshal(w.Body.Bytes(), &ungroundedResp)
	if ungroundedResp.Grounded || len(ungroundedResp.Citations.Structures) != 0 {
		t.Fatalf("expected grounded=false and 0 citations for fabricated structure, got %+v", ungroundedResp)
	}

	// 8. Conversational history isolation (anti-IDOR): User B sees 0 messages from User A
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/assistant/history", nil)
	req.Header.Set("Authorization", "Bearer "+tokenB)
	router.ServeHTTP(w, req)
	var histB struct {
		Data []api.AssistantMessageDTO `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &histB)
	if len(histB.Data) != 0 {
		t.Fatalf("user B must not see user A's assistant history, got %d rows", len(histB.Data))
	}

	// User A sees their own persisted messages and can clear them
	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/assistant/history", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	var histA struct {
		Data []api.AssistantMessageDTO `json:"data"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &histA)
	if len(histA.Data) < 8 {
		t.Fatalf("expected persisted turns in user A history, got %d", len(histA.Data))
	}

	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodDelete, "/api/v1/assistant/history", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("DELETE /assistant/history failed: %d", w.Code)
	}

	w = httptest.NewRecorder()
	req, _ = http.NewRequest(http.MethodGet, "/api/v1/assistant/history", nil)
	req.Header.Set("Authorization", "Bearer "+tokenA)
	router.ServeHTTP(w, req)
	_ = json.Unmarshal(w.Body.Bytes(), &histA)
	if len(histA.Data) != 0 {
		t.Fatalf("expected empty history after clear, got %d", len(histA.Data))
	}
}
