package database

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"anatomy-atlas/backend/internal/config"
	"anatomy-atlas/backend/internal/models"
	"github.com/glebarez/sqlite"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// pgMigrationAdvisoryLockID coordinates startup schema migration and seeding across replicas.
const pgMigrationAdvisoryLockID int64 = 74839201

func ConnectAndMigrate(cfg config.Config) (*gorm.DB, string, error) {
	var db *gorm.DB
	var driver string
	var err error

	gormCfg := &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	}

	if cfg.DatabaseURL != "" {
		db, err = gorm.Open(postgres.Open(cfg.DatabaseURL), gormCfg)
		if err == nil {
			sqlDB, pingErr := db.DB()
			if pingErr == nil {
				ApplyPoolSettings(sqlDB, cfg)
				ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
				pingErr = sqlDB.PingContext(ctx)
				cancel()
			}
			if pingErr == nil {
				driver = "postgres"
			} else {
				err = fmt.Errorf("postgres ping failed: %v", pingErr)
				db = nil
			}
		}
		if err != nil {
			slog.Warn("postgresql connection unavailable", "error", err.Error())
		}
	}

	if db == nil {
		if !cfg.DBFallbackSQLite {
			return nil, "", fmt.Errorf("database connection failed and SQLite fallback is disabled: %w", err)
		}
		db, err = gorm.Open(sqlite.Open(cfg.SQLitePath), gormCfg)
		if err != nil {
			return nil, "", fmt.Errorf("failed to open SQLite fallback (%s): %w", cfg.SQLitePath, err)
		}
		db.Exec("PRAGMA foreign_keys = ON;")
		driver = "sqlite"
	}

	if err := WithMigrationLock(db, func(lockedDB *gorm.DB) error {
		return AutoMigrateAll(lockedDB)
	}); err != nil {
		return nil, "", fmt.Errorf("auto-migration failed: %w", err)
	}

	return db, driver, nil
}

// ApplyPoolSettings configures database/sql connection pooling bounds for PostgreSQL.
func ApplyPoolSettings(sqlDB interface {
	SetMaxOpenConns(int)
	SetMaxIdleConns(int)
	SetConnMaxLifetime(time.Duration)
	SetConnMaxIdleTime(time.Duration)
}, cfg config.Config) {
	maxOpen := cfg.DBMaxOpenConns
	if maxOpen <= 0 {
		maxOpen = 20
	}
	maxIdle := cfg.DBMaxIdleConns
	if maxIdle <= 0 || maxIdle > maxOpen {
		maxIdle = min(10, maxOpen)
	}
	maxLifetime := cfg.DBConnMaxLifetime
	if maxLifetime <= 0 {
		maxLifetime = 30 * time.Minute
	}
	maxIdleTime := cfg.DBConnMaxIdleTime
	if maxIdleTime <= 0 {
		maxIdleTime = 5 * time.Minute
	}

	sqlDB.SetMaxOpenConns(maxOpen)
	sqlDB.SetMaxIdleConns(maxIdle)
	sqlDB.SetConnMaxLifetime(maxLifetime)
	sqlDB.SetConnMaxIdleTime(maxIdleTime)
}

// WithMigrationLock serializes schema migration and catalog seeding across concurrent PostgreSQL replicas.
func WithMigrationLock(db *gorm.DB, fn func(*gorm.DB) error) error {
	if db.Dialector.Name() != "postgres" {
		return fn(db)
	}

	return db.Connection(func(connDB *gorm.DB) error {
		if err := connDB.Exec("SELECT pg_advisory_lock(?)", pgMigrationAdvisoryLockID).Error; err != nil {
			return fmt.Errorf("acquire postgres advisory lock: %w", err)
		}
		defer func() {
			if unlockErr := connDB.Exec("SELECT pg_advisory_unlock(?)", pgMigrationAdvisoryLockID).Error; unlockErr != nil {
				slog.Warn("failed to release postgres advisory lock", "error", unlockErr.Error())
			}
		}()
		return fn(connDB)
	})
}

// SeedIfEmptyWithLock runs idempotent catalog seeding under a PostgreSQL advisory lock.
func SeedIfEmptyWithLock(db *gorm.DB) error {
	return WithMigrationLock(db, SeedIfEmpty)
}

func AutoMigrateAll(db *gorm.DB) error {
	// SQLite rebuilds existing tables via DROP+RENAME when adding new constraints/columns,
	// which fails with FOREIGN KEY constraint failed (787) if foreign_keys pragma is ON during migration.
	if db.Dialector.Name() == "sqlite" {
		db.Exec("PRAGMA foreign_keys = OFF;")
		defer db.Exec("PRAGMA foreign_keys = ON;")
	}

	return db.AutoMigrate(
		&models.User{},
		&models.BodySystem{},
		&models.AnatomicalStructure{},
		&models.StructureDetail{},
		&models.AnatomyModel{},
		&models.ModelMesh{},
		&models.RelatedStructure{},
		&models.Bookmark{},
		&models.LearningPath{},
		&models.LearningModule{},
		&models.Lesson{},
		&models.LessonStructure{},
		&models.Assessment{},
		&models.QuizQuestion{},
		&models.QuizOption{},
		&models.UserProgress{},
		&models.QuizAttempt{},
		&models.QuizAttemptAnswer{},
		&models.FlashcardDeck{},
		&models.Flashcard{},
		&models.FlashcardReview{},
		&models.ContentTranslation{},
		&models.AssistantMessage{},
	)
}
