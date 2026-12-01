package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"

	"anatomy-atlas/backend/internal/middleware"
	"anatomy-atlas/backend/internal/models"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	maxAssistantPayloadBytes = 16 * 1024
	maxAssistantMessageLen   = 1000
	minAssistantMessageLen   = 2
	maxAssistantHistoryRows  = 40
)

type assistantAskInput struct {
	Message              string `json:"message"`
	Language             string `json:"language,omitempty"`
	ContextStructureSlug string `json:"context_structure_slug,omitempty"`
}

type CitedStructureDTO struct {
	Slug       string `json:"slug"`
	Name       string `json:"name"`
	LatinName  string `json:"latin_name"`
	TA98Code   string `json:"ta98_code"`
	SystemSlug string `json:"system_slug,omitempty"`
	Has3DMesh  bool   `json:"has_3d_mesh"`
}

type CitedLessonDTO struct {
	ID       uint   `json:"id"`
	Title    string `json:"title"`
	PathSlug string `json:"path_slug,omitempty"`
}

type AssistantCitationsDTO struct {
	Structures []CitedStructureDTO `json:"structures"`
	Lessons    []CitedLessonDTO    `json:"lessons"`
	References []string            `json:"references"`
}

type AssistantTurnResponseDTO struct {
	UserMessage      AssistantMessageDTO   `json:"user_message"`
	AssistantMessage AssistantMessageDTO   `json:"assistant_message"`
	Mode             string                `json:"mode"`
	Grounded         bool                  `json:"grounded"`
	Refused          bool                  `json:"refused"`
	RefusalReason    string                `json:"refusal_reason,omitempty"`
	Disclaimer       string                `json:"disclaimer"`
	Citations        AssistantCitationsDTO `json:"citations"`
}

type AssistantMessageDTO struct {
	ID                   uint                  `json:"id"`
	Role                 string                `json:"role"`
	Content              string                `json:"content"`
	Language             string                `json:"language"`
	ContextStructureSlug string                `json:"context_structure_slug,omitempty"`
	Citations            AssistantCitationsDTO `json:"citations"`
	Refused              bool                  `json:"refused"`
	CreatedAt            time.Time             `json:"created_at"`
}

var clinicalSafetyPatterns = []string{
	"diagnose me",
	"diagnosis for me",
	"do i have",
	"am i having",
	"what disease do i",
	"what medication",
	"prescribe",
	"prescription",
	"dosage",
	"dose of",
	"how should i treat",
	"treat my",
	"cure my",
	"chest pain",
	"my symptoms",
	"heart attack right now",
	"stroke symptoms",
	"should i take",
	"diagnosis saya",
	"diagnosa saya",
	"apakah saya menderita",
	"apakah saya sakit",
	"obat untuk",
	"resep dokter",
	"dosis obat",
	"cara mengobati saya",
	"sakit dada saya",
	"nyeri dada saya",
	"gejala saya",
}

func isClinicalDiagnosisOrTreatmentRequest(msg string) bool {
	lower := strings.ToLower(strings.TrimSpace(msg))
	for _, pat := range clinicalSafetyPatterns {
		if strings.Contains(lower, pat) {
			return true
		}
	}
	return false
}

func assistantDisclaimer(lang string) string {
	if lang == "id" {
		return "Khusus edukasi anatomi — bukan diagnosis klinis, saran medis, atau pengganti konsultasi tenaga kesehatan profesional."
	}
	return "Educational anatomy study only — not clinical diagnosis, medical advice, or a substitute for a licensed healthcare professional."
}

func assistantClinicalRefusal(lang string) string {
	if lang == "id" {
		return "Saya tidak dapat memberikan diagnosis medis, menilai gejala pribadi, atau merekomendasikan obat maupun rencana pengobatan. Untuk keluhan atau keputusan medis, silakan berkonsultasi dengan dokter atau tenaga kesehatan berlisensi. Namun, saya dapat membantu menjelaskan struktur anatomi terverifikasi, lokasi, fungsi fisiologis, dan hubungan topografisnya untuk keperluan belajar."
	}
	return "I cannot provide personal medical diagnoses, evaluate symptoms, or recommend medications or treatment plans. For personal health concerns, please consult a licensed healthcare professional. However, I can gladly explain verified human anatomical structures, locations, functions, and spatial relationships for educational study."
}

var queryStopwords = map[string]struct{}{
	"what": {}, "where": {}, "which": {}, "how": {}, "does": {}, "is": {}, "are": {}, "the": {},
	"a": {}, "an": {}, "of": {}, "in": {}, "to": {}, "for": {}, "about": {}, "explain": {},
	"tell": {}, "me": {}, "describe": {}, "function": {}, "location": {}, "anatomy": {},
	"apa": {}, "dimana": {}, "di": {}, "mana": {}, "bagaimana": {}, "jelaskan": {}, "tentang": {},
	"fungsi": {}, "lokasi": {}, "anatomi": {}, "dari": {}, "dan": {}, "yang": {}, "adalah": {},
	"itu": {}, "ini": {}, "dengan": {}, "pada": {}, "ke": {}, "untuk": {}, "struktur": {},
	"gland": {}, "bone": {}, "bones": {}, "muscle": {}, "muscles": {}, "artery": {}, "arteries": {},
	"vein": {}, "veins": {}, "nerve": {}, "nerves": {}, "organ": {}, "organs": {}, "system": {},
	"kelenjar": {}, "tulang": {}, "otot": {}, "arteri": {}, "vena": {}, "saraf": {}, "pembuluh": {}, "sistem": {},
}

func extractSearchTerms(message string) []string {
	cleaned := strings.ToLower(message)
	replacer := strings.NewReplacer(
		"?", " ", "!", " ", ".", " ", ",", " ", ";", " ", ":", " ",
		"(", " ", ")", " ", "\"", " ", "'", " ", "/", " ", "\n", " ", "\t", " ",
	)
	cleaned = replacer.Replace(cleaned)
	raw := strings.Fields(cleaned)
	seen := make(map[string]struct{}, len(raw))
	var terms []string
	for _, tok := range raw {
		if len(tok) < 3 {
			continue
		}
		if _, stop := queryStopwords[tok]; stop {
			continue
		}
		if _, dup := seen[tok]; dup {
			continue
		}
		seen[tok] = struct{}{}
		terms = append(terms, tok)
		if len(terms) >= 8 {
			break
		}
	}
	return terms
}

type scoredStructure struct {
	structure models.AnatomicalStructure
	score     int
}

func (h *Handler) retrieveGroundedContext(
	message string,
	lang string,
	contextSlug string,
) ([]models.AnatomicalStructure, []CitedLessonDTO, []string) {
	terms := extractSearchTerms(message)
	lowerMsg := strings.ToLower(message)

	var allStructures []models.AnatomicalStructure
	h.DB.Preload("System").
		Preload("Details", func(db *gorm.DB) *gorm.DB {
			return db.Order("sort_order ASC, id ASC")
		}).
		Preload("RelatedStructures.TargetStructure").
		Find(&allStructures)

	idTranslations := h.loadTranslationMap("structure", "id")
	sysTranslations := h.loadTranslationMap("body_system", "id")

	var scored []scoredStructure
	for _, st := range allStructures {
		score := 0
		slugLower := strings.ToLower(st.Slug)
		nameLower := strings.ToLower(st.Name)
		latinLower := strings.ToLower(st.LatinName)
		ta98Lower := strings.ToLower(st.TA98Code)
		idTitleLower := strings.ToLower(idTranslations[st.Slug].Title)
		idDescLower := strings.ToLower(idTranslations[st.Slug].Description)
		sysNameLower := ""
		sysIDLower := ""
		if st.System != nil {
			sysNameLower = strings.ToLower(st.System.Name)
			sysIDLower = strings.ToLower(sysTranslations[st.System.Slug].Title)
		}

		// Exact phrase / identifier boosts
		if contextSlug != "" && slugLower == strings.ToLower(contextSlug) {
			score += 8
		}
		if strings.Contains(lowerMsg, nameLower) && len(nameLower) >= 4 {
			score += 12
		}
		if idTitleLower != "" && strings.Contains(lowerMsg, idTitleLower) && len(idTitleLower) >= 4 {
			score += 12
		}
		if strings.Contains(lowerMsg, latinLower) && len(latinLower) >= 4 {
			score += 12
		}
		if ta98Lower != "" && strings.Contains(lowerMsg, ta98Lower) {
			score += 15
		}

		// Token-level scoring across EN, ID, Latin, TA98, region, and description
		for _, term := range terms {
			if strings.Contains(nameLower, term) || strings.Contains(slugLower, term) {
				score += 6
			}
			if idTitleLower != "" && strings.Contains(idTitleLower, term) {
				score += 6
			}
			if strings.Contains(latinLower, term) {
				score += 5
			}
			if strings.Contains(strings.ToLower(st.Region), term) {
				score += 3
			}
			if strings.Contains(strings.ToLower(st.Description), term) ||
				strings.Contains(strings.ToLower(st.PrimaryFunction), term) ||
				(idDescLower != "" && strings.Contains(idDescLower, term)) {
				score += 2
			}
			if (sysNameLower != "" && strings.Contains(sysNameLower, term)) ||
				(sysIDLower != "" && strings.Contains(sysIDLower, term)) {
				score += 2
			}
		}

		if score >= 5 {
			scored = append(scored, scoredStructure{structure: st, score: score})
		}
	}

	sort.Slice(scored, func(i, j int) bool {
		if scored[i].score != scored[j].score {
			return scored[i].score > scored[j].score
		}
		return scored[i].structure.ID < scored[j].structure.ID
	})

	limit := 3
	if len(scored) < limit {
		limit = len(scored)
	}
	matched := make([]models.AnatomicalStructure, 0, limit)
	matchedIDs := make([]uint, 0, limit)
	for i := 0; i < limit; i++ {
		matched = append(matched, scored[i].structure)
		matchedIDs = append(matchedIDs, scored[i].structure.ID)
	}

	if lang == "id" {
		h.overlayStructures(matched, "id")
	}

	// Retrieve related curriculum lessons linked to matched structures
	var citedLessons []CitedLessonDTO
	if len(matchedIDs) > 0 {
		var links []models.LessonStructure
		h.DB.Where("structure_id IN ?", matchedIDs).Limit(6).Find(&links)
		lessonIDSet := make(map[uint]struct{})
		var lessonIDs []uint
		for _, lk := range links {
			if _, ok := lessonIDSet[lk.LessonID]; !ok {
				lessonIDSet[lk.LessonID] = struct{}{}
				lessonIDs = append(lessonIDs, lk.LessonID)
			}
		}
		if len(lessonIDs) > 0 {
			var lessons []models.Lesson
			h.DB.Where("id IN ?", lessonIDs).Limit(3).Find(&lessons)
			pathMap := make(map[uint]string)
			var paths []models.LearningPath
			h.DB.Find(&paths)
			for _, p := range paths {
				pathMap[p.ID] = p.Slug
			}
			for _, ls := range lessons {
				citedLessons = append(citedLessons, CitedLessonDTO{
					ID:       ls.ID,
					Title:    ls.Title,
					PathSlug: pathMap[ls.LearningPathID],
				})
			}
		}
	}

	// Collect traceable references from matched structures
	refSet := make(map[string]struct{})
	var refs []string
	addRef := func(r string) {
		r = strings.TrimSpace(r)
		if r == "" {
			return
		}
		if _, ok := refSet[r]; !ok {
			refSet[r] = struct{}{}
			refs = append(refs, r)
		}
	}
	for _, st := range matched {
		if st.TA98Code != "" {
			addRef(fmt.Sprintf("Terminologia Anatomica (TA98: %s — %s)", st.TA98Code, st.LatinName))
		}
		for _, d := range st.Details {
			if d.DetailType == "references" && d.Content != "" {
				addRef(d.Content)
			}
		}
	}
	if len(matched) > 0 && len(refs) == 0 {
		addRef("Terminologia Anatomica (TA98); BodyParts3D v4.0 (DBCLS, CC BY 4.0)")
	}

	return matched, citedLessons, refs
}

func synthesizeDeterministicAnswer(
	matched []models.AnatomicalStructure,
	lessons []CitedLessonDTO,
	lang string,
) string {
	var b strings.Builder
	primary := matched[0]

	if lang == "id" {
		b.WriteString(fmt.Sprintf("**%s** (*%s*, TA98: `%s`)\n\n", primary.Name, primary.LatinName, primary.TA98Code))
		b.WriteString(primary.Description)
		if primary.Location != "" {
			b.WriteString(fmt.Sprintf("\n\n**Lokasi Anatomi:** %s", primary.Location))
		}
		if primary.PrimaryFunction != "" {
			b.WriteString(fmt.Sprintf("\n\n**Fungsi Utama:** %s", primary.PrimaryFunction))
		}
		if len(primary.RelatedStructures) > 0 {
			var relNames []string
			for _, rel := range primary.RelatedStructures {
				if rel.TargetStructure != nil {
					relNames = append(relNames, fmt.Sprintf("%s (*%s*)", rel.TargetStructure.Name, rel.TargetStructure.LatinName))
				}
				if len(relNames) >= 3 {
					break
				}
			}
			if len(relNames) > 0 {
				b.WriteString(fmt.Sprintf("\n\n**Struktur Terkait:** %s.", strings.Join(relNames, ", ")))
			}
		}
		if len(matched) > 1 {
			var others []string
			for _, st := range matched[1:] {
				others = append(others, fmt.Sprintf("%s (*%s*, TA98: `%s`)", st.Name, st.LatinName, st.TA98Code))
			}
			b.WriteString(fmt.Sprintf("\n\n**Struktur Relevan Lainnya:** %s.", strings.Join(others, "; ")))
		}
		if len(lessons) > 0 {
			b.WriteString(fmt.Sprintf("\n\n**Rekomendasi Pelajaran:** %s.", lessons[0].Title))
		}
		return b.String()
	}

	b.WriteString(fmt.Sprintf("**%s** (*%s*, TA98: `%s`)\n\n", primary.Name, primary.LatinName, primary.TA98Code))
	b.WriteString(primary.Description)
	if primary.Location != "" {
		b.WriteString(fmt.Sprintf("\n\n**Anatomical Location:** %s", primary.Location))
	}
	if primary.PrimaryFunction != "" {
		b.WriteString(fmt.Sprintf("\n\n**Primary Function:** %s", primary.PrimaryFunction))
	}
	if len(primary.RelatedStructures) > 0 {
		var relNames []string
		for _, rel := range primary.RelatedStructures {
			if rel.TargetStructure != nil {
				relNames = append(relNames, fmt.Sprintf("%s (*%s*)", rel.TargetStructure.Name, rel.TargetStructure.LatinName))
			}
			if len(relNames) >= 3 {
				break
			}
		}
		if len(relNames) > 0 {
			b.WriteString(fmt.Sprintf("\n\n**Related Structures:** %s.", strings.Join(relNames, ", ")))
		}
	}
	if len(matched) > 1 {
		var others []string
		for _, st := range matched[1:] {
			others = append(others, fmt.Sprintf("%s (*%s*, TA98: `%s`)", st.Name, st.LatinName, st.TA98Code))
		}
		b.WriteString(fmt.Sprintf("\n\n**Additional Relevant Structures:** %s.", strings.Join(others, "; ")))
	}
	if len(lessons) > 0 {
		b.WriteString(fmt.Sprintf("\n\n**Related Curriculum Lesson:** %s.", lessons[0].Title))
	}
	return b.String()
}

func (h *Handler) synthesizeWithLLM(
	ctx context.Context,
	userQuestion string,
	lang string,
	matched []models.AnatomicalStructure,
) (string, error) {
	if h.Config.AIProviderAPIKey == "" || h.Config.AIProviderBaseURL == "" {
		return "", fmt.Errorf("llm provider not configured")
	}

	var contextBuilder strings.Builder
	for _, st := range matched {
		contextBuilder.WriteString(fmt.Sprintf(
			"- Slug: %s | Name: %s | Latin: %s | TA98: %s | Region: %s | Description: %s | Location: %s | Function: %s\n",
			st.Slug, st.Name, st.LatinName, st.TA98Code, st.Region, st.Description, st.Location, st.PrimaryFunction,
		))
	}

	langInstruction := "Respond concisely in English."
	if lang == "id" {
		langInstruction = "Respond concisely in Indonesian (Bahasa Indonesia) while preserving Latin anatomical names and TA98 codes."
	}

	systemPrompt := "You are the Anatomy Atlas Educational Assistant. Answer ONLY using the verified anatomical records provided below. Never invent structures, TA98 codes, or clinical diagnoses. Always preserve Latin names and TA98 codes. " + langInstruction

	reqPayload := map[string]any{
		"model": h.Config.AIProviderModel,
		"messages": []map[string]string{
			{"role": "system", "content": systemPrompt},
			{"role": "user", "content": "Verified Anatomy Context:\n" + contextBuilder.String() + "\nQuestion: " + userQuestion},
		},
		"temperature": 0.2,
		"max_tokens":  450,
	}
	rawBody, err := json.Marshal(reqPayload)
	if err != nil {
		return "", err
	}

	reqCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	httpReq, err := http.NewRequestWithContext(reqCtx, http.MethodPost, h.Config.AIProviderBaseURL, bytes.NewReader(rawBody))
	if err != nil {
		return "", err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+h.Config.AIProviderAPIKey)

	resp, err := http.DefaultClient.Do(httpReq)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("provider returned status %d", resp.StatusCode)
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 256*1024)).Decode(&parsed); err != nil {
		return "", err
	}
	if len(parsed.Choices) == 0 || strings.TrimSpace(parsed.Choices[0].Message.Content) == "" {
		return "", fmt.Errorf("empty llm completion")
	}
	return strings.TrimSpace(parsed.Choices[0].Message.Content), nil
}

func (h *Handler) AssistantStatus(c *gin.Context) {
	var structureCount int64
	h.DB.Model(&models.AnatomicalStructure{}).Where("has_3d_mesh = ?", true).Count(&structureCount)

	mode := "grounded_rag_local"
	if h.Config.AIProviderAPIKey != "" && h.Config.AIProviderBaseURL != "" {
		mode = "grounded_rag_llm"
	}

	c.JSON(http.StatusOK, gin.H{
		"available":            true,
		"mode":                 mode,
		"supported_languages":  []string{"en", "id"},
		"verified_structures":  structureCount,
		"educational_only":     true,
		"rate_limit_per_min":   15,
	})
}

func (h *Handler) AskAssistant(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)

	var input assistantAskInput
	dec := json.NewDecoder(io.LimitReader(c.Request.Body, maxAssistantPayloadBytes))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid assistant request payload"})
		return
	}

	msg := strings.TrimSpace(input.Message)
	if len(msg) < minAssistantMessageLen || len(msg) > maxAssistantMessageLen {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Message must be between 2 and 1000 characters"})
		return
	}

	lang := resolveRequestLanguage(c)
	if strings.TrimSpace(input.Language) != "" {
		if !isValidLanguage(input.Language) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "language must be 'en' or 'id'"})
			return
		}
		lang = strings.ToLower(strings.TrimSpace(input.Language))
	}

	contextSlug := strings.TrimSpace(input.ContextStructureSlug)
	if contextSlug != "" && !validStructureSlugRe.MatchString(contextSlug) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid context_structure_slug format"})
		return
	}

	citations := AssistantCitationsDTO{
		Structures: []CitedStructureDTO{},
		Lessons:    []CitedLessonDTO{},
		References: []string{},
	}

	mode := "grounded_rag_local"
	grounded := false
	refused := false
	refusalReason := ""
	var answerText string

	if isClinicalDiagnosisOrTreatmentRequest(msg) {
		refused = true
		refusalReason = "clinical_diagnosis_or_treatment"
		answerText = assistantClinicalRefusal(lang)
	} else {
		matched, citedLessons, refs := h.retrieveGroundedContext(msg, lang, contextSlug)
		if len(matched) == 0 {
			grounded = false
			if lang == "id" {
				answerText = "Pertanyaan tersebut belum cocok dengan struktur terverifikasi dalam katalog Anatomy Atlas (78 struktur BodyParts3D & HuBMAP HRA TA98). Untuk mencegah informasi yang tidak akurat, silakan tanyakan struktur anatomi terverifikasi seperti jantung (Cor), aorta, hati (Hepar), rahim (Uterus), ovarium, pelvis renalis, tulang paha (Femur), atau otak (Encephalon)."
			} else {
				answerText = "That question does not match a verified record in the active Anatomy Atlas catalog (78 BodyParts3D & HuBMAP HRA TA98 structures). To avoid fabricating unverified anatomy, please ask about a verified structure such as the heart (Cor), aorta, liver (Hepar), uterus, ovaries, renal pelvis, femur, or brain (Encephalon)."
			}
		} else {
			grounded = true
			for _, st := range matched {
				sysSlug := ""
				if st.System != nil {
					sysSlug = st.System.Slug
				}
				citations.Structures = append(citations.Structures, CitedStructureDTO{
					Slug:       st.Slug,
					Name:       st.Name,
					LatinName:  st.LatinName,
					TA98Code:   st.TA98Code,
					SystemSlug: sysSlug,
					Has3DMesh:  st.Has3DMesh,
				})
			}
			citations.Lessons = citedLessons
			citations.References = refs

			if llmAnswer, err := h.synthesizeWithLLM(c.Request.Context(), msg, lang, matched); err == nil {
				answerText = llmAnswer
				mode = "grounded_rag_llm"
			} else {
				answerText = synthesizeDeterministicAnswer(matched, citedLessons, lang)
				mode = "grounded_rag_local"
			}
		}
	}

	citationsRaw, _ := json.Marshal(citations)

	userRow := models.AssistantMessage{
		UserID:               userID,
		Role:                 "user",
		Content:              msg,
		Language:             lang,
		ContextStructureSlug: contextSlug,
	}
	assistantRow := models.AssistantMessage{
		UserID:               userID,
		Role:                 "assistant",
		Content:              answerText,
		Language:             lang,
		ContextStructureSlug: contextSlug,
		CitationsJSON:        string(citationsRaw),
		Refused:              refused,
	}

	if err := h.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&userRow).Error; err != nil {
			return err
		}
		return tx.Create(&assistantRow).Error
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist conversation turn"})
		return
	}

	c.JSON(http.StatusOK, AssistantTurnResponseDTO{
		UserMessage:      toAssistantMessageDTO(userRow),
		AssistantMessage: toAssistantMessageDTO(assistantRow),
		Mode:             mode,
		Grounded:         grounded,
		Refused:          refused,
		RefusalReason:    refusalReason,
		Disclaimer:       assistantDisclaimer(lang),
		Citations:        citations,
	})
}

func (h *Handler) ListAssistantHistory(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	var rows []models.AssistantMessage
	if err := h.DB.Where("user_id = ?", userID).
		Order("id ASC").
		Limit(maxAssistantHistoryRows).
		Find(&rows).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load assistant history"})
		return
	}

	items := make([]AssistantMessageDTO, 0, len(rows))
	for _, r := range rows {
		items = append(items, toAssistantMessageDTO(r))
	}
	c.JSON(http.StatusOK, gin.H{"data": items})
}

func (h *Handler) ClearAssistantHistory(c *gin.Context) {
	userID := c.GetUint(middleware.ContextUserIDKey)
	if err := h.DB.Where("user_id = ?", userID).Delete(&models.AssistantMessage{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to clear assistant history"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"cleared": true})
}

func toAssistantMessageDTO(row models.AssistantMessage) AssistantMessageDTO {
	citations := AssistantCitationsDTO{
		Structures: []CitedStructureDTO{},
		Lessons:    []CitedLessonDTO{},
		References: []string{},
	}
	if row.CitationsJSON != "" {
		_ = json.Unmarshal([]byte(row.CitationsJSON), &citations)
	}
	return AssistantMessageDTO{
		ID:                   row.ID,
		Role:                 row.Role,
		Content:              row.Content,
		Language:             row.Language,
		ContextStructureSlug: row.ContextStructureSlug,
		Citations:            citations,
		Refused:              row.Refused,
		CreatedAt:            row.CreatedAt,
	}
}
