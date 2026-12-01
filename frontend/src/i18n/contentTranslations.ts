import type { AnatomicalStructure, BodySystem } from "../types/anatomy";
import type { GuidedTour } from "../data/guidedTours";
import type { Language } from "./types";

export const ID_SYSTEM_TRANSLATIONS: Record<string, { name: string; description: string }> = {
  skeletal: {
    name: "Sistem Rangka",
    description:
      "Kerangka tulang dan tulang rawan yang menopang tubuh, melindungi organ vital, menjadi tuas gerak, menyimpan mineral, dan membentuk sel darah.",
  },
  muscular: {
    name: "Sistem Otot",
    description:
      "Kelompok otot rangka kontraktil yang menghasilkan torsi sendi, menjaga postur tubuh, menstabilkan persendian, dan menghasilkan panas.",
  },
  cardiovascular: {
    name: "Sistem Kardiovaskular",
    description:
      "Jantung sebagai pompa otot utama dan jaringan pembuluh darah yang mengalirkan darah beroksigen, nutrisi, hormon, serta zat sisa metabolisme.",
  },
  nervous: {
    name: "Sistem Saraf",
    description:
      "Jaringan saraf pusat dan tepi yang mengoordinasikan persepsi sensorik, kognisi, kendali motorik, dan regulasi otonom.",
  },
  respiratory: {
    name: "Sistem Pernapasan",
    description:
      "Saluran napas penghantar dan alveoli paru yang memediasi ventilasi, pertukaran gas eksternal, keseimbangan asam-basa, serta fonasi.",
  },
  digestive: {
    name: "Sistem Pencernaan",
    description:
      "Saluran cerna dan kelenjar aksesori yang menjalankan pencernaan mekanik-kimiawi, penyerapan nutrisi, detoksifikasi, serta eliminasi.",
  },
  urinary: {
    name: "Sistem Urinaria",
    description:
      "Ginjal, ureter, dan kandung kemih yang menyaring plasma darah, menjaga keseimbangan cairan-elektrolit, dan mengekskresikan sisa nitrogen.",
  },
  endocrine: {
    name: "Sistem Endokrin",
    description:
      "Kelenjar tanpa saluran dan pusat neuroendokrin yang menyekresikan hormon ke aliran darah untuk mengatur metabolisme, pertumbuhan, dan ritme sirkadian.",
  },
  lymphatic: {
    name: "Sistem Limfatik & Imun",
    description:
      "Organ limfoid dan pembuluh limfe yang mengembalikan cairan interstisial serta menjalankan pertahanan imun tubuh.",
  },
  integumentary: {
    name: "Sistem Integumen",
    description:
      "Kulit dan struktur pelengkapnya yang membentuk sawar pelindung, mengatur suhu tubuh, serta menerima rangsang sentuhan.",
  },
  reproductive: {
    name: "Sistem Reproduksi",
    description:
      "Organ reproduksi pria dan wanita yang berperan dalam gametogenesis, sekresi hormon seks, serta fungsi reproduksi.",
  },
};

export const ID_STRUCTURE_NAMES: Record<string, string> = {
  skull: "Tengkorak",
  "cervical-spine": "Tulang Belakang Leher (Servikal)",
  "thoracic-spine": "Tulang Belakang Dada (Torakal)",
  "lumbar-spine": "Tulang Belakang Pinggang (Lumbal)",
  sternum: "Tulang Dada (Sternum)",
  "rib-cage": "Rongga Rusuk (Sangkar Toraks)",
  clavicle: "Tulang Selangka (Klavikula)",
  humerus: "Tulang Lengan Atas (Humerus)",
  "radius-ulna": "Tulang Lengan Bawah (Radius & Ulna)",
  pelvis: "Tulang Panggul (Pelvis)",
  femur: "Tulang Paha (Femur)",
  "tibia-fibula": "Tulang Betis & Kering (Tibia & Fibula)",
  scapula: "Tulang Belikat (Skapula)",
  patella: "Tempurung Lutut (Patela)",
  sacrum: "Tulang Kelangkang (Sakrum)",
  mandible: "Tulang Rahang Bawah (Mandibula)",
  "hand-bones": "Tulang Tangan (Karpal, Metakarpal & Falang)",
  "foot-bones": "Tulang Kaki (Tarsal, Metatarsal & Falang)",
  "pectoralis-major": "Otot Dada Besar (Pektoralis Mayor)",
  deltoid: "Otot Bahu (Deltoid)",
  "biceps-brachii": "Otot Bisep Lengan (Bisep Brakii)",
  "triceps-brachii": "Otot Trisep Lengan (Trisep Brakii)",
  "rectus-abdominis": "Otot Perut Lurus (Rektus Abdominis)",
  "external-oblique": "Otot Perut Serong Luar (Oblikus Eksternus)",
  trapezius: "Otot Trapezius",
  "latissimus-dorsi": "Otot Punggung Lebar (Latisimus Dorsi)",
  "gluteus-maximus": "Otot Bokong Besar (Gluteus Maksimus)",
  "quadriceps-femoris": "Otot Paha Depan (Kuadrisep Femoris)",
  gastrocnemius: "Otot Betis Superfisial (Gastroknemius)",
  diaphragm: "Diafragma",
  sternocleidomastoid: "Otot Sternokleidomastoideus",
  hamstrings: "Otot Paha Belakang (Hamstring)",
  soleus: "Otot Betis Dalam (Soleus)",
  heart: "Jantung",
  aorta: "Aorta",
  "superior-vena-cava": "Vena Kava Superior",
  "inferior-vena-cava": "Vena Kava Inferior",
  "pulmonary-artery": "Arteri Pulmonalis",
  "pulmonary-veins": "Vena Pulmonalis",
  "carotid-arteries": "Arteri Karotis Komunis",
  "internal-jugular-veins": "Vena Jugularis Interna",
  "subclavian-vessels": "Pembuluh Subklavia",
  "renal-arteries": "Arteri Renalis",
  "iliac-vessels": "Pembuluh Iliaka Komunis",
  thalamus: "Talamus",
  hippocampus: "Hipokampus",
  "optic-nerves": "Saraf Optik & Kiasma Optikum",
  duodenum: "Duodenum (Usus Dua Belas Jari)",
  "biceps-femoris": "Otot Bisep Femoris",
  "carotid-artery": "Arteri Karotis Komunis",
  "internal-jugular-vein": "Vena Jugularis Interna",
  "subclavian-artery": "Arteri Subklavia",
  "brachiocephalic-trunk": "Trunkus Brakiosefalika",
  "femoral-artery": "Arteri Femoralis",
  "iliac-artery": "Arteri Iliaka Komunis",
  brain: "Otak (Ensefalon)",
  "spinal-cord": "Sumsum Tulang Belakang (Medula Spinalis)",
  cerebellum: "Otak Kecil (Serebelum)",
  brainstem: "Batang Otak",
  "corpus-callosum": "Korpus Kalosum",
  "sciatic-nerve": "Saraf Ischiadikus",
  trachea: "Trakea (Batang Tenggorok)",
  lungs: "Paru-Paru",
  larynx: "Laring (Kotak Suara)",
  bronchi: "Bronkus Utama",
  liver: "Hati (Hepar)",
  stomach: "Lambung (Gaster)",
  pancreas: "Pankreas",
  esophagus: "Kerongkongan (Esofagus)",
  gallbladder: "Kantung Empedu",
  "small-intestine": "Usus Halus",
  colon: "Usus Besar (Kolon)",
  kidneys: "Ginjal",
  "urinary-bladder": "Kandung Kemih",
  spleen: "Limpa",
  thymus: "Timus",
  hypothalamus: "Hipotalamus",
  "pineal-gland": "Kelenjar Pineal",
  uterus: "Rahim (Uterus)",
  ovaries: "Ovarium (Indung Telur)",
  "fallopian-tubes": "Tuba Falopi (Tuba Uterina)",
  "mammary-glands": "Kelenjar Susu (Mammae)",
  "blood-vasculature": "Pembuluh Darah Sistemik",
  ureters: "Ureter",
  eyes: "Mata",
  "lymph-nodes": "Kelenjar Getah Bening",
  "palatine-tonsils": "Tonsil Palatina (Amandel)",
  "knee-joints": "Sendi Lutut",
  skin: "Kulit (Integumen)",
  "intervertebral-disks": "Diskus Intervertebralis",
  "oral-cavity": "Rongga Mulut (Kavitas Oris)",
  "greater-omentum": "Omentum Majus",
  "renal-pelvis": "Pelvis Renalis",
  "adipose-tissue": "Jaringan Adiposa Subkutan",
};

interface GuidedTourTranslation {
  title: string;
  description: string;
  steps: Record<string, { title: string; narration: string; clinicalPearl?: string }>;
}

export const ID_GUIDED_TOURS: Record<string, GuidedTourTranslation> = {
  "cardiopulmonary-circulation": {
    title: "Sirkulasi Kardiopulmoner & Pembuluh Besar",
    description:
      "Telusuri aliran balik vena melalui vena kava superior, pemompaan jantung kanan ke kiri, pertukaran gas paru, dan aliran keluar aorta sistemik.",
    steps: {
      "cp-1-svc": {
        title: "Aliran Balik Vena — Vena Kava Superior",
        narration:
          "Darah terdeoksigenasi dari kepala, leher, dan ekstremitas atas menyatu melalui vena brakiosefalika ke vena kava superior sebelum masuk ke atrium kanan.",
        clinicalPearl: "Kateter vena sentral umumnya ditempatkan di dekat pertemuan kavoatrial.",
      },
      "cp-2-heart": {
        title: "Pompa Sentral — Jantung (Cor)",
        narration:
          "Berada di mediastinum tengah di belakang sternum, jantung beruang empat menggerakkan sirkulasi paru dan sistemik secara berurutan.",
      },
      "cp-3-pulm-art": {
        title: "Aliran Keluar Paru — Arteri Pulmonalis",
        narration:
          "Trunkus pulmonalis keluar dari ventrikel kanan dan bercabang di bawah arkus aorta untuk mengalirkan darah vena ke kedua paru-paru.",
      },
      "cp-4-lungs": {
        title: "Pertukaran Gas Eksternal — Paru-Paru Bilateral",
        narration:
          "Di dalam jutaan alveoli paru, karbon dioksida berdifusi keluar sementara oksigen mengikat hemoglobin sebelum kembali lewat vena pulmonalis.",
      },
      "cp-5-aorta": {
        title: "Distribusi Sistemik — Aorta",
        narration:
          "Darah beroksigen dipompa dari ventrikel kiri ke aorta asendens, arkus aorta, dan aorta desendens untuk memperfusi seluruh tubuh.",
      },
    },
  },
  "neuroendocrine-axis": {
    title: "Poros Saraf Pusat & Neuroendokrin",
    description:
      "Jelajahi perlindungan kranial, konektivitas antar-hemisfer, dan struktur endokrin diensefalon dalam yang mengatur homeostasis serta ritme sirkadian.",
    steps: {
      "ne-1-skull": {
        title: "Perlindungan Tulang — Kubah Kranial",
        narration:
          "Neurokranium membungkus otak dalam kubah tulang yang kokoh sekaligus menyediakan foramen bagi saraf kranial dan pembuluh darah otak.",
      },
      "ne-2-brain": {
        title: "Pusat Integrasi — Ensefalon",
        narration:
          "Hemisfer serebri, diensefalon, batang otak, dan serebelum mengoordinasikan kognisi, gerak sadar, serta regulasi otonom.",
      },
      "ne-3-corpus-callosum": {
        title: "Jembatan Antar-Hemisfer — Korpus Kalosum",
        narration:
          "Korpus kalosum adalah traktus substansia alba komisura terbesar yang menyinkronkan pemrosesan sensorik dan motorik antara hemisfer kiri dan kanan.",
      },
      "ne-4-hypothalamus": {
        title: "Pengendali Neuroendokrin — Hipotalamus",
        narration:
          "Terletak di diensefalon ventral, hipotalamus menghubungkan sinyal saraf dengan sistem endokrin dengan mengatur pelepasan hormon hipofisis dan homeostasis.",
      },
      "ne-5-pineal": {
        title: "Pengatur Sirkadian — Kelenjar Pineal",
        narration:
          "Menonjol dari epitalamus posterior, kelenjar pineal menyekresikan melatonin sebagai respons siklus terang-gelap untuk mengatur ritme tidur-bangun.",
      },
    },
  },
  "alimentary-visceral-tract": {
    title: "Saluran Cerna & Organ Viseral Retroperitoneal",
    description:
      "Ikuti jalur pencernaan dari esofagus mediastinum hingga bingkai kolon sambil mengamati relasi hati dan pankreas retroperitoneal.",
    steps: {
      "av-1-esophagus": {
        title: "Saluran Mediastinum — Esofagus",
        narration:
          "Esofagus berotot turun di posterior trakea dan menembus diafragma setinggi T10 untuk mengantarkan bolus makanan ke lambung.",
      },
      "av-2-stomach": {
        title: "Pencernaan Mekanik & Asam — Lambung",
        narration:
          "Menempati kuadran kiri atas, lambung mencampur kimus dengan asam klorida dan pepsin sebelum mengosongkannya secara teratur ke duodenum.",
      },
      "av-3-liver": {
        title: "Pusat Metabolisme — Hati (Hepar)",
        narration:
          "Di bawah hemidiafragma kanan, hati memproses darah vena porta, menyintesis protein plasma, dan menyekresikan empedu yang disimpan di kantung empedu.",
      },
      "av-4-pancreas": {
        title: "Kelenjar Retroperitoneal — Pankreas",
        narration:
          "Berada retroperitoneal di belakang lambung, pankreas memadukan sekresi enzim pencernaan eksokrin dengan regulasi pulau Langerhans endokrin.",
      },
      "av-5-colon": {
        title: "Penyerapan Air — Usus Besar (Kolon)",
        narration:
          "Membingkai lilitan usus halus, kolon asendens, transversum, desendens, dan sigmoid menyerap air serta elektrolit.",
      },
    },
  },
  "musculoskeletal-kinetic-chain": {
    title: "Rantai Kinetik Ekstremitas Atas & Bawah",
    description:
      "Amati bagaimana tulang penopang dan kelompok otot antagonis menyalurkan beban melintasi gelang bahu, siku, pinggul, dan pergelangan kaki.",
    steps: {
      "mk-1-clavicle": {
        title: "Penopang Pektoral — Klavikula",
        narration:
          "Klavikula berbentuk huruf S membentuk satu-satunya artikulasi tulang antara ekstremitas atas apendikular dan sternum aksial.",
      },
      "mk-2-biceps": {
        title: "Penggerak Brakial Anterior — Bisep Brakii",
        narration:
          "Melintasi sendi glenohumeral dan siku, otot bisep brakii adalah supinator lengan bawah dan fleksor siku utama.",
      },
      "mk-3-femur": {
        title: "Tuas Penopang Beban — Femur",
        narration:
          "Femur menyalurkan berat tubuh bagian atas dari asetabulum panggul menuju dataran tibia saat berdiri dan berjalan.",
      },
      "mk-4-soleus": {
        title: "Plantarfleksor Postural — Soleus",
        narration:
          "Berada lebih dalam dari gastroknemius, otot soleus menghasilkan torsi plantarfleksi berkelanjutan melalui tendon kalkaneus.",
      },
    },
  },
  "female-pelvic-reproductive": {
    title: "Anatomi Panggul, Urinaria & Reproduksi Wanita",
    description:
      "Jelajahi model referensi wanita HuBMAP HRA VH_F mencakup rongga pelvis bertulang, jalur ureter, rahim, ovarium, dan tuba falopi.",
    steps: {
      "fp-1-pelvis": {
        title: "Kerangka Pelvis Wanita — Pelvis",
        narration:
          "Pelvis sejati wanita membentuk pintu panggul yang lebih lebar dan membulat untuk menampung organ urinaria dan reproduksi internal.",
      },
      "fp-2-ureters": {
        title: "Saluran Pelvis-Urinaria — Ureter",
        narration:
          "Ureter turun secara retroperitoneal ke dalam rongga panggul dan melintas tepat di bawah arteri uterina sebelum memasuki kandung kemih.",
      },
      "fp-3-uterus": {
        title: "Organ Reproduksi Sentral — Rahim (Uterus)",
        narration:
          "Rahim berbentuk buah pir berada di garis tengah pelvis antara kandung kemih di anterior dan rektum di posterior.",
      },
      "fp-4-ovaries": {
        title: "Gonad & Endokrin — Ovarium",
        narration:
          "Sepasang ovarium tergantung di dinding pelvis lateral melalui ligamentum suspensorium dan ligamentum ovarii proprium.",
      },
      "fp-5-tubes": {
        title: "Saluran Pembuahan — Tuba Falopi",
        narration:
          "Tuba uterina membentang ke lateral dari kornu uteri menuju ovarium dengan fimbria bersilia untuk menangkap oosit pasca-ovulasi.",
      },
    },
  },
  "female-neuroendocrine-vascular": {
    title: "Poros Neuroendokrin & Pembuluh Besar Wanita",
    description:
      "Jelajahi sub-struktur otak, kelenjar endokrin hipotalamus-pineal, serta aorta toraks dari model referensi wanita HuBMAP HRA.",
    steps: {
      "fnv-1-brain": {
        title: "Pusat Integrasi Kranial — Ensefalon",
        narration:
          "Diadaptasi dari Allen Female Brain Atlas pada koordinat HuBMAP VH_F, hemisfer serebri melindungi struktur komisural dan diensefalon dalam.",
      },
      "fnv-2-corpus": {
        title: "Jembatan Antar-Hemisfer — Korpus Kalosum",
        narration:
          "Korpus kalosum menghubungkan korteks serebri kiri dan kanan di superior talamus dan ventrikel lateralis.",
      },
      "fnv-3-hypothalamus": {
        title: "Pengendali Endokrin — Hipotalamus",
        narration:
          "Berada di diensefalon ventral, nukleus supraoptik dan preoptik hipotalamus mengintegrasikan homeostasis otonom dengan pensinyalan gonadotropin reproduksi.",
      },
      "fnv-4-pineal": {
        title: "Pengatur Sirkadian — Kelenjar Pineal",
        narration:
          "Menonjol dari epitalamus posterior, kelenjar pineal memodulasi siklus melatonin sirkadian.",
      },
      "fnv-5-aorta": {
        title: "Batang Arteri Sistemik — Aorta",
        narration:
          "Keluar dari ventrikel kiri jantung, aorta asendens, arkus aorta, dan aorta desendens menyuplai sirkulasi arteri sistemik berdampingan dengan vena kava superior.",
      },
    },
  },
};

export function localizeSystem(system: BodySystem, lang: Language): BodySystem {
  if (lang === "en") return system;
  const tr = ID_SYSTEM_TRANSLATIONS[system.slug];
  if (!tr) return system;
  return {
    ...system,
    name: tr.name,
    description: tr.description,
    // latin_name is preserved untouched
  };
}

export function localizeStructure(
  structure: AnatomicalStructure,
  lang: Language
): AnatomicalStructure {
  if (lang === "en") return structure;
  const idName = ID_STRUCTURE_NAMES[structure.slug];
  return {
    ...structure,
    name: idName || structure.name,
    system: structure.system ? localizeSystem(structure.system, lang) : structure.system,
    // latin_name and ta98_code are preserved untouched
  };
}

export function localizeGuidedTour(tour: GuidedTour, lang: Language): GuidedTour {
  if (lang === "en") return tour;
  const tr = ID_GUIDED_TOURS[tour.slug];
  if (!tr) return tour;
  return {
    ...tour,
    title: tr.title,
    description: tr.description,
    steps: tour.steps.map((step) => {
      const sTr = tr.steps[step.id];
      if (!sTr) return step;
      return {
        ...step,
        title: sTr.title,
        narration: sTr.narration,
        clinicalPearl: sTr.clinicalPearl ?? step.clinicalPearl,
      };
    }),
  };
}
