package database

import (
	"fmt"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
)

type assessmentOptionSeed struct {
	Text      string
	IsCorrect bool
}

type assessmentQuestionSeed struct {
	Slug            string
	SystemSlug      string
	StructureSlug   string
	Question        string
	QuestionType    string // multiple_choice | true_false | multi_select | identify_3d
	DifficultyLevel string
	Points          int
	SortOrder       int
	Explanation     string
	ReferenceText   string
	Options         []assessmentOptionSeed
}

type assessmentSeed struct {
	Slug            string
	Title           string
	Description     string
	PathSlug        string
	DifficultyLevel string
	PassingScorePct int
	SortOrder       int
	Questions       []assessmentQuestionSeed
}

// seedPhase3AssessmentsTx idempotently upserts 4 curriculum assessments and 24 questions
// across multiple_choice, true_false, multi_select, and identify_3d types referencing only
// verified 3D BodyParts3D structures.
func seedPhase3AssessmentsTx(tx *gorm.DB) error {
	var systems []models.BodySystem
	if err := tx.Find(&systems).Error; err != nil {
		return fmt.Errorf("load systems for assessment seed: %w", err)
	}
	sysBySlug := make(map[string]models.BodySystem, len(systems))
	for _, s := range systems {
		sysBySlug[s.Slug] = s
	}

	var structures []models.AnatomicalStructure
	if err := tx.Find(&structures).Error; err != nil {
		return fmt.Errorf("load structures for assessment seed: %w", err)
	}
	structBySlug := make(map[string]models.AnatomicalStructure, len(structures))
	for _, st := range structures {
		structBySlug[st.Slug] = st
	}

	var paths []models.LearningPath
	if err := tx.Find(&paths).Error; err != nil {
		return fmt.Errorf("load learning paths for assessment seed: %w", err)
	}
	pathBySlug := make(map[string]models.LearningPath, len(paths))
	for _, p := range paths {
		pathBySlug[p.Slug] = p
	}

	seeds := getPhase3AssessmentSeeds()

	for _, aSeed := range seeds {
		var pathIDPtr *uint
		if p, ok := pathBySlug[aSeed.PathSlug]; ok {
			pid := p.ID
			pathIDPtr = &pid
		}

		var assessment models.Assessment
		err := tx.Where("slug = ?", aSeed.Slug).First(&assessment).Error
		if err != nil {
			if err != gorm.ErrRecordNotFound {
				return fmt.Errorf("lookup assessment %s: %w", aSeed.Slug, err)
			}
			assessment = models.Assessment{
				Slug:            aSeed.Slug,
				Title:           aSeed.Title,
				Description:     aSeed.Description,
				LearningPathID:  pathIDPtr,
				DifficultyLevel: aSeed.DifficultyLevel,
				PassingScorePct: aSeed.PassingScorePct,
				SortOrder:       aSeed.SortOrder,
			}
			if err := tx.Create(&assessment).Error; err != nil {
				return fmt.Errorf("create assessment %s: %w", aSeed.Slug, err)
			}
		} else {
			assessment.Title = aSeed.Title
			assessment.Description = aSeed.Description
			assessment.LearningPathID = pathIDPtr
			assessment.DifficultyLevel = aSeed.DifficultyLevel
			assessment.PassingScorePct = aSeed.PassingScorePct
			assessment.SortOrder = aSeed.SortOrder
			if err := tx.Save(&assessment).Error; err != nil {
				return fmt.Errorf("update assessment %s: %w", aSeed.Slug, err)
			}
		}

		for _, qSeed := range aSeed.Questions {
			sys, ok := sysBySlug[qSeed.SystemSlug]
			if !ok {
				return fmt.Errorf("assessment %s question %s references unknown system %q", aSeed.Slug, qSeed.Slug, qSeed.SystemSlug)
			}
			st, ok := structBySlug[qSeed.StructureSlug]
			if !ok || !st.Has3DMesh {
				return fmt.Errorf("assessment %s question %s references unverified structure %q", aSeed.Slug, qSeed.Slug, qSeed.StructureSlug)
			}

			aID := assessment.ID
			qSlug := qSeed.Slug
			points := qSeed.Points
			if points <= 0 {
				points = 1
			}

			var question models.QuizQuestion
			err := tx.Where("slug = ?", qSlug).First(&question).Error
			if err != nil {
				if err != gorm.ErrRecordNotFound {
					return fmt.Errorf("lookup question %s: %w", qSlug, err)
				}
				question = models.QuizQuestion{
					AssessmentID:    &aID,
					Slug:            &qSlug,
					CategoryID:      sys.ID,
					StructureSlug:   st.Slug,
					Question:        qSeed.Question,
					QuestionType:    qSeed.QuestionType,
					DifficultyLevel: qSeed.DifficultyLevel,
					Points:          points,
					SortOrder:       qSeed.SortOrder,
					Explanation:     qSeed.Explanation,
					ReferenceText:   qSeed.ReferenceText,
				}
				if err := tx.Create(&question).Error; err != nil {
					return fmt.Errorf("create question %s: %w", qSlug, err)
				}
			} else {
				question.AssessmentID = &aID
				question.CategoryID = sys.ID
				question.StructureSlug = st.Slug
				question.Question = qSeed.Question
				question.QuestionType = qSeed.QuestionType
				question.DifficultyLevel = qSeed.DifficultyLevel
				question.Points = points
				question.SortOrder = qSeed.SortOrder
				question.Explanation = qSeed.Explanation
				question.ReferenceText = qSeed.ReferenceText
				if err := tx.Save(&question).Error; err != nil {
					return fmt.Errorf("update question %s: %w", qSlug, err)
				}
			}

			if err := upsertQuestionOptionsTx(tx, question.ID, qSeed.Options); err != nil {
				return fmt.Errorf("upsert options for %s: %w", qSlug, err)
			}
		}
	}

	return nil
}

func upsertQuestionOptionsTx(tx *gorm.DB, questionID uint, seeds []assessmentOptionSeed) error {
	var existing []models.QuizOption
	if err := tx.Where("question_id = ?", questionID).Order("sort_order ASC, id ASC").Find(&existing).Error; err != nil {
		return err
	}

	for idx, optSeed := range seeds {
		sortOrder := idx + 1
		if idx < len(existing) {
			opt := existing[idx]
			opt.OptionText = optSeed.Text
			opt.IsCorrect = optSeed.IsCorrect
			opt.SortOrder = sortOrder
			if err := tx.Save(&opt).Error; err != nil {
				return err
			}
		} else {
			opt := models.QuizOption{
				QuestionID: questionID,
				OptionText: optSeed.Text,
				IsCorrect:  optSeed.IsCorrect,
				SortOrder:  sortOrder,
			}
			if err := tx.Create(&opt).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func getPhase3AssessmentSeeds() []assessmentSeed {
	return []assessmentSeed{
		{
			Slug:            "skeletal-landmarks-check",
			Title:           "Skeletal Landmarks Check",
			Description:     "Verify axial and appendicular osteology across cranial, vertebral, thoracic, pelvic, and limb bones.",
			PathSlug:        "skeletal-foundations",
			DifficultyLevel: "beginner",
			PassingScorePct: 70,
			SortOrder:       1,
			Questions: []assessmentQuestionSeed{
				{
					Slug:            "skel-q1-cranial-vault",
					SystemSlug:      "skeletal",
					StructureSlug:   "skull",
					Question:        "Which skeletal structure houses and protects the encephalon while providing rigid attachment for masticatory muscles?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "beginner",
					Points:          1,
					SortOrder:       1,
					Explanation:     "The skull (Cranium, TA98 A02.1.00.001) forms the neurocranium protecting the brain and the viscerocranium supporting facial structures.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.; TA98 A02.1.00.001",
					Options: []assessmentOptionSeed{
						{Text: "Skull (Cranium)", IsCorrect: true},
						{Text: "Sternum", IsCorrect: false},
						{Text: "Scapula", IsCorrect: false},
						{Text: "Pelvis", IsCorrect: false},
					},
				},
				{
					Slug:            "skel-q2-cervical-true-false",
					SystemSlug:      "skeletal",
					StructureSlug:   "cervical-spine",
					Question:        "True or False: The cervical spine (Vertebrae cervicales) is the superior-most vertebral segment connecting the skull to the thoracic spine.",
					QuestionType:    "true_false",
					DifficultyLevel: "beginner",
					Points:          1,
					SortOrder:       2,
					Explanation:     "True. Seven cervical vertebrae (C1-C7) form the superior vertebral column supporting cranial mobility.",
					ReferenceText:   "TA98 A02.2.02.001",
					Options: []assessmentOptionSeed{
						{Text: "True", IsCorrect: true},
						{Text: "False", IsCorrect: false},
					},
				},
				{
					Slug:            "skel-q3-pectoral-girdle-multiselect",
					SystemSlug:      "skeletal",
					StructureSlug:   "clavicle",
					Question:        "Select all bones that directly form the pectoral (shoulder) girdle.",
					QuestionType:    "multi_select",
					DifficultyLevel: "beginner",
					Points:          2,
					SortOrder:       3,
					Explanation:     "The pectoral girdle consists of the clavicle anteriorly and the scapula posteriorly; the sternum is axial and the femur is in the lower limb.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.",
					Options: []assessmentOptionSeed{
						{Text: "Clavicle (Clavicula)", IsCorrect: true},
						{Text: "Scapula", IsCorrect: true},
						{Text: "Sternum", IsCorrect: false},
						{Text: "Femur", IsCorrect: false},
					},
				},
				{
					Slug:            "skel-q4-identify-femur-3d",
					SystemSlug:      "skeletal",
					StructureSlug:   "femur",
					Question:        "Identify in 3D: Select the longest and strongest bone of the human body extending from the hip joint to the knee.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "beginner",
					Points:          2,
					SortOrder:       4,
					Explanation:     "The femur (TA98 A02.5.04.001) transmits axial load from the pelvic acetabulum to the knee joint.",
					ReferenceText:   "TA98 A02.5.04.001",
				},
				{
					Slug:            "skel-q5-patella-function",
					SystemSlug:      "skeletal",
					StructureSlug:   "patella",
					Question:        "What is the primary biomechanical role of the patella?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "beginner",
					Points:          1,
					SortOrder:       5,
					Explanation:     "As the largest sesamoid bone, the patella increases the lever arm of the quadriceps femoris tendon across the anterior knee.",
					ReferenceText:   "TA98 A02.5.05.001",
					Options: []assessmentOptionSeed{
						{Text: "Increases mechanical leverage of the quadriceps femoris during knee extension", IsCorrect: true},
						{Text: "Protects the posterior spinal cord", IsCorrect: false},
						{Text: "Articulates directly with the clavicle", IsCorrect: false},
						{Text: "Forms the posterior wall of the thoracic cage", IsCorrect: false},
					},
				},
				{
					Slug:            "skel-q6-identify-rib-cage-3d",
					SystemSlug:      "skeletal",
					StructureSlug:   "rib-cage",
					Question:        "Identify in 3D: Select the osteocartilaginous cage enclosing the heart and lungs.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "beginner",
					Points:          2,
					SortOrder:       6,
					Explanation:     "The rib cage (Cavea thoracis) protects cardiopulmonary organs and assists ventilatory mechanics.",
					ReferenceText:   "TA98 A02.3.04.001",
				},
			},
		},
		{
			Slug:            "muscular-mechanics-check",
			Title:           "Muscular Origins, Actions & Compartments",
			Description:     "Assess shoulder, brachial, trunk, gluteal, and lower-limb muscle actions and anatomical relationships.",
			PathSlug:        "muscular-mechanics",
			DifficultyLevel: "intermediate",
			PassingScorePct: 70,
			SortOrder:       2,
			Questions: []assessmentQuestionSeed{
				{
					Slug:            "musc-q1-biceps-action",
					SystemSlug:      "muscular",
					StructureSlug:   "biceps-brachii",
					Question:        "Which actions are primarily produced by the biceps brachii at the elbow and radioulnar joints?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       1,
					Explanation:     "The biceps brachii is a powerful forearm supinator and elbow flexor innervated by the musculocutaneous nerve.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.; TA98 A04.6.02.013",
					Options: []assessmentOptionSeed{
						{Text: "Forearm supination and elbow flexion", IsCorrect: true},
						{Text: "Elbow extension and wrist abduction", IsCorrect: false},
						{Text: "Knee extension and hip adduction", IsCorrect: false},
						{Text: "Ankle plantarflexion", IsCorrect: false},
					},
				},
				{
					Slug:            "musc-q2-triceps-true-false",
					SystemSlug:      "muscular",
					StructureSlug:   "triceps-brachii",
					Question:        "True or False: The triceps brachii occupies the anterior compartment of the arm and flexes the elbow.",
					QuestionType:    "true_false",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       2,
					Explanation:     "False. The triceps brachii occupies the posterior brachial compartment and is the primary extensor of the elbow.",
					ReferenceText:   "TA98 A04.6.02.019",
					Options: []assessmentOptionSeed{
						{Text: "True", IsCorrect: false},
						{Text: "False", IsCorrect: true},
					},
				},
				{
					Slug:            "musc-q3-abdominal-wall-multiselect",
					SystemSlug:      "muscular",
					StructureSlug:   "rectus-abdominis",
					Question:        "Select all muscles belonging to the anterolateral abdominal wall.",
					QuestionType:    "multi_select",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       3,
					Explanation:     "Rectus abdominis and external oblique are core anterolateral abdominal wall muscles; trapezius and gastrocnemius are posterior back and leg muscles.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.",
					Options: []assessmentOptionSeed{
						{Text: "Rectus Abdominis", IsCorrect: true},
						{Text: "External Oblique", IsCorrect: true},
						{Text: "Trapezius", IsCorrect: false},
						{Text: "Gastrocnemius", IsCorrect: false},
					},
				},
				{
					Slug:            "musc-q4-identify-deltoid-3d",
					SystemSlug:      "muscular",
					StructureSlug:   "deltoid",
					Question:        "Identify in 3D: Select the triangular shoulder muscle responsible for glenohumeral abduction.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       4,
					Explanation:     "The deltoid (Musculus deltoideus, TA98 A04.6.02.002) caps the glenohumeral joint and abducts the arm.",
					ReferenceText:   "TA98 A04.6.02.002",
				},
				{
					Slug:            "musc-q5-quadriceps-action",
					SystemSlug:      "muscular",
					StructureSlug:   "quadriceps-femoris",
					Question:        "Which muscle group inserts via the patellar tendon to serve as the primary extensor of the knee joint?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       5,
					Explanation:     "The quadriceps femoris converges onto the patella and tibial tuberosity to extend the knee.",
					ReferenceText:   "TA98 A04.7.02.017",
					Options: []assessmentOptionSeed{
						{Text: "Quadriceps Femoris", IsCorrect: true},
						{Text: "Gastrocnemius", IsCorrect: false},
						{Text: "Gluteus Maximus", IsCorrect: false},
						{Text: "Latissimus Dorsi", IsCorrect: false},
					},
				},
				{
					Slug:            "musc-q6-identify-gastrocnemius-3d",
					SystemSlug:      "muscular",
					StructureSlug:   "gastrocnemius",
					Question:        "Identify in 3D: Select the superficial posterior calf muscle that plantarflexes the ankle via the calcaneal tendon.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       6,
					Explanation:     "The gastrocnemius (TA98 A04.7.02.044) forms the superficial posterior leg contour and drives plantarflexion.",
					ReferenceText:   "TA98 A04.7.02.044",
				},
			},
		},
		{
			Slug:            "cardiopulmonary-neuro-check",
			Title:           "Thoracic & Cranial Topography Quiz",
			Description:     "Test mediastinal orientation, conducting airways, pulmonary anatomy, and central nervous system protection.",
			PathSlug:        "cardiopulmonary-neuro",
			DifficultyLevel: "intermediate",
			PassingScorePct: 75,
			SortOrder:       3,
			Questions: []assessmentQuestionSeed{
				{
					Slug:            "cpn-q1-heart-location",
					SystemSlug:      "cardiovascular",
					StructureSlug:   "heart",
					Question:        "In which thoracic compartment is the heart primarily situated?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       1,
					Explanation:     "The heart (Cor, TA98 A12.1.00.001) resides in the middle mediastinum enclosed within the pericardial sac.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.; TA98 A12.1.00.001",
					Options: []assessmentOptionSeed{
						{Text: "Middle mediastinum", IsCorrect: true},
						{Text: "Retroperitoneal space", IsCorrect: false},
						{Text: "Posterior cranial fossa", IsCorrect: false},
						{Text: "Pelvic cavity", IsCorrect: false},
					},
				},
				{
					Slug:            "cpn-q2-trachea-true-false",
					SystemSlug:      "respiratory",
					StructureSlug:   "trachea",
					Question:        "True or False: The trachea is reinforced by C-shaped hyaline cartilage rings to maintain airway patency during respiration.",
					QuestionType:    "true_false",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       2,
					Explanation:     "True. Incomplete C-shaped cartilaginous rings keep the tracheal lumen open while allowing esophageal expansion posteriorly.",
					ReferenceText:   "TA98 A06.3.01.001",
					Options: []assessmentOptionSeed{
						{Text: "True", IsCorrect: true},
						{Text: "False", IsCorrect: false},
					},
				},
				{
					Slug:            "cpn-q3-thoracic-viscera-multiselect",
					SystemSlug:      "respiratory",
					StructureSlug:   "lungs",
					Question:        "Select all structures located directly inside the thoracic cavity.",
					QuestionType:    "multi_select",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       3,
					Explanation:     "The heart, lungs, and distal trachea occupy the thoracic cavity, whereas the urinary bladder resides in the pelvic cavity.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.",
					Options: []assessmentOptionSeed{
						{Text: "Heart (Cor)", IsCorrect: true},
						{Text: "Lungs (Pulmones)", IsCorrect: true},
						{Text: "Trachea", IsCorrect: true},
						{Text: "Urinary Bladder", IsCorrect: false},
					},
				},
				{
					Slug:            "cpn-q4-identify-heart-3d",
					SystemSlug:      "cardiovascular",
					StructureSlug:   "heart",
					Question:        "Identify in 3D: Select the four-chambered muscular organ driving pulmonary and systemic circulation.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       4,
					Explanation:     "The heart sits slightly left of midline in the middle mediastinum posterior to the sternum.",
					ReferenceText:   "TA98 A12.1.00.001",
				},
				{
					Slug:            "cpn-q5-identify-brain-3d",
					SystemSlug:      "nervous",
					StructureSlug:   "brain",
					Question:        "Identify in 3D: Select the central nervous organ enclosed within the cranial vault.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "intermediate",
					Points:          2,
					SortOrder:       5,
					Explanation:     "The brain (Encephalon, TA98 A14.1.03.001) coordinates sensory, motor, autonomic, and cognitive processing.",
					ReferenceText:   "TA98 A14.1.03.001",
				},
				{
					Slug:            "cpn-q6-lungs-function",
					SystemSlug:      "respiratory",
					StructureSlug:   "lungs",
					Question:        "What is the primary physiological function of the pulmonary alveoli within the lungs?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "intermediate",
					Points:          1,
					SortOrder:       6,
					Explanation:     "Pulmonary alveoli provide a thin blood-air barrier for external gas exchange of oxygen and carbon dioxide.",
					ReferenceText:   "TA98 A06.5.01.001",
					Options: []assessmentOptionSeed{
						{Text: "External gas exchange between inspired air and pulmonary capillary blood", IsCorrect: true},
						{Text: "Bile production for lipid emulsification", IsCorrect: false},
						{Text: "Filtration of plasma into urine", IsCorrect: false},
						{Text: "Storage of mature red blood cells", IsCorrect: false},
					},
				},
			},
		},
		{
			Slug:            "visceral-topography-mastery",
			Title:           "Abdominopelvic & Retroperitoneal Mastery",
			Description:     "Evaluate digestive, retroperitoneal urinary, and secondary lymphoid organ topography and relations.",
			PathSlug:        "visceral-topography",
			DifficultyLevel: "advanced",
			PassingScorePct: 75,
			SortOrder:       4,
			Questions: []assessmentQuestionSeed{
				{
					Slug:            "visc-q1-liver-quadrant",
					SystemSlug:      "digestive",
					StructureSlug:   "liver",
					Question:        "Which abdominal quadrant contains the majority of the liver (Hepar)?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "advanced",
					Points:          1,
					SortOrder:       1,
					Explanation:     "The liver occupies most of the right upper quadrant immediately inferior to the right hemidiaphragm.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.; TA98 A05.8.01.001",
					Options: []assessmentOptionSeed{
						{Text: "Right upper quadrant (RUQ)", IsCorrect: true},
						{Text: "Left lower quadrant (LLQ)", IsCorrect: false},
						{Text: "Right lower quadrant (RLQ)", IsCorrect: false},
						{Text: "Posterior mediastinum", IsCorrect: false},
					},
				},
				{
					Slug:            "visc-q2-pancreas-true-false",
					SystemSlug:      "digestive",
					StructureSlug:   "pancreas",
					Question:        "True or False: The pancreas is primarily a retroperitoneal organ situated posterior to the stomach.",
					QuestionType:    "true_false",
					DifficultyLevel: "advanced",
					Points:          1,
					SortOrder:       2,
					Explanation:     "True. Most of the pancreas (head, neck, body) is secondarily retroperitoneal posterior to the stomach.",
					ReferenceText:   "TA98 A05.9.01.001",
					Options: []assessmentOptionSeed{
						{Text: "True", IsCorrect: true},
						{Text: "False", IsCorrect: false},
					},
				},
				{
					Slug:            "visc-q3-retroperitoneal-multiselect",
					SystemSlug:      "urinary",
					StructureSlug:   "kidneys",
					Question:        "Select all organs below that are located in the retroperitoneal space.",
					QuestionType:    "multi_select",
					DifficultyLevel: "advanced",
					Points:          2,
					SortOrder:       3,
					Explanation:     "Both the kidneys and the majority of the pancreas are retroperitoneal, whereas the stomach and spleen are intraperitoneal.",
					ReferenceText:   "Gray's Anatomy, 42nd Ed.",
					Options: []assessmentOptionSeed{
						{Text: "Kidneys (Renes)", IsCorrect: true},
						{Text: "Pancreas", IsCorrect: true},
						{Text: "Stomach (Gaster)", IsCorrect: false},
						{Text: "Spleen (Splen)", IsCorrect: false},
					},
				},
				{
					Slug:            "visc-q4-identify-kidneys-3d",
					SystemSlug:      "urinary",
					StructureSlug:   "kidneys",
					Question:        "Identify in 3D: Select the paired retroperitoneal organs responsible for blood filtration and urine formation.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "advanced",
					Points:          2,
					SortOrder:       4,
					Explanation:     "The bilateral kidneys (Renes, TA98 A08.1.01.001) flank the upper lumbar vertebral column.",
					ReferenceText:   "TA98 A08.1.01.001",
				},
				{
					Slug:            "visc-q5-identify-spleen-3d",
					SystemSlug:      "lymphatic",
					StructureSlug:   "spleen",
					Question:        "Identify in 3D: Select the largest secondary lymphoid organ located in the left upper quadrant.",
					QuestionType:    "identify_3d",
					DifficultyLevel: "advanced",
					Points:          2,
					SortOrder:       5,
					Explanation:     "The spleen (Splen, TA98 A13.2.01.001) lies deep to ribs 9-11 in the left upper quadrant.",
					ReferenceText:   "TA98 A13.2.01.001",
				},
				{
					Slug:            "visc-q6-bladder-location",
					SystemSlug:      "urinary",
					StructureSlug:   "urinary-bladder",
					Question:        "Where is the empty urinary bladder (Vesica urinaria) anatomically positioned?",
					QuestionType:    "multiple_choice",
					DifficultyLevel: "advanced",
					Points:          1,
					SortOrder:       6,
					Explanation:     "The urinary bladder is a subperitoneal pelvic reservoir positioned immediately posterior to the pubic symphysis.",
					ReferenceText:   "TA98 A08.3.01.001",
					Options: []assessmentOptionSeed{
						{Text: "Within the anterior pelvic cavity posterior to the pubic symphysis", IsCorrect: true},
						{Text: "Superior to the liver beneath the right diaphragm", IsCorrect: false},
						{Text: "Inside the left thoracic pleura", IsCorrect: false},
						{Text: "Within the cervical vertebral canal", IsCorrect: false},
					},
				},
			},
		},
	}
}
