package database

import (
	"encoding/json"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// SeedPhase47FemaleExpansion idempotently expands the verified HuBMAP HRA VH_F female catalog
// from 20 to 28 structures (+8 independently verified CC BY 4.0 structures), activates 3D support
// on the Integumentary System (bringing all 11/11 body systems to active 3D coverage), and seeds
// bilingual Indonesian translations without modifying any male BodyParts3D data.
func SeedPhase47FemaleExpansion(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		return seedPhase47FemaleExpansionTx(tx)
	})
}

func seedPhase47FemaleExpansionTx(tx *gorm.DB) error {
	// 1. Activate 3D support on Integumentary System (11/11 body systems now active in 3D)
	if err := tx.Model(&models.BodySystem{}).
		Where("slug = ?", "integumentary").
		Update("has_3d_support", true).Error; err != nil {
		return err
	}

	// 2. Update Female HRA model metadata to v4.7.0 (28 meshes across 9 chunks)
	var femaleModel models.AnatomyModel
	if err := tx.Where("name = ?", "human-anatomy-female-hra").First(&femaleModel).Error; err != nil {
		return err
	}
	meta, _ := json.Marshal(map[string]any{
		"variant":           "female_hra",
		"coordinate_system": "Y-up standard anatomical position (independent VH_F normalization)",
		"source":            "HuBMAP Human Reference Atlas (HRA) 3D Reference Object Library (Visible Human Female)",
		"license":           "CC BY 4.0 International",
		"mesh_count":        28,
		"chunk_count":       9,
		"lods":              []string{"desktop", "mobile"},
		"compression":       "EXT_meshopt_compression",
		"validated":         true,
	})
	if err := tx.Model(&femaleModel).Updates(map[string]any{
		"version":        "4.7.0",
		"file_size":      2329428,
		"model_metadata": string(meta),
	}).Error; err != nil {
		return err
	}

	sysBySlug := make(map[string]models.BodySystem)
	var systems []models.BodySystem
	tx.Find(&systems)
	for _, s := range systems {
		sysBySlug[s.Slug] = s
	}

	structBySlug := make(map[string]models.AnatomicalStructure)
	var existingAll []models.AnatomicalStructure
	tx.Find(&existingAll)
	for _, st := range existingAll {
		structBySlug[st.Slug] = st
	}

	// 3. Seed 8 newly ingested independently verified HuBMAP HRA VH_F female structures
	newFemaleSeeds := []structureSeed{
		{
			Slug:            "mammary-glands",
			Name:            "Mammary Glands",
			LatinName:       "Glandulae mammariae",
			TA98Code:        "A16.0.02.001",
			SystemSlug:      "reproductive",
			Region:          "Anterior Thorax",
			Layer:           "superficial-muscular",
			Difficulty:      "beginner",
			Description:     "Paired modified apocrine exocrine glands situated within the superficial fascia of the anterior thoracic wall overlying the pectoralis major muscles.",
			Location:        "Anterior thoracic wall extending vertically from the 2nd to 6th ribs and horizontally from the lateral sternal border to the midaxillary line.",
			PrimaryFunction: "Synthesizes and secretes milk during lactation under prolactin and oxytocin regulation.",
			CameraTarget:    [3]float64{0.0, 1.32, 0.10},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Lobular & Ductal Architecture", Content: "Composed of 15–20 radial secretory lobes drained by lactiferous ducts converging at the nipple, supported by suspensory ligaments (Cooper's ligaments) and adipose stroma."},
				{Type: "vascular", Title: "Blood Supply & Lymphatics", Content: "Perfused by branches of the internal thoracic, lateral thoracic, and posterior intercostal arteries; ~75% of lymphatic drainage flows to the axillary lymph nodes."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A16.0.02.001); UBERON:0001911; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "blood-vasculature",
			Name:            "Systemic Blood Vasculature",
			LatinName:       "Vasa sanguinea",
			TA98Code:        "A12.0.00.000",
			SystemSlug:      "cardiovascular",
			Region:          "Whole Body",
			Layer:           "vascular",
			Difficulty:      "intermediate",
			Description:     "Integrated arterial and venous vascular tree mapped from the Visible Human Female reference subject distributing oxygenated blood and returning venous blood across systemic organs.",
			Location:        "Traverses the thoracic, abdominal, pelvic, cervical, and appendicular compartments in parallel with major organs.",
			PrimaryFunction: "Maintains systemic perfusion pressure, nutrient and gas transport, thermoregulation, and venous return to the heart.",
			CameraTarget:    [3]float64{0.0, 1.12, 0.04},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Vessel Hierarchy", Content: "Encompasses elastic conducting arteries, muscular distributing arteries, capillary exchange beds, and capacitance veins mapped in HuBMAP HRA VH_F."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.0.00.000); UBERON:0004537; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "ureters",
			Name:            "Ureters",
			LatinName:       "Ureteres",
			TA98Code:        "A08.2.01.001",
			SystemSlug:      "urinary",
			Region:          "Retroperitoneum & Pelvis",
			Layer:           "internal-organs",
			Difficulty:      "beginner",
			Description:     "Paired retroperitoneal muscular ducts (25–30 cm) conveying urine via peristalsis from each renal pelvis into the posterior wall of the urinary bladder.",
			Location:        "Descends retroperitoneally along the anterior surface of the psoas major, crosses the pelvic brim over the common iliac bifurcation, and passes inferior to the uterine artery in females.",
			PrimaryFunction: "Propels urine unidirectionally from the kidneys to the urinary bladder while preventing vesicoureteral reflux.",
			CameraTarget:    [3]float64{0.0, 0.96, 0.0},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Three Physiological Constrictions", Content: "Narrowest at the ureteropelvic junction (UPJ), the pelvic brim crossing the iliac vessels, and the intramural ureterovesical junction (UVJ)."},
				{Type: "clinical_notes", Title: "Female Pelvic Relationship", Content: "In the female pelvis, the ureter passes immediately inferior to the uterine artery ('water under the bridge') near the lateral cervix."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A08.2.01.001); UBERON:0000056; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "eyes",
			Name:            "Eyes",
			LatinName:       "Oculi",
			TA98Code:        "A15.2.00.001",
			SystemSlug:      "nervous",
			Region:          "Head & Orbit",
			Layer:           "nervous",
			Difficulty:      "beginner",
			Description:     "Paired spherical visual sensory organs housed within the bony orbits that focus light onto retinal photoreceptors.",
			Location:        "Bilateral orbital cavities of the anterior cranium, surrounded by extraocular muscles and orbital adipose tissue.",
			PrimaryFunction: "Refracts incoming light through the cornea and lens and transduces photons into neural signals via the optic nerve (CN II).",
			CameraTarget:    [3]float64{0.0, 1.72, 0.08},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Three Tunics of the Eyeball", Content: "Consists of the outer fibrous tunic (sclera and cornea), middle vascular uvea (choroid, ciliary body, iris), and inner neural retina."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A15.2.00.001); UBERON:0000970; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "lymph-nodes",
			Name:            "Lymph Nodes",
			LatinName:       "Nodi lymphoidei",
			TA98Code:        "A13.3.00.001",
			SystemSlug:      "lymphatic",
			Region:          "Thorax, Abdomen & Pelvis",
			Layer:           "internal-organs",
			Difficulty:      "intermediate",
			Description:     "Encapsulated bean-shaped secondary lymphoid organs distributed along lymphatic vessels that filter lymph and coordinate adaptive immunity.",
			Location:        "Clustered in cervical, axillary, mediastinal, mesenteric, para-aortic, and pelvic-inguinal nodal basins.",
			PrimaryFunction: "Filters antigens and pathogens from lymph and provides microenvironments for B- and T-lymphocyte activation.",
			CameraTarget:    [3]float64{0.0, 1.18, 0.02},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Microanatomy", Content: "Organized into a B-cell cortex with lymphoid follicles, a T-cell paracortex with high endothelial venules, and medullary cords/sinuses."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A13.3.00.001); UBERON:0000029; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "palatine-tonsils",
			Name:            "Palatine Tonsils",
			LatinName:       "Tonsillae palatinae",
			TA98Code:        "A05.2.01.011",
			SystemSlug:      "lymphatic",
			Region:          "Oropharynx",
			Layer:           "internal-organs",
			Difficulty:      "beginner",
			Description:     "Paired ovoid masses of mucosa-associated lymphoid tissue positioned in the tonsillar fossae of the lateral oropharynx.",
			Location:        "Between the palatoglossal arch anteriorly and the palatopharyngeal arch posteriorly, forming part of Waldeyer's lymphoid ring.",
			PrimaryFunction: "Provides first-line mucosal immune surveillance against inhaled and ingested antigens.",
			CameraTarget:    [3]float64{0.0, 1.63, 0.04},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Waldeyer's Ring Context", Content: "Works alongside the pharyngeal (adenoid), tubal, and lingual tonsils to sample mucosal antigens via deep tonsillar crypts."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.2.01.011); UBERON:0002373; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "knee-joints",
			Name:            "Knee Joints",
			LatinName:       "Articulationes genus",
			TA98Code:        "A03.6.08.001",
			SystemSlug:      "skeletal",
			Region:          "Lower Limb",
			Layer:           "skeletal",
			Difficulty:      "beginner",
			Description:     "Paired complex modified hinge synovial joints uniting the distal femur, proximal tibia, and patella.",
			Location:        "Bilateral lower extremities between the thigh and leg, stabilized by cruciate and collateral ligaments and fibrocartilaginous menisci.",
			PrimaryFunction: "Supports body weight during stance and permits flexion, extension, and slight axial rotation during locomotion.",
			CameraTarget:    [3]float64{0.0, 0.50, 0.04},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Articular & Ligamentous Stabilizers", Content: "Includes medial and lateral menisci, anterior and posterior cruciate ligaments (ACL/PCL), and tibial/fibular collateral ligaments."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A03.6.08.001); UBERON:0001465; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "skin",
			Name:            "Skin (Integument)",
			LatinName:       "Integumentum commune",
			TA98Code:        "A16.0.00.001",
			SystemSlug:      "integumentary",
			Region:          "Whole Body Surface",
			Layer:           "superficial-muscular",
			Difficulty:      "beginner",
			Description:     "The body's largest organ forming a continuous protective cutaneous envelope composed of epidermis and dermis over subcutaneous hypodermis.",
			Location:        "Encloses the entire external surface of the Visible Human Female body.",
			PrimaryFunction: "Provides barrier protection against pathogens and UV radiation, regulates body temperature, synthesizes vitamin D, and mediates somatosensation.",
			CameraTarget:    [3]float64{0.0, 1.05, 0.20},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Cutaneous Layers", Content: "Stratified squamous keratinized epidermis overlying a vascular, innervated fibrous dermis containing sweat glands, sebaceous glands, and hair follicles."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A16.0.00.001); UBERON:0002097; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
	}

	for _, item := range newFemaleSeeds {
		sys, ok := sysBySlug[item.SystemSlug]
		if !ok {
			continue
		}
		if existing, exists := structBySlug[item.Slug]; exists {
			if !existing.Has3DMesh {
				tx.Model(&existing).Update("has_3d_mesh", true)
			}
			continue
		}
		camJSON, _ := json.Marshal(map[string]float64{
			"x": item.CameraTarget[0],
			"y": item.CameraTarget[1],
			"z": item.CameraTarget[2],
		})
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
			ModelID:          &femaleModel.ID,
			Has3DMesh:        true,
			CameraTargetJSON: string(camJSON),
		}
		if err := tx.Create(&record).Error; err != nil {
			return err
		}
		structBySlug[record.Slug] = record

		for i, d := range item.Details {
			det := models.StructureDetail{
				StructureID: record.ID,
				DetailType:  d.Type,
				Title:       d.Title,
				Content:     d.Content,
				SortOrder:   i + 1,
			}
			if err := tx.Create(&det).Error; err != nil {
				return err
			}
		}

		mm := models.ModelMesh{
			ModelID:           femaleModel.ID,
			StructureID:       record.ID,
			MeshName:          record.Slug,
			MeshIdentifier:    record.Slug,
			VisibilityDefault: record.Slug != "skin",
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&mm).Error; err != nil {
			return err
		}
	}

	// 4. Indonesian translations for the 8 new verified Female HRA structures
	idTranslations := []models.ContentTranslation{
		{
			EntityType:  "structure",
			EntitySlug:  "mammary-glands",
			Language:    "id",
			Title:       "Kelenjar Susu (Mammae)",
			Description: "Sepasang kelenjar eksokrin apokrin termodifikasi di fasia superfisial dinding toraks anterior di atas otot pektoralis mayor.",
			BodyJSON:    `{"location":"Dinding toraks anterior dari iga ke-2 hingga ke-6 antara tepi lateral sternum dan garis midaksilaris.","primary_function":"Mensintesis dan mensekresikan air susu selama laktasi di bawah regulasi prolaktin dan oksitosin."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "blood-vasculature",
			Language:    "id",
			Title:       "Pembuluh Darah Sistemik",
			Description: "Jaringan arteri dan vena sistemik terintegrasi dari subjek referensi Visible Human Female yang menyalurkan darah beroksigen dan aliran balik vena.",
			BodyJSON:    `{"location":"Melintasi kompartemen toraks, abdomen, pelvis, servikal, dan ekstremitas sejajar dengan organ utama.","primary_function":"Menjaga tekanan perfusi sistemik, transportasi oksigen serta nutrien, termoregulasi, dan aliran balik vena ke jantung."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "ureters",
			Language:    "id",
			Title:       "Ureter",
			Description: "Sepasang saluran muskular retroperitoneal (25–30 cm) yang mengalirkan urine melalui peristaltik dari pelvis renalis ke kandung kemih.",
			BodyJSON:    `{"location":"Turun secara retroperitoneal di anterior otot psoas mayor dan melintasi inferior arteri uterina di pelvis wanita.","primary_function":"Menyalurkan urine satu arah dari ginjal ke kandung kemih serta mencegah refluks vesikoureter."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "eyes",
			Language:    "id",
			Title:       "Mata",
			Description: "Sepasang organ indra penglihatan berbentuk bola di dalam rongga orbita tulang yang memfokuskan cahaya ke fotoreseptor retina.",
			BodyJSON:    `{"location":"Rongga orbita bilateral kranium anterior, dikelilingi otot ekstraokular dan jaringan lemak orbita.","primary_function":"Membiaskan cahaya melalui kornea dan lensa serta mengubah foton menjadi impuls saraf melalui nervus optikus (CN II)."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "lymph-nodes",
			Language:    "id",
			Title:       "Kelenjar Getah Bening",
			Description: "Organ limfoid sekunder berkapsul berbentuk kacang di sepanjang pembuluh limfatik yang menyaring cairan limfe dan mengoordinasikan imunitas adaptif.",
			BodyJSON:    `{"location":"Berkelompok di regio servikal, aksila, mediastinum, mesenterika, para-aorta, dan pelvis-inguinal.","primary_function":"Menyaring antigen dan patogen dari limfe serta menjadi pusat aktivasi limfosit B dan T."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "palatine-tonsils",
			Language:    "id",
			Title:       "Tonsil Palatina (Amandel)",
			Description: "Sepasang jaringan limfoid mukosa berbentuk oval yang terletak di fosa tonsilaris dinding lateral orofaring.",
			BodyJSON:    `{"location":"Di antara arkus palatoglosus anterior dan arkus palatofaringeus posterior sebagai bagian dari cincin limfoid Waldeyer.","primary_function":"Memberikan pertahanan imun mukosa lini pertama terhadap antigen yang terhirup maupun tertelan."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "knee-joints",
			Language:    "id",
			Title:       "Sendi Lutut",
			Description: "Sepasang sendi sinovial engsel termodifikasi yang menghubungkan femur distal, tibia proksimal, dan patela.",
			BodyJSON:    `{"location":"Ekstremitas bawah bilateral antara paha dan tungkai bawah, distabilkan ligamen krusiatum, kolateral, dan meniskus.","primary_function":"Menopang berat badan saat berdiri serta memungkinkan fleksi, ekstensi, dan rotasi aksial ringan saat berjalan."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "skin",
			Language:    "id",
			Title:       "Kulit (Integumen)",
			Description: "Organ terbesar tubuh manusia yang membentuk selubung pelindung kontinu terdiri dari epidermis dan dermis di atas hipodermis.",
			BodyJSON:    `{"location":"Menyelubungi seluruh permukaan eksternal tubuh subjek Visible Human Female.","primary_function":"Melindungi tubuh dari patogen dan radiasi UV, mengatur suhu tubuh, mensintesis vitamin D, dan menghantarkan sensasi somatik."}`,
		},
	}

	for _, tr := range idTranslations {
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "entity_type"}, {Name: "entity_slug"}, {Name: "language"}},
			DoUpdates: clause.AssignmentColumns([]string{"title", "description", "body_json"}),
		}).Create(&tr).Error; err != nil {
			return err
		}
	}

	// 5. Phase 4.8: Seed 5th Verified Assessment & 5th Verified Flashcard Deck covering Female HRA anatomy
	var femalePath models.LearningPath
	if err := tx.Where("slug = ?", "female-pelvic-reproductive-anatomy").First(&femalePath).Error; err == nil {
		var assess models.Assessment
		if err := tx.Where("slug = ?", "female-pelvic-reproductive-check").First(&assess).Error; err == gorm.ErrRecordNotFound {
			assess = models.Assessment{
				Slug:            "female-pelvic-reproductive-check",
				Title:           "Female Pelvic & Reproductive Verification",
				Description:     "Assess pelvic viscera, uterine-ovarian-tubal relationships, and female ureteral landmarks using the HuBMAP HRA VH_F model.",
				LearningPathID:  &femalePath.ID,
				DifficultyLevel: "beginner",
				PassingScorePct: 75,
				SortOrder:       5,
			}
			if err := tx.Create(&assess).Error; err != nil {
				return err
			}

			reproID := sysBySlug["reproductive"].ID
			urinaryID := sysBySlug["urinary"].ID

			qSpecs := []struct {
				slug     string
				catID    uint
				structSl string
				qType    string
				prompt   string
				expl     string
				opts     []struct {
					text    string
					correct bool
				}
			}{
				{
					slug:     "fpr-q1-identify-uterus",
					catID:    reproID,
					structSl: "uterus",
					qType:    "identify_3d",
					prompt:   "Locate and select the Uterus in the Female VH_F 3D pelvic model.",
					expl:     "The Uterus sits in the midline true pelvis between the urinary bladder anteriorly and rectum posteriorly (TA98 A09.1.03.001).",
				},
				{
					slug:     "fpr-q2-ovarian-hormones",
					catID:    reproID,
					structSl: "ovaries",
					qType:    "multiple_choice",
					prompt:   "Which paired female organs produce oocytes and secrete estrogens and progesterone?",
					expl:     "Ovaries (Ovaria, TA98 A09.1.01.001) are paired gonads suspended in the ovarian fossae producing oocytes and steroid hormones.",
					opts: []struct {
						text    string
						correct bool
					}{
						{text: "Ovaries (Ovaria)", correct: true},
						{text: "Ureters (Ureteres)", correct: false},
						{text: "Palatine Tonsils", correct: false},
						{text: "Urinary Bladder", correct: false},
					},
				},
				{
					slug:     "fpr-q3-fallopian-ampulla",
					catID:    reproID,
					structSl: "fallopian-tubes",
					qType:    "true_false",
					prompt:   "The ampulla of the uterine (fallopian) tube is the most common physiological site of fertilization.",
					expl:     "The wide, thin-walled ampulla of the uterine tube is the typical site where fertilization occurs before zygote transport to the uterus.",
					opts: []struct {
						text    string
						correct bool
					}{
						{text: "True", correct: true},
						{text: "False", correct: false},
					},
				},
				{
					slug:     "fpr-q4-pelvic-relations",
					catID:    urinaryID,
					structSl: "ureters",
					qType:    "multi_select",
					prompt:   "Select all statements verified for the female pelvic ureters and mammary glands:",
					expl:     "Pelvic ureters course inferior to the uterine artery ('water under the bridge'), and mammary glands drain ~75% of lymph to axillary nodes.",
					opts: []struct {
						text    string
						correct bool
					}{
						{text: "Ureters pass inferior to the uterine artery near the lateral cervix", correct: true},
						{text: "Mammary glands receive perfusion from internal thoracic and lateral thoracic arteries", correct: true},
						{text: "Ovaries are located inside the thoracic mediastinum", correct: false},
					},
				},
			}

			for i, qs := range qSpecs {
				slugCopy := qs.slug
				q := models.QuizQuestion{
					AssessmentID:    &assess.ID,
					Slug:            &slugCopy,
					CategoryID:      qs.catID,
					StructureSlug:   qs.structSl,
					Question:        qs.prompt,
					QuestionType:    qs.qType,
					DifficultyLevel: "beginner",
					Points:          1,
					SortOrder:       i + 1,
					Explanation:     qs.expl,
					ReferenceText:   "Terminologia Anatomica (TA98); Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0).",
				}
				if err := tx.Create(&q).Error; err != nil {
					return err
				}
				for j, opt := range qs.opts {
					o := models.QuizOption{
						QuestionID: q.ID,
						OptionText: opt.text,
						IsCorrect:  opt.correct,
						SortOrder:  j + 1,
					}
					if err := tx.Create(&o).Error; err != nil {
						return err
					}
				}
			}
		}

		// Seed 5th Flashcard Deck (6 verified cards covering new Female HRA structures)
		var deck models.FlashcardDeck
		if err := tx.Where("slug = ?", "female-pelvic-reproductive-deck").First(&deck).Error; err == gorm.ErrRecordNotFound {
			deck = models.FlashcardDeck{
				Slug:            "female-pelvic-reproductive-deck",
				Title:           "Female Pelvic, Reproductive & Integumentary Mastery",
				Description:     "Active recall cards for the HuBMAP HRA VH_F female structures including uterus, ovaries, fallopian tubes, mammary glands, ureters, and skin.",
				LearningPathID:  &femalePath.ID,
				DifficultyLevel: "beginner",
				SortOrder:       5,
			}
			if err := tx.Create(&deck).Error; err != nil {
				return err
			}

			cardSpecs := []struct {
				slug     string
				stSlug   string
				cardType string
				prompt   string
				answer   string
				hint     string
			}{
				{
					slug:     "fpr-card-uterus",
					stSlug:   "uterus",
					cardType: "nomenclature",
					prompt:   "Name the midline hollow fibromuscular pelvic organ between the bladder and rectum (TA98 A09.1.03.001).",
					answer:   "Uterus (Uterus) — composed of fundus, corpus, isthmus, and cervix.",
					hint:     "Normally anteverted and anteflexed superior to the urinary bladder.",
				},
				{
					slug:     "fpr-card-ovaries",
					stSlug:   "ovaries",
					cardType: "function",
					prompt:   "What is the dual gametogenic and endocrine function of the Ovaries (TA98 A09.1.01.001)?",
					answer:   "Produce mature oocytes and secrete estrogens and progesterone.",
					hint:     "Anchored by the mesovarium, ovarian ligament, and suspensory ligament.",
				},
				{
					slug:     "fpr-card-fallopian-tubes",
					stSlug:   "fallopian-tubes",
					cardType: "anatomy",
					prompt:   "List the four anatomical segments of Tubae uterinae (TA98 A09.1.02.001) from lateral to medial.",
					answer:   "Infundibulum (with fimbriae), ampulla, isthmus, and intramural segment.",
					hint:     "The ampulla is the usual site of fertilization.",
				},
				{
					slug:     "fpr-card-mammary-glands",
					stSlug:   "mammary-glands",
					cardType: "clinical",
					prompt:   "Where does approximately 75% of lymphatic drainage from Glandulae mammariae flow?",
					answer:   "To the axillary lymph nodes (remainder drains mainly to parasternal nodes).",
					hint:     "Overlies the pectoralis major from the 2nd to 6th ribs.",
				},
				{
					slug:     "fpr-card-ureters",
					stSlug:   "ureters",
					cardType: "clinical",
					prompt:   "Describe the pelvic relationship between the female ureter and uterine artery.",
					answer:   "The ureter passes immediately inferior to the uterine artery ('water under the bridge') near the lateral cervix.",
					hint:     "Key landmark during pelvic dissection.",
				},
				{
					slug:     "fpr-card-skin",
					stSlug:   "skin",
					cardType: "nomenclature",
					prompt:   "Which HuBMAP HRA VH_F structure activates the Integumentary System in 3D (TA98 A16.0.00.001)?",
					answer:   "Skin / Integument (Integumentum commune) — epidermis and dermis barrier.",
					hint:     "Largest organ enclosing the entire external surface.",
				},
			}

			for idx, cs := range cardSpecs {
				st, ok := structBySlug[cs.stSlug]
				if !ok {
					continue
				}
				stID := st.ID
				card := models.Flashcard{
					DeckID:      deck.ID,
					Slug:        cs.slug,
					StructureID: &stID,
					Prompt:      cs.prompt,
					Answer:      cs.answer,
					Hint:        cs.hint,
					CardType:    cs.cardType,
					SortOrder:   idx + 1,
				}
				if err := tx.Create(&card).Error; err != nil {
					return err
				}
			}
		}

		// Seed Indonesian translations for 5th Assessment & 5th Flashcard Deck
		p48Translations := []models.ContentTranslation{
			{
				EntityType:  "assessment",
				EntitySlug:  "female-pelvic-reproductive-check",
				Language:    "id",
				Title:       "Verifikasi Panggul & Reproduksi Wanita",
				Description: "Uji pemahaman organ panggul, relasi rahim-ovarium-tuba falopi, dan ureter wanita pada model HuBMAP HRA VH_F.",
			},
			{
				EntityType:  "flashcard_deck",
				EntitySlug:  "female-pelvic-reproductive-deck",
				Language:    "id",
				Title:       "Penguasaan Panggul, Reproduksi & Integumen Wanita",
				Description: "Kartu aktif untuk struktur HuBMAP HRA VH_F meliputi rahim, ovarium, tuba falopi, kelenjar susu, ureter, dan kulit.",
			},
		}
		for _, tr := range p48Translations {
			if err := tx.Clauses(clause.OnConflict{
				Columns:   []clause.Column{{Name: "entity_type"}, {Name: "entity_slug"}, {Name: "language"}},
				DoUpdates: clause.AssignmentColumns([]string{"title", "description"}),
			}).Create(&tr).Error; err != nil {
				return err
			}
		}
	}

	return nil
}
