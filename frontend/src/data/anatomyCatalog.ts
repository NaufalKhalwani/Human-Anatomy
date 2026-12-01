import type {
  AnatomicalStructure,
  BodySystem,
  LearningPath,
  QuizQuestion,
  RelatedStructureItem,
} from "../types/anatomy";
import { PHASE42_RELATION_PAIRS, PHASE42_SEED_INPUTS } from "./phase42Structures";

export const FALLBACK_SYSTEMS: BodySystem[] = [
  {
    id: 1,
    slug: "skeletal",
    name: "Skeletal System",
    latin_name: "Systema skeletale",
    description:
      "The rigid osseous and cartilaginous framework providing structural support, visceral protection, leverage for movement, mineral homeostasis, and hematopoiesis.",
    accent_color: "#E2D9C5",
    has_3d_support: true,
    sort_order: 1,
    structure_count: 16,
  },
  {
    id: 2,
    slug: "muscular",
    name: "Muscular System",
    latin_name: "Systema musculare",
    description:
      "Contractile skeletal muscle groups generating joint torque, maintaining posture, stabilizing articulations, and producing thermogenic energy.",
    accent_color: "#E11D48",
    has_3d_support: true,
    sort_order: 2,
    structure_count: 14,
  },
  {
    id: 3,
    slug: "cardiovascular",
    name: "Cardiovascular System",
    latin_name: "Systema cardiovasculare",
    description:
      "The central muscular pump and vascular conduits circulating oxygenated blood, nutrients, hormones, and metabolic byproducts throughout body tissues.",
    accent_color: "#DC2626",
    has_3d_support: true,
    sort_order: 3,
    structure_count: 11,
  },
  {
    id: 4,
    slug: "nervous",
    name: "Nervous System",
    latin_name: "Systema nervosum",
    description:
      "The integrative central and peripheral neural network coordinating sensory perception, cognition, motor control, and autonomic regulation.",
    accent_color: "#F59E0B",
    has_3d_support: true,
    sort_order: 4,
    structure_count: 7,
  },
  {
    id: 5,
    slug: "respiratory",
    name: "Respiratory System",
    latin_name: "Systema respiratorium",
    description:
      "Conducting airways and pulmonary alveoli mediating pulmonary ventilation, external gas exchange, acid-base balance, and phonation.",
    accent_color: "#EC4899",
    has_3d_support: true,
    sort_order: 5,
    structure_count: 4,
  },
  {
    id: 6,
    slug: "digestive",
    name: "Digestive System",
    latin_name: "Systema digestorium",
    description:
      "Alimentary organs and accessory glands performing mechanical breakdown, enzymatic digestion, nutrient absorption, and metabolic processing.",
    accent_color: "#D97706",
    has_3d_support: true,
    sort_order: 6,
    structure_count: 10,
  },
  {
    id: 7,
    slug: "urinary",
    name: "Urinary System",
    latin_name: "Systema urinarium",
    description:
      "Renal filtration and urinary excretory tract regulating extracellular fluid volume, osmolarity, electrolyte balance, and metabolic waste clearance.",
    accent_color: "#0EA5E9",
    has_3d_support: true,
    sort_order: 7,
    structure_count: 4,
  },
  {
    id: 8,
    slug: "reproductive",
    name: "Reproductive System",
    latin_name: "Systema genitale",
    description:
      "Gonadal and ductal structures responsible for gametogenesis, sex hormone secretion, and human reproduction.",
    accent_color: "#A855F7",
    has_3d_support: true,
    sort_order: 8,
    structure_count: 4,
  },
  {
    id: 9,
    slug: "endocrine",
    name: "Endocrine System",
    latin_name: "Systema endocrinum",
    description:
      "Ductless hormone-secreting glands coordinating long-range metabolic, developmental, and homeostatic signaling.",
    accent_color: "#10B981",
    has_3d_support: true,
    sort_order: 9,
    structure_count: 2,
  },
  {
    id: 10,
    slug: "lymphatic",
    name: "Lymphatic and Immune System",
    latin_name: "Systema lymphoideum",
    description:
      "Lymphatic vessels, nodes, and lymphoid organs returning interstitial fluid to venous circulation and mediating adaptive immune defense.",
    accent_color: "#22C55E",
    has_3d_support: true,
    sort_order: 10,
    structure_count: 4,
  },
  {
    id: 11,
    slug: "integumentary",
    name: "Integumentary System",
    latin_name: "Integumentum commune",
    description:
      "Skin, subcutaneous tissue, and cutaneous appendages forming the primary physical, thermal, and sensory barrier against the external environment.",
    accent_color: "#94A3B8",
    has_3d_support: true,
    sort_order: 11,
    structure_count: 2,
  },
];

const SYSTEM_MAP = new Map(FALLBACK_SYSTEMS.map((s) => [s.slug, s]));

interface SeedInput {
  id: number;
  slug: string;
  name: string;
  latin_name: string;
  ta98_code: string;
  system_slug: string;
  region: string;
  layer: AnatomicalStructure["layer"];
  difficulty_level: AnatomicalStructure["difficulty_level"];
  description: string;
  location: string;
  primary_function: string;
  details: Array<{ detail_type: string; title: string; content: string }>;
}

const RAW_STRUCTURES: SeedInput[] = [
  {
    id: 1,
    slug: "skull",
    name: "Skull (Cranium & Mandible)",
    latin_name: "Cranium",
    ta98_code: "A02.1.00.001",
    system_slug: "skeletal",
    region: "Head & Neck",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Composite osteological structure comprising the neurocranium (protective braincase) and viscerocranium (facial skeleton and mandible).",
    location: "Superior axial skeleton forming the head, articulating inferiorly with the atlas (C1).",
    primary_function:
      "Encases and shields the brain, meninges, and cranial special sense organs while providing masticatory attachment sites.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Glabella, supraorbital margin, zygomatic arch, external occipital protuberance, mastoid process, and mental protuberance.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content:
          "Cranial fibrous sutures (coronal, sagittal, lambdoid), temporomandibular joint (TMJ), and atlanto-occipital joint.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "The pterion is the weakest region of the lateral neurocranium, overlying the anterior division of the middle meningeal artery.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.1.00.001); Gray's Anatomy, 42nd Ed., Section 3: Head and Neck.",
      },
    ],
  },
  {
    id: 2,
    slug: "cervical-spine",
    name: "Cervical Spine (C1-C7)",
    latin_name: "Vertebrae cervicales",
    ta98_code: "A02.2.02.001",
    system_slug: "skeletal",
    region: "Head & Neck",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Seven mobile cervical vertebrae forming a physiological anterior convex curve (cervical lordosis) connecting skull to thorax.",
    location: "Superior segment of the vertebral column between the occipital condyles and T1.",
    primary_function:
      "Supports cranial weight, enables multidirectional head rotation and flexion, and transmits the cervical spinal cord and vertebral arteries.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Atlas (C1) lacks a vertebral body; Axis (C2) bears the dens; C7 vertebra prominens features a long non-bifid spinous process.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content:
          "Atlanto-occipital joints (nodding), median and lateral atlanto-axial joints (rotation), and cervical zygapophysial facet joints.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Transverse foramina (C1-C6) transmit the vertebral arteries; hyperextension injuries risk atlanto-axial instability or cervical radiculopathy.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.2.02.001); Gray's Anatomy, 42nd Ed., Back & Spinal Cord.",
      },
    ],
  },
  {
    id: 3,
    slug: "thoracic-spine",
    name: "Thoracic Spine (T1-T12)",
    latin_name: "Vertebrae thoracicae",
    ta98_code: "A02.2.03.001",
    system_slug: "skeletal",
    region: "Thorax & Back",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Twelve intermediate vertebrae characterized by costal facets that articulate directly with the heads and tubercles of the ribs.",
    location: "Posterior mediastinal midline extending from C7 inferiorly to L1.",
    primary_function:
      "Anchors the posterior thoracic cage, protects the thoracic spinal cord, and transmits upper axial loads toward the lumbar column.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Heart-shaped vertebral bodies, long inferiorly sloping spinous processes, superior/inferior costal demi-facets, and transverse costal facets.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Intervertebral symphyses, zygapophysial joints, costovertebral joints, and costotransverse joints.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Thoracic spinal canal diameter is narrower than cervical/lumbar regions, making thoracic spinal cord compression less tolerant of space-occupying lesions.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.2.03.001); Netter Atlas of Human Anatomy.",
      },
    ],
  },
  {
    id: 4,
    slug: "lumbar-spine",
    name: "Lumbar Spine & Sacrum",
    latin_name: "Vertebrae lumbales et Os sacrum",
    ta98_code: "A02.2.04.001",
    system_slug: "skeletal",
    region: "Abdomen & Pelvis",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Five robust lumbar vertebrae (L1-L5) continuous inferiorly with the fused triangular sacrum transmitting trunk weight to the pelvis.",
    location: "Posterior abdominal wall midline from T12 down to the sacroiliac junction.",
    primary_function:
      "Bears maximum axial compressive load of the upper body while permitting sagittal flexion and extension.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Large kidney-shaped vertebral bodies, quadrangular horizontal spinous processes, mammillary processes, and sacral promontory.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "L5-S1 lumbosacral joint, sacroiliac joints, and sagittally oriented lumbar facet joints.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Posterolateral intervertebral disc herniation most frequently occurs at L4-L5 and L5-S1, compressing descending nerve roots of the cauda equina.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.2.04.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 5,
    slug: "sternum",
    name: "Sternum (Breastbone)",
    latin_name: "Sternum",
    ta98_code: "A02.3.03.001",
    system_slug: "skeletal",
    region: "Thorax",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Elongated flat bone at the anterior midline of the thoracic wall composed of the manubrium, body (gladiolus), and xiphoid process.",
    location: "Anterior subcutaneous midline of the chest spanning T2 to T10 vertebral levels.",
    primary_function:
      "Closes the anterior thoracic cage, protects the heart and great vessels, and anchors costal cartilages 1-7 and clavicles.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Jugular (suprasternal) notch, sternal angle (Angle of Louis at T4-T5 / 2nd rib), and xiphisternal junction.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Sternoclavicular joints and sternocostal joints 1 through 7.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "The sternal angle marks the boundary between superior and inferior mediastinum and serves as the reference landmark for counting ribs.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.3.03.001); Clinically Oriented Anatomy (Moore).",
      },
    ],
  },
  {
    id: 6,
    slug: "rib-cage",
    name: "Thoracic Rib Cage",
    latin_name: "Cavea thoracis",
    ta98_code: "A02.3.04.001",
    system_slug: "skeletal",
    region: "Thorax",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Curved osteocartilaginous arches forming the lateral and anterior walls of the thorax around the cardiopulmonary viscera.",
    location: "Surrounds the thoracic cavity between the thoracic spine posteriorly and sternum anteriorly.",
    primary_function:
      "Protects the heart, lungs, and upper abdominal organs while changing intrathoracic volume during respiration.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content: "True ribs (1-7), false ribs (8-10), floating ribs (11-12), costal angle, and subcostal neurovascular groove.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Costovertebral joints posteriorly and sternocostal/interchondral joints anteriorly.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Intercostal veins, arteries, and nerves (VAN) travel along the inferior costal groove; clinical thoracentesis enters immediately superior to a rib.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.3.04.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 7,
    slug: "clavicle",
    name: "Clavicle (Collarbone)",
    latin_name: "Clavicula",
    ta98_code: "A02.4.02.001",
    system_slug: "skeletal",
    region: "Upper Limb & Shoulder",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Doubly curved S-shaped long bone acting as the sole osseous strut linking the upper extremity appendicular skeleton to the axial thorax.",
    location:
      "Subcutaneous horizontal strut spanning from the manubrium sterni medially to the acromion of the scapula laterally.",
    primary_function:
      "Transmits upper limb impact forces to the axial skeleton and holds the glenohumeral joint laterally for unrestricted arm elevation.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content: "Sternal extremity, conoid tubercle, trapezoid line, subclavian groove, and acromial extremity.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Sternoclavicular (saddle synovial) joint medially and acromioclavicular (plane synovial) joint laterally.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "The junction between the middle and lateral thirds is the most commonly fractured site in the human skeleton following falls onto an outstretched hand.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.4.02.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 8,
    slug: "pelvis",
    name: "Pelvic Girdle",
    latin_name: "Cingulum pelvicum",
    ta98_code: "A02.5.01.001",
    system_slug: "skeletal",
    region: "Pelvis",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Ring-like bony basin formed by the paired hip bones (ilium, ischium, pubis) uniting anteriorly at the pubic symphysis and posteriorly with the sacrum.",
    location: "Inferior trunk connecting the lumbar spine to the bilateral hip joints.",
    primary_function:
      "Transfers axial weight to the lower extremities, supports pelvic viscera, and provides broad attachment surfaces for trunk and thigh musculature.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Iliac crest, anterior superior iliac spine (ASIS), acetabulum, ischial tuberosity, obturator foramen, and pubic symphysis.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Sacroiliac joints, pubic symphysis, and acetabulofemoral (hip) joints.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "ASIS serves as a key surface reference for McBurney's point, inguinal ligament span, and limb-length measurements.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.5.01.001); Clinically Oriented Anatomy.",
      },
    ],
  },
  {
    id: 9,
    slug: "humerus",
    name: "Humerus",
    latin_name: "Humerus",
    ta98_code: "A02.4.04.001",
    system_slug: "skeletal",
    region: "Upper Limb",
    layer: "skeletal",
    difficulty_level: "beginner",
    description: "Largest long bone of the upper extremity extending from the shoulder joint to the elbow.",
    location: "Forms the skeletal axis of the brachium (upper arm), deep to the biceps and triceps compartments.",
    primary_function: "Acts as a multi-axial lever enabling arm flexion, extension, abduction, and rotation.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Humeral head, greater and lesser tubercles, intertubercular sulcus, deltoid tuberosity, radial groove, trochlea, and capitulum.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Glenohumeral joint proximally; humeroulnar and humeroradial joints distally.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Three nerve-bone hazards: surgical neck (axillary nerve), midshaft radial groove (radial nerve), and medial epicondyle (ulnar nerve).",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.4.04.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 10,
    slug: "radius-ulna",
    name: "Radius & Ulna",
    latin_name: "Radius et Ulna",
    ta98_code: "A02.4.05.001",
    system_slug: "skeletal",
    region: "Upper Limb",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Parallel forearm bones joined by an interosseous membrane; the ulna anchors elbow hinge motion while the radius pivots around it during pronation and supination.",
    location: "Antebrachium (forearm), with the radius laterally (thumb side) and ulna medially.",
    primary_function: "Supports elbow flexion/extension, radioulnar pronation/supination, and wrist articulation.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Radial head, radial tuberosity, ulnar olecranon, coronoid process, and styloid processes of radius and ulna.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Elbow joint, proximal and distal radioulnar joints, and radiocarpal (wrist) joint.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Distal radius Colles' fracture causes a classic dorsal 'dinner fork' deformity after falling on an extended wrist.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.4.05.001 / A02.4.06.001); Gray's Anatomy.",
      },
    ],
  },
  {
    id: 11,
    slug: "femur",
    name: "Femur (Thigh Bone)",
    latin_name: "Femur",
    ta98_code: "A02.5.04.001",
    system_slug: "skeletal",
    region: "Lower Limb",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "The longest, heaviest, and strongest tubular bone in the human body, angled medially from hip to knee to align feet beneath the center of gravity.",
    location: "Forms the osseous axis of the thigh between the pelvic acetabulum and the tibial plateau.",
    primary_function:
      "Transmits entire upper-body weight during stance and gait and provides high-torque attachment sites for hip and thigh muscles.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Femoral head and neck, greater and lesser trochanters, linea aspera, and medial/lateral femoral condyles.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Acetabulofemoral (hip) ball-and-socket joint proximally and tibiofemoral/patellofemoral (knee) joint distally.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Intracapsular femoral neck fractures risk disrupting the medial circumflex femoral artery, potentially causing avascular necrosis of the femoral head.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.5.04.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 12,
    slug: "tibia-fibula",
    name: "Tibia & Fibula",
    latin_name: "Tibia et Fibula",
    ta98_code: "A02.5.06.001",
    system_slug: "skeletal",
    region: "Lower Limb",
    layer: "skeletal",
    difficulty_level: "intermediate",
    description:
      "Paired leg bones where the medial tibia carries axial weight and the slender lateral fibula provides muscular origins and lateral ankle mortise stability.",
    location: "Crural (lower leg) segment spanning from the knee joint to the talocrural ankle joint.",
    primary_function: "Weight bearing (tibia), muscular leverage, and ankle joint stabilization via the medial and lateral malleoli.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content:
          "Tibial plateau, tibial tuberosity, anterior border (shin), fibular head/neck, medial malleolus, and lateral malleolus.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Knee joint, superior and inferior tibiofibular joints, and talocrural ankle mortise.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "The common fibular (peroneal) nerve winds superficially around the neck of the fibula; injury produces foot drop.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.5.06.001 / A02.5.07.001); Gray's Anatomy.",
      },
    ],
  },
  {
    id: 13,
    slug: "pectoralis-major",
    name: "Pectoralis Major",
    latin_name: "Musculus pectoralis major",
    ta98_code: "A04.4.01.002",
    system_slug: "muscular",
    region: "Thorax",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Thick, fan-shaped convergent muscle spanning the superior anterior chest wall with clavicular and sternocostal heads.",
    location: "Superficial anterior thoracic wall overlying the sternum, costal cartilages, and anterior rib cage.",
    primary_function: "Adducts and medially rotates the humerus; the clavicular head also flexes the shoulder joint.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content:
          "Clavicular head: medial half of anterior clavicle. Sternocostal head: anterior sternum, superior six costal cartilages, and external oblique aponeurosis.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Lateral lip of the intertubercular sulcus (bicipital groove) of the humerus.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Lateral pectoral nerve (C5-C7) and medial pectoral nerve (C8-T1).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Pectoral branch of the thoracoacromial trunk and perforating branches of internal thoracic artery.",
      },
      {
        detail_type: "actions",
        title: "Actions",
        content: "Humeral adduction, internal rotation, horizontal flexion, and shoulder flexion (clavicular fibers).",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.4.01.002); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 14,
    slug: "deltoid",
    name: "Deltoid",
    latin_name: "Musculus deltoideus",
    ta98_code: "A04.6.02.002",
    system_slug: "muscular",
    region: "Upper Limb & Shoulder",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Triangular multipennate muscle wrapping the lateral contour of the glenohumeral joint in anterior, lateral, and posterior heads.",
    location: "Forms the rounded contour of the shoulder superficial to the proximal humerus and rotator cuff.",
    primary_function:
      "Primary abductor of the arm beyond the initial 15 degrees initiated by supraspinatus; assists shoulder flexion and extension.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Lateral third of clavicle, acromion, and spine of the scapula.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Deltoid tuberosity on the lateral shaft of the humerus.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Axillary nerve (C5, C6).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Posterior circumflex humeral artery and deltoid branch of thoracoacromial artery.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Axillary nerve palsy flattens the deltoid contour and causes sensory loss over the regimental badge area.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.6.02.002); Clinically Oriented Anatomy.",
      },
    ],
  },
  {
    id: 15,
    slug: "biceps-brachii",
    name: "Biceps Brachii",
    latin_name: "Musculus biceps brachii",
    ta98_code: "A04.6.02.013",
    system_slug: "muscular",
    region: "Upper Limb",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Prominent two-headed fusiform muscle of the anterior brachial compartment crossing both shoulder and elbow articulations.",
    location: "Anterior aspect of the upper arm superficial to the brachialis muscle and humerus.",
    primary_function: "Powerful forearm supinator (especially with flexed elbow), elbow flexor, and weak shoulder flexor.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content:
          "Short head: apex of coracoid process of scapula. Long head: supraglenoid tubercle of scapula via the bicipital groove.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Radial tuberosity and fascia of forearm via the bicipital aponeurosis (lacertus fibrosus).",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Musculocutaneous nerve (C5, C6).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Muscular branches of the brachial artery.",
      },
      {
        detail_type: "actions",
        title: "Actions",
        content: "Supinates forearm at radioulnar joints; flexes forearm at elbow; stabilizes humeral head during shoulder flexion.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Rupture of the proximal long head tendon causes distal muscle belly retraction known as the 'Popeye deformity'. Biceps tendon reflex tests C5-C6.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.6.02.013); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 16,
    slug: "triceps-brachii",
    name: "Triceps Brachii",
    latin_name: "Musculus triceps brachii",
    ta98_code: "A04.6.02.019",
    system_slug: "muscular",
    region: "Upper Limb",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Large three-headed muscle (long, lateral, and medial heads) occupying the entire posterior compartment of the upper arm.",
    location: "Posterior aspect of the humerus opposing the anterior biceps brachii compartment.",
    primary_function: "Chief extensor of the forearm at the elbow joint; long head also assists shoulder extension and adduction.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content:
          "Long head: infraglenoid tubercle of scapula. Lateral head: posterior humerus superior to radial groove. Medial head: posterior humerus inferior to radial groove.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Superior surface of the olecranon process of the ulna and antebrachial fascia.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Radial nerve (C6, C7, C8).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Profunda brachii (deep brachial) artery.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "The triceps tendon reflex primarily evaluates spinal cord segment C7.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.6.02.019); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 17,
    slug: "rectus-abdominis",
    name: "Rectus Abdominis",
    latin_name: "Musculus rectus abdominis",
    ta98_code: "A04.5.01.001",
    system_slug: "muscular",
    region: "Abdomen",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Paired strap muscles running vertically along the anterior abdominal wall, separated medially by the linea alba and segmented by tendinous intersections.",
    location: "Anterior midline of the abdomen enclosed within the aponeurotic rectus sheath.",
    primary_function: "Flexes the thoracolumbar trunk, tilts the pelvis posteriorly, stabilizes core posture, and compresses abdominal viscera.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Pubic symphysis and pubic crest.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Xiphoid process and 5th-7th costal cartilages.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Thoracoabdominal nerves (anterior rami of T7-T11) and subcostal nerve (T12).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Superior epigastric artery and inferior epigastric artery.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Below the arcuate line, the posterior wall of the rectus sheath lacks aponeurotic coverage, leaving only transversalis fascia.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.5.01.001); Clinically Oriented Anatomy.",
      },
    ],
  },
  {
    id: 18,
    slug: "external-oblique",
    name: "External Abdominal Oblique",
    latin_name: "Musculus obliquus externus abdominis",
    ta98_code: "A04.5.01.008",
    system_slug: "muscular",
    region: "Abdomen",
    layer: "superficial-muscular",
    difficulty_level: "intermediate",
    description:
      "Largest and most superficial of the three flat anterolateral abdominal wall muscles, with fibers angled inferomedially.",
    location: "Anterolateral flank extending from the lower eight ribs toward the iliac crest and linea alba.",
    primary_function: "Contralateral trunk rotation, ipsilateral lateral flexion, trunk flexion, and intra-abdominal pressure support.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "External surfaces of 5th through 12th ribs.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content:
          "Linea alba, pubic tubercle, and anterior half of iliac crest; inferior edge folds to form the inguinal ligament.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Thoracoabdominal nerves (T7-T11) and subcostal nerve (T12).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Lower posterior intercostal, subcostal, and deep circumflex iliac arteries.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.5.01.008); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 19,
    slug: "trapezius",
    name: "Trapezius",
    latin_name: "Musculus trapezius",
    ta98_code: "A04.3.01.001",
    system_slug: "muscular",
    region: "Thorax & Back",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Broad triangular superficial back muscle spanning from the occipital skull and cervical spine to T12 and the shoulder girdle.",
    location: "Superficial posterosuperior thorax and posterior cervical triangle.",
    primary_function:
      "Descending fibers elevate scapula; middle fibers retract scapula; ascending fibers depress scapula and rotate glenoid upward.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content:
          "Medial superior nuchal line, external occipital protuberance, nuchal ligament, and spinous processes C7-T12.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Lateral third of clavicle, acromion, and spine of scapula.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Motor: Spinal accessory nerve (CN XI). Proprioception: C3-C4 spinal nerves.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Transverse cervical (superficial cervical) artery.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Spinal accessory nerve injury in the posterior cervical triangle causes shoulder droop and impaired overhead abduction.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.3.01.001); Gray's Anatomy.",
      },
    ],
  },
  {
    id: 20,
    slug: "latissimus-dorsi",
    name: "Latissimus Dorsi",
    latin_name: "Musculus latissimus dorsi",
    ta98_code: "A04.3.01.006",
    system_slug: "muscular",
    region: "Thorax & Back",
    layer: "superficial-muscular",
    difficulty_level: "intermediate",
    description:
      "Wide fan-shaped superficial muscle covering the inferior half of the back and converging toward the proximal humerus.",
    location: "Posterolateral inferior thorax and lumbar region via the thoracolumbar fascia.",
    primary_function: "Extends, adducts, and medially rotates the humerus; pulls trunk upward during climbing motions.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Spinous processes T7-T12, thoracolumbar fascia, iliac crest, and inferior 3-4 ribs.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Floor of the intertubercular sulcus of the humerus.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Thoracodorsal nerve (C6, C7, C8).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Thoracodorsal artery.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.3.01.006); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 21,
    slug: "gluteus-maximus",
    name: "Gluteus Maximus",
    latin_name: "Musculus gluteus maximus",
    ta98_code: "A04.7.02.006",
    system_slug: "muscular",
    region: "Pelvis & Lower Limb",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Largest and heaviest muscle of the gluteal region, essential for upright human bipedal posture and stair climbing.",
    location: "Superficial posterior gluteal region overlying the ischium and piriformis.",
    primary_function: "Powerful hip extensor and lateral thigh rotator; stabilizes the extended knee via the iliotibial tract.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Posterior ilium behind posterior gluteal line, dorsal sacrum/coccyx, and sacrotuberous ligament.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Iliotibial tract (75%) and gluteal tuberosity of femur (25%).",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Inferior gluteal nerve (L5, S1, S2).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Inferior and superior gluteal arteries.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Intramuscular gluteal injections target the superolateral quadrant to avoid injuring the sciatic nerve deep to the inferior gluteal region.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.7.02.006); Clinically Oriented Anatomy.",
      },
    ],
  },
  {
    id: 22,
    slug: "quadriceps-femoris",
    name: "Quadriceps Femoris",
    latin_name: "Musculus quadriceps femoris",
    ta98_code: "A04.7.02.017",
    system_slug: "muscular",
    region: "Lower Limb",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Four-part anterior thigh extensor group (rectus femoris, vastus lateralis, vastus medialis, vastus intermedius) converging into the quadriceps tendon.",
    location: "Anterior compartment of the thigh surrounding the femoral shaft.",
    primary_function: "Primary extensor of the knee joint; rectus femoris also flexes the hip joint.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Rectus femoris: AIIS and acetabular rim. Vastus muscles: intertrochanteric line, linea aspera, and femoral shaft.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Base of patella and onto the tibial tuberosity via the patellar ligament.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Femoral nerve (L2, L3, L4).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Lateral femoral circumflex and profunda femoris arteries.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Patellar tendon reflex tests the integrity of L2-L4 spinal segments and the femoral nerve.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.7.02.017); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 23,
    slug: "gastrocnemius",
    name: "Gastrocnemius",
    latin_name: "Musculus gastrocnemius",
    ta98_code: "A04.7.02.044",
    system_slug: "muscular",
    region: "Lower Limb",
    layer: "superficial-muscular",
    difficulty_level: "beginner",
    description:
      "Superficial two-headed fusiform calf muscle forming the bulk of the posterior leg contour and joining the soleus at the calcaneal tendon.",
    location: "Superficial posterior compartment of the lower leg spanning knee and ankle joints.",
    primary_function: "Rapid plantarflexion of the ankle during running/jumping and assists knee flexion.",
    details: [
      {
        detail_type: "origin",
        title: "Origin",
        content: "Lateral head: lateral femoral condyle. Medial head: popliteal surface above medial femoral condyle.",
      },
      {
        detail_type: "insertion",
        title: "Insertion",
        content: "Posterior calcaneus via the calcaneal (Achilles) tendon.",
      },
      {
        detail_type: "innervation",
        title: "Innervation",
        content: "Tibial nerve (S1, S2).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Sural branches of the popliteal artery.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Calcaneal tendon integrity is tested clinically with the Thompson squeeze test.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A04.7.02.044); Gray's Anatomy.",
      },
    ],
  },
  {
    id: 24,
    slug: "heart",
    name: "Heart",
    latin_name: "Cor",
    ta98_code: "A12.1.00.001",
    system_slug: "cardiovascular",
    region: "Thorax (Mediastinum)",
    layer: "vascular",
    difficulty_level: "beginner",
    description:
      "Four-chambered fibromuscular pump positioned obliquely inside the middle mediastinum enclosed by the pericardial sac.",
    location:
      "Middle mediastinum posterior to the sternum and costal cartilages 3-6, with two-thirds of its mass left of midline.",
    primary_function: "Propels deoxygenated blood through the pulmonary circuit and oxygenated blood through the systemic aorta.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Position",
        content: "Base faces posteriorly/right (T6-T9); apex points anteriorly, inferiorly, and left to the 5th intercostal space.",
      },
      {
        detail_type: "internal_structures",
        title: "Internal Structures",
        content:
          "Right/left atria, right/left ventricles, tricuspid, pulmonary, mitral, and aortic valves, and SA/AV conduction nodes.",
      },
      {
        detail_type: "blood_supply",
        title: "Coronary Supply",
        content: "Left and right coronary arteries arising from the aortic sinuses immediately distal to the aortic valve.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Auscultation landmarks differ from anatomical valve positions: mitral valve is heard best at the left 5th intercostal midclavicular line.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A12.1.00.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 25,
    slug: "trachea",
    name: "Trachea (Windpipe)",
    latin_name: "Trachea",
    ta98_code: "A06.3.01.001",
    system_slug: "respiratory",
    region: "Neck & Thorax",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Fibrocartilaginous airway tube reinforced by 16-20 incomplete C-shaped hyaline cartilage rings descending into the superior mediastinum.",
    location: "Anterior midline of lower neck and superior mediastinum from C6 (cricoid) to T4/T5 carina, anterior to the esophagus.",
    primary_function: "Conducts, warms, humidifies, and filters inspired air between the larynx and primary bronchi.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Position",
        content: "Extends ~10-12 cm from cricoid cartilage (C6) to bifurcation at the sternal angle level (T4-T5).",
      },
      {
        detail_type: "internal_structures",
        title: "Internal Structures",
        content:
          "Pseudostratified ciliated columnar epithelium, C-shaped hyaline cartilage rings, trachealis smooth muscle posteriorly, and internal carina ridge.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Inferior thyroid arteries and bronchial arteries.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "The right main bronchus is wider, shorter, and more vertical than the left, making aspirated foreign bodies more likely to enter the right lung.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A06.3.01.001); Gray's Anatomy.",
      },
    ],
  },
  {
    id: 26,
    slug: "lungs",
    name: "Lungs (Right & Left)",
    latin_name: "Pulmones",
    ta98_code: "A06.5.01.001",
    system_slug: "respiratory",
    region: "Thorax",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Paired spongy elastic organs occupying the bilateral pleural cavities; the right lung has three lobes while the left lung has two lobes and a cardiac notch.",
    location: "Lateral thoracic cavities flanking the mediastinum, resting on the thoracic diaphragm and bounded by the rib cage.",
    primary_function: "Site of alveolar-capillary external respiration: oxygen uptake into hemoglobin and carbon dioxide elimination.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Position",
        content: "Apex rises above the first rib into the root of the neck; concave diaphragmatic base rests on the diaphragm.",
      },
      {
        detail_type: "internal_structures",
        title: "Internal Structures",
        content:
          "Right superior/middle/inferior lobes separated by horizontal and oblique fissures; left superior/inferior lobes with lingula and cardiac notch.",
      },
      {
        detail_type: "blood_supply",
        title: "Dual Vascular Supply",
        content: "Pulmonary arteries/veins for gas exchange; bronchial arteries from thoracic aorta for parenchymal nutrition.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Each lung contains 10 bronchopulmonary segments, allowing targeted surgical segmentectomy without removing an entire lobe.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A06.5.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 27,
    slug: "liver",
    name: "Liver",
    latin_name: "Hepar",
    ta98_code: "A05.8.01.001",
    system_slug: "digestive",
    region: "Abdomen",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description: "The largest internal visceral organ and metabolic gland in the body, wedged beneath the right dome of the diaphragm.",
    location: "Predominantly Right Upper Quadrant (right hypochondrium and epigastrium), protected by the lower right rib cage.",
    primary_function:
      "Bile synthesis, nutrient metabolism, plasma protein production, detoxification, glycogen storage, and portal venous filtration.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Position",
        content: "Diaphragmatic surface contacts the diaphragm; visceral surface relates to stomach, duodenum, gallbladder, and right kidney.",
      },
      {
        detail_type: "internal_structures",
        title: "Internal Structures",
        content: "Anatomical right, left, caudate, and quadrate lobes; eight Couinaud functional segments; portal triads.",
      },
      {
        detail_type: "blood_supply",
        title: "Dual Blood Supply",
        content:
          "Hepatic portal vein (~75% nutrient-rich venous blood) and proper hepatic artery (~25% oxygenated blood), draining via hepatic veins into IVC.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content:
          "Couinaud segmental anatomy allows independent hepatic resections based on portal pedicle and hepatic vein boundaries.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A05.8.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 28,
    slug: "stomach",
    name: "Stomach",
    latin_name: "Gaster",
    ta98_code: "A05.5.01.001",
    system_slug: "digestive",
    region: "Abdomen",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description: "J-shaped muscular dilation of the gastrointestinal tract linking the distal esophagus to the proximal duodenum.",
    location: "Left Upper Quadrant (epigastric and left hypochondriac regions) inferior to the left hemidiaphragm and anterior to the pancreas.",
    primary_function: "Mechanical churning and enzymatic/hydrochloric acid digestion converting ingested food into chyme.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Position",
        content: "Divided into cardia, fundus, body, pyloric antrum, and pyloric canal bounded by lesser and greater curvatures.",
      },
      {
        detail_type: "internal_structures",
        title: "Internal Structures",
        content: "Three smooth muscle layers (oblique, circular, longitudinal) and folded gastric rugae mucosa.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content:
          "Celiac trunk branches: left/right gastric arteries along lesser curvature; left/right gastro-omental and short gastric arteries.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Posterior gastric ulcers can erode directly into the splenic artery lying immediately posterior in the stomach bed.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A05.5.01.001); Clinically Oriented Anatomy.",
      },
    ],
  },
  {
    id: 29,
    slug: "brain",
    name: "Brain (Encephalon)",
    latin_name: "Encephalon",
    ta98_code: "A14.1.03.001",
    system_slug: "nervous",
    region: "Head (Cranial Cavity)",
    layer: "nervous",
    difficulty_level: "intermediate",
    description:
      "Central integrative organ of the nervous system housed within the neurocranium, composed of paired cerebral hemispheres, diencephalon, cerebellum, and brainstem.",
    location: "Intracranial cavity protected by the skull, meninges (dura, arachnoid, pia), and cerebrospinal fluid.",
    primary_function:
      "Orchestrates cognition, memory, conscious sensory perception, voluntary motor planning, coordination, and vital autonomic cardiorespiratory centers.",
    details: [
      {
        detail_type: "anatomical_position",
        title: "Anatomical Organization",
        content: "Paired cerebral hemispheres (frontal, parietal, temporal, occipital lobes), posterior fossa cerebellum, and midbrain/pons/medulla brainstem.",
      },
      {
        detail_type: "pathway",
        title: "Vascular & CSF Pathways",
        content: "Cerebrospinal fluid flows from lateral ventricles through third and fourth ventricles into the subarachnoid space.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content:
          "Internal carotid arteries (anterior/middle cerebral) and vertebrobasilar system (posterior cerebral) connected via the Circle of Willis.",
      },
      {
        detail_type: "functional_classification",
        title: "Functional Classification",
        content: "Central nervous system (CNS) somatic, special sensory, executive, and autonomic integration center.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A14.1.03.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 30,
    slug: "scapula",
    name: "Scapula (Shoulder Blade)",
    latin_name: "Scapula",
    ta98_code: "A02.4.01.001",
    system_slug: "skeletal",
    region: "Upper Limb & Shoulder",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Flat triangular bone on the posterolateral thoracic wall connecting the humerus and clavicle within the pectoral girdle.",
    location: "Posterolateral thorax overlying ribs 2 through 7.",
    primary_function:
      "Provides the glenoid cavity for glenohumeral articulation and attachment for rotator cuff and scapular stabilizer muscles.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content: "Scapular spine, acromion, coracoid process, glenoid cavity, supraspinous and infraspinous fossae.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Glenohumeral joint (with humeral head) and acromioclavicular joint (with lateral clavicle).",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Weakness of serratus anterior (long thoracic nerve injury) produces medial winging of the scapula.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.4.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 31,
    slug: "patella",
    name: "Patella (Kneecap)",
    latin_name: "Patella",
    ta98_code: "A02.5.05.001",
    system_slug: "skeletal",
    region: "Lower Limb & Knee",
    layer: "skeletal",
    difficulty_level: "beginner",
    description:
      "Largest sesamoid bone in the human body, embedded within the quadriceps femoris tendon anterior to the distal femur.",
    location: "Anterior aspect of the knee joint, articulating with the femoral trochlea.",
    primary_function:
      "Increases the mechanical lever arm of the quadriceps femoris during knee extension and shields the anterior knee joint.",
    details: [
      {
        detail_type: "landmarks",
        title: "Anatomical Landmarks",
        content: "Superior base, inferior apex, medial and lateral articular facets, and anterior convex surface.",
      },
      {
        detail_type: "articulations",
        title: "Articulations",
        content: "Patellofemoral articulation with the patellar surface of the distal femur.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Lateral patellar tracking or dislocation commonly relates to vastus medialis obliquus imbalance or shallow trochlear groove.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A02.5.05.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 32,
    slug: "pancreas",
    name: "Pancreas",
    latin_name: "Pancreas",
    ta98_code: "A05.9.01.001",
    system_slug: "digestive",
    region: "Abdomen (Retroperitoneal)",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description:
      "Lobulated retroperitoneal mixed exocrine-endocrine gland extending transversely from the duodenal C-loop to the splenic hilum.",
    location: "Posterior abdominal wall at L1-L2, posterior to the stomach.",
    primary_function:
      "Secretes digestive enzymes (amylase, lipase, proteases) into the duodenum and endocrine hormones (insulin, glucagon) into the blood.",
    details: [
      {
        detail_type: "internal_structures",
        title: "Anatomical Regions",
        content: "Head (with uncinate process), neck, body, and tail traversed by the main pancreatic duct (of Wirsung).",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Pancreaticoduodenal arcades (celiac & SMA) for the head; splenic artery branches for the body and tail.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Retroperitoneal inflammation (pancreatitis) classically produces epigastric pain radiating to the mid-back.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A05.9.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 33,
    slug: "kidneys",
    name: "Kidneys (Right & Left)",
    latin_name: "Renes",
    ta98_code: "A08.1.01.001",
    system_slug: "urinary",
    region: "Abdomen (Retroperitoneal)",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Paired bean-shaped retroperitoneal organs responsible for blood filtration, electrolyte homeostasis, acid-base regulation, and urine production.",
    location: "Posterior abdominal wall flanking T12-L3; the right kidney sits slightly lower due to the liver.",
    primary_function:
      "Filters plasma across ~1 million nephrons per kidney, excreting metabolic wastes and regulating blood pressure via renin.",
    details: [
      {
        detail_type: "internal_structures",
        title: "Internal Organization",
        content: "Outer renal cortex, inner renal medulla (pyramids), renal calyces, and renal pelvis exiting at the hilum.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Paired renal arteries branching directly from the abdominal aorta; renal veins draining to the IVC.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Costovertebral angle tenderness (Murphy's punch sign) localizes acute pyelonephritis or obstructive nephrolithiasis.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A08.1.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 34,
    slug: "urinary-bladder",
    name: "Urinary Bladder",
    latin_name: "Vesica urinaria",
    ta98_code: "A08.3.01.001",
    system_slug: "urinary",
    region: "Pelvis",
    layer: "internal-organs",
    difficulty_level: "beginner",
    description:
      "Distensible subperitoneal muscular reservoir formed by smooth detrusor muscle and lined with transitional urothelium.",
    location: "Anterior pelvic cavity immediately posterior to the pubic symphysis.",
    primary_function:
      "Stores urine delivered via the bilateral ureters and expels it through the urethra during coordinated micturition.",
    details: [
      {
        detail_type: "internal_structures",
        title: "Internal Features",
        content: "Apex, body, fundus, neck, and smooth internal trigone bounded by the two ureteric orifices and internal urethral orifice.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply & Innervation",
        content: "Superior and inferior vesical arteries (internal iliac); parasympathetic S2-S4 pelvic splanchnics drive detrusor contraction.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "When distended, the bladder dome rises above the pubic symphysis, enabling suprapubic catheterization without entering the peritoneum.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A08.3.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
  {
    id: 35,
    slug: "spleen",
    name: "Spleen",
    latin_name: "Splen",
    ta98_code: "A13.2.01.001",
    system_slug: "lymphatic",
    region: "Abdomen (LUQ)",
    layer: "internal-organs",
    difficulty_level: "intermediate",
    description:
      "Largest secondary lymphoid organ in the body, filtering senescent erythrocytes and mounting immune responses to blood-borne pathogens.",
    location: "Left upper quadrant (left hypochondrium) deep to ribs 9-11, lateral to the stomach and left kidney.",
    primary_function:
      "Clears aged red blood cells (red pulp), initiates adaptive immune responses (white pulp), and acts as a platelet reservoir.",
    details: [
      {
        detail_type: "internal_structures",
        title: "Parenchymal Architecture",
        content: "Fibroelastic capsule with trabeculae enclosing lymphoid white pulp and sinusoidal macrophage-rich red pulp.",
      },
      {
        detail_type: "blood_supply",
        title: "Blood Supply",
        content: "Tortuous splenic artery from the celiac trunk; splenic vein joins the superior mesenteric vein to form the portal vein.",
      },
      {
        detail_type: "clinical_notes",
        title: "Clinical Notes",
        content: "Fractures of left ribs 9-11 carry high risk of splenic laceration and intraperitoneal hemorrhage.",
      },
      {
        detail_type: "references",
        title: "References",
        content: "Terminologia Anatomica (TA98: A13.2.01.001); Gray's Anatomy, 42nd Ed.",
      },
    ],
  },
];

export const FALLBACK_STRUCTURES: AnatomicalStructure[] = [...RAW_STRUCTURES, ...PHASE42_SEED_INPUTS].map((raw) => {
  const sys = SYSTEM_MAP.get(raw.system_slug)!;
  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    latin_name: raw.latin_name,
    ta98_code: raw.ta98_code,
    system_id: sys.id,
    system: sys,
    region: raw.region,
    layer: raw.layer,
    difficulty_level: raw.difficulty_level,
    description: raw.description,
    location: raw.location,
    primary_function: raw.primary_function,
    mesh_name: raw.slug,
    model_id: 1,
    has_3d_mesh: true,
    details: raw.details.map((d, idx) => ({
      id: raw.id * 100 + idx + 1,
      structure_id: raw.id,
      detail_type: d.detail_type,
      title: d.title,
      content: d.content,
      sort_order: idx + 1,
    })),
  };
});

export const VALIDATED_STRUCTURE_SLUGS = new Set(FALLBACK_STRUCTURES.map((s) => s.slug));

const STRUCTURE_MAP = new Map(FALLBACK_STRUCTURES.map((s) => [s.slug, s]));

const RELATION_PAIRS: Array<[string, string, string]> = [
  ["skull", "brain", "protects"],
  ["skull", "cervical-spine", "articulates_with"],
  ["cervical-spine", "trachea", "posterior_to"],
  ["cervical-spine", "trapezius", "muscle_attachment"],
  ["thoracic-spine", "rib-cage", "articulates_with"],
  ["thoracic-spine", "lumbar-spine", "continuous_with"],
  ["lumbar-spine", "pelvis", "articulates_with"],
  ["sternum", "rib-cage", "articulates_with"],
  ["sternum", "clavicle", "articulates_with"],
  ["sternum", "pectoralis-major", "muscle_origin"],
  ["rib-cage", "heart", "protects"],
  ["rib-cage", "lungs", "protects"],
  ["clavicle", "deltoid", "muscle_origin"],
  ["clavicle", "humerus", "shoulder_girdle_link"],
  ["humerus", "biceps-brachii", "anatomical_compartment"],
  ["humerus", "triceps-brachii", "muscle_origin"],
  ["humerus", "deltoid", "muscle_insertion"],
  ["humerus", "radius-ulna", "articulates_with"],
  ["radius-ulna", "biceps-brachii", "muscle_insertion"],
  ["radius-ulna", "triceps-brachii", "muscle_insertion"],
  ["pelvis", "femur", "articulates_with"],
  ["pelvis", "gluteus-maximus", "muscle_origin"],
  ["pelvis", "rectus-abdominis", "muscle_origin"],
  ["femur", "quadriceps-femoris", "anatomical_compartment"],
  ["femur", "gluteus-maximus", "muscle_insertion"],
  ["femur", "tibia-fibula", "articulates_with"],
  ["tibia-fibula", "quadriceps-femoris", "muscle_insertion"],
  ["tibia-fibula", "gastrocnemius", "anatomical_compartment"],
  ["pectoralis-major", "deltoid", "synergist"],
  ["biceps-brachii", "triceps-brachii", "antagonist"],
  ["rectus-abdominis", "external-oblique", "synergist"],
  ["trapezius", "latissimus-dorsi", "adjacent_superficial_back"],
  ["heart", "lungs", "pulmonary_circulation"],
  ["trachea", "lungs", "airway_conduit"],
  ["liver", "stomach", "anatomical_adjacency"],
  ["liver", "rib-cage", "protected_by"],
  ["scapula", "clavicle", "articulates_with"],
  ["scapula", "humerus", "articulates_with"],
  ["scapula", "deltoid", "muscle_origin"],
  ["scapula", "trapezius", "muscle_insertion"],
  ["patella", "femur", "articulates_with"],
  ["patella", "quadriceps-femoris", "tendon_sesamoid"],
  ["pancreas", "stomach", "posterior_to"],
  ["pancreas", "spleen", "hilum_adjacency"],
  ["kidneys", "urinary-bladder", "urinary_tract"],
  ["kidneys", "liver", "inferior_right_adjacency"],
  ["urinary-bladder", "pelvis", "protected_by"],
  ["spleen", "rib-cage", "protected_by"],
  ["spleen", "stomach", "anatomical_adjacency"],
  ...PHASE42_RELATION_PAIRS,
];

export function getFallbackRelated(slug: string): RelatedStructureItem[] {
  const src = STRUCTURE_MAP.get(slug);
  if (!src) return [];
  const items: RelatedStructureItem[] = [];
  RELATION_PAIRS.forEach(([a, b, relType], idx) => {
    if (a === slug && STRUCTURE_MAP.has(b)) {
      const target = STRUCTURE_MAP.get(b)!;
      items.push({
        id: idx + 1,
        source_structure_id: src.id,
        target_structure_id: target.id,
        relationship_type: relType,
        target_structure: target,
      });
    } else if (b === slug && STRUCTURE_MAP.has(a)) {
      const target = STRUCTURE_MAP.get(a)!;
      items.push({
        id: idx + 1000,
        source_structure_id: src.id,
        target_structure_id: target.id,
        relationship_type: relType,
        target_structure: target,
      });
    }
  });
  return items;
}

export function getFallbackStructure(slug: string): AnatomicalStructure | null {
  const found = STRUCTURE_MAP.get(slug);
  if (!found) return null;
  return {
    ...found,
    related_structures: getFallbackRelated(slug),
  };
}

export function searchFallbackStructures(query: string): AnatomicalStructure[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return FALLBACK_STRUCTURES.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.latin_name.toLowerCase().includes(q) ||
      s.region.toLowerCase().includes(q) ||
      s.ta98_code.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      (s.system?.name.toLowerCase().includes(q) ?? false)
  );
}

export const FALLBACK_LEARNING_PATHS: LearningPath[] = [
  {
    id: 1,
    slug: "axial-appendicular-skeleton",
    title: "Axial & Appendicular Skeleton Foundations",
    description:
      "Master the 12 core osteological landmarks of the cranium, vertebral column, thoracic cage, and upper/lower limb girdles.",
    difficulty_level: "beginner",
    lessons: [
      {
        id: 1,
        learning_path_id: 1,
        title: "Cranial Vault and Cervical Articulation",
        description: "Explore the relationship between the skull, brain protection, and the seven cervical vertebrae.",
        content:
          "The cranium houses and protects the encephalon while transferring axial weight through the atlanto-occipital joint onto C1 (atlas) and C2 (axis).",
        sort_order: 1,
      },
      {
        id: 2,
        learning_path_id: 1,
        title: "Thoracic Cage and Cardiopulmonary Protection",
        description: "Understand how the sternum, twelve thoracic vertebrae, and costal arches shield the heart and lungs.",
        content:
          "Costal cartilage connects true ribs (1-7) directly to the sternum, creating an elastic protective chamber that expands during inspiration.",
        sort_order: 2,
      },
      {
        id: 3,
        learning_path_id: 1,
        title: "Appendicular Levers: Humerus to Tibia",
        description: "Compare upper extremity mobility with lower extremity weight-bearing stability.",
        content:
          "The glenohumeral joint prioritizes multi-axial range of motion, whereas the acetabulofemoral hip joint and femur prioritize axial load transmission.",
        sort_order: 3,
      },
    ],
  },
  {
    id: 2,
    slug: "functional-myology-mvp",
    title: "Major Skeletal Muscle Compartments",
    description:
      "Study origin, insertion, innervation, and agonist-antagonist mechanics across major upper and lower limb muscles.",
    difficulty_level: "intermediate",
    lessons: [
      {
        id: 4,
        learning_path_id: 2,
        title: "Brachial Flexors vs. Extensors",
        description: "Examine the opposing roles of biceps brachii and triceps brachii across the elbow joint.",
        content:
          "The musculocutaneous nerve innervates the anterior flexor compartment (biceps brachii), while the radial nerve innervates the posterior extensor compartment (triceps brachii).",
        sort_order: 1,
      },
      {
        id: 5,
        learning_path_id: 2,
        title: "Core Stabilization and Trunk Rotation",
        description: "Contrast the vertical rectus abdominis columns with the diagonal external oblique sheets.",
        content:
          "Paired abdominal wall muscles stabilize pelvic tilt, compress abdominal viscera, and protect the lumbar spine during flexion.",
        sort_order: 2,
      },
    ],
  },
  {
    id: 3,
    slug: "thoracoabdominal-viscera",
    title: "Thoracic and Upper Abdominal Viscera",
    description: "Inspect internal organ spatial relationships using X-Ray context and layer isolation.",
    difficulty_level: "advanced",
    lessons: [
      {
        id: 6,
        learning_path_id: 3,
        title: "Mediastinal and Pleural Topography",
        description: "Trace airway continuity from the trachea to the bilateral lungs and central pericardial heart.",
        content:
          "The left lung forms a distinct cardiac notch to accommodate the leftward-pointing apex of the heart.",
        sort_order: 1,
      },
      {
        id: 7,
        learning_path_id: 3,
        title: "Upper Abdominal Quadrants",
        description: "Locate the right-predominant liver and left-upper-quadrant J-shaped stomach beneath the costal margin.",
        content:
          "The right lobe of the liver occupies the right hypochondrium beneath ribs 7-11, while the gastric fundus sits beneath the left hemidiaphragm.",
        sort_order: 2,
      },
    ],
  },
];

export const FALLBACK_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    category_id: 2,
    category: SYSTEM_MAP.get("muscular"),
    structure_slug: "biceps-brachii",
    question: "Which cranial or peripheral nerve supplies motor innervation to the biceps brachii?",
    question_type: "multiple_choice",
    difficulty_level: "intermediate",
    explanation:
      "The biceps brachii belongs to the anterior compartment of the arm and is innervated by the musculocutaneous nerve (C5-C6).",
    options: [
      { id: 1, question_id: 1, option_text: "Musculocutaneous nerve (C5-C6)", is_correct: true },
      { id: 2, question_id: 1, option_text: "Radial nerve (C5-T1)", is_correct: false },
      { id: 3, question_id: 1, option_text: "Ulnar nerve (C8-T1)", is_correct: false },
      { id: 4, question_id: 1, option_text: "Axillary nerve (C5-C6)", is_correct: false },
    ],
  },
  {
    id: 2,
    category_id: 1,
    category: SYSTEM_MAP.get("skeletal"),
    structure_slug: "femur",
    question: "Which structure represents the longest and strongest tubular bone in the human skeleton?",
    question_type: "identify_structure",
    difficulty_level: "beginner",
    explanation: "The femur transmits body weight from the acetabulum of the pelvis to the tibial plateau of the knee.",
    options: [
      { id: 5, question_id: 2, option_text: "Femur", is_correct: true },
      { id: 6, question_id: 2, option_text: "Humerus", is_correct: false },
      { id: 7, question_id: 2, option_text: "Tibia", is_correct: false },
      { id: 8, question_id: 2, option_text: "Clavicle", is_correct: false },
    ],
  },
  {
    id: 3,
    category_id: 3,
    category: SYSTEM_MAP.get("cardiovascular"),
    structure_slug: "heart",
    question: "In standard anatomical position, toward which direction is the apex of the heart oriented?",
    question_type: "anatomical_location",
    difficulty_level: "beginner",
    explanation:
      "The cardiac apex points inferiorly, anteriorly, and toward the left fifth intercostal space along the midclavicular line.",
    options: [
      { id: 9, question_id: 3, option_text: "Inferiorly, anteriorly, and to the left", is_correct: true },
      { id: 10, question_id: 3, option_text: "Superiorly and posteriorly to the right", is_correct: false },
      { id: 11, question_id: 3, option_text: "Directly vertical along the midline", is_correct: false },
      { id: 12, question_id: 3, option_text: "Inferiorly toward the right costal margin", is_correct: false },
    ],
  },
  {
    id: 4,
    category_id: 5,
    category: SYSTEM_MAP.get("respiratory"),
    structure_slug: "trachea",
    question: "What structural feature prevents the trachea from collapsing during inspiration?",
    question_type: "function_match",
    difficulty_level: "beginner",
    explanation: "Approximately 16 to 20 C-shaped hyaline cartilage rings maintain luminal patency along the trachea.",
    options: [
      { id: 13, question_id: 4, option_text: "C-shaped hyaline cartilage rings", is_correct: true },
      { id: 14, question_id: 4, option_text: "Calcified osseous plates", is_correct: false },
      { id: 15, question_id: 4, option_text: "Pleural fluid tension", is_correct: false },
      { id: 16, question_id: 4, option_text: "Skeletal muscle bands", is_correct: false },
    ],
  },
  {
    id: 5,
    category_id: 6,
    category: SYSTEM_MAP.get("digestive"),
    structure_slug: "liver",
    question: "Which abdominal quadrant houses the majority of the liver parenchyma?",
    question_type: "anatomical_location",
    difficulty_level: "beginner",
    explanation: "The large right lobe of the liver occupies the right upper quadrant (right hypochondrium) beneath the diaphragm.",
    options: [
      { id: 17, question_id: 5, option_text: "Right upper quadrant (RUQ)", is_correct: true },
      { id: 18, question_id: 5, option_text: "Left lower quadrant (LLQ)", is_correct: false },
      { id: 19, question_id: 5, option_text: "Right lower quadrant (RLQ)", is_correct: false },
      { id: 20, question_id: 5, option_text: "Central pelvic cavity", is_correct: false },
    ],
  },
  {
    id: 6,
    category_id: 2,
    category: SYSTEM_MAP.get("muscular"),
    structure_slug: "triceps-brachii",
    question: "Where does the common distal tendon of the triceps brachii insert?",
    question_type: "multiple_choice",
    difficulty_level: "advanced",
    explanation: "All three heads converge to insert onto the olecranon process of the ulna, producing powerful elbow extension.",
    options: [
      { id: 21, question_id: 6, option_text: "Olecranon process of the ulna", is_correct: true },
      { id: 22, question_id: 6, option_text: "Radial tuberosity", is_correct: false },
      { id: 23, question_id: 6, option_text: "Coracoid process of the scapula", is_correct: false },
      { id: 24, question_id: 6, option_text: "Deltoid tuberosity of the humerus", is_correct: false },
    ],
  },
  {
    id: 7,
    category_id: 1,
    category: SYSTEM_MAP.get("skeletal"),
    structure_slug: "sternum",
    question: "Which superior segment of the sternum articulates directly with the medial clavicles?",
    question_type: "multiple_choice",
    difficulty_level: "intermediate",
    explanation: "The manubrium sterni forms the sternoclavicular joints bilaterally and bears the jugular (suprasternal) notch.",
    options: [
      { id: 25, question_id: 7, option_text: "Manubrium sterni", is_correct: true },
      { id: 26, question_id: 7, option_text: "Xiphoid process", is_correct: false },
      { id: 27, question_id: 7, option_text: "Spinous process", is_correct: false },
      { id: 28, question_id: 7, option_text: "Acromion", is_correct: false },
    ],
  },
  {
    id: 8,
    category_id: 4,
    category: SYSTEM_MAP.get("nervous"),
    structure_slug: "brain",
    question: "Which arterial system primarily supplies oxygenated blood to the cerebrum and brainstem?",
    question_type: "multiple_choice",
    difficulty_level: "advanced",
    explanation: "The internal carotid arteries and vertebrobasilar system anastomose at the cerebral arterial circle (Circle of Willis).",
    options: [
      { id: 29, question_id: 8, option_text: "Internal carotid and vertebrobasilar arteries", is_correct: true },
      { id: 30, question_id: 8, option_text: "Subclavian and axillary arteries", is_correct: false },
      { id: 31, question_id: 8, option_text: "Pulmonary and bronchial arteries", is_correct: false },
      { id: 32, question_id: 8, option_text: "Celiac trunk and superior mesenteric artery", is_correct: false },
    ],
  },
];
