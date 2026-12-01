package api

import (
	"math"
	"net/http"
	"time"

	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type pathProgressSummaryDTO struct {
	ID               uint   `json:"id"`
	Slug             string `json:"slug"`
	Title            string `json:"title"`
	DifficultyLevel  string `json:"difficulty_level"`
	CompletedLessons int    `json:"completed_lessons"`
	TotalLessons     int    `json:"total_lessons"`
	CompletionPct    int    `json:"completion_pct"`
	NextLessonID     *uint  `json:"next_lesson_id,omitempty"`
	NextLessonTitle  string `json:"next_lesson_title,omitempty"`
}

type milestoneDTO struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Unlocked    bool   `json:"unlocked"`
}

func (h *Handler) GetLearningSummary(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	now := time.Now().UTC()

	// 1. Learning paths & lesson completion
	var paths []models.LearningPath
	if err := h.DB.
		Preload("Lessons", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Order("id ASC").
		Find(&paths).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load learning paths"})
		return
	}

	var progressRows []models.UserProgress
	if err := h.DB.Where("user_id = ?", userID).Find(&progressRows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load user progress"})
		return
	}
	statusByLessonID := make(map[uint]string, len(progressRows))
	for _, p := range progressRows {
		statusByLessonID[p.LessonID] = p.CompletionStatus
	}

	totalLessons := 0
	completedLessons := 0
	inProgressLessons := 0
	anyPathCompleted := false
	pathSummaries := make([]pathProgressSummaryDTO, 0, len(paths))

	for _, p := range paths {
		pTotal := len(p.Lessons)
		pCompleted := 0
		var nextLessonID *uint
		nextLessonTitle := ""

		for _, l := range p.Lessons {
			st := statusByLessonID[l.ID]
			if st == "completed" {
				pCompleted++
			} else {
				if st == "in_progress" {
					inProgressLessons++
				}
				if nextLessonID == nil {
					lid := l.ID
					nextLessonID = &lid
					nextLessonTitle = l.Title
				}
			}
		}

		totalLessons += pTotal
		completedLessons += pCompleted
		pct := 0
		if pTotal > 0 {
			pct = int(math.Round((float64(pCompleted) / float64(pTotal)) * 100))
			if pCompleted == pTotal {
				anyPathCompleted = true
			}
		}

		pathSummaries = append(pathSummaries, pathProgressSummaryDTO{
			ID:               p.ID,
			Slug:             p.Slug,
			Title:            p.Title,
			DifficultyLevel:  p.DifficultyLevel,
			CompletedLessons: pCompleted,
			TotalLessons:     pTotal,
			CompletionPct:    pct,
			NextLessonID:     nextLessonID,
			NextLessonTitle:  nextLessonTitle,
		})
	}

	overallLessonPct := 0
	if totalLessons > 0 {
		overallLessonPct = int(math.Round((float64(completedLessons) / float64(totalLessons)) * 100))
	}

	// 2. Assessment attempts & scores
	var totalAssessments int64
	h.DB.Model(&models.Assessment{}).Count(&totalAssessments)

	var attempts []models.QuizAttempt
	if err := h.DB.
		Preload("Assessment").
		Where("user_id = ?", userID).
		Order("completed_at DESC, id DESC").
		Find(&attempts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load assessment attempts"})
		return
	}

	passedSet := make(map[uint]bool)
	sumPct := 0.0
	bestPct := 0.0
	for _, att := range attempts {
		sumPct += att.ScorePercent
		if att.ScorePercent > bestPct {
			bestPct = att.ScorePercent
		}
		if att.Passed {
			aID := att.QuizID
			if att.AssessmentID != nil {
				aID = *att.AssessmentID
			}
			passedSet[aID] = true
		}
	}
	avgPct := 0.0
	if len(attempts) > 0 {
		avgPct = math.Round((sumPct/float64(len(attempts)))*10) / 10
	}
	bestPct = math.Round(bestPct*10) / 10

	recentLimit := 5
	if len(attempts) < recentLimit {
		recentLimit = len(attempts)
	}
	recentAttempts := attempts[:recentLimit]

	// 3. Flashcard review stats
	var totalCards int64
	h.DB.Model(&models.Flashcard{}).Count(&totalCards)

	var reviews []models.FlashcardReview
	if err := h.DB.Where("user_id = ?", userID).Find(&reviews).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load flashcard reviews"})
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

	// 4. Bookmarks
	var bookmarks []models.Bookmark
	if err := h.DB.
		Preload("Structure.System").
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Find(&bookmarks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load bookmarks"})
		return
	}

	// 5. Server-computed milestones
	milestones := []milestoneDTO{
		{
			ID:          "first-lesson",
			Title:       "First Lesson Completed",
			Description: "Complete your first structured anatomy lesson.",
			Unlocked:    completedLessons >= 1,
		},
		{
			ID:          "first-assessment-pass",
			Title:       "Assessment Passed",
			Description: "Pass a server-graded anatomical assessment.",
			Unlocked:    len(passedSet) >= 1,
		},
		{
			ID:          "flashcard-starter",
			Title:       "Active Recall Starter",
			Description: "Review at least 3 anatomical flashcards.",
			Unlocked:    len(reviews) >= 3,
		},
		{
			ID:          "anatomy-collector",
			Title:       "3D Landmark Bookmarker",
			Description: "Save at least 1 verified 3D structure to your bookmarks.",
			Unlocked:    len(bookmarks) >= 1,
		},
		{
			ID:          "path-finisher",
			Title:       "Learning Path Finisher",
			Description: "Complete 100% of lessons in any learning path.",
			Unlocked:    anyPathCompleted,
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"lessons": gin.H{
				"completed_lessons":   completedLessons,
				"in_progress_lessons": inProgressLessons,
				"total_lessons":       totalLessons,
				"completion_pct":      overallLessonPct,
				"paths":               pathSummaries,
			},
			"assessments": gin.H{
				"total_attempts":     len(attempts),
				"passed_assessments": len(passedSet),
				"total_assessments":  totalAssessments,
				"average_score_pct":  avgPct,
				"best_score_pct":     bestPct,
				"recent_attempts":    recentAttempts,
			},
			"flashcards": gin.H{
				"total_cards":    totalCards,
				"total_reviewed": len(reviews),
				"due_count":      dueCount,
				"mastered_count": masteredCount,
			},
			"bookmarks": gin.H{
				"count": len(bookmarks),
				"items": bookmarks,
			},
			"milestones": milestones,
		},
	})
}
