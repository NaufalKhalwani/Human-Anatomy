import type { AnatomicalStructure } from "../types/anatomy";
import { resolveModelUrl } from "../lib/chunkLoader";

export type ModelVariantId = "male" | "female_hra";

export interface ModelVariantMeta {
  id: ModelVariantId;
  manifestUrl: string;
  sourceName: string;
  subjectLabel: string;
  license: string;
  attribution: string;
  structureCount: number;
  systems: string[];
  structureSlugs: readonly string[];
}

export const DEFAULT_FEMALE_ACTIVE_SYSTEMS = [
  "reproductive",
  "skeletal",
  "cardiovascular",
  "respiratory",
  "digestive",
  "urinary",
  "lymphatic",
  "nervous",
  "endocrine",
];

export const FEMALE_HRA_SYSTEMS = [
  ...DEFAULT_FEMALE_ACTIVE_SYSTEMS,
  "integumentary",
];

export const FEMALE_HRA_SLUGS = [
  "uterus",
  "ovaries",
  "fallopian-tubes",
  "mammary-glands",
  "pelvis",
  "sternum",
  "femur",
  "patella",
  "tibia-fibula",
  "knee-joints",
  "intervertebral-disks",
  "heart",
  "aorta",
  "superior-vena-cava",
  "pulmonary-artery",
  "pulmonary-veins",
  "carotid-arteries",
  "subclavian-vessels",
  "renal-arteries",
  "iliac-vessels",
  "blood-vasculature",
  "larynx",
  "trachea",
  "bronchi",
  "lungs",
  "oral-cavity",
  "liver",
  "pancreas",
  "duodenum",
  "small-intestine",
  "colon",
  "greater-omentum",
  "kidneys",
  "renal-pelvis",
  "ureters",
  "urinary-bladder",
  "spleen",
  "thymus",
  "lymph-nodes",
  "palatine-tonsils",
  "brain",
  "corpus-callosum",
  "thalamus",
  "hippocampus",
  "optic-nerves",
  "spinal-cord",
  "eyes",
  "hypothalamus",
  "pineal-gland",
  "skin",
  "adipose-tissue",
] as const;

export const FEMALE_HRA_SLUG_SET = new Set<string>(FEMALE_HRA_SLUGS);

export const FEMALE_ONLY_SLUGS = new Set<string>([
  "uterus",
  "ovaries",
  "fallopian-tubes",
  "mammary-glands",
  "blood-vasculature",
  "ureters",
  "eyes",
  "lymph-nodes",
  "palatine-tonsils",
  "knee-joints",
  "intervertebral-disks",
  "oral-cavity",
  "greater-omentum",
  "renal-pelvis",
  "skin",
  "adipose-tissue",
]);

export const MALE_SYSTEMS = [
  "skeletal",
  "muscular",
  "cardiovascular",
  "respiratory",
  "digestive",
  "nervous",
  "urinary",
  "lymphatic",
  "endocrine",
];

export const FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES: AnatomicalStructure[] = [
  {
    id: 63,
    slug: "uterus",
    name: "Uterus",
    latin_name: "Uterus",
    ta98_code: "A09.1.03.001",
    system_id: 8,
    system: {
      id: 8,
      slug: "reproductive",
      name: "Reproductive System",
      latin_name: "Systema genitale",
      description: "Reproductive organs mediating gametogenesis, sex hormone secretion, and gestation.",
      accent_color: "#D946EF",
      has_3d_support: true,
      sort_order: 8,
      structure_count: 3,
    },
    region: "Pelvic Cavity",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Hollow pear-shaped muscular pelvic organ positioned between the urinary bladder anteriorly and the rectum posteriorly.",
    location:
      "True pelvis (midline), typically anteverted and anteflexed superior to the urinary bladder.",
    primary_function:
      "Houses, nourishes, and protects a developing embryo and fetus during gestation and contracts during parturition.",
    mesh_name: "uterus",
    has_3d_mesh: true,
    details: [
      {
        id: 6301,
        structure_id: 63,
        detail_type: "anatomy",
        title: "Regional Anatomy",
        content: "Composed of fundus, body (corpus), isthmus, and cervix, with endometrium, myometrium, and perimetrium layers.",
        sort_order: 1,
      },
      {
        id: 6302,
        structure_id: 63,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A09.1.03.001); UBERON:0000995; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 2,
      },
    ],
  },
  {
    id: 64,
    slug: "ovaries",
    name: "Ovaries",
    latin_name: "Ovaria",
    ta98_code: "A09.1.01.001",
    system_id: 8,
    system: {
      id: 8,
      slug: "reproductive",
      name: "Reproductive System",
      latin_name: "Systema genitale",
      description: "Reproductive organs mediating gametogenesis, sex hormone secretion, and gestation.",
      accent_color: "#D946EF",
      has_3d_support: true,
      sort_order: 8,
      structure_count: 3,
    },
    region: "Pelvic Cavity",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Paired almond-shaped female gonads suspended within the pelvic cavity by the ovarian, suspensory, and broad ligaments.",
    location:
      "Lateral walls of the true pelvis within the ovarian fossae near the fimbriated ends of the uterine tubes.",
    primary_function:
      "Produces mature oocytes (oogenesis) and secretes estrogen and progesterone regulating the reproductive cycle.",
    mesh_name: "ovaries",
    has_3d_mesh: true,
    details: [
      {
        id: 6401,
        structure_id: 64,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A09.1.01.001); UBERON:0002119/0002118; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 65,
    slug: "fallopian-tubes",
    name: "Uterine (Fallopian) Tubes",
    latin_name: "Tubae uterinae",
    ta98_code: "A09.1.02.001",
    system_id: 8,
    system: {
      id: 8,
      slug: "reproductive",
      name: "Reproductive System",
      latin_name: "Systema genitale",
      description: "Reproductive organs mediating gametogenesis, sex hormone secretion, and gestation.",
      accent_color: "#D946EF",
      has_3d_support: true,
      sort_order: 8,
      structure_count: 3,
    },
    region: "Pelvic Cavity",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description:
      "Paired fibromuscular conduits extending laterally from the uterine horns toward each ovary within the upper margin of the broad ligament.",
    location:
      "Superior pelvic cavity bridging the lateral uterine cornua and the ovarian fimbriae.",
    primary_function:
      "Captures ovulated oocytes via ciliated fimbriae, serves as the primary site of fertilization (ampulla), and transports the zygote to the uterus.",
    mesh_name: "fallopian-tubes",
    has_3d_mesh: true,
    details: [
      {
        id: 6501,
        structure_id: 65,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A09.1.02.001); UBERON:0001303/0001302; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
];

export const FEMALE_EXPANSION_FALLBACK_STRUCTURES: AnatomicalStructure[] = [
  ...FEMALE_REPRODUCTIVE_FALLBACK_STRUCTURES,
  {
    id: 66,
    slug: "mammary-glands",
    name: "Mammary Glands",
    latin_name: "Glandulae mammariae",
    ta98_code: "A16.0.02.001",
    system_id: 8,
    system: {
      id: 8,
      slug: "reproductive",
      name: "Reproductive System",
      latin_name: "Systema genitale",
      description: "Reproductive organs mediating gametogenesis, sex hormone secretion, and gestation.",
      accent_color: "#A855F7",
      has_3d_support: true,
      sort_order: 8,
      structure_count: 4,
    },
    region: "Anterior Thorax",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Paired modified apocrine exocrine glands situated within the superficial fascia of the anterior thoracic wall overlying the pectoralis major.",
    location: "Anterior thoracic wall extending from the 2nd to 6th ribs.",
    primary_function: "Synthesizes and secretes milk during lactation under prolactin and oxytocin regulation.",
    mesh_name: "mammary-glands",
    has_3d_mesh: true,
    details: [
      {
        id: 6601,
        structure_id: 66,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A16.0.02.001); UBERON:0001911; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 67,
    slug: "blood-vasculature",
    name: "Systemic Blood Vasculature",
    latin_name: "Vasa sanguinea",
    ta98_code: "A12.0.00.000",
    system_id: 3,
    system: {
      id: 3,
      slug: "cardiovascular",
      name: "Cardiovascular System",
      latin_name: "Systema cardiovasculare",
      description: "Central muscular pump and vascular conduits circulating blood throughout body tissues.",
      accent_color: "#DC2626",
      has_3d_support: true,
      sort_order: 3,
      structure_count: 10,
    },
    region: "Whole Body",
    layer: "vascular",
    difficulty_level: "intermediate",
    description:
      "Integrated arterial and venous vascular tree mapped from the Visible Human Female subject distributing oxygenated blood and returning venous blood.",
    location: "Traverses thoracic, abdominal, pelvic, cervical, and appendicular compartments.",
    primary_function: "Maintains systemic perfusion pressure, gas and nutrient transport, and venous return.",
    mesh_name: "blood-vasculature",
    has_3d_mesh: true,
    details: [
      {
        id: 6701,
        structure_id: 67,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A12.0.00.000); UBERON:0004537; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 68,
    slug: "ureters",
    name: "Ureters",
    latin_name: "Ureteres",
    ta98_code: "A08.2.01.001",
    system_id: 7,
    system: {
      id: 7,
      slug: "urinary",
      name: "Urinary System",
      latin_name: "Systema urinarium",
      description: "Renal filtration and urinary excretory tract.",
      accent_color: "#0EA5E9",
      has_3d_support: true,
      sort_order: 7,
      structure_count: 3,
    },
    region: "Retroperitoneum & Pelvis",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Paired retroperitoneal muscular ducts conveying urine via peristalsis from each renal pelvis into the urinary bladder.",
    location: "Descends along psoas major into the pelvis inferior to the uterine artery.",
    primary_function: "Propels urine unidirectionally from kidneys to bladder while preventing reflux.",
    mesh_name: "ureters",
    has_3d_mesh: true,
    details: [
      {
        id: 6801,
        structure_id: 68,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A08.2.01.001); UBERON:0000056; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 69,
    slug: "eyes",
    name: "Eyes",
    latin_name: "Oculi",
    ta98_code: "A15.2.00.001",
    system_id: 4,
    system: {
      id: 4,
      slug: "nervous",
      name: "Nervous System",
      latin_name: "Systema nervosum",
      description: "Central and peripheral neural network coordinating sensation, cognition, and motor output.",
      accent_color: "#F59E0B",
      has_3d_support: true,
      sort_order: 4,
      structure_count: 6,
    },
    region: "Head & Orbit",
    layer: "nervous",
    difficulty_level: "beginner",
    description: "Paired spherical visual sensory organs housed within the bony orbits.",
    location: "Bilateral orbital cavities of the anterior cranium.",
    primary_function: "Focuses light onto retinal photoreceptors and transduces visual signals via CN II.",
    mesh_name: "eyes",
    has_3d_mesh: true,
    details: [
      {
        id: 6901,
        structure_id: 69,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A15.2.00.001); UBERON:0000970; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 70,
    slug: "lymph-nodes",
    name: "Lymph Nodes",
    latin_name: "Nodi lymphoidei",
    ta98_code: "A13.3.00.001",
    system_id: 10,
    system: {
      id: 10,
      slug: "lymphatic",
      name: "Lymphatic and Immune System",
      latin_name: "Systema lymphoideum",
      description: "Lymphoid organs returning interstitial fluid and mediating immune defense.",
      accent_color: "#22C55E",
      has_3d_support: true,
      sort_order: 10,
      structure_count: 4,
    },
    region: "Thorax, Abdomen & Pelvis",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description: "Encapsulated secondary lymphoid organs distributed along lymphatic vessels.",
    location: "Clustered in cervical, axillary, mediastinal, mesenteric, para-aortic, and pelvic basins.",
    primary_function: "Filters antigens from lymph and coordinates B- and T-lymphocyte activation.",
    mesh_name: "lymph-nodes",
    has_3d_mesh: true,
    details: [
      {
        id: 7001,
        structure_id: 70,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A13.3.00.001); UBERON:0000029; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 71,
    slug: "palatine-tonsils",
    name: "Palatine Tonsils",
    latin_name: "Tonsillae palatinae",
    ta98_code: "A05.2.01.011",
    system_id: 10,
    system: {
      id: 10,
      slug: "lymphatic",
      name: "Lymphatic and Immune System",
      latin_name: "Systema lymphoideum",
      description: "Lymphoid organs returning interstitial fluid and mediating immune defense.",
      accent_color: "#22C55E",
      has_3d_support: true,
      sort_order: 10,
      structure_count: 4,
    },
    region: "Oropharynx",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description: "Paired ovoid masses of mucosa-associated lymphoid tissue in the lateral oropharynx.",
    location: "Between palatoglossal and palatopharyngeal arches as part of Waldeyer's ring.",
    primary_function: "Provides first-line mucosal immune surveillance against inhaled and ingested antigens.",
    mesh_name: "palatine-tonsils",
    has_3d_mesh: true,
    details: [
      {
        id: 7101,
        structure_id: 71,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A05.2.01.011); UBERON:0002373; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 72,
    slug: "knee-joints",
    name: "Knee Joints",
    latin_name: "Articulationes genus",
    ta98_code: "A03.6.08.001",
    system_id: 1,
    system: {
      id: 1,
      slug: "skeletal",
      name: "Skeletal System",
      latin_name: "Systema skeletale",
      description: "Rigid osseous and cartilaginous framework supporting movement and protection.",
      accent_color: "#E2D9C5",
      has_3d_support: true,
      sort_order: 1,
      structure_count: 15,
    },
    region: "Lower Limb",
    layer: "skeletal",
    difficulty_level: "beginner",
    description: "Paired modified hinge synovial joints uniting the distal femur, proximal tibia, and patella.",
    location: "Bilateral lower extremities between thigh and leg.",
    primary_function: "Supports weight during stance and permits flexion, extension, and slight axial rotation.",
    mesh_name: "knee-joints",
    has_3d_mesh: true,
    details: [
      {
        id: 7201,
        structure_id: 72,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A03.6.08.001); UBERON:0001465; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 73,
    slug: "skin",
    name: "Skin (Integument)",
    latin_name: "Integumentum commune",
    ta98_code: "A16.0.00.001",
    system_id: 11,
    system: {
      id: 11,
      slug: "integumentary",
      name: "Integumentary System",
      latin_name: "Integumentum commune",
      description: "Continuous cutaneous envelope forming the body's primary protective and sensory barrier.",
      accent_color: "#94A3B8",
      has_3d_support: true,
      sort_order: 11,
      structure_count: 1,
    },
    region: "Whole Body Surface",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description: "The body's largest organ composed of epidermis and dermis over subcutaneous hypodermis.",
    location: "Encloses the external surface of the Visible Human Female body.",
    primary_function: "Provides barrier protection, thermoregulation, vitamin D synthesis, and somatosensation.",
    mesh_name: "skin",
    has_3d_mesh: true,
    details: [
      {
        id: 7301,
        structure_id: 73,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A16.0.00.001); UBERON:0002097; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 74,
    slug: "intervertebral-disks",
    name: "Intervertebral Disks",
    latin_name: "Disci intervertebrales",
    ta98_code: "A03.2.02.003",
    system_id: 1,
    system: {
      id: 1,
      slug: "skeletal",
      name: "Skeletal System",
      latin_name: "Systema skeletale",
      description: "Rigid osseous and cartilaginous framework providing structural support and leverage.",
      accent_color: "#E2D9C5",
      has_3d_support: true,
      sort_order: 1,
      structure_count: 16,
    },
    region: "Vertebral Column",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Fibrocartilaginous symphyses interposed between adjacent vertebral bodies along the spinal column.",
    location: "Between adjacent vertebral endplates anterior to the spinal canal from C2–C3 to L5–S1.",
    primary_function:
      "Absorbs axial compressive loads, cushions vertebral motion segments, and permits spinal flexion and rotation.",
    mesh_name: "intervertebral-disks",
    has_3d_mesh: true,
    details: [
      {
        id: 7401,
        structure_id: 74,
        detail_type: "anatomy",
        title: "Annulus Fibrosus & Nucleus Pulposus",
        content: "Concentric fibrocartilage lamellae (annulus fibrosus) enclose a hydrated central nucleus pulposus.",
        sort_order: 1,
      },
      {
        id: 7402,
        structure_id: 74,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A03.2.02.003); UBERON:0001066; Gray's Anatomy 42nd Ed.; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 2,
      },
    ],
  },
  {
    id: 75,
    slug: "oral-cavity",
    name: "Oral Cavity",
    latin_name: "Cavitas oris",
    ta98_code: "A05.1.00.001",
    system_id: 6,
    system: {
      id: 6,
      slug: "digestive",
      name: "Digestive System",
      latin_name: "Systema digestorium",
      description: "Alimentary tract and accessory glands executing digestion, absorption, and metabolism.",
      accent_color: "#D97706",
      has_3d_support: true,
      sort_order: 6,
      structure_count: 10,
    },
    region: "Head & Neck",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Superior alimentary entrance bounded by lips, cheeks, palate, and oral floor.",
    location: "Inferior facial cranium extending from the oral fissure to the oropharyngeal isthmus.",
    primary_function:
      "Initiates mastication and salivary enzymatic digestion, shapes speech articulation, and houses taste buds.",
    mesh_name: "oral-cavity",
    has_3d_mesh: true,
    details: [
      {
        id: 7501,
        structure_id: 75,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A05.1.00.001); UBERON:0000165; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 76,
    slug: "greater-omentum",
    name: "Greater Omentum",
    latin_name: "Omentum majus",
    ta98_code: "A10.1.02.202",
    system_id: 6,
    system: {
      id: 6,
      slug: "digestive",
      name: "Digestive System",
      latin_name: "Systema digestorium",
      description: "Alimentary tract and accessory glands executing digestion, absorption, and metabolism.",
      accent_color: "#D97706",
      has_3d_support: true,
      sort_order: 6,
      structure_count: 10,
    },
    region: "Abdominal Cavity",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description:
      "Four-layered peritoneal fold suspended from the stomach's greater curvature over the intestines.",
    location: "Anterior peritoneal cavity draping downward across the transverse colon and jejunum-ileum.",
    primary_function:
      "Provides peritoneal immune surveillance, limits localized abdominal infection, and stores visceral adipose tissue.",
    mesh_name: "greater-omentum",
    has_3d_mesh: true,
    details: [
      {
        id: 7601,
        structure_id: 76,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A10.1.02.202); UBERON:0003688; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 77,
    slug: "renal-pelvis",
    name: "Renal Pelvis",
    latin_name: "Pelvis renalis",
    ta98_code: "A08.1.05.001",
    system_id: 7,
    system: {
      id: 7,
      slug: "urinary",
      name: "Urinary System",
      latin_name: "Systema urinarium",
      description: "Renal filtration and urinary excretory tract regulating fluid and electrolyte balance.",
      accent_color: "#0EA5E9",
      has_3d_support: true,
      sort_order: 7,
      structure_count: 4,
    },
    region: "Retroperitoneum",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description:
      "Funnel-shaped proximal dilation of the urinary tract receiving urine from major renal calyces.",
    location: "Medial renal sinus bilaterally, tapering at the ureteropelvic junction into each ureter.",
    primary_function:
      "Collects urine from major calyces and funnels flow smoothly into the muscular ureter.",
    mesh_name: "renal-pelvis",
    has_3d_mesh: true,
    details: [
      {
        id: 7701,
        structure_id: 77,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A08.1.05.001); UBERON:0018115 / UBERON:0018116; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
  {
    id: 78,
    slug: "adipose-tissue",
    name: "Subcutaneous Adipose Tissue",
    latin_name: "Tela subcutanea adiposa",
    ta98_code: "A16.0.03.001",
    system_id: 11,
    system: {
      id: 11,
      slug: "integumentary",
      name: "Integumentary System",
      latin_name: "Integumentum commune",
      description: "Continuous cutaneous envelope forming the body's primary protective and sensory barrier.",
      accent_color: "#94A3B8",
      has_3d_support: true,
      sort_order: 11,
      structure_count: 2,
    },
    region: "Whole Body Subcutis",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Continuous subcutaneous hypodermal lipid layer deep to the dermis of the Visible Human Female.",
    location: "Deep to the dermis spanning trunk, pelvic-gluteal regions, breast stroma, and extremities.",
    primary_function:
      "Stores metabolic lipid energy, provides thermal insulation and mechanical cushioning, and secretes adipokines.",
    mesh_name: "adipose-tissue",
    has_3d_mesh: true,
    details: [
      {
        id: 7801,
        structure_id: 78,
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A16.0.03.001); UBERON:0014455; HuBMAP HRA VH_F (CC BY 4.0).",
        sort_order: 1,
      },
    ],
  },
];

export const MODEL_VARIANTS: Record<ModelVariantId, ModelVariantMeta> = {
  male: {
    id: "male",
    manifestUrl: resolveModelUrl("/models/chunks/manifest.json"),
    sourceName: "BodyParts3D v4.0",
    subjectLabel: "Male Full-Body (Taro)",
    license: "CC BY 4.0 International",
    attribution:
      "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International",
    structureCount: 62,
    systems: MALE_SYSTEMS,
    structureSlugs: [], // populated dynamically via isStructureInVariant
  },
  female_hra: {
    id: "female_hra",
    manifestUrl: resolveModelUrl("/models/chunks-female-hra/manifest.json"),
    sourceName: "HuBMAP HRA 3D Library",
    subjectLabel: "Female Organ & Pelvis (VH_F)",
    license: "CC BY 4.0 International",
    attribution:
      "HuBMAP Human Reference Atlas (HRA) 3D Reference Object Library (Visible Human Female), CC BY 4.0 International",
    structureCount: 51,
    systems: FEMALE_HRA_SYSTEMS,
    structureSlugs: FEMALE_HRA_SLUGS,
  },
};

export function normalizeModelVariant(raw: string | null | undefined): ModelVariantId {
  if (!raw) return "male";
  const v = raw.trim().toLowerCase();
  if (v === "female" || v === "female_hra" || v === "vh_f") {
    return "female_hra";
  }
  return "male";
}

export function isStructureInVariant(slug: string, variant: ModelVariantId): boolean {
  if (variant === "female_hra") {
    return FEMALE_HRA_SLUG_SET.has(slug);
  }
  // Male BodyParts3D baseline contains all non-female-only HRA structures
  return !FEMALE_ONLY_SLUGS.has(slug);
}

export function isSystemInVariant(systemSlug: string, variant: ModelVariantId): boolean {
  if (variant === "female_hra") {
    return FEMALE_HRA_SYSTEMS.includes(systemSlug);
  }
  return MALE_SYSTEMS.includes(systemSlug);
}

export function getSystemPreferredVariant(systemSlug: string): ModelVariantId | null {
  const inMale = MALE_SYSTEMS.includes(systemSlug);
  const inFemale = FEMALE_HRA_SYSTEMS.includes(systemSlug);
  if (inFemale && !inMale) return "female_hra";
  if (inMale && !inFemale) return "male";
  return null;
}
