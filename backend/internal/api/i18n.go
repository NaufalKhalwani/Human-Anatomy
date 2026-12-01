package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
)

func normalizeLanguage(raw string) string {
	v := strings.ToLower(strings.TrimSpace(raw))
	if v == "id" || strings.HasPrefix(v, "id-") || strings.HasPrefix(v, "id_") {
		return "id"
	}
	return "en"
}

func isValidLanguage(raw string) bool {
	v := strings.ToLower(strings.TrimSpace(raw))
	return v == "en" || v == "id"
}

func resolveRequestLanguage(c *gin.Context) string {
	if q := strings.TrimSpace(c.Query("lang")); q != "" {
		return normalizeLanguage(q)
	}
	if header := strings.TrimSpace(c.GetHeader("Accept-Language")); header != "" {
		first := strings.Split(header, ",")[0]
		return normalizeLanguage(first)
	}
	return "en"
}

func (h *Handler) loadTranslationMap(entityType, lang string) map[string]models.ContentTranslation {
	result := make(map[string]models.ContentTranslation)
	if lang == "en" {
		return result
	}
	var rows []models.ContentTranslation
	if err := h.DB.Where("entity_type = ? AND language = ?", entityType, lang).Find(&rows).Error; err != nil {
		return result
	}
	for _, r := range rows {
		result[r.EntitySlug] = r
	}
	return result
}

func (h *Handler) overlayBodySystems(systems []models.BodySystem, lang string) {
	if lang == "en" || len(systems) == 0 {
		return
	}
	tr := h.loadTranslationMap("body_system", lang)
	for i := range systems {
		if row, ok := tr[systems[i].Slug]; ok {
			if row.Title != "" {
				systems[i].Name = row.Title
			}
			if row.Description != "" {
				systems[i].Description = row.Description
			}
		}
	}
}

func (h *Handler) overlayStructures(structures []models.AnatomicalStructure, lang string) {
	if lang == "en" || len(structures) == 0 {
		return
	}
	tr := h.loadTranslationMap("structure", lang)
	sysTr := h.loadTranslationMap("body_system", lang)
	for i := range structures {
		if row, ok := tr[structures[i].Slug]; ok {
			if row.Title != "" {
				structures[i].Name = row.Title
			}
			if row.Description != "" {
				structures[i].Description = row.Description
			}
		}
		if structures[i].System != nil {
			if srow, ok := sysTr[structures[i].System.Slug]; ok {
				if srow.Title != "" {
					structures[i].System.Name = srow.Title
				}
				if srow.Description != "" {
					structures[i].System.Description = srow.Description
				}
			}
		}
	}
}

func (h *Handler) overlayLearningPaths(paths []models.LearningPath, lang string) {
	if lang == "en" || len(paths) == 0 {
		return
	}
	tr := h.loadTranslationMap("learning_path", lang)
	for i := range paths {
		if row, ok := tr[paths[i].Slug]; ok {
			if row.Title != "" {
				paths[i].Title = row.Title
			}
			if row.Description != "" {
				paths[i].Description = row.Description
			}
		}
	}
}

func (h *Handler) overlayAssessments(items []models.Assessment, lang string) {
	if lang == "en" || len(items) == 0 {
		return
	}
	tr := h.loadTranslationMap("assessment", lang)
	for i := range items {
		if row, ok := tr[items[i].Slug]; ok {
			if row.Title != "" {
				items[i].Title = row.Title
			}
			if row.Description != "" {
				items[i].Description = row.Description
			}
		}
	}
}

func (h *Handler) overlayFlashcardDecks(items []models.FlashcardDeck, lang string) {
	if lang == "en" || len(items) == 0 {
		return
	}
	tr := h.loadTranslationMap("flashcard_deck", lang)
	for i := range items {
		if row, ok := tr[items[i].Slug]; ok {
			if row.Title != "" {
				items[i].Title = row.Title
			}
			if row.Description != "" {
				items[i].Description = row.Description
			}
		}
	}
}

type updateProfileInput struct {
	PreferredLanguage string `json:"preferred_language"`
}

func (h *Handler) UpdateProfile(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var input updateProfileInput
	dec := json.NewDecoder(c.Request.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid profile update payload"})
		return
	}
	if !isValidLanguage(input.PreferredLanguage) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "preferred_language must be 'en' or 'id'"})
		return
	}

	lang := strings.ToLower(strings.TrimSpace(input.PreferredLanguage))
	var user models.User
	if err := h.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	if err := h.DB.Model(&user).Update("preferred_language", lang).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update preferred language"})
		return
	}
	user.PreferredLanguage = lang
	c.JSON(http.StatusOK, gin.H{"user": user})
}
