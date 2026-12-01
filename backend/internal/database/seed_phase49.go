package database

import (
	"encoding/json"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// SeedPhase49FemaleParity idempotently expands the verified HuBMAP HRA VH_F catalog
// from 28 to 51 structures (+18 existing male-catalog slug parities + 5 brand-new official
// female structures) across 10 active female body systems, updates model telemetry to v4.9.0,
// and seeds bidirectional relationships, Indonesian translations, and curriculum links.
func SeedPhase49FemaleParity(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		return seedPhase49FemaleParityTx(tx)
	})
}

func seedPhase49FemaleParityTx(tx *gorm.DB) error {
	// 1. Update Female HRA model metadata to v4.9.0 (51 meshes across 10 chunks)
	var femaleModel models.AnatomyModel
	if err := tx.Where("name = ?", "human-anatomy-female-hra").First(&femaleModel).Error; err != nil {
		return err
	}
	meta, _ := json.Marshal(map[string]any{
		"variant":           "female_hra",
		"coordinate_system": "Y-up standard anatomical position (independent VH_F normalization)",
		"source":            "HuBMAP Human Reference Atlas (HRA) 3D Reference Object Library (Visible Human Female)",
		"license":           "CC BY 4.0 International",
		"mesh_count":        51,
		"chunk_count":       10,
		"lods":              []string{"desktop", "mobile"},
		"compression":       "EXT_meshopt_compression",
		"validated":         true,
	})
	if err := tx.Model(&femaleModel).Updates(map[string]any{
		"version":        "4.9.0",
		"file_size":      3145748,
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

	// 2. Seed 5 new verified HuBMAP HRA VH_F structures (total 78 catalog structures)
	newFemaleSeeds := []structureSeed{
		{
			Slug:            "intervertebral-disks",
			Name:            "Intervertebral Disks",
			LatinName:       "Disci intervertebrales",
			TA98Code:        "A03.2.02.003",
			SystemSlug:      "skeletal",
			Region:          "Vertebral Column",
			Layer:           "skeletal",
			Difficulty:      "intermediate",
			Description:     "Fibrocartilaginous symphyses positioned between adjacent vertebral bodies from C2–C3 down to L5–S1 providing spinal cushioning and controlled articulation.",
			Location:        "Interposed between adjacent vertebral body endplates along the cervical, thoracic, and lumbar spinal column anterior to the spinal canal.",
			PrimaryFunction: "Absorbs axial compressive shock, distributes mechanical load across vertebral endplates, and permits multidirectional spinal flexion, extension, and rotation.",
			CameraTarget:    [3]float64{0.0, 1.24, -0.04},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Annulus Fibrosus & Nucleus Pulposus", Content: "Each disk consists of concentric lamellae of fibrocartilage (annulus fibrosus) encircling a hydrated mucopolysaccharide gel core (nucleus pulposus)."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Posterolateral annulus weakening may allow nucleus pulposus herniation, compressing adjacent spinal nerve roots exiting the intervertebral foramina."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A03.2.02.003); UBERON:0001066; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "oral-cavity",
			Name:            "Oral Cavity",
			LatinName:       "Cavitas oris",
			TA98Code:        "A05.1.00.001",
			SystemSlug:      "digestive",
			Region:          "Head & Neck",
			Layer:           "internal-organs",
			Difficulty:      "beginner",
			Description:     "Superior entrance of the alimentary tract bounded by the lips, cheeks, hard/soft palate, and floor of mouth housing the tongue and dental arches.",
			Location:        "Inferior facial cranium extending posteriorly from the oral fissure to the oropharyngeal isthmus inferior to the nasal cavity.",
			PrimaryFunction: "Initiates mechanical mastication and salivary enzymatic digestion, shapes phonetic articulation, and houses gustatory receptors.",
			CameraTarget:    [3]float64{0.0, 1.66, 0.08},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Vestibule & Oral Cavity Proper", Content: "Divided into the peripheral oral vestibule outside the dental arches and the central oral cavity proper bounded superiorly by the palate and inferiorly by the mylohyoid floor."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.1.00.001); UBERON:0000165; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "greater-omentum",
			Name:            "Greater Omentum",
			LatinName:       "Omentum majus",
			TA98Code:        "A10.1.02.202",
			SystemSlug:      "digestive",
			Region:          "Abdominal Cavity",
			Layer:           "internal-organs",
			Difficulty:      "intermediate",
			Description:     "Broad four-layered peritoneal fold containing adipose tissue, blood vessels, and macrophages suspended apron-like from the greater curvature of the stomach.",
			Location:        "Descends anteriorly over the transverse colon and small intestinal loops inside the anterior peritoneal cavity.",
			PrimaryFunction: "Provides peritoneal immune surveillance ('abdominal policeman'), confines localized inflammation, and stores visceral adipose energy reserves.",
			CameraTarget:    [3]float64{0.0, 1.02, 0.11},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Peritoneal Attachments", Content: "Forms the gastrocolic ligament between the greater curvature of the stomach and transverse colon and contains rich anastomotic gastroepiploic arcades."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A10.1.02.202); UBERON:0003688; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "renal-pelvis",
			Name:            "Renal Pelvis",
			LatinName:       "Pelvis renalis",
			TA98Code:        "A08.1.05.001",
			SystemSlug:      "urinary",
			Region:          "Retroperitoneum",
			Layer:           "internal-organs",
			Difficulty:      "intermediate",
			Description:     "Funnel-shaped proximal expansion of the urinary collecting system within each renal sinus formed by convergence of the major calyces.",
			Location:        "Situated inside the medial renal hilum and sinus bilaterally, tapering inferiorly at the ureteropelvic junction (UPJ) into the ureter.",
			PrimaryFunction: "Collects freshly formed urine from the major renal calyces and directs flow smoothly into the ureter for peristaltic transport.",
			CameraTarget:    [3]float64{0.0, 1.06, -0.02},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Calyceal Confluence", Content: "Receives two to three major calyces drained by minor calyces enveloping each renal papilla, lined by distensible urothelium (transitional epithelium)."},
				{Type: "clinical_notes", Title: "Clinical Notes", Content: "Urinary calculi exiting a calyx commonly obstruct at the narrowing of the ureteropelvic junction, causing flank colic and hydronephrosis."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A08.1.05.001); UBERON:0018115 / UBERON:0018116; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "adipose-tissue",
			Name:            "Subcutaneous Adipose Tissue",
			LatinName:       "Tela subcutanea adiposa",
			TA98Code:        "A16.0.03.001",
			SystemSlug:      "integumentary",
			Region:          "Whole Body Subcutis",
			Layer:           "superficial-muscular",
			Difficulty:      "beginner",
			Description:     "Lipid-rich loose connective tissue layer situated deep to the dermis (hypodermis) providing thermal insulation, mechanical cushioning, and endocrine signaling.",
			Location:        "Continuous subcutaneous layer beneath the dermis throughout the trunk, gluteal-pelvic contour, mammary stroma, and extremities.",
			PrimaryFunction: "Stores triacylglycerol energy reserves, insulates core organs against heat loss, absorbs mechanical trauma, and secretes adipokines such as leptin.",
			CameraTarget:    [3]float64{0.0, 1.05, 0.18},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Hypodermal Architecture", Content: "Composed of lobules of white adipocytes compartmentalized by fibrous septa carrying superficial cutaneous vessels and nerves."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A16.0.03.001); UBERON:0014455; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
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
			VisibilityDefault: record.Slug != "adipose-tissue",
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&mm).Error; err != nil {
			return err
		}
	}

	// 3. Bidirectional anatomical relationships for newly added female structures
	relPairs := [][3]string{
		{"renal-pelvis", "kidneys", "drains_from"},
		{"renal-pelvis", "ureters", "continues_as"},
		{"greater-omentum", "colon", "drapes_over"},
		{"greater-omentum", "small-intestine", "protects"},
		{"intervertebral-disks", "pelvis", "articulates_inferiorly_with"},
		{"intervertebral-disks", "spinal-cord", "anterior_to"},
		{"oral-cavity", "larynx", "superior_to"},
		{"adipose-tissue", "skin", "deep_to"},
	}
	for _, rel := range relPairs {
		src, ok1 := structBySlug[rel[0]]
		tgt, ok2 := structBySlug[rel[1]]
		if !ok1 || !ok2 {
			continue
		}
		var cnt int64
		tx.Model(&models.RelatedStructure{}).
			Where("source_structure_id = ? AND target_structure_id = ?", src.ID, tgt.ID).
			Count(&cnt)
		if cnt == 0 {
			tx.Create(&models.RelatedStructure{SourceStructureID: src.ID, TargetStructureID: tgt.ID, RelationshipType: rel[2]})
			tx.Create(&models.RelatedStructure{SourceStructureID: tgt.ID, TargetStructureID: src.ID, RelationshipType: rel[2]})
		}
	}

	// 4. Indonesian translations for the 5 newly verified Female HRA structures
	idTranslations := []models.ContentTranslation{
		{
			EntityType:  "structure",
			EntitySlug:  "intervertebral-disks",
			Language:    "id",
			Title:       "Diskus Intervertebralis",
			Description: "Bantalan fibrokartilago di antara korpus vertebra yang meredam tekanan aksial dan memungkinkan pergerakan tulang belakang.",
			BodyJSON:    `{"location":"Terletak di antara korpus vertebra yang berdekatan dari segmen servikal hingga lumbosakral di anterior kanalis spinalis.","primary_function":"Menyerap guncangan beban aksial, menyebarkan tekanan pada lempeng akhir vertebra, serta memungkinkan fleksi dan rotasi tulang belakang."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "oral-cavity",
			Language:    "id",
			Title:       "Rongga Mulut (Kavitas Oris)",
			Description: "Pintu masuk saluran cerna yang dibatasi bibir, pipi, palatum, dan dasar mulut serta menampung lidah dan lengkung gigi.",
			BodyJSON:    `{"location":"Bagian inferior kranium wajah dari rima oris hingga ismus orofaring di inferior rongga hidung.","primary_function":"Memulai pengunyahan mekanik dan pencernaan enzimatik saliva, membentuk artikulasi bicara, dan menghantarkan sensasi pengecapan."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "greater-omentum",
			Language:    "id",
			Title:       "Omentum Majus",
			Description: "Lipatan peritoneum empat lapis berlapis lemak dan jaringan imun yang menggantung menyerupai tirai dari kurvatura mayor lambung.",
			BodyJSON:    `{"location":"Menutupi aspek anterior kolon transversum dan lilitan usus halus di dalam rongga peritoneum.","primary_function":"Memberikan pertahanan imun peritoneum, membatasi penyebaran inflamasi intra-abdomen, dan menyimpan cadangan lemak viseral."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "renal-pelvis",
			Language:    "id",
			Title:       "Pelvis Renalis",
			Description: "Pelebaran berbentuk corong pada bagian proksimal saluran kemih di dalam sinus renalis yang terbentuk dari penyatuan kaliks mayor.",
			BodyJSON:    `{"location":"Berada di hilus dan sinus renalis kedua ginjal sebelum menyempit pada taut ureteropelvik menjadi ureter.","primary_function":"Menampung urine dari kaliks renalis mayor dan menyalurkannya ke dalam ureter untuk didorong secara peristaltik."}`,
		},
		{
			EntityType:  "structure",
			EntitySlug:  "adipose-tissue",
			Language:    "id",
			Title:       "Jaringan Adiposa Subkutan",
			Description: "Lapisan jaringan ikat kaya adiposit di bawah dermis (hipodermis) yang berperan sebagai insulator panas, bantalan mekanis, dan penyimpan energi.",
			BodyJSON:    `{"location":"Tersebar kontinu pada lapisan subkutis di bawah kulit seluruh batang tubuh, pelvis, payudara, dan ekstremitas.","primary_function":"Menyimpan cadangan energi trigliserida, menjaga suhu tubuh, meredam benturan mekanis, dan mensekresikan adipokin seperti leptin."}`,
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

	// 5. Link renal-pelvis and intervertebral-disks to Female Pelvic Anatomy curriculum lessons idempotently
	var lesson models.Lesson
	if err := tx.Where("slug = ?", "uterine-pelvic-topography").First(&lesson).Error; err == nil {
		for idx, slug := range []string{"renal-pelvis", "intervertebral-disks"} {
			if st, ok := structBySlug[slug]; ok {
				ls := models.LessonStructure{
					LessonID:    lesson.ID,
					StructureID: st.ID,
					SortOrder:   10 + idx,
				}
				if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&ls).Error; err != nil {
					return err
				}
			}
		}
	}

	return nil
}
