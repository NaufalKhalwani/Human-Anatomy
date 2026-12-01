package api

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"anatomy-atlas/backend/internal/config"
	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type Handler struct {
	DB       *gorm.DB
	DBDriver string
	Config   config.Config
}

func NewHandler(db *gorm.DB, driver string, cfg config.Config) *Handler {
	return &Handler{DB: db, DBDriver: driver, Config: cfg}
}

// Liveness is a zero-DB probe indicating the HTTP process is alive.
func (h *Handler) Liveness(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"status":  "ok",
		"service": "anatomy-atlas-api",
	})
}

// Readiness verifies active database connectivity before receiving production traffic.
func (h *Handler) Readiness(c *gin.Context) {
	sqlDB, err := h.DB.DB()
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "not_ready", "error": "database handle unavailable"})
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()
	if err := sqlDB.PingContext(ctx); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "not_ready", "error": "database ping failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":    "ready",
		"service":   "anatomy-atlas-api",
		"db_driver": h.DBDriver,
	})
}

func (h *Handler) Health(c *gin.Context) {
	sqlDB, err := h.DB.DB()
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "error": "database unavailable"})
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()
	if err := sqlDB.PingContext(ctx); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "error": "database unreachable"})
		return
	}

	var systemCount, structureCount, meshCount int64
	if err := h.DB.Model(&models.BodySystem{}).Count(&systemCount).Error; err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "error": "database query failed"})
		return
	}
	h.DB.Model(&models.AnatomicalStructure{}).Count(&structureCount)
	h.DB.Model(&models.ModelMesh{}).Count(&meshCount)

	var m models.AnatomyModel
	modelStatus := "missing"
	if err := h.DB.First(&m).Error; err == nil {
		modelStatus = m.Status
	}

	c.JSON(http.StatusOK, gin.H{
		"status":                "ok",
		"service":               "anatomy-atlas-api",
		"db_driver":             h.DBDriver,
		"model_status":          modelStatus,
		"body_systems_count":    systemCount,
		"structures_count":      structureCount,
		"verified_meshes_count": meshCount,
		"timestamp":             time.Now().UTC().Format(time.RFC3339),
	})
}

func (h *Handler) ListSystems(c *gin.Context) {
	var systems []models.BodySystem
	if err := h.DB.Order("sort_order ASC, id ASC").Find(&systems).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve body systems"})
		return
	}

	type countRow struct {
		SystemID uint
		Total    int64
	}
	var counts []countRow
	h.DB.Model(&models.AnatomicalStructure{}).
		Select("system_id, COUNT(*) as total").
		Group("system_id").
		Scan(&counts)

	countMap := make(map[uint]int64, len(counts))
	for _, row := range counts {
		countMap[row.SystemID] = row.Total
	}
	for i := range systems {
		systems[i].StructureCount = countMap[systems[i].ID]
	}
	h.overlayBodySystems(systems, resolveRequestLanguage(c))

	c.JSON(http.StatusOK, gin.H{"data": systems})
}

func (h *Handler) GetSystem(c *gin.Context) {
	idOrSlug := strings.TrimSpace(c.Param("id"))
	var system models.BodySystem

	query := h.DB.Preload("Structures", func(db *gorm.DB) *gorm.DB {
		return db.Order("id ASC")
	})

	var err error
	if numID, parseErr := strconv.ParseUint(idOrSlug, 10, 64); parseErr == nil {
		err = query.First(&system, numID).Error
	} else {
		err = query.Where("slug = ?", idOrSlug).First(&system).Error
	}

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Body system not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve body system"})
		return
	}

	system.StructureCount = int64(len(system.Structures))
	lang := resolveRequestLanguage(c)
	sysSlice := []models.BodySystem{system}
	h.overlayBodySystems(sysSlice, lang)
	system = sysSlice[0]
	h.overlayStructures(system.Structures, lang)
	c.JSON(http.StatusOK, gin.H{"data": system})
}

func (h *Handler) ListStructures(c *gin.Context) {
	query := h.DB.Model(&models.AnatomicalStructure{}).Preload("System")

	if sysSlug := strings.TrimSpace(c.Query("system")); sysSlug != "" {
		query = query.Joins("JOIN body_systems ON body_systems.id = anatomical_structures.system_id").
			Where("body_systems.slug = ?", sysSlug)
	}
	if region := strings.TrimSpace(c.Query("region")); region != "" {
		query = query.Where("LOWER(anatomical_structures.region) = LOWER(?)", region)
	}
	if layer := strings.TrimSpace(c.Query("layer")); layer != "" {
		query = query.Where("anatomical_structures.layer = ?", layer)
	}
	if difficulty := strings.TrimSpace(c.Query("difficulty")); difficulty != "" {
		query = query.Where("anatomical_structures.difficulty_level = ?", difficulty)
	}
	if hasMesh := strings.TrimSpace(c.Query("has_mesh")); hasMesh == "true" {
		query = query.Where("anatomical_structures.has_3d_mesh = ?", true)
	} else if hasMesh == "false" {
		query = query.Where("anatomical_structures.has_3d_mesh = ?", false)
	}

	var structures []models.AnatomicalStructure
	if err := query.Order("anatomical_structures.id ASC").Find(&structures).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list anatomical structures"})
		return
	}

	h.overlayStructures(structures, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": structures})
}

func (h *Handler) SearchStructures(c *gin.Context) {
	q := strings.TrimSpace(c.Query("q"))
	if q == "" {
		c.JSON(http.StatusOK, gin.H{"data": []models.AnatomicalStructure{}, "query": q})
		return
	}
	if len(q) > 100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Search query exceeds maximum length"})
		return
	}

	pattern := "%" + strings.ToLower(q) + "%"
	var structures []models.AnatomicalStructure
	err := h.DB.Preload("System").
		Joins("JOIN body_systems ON body_systems.id = anatomical_structures.system_id").
		Joins("LEFT JOIN content_translations ON content_translations.entity_type = 'structure' AND content_translations.entity_slug = anatomical_structures.slug").
		Where(
			"LOWER(anatomical_structures.name) LIKE ? OR LOWER(anatomical_structures.latin_name) LIKE ? OR LOWER(anatomical_structures.region) LIKE ? OR LOWER(anatomical_structures.ta98_code) LIKE ? OR LOWER(anatomical_structures.description) LIKE ? OR LOWER(body_systems.name) LIKE ? OR LOWER(content_translations.title) LIKE ? OR LOWER(content_translations.description) LIKE ?",
			pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern,
		).
		Distinct("anatomical_structures.*").
		Order("anatomical_structures.has_3d_mesh DESC, anatomical_structures.name ASC").
		Limit(30).
		Find(&structures).Error

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Search query failed"})
		return
	}

	h.overlayStructures(structures, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": structures, "query": q})
}

func (h *Handler) findStructureByParam(idOrSlug string) (*models.AnatomicalStructure, error) {
	var structure models.AnatomicalStructure
	query := h.DB.Preload("System").
		Preload("Details", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Meshes").
		Preload("RelatedStructures.TargetStructure.System")

	var err error
	if numID, parseErr := strconv.ParseUint(idOrSlug, 10, 64); parseErr == nil {
		err = query.First(&structure, numID).Error
	} else {
		err = query.Where("slug = ? OR mesh_name = ?", idOrSlug, idOrSlug).First(&structure).Error
	}
	if err != nil {
		return nil, err
	}
	return &structure, nil
}

func (h *Handler) GetStructure(c *gin.Context) {
	idOrSlug := strings.TrimSpace(c.Param("id"))
	structure, err := h.findStructureByParam(idOrSlug)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Anatomical structure not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve anatomical structure"})
		return
	}

	sSlice := []models.AnatomicalStructure{*structure}
	h.overlayStructures(sSlice, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": &sSlice[0]})
}

func (h *Handler) GetRelatedStructures(c *gin.Context) {
	idOrSlug := strings.TrimSpace(c.Param("id"))
	structure, err := h.findStructureByParam(idOrSlug)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Anatomical structure not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve related structures"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": structure.RelatedStructures})
}

func (h *Handler) ListModels(c *gin.Context) {
	var anatomyModels []models.AnatomyModel
	if err := h.DB.Preload("Meshes").Order("id ASC").Find(&anatomyModels).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve 3D models"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": anatomyModels})
}

func (h *Handler) GetModel(c *gin.Context) {
	idOrName := strings.TrimSpace(c.Param("id"))
	var m models.AnatomyModel
	query := h.DB.Preload("Meshes", func(db *gorm.DB) *gorm.DB {
		return db.Order("id ASC")
	})

	var err error
	if numID, parseErr := strconv.ParseUint(idOrName, 10, 64); parseErr == nil {
		err = query.First(&m, numID).Error
	} else {
		err = query.Where("name = ?", idOrName).First(&m).Error
	}

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "3D model not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve 3D model"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": m})
}

func (h *Handler) ListLearningPaths(c *gin.Context) {
	var paths []models.LearningPath
	if err := h.DB.
		Preload("Modules", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons.Structures", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons.Structures.Structure.System").
		Preload("Lessons", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Lessons.Structures", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Lessons.Structures.Structure").
		Order("id ASC").Find(&paths).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve learning paths"})
		return
	}
	h.overlayLearningPaths(paths, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": paths})
}

func (h *Handler) GetLearningPath(c *gin.Context) {
	idOrSlug := strings.TrimSpace(c.Param("id"))
	var lp models.LearningPath
	query := h.DB.
		Preload("Modules", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons.Structures", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Modules.Lessons.Structures.Structure.System").
		Preload("Lessons", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Lessons.Structures", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Lessons.Structures.Structure")

	var err error
	if numID, parseErr := strconv.ParseUint(idOrSlug, 10, 64); parseErr == nil {
		err = query.First(&lp, numID).Error
	} else {
		err = query.Where("slug = ?", idOrSlug).First(&lp).Error
	}

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Learning path not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve learning path"})
		return
	}
	lpSlice := []models.LearningPath{lp}
	h.overlayLearningPaths(lpSlice, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": lpSlice[0]})
}

func (h *Handler) GetLesson(c *gin.Context) {
	idParam := strings.TrimSpace(c.Param("id"))
	numID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lesson identifier"})
		return
	}
	var lesson models.Lesson
	if err := h.DB.
		Preload("Structures", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Structures.Structure.System").
		First(&lesson, numID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lesson not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve lesson"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": lesson})
}

func (h *Handler) ListQuizzes(c *gin.Context) {
	query := h.DB.Preload("Category").Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC, id ASC")
	})
	if sysSlug := strings.TrimSpace(c.Query("system")); sysSlug != "" {
		query = query.Joins("JOIN body_systems ON body_systems.id = quiz_questions.category_id").
			Where("body_systems.slug = ?", sysSlug)
	}
	if diff := strings.TrimSpace(c.Query("difficulty")); diff != "" {
		query = query.Where("quiz_questions.difficulty_level = ?", diff)
	}
	if assessmentID := strings.TrimSpace(c.Query("assessment_id")); assessmentID != "" {
		if numID, err := strconv.ParseUint(assessmentID, 10, 64); err == nil && numID > 0 {
			query = query.Where("quiz_questions.assessment_id = ?", numID)
		}
	}

	var questions []models.QuizQuestion
	if err := query.Order("quiz_questions.sort_order ASC, quiz_questions.id ASC").Find(&questions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve quiz questions"})
		return
	}
	for i := range questions {
		if questions[i].QuestionType == "identify_3d" {
			questions[i].StructureSlug = ""
		}
		questions[i].Explanation = ""
	}
	c.JSON(http.StatusOK, gin.H{"data": questions})
}

func (h *Handler) GetQuiz(c *gin.Context) {
	idParam := strings.TrimSpace(c.Param("id"))
	numID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid quiz identifier"})
		return
	}
	var question models.QuizQuestion
	if err := h.DB.Preload("Category").Preload("Options", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC, id ASC")
	}).First(&question, numID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Quiz question not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve quiz question"})
		return
	}
	if question.QuestionType == "identify_3d" {
		question.StructureSlug = ""
	}
	question.Explanation = ""
	c.JSON(http.StatusOK, gin.H{"data": question})
}

// ==================== Authentication & Protected Endpoints ====================

type registerInput struct {
	Name              string `json:"name" binding:"required,min=2,max=100"`
	Email             string `json:"email" binding:"required,email,max=180"`
	Password          string `json:"password" binding:"required,min=8,max=72"`
	PreferredLanguage string `json:"preferred_language"`
}

type loginInput struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (h *Handler) issueToken(user models.User) (string, error) {
	claims := middleware.Claims{
		UserID: user.ID,
		Email:  user.Email,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(h.Config.JWTSecret))
}

func (h *Handler) Register(c *gin.Context) {
	var input registerInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid registration input"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	var existing models.User
	if err := h.DB.Where("email = ?", email).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Account with this email already exists"})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to process registration"})
		return
	}

	prefLang := "en"
	if strings.TrimSpace(input.PreferredLanguage) != "" {
		if !isValidLanguage(input.PreferredLanguage) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "preferred_language must be 'en' or 'id'"})
			return
		}
		prefLang = strings.ToLower(strings.TrimSpace(input.PreferredLanguage))
	}

	user := models.User{
		Name:              strings.TrimSpace(input.Name),
		Email:             email,
		PasswordHash:      string(hash),
		PreferredLanguage: prefLang,
	}
	if err := h.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create account"})
		return
	}

	tokenStr, err := h.issueToken(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to issue session token"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"user": user, "token": tokenStr})
}

func (h *Handler) Login(c *gin.Context) {
	var input loginInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email and password are required"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(input.Email))
	var user models.User
	if err := h.DB.Where("email = ?", email).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(input.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	tokenStr, err := h.issueToken(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to issue session token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user, "token": tokenStr})
}

func (h *Handler) RefreshToken(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Account not found"})
		return
	}

	tokenStr, err := h.issueToken(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to refresh token"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"token": tokenStr})
}

func (h *Handler) Logout(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "Session closed"})
}

func (h *Handler) Me(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": user})
}

func (h *Handler) ListBookmarks(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var bookmarks []models.Bookmark
	if err := h.DB.Preload("Structure.System").Where("user_id = ?", userID).Order("created_at DESC").Find(&bookmarks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list bookmarks"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": bookmarks})
}

type bookmarkInput struct {
	StructureID   uint   `json:"structure_id"`
	StructureSlug string `json:"structure_slug"`
}

func (h *Handler) CreateBookmark(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var input bookmarkInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid bookmark payload"})
		return
	}

	var structure models.AnatomicalStructure
	var err error
	if input.StructureID > 0 {
		err = h.DB.First(&structure, input.StructureID).Error
	} else if strings.TrimSpace(input.StructureSlug) != "" {
		err = h.DB.Where("slug = ?", strings.TrimSpace(input.StructureSlug)).First(&structure).Error
	} else {
		c.JSON(http.StatusBadRequest, gin.H{"error": "structure_id or structure_slug is required"})
		return
	}

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Anatomical structure not found"})
		return
	}

	var existing models.Bookmark
	if err := h.DB.Where("user_id = ? AND structure_id = ?", userID, structure.ID).First(&existing).Error; err == nil {
		c.JSON(http.StatusOK, gin.H{"data": existing})
		return
	}

	bookmark := models.Bookmark{UserID: userID, StructureID: structure.ID}
	if err := h.DB.Create(&bookmark).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create bookmark"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": bookmark})
}

func (h *Handler) DeleteBookmark(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	idParam := strings.TrimSpace(c.Param("id"))
	numID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid bookmark ID"})
		return
	}

	result := h.DB.Where("id = ? AND user_id = ?", numID, userID).Delete(&models.Bookmark{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove bookmark"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Bookmark not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}

type learningProgressInput struct {
	LessonID         uint   `json:"lesson_id" binding:"required"`
	CompletionStatus string `json:"completion_status" binding:"required"`
}

func (h *Handler) RecordLearningProgress(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var input learningProgressInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "lesson_id and completion_status are required"})
		return
	}

	status := strings.ToLower(strings.TrimSpace(input.CompletionStatus))
	if status != "in_progress" && status != "completed" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "completion_status must be 'in_progress' or 'completed'"})
		return
	}

	var lesson models.Lesson
	if err := h.DB.First(&lesson, input.LessonID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lesson not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to verify lesson"})
		return
	}

	var nowPtr *time.Time
	if status == "completed" {
		now := time.Now().UTC()
		nowPtr = &now
	}

	var progress models.UserProgress
	err := h.DB.Where("user_id = ? AND lesson_id = ?", userID, lesson.ID).First(&progress).Error
	if err == nil {
		progress.CompletionStatus = status
		progress.CompletedAt = nowPtr
		if err := h.DB.Save(&progress).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update learning progress"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"data": progress})
		return
	}

	if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to look up learning progress"})
		return
	}

	progress = models.UserProgress{
		UserID:           userID,
		LessonID:         lesson.ID,
		CompletionStatus: status,
		CompletedAt:      nowPtr,
	}
	if err := h.DB.Create(&progress).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to record learning progress"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": progress})
}

func (h *Handler) ListLearningProgress(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var items []models.UserProgress
	if err := h.DB.Where("user_id = ?", userID).Order("id ASC").Find(&items).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list learning progress"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": items})
}
