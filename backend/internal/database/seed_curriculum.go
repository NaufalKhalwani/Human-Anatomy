package database

import (
	"encoding/json"
	"fmt"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
)

type curriculumLessonSeed struct {
	Slug             string
	Title            string
	Description      string
	Content          string
	Objectives       []string
	EstimatedMinutes int
	CheckpointPrompt string
	ReferencesText   string
	SortOrder        int
	StructureSlugs   []string
}

type curriculumModuleSeed struct {
	Slug        string
	Title       string
	Description string
	SortOrder   int
	Lessons     []curriculumLessonSeed
}

type curriculumPathSeed struct {
	Slug             string
	Title            string
	Description      string
	DifficultyLevel  string
	EstimatedMinutes int
	Objectives       []string
	RelatedSystems   []string
	Modules          []curriculumModuleSeed
}

// SeedPhase3Curriculum idempotently upserts the Phase 3.1A curriculum
// (4 paths, 11 modules, 22 lessons, and lesson_structures links across all 35 verified 3D structures)
// without removing or overwriting unrelated existing records.
func SeedPhase3Curriculum(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		if err := seedPhase3CurriculumTx(tx); err != nil {
			return err
		}
		if err := seedPhase3AssessmentsTx(tx); err != nil {
			return err
		}
		return seedPhase3FlashcardsTx(tx)
	})
}

func seedPhase3CurriculumTx(tx *gorm.DB) error {
	var allStructures []models.AnatomicalStructure
	if err := tx.Find(&allStructures).Error; err != nil {
		return fmt.Errorf("load anatomical structures for curriculum seed: %w", err)
	}
	structBySlug := make(map[string]models.AnatomicalStructure, len(allStructures))
	for _, st := range allStructures {
		structBySlug[st.Slug] = st
	}

	curriculum := getPhase3CurriculumSeeds()

	for _, pSeed := range curriculum {
		objJSON, _ := json.Marshal(pSeed.Objectives)
		sysJSON, _ := json.Marshal(pSeed.RelatedSystems)

		var lp models.LearningPath
		err := tx.Where("slug = ?", pSeed.Slug).First(&lp).Error
		if err != nil {
			if err != gorm.ErrRecordNotFound {
				return fmt.Errorf("lookup learning path %s: %w", pSeed.Slug, err)
			}
			lp = models.LearningPath{
				Slug:               pSeed.Slug,
				Title:              pSeed.Title,
				Description:        pSeed.Description,
				DifficultyLevel:    pSeed.DifficultyLevel,
				ObjectivesJSON:     string(objJSON),
				EstimatedMinutes:   pSeed.EstimatedMinutes,
				RelatedSystemsJSON: string(sysJSON),
			}
			if err := tx.Create(&lp).Error; err != nil {
				return fmt.Errorf("create learning path %s: %w", pSeed.Slug, err)
			}
		} else {
			lp.Title = pSeed.Title
			lp.Description = pSeed.Description
			lp.DifficultyLevel = pSeed.DifficultyLevel
			lp.ObjectivesJSON = string(objJSON)
			lp.EstimatedMinutes = pSeed.EstimatedMinutes
			lp.RelatedSystemsJSON = string(sysJSON)
			if err := tx.Save(&lp).Error; err != nil {
				return fmt.Errorf("update learning path %s: %w", pSeed.Slug, err)
			}
		}

		for _, mSeed := range pSeed.Modules {
			var mod models.LearningModule
			err := tx.Where("slug = ?", mSeed.Slug).First(&mod).Error
			if err != nil {
				if err != gorm.ErrRecordNotFound {
					return fmt.Errorf("lookup learning module %s: %w", mSeed.Slug, err)
				}
				mod = models.LearningModule{
					LearningPathID: lp.ID,
					Slug:           mSeed.Slug,
					Title:          mSeed.Title,
					Description:    mSeed.Description,
					SortOrder:      mSeed.SortOrder,
				}
				if err := tx.Create(&mod).Error; err != nil {
					return fmt.Errorf("create learning module %s: %w", mSeed.Slug, err)
				}
			} else {
				mod.LearningPathID = lp.ID
				mod.Title = mSeed.Title
				mod.Description = mSeed.Description
				mod.SortOrder = mSeed.SortOrder
				if err := tx.Save(&mod).Error; err != nil {
					return fmt.Errorf("update learning module %s: %w", mSeed.Slug, err)
				}
			}

			for _, lSeed := range mSeed.Lessons {
				lObjJSON, _ := json.Marshal(lSeed.Objectives)
				chkJSON, _ := json.Marshal(map[string]string{"prompt": lSeed.CheckpointPrompt})
				slugCopy := lSeed.Slug
				modID := mod.ID

				var lesson models.Lesson
				err := tx.Where("slug = ?", lSeed.Slug).First(&lesson).Error
				if err != nil {
					if err != gorm.ErrRecordNotFound {
						return fmt.Errorf("lookup lesson %s: %w", lSeed.Slug, err)
					}
					lesson = models.Lesson{
						LearningPathID:   lp.ID,
						ModuleID:         &modID,
						Slug:             &slugCopy,
						Title:            lSeed.Title,
						Description:      lSeed.Description,
						Content:          lSeed.Content,
						ObjectivesJSON:   string(lObjJSON),
						EstimatedMinutes: lSeed.EstimatedMinutes,
						CheckpointJSON:   string(chkJSON),
						ReferencesText:   lSeed.ReferencesText,
						SortOrder:        lSeed.SortOrder,
					}
					if err := tx.Create(&lesson).Error; err != nil {
						return fmt.Errorf("create lesson %s: %w", lSeed.Slug, err)
					}
				} else {
					lesson.LearningPathID = lp.ID
					lesson.ModuleID = &modID
					lesson.Title = lSeed.Title
					lesson.Description = lSeed.Description
					lesson.Content = lSeed.Content
					lesson.ObjectivesJSON = string(lObjJSON)
					lesson.EstimatedMinutes = lSeed.EstimatedMinutes
					lesson.CheckpointJSON = string(chkJSON)
					lesson.ReferencesText = lSeed.ReferencesText
					lesson.SortOrder = lSeed.SortOrder
					if err := tx.Save(&lesson).Error; err != nil {
						return fmt.Errorf("update lesson %s: %w", lSeed.Slug, err)
					}
				}

				for idx, stSlug := range lSeed.StructureSlugs {
					st, ok := structBySlug[stSlug]
					if !ok || !st.Has3DMesh {
						return fmt.Errorf("lesson %s references unsupported or missing 3D structure %q", lSeed.Slug, stSlug)
					}

					var link models.LessonStructure
					err := tx.Where("lesson_id = ? AND structure_id = ?", lesson.ID, st.ID).First(&link).Error
					if err == gorm.ErrRecordNotFound {
						link = models.LessonStructure{
							LessonID:    lesson.ID,
							StructureID: st.ID,
							SortOrder:   idx + 1,
						}
						if err := tx.Create(&link).Error; err != nil {
							return fmt.Errorf("link lesson %s -> %s: %w", lSeed.Slug, stSlug, err)
						}
					} else if err != nil {
						return fmt.Errorf("lookup lesson_structure %s -> %s: %w", lSeed.Slug, stSlug, err)
					}
				}
			}
		}
	}

	return nil
}

func getPhase3CurriculumSeeds() []curriculumPathSeed {
	return []curriculumPathSeed{
		{
			Slug:             "skeletal-foundations",
			Title:            "Axial & Appendicular Skeletal Foundations",
			Description:      "Master the 14 verified osteological structures spanning the cranium, vertebral column, thoracic cage, pectoral girdle, pelvic ring, and limb bones.",
			DifficultyLevel:  "beginner",
			EstimatedMinutes: 45,
			Objectives: []string{
				"Distinguish axial and appendicular skeletal divisions in standard anatomical position.",
				"Trace regional vertebral progression from cervical to lumbar and sacral segments.",
				"Identify major limb girdles and joint-forming bones in the 3D Explorer.",
			},
			RelatedSystems: []string{"skeletal"},
			Modules: []curriculumModuleSeed{
				{
					Slug:        "skeletal-m1-axial-cranium-spine",
					Title:       "Axial Cranium & Vertebral Column",
					Description: "Examine cranial protection and the segmented vertebral column supporting upright posture.",
					SortOrder:   1,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l01-cranial-vault-mandible",
							Title:            "Cranial Vault & Mandible Orientation",
							Description:      "Identify the neurocranium and viscerocranium protecting the encephalon and cranial special senses.",
							Content:          "The skull (Cranium) combines the rigid neurocranium housing the brain with the viscerocranium and mobile mandible. Its base transmits axial weight onto the atlas (C1).",
							Objectives:       []string{"Locate neurocranium vs. mandible in 3D", "Recognize TA98 A02.1.00.001"},
							EstimatedMinutes: 7,
							CheckpointPrompt: "Which skeletal structure articulates inferiorly with the atlas (C1)?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.1.00.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        1,
							StructureSlugs:   []string{"skull"},
						},
						{
							Slug:             "l02-regional-vertebral-column",
							Title:            "Regional Spine — Cervical, Thoracic & Lumbar",
							Description:      "Compare cervical mobility, thoracic costal facets, and lumbar weight-bearing vertebral bodies.",
							Content:          "The vertebral column distributes axial load through seven cervical (C1-C7), twelve thoracic (T1-T12), and five lumbar (L1-L5) vertebrae terminating in the sacrum.",
							Objectives:       []string{"Contrast C1-C7, T1-T12, and L1-L5/Sacrum", "Inspect spinal curves from lateral view"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Which vertebral region bears the largest compressive body load?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.2.02.001–A02.2.04.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        2,
							StructureSlugs:   []string{"cervical-spine", "thoracic-spine", "lumbar-spine"},
						},
					},
				},
				{
					Slug:        "skeletal-m2-thorax-pectoral-limb",
					Title:       "Thoracic Cage & Pectoral Girdle",
					Description: "Study anterior sternocostal protection and upper extremity suspension from clavicle to forearm.",
					SortOrder:   2,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l03-sternum-costal-protection",
							Title:            "Sternum & Costal Protection",
							Description:      "Inspect how the sternum and twelve bilateral ribs enclose the cardiopulmonary cavity.",
							Content:          "The sternum (manubrium, body, xiphoid process) anchors costal cartilages of true ribs 1-7 anteriorly while ribs articulate posteriorly with thoracic vertebrae.",
							Objectives:       []string{"Identify sternoclavicular and sternocostal junctions", "Isolate the rib cage in 3D"},
							EstimatedMinutes: 7,
							CheckpointPrompt: "Which sternal segment articulates directly with the medial clavicles?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.3.03.001, A02.3.04.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        3,
							StructureSlugs:   []string{"sternum", "rib-cage"},
						},
						{
							Slug:             "l04-pectoral-girdle-upper-limb",
							Title:            "Clavicle, Scapula & Upper Limb Framework",
							Description:      "Trace force transmission from the axial sternum across the clavicle, scapula, humerus, and radius-ulna.",
							Content:          "The clavicle acts as a horizontal strut holding the scapula laterally; the glenohumeral joint prioritizes multi-axial mobility while the radius and ulna enable pronation-supination.",
							Objectives:       []string{"Locate clavicle and scapula in posterior/anterior views", "Distinguish humerus from radius-ulna"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Which bone links the axial sternum to the acromion of the scapula?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.4.01.001–A02.4.05.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        4,
							StructureSlugs:   []string{"clavicle", "scapula", "humerus", "radius-ulna"},
						},
					},
				},
				{
					Slug:        "skeletal-m3-pelvis-lower-limb",
					Title:       "Pelvic Girdle & Lower Limb",
					Description: "Analyze axial weight transfer through the pelvic ring, femur, patella, and crural bones.",
					SortOrder:   3,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l05-pelvic-ring-weight-transfer",
							Title:            "Pelvic Ring & Weight Transfer",
							Description:      "Inspect the bilateral hip bones uniting anteriorly at the pubic symphysis and posteriorly with the sacrum.",
							Content:          "The pelvic girdle (Cingulum pelvicum) forms a closed osseous basin transferring trunk load into both acetabula while shielding the urinary bladder.",
							Objectives:       []string{"Frame the pelvic girdle in 3D", "Trace load path from lumbar-sacral junction to hip"},
							EstimatedMinutes: 7,
							CheckpointPrompt: "Which joint socket on the lateral pelvic bone receives the femoral head?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.5.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        5,
							StructureSlugs:   []string{"pelvis"},
						},
						{
							Slug:             "l06-femur-patella-tibia-fibula",
							Title:            "Femur, Patella & Tibia-Fibula Mechanics",
							Description:      "Examine the longest tubular bone, the knee sesamoid lever, and distal crural load transmission.",
							Content:          "The femur transmits weight from hip to tibial plateau; the patella increases quadriceps extension leverage anteriorly; the tibia bears primary axial load while the fibula stabilizes the ankle.",
							Objectives:       []string{"Identify femur, patella, and tibia-fibula in 3D", "Explain the patella's mechanical role"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "What is the primary mechanical function of the patella within the quadriceps tendon?",
							ReferencesText:   "Terminologia Anatomica (TA98: A02.5.04.001–A02.5.06.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        6,
							StructureSlugs:   []string{"femur", "patella", "tibia-fibula"},
						},
					},
				},
			},
		},
		{
			Slug:             "muscular-mechanics",
			Title:            "Functional Muscular Anatomy",
			Description:      "Study origin, insertion, innervation, and agonist-antagonist mechanics across all 11 verified skeletal muscle groups.",
			DifficultyLevel:  "intermediate",
			EstimatedMinutes: 50,
			Objectives: []string{
				"Contrast anterior flexor and posterior extensor compartments in upper and lower limbs.",
				"Connect superficial trunk and back sheets to skeletal attachment landmarks.",
				"Correlate major peripheral nerves with their target muscle groups.",
			},
			RelatedSystems: []string{"muscular", "skeletal"},
			Modules: []curriculumModuleSeed{
				{
					Slug:        "muscular-m1-shoulder-brachial",
					Title:       "Shoulder & Brachial Compartments",
					Description: "Explore anterior chest, shoulder abductor, and arm flexor/extensor mechanics.",
					SortOrder:   1,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l07-pectoralis-major-deltoid",
							Title:            "Anterior Thorax & Shoulder — Pectoralis Major & Deltoid",
							Description:      "Compare clavicular/sternocostal adduction with multipennate shoulder abduction.",
							Content:          "Pectoralis major adducts and medially rotates the humerus from the sternum and clavicle; the deltoid drapes over the glenohumeral joint from clavicle and scapula to abduct the arm.",
							Objectives:       []string{"Locate pectoralis major and deltoid in 3D", "Trace shared clavicular and humeral attachments"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Which nerve innervates the deltoid muscle?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.4.01.002, A04.6.02.002); Gray's Anatomy, 42nd Ed.",
							SortOrder:        1,
							StructureSlugs:   []string{"pectoralis-major", "deltoid", "clavicle", "scapula", "humerus"},
						},
						{
							Slug:             "l08-biceps-triceps-brachii",
							Title:            "Elbow Flexors vs. Extensors — Biceps & Triceps Brachii",
							Description:      "Contrast anterior brachial flexion/supination with posterior elbow extension.",
							Content:          "Biceps brachii (musculocutaneous nerve) flexes the elbow and supinates the forearm; triceps brachii (radial nerve) opposes it by inserting onto the ulnar olecranon.",
							Objectives:       []string{"Isolate biceps and triceps brachii in 3D", "Identify opposing innervation territories"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Where does the distal tendon of the triceps brachii insert?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.6.02.013, A04.6.02.019); Gray's Anatomy, 42nd Ed.",
							SortOrder:        2,
							StructureSlugs:   []string{"biceps-brachii", "triceps-brachii", "humerus", "radius-ulna"},
						},
					},
				},
				{
					Slug:        "muscular-m2-trunk-superficial-back",
					Title:       "Trunk Wall & Superficial Back",
					Description: "Analyze core stabilization columns, oblique rotation sheets, and broad dorsal muscles.",
					SortOrder:   2,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l09-rectus-abdominis-external-oblique",
							Title:            "Abdominal Wall — Rectus Abdominis & External Oblique",
							Description:      "Study anterior trunk flexion, pelvic stabilization, and diagonal contralateral rotation.",
							Content:          "Rectus abdominis runs vertically from pubic symphysis to costal cartilages, flanked laterally by the external abdominal oblique sheets that stabilize intra-abdominal pressure.",
							Objectives:       []string{"Inspect anterior and lateral abdominal layers", "Explain trunk flexion vs. rotation"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Which muscle forms the paired vertical midline columns of the anterior abdominal wall?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.5.01.001, A04.5.01.008); Gray's Anatomy, 42nd Ed.",
							SortOrder:        3,
							StructureSlugs:   []string{"rectus-abdominis", "external-oblique", "pelvis"},
						},
						{
							Slug:             "l10-trapezius-latissimus-dorsi",
							Title:            "Posterior Back — Trapezius & Latissimus Dorsi",
							Description:      "Examine scapular elevation/retraction and broad thoracolumbar humeral adduction.",
							Content:          "Trapezius (CN XI) spans from occiput and spinous processes to the scapula and clavicle; latissimus dorsi extends broadly from the thoracolumbar fascia to adduct and extend the humerus.",
							Objectives:       []string{"Rotate to Back view to inspect trapezius and latissimus dorsi", "Relate attachments to thoracic spine and scapula"},
							EstimatedMinutes: 9,
							CheckpointPrompt: "Which cranial nerve supplies primary motor innervation to the trapezius?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.3.01.001, A04.3.01.006); Gray's Anatomy, 42nd Ed.",
							SortOrder:        4,
							StructureSlugs:   []string{"trapezius", "latissimus-dorsi", "thoracic-spine", "scapula"},
						},
					},
				},
				{
					Slug:        "muscular-m3-gluteal-lower-limb",
					Title:       "Gluteal & Lower Limb Movers",
					Description: "Investigate hip extension, knee extension, and plantarflexion power generators.",
					SortOrder:   3,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l11-gluteus-maximus-quadriceps",
							Title:            "Hip Extension & Knee Extension — Gluteus Maximus & Quadriceps",
							Description:      "Compare posterior hip extensor torque with anterior thigh knee extension across the patella.",
							Content:          "Gluteus maximus extends and externally rotates the hip from pelvis to femur; quadriceps femoris (femoral nerve) converges across the patella onto the tibial tuberosity.",
							Objectives:       []string{"Inspect gluteus maximus from Back view and quadriceps from Front view", "Trace quadriceps force across the patella"},
							EstimatedMinutes: 9,
							CheckpointPrompt: "Which nerve innervates all four heads of the quadriceps femoris?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.7.02.006, A04.7.02.017); Gray's Anatomy, 42nd Ed.",
							SortOrder:        5,
							StructureSlugs:   []string{"gluteus-maximus", "quadriceps-femoris", "pelvis", "femur", "patella", "tibia-fibula"},
						},
						{
							Slug:             "l12-gastrocnemius-posterior-leg",
							Title:            "Posterior Leg — Gastrocnemius Plantarflexion",
							Description:      "Study the biarticular calf muscle crossing both knee and ankle joints.",
							Content:          "Gastrocnemius arises via medial and lateral heads from the femoral condyles and inserts via the calcaneal tendon to generate propulsive plantarflexion (tibial nerve).",
							Objectives:       []string{"Inspect gastrocnemius in Back view", "Relate superficial calf position to tibia-fibula"},
							EstimatedMinutes: 8,
							CheckpointPrompt: "Which two joints does the gastrocnemius cross?",
							ReferencesText:   "Terminologia Anatomica (TA98: A04.7.02.044); Gray's Anatomy, 42nd Ed.",
							SortOrder:        6,
							StructureSlugs:   []string{"gastrocnemius", "femur", "tibia-fibula"},
						},
					},
				},
			},
		},
		{
			Slug:             "cardiopulmonary-neuro",
			Title:            "Cardiopulmonary & Neuroanatomy Essentials",
			Description:      "Inspect mediastinal cardiac topography, conducting airways, bilateral lungs, and cranial brain protection using X-Ray and layer isolation.",
			DifficultyLevel:  "intermediate",
			EstimatedMinutes: 35,
			Objectives: []string{
				"Orient the heart apex and great mediastinal relations inside the thoracic cage.",
				"Trace airflow from the cartilaginous trachea into the bilateral lungs.",
				"Locate the encephalon inside the protective neurocranium.",
			},
			RelatedSystems: []string{"cardiovascular", "respiratory", "nervous", "skeletal"},
			Modules: []curriculumModuleSeed{
				{
					Slug:        "cardiopulmonary-m1-thorax",
					Title:       "Mediastinum & Respiratory Tract",
					Description: "Explore the heart, trachea, and lungs inside the bony thoracic cage.",
					SortOrder:   1,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l13-cardiac-orientation-mediastinum",
							Title:            "Cardiac Orientation & Pericardial Relations",
							Description:      "Use X-Ray mode to observe the middle mediastinal heart behind the sternum.",
							Content:          "The heart (Cor) sits obliquely in the middle mediastinum with its apex directed inferiorly, anteriorly, and toward the left fifth intercostal space.",
							Objectives:       []string{"Locate the heart using X-Ray mode", "Verify leftward apex orientation"},
							EstimatedMinutes: 12,
							CheckpointPrompt: "Toward which direction does the cardiac apex point in standard anatomical position?",
							ReferencesText:   "Terminologia Anatomica (TA98: A12.1.00.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        1,
							StructureSlugs:   []string{"heart", "sternum", "rib-cage"},
						},
						{
							Slug:             "l14-trachea-bilateral-lungs",
							Title:            "Tracheobronchial Airway & Bilateral Lungs",
							Description:      "Follow the midline cartilaginous trachea to the paired pleural lungs flanking the heart.",
							Content:          "C-shaped hyaline cartilage rings maintain tracheal patency from C6 to T4/T5 carina; the right lung has three lobes while the left lung has two lobes and a cardiac notch.",
							Objectives:       []string{"Inspect trachea and lungs together with heart", "Distinguish right vs. left lung lobar asymmetry"},
							EstimatedMinutes: 12,
							CheckpointPrompt: "What anatomical structure keeps the tracheal lumen patent during inspiration?",
							ReferencesText:   "Terminologia Anatomica (TA98: A06.3.01.001, A06.5.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        2,
							StructureSlugs:   []string{"trachea", "lungs", "heart"},
						},
					},
				},
				{
					Slug:        "cardiopulmonary-m2-neuro",
					Title:       "Central Nervous Protection",
					Description: "Inspect intracranial encephalon placement relative to the skull and upper cervical spine.",
					SortOrder:   2,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l15-encephalon-cranial-vault",
							Title:            "Encephalon Topography & Cranial Vault",
							Description:      "Hide or X-Ray the skull to inspect the intracranial brain and its brainstem continuity.",
							Content:          "The brain (Encephalon) comprises paired cerebral hemispheres, cerebellum, and brainstem protected by the skull, meninges, and cerebrospinal fluid.",
							Objectives:       []string{"Isolate the brain behind the skull", "Relate foramen magnum continuity to cervical spine"},
							EstimatedMinutes: 11,
							CheckpointPrompt: "Which two arterial systems anastomose at the Circle of Willis to perfuse the brain?",
							ReferencesText:   "Terminologia Anatomica (TA98: A14.1.03.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        3,
							StructureSlugs:   []string{"brain", "skull", "cervical-spine"},
						},
					},
				},
			},
		},
		{
			Slug:             "visceral-topography",
			Title:            "Abdominal, Retroperitoneal & Pelvic Viscera",
			Description:      "Map upper abdominal digestive quadrants, isolate retroperitoneal renal and pancreatic structures, and review cross-system visceral topography.",
			DifficultyLevel:  "advanced",
			EstimatedMinutes: 40,
			Objectives: []string{
				"Differentiate intraperitoneal upper abdominal organs from retroperitoneal pancreas and kidneys.",
				"Locate urinary bladder pelvic protection and splenic costal relations.",
				"Synthesize spatial relationships across all 8 active 3D body systems.",
			},
			RelatedSystems: []string{"digestive", "urinary", "lymphatic"},
			Modules: []curriculumModuleSeed{
				{
					Slug:        "visceral-m1-upper-abdomen-digestive",
					Title:       "Upper Abdominal Digestive Viscera",
					Description: "Locate the liver, stomach, and retroperitoneal pancreas beneath the costal margin.",
					SortOrder:   1,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l16-liver-ruq-relations",
							Title:            "Right Upper Quadrant — Liver Relations",
							Description:      "Examine the liver's diaphragmatic dome and lower right costal protection.",
							Content:          "The liver (Hepar) occupies the right upper quadrant beneath ribs 7-11, receiving dual vascular inflow via the hepatic portal vein (~75%) and proper hepatic artery (~25%).",
							Objectives:       []string{"Locate the liver beneath the right costal arch", "Understand dual hepatic blood supply"},
							EstimatedMinutes: 6,
							CheckpointPrompt: "Which vessel delivers approximately 75% of the liver's blood supply?",
							ReferencesText:   "Terminologia Anatomica (TA98: A05.8.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        1,
							StructureSlugs:   []string{"liver", "rib-cage"},
						},
						{
							Slug:             "l17-stomach-retroperitoneal-pancreas",
							Title:            "Left Upper Quadrant — Stomach & Retroperitoneal Pancreas",
							Description:      "Peel away anterior structures to view the pancreas lying immediately posterior to the stomach.",
							Content:          "The J-shaped stomach lies in the left upper quadrant anterior to the stomach bed, where the retroperitoneal pancreas spans transversely at L1-L2 toward the splenic hilum.",
							Objectives:       []string{"Inspect stomach and pancreas in X-Ray mode", "Locate the retroperitoneal pancreatic bed"},
							EstimatedMinutes: 6,
							CheckpointPrompt: "At which vertebral level does the pancreas cross the posterior abdominal wall?",
							ReferencesText:   "Terminologia Anatomica (TA98: A05.5.01.001, A05.9.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        2,
							StructureSlugs:   []string{"stomach", "pancreas"},
						},
					},
				},
				{
					Slug:        "visceral-m2-urinary-tract",
					Title:       "Retroperitoneal Urinary Tract",
					Description: "Study bilateral renal positioning and subperitoneal pelvic urinary storage.",
					SortOrder:   2,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l18-bilateral-kidneys-topography",
							Title:            "Bilateral Kidneys & Renal Topography",
							Description:      "Observe right vs. left kidney asymmetry flanking T12-L3 on the posterior abdominal wall.",
							Content:          "The paired retroperitoneal kidneys (Renes) filter plasma and regulate fluid/electrolyte balance; the right kidney sits slightly lower than the left due to the overlying right hepatic lobe.",
							Objectives:       []string{"Isolate kidneys in 3D Explorer", "Verify right-left renal height asymmetry relative to liver"},
							EstimatedMinutes: 6,
							CheckpointPrompt: "Why does the right kidney sit slightly lower than the left kidney?",
							ReferencesText:   "Terminologia Anatomica (TA98: A08.1.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        3,
							StructureSlugs:   []string{"kidneys", "liver", "lumbar-spine"},
						},
						{
							Slug:             "l19-urinary-bladder-pelvic-reservoir",
							Title:            "Pelvic Reservoir — Urinary Bladder",
							Description:      "Inspect the muscular urinary bladder seated immediately posterior to the pubic symphysis.",
							Content:          "The urinary bladder (Vesica urinaria) is a distensible subperitoneal detrusor reservoir protected anteriorly by the pelvic girdle.",
							Objectives:       []string{"Locate urinary bladder inside the pelvic ring", "Relate bladder position to pubic symphysis"},
							EstimatedMinutes: 5,
							CheckpointPrompt: "Which osseous landmark lies immediately anterior to the empty urinary bladder?",
							ReferencesText:   "Terminologia Anatomica (TA98: A08.3.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        4,
							StructureSlugs:   []string{"urinary-bladder", "pelvis"},
						},
					},
				},
				{
					Slug:        "visceral-m3-lymphoid-capstone",
					Title:       "Secondary Lymphoid Viscera & Capstone",
					Description: "Inspect splenic left-upper-quadrant protection and synthesize full-body organ relationships.",
					SortOrder:   3,
					Lessons: []curriculumLessonSeed{
						{
							Slug:             "l20-splenic-topography-ribs",
							Title:            "Splenic Topography & Costal Vulnerability",
							Description:      "Locate the spleen deep to left ribs 9-11 lateral to the stomach and tail of the pancreas.",
							Content:          "The spleen (Splen) is the largest secondary lymphoid organ, filtering senescent red blood cells and mounting immune responses while sitting vulnerable to lower left rib fractures.",
							Objectives:       []string{"Locate spleen in LUQ relative to stomach and ribs", "Explain clinical risk of left ribs 9-11 injury"},
							EstimatedMinutes: 6,
							CheckpointPrompt: "Which left ribs directly overlie and protect the spleen?",
							ReferencesText:   "Terminologia Anatomica (TA98: A13.2.01.001); Gray's Anatomy, 42nd Ed.",
							SortOrder:        5,
							StructureSlugs:   []string{"spleen", "stomach", "pancreas", "rib-cage"},
						},
						{
							Slug:             "l21-cross-system-visceral-xray-lab",
							Title:            "Cross-System Visceral Review (X-Ray Lab)",
							Description:      "Compare anterior-to-posterior depth layering across digestive, urinary, and lymphoid viscera.",
							Content:          "Using X-Ray translucency, trace anterior intraperitoneal organs (liver, stomach) back to retroperitoneal structures (pancreas, kidneys) and the pelvic urinary bladder.",
							Objectives:       []string{"Toggle X-Ray mode across abdominal viscera", "Distinguish anterior vs. retroperitoneal depth"},
							EstimatedMinutes: 5,
							CheckpointPrompt: "Which organs lie retroperitoneally posterior to the stomach?",
							ReferencesText:   "Terminologia Anatomica (TA98); Gray's Anatomy, 42nd Ed.",
							SortOrder:        6,
							StructureSlugs:   []string{"liver", "stomach", "pancreas", "kidneys", "urinary-bladder", "spleen"},
						},
						{
							Slug:             "l22-eight-system-orientation-capstone",
							Title:            "Comprehensive 8-System Orientation Capstone",
							Description:      "Review major landmark organs across cranial, thoracic, abdominal, and pelvic cavities.",
							Content:          "Integrate all 8 active 3D body systems by tracing protective skeletal boundaries, overlying muscular walls, and central neuro-cardiopulmonary-visceral organs.",
							Objectives:       []string{"Navigate between cranial, thoracic, and abdominal landmarks", "Verify mastery across all 8 active 3D systems"},
							EstimatedMinutes: 6,
							CheckpointPrompt: "How do the Male BodyParts3D and Female HuBMAP HRA VH_F models complement each other across all 11 active 3D systems?",
							ReferencesText:   "Terminologia Anatomica (TA98); Gray's Anatomy, 42nd Ed.",
							SortOrder:        7,
							StructureSlugs:   []string{"brain", "heart", "lungs", "liver", "kidneys", "spleen"},
						},
					},
				},
			},
		},
	}
}
