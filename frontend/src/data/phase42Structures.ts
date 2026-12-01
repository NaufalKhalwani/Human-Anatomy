import type { KnowledgeLevel, LayerId } from "../types/anatomy";

export interface Phase42SeedInput {
  id: number;
  slug: string;
  name: string;
  latin_name: string;
  ta98_code: string;
  system_slug: string;
  region: string;
  layer: LayerId;
  difficulty_level: KnowledgeLevel;
  description: string;
  location: string;
  primary_function: string;
  details: Array<{ detail_type: string; title: string; content: string }>;
}

export const PHASE42_SEED_INPUTS: Phase42SeedInput[] = [
  // Cardiovascular / Vascular (9)
  {
    id: 36, slug: "aorta", name: "Aorta", latin_name: "Aorta", ta98_code: "A12.2.02.001",
    system_slug: "cardiovascular", region: "Thorax & Abdomen", layer: "vascular", difficulty_level: "beginner",
    description: "Largest systemic elastic artery arising from the left ventricle and distributing oxygenated blood via ascending, arch, thoracic, and abdominal segments.",
    location: "Originates at the aortic valve, arches over the left main bronchus, and descends anterior to the thoracic and lumbar vertebral bodies.",
    primary_function: "Conducts high-pressure oxygenated blood from the heart to all systemic arterial branches.",
    details: [
      { detail_type: "branches", title: "Major Branches", content: "Brachiocephalic trunk, left common carotid, left subclavian, celiac trunk, mesenteric, renal, and common iliac arteries." },
      { detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.02.001); BodyParts3D FMA3736/FMA3768/FMA3784." },
    ],
  },
  {
    id: 37, slug: "superior-vena-cava", name: "Superior Vena Cava", latin_name: "Vena cava superior", ta98_code: "A12.3.03.001",
    system_slug: "cardiovascular", region: "Thorax", layer: "vascular", difficulty_level: "intermediate",
    description: "Large valveless systemic vein formed by the confluence of the right and left brachiocephalic veins.",
    location: "Superior and middle mediastinum immediately to the right of the ascending aorta.",
    primary_function: "Returns deoxygenated venous blood from the head, neck, upper limbs, and thorax to the right atrium.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.3.03.001); BodyParts3D FMA4720." }],
  },
  {
    id: 38, slug: "carotid-arteries", name: "Common Carotid Arteries", latin_name: "Arteriae carotides communes", ta98_code: "A12.2.04.006",
    system_slug: "cardiovascular", region: "Neck", layer: "vascular", difficulty_level: "intermediate",
    description: "Paired major cervical arteries ascending within the carotid sheath before bifurcating into internal and external carotid arteries.",
    location: "Bilateral anterolateral neck flanking the trachea and larynx.",
    primary_function: "Supplies oxygenated blood to the brain, face, and cervical structures.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.04.006); BodyParts3D FMA3941/FMA4058." }],
  },
  {
    id: 39, slug: "internal-jugular-veins", name: "Internal Jugular Veins", latin_name: "Venae jugulares internae", ta98_code: "A12.3.05.001",
    system_slug: "cardiovascular", region: "Neck", layer: "vascular", difficulty_level: "intermediate",
    description: "Paired deep cervical veins descending lateral to the carotid arteries inside the carotid sheath.",
    location: "Extends from the jugular foramen at the skull base to join the subclavian vein forming the brachiocephalic vein.",
    primary_function: "Drains venous blood from the cranial cavity, face, and deep neck structures.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.3.05.001); BodyParts3D FMA4754/FMA4762." }],
  },
  {
    id: 40, slug: "pulmonary-artery", name: "Pulmonary Artery", latin_name: "Truncus pulmonalis", ta98_code: "A12.2.01.001",
    system_slug: "cardiovascular", region: "Thorax", layer: "vascular", difficulty_level: "intermediate",
    description: "Great arterial trunk arising from the right ventricle and bifurcating into right and left pulmonary arteries.",
    location: "Middle mediastinum anterior to the ascending aorta and inferior to the aortic arch.",
    primary_function: "Carries deoxygenated venous blood from the right ventricle to the pulmonary capillary beds.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.01.001); BodyParts3D FMA66326." }],
  },
  {
    id: 41, slug: "pulmonary-veins", name: "Pulmonary Veins", latin_name: "Venae pulmonales", ta98_code: "A12.3.02.001",
    system_slug: "cardiovascular", region: "Thorax", layer: "vascular", difficulty_level: "intermediate",
    description: "Four pulmonary venous conduits exiting the pulmonary hila to enter the posterior wall of the left atrium.",
    location: "Pulmonary hila and posterior middle mediastinum.",
    primary_function: "Delivers freshly oxygenated blood from the lungs to the left atrium.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.3.02.001); BodyParts3D FMA66643." }],
  },
  {
    id: 42, slug: "subclavian-vessels", name: "Subclavian Vessels", latin_name: "Vasa subclavia", ta98_code: "A12.2.08.001",
    system_slug: "cardiovascular", region: "Thoracic Outlet", layer: "vascular", difficulty_level: "advanced",
    description: "Paired subclavian arteries and veins arching over the first rib posterior to the clavicle.",
    location: "Root of the neck and superior thoracic aperture.",
    primary_function: "Provides primary arterial supply and venous drainage for the upper limbs and posterior cerebral circulation.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.08.001); BodyParts3D FMA4694/FMA3953/FMA4755/FMA4763." }],
  },
  {
    id: 43, slug: "renal-arteries", name: "Renal Arteries", latin_name: "Arteriae renales", ta98_code: "A12.2.12.075",
    system_slug: "cardiovascular", region: "Retroperitoneum", layer: "vascular", difficulty_level: "advanced",
    description: "Paired lateral branches of the abdominal aorta supplying roughly 20% of resting cardiac output to the kidneys.",
    location: "Retroperitoneal space at approximately the L1-L2 vertebral level.",
    primary_function: "Delivers high-flow arterial blood to the bilateral renal hila for glomerular filtration.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.12.075); BodyParts3D FMA14752/FMA14753." }],
  },
  {
    id: 44, slug: "iliac-vessels", name: "Common Iliac Vessels", latin_name: "Vasa iliaca communia", ta98_code: "A12.2.14.001",
    system_slug: "cardiovascular", region: "Pelvis", layer: "vascular", difficulty_level: "advanced",
    description: "Paired terminal arterial bifurcations of the abdominal aorta and corresponding venous tributaries converging into the inferior vena cava.",
    location: "Lower retroperitoneum and pelvic brim anterior to L4-S1.",
    primary_function: "Distributes arterial blood to and drains venous blood from the pelvic viscera and lower extremities.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A12.2.14.001); BodyParts3D FMA14765/FMA14766/FMA21387/FMA21388." }],
  },

  // Nervous (5)
  {
    id: 45, slug: "spinal-cord", name: "Spinal Cord", latin_name: "Medulla spinalis", ta98_code: "A14.1.02.001",
    system_slug: "nervous", region: "Vertebral Canal", layer: "nervous", difficulty_level: "beginner",
    description: "Cylindrical central nervous conduit continuous with the medulla oblongata extending through the vertebral canal.",
    location: "Within the cervical, thoracic, and upper lumbar vertebral canal (foramen magnum to L1/L2).",
    primary_function: "Transmits ascending sensory and descending motor tracts between the brain and peripheral nerves while mediating spinal reflexes.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.1.02.001); BodyParts3D FMA78497." }],
  },
  {
    id: 46, slug: "corpus-callosum", name: "Corpus Callosum", latin_name: "Corpus callosum", ta98_code: "A14.1.09.241",
    system_slug: "nervous", region: "Cranial Cavity", layer: "nervous", difficulty_level: "intermediate",
    description: "Largest white-matter commissural bundle in the human brain bridging the left and right cerebral hemispheres.",
    location: "Deep midline of the cerebrum forming the roof of the lateral ventricles.",
    primary_function: "Integrates motor, sensory, and cognitive information across both cerebral hemispheres.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.1.09.241); BodyParts3D FMA86464." }],
  },
  {
    id: 47, slug: "thalamus", name: "Thalamus", latin_name: "Thalamus", ta98_code: "A14.1.08.101",
    system_slug: "nervous", region: "Cranial Cavity", layer: "nervous", difficulty_level: "intermediate",
    description: "Paired ovoid gray-matter nuclei forming the largest portion of the diencephalon.",
    location: "Deep central brain flanking the third ventricle superior to the midbrain.",
    primary_function: "Acts as the primary relay and gating station for sensory and motor signals projecting to the cerebral cortex.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.1.08.101); BodyParts3D FMA258714/FMA258716." }],
  },
  {
    id: 48, slug: "hippocampus", name: "Hippocampus", latin_name: "Hippocampus", ta98_code: "A14.1.09.321",
    system_slug: "nervous", region: "Cranial Cavity", layer: "nervous", difficulty_level: "advanced",
    description: "Paired seahorse-shaped allocortical limbic structures within the medial temporal lobes.",
    location: "Floor of the inferior horn of each lateral ventricle.",
    primary_function: "Consolidates declarative short-term memory into long-term memory and supports spatial navigation.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.1.09.321); BodyParts3D FMA72713/FMA72714." }],
  },
  {
    id: 49, slug: "optic-nerves", name: "Optic Nerves & Chiasm", latin_name: "Nervi optici et chiasma opticum", ta98_code: "A14.2.01.006",
    system_slug: "nervous", region: "Cranial Base", layer: "nervous", difficulty_level: "advanced",
    description: "Cranial nerve II pathways transmitting retinal visual impulses posteriorly to the optic chiasm and tracts.",
    location: "Anterior cranial fossa extending from the posterior orbits to the sellar region.",
    primary_function: "Conveys binocular visual information from the retinae to the lateral geniculate nuclei.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.2.01.006); BodyParts3D FMA50875/FMA50878/FMA62045." }],
  },

  // Digestive (5)
  {
    id: 50, slug: "esophagus", name: "Esophagus", latin_name: "Oesophagus", ta98_code: "A05.4.01.001",
    system_slug: "digestive", region: "Neck & Thorax", layer: "internal-organs", difficulty_level: "beginner",
    description: "Fibromuscular alimentary tube descending posterior to the trachea through the posterior mediastinum.",
    location: "Extends from the cricoid cartilage (C6) through the esophageal hiatus (T10) to the gastric cardia.",
    primary_function: "Propels food boluses and liquids from the pharynx to the stomach via coordinated peristalsis.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A05.4.01.001); BodyParts3D FMA7131." }],
  },
  {
    id: 51, slug: "gallbladder", name: "Gallbladder", latin_name: "Vesica biliaris", ta98_code: "A05.8.02.001",
    system_slug: "digestive", region: "Abdomen (RUQ)", layer: "internal-organs", difficulty_level: "beginner",
    description: "Pear-shaped muscular biliary sac nestled along the inferior visceral surface of the liver.",
    location: "Right upper quadrant beneath the right hepatic lobe.",
    primary_function: "Stores, concentrates, and releases hepatic bile into the duodenum to emulsify dietary lipids.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A05.8.02.001); BodyParts3D FMA7202." }],
  },
  {
    id: 52, slug: "duodenum", name: "Duodenum", latin_name: "Duodenum", ta98_code: "A05.6.02.001",
    system_slug: "digestive", region: "Upper Abdomen", layer: "internal-organs", difficulty_level: "intermediate",
    description: "C-shaped proximal segment of the small intestine curving tightly around the head of the pancreas.",
    location: "Primarily retroperitoneal in the epigastric and umbilical regions.",
    primary_function: "Neutralizes acidic gastric chyme and mixes it with bile and pancreatic enzymes for chemical digestion.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A05.6.02.001); BodyParts3D FMA7206." }],
  },
  {
    id: 53, slug: "small-intestine", name: "Small Intestine (Jejunum & Ileum)", latin_name: "Intestinum tenue", ta98_code: "A05.6.01.001",
    system_slug: "digestive", region: "Abdomen", layer: "internal-organs", difficulty_level: "beginner",
    description: "Coiled intraperitoneal jejunal and ileal loops suspended by the mesentery within the central abdominal cavity.",
    location: "Central and lower abdomen framed by the ascending, transverse, and descending colon.",
    primary_function: "Performs the majority of enzymatic nutrient, vitamin, and electrolyte absorption across mucosal villi.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A05.6.01.001); BodyParts3D FMA7207/FMA7208." }],
  },
  {
    id: 54, slug: "colon", name: "Large Intestine (Colon)", latin_name: "Colon", ta98_code: "A05.7.03.001",
    system_slug: "digestive", region: "Abdomen & Pelvis", layer: "internal-organs", difficulty_level: "beginner",
    description: "Haustrated colonic frame comprising ascending, transverse, descending, and sigmoid segments.",
    location: "Peripheral abdominal cavity arching around the small intestine.",
    primary_function: "Absorbs water and electrolytes, hosts commensal microbiota, and compacts fecal residue.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A05.7.03.001); BodyParts3D FMA14543nsn." }],
  },

  // Respiratory (2)
  {
    id: 55, slug: "larynx", name: "Larynx", latin_name: "Larynx", ta98_code: "A06.2.01.001",
    system_slug: "respiratory", region: "Anterior Neck", layer: "internal-organs", difficulty_level: "beginner",
    description: "Cartilaginous airway organ housing the vocal folds superior to the trachea.",
    location: "Anterior midline neck at vertebral levels C3-C6.",
    primary_function: "Protects the lower airway during swallowing, regulates airflow, and produces phonation.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A06.2.01.001); BodyParts3D FMA55099." }],
  },
  {
    id: 56, slug: "bronchi", name: "Main Bronchi", latin_name: "Bronchi principales", ta98_code: "A06.4.01.001",
    system_slug: "respiratory", region: "Thorax", layer: "internal-organs", difficulty_level: "beginner",
    description: "Right and left primary conducting airways bifurcating from the trachea at the carina.",
    location: "Middle mediastinum entering the right and left pulmonary hila at T4-T5.",
    primary_function: "Conducts inspired air from the trachea into the lobar and segmental bronchi of both lungs.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A06.4.01.001); BodyParts3D FMA7409." }],
  },

  // Lymphatic (1)
  {
    id: 57, slug: "thymus", name: "Thymus", latin_name: "Thymus", ta98_code: "A13.1.02.001",
    system_slug: "lymphatic", region: "Superior Mediastinum", layer: "internal-organs", difficulty_level: "intermediate",
    description: "Bilobed primary lymphoid organ positioned directly posterior to the manubrium of the sternum.",
    location: "Anterior and superior mediastinum anterior to the great vessels.",
    primary_function: "Site of T-lymphocyte maturation, positive/negative selection, and adaptive immune tolerance.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A13.1.02.001); BodyParts3D FMA71194/FMA71195." }],
  },

  // Endocrine (2)
  {
    id: 58, slug: "hypothalamus", name: "Hypothalamus", latin_name: "Hypothalamus", ta98_code: "A14.1.08.401",
    system_slug: "endocrine", region: "Cranial Cavity (Diencephalon)", layer: "internal-organs", difficulty_level: "intermediate",
    description: "Master neuroendocrine control center forming the floor and inferior lateral walls of the third ventricle.",
    location: "Inferior to the thalamus and superior to the pituitary stalk.",
    primary_function: "Links the nervous and endocrine systems via releasing/inhibiting hormones regulating homeostasis and pituitary secretion.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A14.1.08.401); BodyParts3D FMA62008nsn." }],
  },
  {
    id: 59, slug: "pineal-gland", name: "Pineal Gland", latin_name: "Glandula pinealis", ta98_code: "A11.2.00.001",
    system_slug: "endocrine", region: "Cranial Cavity (Epithalamus)", layer: "internal-organs", difficulty_level: "intermediate",
    description: "Small midline neuroendocrine gland projecting posteriorly from the roof of the third ventricle.",
    location: "Posterior aspect of the diencephalon superior to the midbrain colliculi.",
    primary_function: "Secretes melatonin in response to photoperiodic signals to entrain circadian sleep-wake rhythms.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A11.2.00.001); BodyParts3D FMA62033." }],
  },

  // Muscular (3)
  {
    id: 60, slug: "sternocleidomastoid", name: "Sternocleidomastoid", latin_name: "Musculus sternocleidomastoideus", ta98_code: "A04.2.01.008",
    system_slug: "muscular", region: "Neck", layer: "superficial-muscular", difficulty_level: "beginner",
    description: "Prominent paired superficial cervical muscle dividing the anterior and posterior triangles of the neck.",
    location: "Extends obliquely from the manubrium and medial clavicle to the mastoid process.",
    primary_function: "Unilaterally rotates the head to the opposite side and ipsilaterally flexes the neck; bilaterally flexes the cervical spine.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A04.2.01.008); BodyParts3D FMA13408/FMA13409." }],
  },
  {
    id: 61, slug: "biceps-femoris", name: "Biceps Femoris", latin_name: "Musculus biceps femoris", ta98_code: "A04.7.02.032",
    system_slug: "muscular", region: "Posterior Thigh", layer: "deep-muscular", difficulty_level: "intermediate",
    description: "Lateral two-headed hamstring muscle of the posterior thigh compartment.",
    location: "Posterior lateral thigh extending from the ischial tuberosity and linea aspera to the fibular head.",
    primary_function: "Flexes the knee joint, laterally rotates the flexed leg, and extends the hip (long head).",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A04.7.02.032); BodyParts3D FMA45888/FMA45889/FMA45891/FMA45892." }],
  },
  {
    id: 62, slug: "soleus", name: "Soleus", latin_name: "Musculus soleus", ta98_code: "A04.7.02.047",
    system_slug: "muscular", region: "Posterior Leg", layer: "deep-muscular", difficulty_level: "intermediate",
    description: "Broad multipennate postural plantarflexor lying deep to the gastrocnemius.",
    location: "Posterior compartment of the leg converging with the gastrocnemius into the calcaneal (Achilles) tendon.",
    primary_function: "Provides sustained ankle plantarflexion during standing, walking, and running.",
    details: [{ detail_type: "references", title: "References", content: "Terminologia Anatomica (TA98: A04.7.02.047); BodyParts3D FMA22558/FMA22559." }],
  },
];

export const PHASE42_RELATION_PAIRS: Array<[string, string, string]> = [
  ["heart", "aorta", "ejection_outflow"],
  ["heart", "superior-vena-cava", "venous_return"],
  ["heart", "pulmonary-artery", "pulmonary_outflow"],
  ["heart", "pulmonary-veins", "pulmonary_return"],
  ["aorta", "carotid-arteries", "branches_to"],
  ["aorta", "subclavian-vessels", "branches_to"],
  ["aorta", "renal-arteries", "branches_to"],
  ["aorta", "iliac-vessels", "bifurcates_into"],
  ["renal-arteries", "kidneys", "vascular_supply"],
  ["superior-vena-cava", "internal-jugular-veins", "drains"],
  ["larynx", "trachea", "continuous_with"],
  ["trachea", "bronchi", "bifurcates_into"],
  ["bronchi", "lungs", "ventilates"],
  ["esophagus", "stomach", "continuous_with"],
  ["stomach", "duodenum", "continuous_with"],
  ["duodenum", "small-intestine", "continuous_with"],
  ["small-intestine", "colon", "continuous_with"],
  ["liver", "gallbladder", "biliary_storage"],
  ["brain", "corpus-callosum", "commissural_tract"],
  ["brain", "thalamus", "diencephalic_relay"],
  ["brain", "hippocampus", "limbic_memory"],
  ["brain", "optic-nerves", "cranial_nerve_ii"],
  ["brain", "spinal-cord", "continuous_with"],
  ["brain", "hypothalamus", "neuroendocrine_axis"],
  ["brain", "pineal-gland", "epithalamic_gland"],
  ["thymus", "sternum", "posterior_to"],
  ["sternocleidomastoid", "clavicle", "muscle_origin"],
  ["biceps-femoris", "femur", "posterior_compartment"],
  ["soleus", "gastrocnemius", "triceps_surae"],
];
