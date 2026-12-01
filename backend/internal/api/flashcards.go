package api

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const maxFlashcardReviewPayloadBytes = 16 * 1024

type flashcardReviewInput struct {
	Rating string `json:"rating"`
}

// ComputeNextFlashcardSchedule implements deterministic, transparent Again/Good/Easy scheduling.
func ComputeNextFlashcardSchedule(
	rating string,
	prevStreak int,
	prevIntervalDays int,
	now time.Time,
) (newStreak int, intervalDays int, nextReviewAt time.Time, err error) {
	switch rating {
	case "again":
		return 0, 0, now.Add(10 * time.Minute), nil

	case "good":
		newStreak = prevStreak + 1
		switch {
		case newStreak == 1:
			intervalDays = 1
		case newStreak == 2:
			intervalDays = 3
		default:
			base := prevIntervalDays
			if base < 3 {
				base = 3
			}
			intervalDays = base * 2
			if intervalDays > 30 {
				intervalDays = 30
			}
		}
		return newStreak, intervalDays, now.Add(time.Duration(intervalDays) * 24 * time.Hour), nil

	case "easy":
		newStreak = prevStreak + 1
		switch {
		case newStreak == 1:
			intervalDays = 4
		case newStreak == 2:
			intervalDays = 7
		default:
			base := prevIntervalDays
			if base < 7 {
				base = 7
			}
			intervalDays = base * 2
			if intervalDays > 60 {
				intervalDays = 60
			}
		}
		return newStreak, intervalDays, now.Add(time.Duration(intervalDays) * 24 * time.Hour), nil

	default:
		return 0, 0, time.Time{}, errors.New("rating must be 'again', 'good', or 'easy'")
	}
}

func (h *Handler) ListFlashcardDecks(c *gin.Context) {
	query := h.DB.Model(&models.FlashcardDeck{}).Preload("LearningPath")
	if pathSlug := strings.TrimSpace(c.Query("path")); pathSlug != "" {
		query = query.Joins("JOIN learning_paths ON learning_paths.id = flashcard_decks.learning_path_id").
			Where("learning_paths.slug = ?", pathSlug)
	}
	if diff := strings.TrimSpace(c.Query("difficulty")); diff != "" {
		query = query.Where("flashcard_decks.difficulty_level = ?", diff)
	}

	var decks []models.FlashcardDeck
	if err := query.Order("flashcard_decks.sort_order ASC, flashcard_decks.id ASC").Find(&decks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve flashcard decks"})
		return
	}

	for i := range decks {
		var count int64
		h.DB.Model(&models.Flashcard{}).Where("deck_id = ?", decks[i].ID).Count(&count)
		decks[i].CardCount = count
	}

	h.overlayFlashcardDecks(decks, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": decks})
}

func (h *Handler) GetFlashcardDeck(c *gin.Context) {
	idParam := strings.TrimSpace(c.Param("id"))
	if idParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid flashcard deck identifier"})
		return
	}

	var deck models.FlashcardDeck
	query := h.DB.
		Preload("LearningPath").
		Preload("Cards", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Cards.Structure.System")

	var err error
	if numID, parseErr := strconv.ParseUint(idParam, 10, 64); parseErr == nil && numID > 0 {
		err = query.First(&deck, numID).Error
	} else {
		err = query.Where("slug = ?", idParam).First(&deck).Error
	}
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Flashcard deck not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve flashcard deck"})
		return
	}

	deck.CardCount = int64(len(deck.Cards))
	deckSlice := []models.FlashcardDeck{deck}
	h.overlayFlashcardDecks(deckSlice, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": deckSlice[0]})
}

func (h *Handler) RecordFlashcardReview(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	cardID, err := strconv.ParseUint(strings.TrimSpace(c.Param("id")), 10, 64)
	if err != nil || cardID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid flashcard identifier"})
		return
	}

	// Strictly decode payload with DisallowUnknownFields to prevent client manipulation
	// of user_id, interval_days, streak, or next_review_at.
	limited := io.LimitReader(c.Request.Body, maxFlashcardReviewPayloadBytes+1)
	rawBody, readErr := io.ReadAll(limited)
	if readErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to read review payload"})
		return
	}
	if len(rawBody) > maxFlashcardReviewPayloadBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "Review payload exceeds maximum allowed size"})
		return
	}

	var input flashcardReviewInput
	dec := json.NewDecoder(strings.NewReader(string(rawBody)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid review payload: only rating ('again', 'good', or 'easy') is accepted"})
		return
	}

	rating := strings.ToLower(strings.TrimSpace(input.Rating))
	if rating != "again" && rating != "good" && rating != "easy" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "rating must be 'again', 'good', or 'easy'"})
		return
	}

	var card models.Flashcard
	if err := h.DB.First(&card, cardID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Flashcard not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to verify flashcard"})
		return
	}

	now := time.Now().UTC()
	var review models.FlashcardReview
	created := false

	txErr := h.DB.Transaction(func(tx *gorm.DB) error {
		err := tx.Where("user_id = ? AND flashcard_id = ?", userID, card.ID).First(&review).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}

		if errors.Is(err, gorm.ErrRecordNotFound) {
			created = true
			streak, intervalDays, nextAt, schedErr := ComputeNextFlashcardSchedule(rating, 0, 0, now)
			if schedErr != nil {
				return schedErr
			}
			review = models.FlashcardReview{
				UserID:       userID,
				FlashcardID:  card.ID,
				Rating:       rating,
				ReviewCount:  1,
				Streak:       streak,
				IntervalDays: intervalDays,
				NextReviewAt: nextAt,
				ReviewedAt:   now,
			}
			return tx.Create(&review).Error
		}

		streak, intervalDays, nextAt, schedErr := ComputeNextFlashcardSchedule(rating, review.Streak, review.IntervalDays, now)
		if schedErr != nil {
			return schedErr
		}
		review.Rating = rating
		review.ReviewCount++
		review.Streak = streak
		review.IntervalDays = intervalDays
		review.NextReviewAt = nextAt
		review.ReviewedAt = now
		return tx.Save(&review).Error
	})
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save flashcard review"})
		return
	}

	statusCode := http.StatusOK
	if created {
		statusCode = http.StatusCreated
	}
	c.JSON(statusCode, gin.H{"data": review})
}

func (h *Handler) ListFlashcardReviews(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	now := time.Now().UTC()

	query := h.DB.Preload("Flashcard.Structure").Where("flashcard_reviews.user_id = ?", userID)
	if deckParam := strings.TrimSpace(c.Query("deck_id")); deckParam != "" {
		if dID, err := strconv.ParseUint(deckParam, 10, 64); err == nil && dID > 0 {
			query = query.Joins("JOIN flashcards ON flashcards.id = flashcard_reviews.flashcard_id").
				Where("flashcards.deck_id = ?", dID)
		}
	}
	if strings.EqualFold(strings.TrimSpace(c.Query("due_only")), "true") {
		query = query.Where("flashcard_reviews.next_review_at <= ?", now)
	}

	var reviews []models.FlashcardReview
	if err := query.Order("flashcard_reviews.next_review_at ASC, flashcard_reviews.id ASC").Find(&reviews).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list flashcard reviews"})
		return
	}

	dueCount := 0
	masteredCount := 0
	for _, r := range reviews {
		if !r.NextReviewAt.After(now) {
			dueCount++
		}
		if r.Streak >= 2 && r.Rating != "again" {
			masteredCount++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data": reviews,
		"summary": gin.H{
			"total_reviewed": len(reviews),
			"due_count":      dueCount,
			"mastered_count": masteredCount,
		},
	})
}

func (h *Handler) DeleteFlashcardReview(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	reviewID, err := strconv.ParseUint(strings.TrimSpace(c.Param("reviewId")), 10, 64)
	if err != nil || reviewID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid review identifier"})
		return
	}

	result := h.DB.Where("id = ? AND user_id = ?", reviewID, userID).Delete(&models.FlashcardReview{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to reset flashcard review"})
		return
	}
	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Flashcard review not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"deleted": true})
}
