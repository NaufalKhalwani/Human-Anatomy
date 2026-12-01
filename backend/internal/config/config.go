package config

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

const defaultPlaceholderSecret = "change-me-in-production-min-32-bytes"

// Config holds application runtime configuration loaded from environment variables.
type Config struct {
	Port               string
	GinMode            string
	DatabaseURL        string
	DBFallbackSQLite   bool
	SQLitePath         string
	DBMaxOpenConns     int
	DBMaxIdleConns     int
	DBConnMaxLifetime  time.Duration
	DBConnMaxIdleTime  time.Duration
	JWTSecret          string
	JWTSecretEphemeral bool
	CORSAllowedOrigins []string
	TrustedProxies     []string
	MaxBodyBytes       int64
	ShutdownTimeout    time.Duration
	LogLevel           string
	AIProviderAPIKey   string
	AIProviderBaseURL  string
	AIProviderModel    string
}

func Load() Config {
	port := getEnv("PORT", "8080")
	ginMode := getEnv("GIN_MODE", "debug")
	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	fallback := strings.ToLower(getEnv("DB_FALLBACK_SQLITE", "true")) != "false"
	sqlitePath := getEnv("SQLITE_PATH", "./anatomy_atlas.db")

	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	ephemeral := false
	if jwtSecret == "" {
		buf := make([]byte, 32)
		if _, err := rand.Read(buf); err != nil {
			log.Fatal("failed to initialize ephemeral JWT secret")
		}
		jwtSecret = hex.EncodeToString(buf)
		ephemeral = true
		if ginMode != "release" {
			log.Println("WARN: JWT_SECRET not set; using ephemeral runtime secret (sessions will reset on restart)")
		}
	}

	origins := parseCSV(getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"))
	trustedProxies := parseCSV(os.Getenv("TRUSTED_PROXIES"))

	return Config{
		Port:               port,
		GinMode:            ginMode,
		DatabaseURL:        dbURL,
		DBFallbackSQLite:   fallback,
		SQLitePath:         sqlitePath,
		DBMaxOpenConns:     getEnvInt("DB_MAX_OPEN_CONNS", 20),
		DBMaxIdleConns:     getEnvInt("DB_MAX_IDLE_CONNS", 10),
		DBConnMaxLifetime:  getEnvDuration("DB_CONN_MAX_LIFETIME", 30*time.Minute),
		DBConnMaxIdleTime:  getEnvDuration("DB_CONN_MAX_IDLE_TIME", 5*time.Minute),
		JWTSecret:          jwtSecret,
		JWTSecretEphemeral: ephemeral,
		CORSAllowedOrigins: origins,
		TrustedProxies:     trustedProxies,
		MaxBodyBytes:       getEnvInt64("MAX_BODY_BYTES", 1<<20),
		ShutdownTimeout:    getEnvDuration("SHUTDOWN_TIMEOUT", 15*time.Second),
		LogLevel:           strings.ToLower(getEnv("LOG_LEVEL", "info")),
		AIProviderAPIKey:   strings.TrimSpace(os.Getenv("AI_PROVIDER_API_KEY")),
		AIProviderBaseURL:  strings.TrimSpace(os.Getenv("AI_PROVIDER_BASE_URL")),
		AIProviderModel:    getEnv("AI_PROVIDER_MODEL", "gpt-4o-mini"),
	}
}

// Validate enforces production configuration safety when GIN_MODE is release.
func (c Config) Validate() error {
	if c.DBMaxOpenConns < 0 || c.DBMaxIdleConns < 0 {
		return errors.New("DB_MAX_OPEN_CONNS and DB_MAX_IDLE_CONNS must be non-negative")
	}
	if c.DBMaxOpenConns > 0 && c.DBMaxIdleConns > c.DBMaxOpenConns {
		return errors.New("DB_MAX_IDLE_CONNS cannot exceed DB_MAX_OPEN_CONNS")
	}
	if c.GinMode != "release" {
		return nil
	}
	if c.JWTSecretEphemeral || len(c.JWTSecret) < 32 || c.JWTSecret == defaultPlaceholderSecret {
		return errors.New("GIN_MODE=release requires an explicit non-placeholder JWT_SECRET of at least 32 characters")
	}
	if c.DBFallbackSQLite {
		return errors.New("GIN_MODE=release requires DB_FALLBACK_SQLITE=false")
	}
	if strings.TrimSpace(c.DatabaseURL) == "" {
		return errors.New("GIN_MODE=release requires an explicit PostgreSQL DATABASE_URL")
	}
	if len(c.CORSAllowedOrigins) == 0 {
		return errors.New("GIN_MODE=release requires at least one explicit CORS_ALLOWED_ORIGINS entry")
	}
	for _, origin := range c.CORSAllowedOrigins {
		if origin == "*" {
			return errors.New("GIN_MODE=release forbids wildcard '*' in CORS_ALLOWED_ORIGINS")
		}
		parsed, err := url.Parse(origin)
		if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
			return errors.New("GIN_MODE=release requires valid http(s) origins in CORS_ALLOWED_ORIGINS")
		}
	}
	return nil
}

func parseCSV(raw string) []string {
	var out []string
	for _, item := range strings.Split(raw, ",") {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && strings.TrimSpace(val) != "" {
		return strings.TrimSpace(val)
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	v, err := strconv.Atoi(raw)
	if err != nil {
		return fallback
	}
	return v
}

func getEnvInt64(key string, fallback int64) int64 {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	v, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		return fallback
	}
	return v
}

func getEnvDuration(key string, fallback time.Duration) time.Duration {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	v, err := time.ParseDuration(raw)
	if err != nil || v <= 0 {
		return fallback
	}
	return v
}
