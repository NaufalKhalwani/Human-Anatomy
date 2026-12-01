package database

import (
	"encoding/json"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// SeedPhase46DFemaleContent idempotently adds the 3 verified HuBMAP HRA VH_F female reproductive
// structures (uterus, ovaries, fallopian-tubes), activates 3D support on the Reproductive System,
// registers the Female HRA model metadata, seeds a dedicated Female Pelvic & Reproductive Anatomy
// learning path (1 module, 2 lessons), and adds Indonesian translations without altering any male data.
func SeedPhase46DFemaleContent(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		return seedPhase46DFemaleContentTx(tx)
	})
}

func seedPhase46DFemaleContentTx(tx *gorm.DB) error {
	// 1. Activate 3D support on Reproductive System (10/11 systems active in 3D)
	if err := tx.Model(&models.BodySystem{}).
		Where("slug = ?", "reproductive").
		Update("has_3d_support", true).Error; err != nil {
		return err
	}

	var reproSys models.BodySystem
	if err := tx.Where("slug = ?", "reproductive").First(&reproSys).Error; err != nil {
		return err
	}

	// 2. Register Female HRA AnatomyModel record (idempotent)
	var femaleModel models.AnatomyModel
	if err := tx.Where("name = ?", "human-anatomy-female-hra").First(&femaleModel).Error; err != nil {
		if err != gorm.ErrRecordNotFound {
			return err
		}
		meta, _ := json.Marshal(map[string]any{
			"variant":           "female_hra",
			"coordinate_system": "Y-up standard anatomical position (independent VH_F normalization)",
			"source":            "HuBMAP Human Reference Atlas (HRA) 3D Reference Object Library (Visible Human Female)",
			"license":           "CC BY 4.0 International",
			"mesh_count":        20,
			"chunk_count":       8,
			"lods":              []string{"desktop", "mobile"},
			"compression":       "EXT_meshopt_compression",
			"validated":         true,
		})
		femaleModel = models.AnatomyModel{
			Name:          "human-anatomy-female-hra",
			Version:       "4.6.0-beta.1",
			AssetURL:      "/models/chunks-female-hra/manifest.json",
			Format:        "GLB",
			FileSize:      1545292,
			ModelMetadata: string(meta),
			Status:        "validated",
		}
		if err := tx.Create(&femaleModel).Error; err != nil {
			return err
		}
	}

	// 3. Seed 3 verified female reproductive structures with referenced clinical/anatomical details
	reproSeeds := []structureSeed{
		{
			Slug:            "uterus",
			Name:            "Uterus",
			LatinName:       "Uterus",
			TA98Code:        "A09.1.03.001",
			SystemSlug:      "reproductive",
			Region:          "Pelvic Cavity",
			Layer:           "internal-organs",
			Difficulty:      "beginner",
			Description:     "Hollow, thick-walled, pear-shaped fibromuscular pelvic organ positioned between the urinary bladder anteriorly and the rectum posteriorly.",
			Location:        "Midline of the true pelvis, typically anteverted and anteflexed superior to the urinary bladder.",
			PrimaryFunction: "Houses, nourishes, and protects a developing embryo and fetus during gestation and generates rhythmic myometrial contractions during parturition.",
			CameraTarget:    [3]float64{0.0, 0.72, 0.02},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Regional Anatomy & Wall Layers", Content: "Divided into the fundus, body (corpus), isthmus, and cervix. Its wall consists of three histological layers: the functional endometrium, thick smooth-muscle myometrium, and serosal perimetrium."},
				{Type: "landmarks", Title: "Ligamentous Support", Content: "Stabilized by the broad ligament, round ligament of the uterus, cardinal (transverse cervical) ligaments, uterosacral ligaments, and the pelvic floor (levator ani)."},
				{Type: "vascular", Title: "Blood Supply & Innervation", Content: "Primarily supplied by the uterine arteries (branches of the internal iliac arteries) with ovarian anastomoses; autonomic innervation arises from the uterovaginal plexus (T12–L1 sympathetic, S2–S4 parasympathetic)."},
				{Type: "clinical_notes", Title: "Clinical Correlations", Content: "Uterine position (anteversion vs retroversion) and pelvic floor integrity are key landmarks in gynecologic imaging, hysteroscopy, and obstetric assessment."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A09.1.03.001); UBERON:0000995; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "ovaries",
			Name:            "Ovaries",
			LatinName:       "Ovaria",
			TA98Code:        "A09.1.01.001",
			SystemSlug:      "reproductive",
			Region:          "Pelvic Cavity",
			Layer:           "internal-organs",
			Difficulty:      "beginner",
			Description:     "Paired almond-shaped female gonads and endocrine glands suspended on the lateral pelvic walls within the ovarian fossae.",
			Location:        "Bilateral true pelvis posterior to the broad ligament, near the bifurcation of the common iliac vessels and adjacent to the tubal fimbriae.",
			PrimaryFunction: "Produces and releases mature oocytes (oogenesis/ovulation) and secretes steroid hormones (estrogens and progesterone) regulating the menstrual cycle and pregnancy.",
			CameraTarget:    [3]float64{0.05, 0.75, 0.0},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Histological Organization", Content: "Organized into an outer ovarian cortex housing primordial through Graafian follicles and corpora lutea, and a vascular inner medulla containing neurovascular hilum structures."},
				{Type: "landmarks", Title: "Peritoneal Attachments", Content: "Anchored by the mesovarium (posterior leaf of the broad ligament), the ovarian ligament medially to the uterine cornu, and the suspensory ligament of the ovary laterally conveying the ovarian vessels."},
				{Type: "vascular", Title: "Blood Supply & Lymphatics", Content: "Supplied by the ovarian arteries arising directly from the abdominal aorta (L2) with uterine artery anastomoses; lymphatic drainage follows the ovarian vessels to the para-aortic (lumbar) nodes."},
				{Type: "clinical_notes", Title: "Clinical Correlations", Content: "Because the suspensory ligament carries the ovarian vessels and crosses anterior to the ureter at the pelvic brim, recognizing ureteral adjacency is critical in pelvic anatomy."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A09.1.01.001); UBERON:0002119/0002118; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
		{
			Slug:            "fallopian-tubes",
			Name:            "Uterine (Fallopian) Tubes",
			LatinName:       "Tubae uterinae",
			TA98Code:        "A09.1.02.001",
			SystemSlug:      "reproductive",
			Region:          "Pelvic Cavity",
			Layer:           "internal-organs",
			Difficulty:      "intermediate",
			Description:     "Paired ciliated fibromuscular conduits extending laterally from the superolateral uterine horns toward each ovary within the mesosalpinx.",
			Location:        "Upper free margin of the broad ligament (mesosalpinx) spanning between the uterine cornua and the peritoneal cavity adjacent to each ovary.",
			PrimaryFunction: "Captures ovulated oocytes via mobile fimbriae, provides the primary physiological site for fertilization (ampulla), and transports the early embryo into the uterine cavity.",
			CameraTarget:    [3]float64{0.04, 0.76, 0.01},
			Details: []detailSeed{
				{Type: "anatomy", Title: "Four Anatomical Segments", Content: "From lateral to medial: funnel-shaped infundibulum with finger-like fimbriae, wide thin-walled ampulla (most common fertilization site), narrow muscular isthmus, and intramural (uterine) segment piercing the myometrium."},
				{Type: "vascular", Title: "Vascular & Neural Supply", Content: "Dual arterial perfusion from tubal branches of both the uterine and ovarian arteries within the mesosalpinx; autonomic innervation from the ovarian and uterovaginal plexuses."},
				{Type: "clinical_notes", Title: "Clinical Correlations", Content: "The open abdominal ostium creates a direct communication between the female reproductive tract and the peritoneal cavity; impaired ciliary transport in the ampulla is a primary mechanism in tubal ectopic implantation."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A09.1.02.001); UBERON:0001303/0001302; Gray's Anatomy, 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0)."},
			},
		},
	}

	structBySlug := make(map[string]models.AnatomicalStructure)
	var existingAll []models.AnatomicalStructure
	tx.Find(&existingAll)
	for _, st := range existingAll {
		structBySlug[st.Slug] = st
	}

	for _, item := range reproSeeds {
		if existing, ok := structBySlug[item.Slug]; ok {
			// Ensure has_3d_mesh = true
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
			SystemID:         reproSys.ID,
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
			ModelID:           femaleModel.ID,
			StructureID:       record.ID,
			MeshName:          item.Slug,
			MeshIdentifier:    item.Slug,
			VisibilityDefault: true,
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&mesh).Error; err != nil {
			return err
		}
	}

	// 4. Bidirectional anatomical relationships for female pelvic & reproductive structures
	relPairs := [][3]string{
		{"uterus", "fallopian-tubes", "continuous_with"},
		{"fallopian-tubes", "ovaries", "captures_oocyte_from"},
		{"uterus", "urinary-bladder", "posterior_to"},
		{"uterus", "pelvis", "protected_by"},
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

	// 5. Dedicated Female Pelvic & Reproductive Anatomy Learning Path (1 Module, 2 Lessons)
	var path models.LearningPath
	if err := tx.Where("slug = ?", "female-pelvic-reproductive-anatomy").First(&path).Error; err != nil {
		if err != gorm.ErrRecordNotFound {
			return err
		}
		objs, _ := json.Marshal([]string{
			"Identify the uterus, ovaries, and uterine (fallopian) tubes in the Female VH_F 3D model.",
			"Describe pelvic organ topography relative to the bony pelvis and urinary bladder.",
			"Trace oocyte transport from the ovarian fimbriae through the tubal ampulla to the uterine cavity.",
		})
		relSys, _ := json.Marshal([]string{"reproductive", "urinary", "skeletal"})
		path = models.LearningPath{
			Slug:               "female-pelvic-reproductive-anatomy",
			Title:              "Female Pelvic & Reproductive Anatomy",
			Description:        "Explore verified HuBMAP HRA Visible Human Female (VH_F) pelvic and reproductive structures, spatial organ relations, and TA98 clinical nomenclature.",
			DifficultyLevel:    "intermediate",
			ObjectivesJSON:     string(objs),
			EstimatedMinutes:   20,
			RelatedSystemsJSON: string(relSys),
		}
		if err := tx.Create(&path).Error; err != nil {
			return err
		}
	}

	var mod models.LearningModule
	if err := tx.Where("slug = ?", "female-reproductive-organs").First(&mod).Error; err != nil {
		if err != gorm.ErrRecordNotFound {
			return err
		}
		mod = models.LearningModule{
			LearningPathID: path.ID,
			Slug:           "female-reproductive-organs",
			Title:          "Female Pelvic Viscera & Adnexa",
			Description:    "Topographical and functional anatomy of the uterus, ovaries, and uterine tubes within the true pelvis.",
			SortOrder:      1,
		}
		if err := tx.Create(&mod).Error; err != nil {
			return err
		}
	}

	type femaleLessonSeed struct {
		Slug       string
		Title      string
		Desc       string
		Content    string
		Objectives []string
		Minutes    int
		SortOrder  int
		References string
		Structures []string
	}
	lessonSeeds := []femaleLessonSeed{
		{
			Slug:  "uterine-pelvic-topography",
			Title: "Uterine Structure & Pelvic Topography",
			Desc:  "Examine the fundus, corpus, and cervix of the uterus and its anterior-posterior relations to the urinary bladder and bony pelvis.",
			Content: "Within the true pelvis, the uterus (TA98: A09.1.03.001) lies posterior and superior to the urinary bladder and anterior to the rectum. " +
				"Its fibromuscular wall comprises the cyclic endometrium, thick smooth-muscle myometrium, and peritoneal perimetrium. " +
				"Inspect the Female VH_F 3D model to observe how the bony pelvic girdle shields the uterus and urinary bladder.",
			Objectives: []string{
				"Distinguish the fundus, body, isthmus, and cervix of the uterus.",
				"Locate the uterus relative to the urinary bladder and pelvic girdle in 3D.",
			},
			Minutes:    10,
			SortOrder:  1,
			References: "Terminologia Anatomica (TA98: A09.1.03.001); Gray's Anatomy 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0).",
			Structures: []string{"uterus", "urinary-bladder", "pelvis"},
		},
		{
			Slug:  "adnexal-anatomy-ovaries-tubes",
			Title: "Adnexal Anatomy: Ovaries & Uterine Tubes",
			Desc:  "Study bilateral ovarian suspension, endocrine/gametogenic function, and the four segments of the uterine (fallopian) tubes.",
			Content: "The uterine adnexa comprise the paired ovaries (Ovaria, TA98: A09.1.01.001) and uterine tubes (Tubae uterinae, TA98: A09.1.02.001). " +
				"During ovulation, ciliated fimbriae of the infundibulum sweep the oocyte into the ampulla—the primary site of fertilization—before muscular peristalsis and ciliary motion guide the early embryo through the isthmus into the uterine cavity.",
			Objectives: []string{
				"Identify the infundibulum, ampulla, isthmus, and intramural segments of the uterine tubes.",
				"Explain dual endocrine and gametogenic roles of the ovaries and their peritoneal attachments.",
			},
			Minutes:    10,
			SortOrder:  2,
			References: "Terminologia Anatomica (TA98: A09.1.01.001, A09.1.02.001); UBERON:0002118/0001302; HuBMAP HRA VH_F (CC BY 4.0).",
			Structures: []string{"ovaries", "fallopian-tubes", "uterus"},
		},
	}

	for _, ls := range lessonSeeds {
		var lesson models.Lesson
		slugVal := ls.Slug
		if err := tx.Where("slug = ?", slugVal).First(&lesson).Error; err != nil {
			if err != gorm.ErrRecordNotFound {
				return err
			}
			objJSON, _ := json.Marshal(ls.Objectives)
			lesson = models.Lesson{
				LearningPathID:   path.ID,
				ModuleID:         &mod.ID,
				Slug:             &slugVal,
				Title:            ls.Title,
				Description:      ls.Desc,
				Content:          ls.Content,
				ObjectivesJSON:   string(objJSON),
				EstimatedMinutes: ls.Minutes,
				ReferencesText:   ls.References,
				SortOrder:        ls.SortOrder,
			}
			if err := tx.Create(&lesson).Error; err != nil {
				return err
			}
		}

		for idx, stSlug := range ls.Structures {
			st, ok := structBySlug[stSlug]
			if !ok {
				continue
			}
			link := models.LessonStructure{
				LessonID:    lesson.ID,
				StructureID: st.ID,
				SortOrder:   idx + 1,
			}
			if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&link).Error; err != nil {
				return err
			}
		}
	}

	// 6. Seed Indonesian translations for the 3 female reproductive structures + new learning path
	idRows := []models.ContentTranslation{
		{
			EntityType:  "structure",
			EntitySlug:  "uterus",
			Language:    "id",
			Title:       "Rahim (Uterus)",
			Description: "Organ otot berongga berbentuk buah pir di rongga panggul sejati di antara kandung kemih dan rektum yang menampung serta melindungi perkembangan janin.",
		},
		{
			EntityType:  "structure",
			EntitySlug:  "ovaries",
			Language:    "id",
			Title:       "Ovarium (Indung Telur)",
			Description: "Sepasang gonad wanita dan kelenjar endokrin berbentuk almond di dinding lateral panggul yang menghasilkan oosit serta hormon estrogen dan progesteron.",
		},
		{
			EntityType:  "structure",
			EntitySlug:  "fallopian-tubes",
			Language:    "id",
			Title:       "Tuba Falopi (Tuba Uterina)",
			Description: "Sepasang saluran fibromuskular bersilia yang menghubungkan kornu uterus ke dekat ovarium untuk menangkap oosit, menjadi lokasi utama fertilisasi (ampula), dan menyalurkan embrio ke rahim.",
		},
		{
			EntityType:  "learning_path",
			EntitySlug:  "female-pelvic-reproductive-anatomy",
			Language:    "id",
			Title:       "Anatomi Panggul & Reproduksi Wanita",
			Description: "Pelajari struktur panggul dan reproduksi wanita terverifikasi HuBMAP HRA (VH_F), hubungan topografis organ panggul, serta terminologi klinis TA98.",
		},
	}
	for _, r := range idRows {
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "entity_type"}, {Name: "entity_slug"}, {Name: "language"}},
			DoUpdates: clause.AssignmentColumns([]string{"title", "description"}),
		}).Create(&r).Error; err != nil {
			return err
		}
	}

	return nil
}
