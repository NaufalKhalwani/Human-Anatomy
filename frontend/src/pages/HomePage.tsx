import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AnatomyCanvas } from "../components/viewer/AnatomyCanvas";
import { PageContainer } from "../components/ui/PageContainer";
import { FALLBACK_STRUCTURES } from "../data/anatomyCatalog";
import { localizeStructure } from "../i18n/contentTranslations";
import { fetchBodySystems, fetchLearningPaths } from "../services/api";
import { useAnatomyStore } from "../store/useAnatomyStore";
import { useI18n } from "../store/useLanguageStore";

const FEATURED_SLUGS = ["skull", "femur", "biceps-brachii", "heart", "lungs", "brain"];

const FEATURED_COPY: Record<
  string,
  {
    en: { region: string; summary: string };
    id: { region: string; summary: string };
  }
> = {
  skull: {
    en: {
      region: "Head & Neck",
      summary: "Encases the brain, meninges, and cranial sense organs.",
    },
    id: {
      region: "Kepala & Leher",
      summary: "Melindungi otak, meningen, dan organ indra kranial.",
    },
  },
  femur: {
    en: {
      region: "Lower Limb",
      summary: "Transfers axial weight to the knee joint during gait.",
    },
    id: {
      region: "Ekstremitas Bawah",
      summary: "Menyalurkan beban tubuh ke sendi lutut saat berjalan.",
    },
  },
  "biceps-brachii": {
    en: {
      region: "Upper Limb",
      summary: "Primary forearm supinator and strong flexor of the elbow.",
    },
    id: {
      region: "Ekstremitas Atas",
      summary: "Supinator utama lengan bawah dan fleksor kuat siku.",
    },
  },
  heart: {
    en: {
      region: "Mediastinum",
      summary: "Four-chambered muscular pump driving pulmonary and systemic circuits.",
    },
    id: {
      region: "Mediastinum",
      summary: "Pompa otot beruang empat penggerak sirkulasi paru dan sistemik.",
    },
  },
  lungs: {
    en: {
      region: "Thorax",
      summary: "Paired alveolar organs mediating pulmonary gas exchange.",
    },
    id: {
      region: "Toraks",
      summary: "Organ alveolar berpasangan untuk pertukaran gas paru.",
    },
  },
  brain: {
    en: {
      region: "Cranial Cavity",
      summary: "Central organ of cognition, sensation, and motor control.",
    },
    id: {
      region: "Kranium",
      summary: "Pusat integrasi kognisi, persepsi sensorik, dan kendali motorik.",
    },
  },
};

type SystemCategory = "all" | "structural" | "vital" | "control";

const SYSTEM_CATEGORY_MAP: Record<string, Exclude<SystemCategory, "all">> = {
  skeletal: "structural",
  muscular: "structural",
  integumentary: "structural",
  cardiovascular: "vital",
  respiratory: "vital",
  digestive: "vital",
  urinary: "vital",
  nervous: "control",
  endocrine: "control",
  lymphatic: "control",
  reproductive: "control",
};

const SYSTEM_EDITORIAL_DESC: Record<string, { en: string; id: string }> = {
  skeletal: {
    en: "Rigid bony framework supporting posture, organ protection, mineral reserves, and joint leverage.",
    id: "Rangka tulang penopang postur, pelindung organ vital, cadangan mineral, dan tuas sendi.",
  },
  muscular: {
    en: "Contractile skeletal compartments generating joint torque, postural tone, and metabolic heat.",
    id: "Kompartemen otot rangka penghasil torsi sendi, stabilitas postur, dan panas tubuh.",
  },
  cardiovascular: {
    en: "Central muscular pump and vascular tree distributing oxygenated blood and systemic nutrients.",
    id: "Jantung dan jaringan pembuluh darah penyalur oksigen serta nutrisi ke seluruh jaringan.",
  },
  nervous: {
    en: "Central encephalon and spinal tracts coordinating cognition, sensation, and autonomic tone.",
    id: "Otak dan medula spinalis pengatur kognisi, persepsi sensorik, serta regulasi otonom.",
  },
  respiratory: {
    en: "Conducting airways and alveolar sacs sustaining oxygen uptake and acid-base balance.",
    id: "Saluran napas dan alveoli paru penjaga pertukaran gas serta keseimbangan asam-basa.",
  },
  digestive: {
    en: "Alimentary canal and accessory glands executing breakdown, absorption, and bile processing.",
    id: "Saluran cerna dan kelenjar aksesori pelaksana pencernaan, penyerapan, dan metabolisme.",
  },
  urinary: {
    en: "Kidneys, ureters, and bladder filtering plasma to regulate fluid and electrolyte balance.",
    id: "Ginjal, ureter, dan kandung kemih penyaring plasma penjaga keseimbangan cairan-elektrolit.",
  },
  reproductive: {
    en: "Pelvic and mammary reproductive organs specialized for gametogenesis and endocrine signaling.",
    id: "Organ reproduksi pelvis dan mammae untuk gametogenesis serta regulasi hormon seks.",
  },
  endocrine: {
    en: "Hypothalamic and pineal neuroendocrine nuclei regulating circadian rhythm and hormonal output.",
    id: "Pusat neuroendokrin hipotalamus dan pineal pengatur ritme sirkadian serta sekresi hormon.",
  },
  lymphatic: {
    en: "Lymphoid organs, nodes, and tonsils returning interstitial fluid and mounting immune defense.",
    id: "Organ limfoid, nodus, dan tonsil pengembali cairan limfe serta pertahanan imun tubuh.",
  },
  integumentary: {
    en: "Cutaneous envelope forming the primary physical barrier, sensory interface, and thermoregulator.",
    id: "Lapisan kulit pelindung utama tubuh yang mengatur suhu serta menerima rangsang sentuhan.",
  },
};

const SYSTEM_VARIANT_AVAILABILITY: Record<string, { male: boolean; female: boolean }> = {
  skeletal: { male: true, female: true },
  muscular: { male: true, female: false },
  cardiovascular: { male: true, female: true },
  nervous: { male: true, female: true },
  respiratory: { male: true, female: true },
  digestive: { male: true, female: true },
  urinary: { male: true, female: true },
  reproductive: { male: false, female: true },
  endocrine: { male: true, female: true },
  lymphatic: { male: true, female: true },
  integumentary: { male: false, female: true },
};

const LEARNING_PATH_COPY: Record<
  string,
  {
    en: { title: string; desc: string };
    id: { title: string; desc: string };
  }
> = {
  "skeletal-foundations": {
    en: {
      title: "Axial & Appendicular Skeletal Foundations",
      desc: "Inspect 14 osteological landmarks spanning cranium, spine, thorax, and limb girdles.",
    },
    id: {
      title: "Fondasi Rangka Aksial & Apendikular",
      desc: "Pelajari 14 penanda tulang pada kranium, kolumna vertebra, toraks, dan ekstremitas.",
    },
  },
  "muscular-mechanics": {
    en: {
      title: "Functional Muscular Anatomy",
      desc: "Examine agonist-antagonist mechanics, origins, and insertions across limb compartments.",
    },
    id: {
      title: "Anatomi Otot Fungsional",
      desc: "Analisis mekanika agonis-antagonis, origo, dan insersio pada kompartemen otot tubuh.",
    },
  },
  "cardiopulmonary-neuro": {
    en: {
      title: "Cardiopulmonary & Neuroanatomy Essentials",
      desc: "Trace mediastinal vessels, pulmonary airways, and cranial neural structures in 3D.",
    },
    id: {
      title: "Dasar Kardiopulmoner & Neuroanatomi",
      desc: "Telusuri pembuluh besar mediastinum, saluran napas paru, dan struktur saraf kranial.",
    },
  },
  "visceral-topography": {
    en: {
      title: "Abdominal, Retroperitoneal & Pelvic Viscera",
      desc: "Map digestive quadrants, retroperitoneal kidneys, pancreas, and pelvic relationships.",
    },
    id: {
      title: "Topografi Visera Abdomen & Pelvis",
      desc: "Petakan kuadran pencernaan, organ retroperitoneal, dan relasi anatomi rongga panggul.",
    },
  },
  "female-pelvic-reproductive-anatomy": {
    en: {
      title: "Female Pelvic & Reproductive Anatomy",
      desc: "Study HuBMAP HRA female specimens including uterus, ovaries, fallopian tubes, and ureters.",
    },
    id: {
      title: "Anatomi Panggul & Reproduksi Wanita",
      desc: "Pelajari spesimen wanita HuBMAP HRA meliputi uterus, ovarium, tuba falopi, dan ureter.",
    },
  },
  "axial-appendicular-skeleton": {
    en: {
      title: "Axial & Appendicular Skeleton Foundations",
      desc: "Inspect core osteological landmarks spanning cranium, spine, and limb girdles.",
    },
    id: {
      title: "Fondasi Rangka Aksial & Apendikular",
      desc: "Pelajari penanda tulang utama pada kranium, kolumna vertebra, dan gelang anggota gerak.",
    },
  },
  "functional-myology-mvp": {
    en: {
      title: "Major Skeletal Muscle Compartments",
      desc: "Study opposing brachial flexors, extensors, and core abdominal stabilizers in 3D.",
    },
    id: {
      title: "Kompartemen Otot Rangka Utama",
      desc: "Bandingkan otot fleksor, ekstensor lengan, dan stabilisator dinding abdomen secara 3D.",
    },
  },
  "thoracoabdominal-viscera": {
    en: {
      title: "Thoracic & Upper Abdominal Viscera",
      desc: "Examine mediastinal airways and upper abdominal organs via X-Ray isolation.",
    },
    id: {
      title: "Visera Toraks & Abdomen Atas",
      desc: "Amati saluran napas mediastinum dan organ abdomen atas dengan mode isolasi X-Ray.",
    },
  },
};

export function HomePage() {
  const { language } = useI18n();
  const isID = language === "id";
  const [systemCategory, setSystemCategory] = useState<SystemCategory>("all");
  const modelVariant = useAnatomyStore((s) => s.modelVariant);
  const setModelVariant = useAnatomyStore((s) => s.setModelVariant);

  const { data: systemsRes } = useQuery({
    queryKey: ["body-systems", language],
    queryFn: fetchBodySystems,
  });

  const { data: pathsRes } = useQuery({
    queryKey: ["learning-paths", language],
    queryFn: fetchLearningPaths,
  });

  const systems = systemsRes?.data ?? [];
  const systemIndexMap = new Map(systems.map((sys, index) => [sys.slug, index + 1]));
  const filteredSystems =
    systemCategory === "all"
      ? systems
      : systems.filter((s) => SYSTEM_CATEGORY_MAP[s.slug] === systemCategory);

  const paths = pathsRes?.data ?? [];
  const primaryPaths = (
    paths.filter((p) => (p.modules?.length ?? 0) > 0).length > 0
      ? paths.filter((p) => (p.modules?.length ?? 0) > 0)
      : paths
  ).slice(0, 4);

  const featuredStructures = FALLBACK_STRUCTURES.filter((s) =>
    FEATURED_SLUGS.includes(s.slug)
  ).map((s) => localizeStructure(s, language));

  const localizeDifficulty = (level: string) => {
    const key = level.toLowerCase();
    if (isID) {
      if (key === "beginner") return "Pemula";
      if (key === "intermediate") return "Menengah";
      if (key === "advanced") return "Lanjutan";
    }
    return level.charAt(0).toUpperCase() + level.slice(1);
  };

  return (
    <main className="bg-[var(--bg-background)] text-[var(--text-primary)]">
      {/* 1. Asymmetric 45/55 Hero Split */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-background)]">
        <PageContainer className="py-10 lg:py-14">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
            {/* Left 45% — Editorial Pitch */}
            <div className="min-w-0 lg:col-span-5">
              <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                BODYPARTS3D v4.0 · HUBMAP HRA · TA98
              </p>

              <h1 className="font-serif-editorial mt-4 text-5xl font-normal leading-[1.03] tracking-tight text-[var(--text-primary)] sm:text-[3.5rem] lg:text-[3.75rem]">
                {isID ? (
                  <>
                    Atlas Anatomi Manusia{" "}
                    <em className="italic text-[var(--accent)]">3D Interaktif</em>
                  </>
                ) : (
                  <>
                    Interactive 3D Human{" "}
                    <em className="italic text-[var(--accent)]">Anatomy Atlas</em>
                  </>
                )}
              </h1>

              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {isID
                  ? "Jelajahi spesimen anatomi manusia 3D terverifikasi, iris bidang potong spasial, dan kuasai nomenklatur TA98 lewat kurikulum terstruktur."
                  : "Inspect verified 3D human anatomical specimens, slice real-time spatial planes, and master TA98 nomenclature through structured clinical paths."}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/explorer"
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#F7F6F2] hover:bg-[var(--accent-hover)] transition-colors"
                >
                  <span>{isID ? "Mulai Eksplorasi 3D" : "Start 3D Exploration"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/explorer?tour=cardiopulmonary-circulation&step=1"
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  <span>{isID ? "Tur Terpandu 3D" : "Guided 3D Tour"}</span>
                </Link>
              </div>

              <dl className="mt-9 flex flex-wrap items-start gap-6 border-t border-[var(--border)] pt-6">
                <div>
                  <dd className="font-mono-tech text-2xl font-semibold tabular-nums leading-none text-[var(--text-primary)]">
                    78
                  </dd>
                  <dt className="mt-1.5 text-xs text-[var(--text-muted)]">
                    {isID ? "Struktur 3D" : "3D Structures"}
                  </dt>
                </div>
                <div className="border-l border-[var(--border)] pl-6">
                  <dd className="font-mono-tech text-2xl font-semibold tabular-nums leading-none text-[var(--text-primary)]">
                    11
                  </dd>
                  <dt className="mt-1.5 text-xs text-[var(--text-muted)]">
                    {isID ? "Sistem Tubuh" : "Body Systems"}
                  </dt>
                </div>
                <div className="border-l border-[var(--border)] pl-6">
                  <dd className="font-mono-tech text-2xl font-semibold tabular-nums leading-none text-[var(--text-primary)]">
                    {paths.length || 5}
                  </dd>
                  <dt className="mt-1.5 text-xs text-[var(--text-muted)]">
                    {isID ? "Path Belajar" : "Learning Paths"}
                  </dt>
                </div>
              </dl>
            </div>

            {/* Right 55% — Dark 3D Specimen Stage */}
            <div className="min-w-0 lg:col-span-7">
              <div className="relative flex min-h-[460px] flex-col overflow-hidden rounded-lg border border-[#232933] bg-[#0F1216] lg:min-h-[560px]">
                {/* Blueprint Grid Background (opacity-5) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-5"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #F7F6F2 1px, transparent 1px), linear-gradient(to bottom, #F7F6F2 1px, transparent 1px)",
                    backgroundSize: "28px 28px",
                  }}
                />
                {/* Soft Radial Spotlight */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 44%, rgba(15, 82, 87, 0.28) 0%, rgba(15, 18, 22, 0) 68%)",
                  }}
                />

                {/* Top-Left Floating Dark Translucent HUD */}
                <div
                  role="group"
                  aria-label={isID ? "Pilih varian model anatomi" : "Select anatomy model variant"}
                  className="absolute left-3.5 top-3.5 z-20 inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 p-1 backdrop-blur-md"
                >
                  <button
                    type="button"
                    data-testid="home-variant-male"
                    onClick={() => setModelVariant("male")}
                    aria-pressed={modelVariant === "male"}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      modelVariant === "male"
                        ? "bg-[#0F5257] text-[#F7F6F2]"
                        : "text-[#C7CDD6] hover:bg-white/10 hover:text-[#F7F6F2]"
                    }`}
                  >
                    <span>{isID ? "Pria" : "Male"}</span>{" "}
                    <span className="font-mono-tech text-[11px] opacity-85">62</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-variant-female"
                    onClick={() => setModelVariant("female_hra")}
                    aria-pressed={modelVariant === "female_hra"}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      modelVariant === "female_hra"
                        ? "bg-[#0F5257] text-[#F7F6F2]"
                        : "text-[#C7CDD6] hover:bg-white/10 hover:text-[#F7F6F2]"
                    }`}
                  >
                    <span>{isID ? "Wanita VH_F" : "Female VH_F"}</span>{" "}
                    <span className="font-mono-tech text-[11px] opacity-85">51</span>
                  </button>
                </div>

                {/* Live 3D Specimen Canvas */}
                <div className="relative z-10 h-[420px] w-full lg:h-[515px]">
                  <AnatomyCanvas interactive={false} autoRotate stageTone="specimen" />
                </div>

                {/* Bottom License & Open 3D Bar */}
                <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0F1216]/90 px-4 py-2.5 text-[11px]">
                  <span className="font-mono-tech text-[#9EA6B2]">
                    {modelVariant === "male"
                      ? "BodyParts3D v4.0 · CC BY 4.0"
                      : "HuBMAP HRA VH_F v4.7.0 · CC BY 4.0"}
                  </span>
                  <Link
                    to={`/explorer?modelVariant=${modelVariant}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#F7F6F2] hover:text-[#68C7CE] transition-colors"
                  >
                    <span>{isID ? "Buka 3D" : "Open 3D"}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 2. All 11 Body Systems — Architectural Bordered Grid */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-surface)] py-14">
        <PageContainer>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {isID ? "INDEKS SISTEM ANATOMI" : "ANATOMICAL SYSTEM INDEX"}
              </p>
              <h2 className="font-serif-editorial mt-1.5 text-3xl font-normal tracking-tight text-[var(--text-primary)] sm:text-4xl">
                {isID ? "Cakupan 11 Sistem Tubuh 3D" : "11-System 3D Coverage"}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
                {isID
                  ? "Seluruh 11 sistem anatomi aktif dalam 3D melalui BodyParts3D (Pria) dan HuBMAP HRA (Wanita VH_F)."
                  : "All 11 human anatomical systems active in 3D via BodyParts3D (Male) and HuBMAP HRA (Female VH_F)."}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-px">
              <div
                role="tablist"
                aria-label={isID ? "Filter kategori sistem tubuh" : "Filter body system category"}
                className="flex flex-wrap items-center gap-5"
              >
                {(
                  [
                    {
                      id: "all",
                      en: `All (${systems.length || 11})`,
                      idLabel: `Semua (${systems.length || 11})`,
                    },
                    { id: "structural", en: "Structural", idLabel: "Struktural" },
                    { id: "vital", en: "Vital Organs", idLabel: "Organ Vital" },
                    { id: "control", en: "Control & Immune", idLabel: "Kendali & Imun" },
                  ] as const
                ).map((tab) => {
                  const active = systemCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSystemCategory(tab.id)}
                      className={`-mb-px border-b-2 pb-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? "border-[var(--accent)] font-semibold text-[var(--accent)]"
                          : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {isID ? tab.idLabel : tab.en}
                    </button>
                  );
                })}
              </div>

              <Link
                to="/systems"
                className="pb-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline whitespace-nowrap"
              >
                <span>{isID ? "Direktori sistem" : "Systems index"}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 border-l border-t border-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
            {filteredSystems.map((sys, idx) => {
              const orderNumber = systemIndexMap.get(sys.slug) ?? idx + 1;
              const countDisplay = Math.max(
                sys.structure_count,
                sys.slug === "integumentary" ? 1 : sys.structure_count
              );
              const descCopy = SYSTEM_EDITORIAL_DESC[sys.slug];
              const availability = SYSTEM_VARIANT_AVAILABILITY[sys.slug] ?? {
                male: true,
                female: false,
              };

              return (
                <Link
                  key={sys.slug}
                  to={`/systems/${sys.slug}`}
                  className="group relative flex flex-col justify-between border-b border-r border-[var(--border)] bg-[var(--bg-background)] p-5 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-transparent hover:bg-[var(--bg-surface)] hover:before:bg-[var(--accent)] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs font-medium text-[var(--text-muted)]">
                        {String(orderNumber).padStart(2, "0")}
                      </span>
                      <span className="font-mono-tech text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                        {String(countDisplay).padStart(2, "0")}{" "}
                        {isID ? "STRUKTUR" : "STRUCTURES"}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {sys.name}
                    </h3>
                    <p className="font-serif-editorial text-[15px] italic text-[var(--text-muted)]">
                      {sys.latin_name}
                    </p>

                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {descCopy ? (isID ? descCopy.id : descCopy.en) : sys.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {availability.male && (
                        <span className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {isID ? "Pria" : "Male"}
                        </span>
                      )}
                      {availability.female && (
                        <span className="rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {isID ? "Wanita" : "Female"}
                        </span>
                      )}
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}

            {systemCategory === "all" && filteredSystems.length === 11 && (
              <Link
                to="/explorer"
                className="group relative flex flex-col justify-between border-b border-r border-[var(--border)] bg-[var(--bg-surface)] p-5 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-transparent hover:before:bg-[var(--accent)] transition-colors"
              >
                <div>
                  <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--accent)]">
                    {isID ? "INDEKS LENGKAP" : "COMPLETE INDEX"}
                  </span>
                  <h3 className="font-serif-editorial mt-3 text-2xl font-normal text-[var(--text-primary)]">
                    {isID ? "Buka 78 Struktur 3D" : "Inspect All 78 Structures"}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {isID
                      ? "Masuk ke Penjelajah 3D untuk isolasi lapis demi lapis dan bidang potong spasial."
                      : "Open the 3D Explorer for layer isolation, X-Ray inspection, and spatial clipping."}
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs font-semibold text-[var(--accent)]">
                  <span>{isID ? "Buka Penjelajah 3D" : "Open 3D Explorer"}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </div>
              </Link>
            )}
          </div>
        </PageContainer>
      </section>

      {/* 3. Syllabus Rows & TA98 Reference Landmarks */}
      <section className="py-14">
        <PageContainer>
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left Column — Jalur Belajar */}
            <div className="min-w-0 lg:col-span-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {isID ? "SILABUS KURIKULUM" : "CURRICULUM SYLLABUS"}
                  </p>
                  <h2 className="font-serif-editorial mt-1 text-3xl font-normal tracking-tight text-[var(--text-primary)]">
                    {isID ? "Jalur Belajar Terstruktur" : "Structured Learning Paths"}
                  </h2>
                </div>
                <Link
                  to="/learning"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  <span>{isID ? "Semua jalur" : "All paths"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] overflow-hidden">
                {primaryPaths.map((lp) => {
                  const localizedPath = LEARNING_PATH_COPY[lp.slug];
                  const title = localizedPath
                    ? isID
                      ? localizedPath.id.title
                      : localizedPath.en.title
                    : lp.title;
                  const desc = localizedPath
                    ? isID
                      ? localizedPath.id.desc
                      : localizedPath.en.desc
                    : lp.description;
                  const lessonCount = String(lp.lessons.length).padStart(2, "0");

                  return (
                    <Link
                      key={lp.slug}
                      to={`/learning/${lp.slug}`}
                      className="group block px-5 py-4 hover:bg-[var(--bg-background)] transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md border border-[var(--border)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          {localizeDifficulty(lp.difficulty_level)}
                        </span>
                        <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                          {lessonCount} {isID ? "PELAJARAN" : "LESSONS"}
                          {lp.estimated_minutes
                            ? ` · ${lp.estimated_minutes} ${isID ? "MNT" : "MIN"}`
                            : ""}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                            {title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {desc}
                          </p>
                        </div>
                        <ArrowRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Action Tiles: Assessments & Flashcards */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Link
                  to="/quizzes"
                  className="group flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3.5 hover:border-[var(--accent)] transition-colors"
                >
                  <div>
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      {isID ? "28 SOAL · 5 PAKET" : "28 QUESTIONS · 5 SETS"}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {isID ? "Asesmen & Kuis 3D" : "3D Assessments"}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors"
                    aria-hidden="true"
                  />
                </Link>

                <Link
                  to="/flashcards"
                  className="group flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3.5 hover:border-[var(--accent)] transition-colors"
                >
                  <div>
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      {isID ? "41 KARTU · 5 DEK" : "41 CARDS · 5 DECKS"}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {isID ? "Kartu Hafalan" : "Flashcards"}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            {/* Right Column — Tabel Penanda Anatomi TA98 */}
            <div className="min-w-0 lg:col-span-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    TERMINOLOGIA ANATOMICA (TA98)
                  </p>
                  <h2 className="font-serif-editorial mt-1 text-3xl font-normal tracking-tight text-[var(--text-primary)]">
                    {isID ? "Penanda Anatomi Utama" : "Reference Anatomical Landmarks"}
                  </h2>
                </div>
                <Link
                  to="/explorer"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  <span>{isID ? "Lihat 78 struktur" : "Browse all 78"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="hidden grid-cols-12 border-b border-[var(--border)] bg-[var(--bg-surface-muted)] px-5 py-2.5 font-mono-tech text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] sm:grid">
                  <span className="col-span-6">
                    {isID ? "Struktur & Ringkasan" : "Structure & Summary"}
                  </span>
                  <span className="col-span-3">{isID ? "Regio" : "Region"}</span>
                  <span className="col-span-3 text-right">TA98</span>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {featuredStructures.map((st) => {
                    const copy = FEATURED_COPY[st.slug];
                    const displaySummary = copy
                      ? isID
                        ? copy.id.summary
                        : copy.en.summary
                      : st.primary_function;
                    const displayRegion = copy
                      ? isID
                        ? copy.id.region
                        : copy.en.region
                      : st.region;

                    return (
                      <Link
                        key={st.slug}
                        to={`/explorer?structure=${st.slug}`}
                        className="group grid grid-cols-1 gap-2 px-5 py-3.5 hover:bg-[var(--bg-background)] transition-colors sm:grid-cols-12 sm:items-center sm:gap-3"
                      >
                        <div className="min-w-0 sm:col-span-6">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                              {st.name}
                            </span>
                            <span className="font-serif-editorial text-sm italic text-[var(--text-muted)]">
                              {st.latin_name}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {displaySummary}
                          </p>
                        </div>

                        <span className="text-xs text-[var(--text-muted)] sm:col-span-3">
                          {displayRegion}
                        </span>

                        <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:flex-col sm:items-end sm:gap-1">
                          <span className="font-mono-tech text-xs font-medium tabular-nums text-[var(--accent)]">
                            {st.ta98_code}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--text-muted)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-hover:text-[var(--accent)] transition-opacity">
                            {isID ? "Inspeksi 3D →" : "Inspect 3D →"}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 4. Dark Closing CTA Band (#0F1216) */}
      <section className="border-t border-[#232933] bg-[var(--bg-specimen)] py-14 text-[#F7F6F2]">
        <PageContainer>
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#9EA6B2]">
                {isID ? "LABORATORIUM SPASIAL 3D" : "3D SPATIAL SPECIMEN LABORATORY"}
              </p>
              <h2 className="font-serif-editorial mt-2 text-3xl font-normal tracking-tight text-[#F7F6F2] sm:text-4xl">
                {isID
                  ? "Buka spesimen anatomi lengkap di ruang 3D"
                  : "Open the complete 3D anatomical specimen laboratory"}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#B8BFC9]">
                {isID
                  ? "Akses 78 struktur terverifikasi pada 11 sistem tubuh, bidang potong sagital-koronal-aksial, tur terpandu, dan rujukan TA98 untuk model Pria serta Wanita VH_F."
                  : "Access 78 verified structures across 11 body systems, real-time sagittal-coronal-axial clipping planes, guided tours, and TA98 nomenclature for Male and Female VH_F."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/explorer"
                className="inline-flex items-center gap-2 rounded-md bg-[#0F5257] px-5 py-2.5 text-sm font-semibold text-[#F7F6F2] hover:bg-[#146B72] transition-colors"
              >
                <span>{isID ? "Buka Penjelajah 3D" : "Launch 3D Explorer"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-[#F7F6F2] hover:border-white/40 hover:bg-white/10 transition-colors"
              >
                <span>{isID ? "Referensi & Manifest" : "References & Manifest"}</span>
              </Link>
            </div>
          </div>
        </PageContainer>
      </section>
    </main>
  );
}
