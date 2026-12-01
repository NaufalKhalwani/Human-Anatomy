package api_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"anatomy-atlas/backend/internal/api"
	"anatomy-atlas/backend/internal/config"
	"anatomy-atlas/backend/internal/database"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestPhase50BReleaseConfigHardening(t *testing.T) {
	baseValid := config.Config{
		GinMode:            "release",
		DatabaseURL:        "postgres://anatomy_app:pw@db.internal:5432/anatomy_atlas?sslmode=require",
		DBFallbackSQLite:   false,
		DBMaxOpenConns:     20,
		DBMaxIdleConns:     10,
		JWTSecret:          "explicit-production-secret-key-at-least-32-chars",
		JWTSecretEphemeral: false,
		CORSAllowedOrigins: []string{"https://atlas.example.edu"},
	}
	if err := baseValid.Validate(); err != nil {
		t.Fatalf("expected valid release config, got %v", err)
	}

	cases := []struct {
		name   string
		mutate func(*config.Config)
	}{
		{
			name:   "sqlite fallback enabled in release",
			mutate: func(c *config.Config) { c.DBFallbackSQLite = true },
		},
		{
			name:   "missing DATABASE_URL in release",
			mutate: func(c *config.Config) { c.DatabaseURL = "" },
		},
		{
			name:   "wildcard CORS origin in release",
			mutate: func(c *config.Config) { c.CORSAllowedOrigins = []string{"*"} },
		},
		{
			name:   "empty CORS origins in release",
			mutate: func(c *config.Config) { c.CORSAllowedOrigins = nil },
		},
		{
			name: "idle conns exceeds open conns",
			mutate: func(c *config.Config) {
				c.DBMaxOpenConns = 5
				c.DBMaxIdleConns = 10
			},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cfg := baseValid
			tc.mutate(&cfg)
			if err := cfg.Validate(); err == nil {
				t.Fatalf("expected Validate() error for case %q", tc.name)
			}
		})
	}
}

func TestPhase50BProbesHeadersBodyLimitAndTrustedProxies(t *testing.T) {
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := database.AutoMigrateAll(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	if err := database.SeedIfEmptyWithLock(db); err != nil {
		t.Fatalf("seed with lock: %v", err)
	}

	cfg := config.Config{
		Port:               "8080",
		GinMode:            "test",
		JWTSecret:          "test-jwt-secret-key-for-unit-tests-only-32b",
		CORSAllowedOrigins: []string{"http://localhost:5173"},
		TrustedProxies:     nil,
		MaxBodyBytes:       256,
		DBMaxOpenConns:     15,
		DBMaxIdleConns:     5,
		DBConnMaxLifetime:  10 * time.Minute,
		DBConnMaxIdleTime:  2 * time.Minute,
	}
	router := api.NewRouter(db, "sqlite", cfg)

	// 1. /healthz liveness probe
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /healthz, got %d", rec.Code)
	}
	if rec.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatalf("missing X-Content-Type-Options header")
	}
	if rec.Header().Get("X-Frame-Options") != "DENY" {
		t.Fatalf("missing X-Frame-Options header")
	}
	if rec.Header().Get("X-Request-ID") == "" {
		t.Fatalf("expected generated X-Request-ID header")
	}

	// 2. /readyz readiness probe + propagated X-Request-ID
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/readyz", nil)
	req.Header.Set("X-Request-ID", "trace-50b-check")
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /readyz, got %d", rec.Code)
	}
	if rec.Header().Get("X-Request-ID") != "trace-50b-check" {
		t.Fatalf("expected propagated X-Request-ID, got %q", rec.Header().Get("X-Request-ID"))
	}
	var ready map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &ready); err != nil || ready["status"] != "ready" {
		t.Fatalf("unexpected /readyz body: %s", rec.Body.String())
	}

	// 3. Auth routes set Cache-Control: no-store
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(`{"email":"a@b.com","password":"wrong"}`))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(rec, req)
	if rec.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("expected Cache-Control: no-store on /auth/login, got %q", rec.Header().Get("Cache-Control"))
	}

	// 4. Global MaxBodySize rejects payloads > 256 bytes with 413
	oversized := bytes.Repeat([]byte("x"), 300)
	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", bytes.NewReader(oversized))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 for oversized body, got %d", rec.Code)
	}

	// 5. /readyz returns 503 when DB connection is closed
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("get sql.DB: %v", err)
	}
	database.ApplyPoolSettings(sqlDB, cfg)
	_ = sqlDB.Close()

	rec = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/readyz", nil)
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 on /readyz after db close, got %d", rec.Code)
	}
}
