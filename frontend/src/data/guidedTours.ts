import type { KnowledgeLevel } from "../types/anatomy";
import type { ModelVariantId } from "./modelVariants";

export interface GuidedTourStep {
  id: string;
  title: string;
  structureSlug: string;
  requiredSystems: string[];
  isolate?: boolean;
  xray?: boolean;
  narration: string;
  clinicalPearl?: string;
}

export interface GuidedTour {
  slug: string;
  title: string;
  description: string;
  modelVariant: ModelVariantId;
  difficulty: KnowledgeLevel;
  estimatedMinutes: number;
  systems: string[];
  steps: GuidedTourStep[];
}

export const GUIDED_TOURS: GuidedTour[] = [
  {
    slug: "cardiopulmonary-circulation",
    title: "Cardiopulmonary Circulation & Great Vessels",
    description:
      "Trace venous return through the superior vena cava, right-to-left cardiac pumping, pulmonary gas exchange, and systemic aortic outflow.",
    modelVariant: "male",
    difficulty: "beginner",
    estimatedMinutes: 4,
    systems: ["cardiovascular", "respiratory", "skeletal"],
    steps: [
      {
        id: "cp-1-svc",
        title: "Venous Return — Superior Vena Cava",
        structureSlug: "superior-vena-cava",
        requiredSystems: ["cardiovascular", "respiratory"],
        xray: true,
        narration:
          "Deoxygenated blood from the head, neck, and upper limbs converges via the brachiocephalic veins into the superior vena cava before entering the right atrium.",
        clinicalPearl: "Central venous catheters are commonly positioned near the cavoatrial junction.",
      },
      {
        id: "cp-2-heart",
        title: "Central Pump — Heart (Cor)",
        structureSlug: "heart",
        requiredSystems: ["cardiovascular", "respiratory", "skeletal"],
        xray: true,
        narration:
          "Positioned in the middle mediastinum posterior to the sternum, the four-chambered heart drives pulmonary and systemic circulation in series.",
      },
      {
        id: "cp-3-pulm-art",
        title: "Pulmonary Outflow — Pulmonary Artery",
        structureSlug: "pulmonary-artery",
        requiredSystems: ["cardiovascular", "respiratory"],
        isolate: false,
        xray: true,
        narration:
          "The pulmonary trunk exits the right ventricle and bifurcates beneath the aortic arch to deliver venous blood to both lungs.",
      },
      {
        id: "cp-4-lungs",
        title: "External Gas Exchange — Bilateral Lungs",
        structureSlug: "lungs",
        requiredSystems: ["respiratory", "cardiovascular"],
        narration:
          "Within millions of pulmonary alveoli, carbon dioxide diffuses out while oxygen binds hemoglobin before returning via the pulmonary veins.",
      },
      {
        id: "cp-5-aorta",
        title: "Systemic Distribution — Aorta",
        structureSlug: "aorta",
        requiredSystems: ["cardiovascular"],
        isolate: true,
        narration:
          "Oxygenated blood is ejected from the left ventricle into the ascending aorta, aortic arch, and descending aorta to perfuse the entire body.",
      },
    ],
  },
  {
    slug: "neuroendocrine-axis",
    title: "Central Nervous & Neuroendocrine Axis",
    description:
      "Explore cranial protection, interhemispheric connectivity, and the deep diencephalic endocrine structures regulating homeostasis and circadian rhythms.",
    modelVariant: "male",
    difficulty: "intermediate",
    estimatedMinutes: 5,
    systems: ["nervous", "endocrine", "skeletal"],
    steps: [
      {
        id: "ne-1-skull",
        title: "Osseous Protection — Cranial Vault",
        structureSlug: "skull",
        requiredSystems: ["skeletal", "nervous", "endocrine"],
        xray: true,
        narration:
          "The neurocranium encloses the encephalon within a rigid bony vault while providing foramina for cranial nerves and cerebral vessels.",
      },
      {
        id: "ne-2-brain",
        title: "Integrative Center — Encephalon",
        structureSlug: "brain",
        requiredSystems: ["nervous", "endocrine"],
        xray: true,
        narration:
          "The cerebral hemispheres, diencephalon, brainstem, and cerebellum coordinate cognition, voluntary motor output, and autonomic regulation.",
      },
      {
        id: "ne-3-corpus-callosum",
        title: "Interhemispheric Bridge — Corpus Callosum",
        structureSlug: "corpus-callosum",
        requiredSystems: ["nervous"],
        isolate: true,
        narration:
          "The corpus callosum is the largest commissural white-matter tract, synchronizing sensory and motor processing between left and right hemispheres.",
      },
      {
        id: "ne-4-hypothalamus",
        title: "Neuroendocrine Master — Hypothalamus",
        structureSlug: "hypothalamus",
        requiredSystems: ["endocrine", "nervous"],
        isolate: true,
        narration:
          "Located in the ventral diencephalon, the hypothalamus links neural input to endocrine signaling by regulating pituitary hormone release and homeostasis.",
      },
      {
        id: "ne-5-pineal",
        title: "Circadian Regulator — Pineal Gland",
        structureSlug: "pineal-gland",
        requiredSystems: ["endocrine", "nervous"],
        isolate: true,
        narration:
          "Projecting from the posterior epithalamus, the pineal gland secretes melatonin in response to light-dark cycles to entrain sleep-wake rhythms.",
      },
    ],
  },
  {
    slug: "alimentary-visceral-tract",
    title: "Alimentary & Retroperitoneal Viscera",
    description:
      "Follow the digestive conduit from mediastinal esophagus to colonic frame while inspecting hepatic and retroperitoneal pancreatic relations.",
    modelVariant: "male",
    difficulty: "intermediate",
    estimatedMinutes: 4,
    systems: ["digestive", "urinary"],
    steps: [
      {
        id: "av-1-esophagus",
        title: "Mediastinal Conduit — Esophagus",
        structureSlug: "esophagus",
        requiredSystems: ["digestive"],
        narration:
          "The muscular esophagus descends posterior to the trachea and pierces the diaphragm at T10 to deliver swallowed boluses to the stomach.",
      },
      {
        id: "av-2-stomach",
        title: "Mechanical & Acid Digestion — Stomach",
        structureSlug: "stomach",
        requiredSystems: ["digestive"],
        narration:
          "Occupying the left upper quadrant, the stomach churns chyme with hydrochloric acid and pepsin before regulated emptying into the duodenum.",
      },
      {
        id: "av-3-liver",
        title: "Metabolic Hub — Liver (Hepar)",
        structureSlug: "liver",
        requiredSystems: ["digestive"],
        narration:
          "Beneath the right hemidiaphragm, the liver processes portal venous blood, synthesizes plasma proteins, and secretes bile stored in the gallbladder.",
      },
      {
        id: "av-4-pancreas",
        title: "Retroperitoneal Gland — Pancreas",
        structureSlug: "pancreas",
        requiredSystems: ["digestive", "urinary"],
        xray: true,
        narration:
          "Situated retroperitoneally posterior to the stomach, the pancreas combines exocrine digestive enzyme secretion with endocrine islet regulation.",
      },
      {
        id: "av-5-colon",
        title: "Water Absorption — Large Intestine (Colon)",
        structureSlug: "colon",
        requiredSystems: ["digestive"],
        narration:
          "Framing the coiled small intestine, the ascending, transverse, descending, and sigmoid colon absorb water and electrolytes.",
      },
    ],
  },
  {
    slug: "musculoskeletal-kinetic-chain",
    title: "Upper & Lower Limb Kinetic Chain",
    description:
      "Inspect how skeletal struts and antagonistic muscle groups transfer load across the shoulder girdle, elbow, hip, and ankle.",
    modelVariant: "male",
    difficulty: "beginner",
    estimatedMinutes: 3,
    systems: ["skeletal", "muscular"],
    steps: [
      {
        id: "mk-1-clavicle",
        title: "Pectoral Strut — Clavicle",
        structureSlug: "clavicle",
        requiredSystems: ["skeletal", "muscular"],
        narration:
          "The S-shaped clavicle forms the sole bony articulation between the appendicular upper limb and the axial sternum.",
      },
      {
        id: "mk-2-biceps",
        title: "Anterior Brachial Mover — Biceps Brachii",
        structureSlug: "biceps-brachii",
        requiredSystems: ["muscular", "skeletal"],
        isolate: true,
        narration:
          "Crossing both the glenohumeral and elbow joints, the biceps brachii is a prime forearm supinator and elbow flexor.",
      },
      {
        id: "mk-3-femur",
        title: "Weight-Bearing Lever — Femur",
        structureSlug: "femur",
        requiredSystems: ["skeletal", "muscular"],
        narration:
          "The femur transfers upper-body weight from the pelvic acetabulum to the tibial plateau during stance and locomotion.",
      },
      {
        id: "mk-4-soleus",
        title: "Postural Plantarflexor — Soleus",
        structureSlug: "soleus",
        requiredSystems: ["muscular", "skeletal"],
        isolate: true,
        narration:
          "Deep to the gastrocnemius, the multipennate soleus generates sustained ankle plantarflexion torque via the calcaneal tendon.",
      },
    ],
  },
  {
    slug: "female-pelvic-reproductive",
    title: "Female Pelvic, Urinary & Reproductive Anatomy",
    description:
      "Inspect the verified HuBMAP HRA VH_F female reference model spanning the pelvic girdle, pelvic ureters, uterus, ovaries, and uterine tubes.",
    modelVariant: "female_hra",
    difficulty: "beginner",
    estimatedMinutes: 4,
    systems: ["skeletal", "urinary", "reproductive"],
    steps: [
      {
        id: "fp-1-pelvis",
        title: "Female Pelvic Ring — Pelvis",
        structureSlug: "pelvis",
        requiredSystems: ["skeletal", "urinary", "reproductive"],
        xray: true,
        narration:
          "The true female pelvis forms a wider pelvic inlet and outlet protecting the urinary bladder, distal ureters, and internal reproductive organs.",
      },
      {
        id: "fp-2-ureters",
        title: "Pelvic Urinary Conduit — Ureters",
        structureSlug: "ureters",
        requiredSystems: ["urinary", "reproductive"],
        xray: true,
        narration:
          "Retroperitoneal ureters descend into the pelvic cavity and cross inferior to the uterine arteries before entering the posterolateral bladder base.",
        clinicalPearl: "The ureter runs immediately inferior to the uterine artery ('water under the bridge') near the lateral cervix.",
      },
      {
        id: "fp-3-uterus",
        title: "Central Gestational Organ — Uterus",
        structureSlug: "uterus",
        requiredSystems: ["reproductive", "urinary"],
        narration:
          "Normally anteverted and anteflexed superior to the urinary bladder, the muscular uterus comprises fundus, body, isthmus, and cervix.",
      },
      {
        id: "fp-4-ovaries",
        title: "Paired Gonads — Ovaries",
        structureSlug: "ovaries",
        requiredSystems: ["reproductive"],
        narration:
          "Suspended in the ovarian fossae of the lateral pelvic wall, the ovaries produce oocytes and secrete estrogen and progesterone.",
      },
      {
        id: "fp-5-tubes",
        title: "Fertilization Conduit — Uterine (Fallopian) Tubes",
        structureSlug: "fallopian-tubes",
        requiredSystems: ["reproductive"],
        isolate: true,
        narration:
          "Extending laterally from the uterine cornua within the mesosalpinx, ciliated fimbriae capture ovulated oocytes and guide them toward the ampulla.",
      },
    ],
  },
  {
    slug: "female-neuroendocrine-vascular",
    title: "Female Neuroendocrine Axis & Great Vessels",
    description:
      "Inspect newly unlocked female HuBMAP HRA brain nuclei, hypothalamic-pineal endocrine structures, and thoracic aortic outflow.",
    modelVariant: "female_hra",
    difficulty: "intermediate",
    estimatedMinutes: 4,
    systems: ["nervous", "endocrine", "cardiovascular"],
    steps: [
      {
        id: "fnv-1-brain",
        title: "Cranial Integration — Encephalon",
        structureSlug: "brain",
        requiredSystems: ["nervous", "endocrine"],
        xray: true,
        narration:
          "Adapted from the Allen Female Brain Atlas in HuBMAP VH_F coordinates, the cerebral hemispheres enclose deep commissural and diencephalic nuclei.",
      },
      {
        id: "fnv-2-corpus",
        title: "Interhemispheric Tract — Corpus Callosum",
        structureSlug: "corpus-callosum",
        requiredSystems: ["nervous", "endocrine"],
        xray: true,
        narration:
          "The corpus callosum bridges left and right cerebral cortices superior to the thalamus and lateral ventricles.",
      },
      {
        id: "fnv-3-hypothalamus",
        title: "Endocrine Regulator — Hypothalamus",
        structureSlug: "hypothalamus",
        requiredSystems: ["endocrine", "nervous"],
        xray: true,
        narration:
          "Positioned in the ventral diencephalon, hypothalamic supraoptic and preoptic nuclei integrate autonomic homeostasis with reproductive gonadotropin signaling.",
      },
      {
        id: "fnv-4-pineal",
        title: "Epithalamic Clock — Pineal Gland",
        structureSlug: "pineal-gland",
        requiredSystems: ["endocrine", "nervous"],
        xray: true,
        narration:
          "Situated in the posterior epithalamus, the pineal gland modulates circadian melatonin cycles.",
      },
      {
        id: "fnv-5-aorta",
        title: "Systemic Arterial Trunk — Aorta",
        structureSlug: "aorta",
        requiredSystems: ["cardiovascular"],
        narration:
          "Emerging from the left ventricle, the ascending aorta, aortic arch, and descending aorta perfuse systemic arterial beds alongside the superior vena cava.",
      },
    ],
  },
];

export function getGuidedTourBySlug(slug: string | null | undefined): GuidedTour | null {
  if (!slug) return null;
  return GUIDED_TOURS.find((t) => t.slug === slug) ?? null;
}
