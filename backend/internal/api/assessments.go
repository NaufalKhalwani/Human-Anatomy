package api

import (
	"encoding/json"
	"errors"
	"io"
	"math"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const maxAssessmentPayloadBytes = 128 * 1024

var validStructureSlugRe = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)

// Public DTOs strictly omit is_correct, explanation, and identify_3d target structure_slug
// so active assessment sessions never leak answers to the client.
type publicAssessmentOptionDTO struct {
	ID         uint   `json:"id"`
	OptionText string `json:"option_text"`
	SortOrder  int    `json:"sort_order"`
}

type publicAssessmentQuestionDTO struct {
	ID              uint                        `json:"id"`
	Slug            *string                     `json:"slug,omitempty"`
	CategoryID      uint                        `json:"category_id"`
	SystemSlug      string                      `json:"system_slug,omitempty"`
	Question        string                      `json:"question"`
	QuestionType    string                      `json:"question_type"`
	DifficultyLevel string                      `json:"difficulty_level"`
	Points          int                         `json:"points"`
	SortOrder       int                         `json:"sort_order"`
	Options         []publicAssessmentOptionDTO `json:"options,omitempty"`
}

type publicAssessmentDetailDTO struct {
	ID              uint                          `json:"id"`
	Slug            string                        `json:"slug"`
	Title           string                        `json:"title"`
	Description     string                        `json:"description"`
	LearningPathID  *uint                         `json:"learning_path_id,omitempty"`
	DifficultyLevel string                        `json:"difficulty_level"`
	PassingScorePct int                           `json:"passing_score_pct"`
	SortOrder       int                           `json:"sort_order"`
	QuestionCount   int                           `json:"question_count"`
	MaxScore        int                           `json:"max_score"`
	Questions       []publicAssessmentQuestionDTO `json:"questions"`
}

type assessmentAnswerInput struct {
	QuestionID            uint   `json:"question_id"`
	SelectedOptionID      *uint  `json:"selected_option_id,omitempty"`
	SelectedOptionIDs     []uint `json:"selected_option_ids,omitempty"`
	SelectedStructureSlug string `json:"selected_structure_slug,omitempty"`
}

type assessmentSubmissionInput struct {
	Answers []assessmentAnswerInput `json:"answers"`
}

type gradedAnswerReviewDTO struct {
	QuestionID            uint   `json:"question_id"`
	Question              string `json:"question"`
	QuestionType          string `json:"question_type"`
	SelectedOptionIDs     []uint `json:"selected_option_ids,omitempty"`
	SelectedStructureSlug string `json:"selected_structure_slug,omitempty"`
	CorrectOptionIDs      []uint `json:"correct_option_ids,omitempty"`
	CorrectStructureSlug  string `json:"correct_structure_slug,omitempty"`
	IsCorrect             bool   `json:"is_correct"`
	PointsEarned          int    `json:"points_earned"`
	MaxPoints             int    `json:"max_points"`
	Explanation           string `json:"explanation"`
	ReferenceText         string `json:"reference_text,omitempty"`
}

type gradedAttemptResponseDTO struct {
	ID              uint                    `json:"id"`
	UserID          uint                    `json:"user_id"`
	AssessmentID    uint                    `json:"assessment_id"`
	AssessmentSlug  string                  `json:"assessment_slug"`
	AssessmentTitle string                  `json:"assessment_title"`
	Score           int                     `json:"score"`
	MaxScore        int                     `json:"max_score"`
	TotalQuestions  int                     `json:"total_questions"`
	ScorePercent    float64                 `json:"score_percent"`
	PassingScorePct int                     `json:"passing_score_pct"`
	Passed          bool                    `json:"passed"`
	AttemptNumber   int                     `json:"attempt_number"`
	CompletedAt     time.Time               `json:"completed_at"`
	Review          []gradedAnswerReviewDTO `json:"review"`
}

func (h *Handler) ListAssessments(c *gin.Context) {
	query := h.DB.Model(&models.Assessment{}).Preload("LearningPath")
	if pathSlug := strings.TrimSpace(c.Query("path")); pathSlug != "" {
		query = query.Joins("JOIN learning_paths ON learning_paths.id = assessments.learning_path_id").
			Where("learning_paths.slug = ?", pathSlug)
	}
	if diff := strings.TrimSpace(c.Query("difficulty")); diff != "" {
		query = query.Where("assessments.difficulty_level = ?", diff)
	}

	var assessments []models.Assessment
	if err := query.Order("assessments.sort_order ASC, assessments.id ASC").Find(&assessments).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve assessments"})
		return
	}

	for i := range assessments {
		var count int64
		h.DB.Model(&models.QuizQuestion{}).Where("assessment_id = ?", assessments[i].ID).Count(&count)
		assessments[i].QuestionCount = count
	}

	h.overlayAssessments(assessments, resolveRequestLanguage(c))
	c.JSON(http.StatusOK, gin.H{"data": assessments})
}

func (h *Handler) loadAssessmentByParam(idParam string) (*models.Assessment, error) {
	idParam = strings.TrimSpace(idParam)
	if idParam == "" {
		return nil, gorm.ErrRecordNotFound
	}
	var assessment models.Assessment
	query := h.DB.
		Preload("Questions", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("Questions.Category").
		Preload("Questions.Options", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		})

	var err error
	if numID, parseErr := strconv.ParseUint(idParam, 10, 64); parseErr == nil && numID > 0 {
		err = query.First(&assessment, numID).Error
	} else {
		err = query.Where("slug = ?", idParam).First(&assessment).Error
	}
	if err != nil {
		return nil, err
	}
	return &assessment, nil
}

func (h *Handler) GetAssessment(c *gin.Context) {
	assessment, err := h.loadAssessmentByParam(c.Param("id"))
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assessment not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve assessment"})
		return
	}

	aSlice := []models.Assessment{*assessment}
	h.overlayAssessments(aSlice, resolveRequestLanguage(c))
	assessment = &aSlice[0]

	maxScore := 0
	questions := make([]publicAssessmentQuestionDTO, 0, len(assessment.Questions))
	for _, q := range assessment.Questions {
		pts := q.Points
		if pts <= 0 {
			pts = 1
		}
		maxScore += pts

		opts := make([]publicAssessmentOptionDTO, 0, len(q.Options))
		for _, o := range q.Options {
			opts = append(opts, publicAssessmentOptionDTO{
				ID:         o.ID,
				OptionText: o.OptionText,
				SortOrder:  o.SortOrder,
			})
		}

		sysSlug := ""
		if q.Category != nil {
			sysSlug = q.Category.Slug
		}

		questions = append(questions, publicAssessmentQuestionDTO{
			ID:              q.ID,
			Slug:            q.Slug,
			CategoryID:      q.CategoryID,
			SystemSlug:      sysSlug,
			Question:        q.Question,
			QuestionType:    q.QuestionType,
			DifficultyLevel: q.DifficultyLevel,
			Points:          pts,
			SortOrder:       q.SortOrder,
			Options:         opts,
		})
	}

	resp := publicAssessmentDetailDTO{
		ID:              assessment.ID,
		Slug:            assessment.Slug,
		Title:           assessment.Title,
		Description:     assessment.Description,
		LearningPathID:  assessment.LearningPathID,
		DifficultyLevel: assessment.DifficultyLevel,
		PassingScorePct: assessment.PassingScorePct,
		SortOrder:       assessment.SortOrder,
		QuestionCount:   len(questions),
		MaxScore:        maxScore,
		Questions:       questions,
	}

	c.JSON(http.StatusOK, gin.H{"data": resp})
}

func (h *Handler) SubmitAssessmentAttempt(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	assessment, err := h.loadAssessmentByParam(c.Param("id"))
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assessment not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load assessment"})
		return
	}
	if len(assessment.Questions) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Assessment has no gradable questions"})
		return
	}

	// Strictly decode payload with DisallowUnknownFields to reject any client-supplied
	// score, passed, is_correct, user_id, or other manipulation fields.
	limitedBody := io.LimitReader(c.Request.Body, maxAssessmentPayloadBytes+1)
	rawBody, readErr := io.ReadAll(limitedBody)
	if readErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to read submission payload"})
		return
	}
	if len(rawBody) > maxAssessmentPayloadBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "Submission payload exceeds maximum allowed size"})
		return
	}

	var input assessmentSubmissionInput
	dec := json.NewDecoder(strings.NewReader(string(rawBody)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid submission payload: only answers array is accepted"})
		return
	}
	if len(input.Answers) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "At least one answer is required"})
		return
	}
	if len(input.Answers) > len(assessment.Questions) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Too many answers submitted for this assessment"})
		return
	}

	questionMap := make(map[uint]models.QuizQuestion, len(assessment.Questions))
	for _, q := range assessment.Questions {
		questionMap[q.ID] = q
	}

	submittedByQID := make(map[uint]assessmentAnswerInput, len(input.Answers))
	for _, ans := range input.Answers {
		if ans.QuestionID == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Each answer must specify a valid question_id"})
			return
		}
		if _, exists := questionMap[ans.QuestionID]; !exists {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Submitted question_id does not belong to this assessment"})
			return
		}
		if _, dup := submittedByQID[ans.QuestionID]; dup {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Duplicate answer submitted for the same question_id"})
			return
		}
		submittedByQID[ans.QuestionID] = ans
	}

	// Validate and grade every question strictly on the server
	totalScore := 0
	aSlice := []models.Assessment{*assessment}
	h.overlayAssessments(aSlice, resolveRequestLanguage(c))
	assessment = &aSlice[0]

	maxScore := 0
	answerRows := make([]models.QuizAttemptAnswer, 0, len(assessment.Questions))
	reviewRows := make([]gradedAnswerReviewDTO, 0, len(assessment.Questions))

	for _, q := range assessment.Questions {
		pts := q.Points
		if pts <= 0 {
			pts = 1
		}
		maxScore += pts

		validOptIDs := make(map[uint]bool, len(q.Options))
		correctOptIDs := make([]uint, 0, len(q.Options))
		for _, opt := range q.Options {
			validOptIDs[opt.ID] = true
			if opt.IsCorrect {
				correctOptIDs = append(correctOptIDs, opt.ID)
			}
		}
		sort.Slice(correctOptIDs, func(i, j int) bool { return correctOptIDs[i] < correctOptIDs[j] })

		ans, answered := submittedByQID[q.ID]
		isCorrect := false
		var normalizedOptIDs []uint
		normalizedSlug := ""

		if answered {
			var gradeErr string
			isCorrect, normalizedOptIDs, normalizedSlug, gradeErr = gradeQuestionAnswer(q, ans, validOptIDs, correctOptIDs)
			if gradeErr != "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": gradeErr})
				return
			}
		}

		earned := 0
		if isCorrect {
			earned = pts
			totalScore += pts
		}

		optJSON := ""
		if len(normalizedOptIDs) > 0 {
			b, _ := json.Marshal(normalizedOptIDs)
			optJSON = string(b)
		}

		answerRows = append(answerRows, models.QuizAttemptAnswer{
			QuestionID:            q.ID,
			SelectedOptionIDsJSON: optJSON,
			SelectedStructureSlug: normalizedSlug,
			IsCorrect:             isCorrect,
			PointsEarned:          earned,
			MaxPoints:             pts,
		})

		reviewItem := gradedAnswerReviewDTO{
			QuestionID:            q.ID,
			Question:              q.Question,
			QuestionType:          q.QuestionType,
			SelectedOptionIDs:     normalizedOptIDs,
			SelectedStructureSlug: normalizedSlug,
			IsCorrect:             isCorrect,
			PointsEarned:          earned,
			MaxPoints:             pts,
			Explanation:           q.Explanation,
			ReferenceText:         q.ReferenceText,
		}
		if q.QuestionType == "identify_3d" {
			reviewItem.CorrectStructureSlug = q.StructureSlug
		} else {
			reviewItem.CorrectOptionIDs = correctOptIDs
		}
		reviewRows = append(reviewRows, reviewItem)
	}

	scorePct := 0.0
	if maxScore > 0 {
		scorePct = math.Round((float64(totalScore)/float64(maxScore))*10000) / 100
	}
	passed := scorePct >= float64(assessment.PassingScorePct)

	aID := assessment.ID
	var attempt models.QuizAttempt
	txErr := h.DB.Transaction(func(tx *gorm.DB) error {
		var priorCount int64
		if err := tx.Model(&models.QuizAttempt{}).
			Where("user_id = ? AND assessment_id = ?", userID, aID).
			Count(&priorCount).Error; err != nil {
			return err
		}

		attempt = models.QuizAttempt{
			UserID:         userID,
			QuizID:         aID,
			AssessmentID:   &aID,
			Score:          totalScore,
			MaxScore:       maxScore,
			TotalQuestions: len(assessment.Questions),
			ScorePercent:   scorePct,
			Passed:         passed,
			AttemptNumber:  int(priorCount) + 1,
			CompletedAt:    time.Now().UTC(),
		}
		if err := tx.Create(&attempt).Error; err != nil {
			return err
		}

		for i := range answerRows {
			answerRows[i].AttemptID = attempt.ID
		}
		if err := tx.Create(&answerRows).Error; err != nil {
			return err
		}
		return nil
	})
	if txErr != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist assessment attempt"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"data": gradedAttemptResponseDTO{
			ID:              attempt.ID,
			UserID:          attempt.UserID,
			AssessmentID:    assessment.ID,
			AssessmentSlug:  assessment.Slug,
			AssessmentTitle: assessment.Title,
			Score:           attempt.Score,
			MaxScore:        attempt.MaxScore,
			TotalQuestions:  attempt.TotalQuestions,
			ScorePercent:    attempt.ScorePercent,
			PassingScorePct: assessment.PassingScorePct,
			Passed:          attempt.Passed,
			AttemptNumber:   attempt.AttemptNumber,
			CompletedAt:     attempt.CompletedAt,
			Review:          reviewRows,
		},
	})
}

func gradeQuestionAnswer(
	q models.QuizQuestion,
	ans assessmentAnswerInput,
	validOptIDs map[uint]bool,
	correctOptIDs []uint,
) (bool, []uint, string, string) {
	switch q.QuestionType {
	case "multiple_choice", "true_false":
		selected := collectUniqueOptionIDs(ans.SelectedOptionID, ans.SelectedOptionIDs)
		if len(selected) != 1 {
			return false, nil, "", "Single-choice questions require exactly one selected option"
		}
		if !validOptIDs[selected[0]] {
			return false, nil, "", "Selected option does not belong to the specified question"
		}
		isCorrect := len(correctOptIDs) == 1 && selected[0] == correctOptIDs[0]
		return isCorrect, selected, "", ""

	case "multi_select":
		selected := collectUniqueOptionIDs(ans.SelectedOptionID, ans.SelectedOptionIDs)
		if len(selected) == 0 {
			return false, nil, "", "Multi-select questions require at least one selected option"
		}
		for _, id := range selected {
			if !validOptIDs[id] {
				return false, nil, "", "Selected option does not belong to the specified question"
			}
		}
		return uintSlicesEqual(selected, correctOptIDs), selected, "", ""

	case "identify_3d":
		slug := strings.ToLower(strings.TrimSpace(ans.SelectedStructureSlug))
		if slug == "" || len(slug) > 100 || !validStructureSlugRe.MatchString(slug) {
			return false, nil, "", "3D identification questions require a valid selected_structure_slug"
		}
		return slug == q.StructureSlug, nil, slug, ""

	default:
		return false, nil, "", "Unsupported question type"
	}
}

func collectUniqueOptionIDs(single *uint, list []uint) []uint {
	seen := make(map[uint]struct{}, len(list)+1)
	if single != nil && *single > 0 {
		seen[*single] = struct{}{}
	}
	for _, id := range list {
		if id > 0 {
			seen[id] = struct{}{}
		}
	}
	out := make([]uint, 0, len(seen))
	for id := range seen {
		out = append(out, id)
	}
	sort.Slice(out, func(i, j int) bool { return out[i] < out[j] })
	return out
}

func uintSlicesEqual(a, b []uint) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func (h *Handler) ListAssessmentAttempts(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	query := h.DB.Preload("Assessment").Where("user_id = ?", userID)
	if assessmentParam := strings.TrimSpace(c.Query("assessment_id")); assessmentParam != "" {
		if aID, err := strconv.ParseUint(assessmentParam, 10, 64); err == nil && aID > 0 {
			query = query.Where("assessment_id = ?", aID)
		}
	}

	var attempts []models.QuizAttempt
	if err := query.Order("completed_at DESC, id DESC").Find(&attempts).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to list assessment attempts"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": attempts})
}

func (h *Handler) GetAssessmentAttempt(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	attemptID, err := strconv.ParseUint(strings.TrimSpace(c.Param("attemptId")), 10, 64)
	if err != nil || attemptID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid attempt identifier"})
		return
	}

	var attempt models.QuizAttempt
	if err := h.DB.
		Preload("Assessment").
		Preload("Answers.Question.Options", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Where("id = ? AND user_id = ?", attemptID, userID).
		First(&attempt).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Assessment attempt not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to retrieve assessment attempt"})
		return
	}

	review := make([]gradedAnswerReviewDTO, 0, len(attempt.Answers))
	for _, ans := range attempt.Answers {
		var selectedIDs []uint
		if ans.SelectedOptionIDsJSON != "" {
			_ = json.Unmarshal([]byte(ans.SelectedOptionIDsJSON), &selectedIDs)
		}

		item := gradedAnswerReviewDTO{
			QuestionID:            ans.QuestionID,
			SelectedOptionIDs:     selectedIDs,
			SelectedStructureSlug: ans.SelectedStructureSlug,
			IsCorrect:             ans.IsCorrect,
			PointsEarned:          ans.PointsEarned,
			MaxPoints:             ans.MaxPoints,
		}
		if ans.Question != nil {
			item.Question = ans.Question.Question
			item.QuestionType = ans.Question.QuestionType
			item.Explanation = ans.Question.Explanation
			item.ReferenceText = ans.Question.ReferenceText
			if ans.Question.QuestionType == "identify_3d" {
				item.CorrectStructureSlug = ans.Question.StructureSlug
			} else {
				for _, opt := range ans.Question.Options {
					if opt.IsCorrect {
						item.CorrectOptionIDs = append(item.CorrectOptionIDs, opt.ID)
					}
				}
			}
		}
		review = append(review, item)
	}

	assessmentSlug := ""
	assessmentTitle := ""
	passingPct := 70
	var aID uint
	if attempt.AssessmentID != nil {
		aID = *attempt.AssessmentID
	}
	if attempt.Assessment != nil {
		assessmentSlug = attempt.Assessment.Slug
		assessmentTitle = attempt.Assessment.Title
		passingPct = attempt.Assessment.PassingScorePct
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gradedAttemptResponseDTO{
			ID:              attempt.ID,
			UserID:          attempt.UserID,
			AssessmentID:    aID,
			AssessmentSlug:  assessmentSlug,
			AssessmentTitle: assessmentTitle,
			Score:           attempt.Score,
			MaxScore:        attempt.MaxScore,
			TotalQuestions:  attempt.TotalQuestions,
			ScorePercent:    attempt.ScorePercent,
			PassingScorePct: passingPct,
			Passed:          attempt.Passed,
			AttemptNumber:   attempt.AttemptNumber,
			CompletedAt:     attempt.CompletedAt,
			Review:          review,
		},
	})
}
