package database

import (
	"fmt"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
)

type flashcardDeckSeed struct {
	Slug            string
	Title           string
	Description     string
	PathSlug        string
	DifficultyLevel string
	SortOrder       int
	CardType        string
	StructureSlugs  []string
}

// seedPhase3FlashcardsTx idempotently upserts 4 curriculum-aligned flashcard decks
// and 35 cards covering every verified 3D BodyParts3D structure (0 unsupported structures).
func seedPhase3FlashcardsTx(tx *gorm.DB) error {
	var structures []models.AnatomicalStructure
	if err := tx.Find(&structures).Error; err != nil {
		return fmt.Errorf("load anatomical structures for flashcard seed: %w", err)
	}
	structBySlug := make(map[string]models.AnatomicalStructure, len(structures))
	for _, st := range structures {
		structBySlug[st.Slug] = st
	}

	var paths []models.LearningPath
	if err := tx.Find(&paths).Error; err != nil {
		return fmt.Errorf("load learning paths for flashcard seed: %w", err)
	}
	pathBySlug := make(map[string]models.LearningPath, len(paths))
	for _, p := range paths {
		pathBySlug[p.Slug] = p
	}

	deckSeeds := []flashcardDeckSeed{
		{
			Slug:            "osteology-ta98-nomenclature",
			Title:           "Osteology & TA98 Nomenclature",
			Description:     "Master all 14 verified axial and appendicular skeletal structures, Latin terms, TA98 codes, and functional roles.",
			PathSlug:        "skeletal-foundations",
			DifficultyLevel: "beginner",
			SortOrder:       1,
			CardType:        "osteology",
			StructureSlugs: []string{
				"skull", "cervical-spine", "thoracic-spine", "lumbar-spine",
				"sternum", "rib-cage", "clavicle", "scapula",
				"humerus", "radius-ulna", "pelvis", "femur", "patella", "tibia-fibula",
			},
		},
		{
			Slug:            "muscular-actions-innervation",
			Title:           "Muscular Actions & Compartments",
			Description:     "Review all 11 major skeletal muscle groups across upper limb, trunk wall, back, and lower limb mechanics.",
			PathSlug:        "muscular-mechanics",
			DifficultyLevel: "intermediate",
			SortOrder:       2,
			CardType:        "myology",
			StructureSlugs: []string{
				"pectoralis-major", "deltoid", "biceps-brachii", "triceps-brachii",
				"rectus-abdominis", "external-oblique", "trapezius", "latissimus-dorsi",
				"gluteus-maximus", "quadriceps-femoris", "gastrocnemius",
			},
		},
		{
			Slug:            "thoracic-cranial-viscera",
			Title:           "Thoracic & Cranial Viscera",
			Description:     "Consolidate cardiopulmonary mediastinal relations, conducting airways, and central nervous protection.",
			PathSlug:        "cardiopulmonary-neuro",
			DifficultyLevel: "intermediate",
			SortOrder:       3,
			CardType:        "topography",
			StructureSlugs:  []string{"heart", "trachea", "lungs", "brain"},
		},
		{
			Slug:            "abdominopelvic-lymphoid-organs",
			Title:           "Abdominopelvic & Lymphoid Organs",
			Description:     "Recall upper abdominal quadrants, retroperitoneal urinary viscera, and splenic lymphoid topography.",
			PathSlug:        "visceral-topography",
			DifficultyLevel: "advanced",
			SortOrder:       4,
			CardType:        "visceral",
			StructureSlugs:  []string{"liver", "stomach", "pancreas", "kidneys", "urinary-bladder", "spleen"},
		},
	}

	for _, dSeed := range deckSeeds {
		var pathIDPtr *uint
		if p, ok := pathBySlug[dSeed.PathSlug]; ok {
			pid := p.ID
			pathIDPtr = &pid
		}

		var deck models.FlashcardDeck
		err := tx.Where("slug = ?", dSeed.Slug).First(&deck).Error
		if err != nil {
			if err != gorm.ErrRecordNotFound {
				return fmt.Errorf("lookup flashcard deck %s: %w", dSeed.Slug, err)
			}
			deck = models.FlashcardDeck{
				Slug:            dSeed.Slug,
				Title:           dSeed.Title,
				Description:     dSeed.Description,
				LearningPathID:  pathIDPtr,
				DifficultyLevel: dSeed.DifficultyLevel,
				SortOrder:       dSeed.SortOrder,
			}
			if err := tx.Create(&deck).Error; err != nil {
				return fmt.Errorf("create flashcard deck %s: %w", dSeed.Slug, err)
			}
		} else {
			deck.Title = dSeed.Title
			deck.Description = dSeed.Description
			deck.LearningPathID = pathIDPtr
			deck.DifficultyLevel = dSeed.DifficultyLevel
			deck.SortOrder = dSeed.SortOrder
			if err := tx.Save(&deck).Error; err != nil {
				return fmt.Errorf("update flashcard deck %s: %w", dSeed.Slug, err)
			}
		}

		for idx, stSlug := range dSeed.StructureSlugs {
			st, ok := structBySlug[stSlug]
			if !ok || !st.Has3DMesh {
				return fmt.Errorf("flashcard deck %s references unverified structure %q", dSeed.Slug, stSlug)
			}

			cardSlug := fmt.Sprintf("fc-%s", st.Slug)
			prompt := fmt.Sprintf("Identify the Latin name, anatomical location, and primary function of the %s.", st.Name)
			answer := fmt.Sprintf("%s (%s, TA98 %s) — Location: %s Primary Function: %s",
				st.Name, st.LatinName, st.TA98Code, st.Location, st.PrimaryFunction)
			hint := fmt.Sprintf("Region: %s • TA98: %s", st.Region, st.TA98Code)
			stID := st.ID

			var card models.Flashcard
			err := tx.Where("slug = ?", cardSlug).First(&card).Error
			if err != nil {
				if err != gorm.ErrRecordNotFound {
					return fmt.Errorf("lookup flashcard %s: %w", cardSlug, err)
				}
				card = models.Flashcard{
					DeckID:      deck.ID,
					Slug:        cardSlug,
					StructureID: &stID,
					Prompt:      prompt,
					Answer:      answer,
					Hint:        hint,
					CardType:    dSeed.CardType,
					SortOrder:   idx + 1,
				}
				if err := tx.Create(&card).Error; err != nil {
					return fmt.Errorf("create flashcard %s: %w", cardSlug, err)
				}
			} else {
				card.DeckID = deck.ID
				card.StructureID = &stID
				card.Prompt = prompt
				card.Answer = answer
				card.Hint = hint
				card.CardType = dSeed.CardType
				card.SortOrder = idx + 1
				if err := tx.Save(&card).Error; err != nil {
					return fmt.Errorf("update flashcard %s: %w", cardSlug, err)
				}
			}
		}
	}

	return nil
}
