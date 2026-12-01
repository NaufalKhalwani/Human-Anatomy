package database

import (
	"encoding/json"
	"fmt"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
)

// SeedPhase42ExpandedCatalog idempotently upgrades the anatomy catalog from 35 to 62 verified
// BodyParts3D v4.0 structures, activates the Endocrine System in 3D, registers the modular
// per-system chunk model metadata, and links bidirectional anatomical relationships without
// breaking any existing Phase 1–3 records.
func SeedPhase42ExpandedCatalog(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		return seedPhase42ExpandedCatalogTx(tx)
	})
}

func seedPhase42ExpandedCatalogTx(tx *gorm.DB) error {
	// Activate 3D support on Endocrine System (9/11 systems active in 3D)
	if err := tx.Model(&models.BodySystem{}).
		Where("slug IN ?", []string{"urinary", "lymphatic", "endocrine"}).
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

	var modularModel models.AnatomyModel
	if err := tx.Where("name = ?", "human-anatomy-phase42-modular").First(&modularModel).Error; err != nil {
		if err != gorm.ErrRecordNotFound {
			return err
		}
		meta, _ := json.Marshal(map[string]any{
			"coordinate_system": "Y-up standard anatomical position",
			"source":            "BodyParts3D v4.0 (DBCLS, CC BY 4.0)",
			"mesh_count":        62,
			"chunk_count":       9,
			"lods":              []string{"desktop", "mobile"},
			"compression":       "EXT_meshopt_compression",
			"validated":         true,
		})
		modularModel = models.AnatomyModel{
			Name:          "human-anatomy-phase42-modular",
			Version:       "4.2.0",
			AssetURL:      "/models/chunks/manifest.json",
			Format:        "GLB",
			FileSize:      0,
			ModelMetadata: string(meta),
			Status:        "validated",
		}
		if err := tx.Create(&modularModel).Error; err != nil {
			return err
		}
	}

	for _, item := range getPhase42StructureSeeds() {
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
		modelID := modularModel.ID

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
			return fmt.Errorf("create phase 4.2 structure %s: %w", item.Slug, err)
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
				ModelID:           modularModel.ID,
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

	// Upsert key bidirectional relationships for the new Phase 4.2 structures
	var allStructs []models.AnatomicalStructure
	if err := tx.Find(&allStructs).Error; err != nil {
		return err
	}
	structBySlug := make(map[string]models.AnatomicalStructure, len(allStructs))
	for _, s := range allStructs {
		structBySlug[s.Slug] = s
	}

	newRelations := [][3]string{
		{"heart", "aorta", "ejection_outflow"},
		{"heart", "superior-vena-cava", "venous_return"},
		{"heart", "pulmonary-artery", "pulmonary_outflow"},
		{"heart", "pulmonary-veins", "pulmonary_return"},
		{"aorta", "carotid-arteries", "branches_to"},
		{"aorta", "subclavian-vessels", "branches_to"},
		{"aorta", "renal-arteries", "branches_to"},
		{"aorta", "iliac-vessels", "bifurcates_into"},
		{"renal-arteries", "kidneys", "vascular_supply"},
		{"superior-vena-cava", "internal-jugular-veins", "drains"},
		{"larynx", "trachea", "continuous_with"},
		{"trachea", "bronchi", "bifurcates_into"},
		{"bronchi", "lungs", "ventilates"},
		{"esophagus", "stomach", "continuous_with"},
		{"stomach", "duodenum", "continuous_with"},
		{"duodenum", "small-intestine", "continuous_with"},
		{"small-intestine", "colon", "continuous_with"},
		{"liver", "gallbladder", "biliary_storage"},
		{"brain", "corpus-callosum", "commissural_tract"},
		{"brain", "thalamus", "diencephalic_relay"},
		{"brain", "hippocampus", "limbic_memory"},
		{"brain", "optic-nerves", "cranial_nerve_ii"},
		{"brain", "spinal-cord", "continuous_with"},
		{"brain", "hypothalamus", "neuroendocrine_axis"},
		{"brain", "pineal-gland", "epithalamic_gland"},
		{"thymus", "sternum", "posterior_to"},
		{"sternocleidomastoid", "clavicle", "muscle_origin"},
		{"biceps-femoris", "femur", "posterior_compartment"},
		{"soleus", "gastrocnemius", "triceps_surae"},
	}

	for _, rel := range newRelations {
		src, ok1 := structBySlug[rel[0]]
		tgt, ok2 := structBySlug[rel[1]]
		if !ok1 || !ok2 {
			continue
		}
		for _, pair := range [][2]uint{{src.ID, tgt.ID}, {tgt.ID, src.ID}} {
			var count int64
			tx.Model(&models.RelatedStructure{}).
				Where("source_structure_id = ? AND target_structure_id = ?", pair[0], pair[1]).
				Count(&count)
			if count == 0 {
				_ = tx.Create(&models.RelatedStructure{
					SourceStructureID: pair[0],
					TargetStructureID: pair[1],
					RelationshipType:  rel[2],
				}).Error
			}
		}
	}

	return nil
}

func getPhase42StructureSeeds() []structureSeed {
	return []structureSeed{
		// Cardiovascular / Vascular (9)
		{
			Slug: "aorta", Name: "Aorta", LatinName: "Aorta", TA98Code: "A12.2.02.001",
			SystemSlug: "cardiovascular", Region: "Thorax & Abdomen", Layer: "vascular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.01, 1.18, 0.0},
			Description: "Largest systemic elastic artery arising from the left ventricle and distributing oxygenated blood via ascending, arch, thoracic, and abdominal segments.",
			Location: "Originates at the aortic valve, arches over the left main bronchus, and descends anterior to the thoracic and lumbar vertebral bodies.",
			PrimaryFunction: "Conducts high-pressure oxygenated blood from the heart to all systemic arterial branches.",
			Details: []detailSeed{
				{Type: "branches", Title: "Major Branches", Content: "Brachiocephalic trunk, left common carotid, left subclavian, celiac trunk, superior/inferior mesenteric, renal, and common iliac arteries."},
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.02.001); BodyParts3D FMA3736/FMA3768/FMA3784."},
			},
		},
		{
			Slug: "superior-vena-cava", Name: "Superior Vena Cava", LatinName: "Vena cava superior", TA98Code: "A12.3.03.001",
			SystemSlug: "cardiovascular", Region: "Thorax", Layer: "vascular", Difficulty: "intermediate",
			CameraTarget: [3]float64{-0.03, 1.32, 0.02},
			Description: "Large valveless systemic vein formed by the confluence of the right and left brachiocephalic veins.",
			Location: "Superior and middle mediastinum immediately to the right of the ascending aorta.",
			PrimaryFunction: "Returns deoxygenated venous blood from the head, neck, upper limbs, and thorax to the right atrium.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.3.03.001); BodyParts3D FMA4720."},
			},
		},
		{
			Slug: "carotid-arteries", Name: "Common Carotid Arteries", LatinName: "Arteriae carotides communes", TA98Code: "A12.2.04.006",
			SystemSlug: "cardiovascular", Region: "Neck", Layer: "vascular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.46, 0.01},
			Description: "Paired major cervical arteries ascending within the carotid sheath before bifurcating into internal and external carotid arteries.",
			Location: "Bilateral anterolateral neck flanking the trachea and larynx.",
			PrimaryFunction: "Supplies oxygenated blood to the brain, face, and cervical structures.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.04.006); BodyParts3D FMA3941/FMA4058."},
			},
		},
		{
			Slug: "internal-jugular-veins", Name: "Internal Jugular Veins", LatinName: "Venae jugulares internae", TA98Code: "A12.3.05.001",
			SystemSlug: "cardiovascular", Region: "Neck", Layer: "vascular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.46, 0.0},
			Description: "Paired deep cervical veins descending lateral to the carotid arteries inside the carotid sheath.",
			Location: "Extends from the jugular foramen at the skull base to join the subclavian vein forming the brachiocephalic vein.",
			PrimaryFunction: "Drains venous blood from the cranial cavity, face, and deep neck structures.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.3.05.001); BodyParts3D FMA4754/FMA4762."},
			},
		},
		{
			Slug: "pulmonary-artery", Name: "Pulmonary Artery", LatinName: "Truncus pulmonalis", TA98Code: "A12.2.01.001",
			SystemSlug: "cardiovascular", Region: "Thorax", Layer: "vascular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.02, 1.29, 0.03},
			Description: "Great arterial trunk arising from the right ventricle and bifurcating into right and left pulmonary arteries.",
			Location: "Middle mediastinum anterior to the ascending aorta and inferior to the aortic arch.",
			PrimaryFunction: "Carries deoxygenated venous blood from the right ventricle to the pulmonary capillary beds.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.01.001); BodyParts3D FMA66326."},
			},
		},
		{
			Slug: "pulmonary-veins", Name: "Pulmonary Veins", LatinName: "Venae pulmonales", TA98Code: "A12.3.02.001",
			SystemSlug: "cardiovascular", Region: "Thorax", Layer: "vascular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.27, -0.01},
			Description: "Four pulmonary venous conduits exiting the pulmonary hila to enter the posterior wall of the left atrium.",
			Location: "Pulmonary hila and posterior middle mediastinum.",
			PrimaryFunction: "Delivers freshly oxygenated blood from the lungs to the left atrium.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.3.02.001); BodyParts3D FMA66643."},
			},
		},
		{
			Slug: "subclavian-vessels", Name: "Subclavian Vessels", LatinName: "Vasa subclavia", TA98Code: "A12.2.08.001",
			SystemSlug: "cardiovascular", Region: "Thoracic Outlet", Layer: "vascular", Difficulty: "advanced",
			CameraTarget: [3]float64{0.0, 1.38, 0.0},
			Description: "Paired subclavian arteries and veins arching over the first rib posterior to the clavicle.",
			Location: "Root of the neck and superior thoracic aperture.",
			PrimaryFunction: "Provides primary arterial supply and venous drainage for the upper limbs and posterior cerebral circulation (via vertebral arteries).",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.08.001); BodyParts3D FMA4694/FMA3953/FMA4755/FMA4763."},
			},
		},
		{
			Slug: "renal-arteries", Name: "Renal Arteries", LatinName: "Arteriae renales", TA98Code: "A12.2.12.075",
			SystemSlug: "cardiovascular", Region: "Retroperitoneum", Layer: "vascular", Difficulty: "advanced",
			CameraTarget: [3]float64{0.0, 1.07, -0.02},
			Description: "Paired lateral branches of the abdominal aorta supplying roughly 20% of resting cardiac output to the kidneys.",
			Location: "Retroperitoneal space at approximately the L1-L2 vertebral level.",
			PrimaryFunction: "Delivers high-flow arterial blood to the bilateral renal hila for glomerular filtration.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.12.075); BodyParts3D FMA14752/FMA14753."},
			},
		},
		{
			Slug: "iliac-vessels", Name: "Common Iliac Vessels", LatinName: "Vasa iliaca communia", TA98Code: "A12.2.14.001",
			SystemSlug: "cardiovascular", Region: "Pelvis", Layer: "vascular", Difficulty: "advanced",
			CameraTarget: [3]float64{0.0, 0.93, -0.01},
			Description: "Paired terminal arterial bifurcations of the abdominal aorta and corresponding venous tributaries converging into the inferior vena cava.",
			Location: "Lower retroperitoneum and pelvic brim anterior to L4-S1.",
			PrimaryFunction: "Distributes arterial blood to and drains venous blood from the pelvic viscera and lower extremities.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A12.2.14.001); BodyParts3D FMA14765/FMA14766/FMA21387/FMA21388."},
			},
		},

		// Nervous (5)
		{
			Slug: "spinal-cord", Name: "Spinal Cord", LatinName: "Medulla spinalis", TA98Code: "A14.1.02.001",
			SystemSlug: "nervous", Region: "Vertebral Canal", Layer: "nervous", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 1.24, -0.06},
			Description: "Cylindrical central nervous conduit continuous with the medulla oblongata extending through the vertebral canal.",
			Location: "Within the cervical, thoracic, and upper lumbar vertebral canal (foramen magnum to L1/L2).",
			PrimaryFunction: "Transmits ascending sensory and descending motor tracts between the brain and peripheral nerves while mediating spinal reflexes.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.02.001); BodyParts3D FMA78497."},
			},
		},
		{
			Slug: "corpus-callosum", Name: "Corpus Callosum", LatinName: "Corpus callosum", TA98Code: "A14.1.09.241",
			SystemSlug: "nervous", Region: "Cranial Cavity", Layer: "nervous", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.62, 0.0},
			Description: "Largest white-matter commissural bundle in the human brain bridging the left and right cerebral hemispheres.",
			Location: "Deep midline of the cerebrum forming the roof of the lateral ventricles.",
			PrimaryFunction: "Integrates motor, sensory, and cognitive information across both cerebral hemispheres.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.09.241); BodyParts3D FMA86464."},
			},
		},
		{
			Slug: "thalamus", Name: "Thalamus", LatinName: "Thalamus", TA98Code: "A14.1.08.101",
			SystemSlug: "nervous", Region: "Cranial Cavity", Layer: "nervous", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.60, 0.0},
			Description: "Paired ovoid gray-matter nuclei forming the largest portion of the diencephalon.",
			Location: "Deep central brain flanking the third ventricle superior to the midbrain.",
			PrimaryFunction: "Acts as the primary relay and gating station for sensory and motor signals projecting to the cerebral cortex.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.08.101); BodyParts3D FMA258714/FMA258716."},
			},
		},
		{
			Slug: "hippocampus", Name: "Hippocampus", LatinName: "Hippocampus", TA98Code: "A14.1.09.321",
			SystemSlug: "nervous", Region: "Cranial Cavity", Layer: "nervous", Difficulty: "advanced",
			CameraTarget: [3]float64{0.03, 1.58, 0.0},
			Description: "Paired seahorse-shaped allocortical limbic structures within the medial temporal lobes.",
			Location: "Floor of the inferior horn of each lateral ventricle.",
			PrimaryFunction: "Consolidates declarative short-term memory into long-term memory and supports spatial navigation.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.09.321); BodyParts3D FMA72713/FMA72714."},
			},
		},
		{
			Slug: "optic-nerves", Name: "Optic Nerves & Chiasm", LatinName: "Nervi optici et chiasma opticum", TA98Code: "A14.2.01.006",
			SystemSlug: "nervous", Region: "Cranial Base", Layer: "nervous", Difficulty: "advanced",
			CameraTarget: [3]float64{0.0, 1.58, 0.04},
			Description: "Cranial nerve II pathways transmitting retinal visual impulses posteriorly to the optic chiasm and tracts.",
			Location: "Anterior cranial fossa extending from the posterior orbits to the sellar region.",
			PrimaryFunction: "Conveys binocular visual information from the retinae to the lateral geniculate nuclei.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.2.01.006); BodyParts3D FMA50875/FMA50878/FMA62045."},
			},
		},

		// Digestive (5)
		{
			Slug: "esophagus", Name: "Esophagus", LatinName: "Oesophagus", TA98Code: "A05.4.01.001",
			SystemSlug: "digestive", Region: "Neck & Thorax", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 1.30, -0.03},
			Description: "Fibromuscular alimentary tube descending posterior to the trachea through the posterior mediastinum.",
			Location: "Extends from the cricoid cartilage (C6) through the esophageal hiatus (T10) to the gastric cardia.",
			PrimaryFunction: "Propels food boluses and liquids from the pharynx to the stomach via coordinated peristalsis.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.4.01.001); BodyParts3D FMA7131."},
			},
		},
		{
			Slug: "gallbladder", Name: "Gallbladder", LatinName: "Vesica biliaris", TA98Code: "A05.8.02.001",
			SystemSlug: "digestive", Region: "Abdomen (RUQ)", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{-0.06, 1.09, 0.04},
			Description: "Pear-shaped muscular biliary sac nestled along the inferior visceral surface of the liver.",
			Location: "Right upper quadrant beneath the right hepatic lobe.",
			PrimaryFunction: "Stores, concentrates, and releases hepatic bile into the duodenum to emulsify dietary lipids.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.8.02.001); BodyParts3D FMA7202."},
			},
		},
		{
			Slug: "duodenum", Name: "Duodenum", LatinName: "Duodenum", TA98Code: "A05.6.02.001",
			SystemSlug: "digestive", Region: "Upper Abdomen", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{-0.02, 1.04, 0.0},
			Description: "C-shaped proximal segment of the small intestine curving tightly around the head of the pancreas.",
			Location: "Primarily retroperitoneal in the epigastric and umbilical regions.",
			PrimaryFunction: "Neutralizes acidic gastric chyme and mixes it with bile and pancreatic enzymes for chemical digestion.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.6.02.001); BodyParts3D FMA7206."},
			},
		},
		{
			Slug: "small-intestine", Name: "Small Intestine (Jejunum & Ileum)", LatinName: "Intestinum tenue", TA98Code: "A05.6.01.001",
			SystemSlug: "digestive", Region: "Abdomen", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 0.96, 0.04},
			Description: "Coiled intraperitoneal jejunal and ileal loops suspended by the mesentery within the central abdominal cavity.",
			Location: "Central and lower abdomen framed by the ascending, transverse, and descending colon.",
			PrimaryFunction: "Performs the majority of enzymatic nutrient, vitamin, and electrolyte absorption across mucosal villi.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.6.01.001); BodyParts3D FMA7207/FMA7208."},
			},
		},
		{
			Slug: "colon", Name: "Large Intestine (Colon)", LatinName: "Colon", TA98Code: "A05.7.03.001",
			SystemSlug: "digestive", Region: "Abdomen & Pelvis", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 0.98, 0.03},
			Description: "Haustrated colonic frame comprising ascending, transverse, descending, and sigmoid segments.",
			Location: "Peripheral abdominal cavity arching around the small intestine.",
			PrimaryFunction: "Absorbs water and electrolytes, hosts commensal microbiota, and compacts fecal residue.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A05.7.03.001); BodyParts3D FMA14543nsn."},
			},
		},

		// Respiratory (2)
		{
			Slug: "larynx", Name: "Larynx", LatinName: "Larynx", TA98Code: "A06.2.01.001",
			SystemSlug: "respiratory", Region: "Anterior Neck", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 1.46, 0.03},
			Description: "Cartilaginous airway organ housing the vocal folds superior to the trachea.",
			Location: "Anterior midline neck at vertebral levels C3-C6.",
			PrimaryFunction: "Protects the lower airway during swallowing, regulates airflow, and produces phonation.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A06.2.01.001); BodyParts3D FMA55099."},
			},
		},
		{
			Slug: "bronchi", Name: "Main Bronchi", LatinName: "Bronchi principales", TA98Code: "A06.4.01.001",
			SystemSlug: "respiratory", Region: "Thorax", Layer: "internal-organs", Difficulty: "beginner",
			CameraTarget: [3]float64{0.0, 1.30, -0.01},
			Description: "Right and left primary conducting airways bifurcating from the trachea at the carina.",
			Location: "Middle mediastinum entering the right and left pulmonary hila at T4-T5.",
			PrimaryFunction: "Conducts inspired air from the trachea into the lobar and segmental bronchi of both lungs.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A06.4.01.001); BodyParts3D FMA7409."},
			},
		},

		// Lymphatic (1)
		{
			Slug: "thymus", Name: "Thymus", LatinName: "Thymus", TA98Code: "A13.1.02.001",
			SystemSlug: "lymphatic", Region: "Superior Mediastinum", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.34, 0.05},
			Description: "Bilobed primary lymphoid organ positioned directly posterior to the manubrium of the sternum.",
			Location: "Anterior and superior mediastinum anterior to the great vessels.",
			PrimaryFunction: "Site of T-lymphocyte maturation, positive/negative selection, and adaptive immune tolerance.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A13.1.02.001); BodyParts3D FMA71194/FMA71195."},
			},
		},

		// Endocrine (2 — Activates Endocrine System in 3D!)
		{
			Slug: "hypothalamus", Name: "Hypothalamus", LatinName: "Hypothalamus", TA98Code: "A14.1.08.401",
			SystemSlug: "endocrine", Region: "Cranial Cavity (Diencephalon)", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.59, 0.01},
			Description: "Master neuroendocrine control center forming the floor and inferior lateral walls of the third ventricle.",
			Location: "Inferior to the thalamus and superior to the pituitary stalk.",
			PrimaryFunction: "Links the nervous and endocrine systems via releasing/inhibiting hormones regulating homeostasis, thermoregulation, and pituitary secretion.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A14.1.08.401); BodyParts3D FMA62008nsn."},
			},
		},
		{
			Slug: "pineal-gland", Name: "Pineal Gland", LatinName: "Glandula pinealis", TA98Code: "A11.2.00.001",
			SystemSlug: "endocrine", Region: "Cranial Cavity (Epithalamus)", Layer: "internal-organs", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.0, 1.59, -0.01},
			Description: "Small midline neuroendocrine gland projecting posteriorly from the roof of the third ventricle.",
			Location: "Posterior aspect of the diencephalon superior to the midbrain colliculi.",
			PrimaryFunction: "Secretes melatonin in response to photoperiodic signals to entrain circadian sleep-wake rhythms.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A11.2.00.001); BodyParts3D FMA62033."},
			},
		},

		// Muscular (3)
		{
			Slug: "sternocleidomastoid", Name: "Sternocleidomastoid", LatinName: "Musculus sternocleidomastoideus", TA98Code: "A04.2.01.008",
			SystemSlug: "muscular", Region: "Neck", Layer: "superficial-muscular", Difficulty: "beginner",
			CameraTarget: [3]float64{0.05, 1.46, 0.02},
			Description: "Prominent paired superficial cervical muscle dividing the anterior and posterior triangles of the neck.",
			Location: "Extends obliquely from the manubrium and medial clavicle to the mastoid process.",
			PrimaryFunction: "Unilaterally rotates the head to the opposite side and ipsilaterally flexes the neck; bilaterally flexes the cervical spine.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.2.01.008); BodyParts3D FMA13408/FMA13409."},
			},
		},
		{
			Slug: "biceps-femoris", Name: "Biceps Femoris", LatinName: "Musculus biceps femoris", TA98Code: "A04.7.02.032",
			SystemSlug: "muscular", Region: "Posterior Thigh", Layer: "deep-muscular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.10, 0.68, -0.05},
			Description: "Lateral two-headed hamstring muscle of the posterior thigh compartment.",
			Location: "Posterior lateral thigh extending from the ischial tuberosity and linea aspera to the fibular head.",
			PrimaryFunction: "Flexes the knee joint, laterally rotates the flexed leg, and extends the hip (long head).",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.7.02.032); BodyParts3D FMA45888/FMA45889/FMA45891/FMA45892."},
			},
		},
		{
			Slug: "soleus", Name: "Soleus", LatinName: "Musculus soleus", TA98Code: "A04.7.02.047",
			SystemSlug: "muscular", Region: "Posterior Leg", Layer: "deep-muscular", Difficulty: "intermediate",
			CameraTarget: [3]float64{0.09, 0.30, -0.05},
			Description: "Broad multipennate postural plantarflexor lying deep to the gastrocnemius.",
			Location: "Posterior compartment of the leg converging with the gastrocnemius into the calcaneal (Achilles) tendon.",
			PrimaryFunction: "Provides sustained ankle plantarflexion during standing, walking, and running.",
			Details: []detailSeed{
				{Type: "references", Title: "References", Content: "Terminologia Anatomica (TA98: A04.7.02.047); BodyParts3D FMA22558/FMA22559."},
			},
		},
	}
}
