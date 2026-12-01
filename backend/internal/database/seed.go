package database

import (
	"encoding/json"
	"fmt"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
)

type detailSeed struct {
	Type    string
	Title   string
	Content string
}

type structureSeed struct {
	Slug            string
	Name            string
	LatinName       string
	TA98Code        string
	SystemSlug      string
	Region          string
	Layer           string
	Difficulty      string
	Description     string
	Location        string
	PrimaryFunction string
	CameraTarget    [3]float64
	Details         []detailSeed
}

func SeedIfEmpty(db *gorm.DB) error {
	var count int64
	if err := db.Model(&models.BodySystem{}).Count(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		if err := ensurePhase2CatalogUpgraded(db); err != nil {
			return err
		}
		if err := SeedPhase42ExpandedCatalog(db); err != nil {
			return err
		}
		if err := SeedPhase3Curriculum(db); err != nil {
			return err
		}
		if err := SeedPhase44Translations(db); err != nil {
			return err
		}
		if err := SeedPhase46DFemaleContent(db); err != nil {
			return err
		}
		if err := SeedPhase47FemaleExpansion(db); err != nil {
			return err
		}
		return SeedPhase49FemaleParity(db)
	}

	return db.Transaction(func(tx *gorm.DB) error {
		systems := []models.BodySystem{
			{
				Slug:         "skeletal",
				Name:         "Skeletal System",
				LatinName:    "Systema skeletale",
				Description:  "The rigid osseous and cartilaginous framework providing structural support, visceral protection, leverage for movement, mineral homeostasis, and hematopoiesis.",
				AccentColor:  "#E2D9C5",
				Has3DSupport: true,
				SortOrder:    1,
			},
			{
				Slug:         "muscular",
				Name:         "Muscular System",
				LatinName:    "Systema musculare",
				Description:  "Contractile skeletal muscle groups generating joint torque, maintaining posture, stabilizing articulations, and producing thermogenic energy.",
				AccentColor:  "#E11D48",
				Has3DSupport: true,
				SortOrder:    2,
			},
			{
				Slug:         "cardiovascular",
				Name:         "Cardiovascular System",
				LatinName:    "Systema cardiovasculare",
				Description:  "The central muscular pump and vascular conduits circulating oxygenated blood, nutrients, hormones, and metabolic byproducts throughout body tissues.",
				AccentColor:  "#DC2626",
				Has3DSupport: true,
				SortOrder:    3,
			},
			{
				Slug:         "nervous",
				Name:         "Nervous System",
				LatinName:    "Systema nervosum",
				Description:  "The integrative central and peripheral neural network coordinating sensory perception, cognition, motor control, and autonomic regulation.",
				AccentColor:  "#F59E0B",
				Has3DSupport: true,
				SortOrder:    4,
			},
			{
				Slug:         "respiratory",
				Name:         "Respiratory System",
				LatinName:    "Systema respiratorium",
				Description:  "Conducting airways and pulmonary alveoli mediating pulmonary ventilation, external gas exchange, acid-base balance, and phonation.",
				AccentColor:  "#EC4899",
				Has3DSupport: true,
				SortOrder:    5,
			},
			{
				Slug:         "digestive",
				Name:         "Digestive System",
				LatinName:    "Systema digestorium",
				Description:  "Alimentary organs and accessory glands performing mechanical breakdown, enzymatic digestion, nutrient absorption, and metabolic processing.",
				AccentColor:  "#D97706",
				Has3DSupport: true,
				SortOrder:    6,
			},
			{
				Slug:         "urinary",
				Name:         "Urinary System",
				LatinName:    "Systema urinarium",
				Description:  "Renal filtration and urinary excretory tract regulating extracellular fluid volume, osmolarity, electrolyte balance, and metabolic waste clearance.",
				AccentColor:  "#0EA5E9",
				Has3DSupport: true,
				SortOrder:    7,
			},
			{
				Slug:         "reproductive",
				Name:         "Reproductive System",
				LatinName:    "Systema genitale",
				Description:  "Gonadal and ductal structures responsible for gametogenesis, sex hormone secretion, and human reproduction.",
				AccentColor:  "#A855F7",
				Has3DSupport: false,
				SortOrder:    8,
			},
			{
				Slug:         "endocrine",
				Name:         "Endocrine System",
				LatinName:    "Systema endocrinum",
				Description:  "Ductless hormone-secreting glands coordinating long-range metabolic, developmental, and homeostatic signaling.",
				AccentColor:  "#10B981",
				Has3DSupport: false,
				SortOrder:    9,
			},
			{
				Slug:         "lymphatic",
				Name:         "Lymphatic and Immune System",
				LatinName:    "Systema lymphoideum",
				Description:  "Lymphatic vessels, nodes, and lymphoid organs returning interstitial fluid to venous circulation and mediating adaptive immune defense.",
				AccentColor:  "#22C55E",
				Has3DSupport: true,
				SortOrder:    10,
			},
			{
				Slug:         "integumentary",
				Name:         "Integumentary System",
				LatinName:    "Integumentum commune",
				Description:  "Skin, subcutaneous tissue, and cutaneous appendages forming the primary physical, thermal, and sensory barrier against the external environment.",
				AccentColor:  "#94A3B8",
				Has3DSupport: false,
				SortOrder:    11,
			},
		}

		if err := tx.Create(&systems).Error; err != nil {
			return err
		}

		sysBySlug := make(map[string]models.BodySystem, len(systems))
		for _, s := range systems {
			sysBySlug[s.Slug] = s
		}

		modelMeta, _ := json.Marshal(map[string]any{
			"coordinate_system": "Y-up standard anatomical position",
			"source":            "BodyParts3D v4.0 (DBCLS, CC BY 4.0)",
			"mesh_count":        35,
			"total_vertices":    442237,
			"total_triangles":   147422,
			"compression":       "EXT_meshopt_compression",
			"validated":         true,
		})

		anatomyModel := models.AnatomyModel{
			Name:          "human-anatomy-phase2",
			Version:       "2.0.0",
			AssetURL:      "/models/human-anatomy-phase2.glb",
			Format:        "GLB",
			FileSize:      3985772,
			ModelMetadata: string(modelMeta),
			Status:        "validated",
		}
		if err := tx.Create(&anatomyModel).Error; err != nil {
			return err
		}

		fallbackMeta, _ := json.Marshal(map[string]any{
			"coordinate_system": "Y-up standard anatomical position",
			"source":            "Phase 1 procedural prototype",
			"mesh_count":        29,
			"total_vertices":    28306,
			"total_triangles":   41392,
			"validated":         true,
		})
		fallbackModel := models.AnatomyModel{
			Name:          "human-anatomy-mvp",
			Version:       "1.0.0",
			AssetURL:      "/models/human-anatomy-mvp.glb",
			Format:        "GLB",
			FileSize:      1197816,
			ModelMetadata: string(fallbackMeta),
			Status:        "fallback",
		}
		if err := tx.Create(&fallbackModel).Error; err != nil {
			return err
		}

		seeds := getValidatedStructureSeeds()
		structBySlug := make(map[string]models.AnatomicalStructure, len(seeds))

		for _, item := range seeds {
			sys := sysBySlug[item.SystemSlug]
			camJSON, _ := json.Marshal(item.CameraTarget)
			modelID := anatomyModel.ID

			record := models.AnatomicalStructure{
				Slug:             item.Slug,
				Name:             item.Name,
				LatinName:        item.LatinName,
				TA98Code:         item.TA98Code,
				SystemID:         sys.ID,
				Region:           item.Region,
				Layer:            item.Layer,
				DifficultyLevel:  item.Difficulty,
				Description:      item.Description,
				Location:         item.Location,
				PrimaryFunction:  item.PrimaryFunction,
				MeshName:         item.Slug,
				ModelID:          &modelID,
				Has3DMesh:        true,
				CameraTargetJSON: string(camJSON),
			}
			if err := tx.Create(&record).Error; err != nil {
				return fmt.Errorf("create structure %s: %w", item.Slug, err)
			}
			structBySlug[item.Slug] = record

			for idx, d := range item.Details {
				detail := models.StructureDetail{
					StructureID: record.ID,
					DetailType:  d.Type,
					Title:       d.Title,
					Content:     d.Content,
					SortOrder:   idx + 1,
				}
				if err := tx.Create(&detail).Error; err != nil {
					return err
				}
			}

			mesh := models.ModelMesh{
				ModelID:           anatomyModel.ID,
				StructureID:       record.ID,
				MeshName:          item.Slug,
				MeshIdentifier:    item.Slug,
				VisibilityDefault: true,
			}
			if err := tx.Create(&mesh).Error; err != nil {
				return err
			}
		}

		// Seed bidirectional anatomical relationships
		relations := [][3]string{
			{"skull", "brain", "protects"},
			{"skull", "cervical-spine", "articulates_with"},
			{"cervical-spine", "trachea", "posterior_to"},
			{"cervical-spine", "trapezius", "muscle_attachment"},
			{"thoracic-spine", "rib-cage", "articulates_with"},
			{"thoracic-spine", "lumbar-spine", "continuous_with"},
			{"lumbar-spine", "pelvis", "articulates_with"},
			{"sternum", "rib-cage", "articulates_with"},
			{"sternum", "clavicle", "articulates_with"},
			{"sternum", "pectoralis-major", "muscle_origin"},
			{"rib-cage", "heart", "protects"},
			{"rib-cage", "lungs", "protects"},
			{"clavicle", "deltoid", "muscle_origin"},
			{"clavicle", "humerus", "shoulder_girdle_link"},
			{"humerus", "biceps-brachii", "anatomical_compartment"},
			{"humerus", "triceps-brachii", "muscle_origin"},
			{"humerus", "deltoid", "muscle_insertion"},
			{"humerus", "radius-ulna", "articulates_with"},
			{"radius-ulna", "biceps-brachii", "muscle_insertion"},
			{"radius-ulna", "triceps-brachii", "muscle_insertion"},
			{"pelvis", "femur", "articulates_with"},
			{"pelvis", "gluteus-maximus", "muscle_origin"},
			{"pelvis", "rectus-abdominis", "muscle_origin"},
			{"femur", "quadriceps-femoris", "anatomical_compartment"},
			{"femur", "gluteus-maximus", "muscle_insertion"},
			{"femur", "tibia-fibula", "articulates_with"},
			{"tibia-fibula", "quadriceps-femoris", "muscle_insertion"},
			{"tibia-fibula", "gastrocnemius", "anatomical_compartment"},
			{"pectoralis-major", "deltoid", "synergist"},
			{"biceps-brachii", "triceps-brachii", "antagonist"},
			{"rectus-abdominis", "external-oblique", "synergist"},
			{"trapezius", "latissimus-dorsi", "adjacent_superficial_back"},
			{"heart", "lungs", "pulmonary_circulation"},
			{"trachea", "lungs", "airway_conduit"},
			{"liver", "stomach", "anatomical_adjacency"},
			{"liver", "rib-cage", "protected_by"},
			{"scapula", "clavicle", "articulates_with"},
			{"scapula", "humerus", "articulates_with"},
			{"scapula", "deltoid", "muscle_origin"},
			{"scapula", "trapezius", "muscle_insertion"},
			{"patella", "femur", "articulates_with"},
			{"patella", "quadriceps-femoris", "tendon_sesamoid"},
			{"pancreas", "stomach", "posterior_to"},
			{"pancreas", "spleen", "hilum_adjacency"},
			{"kidneys", "urinary-bladder", "urinary_tract"},
			{"kidneys", "liver", "inferior_right_adjacency"},
			{"urinary-bladder", "pelvis", "protected_by"},
			{"spleen", "rib-cage", "protected_by"},
			{"spleen", "stomach", "anatomical_adjacency"},
		}

		for _, rel := range relations {
			src, ok1 := structBySlug[rel[0]]
			tgt, ok2 := structBySlug[rel[1]]
			if !ok1 || !ok2 {
				continue
			}
			r1 := models.RelatedStructure{
				SourceStructureID: src.ID,
				TargetStructureID: tgt.ID,
				RelationshipType:  rel[2],
			}
			r2 := models.RelatedStructure{
				SourceStructureID: tgt.ID,
				TargetStructureID: src.ID,
				RelationshipType:  rel[2],
			}
			if err := tx.Create(&r1).Error; err != nil {
				return err
			}
			if err := tx.Create(&r2).Error; err != nil {
				return err
			}
		}

		// Seed Phase 4.2 Expanded Catalog (27 additional BodyParts3D structures -> 62 total, Endocrine active)
		if err := seedPhase42ExpandedCatalogTx(tx); err != nil {
			return err
		}
		// Seed Phase 3.1A Structured Curriculum (4 Paths, 11 Modules, 22 Lessons, 35/35 3D Structure Links)
		if err := seedPhase3CurriculumTx(tx); err != nil {
			return err
		}
		// Seed Phase 3.3A Assessments (4 Assessments, 24 Questions across all 4 types)
		if err := seedPhase3AssessmentsTx(tx); err != nil {
			return err
		}
		// Seed Phase 3.4A Flashcard Decks (4 Decks, 35 Cards across all 35 verified 3D structures)
		if err := seedPhase3FlashcardsTx(tx); err != nil {
			return err
		}
		// Seed Phase 4.4 Bilingual Translations (Indonesian catalog & curriculum overlay)
		if err := seedPhase44TranslationsTx(tx); err != nil {
			return err
		}
		// Seed Phase 4.6D Verified Female Reproductive Content, Curriculum & Translations
		if err := seedPhase46DFemaleContentTx(tx); err != nil {
			return err
		}
		// Seed Phase 4.7 Verified Female HRA Expansion (28 female structures, 11/11 active 3D systems)
		if err := seedPhase47FemaleExpansionTx(tx); err != nil {
			return err
		}
		// Seed Phase 4.9 Female Anatomy Parity (51 female structures / 78 total verified structures)
		if err := seedPhase49FemaleParityTx(tx); err != nil {
			return err
		}

		// Seed Quiz Questions
		quizzes := []models.QuizQuestion{
			{
				CategoryID:      sysBySlug["muscular"].ID,
				StructureSlug:   "biceps-brachii",
				Question:        "Which cranial or peripheral nerve supplies motor innervation to the biceps brachii?",
				QuestionType:    "multiple_choice",
				DifficultyLevel: "intermediate",
				Explanation:     "The biceps brachii belongs to the anterior compartment of the arm and is innervated by the musculocutaneous nerve (C5-C6).",
				Options: []models.QuizOption{
					{OptionText: "Musculocutaneous nerve (C5-C6)", IsCorrect: true},
					{OptionText: "Radial nerve (C5-T1)", IsCorrect: false},
					{OptionText: "Ulnar nerve (C8-T1)", IsCorrect: false},
					{OptionText: "Axillary nerve (C5-C6)", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["skeletal"].ID,
				StructureSlug:   "femur",
				Question:        "Which structure represents the longest and strongest tubular bone in the human skeleton?",
				QuestionType:    "identify_structure",
				DifficultyLevel: "beginner",
				Explanation:     "The femur transmits body weight from the acetabulum of the pelvis to the tibial plateau of the knee.",
				Options: []models.QuizOption{
					{OptionText: "Femur", IsCorrect: true},
					{OptionText: "Humerus", IsCorrect: false},
					{OptionText: "Tibia", IsCorrect: false},
					{OptionText: "Clavicle", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["cardiovascular"].ID,
				StructureSlug:   "heart",
				Question:        "In standard anatomical position, toward which direction is the apex of the heart oriented?",
				QuestionType:    "anatomical_location",
				DifficultyLevel: "beginner",
				Explanation:     "The cardiac apex points inferiorly, anteriorly, and toward the left fifth intercostal space along the midclavicular line.",
				Options: []models.QuizOption{
					{OptionText: "Inferiorly, anteriorly, and to the left", IsCorrect: true},
					{OptionText: "Superiorly and posteriorly to the right", IsCorrect: false},
					{OptionText: "Directly vertical along the midline", IsCorrect: false},
					{OptionText: "Inferiorly toward the right costal margin", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["respiratory"].ID,
				StructureSlug:   "trachea",
				Question:        "What structural feature prevents the trachea from collapsing during inspiration?",
				QuestionType:    "function_match",
				DifficultyLevel: "beginner",
				Explanation:     "Approximately 16 to 20 C-shaped hyaline cartilage rings maintain luminal patency along the trachea.",
				Options: []models.QuizOption{
					{OptionText: "C-shaped hyaline cartilage rings", IsCorrect: true},
					{OptionText: "Calcified osseous plates", IsCorrect: false},
					{OptionText: "Pleural fluid tension", IsCorrect: false},
					{OptionText: "Skeletal muscle bands", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["digestive"].ID,
				StructureSlug:   "liver",
				Question:        "Which abdominal quadrant houses the majority of the liver parenchyma?",
				QuestionType:    "anatomical_location",
				DifficultyLevel: "beginner",
				Explanation:     "The large right lobe of the liver occupies the right upper quadrant (right hypochondrium) beneath the diaphragm.",
				Options: []models.QuizOption{
					{OptionText: "Right upper quadrant (RUQ)", IsCorrect: true},
					{OptionText: "Left lower quadrant (LLQ)", IsCorrect: false},
					{OptionText: "Right lower quadrant (RLQ)", IsCorrect: false},
					{OptionText: "Central pelvic cavity", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["muscular"].ID,
				StructureSlug:   "triceps-brachii",
				Question:        "Where does the common distal tendon of the triceps brachii insert?",
				QuestionType:    "multiple_choice",
				DifficultyLevel: "advanced",
				Explanation:     "All three heads converge to insert onto the olecranon process of the ulna, producing powerful elbow extension.",
				Options: []models.QuizOption{
					{OptionText: "Olecranon process of the ulna", IsCorrect: true},
					{OptionText: "Radial tuberosity", IsCorrect: false},
					{OptionText: "Coracoid process of the scapula", IsCorrect: false},
					{OptionText: "Deltoid tuberosity of the humerus", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["skeletal"].ID,
				StructureSlug:   "sternum",
				Question:        "Which superior segment of the sternum articulates directly with the medial clavicles?",
				QuestionType:    "multiple_choice",
				DifficultyLevel: "intermediate",
				Explanation:     "The manubrium sterni forms the sternoclavicular joints bilaterally and bears the jugular (suprasternal) notch.",
				Options: []models.QuizOption{
					{OptionText: "Manubrium sterni", IsCorrect: true},
					{OptionText: "Xiphoid process", IsCorrect: false},
					{OptionText: "Spinous process", IsCorrect: false},
					{OptionText: "Acromion", IsCorrect: false},
				},
			},
			{
				CategoryID:      sysBySlug["nervous"].ID,
				StructureSlug:   "brain",
				Question:        "Which arterial system primarily supplies oxygenated blood to the cerebrum and brainstem?",
				QuestionType:    "multiple_choice",
				DifficultyLevel: "advanced",
				Explanation:     "The internal carotid arteries and vertebrobasilar system anastomose at the cerebral arterial circle (Circle of Willis).",
				Options: []models.QuizOption{
					{OptionText: "Internal carotid and vertebrobasilar arteries", IsCorrect: true},
					{OptionText: "Subclavian and axillary arteries", IsCorrect: false},
					{OptionText: "Pulmonary and bronchial arteries", IsCorrect: false},
					{OptionText: "Celiac trunk and superior mesenteric artery", IsCorrect: false},
				},
			},
		}
		if err := tx.Create(&quizzes).Error; err != nil {
			return err
		}

		return nil
	})
}

func getValidatedStructureSeeds() []structureSeed {
	return []structureSeed{
		{
			Slug: "skull", Name: "Skull (Cranium & Mandible)", LatinName: "Cranium", TA98Code: "A02.1.00.001",
			SystemSlug: "skeletal", Region: "Head & Neck", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.63, 0.01},
			Description:  "Composite osteological structure comprising the neurocranium (protective braincase) and viscerocranium (facial skeleton and mandible).",
			Location:     "Superior axial skeleton forming the head, articulating inferiorly with the atlas (C1).",
			PrimaryFunction: "Encases and shields the brain, meninges, and cranial special sense organs while providing masticatory attachment sites.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Glabella, supraorbital margin, zygomatic arch, external occipital protuberance, mastoid process, and mental protuberance."},
				{Type: "articulations", Title: "Articulations", Content: "Cranial fibrous sutures (coronal, sagittal, lambdoid), temporomandibular joint (TMJ), and atlanto-occipital joint."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The pterion is the weakest region of the lateral neurocranium, overlying the anterior division of the middle meningeal artery."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.1.00.001); Gray's Anatomy, 42nd Ed., Section 3: Head and Neck."},
			},
		},
		{
			Slug: "cervical-spine", Name: "Cervical Spine (C1-C7)", LatinName: "Vertebrae cervicales", TA98Code: "A02.2.02.001",
			SystemSlug: "skeletal", Region: "Head & Neck", Layer: "skeletal", Difficulty: "intermediate",
			CameraTarget: [3]float64{0, 1.46, -0.02},
			Description:  "Seven mobile cervical vertebrae forming a physiological anterior convex curve (cervical lordosis) connecting skull to thorax.",
			Location:     "Superior segment of the vertebral column between the occipital condyles and T1.",
			PrimaryFunction: "Supports cranial weight, enables multidirectional head rotation and flexion, and transmits the cervical spinal cord and vertebral arteries.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Atlas (C1) lacks a vertebral body; Axis (C2) bears the dens; C7 vertebra prominens features a long non-bifid spinous process."},
				{Type: "articulations", Title: "Articulations", Content: "Atlanto-occipital joints (nodding), median and lateral atlanto-axial joints (rotation), and cervical zygapophysial facet joints."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Transverse foramina (C1-C6) transmit the vertebral arteries; hyperextension injuries risk atlanto-axial instability or cervical radiculopathy."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.2.02.001); Gray's Anatomy, 42nd Ed., Back & Spinal Cord."},
			},
		},
		{
			Slug: "thoracic-spine", Name: "Thoracic Spine (T1-T12)", LatinName: "Vertebrae thoracicae", TA98Code: "A02.2.03.001",
			SystemSlug: "skeletal", Region: "Thorax & Back", Layer: "skeletal", Difficulty: "intermediate",
			CameraTarget: [3]float64{0, 1.26, -0.06},
			Description:  "Twelve intermediate vertebrae characterized by costal facets that articulate directly with the heads and tubercles of the ribs.",
			Location:     "Posterior mediastinal midline extending from C7 inferiorly to L1.",
			PrimaryFunction: "Anchors the posterior thoracic cage, protects the thoracic spinal cord, and transmits upper axial loads toward the lumbar column.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Heart-shaped vertebral bodies, long inferiorly sloping spinous processes, superior/inferior costal demi-facets, and transverse costal facets."},
				{Type: "articulations", Title: "Articulations", Content: "Intervertebral symphyses, zygapophysial joints, costovertebral joints, and costotransverse joints."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Thoracic spinal canal diameter is narrower than cervical/lumbar regions, making thoracic spinal cord compression less tolerant of space-occupying lesions."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.2.03.001); Netter Atlas of Human Anatomy."},
			},
		},
		{
			Slug: "lumbar-spine", Name: "Lumbar Spine & Sacrum", LatinName: "Vertebrae lumbales et Os sacrum", TA98Code: "A02.2.04.001",
			SystemSlug: "skeletal", Region: "Abdomen & Pelvis", Layer: "skeletal", Difficulty: "intermediate",
			CameraTarget: [3]float64{0, 0.99, -0.04},
			Description:  "Five robust lumbar vertebrae (L1-L5) continuous inferiorly with the fused triangular sacrum transmitting trunk weight to the pelvis.",
			Location:     "Posterior abdominal wall midline from T12 down to the sacroiliac junction.",
			PrimaryFunction: "Bears maximum axial compressive load of the upper body while permitting sagittal flexion and extension.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Large kidney-shaped vertebral bodies, quadrangular horizontal spinous processes, mammillary processes, and sacral promontory."},
				{Type: "articulations", Title: "Articulations", Content: "L5-S1 lumbosacral joint, sacroiliac joints, and sagittally oriented lumbar facet joints."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Posterolateral intervertebral disc herniation most frequently occurs at L4-L5 and L5-S1, compressing descending nerve roots of the cauda equina."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.2.04.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "sternum", Name: "Sternum (Breastbone)", LatinName: "Sternum", TA98Code: "A02.3.03.001",
			SystemSlug: "skeletal", Region: "Thorax", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.29, 0.09},
			Description:  "Elongated flat bone at the anterior midline of the thoracic wall composed of the manubrium, body (gladiolus), and xiphoid process.",
			Location:     "Anterior subcutaneous midline of the chest spanning T2 to T10 vertebral levels.",
			PrimaryFunction: "Closes the anterior thoracic cage, protects the heart and great vessels, and anchors costal cartilages 1-7 and clavicles.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Jugular (suprasternal) notch, sternal angle (Angle of Louis at T4-T5 / 2nd rib), and xiphisternal junction."},
				{Type: "articulations", Title: "Articulations", Content: "Sternoclavicular joints and sternocostal joints 1 through 7."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The sternal angle marks the boundary between superior and inferior mediastinum and serves as the reference landmark for counting ribs."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.3.03.001); Clinically Oriented Anatomy (Moore)."},
			},
		},
		{
			Slug: "rib-cage", Name: "Thoracic Rib Cage", LatinName: "Cavea thoracis", TA98Code: "A02.3.04.001",
			SystemSlug: "skeletal", Region: "Thorax", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.26, 0.01},
			Description:  "Curved osteocartilaginous arches forming the lateral and anterior walls of the thorax around the cardiopulmonary viscera.",
			Location:     "Surrounds the thoracic cavity between the thoracic spine posteriorly and sternum anteriorly.",
			PrimaryFunction: "Protects the heart, lungs, and upper abdominal organs while changing intrathoracic volume during respiration.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "True ribs (1-7), false ribs (8-10), floating ribs (11-12), costal angle, and subcostal neurovascular groove."},
				{Type: "articulations", Title: "Articulations", Content: "Costovertebral joints posteriorly and sternocostal/interchondral joints anteriorly."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Intercostal veins, arteries, and nerves (VAN) travel along the inferior costal groove; clinical thoracentesis enters immediately superior to a rib."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.3.04.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "clavicle", Name: "Clavicle (Collarbone)", LatinName: "Clavicula", TA98Code: "A02.4.02.001",
			SystemSlug: "skeletal", Region: "Upper Limb & Shoulder", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.39, 0.06},
			Description:  "Doubly curved S-shaped long bone acting as the sole osseous strut linking the upper extremity appendicular skeleton to the axial thorax.",
			Location:     "Subcutaneous horizontal strut spanning from the manubrium sterni medially to the acromion of the scapula laterally.",
			PrimaryFunction: "Transmits upper limb impact forces to the axial skeleton and holds the glenohumeral joint laterally for unrestricted arm elevation.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Sternal extremity, conoid tubercle, trapezoid line, subclavian groove, and acromial extremity."},
				{Type: "articulations", Title: "Articulations", Content: "Sternoclavicular (saddle synovial) joint medially and acromioclavicular (plane synovial) joint laterally."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The junction between the middle and lateral thirds is the most commonly fractured site in the human skeleton following falls onto an outstretched hand."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.4.02.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "pelvis", Name: "Pelvic Girdle", LatinName: "Cingulum pelvicum", TA98Code: "A02.5.01.001",
			SystemSlug: "skeletal", Region: "Pelvis", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 0.87, 0.01},
			Description:  "Ring-like bony basin formed by the paired hip bones (ilium, ischium, pubis) uniting anteriorly at the pubic symphysis and posteriorly with the sacrum.",
			Location:     "Inferior trunk connecting the lumbar spine to the bilateral hip joints.",
			PrimaryFunction: "Transfers axial weight to the lower extremities, supports pelvic viscera, and provides broad attachment surfaces for trunk and thigh musculature.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Iliac crest, anterior superior iliac spine (ASIS), acetabulum, ischial tuberosity, obturator foramen, and pubic symphysis."},
				{Type: "articulations", Title: "Articulations", Content: "Sacroiliac joints, pubic symphysis, and acetabulofemoral (hip) joints."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "ASIS serves as a key surface reference for McBurney's point, inguinal ligament span, and limb-length measurements."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.5.01.001); Clinically Oriented Anatomy."},
			},
		},
		{
			Slug: "humerus", Name: "Humerus", LatinName: "Humerus", TA98Code: "A02.4.04.001",
			SystemSlug: "skeletal", Region: "Upper Limb", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0.21, 1.20, 0.0},
			Description:  "Largest long bone of the upper extremity extending from the shoulder joint to the elbow.",
			Location:     "Forms the skeletal axis of the brachium (upper arm), deep to the biceps and triceps compartments.",
			PrimaryFunction: "Acts as a multi-axial lever enabling arm flexion, extension, abduction, and rotation.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Humeral head, greater and lesser tubercles, intertubercular sulcus, deltoid tuberosity, radial groove, trochlea, and capitulum."},
				{Type: "articulations", Title: "Articulations", Content: "Glenohumeral joint proximally; humeroulnar and humeroradial joints distally."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Three nerve-bone hazards: surgical neck (axillary nerve), midshaft radial groove (radial nerve), and medial epicondyle (ulnar nerve)."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.4.04.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "radius-ulna", Name: "Radius & Ulna", LatinName: "Radius et Ulna", TA98Code: "A02.4.05.001",
			SystemSlug: "skeletal", Region: "Upper Limb", Layer: "skeletal", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.25, 0.90, 0.01},
			Description:  "Parallel forearm bones joined by an interosseous membrane; the ulna anchors elbow hinge motion while the radius pivots around it during pronation and supination.",
			Location:     "Antebrachium (forearm), with the radius laterally (thumb side) and ulna medially.",
			PrimaryFunction: "Supports elbow flexion/extension, radioulnar pronation/supination, and wrist articulation.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Radial head, radial tuberosity, ulnar olecranon, coronoid process, and styloid processes of radius and ulna."},
				{Type: "articulations", Title: "Articulations", Content: "Elbow joint, proximal and distal radioulnar joints, and radiocarpal (wrist) joint."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Distal radius Colles' fracture causes a classic dorsal 'dinner fork' deformity after falling on an extended wrist."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.4.05.001 / A02.4.06.001); Gray's Anatomy."},
			},
		},
		{
			Slug: "femur", Name: "Femur (Thigh Bone)", LatinName: "Femur", TA98Code: "A02.5.04.001",
			SystemSlug: "skeletal", Region: "Lower Limb", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0.10, 0.65, 0.01},
			Description:  "The longest, heaviest, and strongest tubular bone in the human body, angled medially from hip to knee to align feet beneath the center of gravity.",
			Location:     "Forms the osseous axis of the thigh between the pelvic acetabulum and the tibial plateau.",
			PrimaryFunction: "Transmits entire upper-body weight during stance and gait and provides high-torque attachment sites for hip and thigh muscles.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Femoral head and neck, greater and lesser trochanters, linea aspera, and medial/lateral femoral condyles."},
				{Type: "articulations", Title: "Articulations", Content: "Acetabulofemoral (hip) ball-and-socket joint proximally and tibiofemoral/patellofemoral (knee) joint distally."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Intracapsular femoral neck fractures risk disrupting the medial circumflex femoral artery, potentially causing avascular necrosis of the femoral head."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.5.04.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "tibia-fibula", Name: "Tibia & Fibula", LatinName: "Tibia et Fibula", TA98Code: "A02.5.06.001",
			SystemSlug: "skeletal", Region: "Lower Limb", Layer: "skeletal", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.09, 0.25, 0.01},
			Description:  "Paired leg bones where the medial tibia carries axial weight and the slender lateral fibula provides muscular origins and lateral ankle mortise stability.",
			Location:     "Crural (lower leg) segment spanning from the knee joint to the talocrural ankle joint.",
			PrimaryFunction: "Weight bearing (tibia), muscular leverage, and ankle joint stabilization via the medial and lateral malleoli.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Tibial plateau, tibial tuberosity, anterior border (shin), fibular head/neck, medial malleolus, and lateral malleolus."},
				{Type: "articulations", Title: "Articulations", Content: "Knee joint, superior and inferior tibiofibular joints, and talocrural ankle mortise."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The common fibular (peroneal) nerve winds superficially around the neck of the fibula; injury produces foot drop."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.5.06.001 / A02.5.07.001); Gray's Anatomy."},
			},
		},
		{
			Slug: "pectoralis-major", Name: "Pectoralis Major", LatinName: "Musculus pectoralis major", TA98Code: "A04.4.01.002",
			SystemSlug: "muscular", Region: "Thorax", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.09, 1.30, 0.10},
			Description:  "Thick, fan-shaped convergent muscle spanning the superior anterior chest wall with clavicular and sternocostal heads.",
			Location:     "Superficial anterior thoracic wall overlying the sternum, costal cartilages, and anterior rib cage.",
			PrimaryFunction: "Adducts and medially rotates the humerus; the clavicular head also flexes the shoulder joint.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Clavicular head: medial half of anterior clavicle. Sternocostal head: anterior sternum, superior six costal cartilages, and external oblique aponeurosis."},
				{Type: "insertion", Title: "Insertion", Content: "Lateral lip of the intertubercular sulcus (bicipital groove) of the humerus."},
				{Type: "innervation", Title: "Innervation", Content: "Lateral pectoral nerve (C5-C7) and medial pectoral nerve (C8-T1)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Pectoral branch of the thoracoacromial trunk and perforating branches of internal thoracic artery."},
				{Type: "actions", Title: "Actions", Content: "Humeral adduction, internal rotation, horizontal flexion, and shoulder flexion (clavicular fibers)."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.4.01.002); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "deltoid", Name: "Deltoid", LatinName: "Musculus deltoideus", TA98Code: "A04.6.02.002",
			SystemSlug: "muscular", Region: "Upper Limb & Shoulder", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.21, 1.34, 0.0},
			Description:  "Triangular multipennate muscle wrapping the lateral contour of the glenohumeral joint in anterior, lateral, and posterior heads.",
			Location:     "Forms the rounded contour of the shoulder superficial to the proximal humerus and rotator cuff.",
			PrimaryFunction: "Primary abductor of the arm beyond the initial 15 degrees initiated by supraspinatus; assists shoulder flexion and extension.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Lateral third of clavicle, acromion, and spine of the scapula."},
				{Type: "insertion", Title: "Insertion", Content: "Deltoid tuberosity on the lateral shaft of the humerus."},
				{Type: "innervation", Title: "Innervation", Content: "Axillary nerve (C5, C6)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Posterior circumflex humeral artery and deltoid branch of thoracoacromial artery."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Axillary nerve palsy flattens the deltoid contour and causes sensory loss over the regimental badge area."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.6.02.002); Clinically Oriented Anatomy."},
			},
		},
		{
			Slug: "biceps-brachii", Name: "Biceps Brachii", LatinName: "Musculus biceps brachii", TA98Code: "A04.6.02.013",
			SystemSlug: "muscular", Region: "Upper Limb", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.22, 1.20, 0.03},
			Description:  "Prominent two-headed fusiform muscle of the anterior brachial compartment crossing both shoulder and elbow articulations.",
			Location:     "Anterior aspect of the upper arm superficial to the brachialis muscle and humerus.",
			PrimaryFunction: "Powerful forearm supinator (especially with flexed elbow), elbow flexor, and weak shoulder flexor.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Short head: apex of coracoid process of scapula. Long head: supraglenoid tubercle of scapula via the bicipital groove."},
				{Type: "insertion", Title: "Insertion", Content: "Radial tuberosity and fascia of forearm via the bicipital aponeurosis (lacertus fibrosus)."},
				{Type: "innervation", Title: "Innervation", Content: "Musculocutaneous nerve (C5, C6)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Muscular branches of the brachial artery."},
				{Type: "actions", Title: "Actions", Content: "Supinates forearm at radioulnar joints; flexes forearm at elbow; stabilizes humeral head during shoulder flexion."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Rupture of the proximal long head tendon causes distal muscle belly retraction known as the 'Popeye deformity'. Biceps tendon reflex tests C5-C6."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.6.02.013); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "triceps-brachii", Name: "Triceps Brachii", LatinName: "Musculus triceps brachii", TA98Code: "A04.6.02.019",
			SystemSlug: "muscular", Region: "Upper Limb", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.22, 1.20, -0.03},
			Description:  "Large three-headed muscle (long, lateral, and medial heads) occupying the entire posterior compartment of the upper arm.",
			Location:     "Posterior aspect of the humerus opposing the anterior biceps brachii compartment.",
			PrimaryFunction: "Chief extensor of the forearm at the elbow joint; long head also assists shoulder extension and adduction.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Long head: infraglenoid tubercle of scapula. Lateral head: posterior humerus superior to radial groove. Medial head: posterior humerus inferior to radial groove."},
				{Type: "insertion", Title: "Insertion", Content: "Superior surface of the olecranon process of the ulna and antebrachial fascia."},
				{Type: "innervation", Title: "Innervation", Content: "Radial nerve (C6, C7, C8)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Profunda brachii (deep brachial) artery."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The triceps tendon reflex primarily evaluates spinal cord segment C7."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.6.02.019); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "rectus-abdominis", Name: "Rectus Abdominis", LatinName: "Musculus rectus abdominis", TA98Code: "A04.5.01.001",
			SystemSlug: "muscular", Region: "Abdomen", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.05, 0.09},
			Description:  "Paired strap muscles running vertically along the anterior abdominal wall, separated medially by the linea alba and segmented by tendinous intersections.",
			Location:     "Anterior midline of the abdomen enclosed within the aponeurotic rectus sheath.",
			PrimaryFunction: "Flexes the thoracolumbar trunk, tilts the pelvis posteriorly, stabilizes core posture, and compresses abdominal viscera.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Pubic symphysis and pubic crest."},
				{Type: "insertion", Title: "Insertion", Content: "Xiphoid process and 5th-7th costal cartilages."},
				{Type: "innervation", Title: "Innervation", Content: "Thoracoabdominal nerves (anterior rami of T7-T11) and subcostal nerve (T12)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Superior epigastric artery and inferior epigastric artery."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Below the arcuate line, the posterior wall of the rectus sheath lacks aponeurotic coverage, leaving only transversalis fascia."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.5.01.001); Clinically Oriented Anatomy."},
			},
		},
		{
			Slug: "external-oblique", Name: "External Abdominal Oblique", LatinName: "Musculus obliquus externus abdominis", TA98Code: "A04.5.01.008",
			SystemSlug: "muscular", Region: "Abdomen", Layer: "superficial-muscular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.11, 1.04, 0.03},
			Description:  "Largest and most superficial of the three flat anterolateral abdominal wall muscles, with fibers angled inferomedially.",
			Location:     "Anterolateral flank extending from the lower eight ribs toward the iliac crest and linea alba.",
			PrimaryFunction: "Contralateral trunk rotation, ipsilateral lateral flexion, trunk flexion, and intra-abdominal pressure support.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "External surfaces of 5th through 12th ribs."},
				{Type: "insertion", Title: "Insertion", Content: "Linea alba, pubic tubercle, and anterior half of iliac crest; inferior edge folds to form the inguinal ligament."},
				{Type: "innervation", Title: "Innervation", Content: "Thoracoabdominal nerves (T7-T11) and subcostal nerve (T12)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Lower posterior intercostal, subcostal, and deep circumflex iliac arteries."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.5.01.008); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "trapezius", Name: "Trapezius", LatinName: "Musculus trapezius", TA98Code: "A04.3.01.001",
			SystemSlug: "muscular", Region: "Thorax & Back", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.37, -0.07},
			Description:  "Broad triangular superficial back muscle spanning from the occipital skull and cervical spine to T12 and the shoulder girdle.",
			Location:     "Superficial posterosuperior thorax and posterior cervical triangle.",
			PrimaryFunction: "Descending fibers elevate scapula; middle fibers retract scapula; ascending fibers depress scapula and rotate glenoid upward.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Medial superior nuchal line, external occipital protuberance, nuchal ligament, and spinous processes C7-T12."},
				{Type: "insertion", Title: "Insertion", Content: "Lateral third of clavicle, acromion, and spine of scapula."},
				{Type: "innervation", Title: "Innervation", Content: "Motor: Spinal accessory nerve (CN XI). Proprioception: C3-C4 spinal nerves."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Transverse cervical (superficial cervical) artery."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Spinal accessory nerve injury in the posterior cervical triangle causes shoulder droop and impaired overhead abduction."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.3.01.001); Gray's Anatomy."},
			},
		},
		{
			Slug: "latissimus-dorsi", Name: "Latissimus Dorsi", LatinName: "Musculus latissimus dorsi", TA98Code: "A04.3.01.006",
			SystemSlug: "muscular", Region: "Thorax & Back", Layer: "superficial-muscular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.08, 1.13, -0.08},
			Description:  "Wide fan-shaped superficial muscle covering the inferior half of the back and converging toward the proximal humerus.",
			Location:     "Posterolateral inferior thorax and lumbar region via the thoracolumbar fascia.",
			PrimaryFunction: "Extends, adducts, and medially rotates the humerus; pulls trunk upward during climbing motions.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Spinous processes T7-T12, thoracolumbar fascia, iliac crest, and inferior 3-4 ribs."},
				{Type: "insertion", Title: "Insertion", Content: "Floor of the intertubercular sulcus of the humerus."},
				{Type: "innervation", Title: "Innervation", Content: "Thoracodorsal nerve (C6, C7, C8)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Thoracodorsal artery."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.3.01.006); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "gluteus-maximus", Name: "Gluteus Maximus", LatinName: "Musculus gluteus maximus", TA98Code: "A04.7.02.006",
			SystemSlug: "muscular", Region: "Pelvis & Lower Limb", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.08, 0.85, -0.07},
			Description:  "Largest and heaviest muscle of the gluteal region, essential for upright human bipedal posture and stair climbing.",
			Location:     "Superficial posterior gluteal region overlying the ischium and piriformis.",
			PrimaryFunction: "Powerful hip extensor and lateral thigh rotator; stabilizes the extended knee via the iliotibial tract.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Posterior ilium behind posterior gluteal line, dorsal sacrum/coccyx, and sacrotuberous ligament."},
				{Type: "insertion", Title: "Insertion", Content: "Iliotibial tract (75%) and gluteal tuberosity of femur (25%)."},
				{Type: "innervation", Title: "Innervation", Content: "Inferior gluteal nerve (L5, S1, S2)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Inferior and superior gluteal arteries."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Intramuscular gluteal injections target the superolateral quadrant to avoid injuring the sciatic nerve deep to the inferior gluteal region."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.7.02.006); Clinically Oriented Anatomy."},
			},
		},
		{
			Slug: "quadriceps-femoris", Name: "Quadriceps Femoris", LatinName: "Musculus quadriceps femoris", TA98Code: "A04.7.02.017",
			SystemSlug: "muscular", Region: "Lower Limb", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.10, 0.66, 0.04},
			Description:  "Four-part anterior thigh extensor group (rectus femoris, vastus lateralis, vastus medialis, vastus intermedius) converging into the quadriceps tendon.",
			Location:     "Anterior compartment of the thigh surrounding the femoral shaft.",
			PrimaryFunction: "Primary extensor of the knee joint; rectus femoris also flexes the hip joint.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Rectus femoris: AIIS and acetabular rim. Vastus muscles: intertrochanteric line, linea aspera, and femoral shaft."},
				{Type: "insertion", Title: "Insertion", Content: "Base of patella and onto the tibial tuberosity via the patellar ligament."},
				{Type: "innervation", Title: "Innervation", Content: "Femoral nerve (L2, L3, L4)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Lateral femoral circumflex and profunda femoris arteries."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Patellar tendon reflex tests the integrity of L2-L4 spinal segments and the femoral nerve."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.7.02.017); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "gastrocnemius", Name: "Gastrocnemius", LatinName: "Musculus gastrocnemius", TA98Code: "A04.7.02.044",
			SystemSlug: "muscular", Region: "Lower Limb", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.09, 0.34, -0.04},
			Description:  "Superficial two-headed fusiform calf muscle forming the bulk of the posterior leg contour and joining the soleus at the calcaneal tendon.",
			Location:     "Superficial posterior compartment of the lower leg spanning knee and ankle joints.",
			PrimaryFunction: "Rapid plantarflexion of the ankle during running/jumping and assists knee flexion.",
			Details: []detailSeed{
				{Type: "origin", Title: "Origin", Content: "Lateral head: lateral femoral condyle. Medial head: popliteal surface above medial femoral condyle."},
				{Type: "insertion", Title: "Insertion", Content: "Posterior calcaneus via the calcaneal (Achilles) tendon."},
				{Type: "innervation", Title: "Innervation", Content: "Tibial nerve (S1, S2)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Sural branches of the popliteal artery."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Calcaneal tendon integrity is tested clinically with the Thompson squeeze test."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.7.02.044); Gray's Anatomy."},
			},
		},
		{
			Slug: "heart", Name: "Heart", LatinName: "Cor", TA98Code: "A12.1.00.001",
			SystemSlug: "cardiovascular", Region: "Thorax (Mediastinum)", Layer: "vascular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.02, 1.25, 0.03},
			Description:  "Four-chambered fibromuscular pump positioned obliquely inside the middle mediastinum enclosed by the pericardial sac.",
			Location:     "Middle mediastinum posterior to the sternum and costal cartilages 3-6, with two-thirds of its mass left of midline.",
			PrimaryFunction: "Propels deoxygenated blood through the pulmonary circuit and oxygenated blood through the systemic aorta.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Position", Content: "Base faces posteriorly/right (T6-T9); apex points anteriorly, inferiorly, and left to the 5th intercostal space."},
				{Type: "internal_structures", Title: "Internal Structures", Content: "Right/left atria, right/left ventricles, tricuspid, pulmonary, mitral, and aortic valves, and SA/AV conduction nodes."},
				{Type: "blood_supply", Title: "Coronary Supply", Content: "Left and right coronary arteries arising from the aortic sinuses immediately distal to the aortic valve."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Auscultation landmarks differ from anatomical valve positions: mitral valve is heard best at the left 5th intercostal midclavicular line."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.1.00.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "trachea", Name: "Trachea (Windpipe)", LatinName: "Trachea", TA98Code: "A06.3.01.001",
			SystemSlug: "respiratory", Region: "Neck & Thorax", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.38, 0.02},
			Description:  "Fibrocartilaginous airway tube reinforced by 16-20 incomplete C-shaped hyaline cartilage rings descending into the superior mediastinum.",
			Location:     "Anterior midline of lower neck and superior mediastinum from C6 (cricoid) to T4/T5 carina, anterior to the esophagus.",
			PrimaryFunction: "Conducts, warms, humidifies, and filters inspired air between the larynx and primary bronchi.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Position", Content: "Extends ~10-12 cm from cricoid cartilage (C6) to bifurcation at the sternal angle level (T4-T5)."},
				{Type: "internal_structures", Title: "Internal Structures", Content: "Pseudostratified ciliated columnar epithelium, C-shaped hyaline cartilage rings, trachealis smooth muscle posteriorly, and internal carina ridge."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Inferior thyroid arteries and bronchial arteries."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "The right main bronchus is wider, shorter, and more vertical than the left, making aspirated foreign bodies more likely to enter the right lung."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A06.3.01.001); Gray's Anatomy."},
			},
		},
		{
			Slug: "lungs", Name: "Lungs (Right & Left)", LatinName: "Pulmones", TA98Code: "A06.5.01.001",
			SystemSlug: "respiratory", Region: "Thorax", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0, 1.26, 0.01},
			Description:  "Paired spongy elastic organs occupying the bilateral pleural cavities; the right lung has three lobes while the left lung has two lobes and a cardiac notch.",
			Location:     "Lateral thoracic cavities flanking the mediastinum, resting on the thoracic diaphragm and bounded by the rib cage.",
			PrimaryFunction: "Site of alveolar-capillary external respiration: oxygen uptake into hemoglobin and carbon dioxide elimination.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Position", Content: "Apex rises above the first rib into the root of the neck; concave diaphragmatic base rests on the diaphragm."},
				{Type: "internal_structures", Title: "Internal Structures", Content: "Right superior/middle/inferior lobes separated by horizontal and oblique fissures; left superior/inferior lobes with lingula and cardiac notch."},
				{Type: "blood_supply", Title: "Dual Vascular Supply", Content: "Pulmonary arteries/veins for gas exchange; bronchial arteries from thoracic aorta for parenchymal nutrition."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Each lung contains 10 bronchopulmonary segments, allowing targeted surgical segmentectomy without removing an entire lobe."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A06.5.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "liver", Name: "Liver", LatinName: "Hepar", TA98Code: "A05.8.01.001",
			SystemSlug: "digestive", Region: "Abdomen", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{-0.04, 1.12, 0.03},
			Description:  "The largest internal visceral organ and metabolic gland in the body, wedged beneath the right dome of the diaphragm.",
			Location:     "Predominantly Right Upper Quadrant (right hypochondrium and epigastrium), protected by the lower right rib cage.",
			PrimaryFunction: "Bile synthesis, nutrient metabolism, plasma protein production, detoxification, glycogen storage, and portal venous filtration.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Position", Content: "Diaphragmatic surface contacts the diaphragm; visceral surface relates to stomach, duodenum, gallbladder, and right kidney."},
				{Type: "internal_structures", Title: "Internal Structures", Content: "Anatomical right, left, caudate, and quadrate lobes; eight Couinaud functional segments; portal triads."},
				{Type: "blood_supply", Title: "Dual Blood Supply", Content: "Hepatic portal vein (~75% nutrient-rich venous blood) and proper hepatic artery (~25% oxygenated blood), draining via hepatic veins into IVC."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Couinaud segmental anatomy allows independent hepatic resections based on portal pedicle and hepatic vein boundaries."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.8.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "stomach", Name: "Stomach", LatinName: "Gaster", TA98Code: "A05.5.01.001",
			SystemSlug: "digestive", Region: "Abdomen", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.04, 1.10, 0.02},
			Description:  "J-shaped muscular dilation of the gastrointestinal tract linking the distal esophagus to the proximal duodenum.",
			Location:     "Left Upper Quadrant (epigastric and left hypochondriac regions) inferior to the left hemidiaphragm and anterior to the pancreas.",
			PrimaryFunction: "Mechanical churning and enzymatic/hydrochloric acid digestion converting ingested food into chyme.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Position", Content: "Divided into cardia, fundus, body, pyloric antrum, and pyloric canal bounded by lesser and greater curvatures."},
				{Type: "internal_structures", Title: "Internal Structures", Content: "Three smooth muscle layers (oblique, circular, longitudinal) and folded gastric rugae mucosa."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Celiac trunk branches: left/right gastric arteries along lesser curvature; left/right gastro-omental and short gastric arteries."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Posterior gastric ulcers can erode directly into the splenic artery lying immediately posterior in the stomach bed."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.5.01.001); Clinically Oriented Anatomy."},
			},
		},
		{
			Slug: "brain", Name: "Brain (Encephalon)", LatinName: "Encephalon", TA98Code: "A14.1.03.001",
			SystemSlug: "nervous", Region: "Head (Cranial Cavity)", Layer: "nervous", Difficulty: "intermediate",
			CameraTarget: [3]float64{0, 1.65, 0.01},
			Description:  "Central integrative organ of the nervous system housed within the neurocranium, composed of paired cerebral hemispheres, diencephalon, cerebellum, and brainstem.",
			Location:     "Intracranial cavity protected by the skull, meninges (dura, arachnoid, pia), and cerebrospinal fluid.",
			PrimaryFunction: "Orchestrates cognition, memory, conscious sensory perception, voluntary motor planning, coordination, and vital autonomic cardiorespiratory centers.",
			Details: []detailSeed{
				{Type: "anatomical_position", Title: "Anatomical Organization", Content: "Paired cerebral hemispheres (frontal, parietal, temporal, occipital lobes), posterior fossa cerebellum, and midbrain/pons/medulla brainstem."},
				{Type: "pathway", Title: "Vascular & CSF Pathways", Content: "Cerebrospinal fluid flows from lateral ventricles through third and fourth ventricles into the subarachnoid space."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Internal carotid arteries (anterior/middle cerebral) and vertebrobasilar system (posterior cerebral) connected via the Circle of Willis."},
				{Type: "functional_classification", Title: "Functional Classification", Content: "Central nervous system (CNS) somatic, special sensory, executive, and autonomic integration center."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.03.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "scapula", Name: "Scapula (Shoulder Blade)", LatinName: "Scapula", TA98Code: "A02.4.01.001",
			SystemSlug: "skeletal", Region: "Upper Limb & Shoulder", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0.16, 1.34, -0.08},
			Description:  "Flat triangular bone on the posterolateral thoracic wall connecting the humerus and clavicle within the pectoral girdle.",
			Location:     "Posterolateral thorax overlying ribs 2 through 7.",
			PrimaryFunction: "Provides the glenoid cavity for glenohumeral articulation and attachment for rotator cuff and scapular stabilizer muscles.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Scapular spine, acromion, coracoid process, glenoid cavity, supraspinous and infraspinous fossae."},
				{Type: "articulations", Title: "Articulations", Content: "Glenohumeral joint (with humeral head) and acromioclavicular joint (with lateral clavicle)."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Weakness of serratus anterior (long thoracic nerve injury) produces medial winging of the scapula."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.4.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "patella", Name: "Patella (Kneecap)", LatinName: "Patella", TA98Code: "A02.5.05.001",
			SystemSlug: "skeletal", Region: "Lower Limb & Knee", Layer: "skeletal", Difficulty: "beginner",
			CameraTarget: [3]float64{0.09, 0.50, 0.05},
			Description:  "Largest sesamoid bone in the human body, embedded within the quadriceps femoris tendon anterior to the distal femur.",
			Location:     "Anterior aspect of the knee joint, articulating with the femoral trochlea.",
			PrimaryFunction: "Increases the mechanical lever arm of the quadriceps femoris during knee extension and shields the anterior knee joint.",
			Details: []detailSeed{
				{Type: "landmarks", Title: "Anatomical Landmarks", Content: "Superior base, inferior apex, medial and lateral articular facets, and anterior convex surface."},
				{Type: "articulations", Title: "Articulations", Content: "Patellofemoral articulation with the patellar surface of the distal femur."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Lateral patellar tracking or dislocation commonly relates to vastus medialis obliquus imbalance or shallow trochlear groove."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A02.5.05.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "pancreas", Name: "Pancreas", LatinName: "Pancreas", TA98Code: "A05.9.01.001",
			SystemSlug: "digestive", Region: "Abdomen (Retroperitoneal)", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.02, 1.07, -0.01},
			Description:  "Lobulated retroperitoneal mixed exocrine-endocrine gland extending transversely from the duodenal C-loop to the splenic hilum.",
			Location:     "Posterior abdominal wall at L1-L2, posterior to the stomach.",
			PrimaryFunction: "Secretes digestive enzymes (amylase, lipase, proteases) into the duodenum and endocrine hormones (insulin, glucagon) into the blood.",
			Details: []detailSeed{
				{Type: "internal_structures", Title: "Anatomical Regions", Content: "Head (with uncinate process), neck, body, and tail traversed by the main pancreatic duct (of Wirsung)."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Pancreaticoduodenal arcades (celiac & SMA) for the head; splenic artery branches for the body and tail."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Retroperitoneal inflammation (pancreatitis) classically produces epigastric pain radiating to the mid-back."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.9.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "kidneys", Name: "Kidneys (Right & Left)", LatinName: "Renes", TA98Code: "A08.1.01.001",
			SystemSlug: "urinary", Region: "Abdomen (Retroperitoneal)", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.08, 1.07, -0.04},
			Description:  "Paired bean-shaped retroperitoneal organs responsible for blood filtration, electrolyte homeostasis, acid-base regulation, and urine production.",
			Location:     "Posterior abdominal wall flanking T12-L3; the right kidney sits slightly lower due to the liver.",
			PrimaryFunction: "Filters plasma across ~1 million nephrons per kidney, excreting metabolic wastes and regulating blood pressure via renin.",
			Details: []detailSeed{
				{Type: "internal_structures", Title: "Internal Organization", Content: "Outer renal cortex, inner renal medulla (pyramids), renal calyces, and renal pelvis exiting at the hilum."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Paired renal arteries branching directly from the abdominal aorta; renal veins draining to the IVC."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Costovertebral angle tenderness (Murphy's punch sign) localizes acute pyelonephritis or obstructive nephrolithiasis."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A08.1.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "urinary-bladder", Name: "Urinary Bladder", LatinName: "Vesica urinaria", TA98Code: "A08.3.01.001",
			SystemSlug: "urinary", Region: "Pelvis", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 0.88, 0.04},
			Description:  "Distensible subperitoneal muscular reservoir formed by smooth detrusor muscle and lined with transitional urothelium.",
			Location:     "Anterior pelvic cavity immediately posterior to the pubic symphysis.",
			PrimaryFunction: "Stores urine delivered via the bilateral ureters and expels it through the urethra during coordinated micturition.",
			Details: []detailSeed{
				{Type: "internal_structures", Title: "Internal Features", Content: "Apex, body, fundus, neck, and smooth internal trigone bounded by the two ureteric orifices and internal urethral orifice."},
				{Type: "blood_supply", Title: "Blood Supply & Innervation", Content: "Superior and inferior vesical arteries (internal iliac); parasympathetic S2-S4 pelvic splanchnics drive detrusor contraction."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "When distended, the bladder dome rises above the pubic symphysis, enabling suprapubic catheterization without entering the peritoneum."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A08.3.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
		{
			Slug: "spleen", Name: "Spleen", LatinName: "Splen", TA98Code: "A13.2.01.001",
			SystemSlug: "lymphatic", Region: "Abdomen (LUQ)", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.11, 1.11, -0.02},
			Description:  "Largest secondary lymphoid organ in the body, filtering senescent erythrocytes and mounting immune responses to blood-borne pathogens.",
			Location:     "Left upper quadrant (left hypochondrium) deep to ribs 9-11, lateral to the stomach and left kidney.",
			PrimaryFunction: "Clears aged red blood cells (red pulp), initiates adaptive immune responses (white pulp), and acts as a platelet reservoir.",
			Details: []detailSeed{
				{Type: "internal_structures", Title: "Parenchymal Architecture", Content: "Fibroelastic capsule with trabeculae enclosing lymphoid white pulp and sinusoidal macrophage-rich red pulp."},
				{Type: "blood_supply", Title: "Blood Supply", Content: "Tortuous splenic artery from the celiac trunk; splenic vein joins the superior mesenteric vein to form the portal vein."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Fractures of left ribs 9-11 carry high risk of splenic laceration and intraperitoneal hemorrhage."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A13.2.01.001); Gray's Anatomy, 42nd Ed."},
			},
		},
	}
}


// ensurePhase2CatalogUpgraded idempotently upgrades older Phase 1 databases (29 structures)
// to the Phase 2 BodyParts3D catalog (35 structures + urinary/lymphatic 3D support) without
// modifying or deleting any existing user data.
func ensurePhase2CatalogUpgraded(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.BodySystem{}).
			Where("slug IN ?", []string{"urinary", "lymphatic"}).
			Update("has_3d_support", true).Error; err != nil {
			return err
		}

		var systems []models.BodySystem
		if err := tx.Find(&systems).Error; err != nil {
			return err
		}
		sysBySlug := make(map[string]models.BodySystem, len(systems))
		for _, s := range systems {
			sysBySlug[s.Slug] = s
		}

		var phase2Model models.AnatomyModel
		if err := tx.Where("name = ?", "human-anatomy-phase2").First(&phase2Model).Error; err != nil {
			if err != gorm.ErrRecordNotFound {
				return err
			}
			modelMeta, _ := json.Marshal(map[string]any{
				"coordinate_system": "Y-up standard anatomical position",
				"source":            "BodyParts3D v4.0 (DBCLS, CC BY 4.0)",
				"mesh_count":        35,
				"total_vertices":    442237,
				"total_triangles":   147422,
				"compression":       "EXT_meshopt_compression",
				"validated":         true,
			})
			phase2Model = models.AnatomyModel{
				Name:          "human-anatomy-phase2",
				Version:       "2.0.0",
				AssetURL:      "/models/human-anatomy-phase2.glb",
				Format:        "GLB",
				FileSize:      3985772,
				ModelMetadata: string(modelMeta),
				Status:        "validated",
			}
			if err := tx.Create(&phase2Model).Error; err != nil {
				return err
			}
		}

		for _, item := range getValidatedStructureSeeds() {
			var existing models.AnatomicalStructure
			err := tx.Where("slug = ?", item.Slug).First(&existing).Error
			if err == nil {
				continue
			}
			if err != gorm.ErrRecordNotFound {
				return err
			}

			sys, ok := sysBySlug[item.SystemSlug]
			if !ok {
				continue
			}
			camJSON, _ := json.Marshal(item.CameraTarget)
			modelID := phase2Model.ID

			record := models.AnatomicalStructure{
				Slug:             item.Slug,
				Name:             item.Name,
				LatinName:        item.LatinName,
				TA98Code:         item.TA98Code,
				SystemID:         sys.ID,
				Region:           item.Region,
				Layer:            item.Layer,
				DifficultyLevel:  item.Difficulty,
				Description:      item.Description,
				Location:         item.Location,
				PrimaryFunction:  item.PrimaryFunction,
				MeshName:         item.Slug,
				ModelID:          &modelID,
				Has3DMesh:        true,
				CameraTargetJSON: string(camJSON),
			}
			if err := tx.Create(&record).Error; err != nil {
				return fmt.Errorf("upgrade structure %s: %w", item.Slug, err)
			}

			for idx, d := range item.Details {
				detail := models.StructureDetail{
					StructureID: record.ID,
					DetailType:  d.Type,
					Title:       d.Title,
					Content:     d.Content,
					SortOrder:   idx + 1,
				}
				if err := tx.Create(&detail).Error; err != nil {
					return err
				}
			}

			var existingMesh models.ModelMesh
			if mErr := tx.Where("mesh_identifier = ?", item.Slug).First(&existingMesh).Error; mErr == gorm.ErrRecordNotFound {
				mesh := models.ModelMesh{
					ModelID:           phase2Model.ID,
					StructureID:       record.ID,
					MeshName:          item.Slug,
					MeshIdentifier:    item.Slug,
					VisibilityDefault: true,
				}
				if err := tx.Create(&mesh).Error; err != nil {
					return err
				}
			}
		}

		return nil
	})
}
