package database

import (
	"encoding/json"

	"anatomy-atlas/backend/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type translationSeed struct {
	EntityType  string
	EntitySlug  string
	Language    string
	Title       string
	Description string
	Body        map[string]string
}

func SeedPhase44Translations(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		return seedPhase44TranslationsTx(tx)
	})
}

func seedPhase44TranslationsTx(tx *gorm.DB) error {
	seeds := phase44IndonesianTranslations()
	for _, s := range seeds {
		bodyJSON := ""
		if len(s.Body) > 0 {
			if raw, err := json.Marshal(s.Body); err == nil {
				bodyJSON = string(raw)
			}
		}
		row := models.ContentTranslation{
			EntityType:  s.EntityType,
			EntitySlug:  s.EntitySlug,
			Language:    s.Language,
			Title:       s.Title,
			Description: s.Description,
			BodyJSON:    bodyJSON,
		}
		if err := tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "entity_type"}, {Name: "entity_slug"}, {Name: "language"}},
			DoUpdates: clause.AssignmentColumns([]string{"title", "description", "body_json"}),
		}).Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}

func phase44IndonesianTranslations() []translationSeed {
	return []translationSeed{
		// 11 Body Systems (Indonesian; Latin names preserved untouched on BodySystem.LatinName)
		{EntityType: "body_system", EntitySlug: "skeletal", Language: "id", Title: "Sistem Rangka", Description: "Kerangka tulang dan tulang rawan yang menopang tubuh, melindungi organ vital, menjadi tuas gerak, menyimpan mineral, dan membentuk sel darah."},
		{EntityType: "body_system", EntitySlug: "muscular", Language: "id", Title: "Sistem Otot", Description: "Kelompok otot rangka kontraktil yang menghasilkan torsi sendi, menjaga postur tubuh, menstabilkan persendian, dan menghasilkan panas."},
		{EntityType: "body_system", EntitySlug: "cardiovascular", Language: "id", Title: "Sistem Kardiovaskular", Description: "Jantung sebagai pompa otot utama dan jaringan pembuluh darah yang mengalirkan darah beroksigen, nutrisi, hormon, serta zat sisa metabolisme."},
		{EntityType: "body_system", EntitySlug: "nervous", Language: "id", Title: "Sistem Saraf", Description: "Jaringan saraf pusat dan tepi yang mengoordinasikan persepsi sensorik, kognisi, kendali motorik, dan regulasi otonom."},
		{EntityType: "body_system", EntitySlug: "respiratory", Language: "id", Title: "Sistem Pernapasan", Description: "Saluran napas penghantar dan alveoli paru yang memediasi ventilasi, pertukaran gas eksternal, keseimbangan asam-basa, serta fonasi."},
		{EntityType: "body_system", EntitySlug: "digestive", Language: "id", Title: "Sistem Pencernaan", Description: "Saluran cerna dan kelenjar aksesori yang menjalankan pencernaan mekanik-kimiawi, penyerapan nutrisi, detoksifikasi, serta eliminasi."},
		{EntityType: "body_system", EntitySlug: "urinary", Language: "id", Title: "Sistem Urinaria", Description: "Ginjal, ureter, dan kandung kemih yang menyaring plasma darah, menjaga keseimbangan cairan-elektrolit, dan mengekskresikan sisa nitrogen."},
		{EntityType: "body_system", EntitySlug: "endocrine", Language: "id", Title: "Sistem Endokrin", Description: "Kelenjar tanpa saluran dan pusat neuroendokrin yang menyekresikan hormon ke aliran darah untuk mengatur metabolisme, pertumbuhan, dan ritme sirkadian."},
		{EntityType: "body_system", EntitySlug: "lymphatic", Language: "id", Title: "Sistem Limfatik & Imun", Description: "Organ limfoid dan pembuluh limfe yang mengembalikan cairan interstisial serta menjalankan pertahanan imun tubuh."},
		{EntityType: "body_system", EntitySlug: "integumentary", Language: "id", Title: "Sistem Integumen", Description: "Kulit dan struktur pelengkapnya yang membentuk sawar pelindung, mengatur suhu tubuh, serta menerima rangsang sentuhan."},
		{EntityType: "body_system", EntitySlug: "reproductive", Language: "id", Title: "Sistem Reproduksi", Description: "Organ reproduksi pria dan wanita yang berperan dalam gametogenesis, sekresi hormon seks, serta fungsi reproduksi."},

		// 4 Learning Paths
		{EntityType: "learning_path", EntitySlug: "musculoskeletal-foundations", Language: "id", Title: "Dasar Sistem Muskuloskeletal", Description: "Pelajari arsitektur rangka aksial dan apendikular beserta pasangan otot penggerak utama melalui inspeksi anatomi 3D."},
		{EntityType: "learning_path", EntitySlug: "cardiopulmonary-essentials", Language: "id", Title: "Esensial Kardiopulmoner", Description: "Telusuri saluran napas, paru-paru, jantung, dan sirkulasi pembuluh besar di dalam rongga toraks."},
		{EntityType: "learning_path", EntitySlug: "visceral-organs-metabolism", Language: "id", Title: "Organ Viseral & Metabolisme", Description: "Pahami hubungan topografis saluran cerna, hati, pankreas, limpa, serta sistem urinaria di rongga abdomen dan retroperitoneum."},
		{EntityType: "learning_path", EntitySlug: "neuroanatomy-core", Language: "id", Title: "Inti Neuroanatomi", Description: "Eksplorasi perlindungan tulang tengkorak terhadap otak, konektivitas hemisfer, serta jalur saraf pusat."},

		// 4 Assessments
		{EntityType: "assessment", EntitySlug: "musculoskeletal-foundations-check", Language: "id", Title: "Evaluasi Dasar Muskuloskeletal", Description: "Uji penguasaan tulang aksial-apendikular, otot penggerak sendi, dan identifikasi struktur 3D."},
		{EntityType: "assessment", EntitySlug: "cardiopulmonary-essentials-check", Language: "id", Title: "Evaluasi Esensial Kardiopulmoner", Description: "Evaluasi anatomi jantung, trakea, paru-paru, dan hubungan topografis mediastinum."},
		{EntityType: "assessment", EntitySlug: "visceral-organs-metabolism-check", Language: "id", Title: "Evaluasi Organ Viseral & Metabolisme", Description: "Uji pemahaman anatomi hati, lambung, pankreas, limpa, ginjal, dan kandung kemih."},
		{EntityType: "assessment", EntitySlug: "neuroanatomy-core-check", Language: "id", Title: "Evaluasi Inti Neuroanatomi", Description: "Periksa penguasaan hubungan neurokranium, otak, dan persarafan tepi utama."},

		// 4 Flashcard Decks
		{EntityType: "flashcard_deck", EntitySlug: "musculoskeletal-flashcards", Language: "id", Title: "Kartu Hafalan Muskuloskeletal", Description: "Latihan pengulangan berkala untuk tulang utama, sendi, dan otot rangka."},
		{EntityType: "flashcard_deck", EntitySlug: "cardiopulmonary-flashcards", Language: "id", Title: "Kartu Hafalan Kardiopulmoner", Description: "Latihan cepat untuk anatomi jantung, saluran napas, dan paru-paru."},
		{EntityType: "flashcard_deck", EntitySlug: "visceral-organs-flashcards", Language: "id", Title: "Kartu Hafalan Organ Viseral", Description: "Kuasai organ pencernaan, urinaria, dan limfatik dengan jadwal ulasan adaptif."},
		{EntityType: "flashcard_deck", EntitySlug: "neuroanatomy-flashcards", Language: "id", Title: "Kartu Hafalan Neuroanatomi", Description: "Perkuat ingatan struktur sistem saraf pusat dan perlindungan kranial."},

		// 62 Verified Anatomical Structures (Indonesian common names + key fields; Latin & TA98 preserved)
		{EntityType: "structure", EntitySlug: "skull", Language: "id", Title: "Tengkorak", Description: "Kerangka tulang kepala yang melindungi otak dan membentuk struktur wajah."},
		{EntityType: "structure", EntitySlug: "cervical-spine", Language: "id", Title: "Tulang Belakang Leher (Servikal)", Description: "Tujuh ruas vertebra leher (C1–C7) yang menopang tengkorak dan memungkinkan rotasi kepala."},
		{EntityType: "structure", EntitySlug: "thoracic-spine", Language: "id", Title: "Tulang Belakang Dada (Torakal)", Description: "Dua belas ruas vertebra torakal (T1–T12) yang bersendi dengan tulang rusuk membentuk dinding posterior toraks."},
		{EntityType: "structure", EntitySlug: "lumbar-spine", Language: "id", Title: "Tulang Belakang Pinggang (Lumbal)", Description: "Lima ruas vertebra lumbal besar (L1–L5) yang menopang beban tubuh bagian atas."},
		{EntityType: "structure", EntitySlug: "sternum", Language: "id", Title: "Tulang Dada (Sternum)", Description: "Tulang pipih vertikal di garis tengah dada anterior yang menghubungkan tulang rusuk melalui tulang rawan kosta."},
		{EntityType: "structure", EntitySlug: "rib-cage", Language: "id", Title: "Rongga Rusuk (Sangkar Toraks)", Description: "Dua belas pasang tulang rusuk melengkung yang melindungi jantung, paru-paru, dan pembuluh darah besar."},
		{EntityType: "structure", EntitySlug: "clavicle", Language: "id", Title: "Tulang Selangka (Klavikula)", Description: "Tulang berbentuk huruf S yang menjadi satu-satunya penghubung tulang antara lengan atas dan rangka aksial."},
		{EntityType: "structure", EntitySlug: "humerus", Language: "id", Title: "Tulang Lengan Atas (Humerus)", Description: "Tulang panjang lengan atas yang bersendi dengan skapula di bahu serta radius dan ulna di siku."},
		{EntityType: "structure", EntitySlug: "radius-ulna", Language: "id", Title: "Tulang Lengan Bawah (Radius & Ulna)", Description: "Sepasang tulang lengan bawah yang memungkinkan pronasi dan supinasi tangan."},
		{EntityType: "structure", EntitySlug: "pelvis", Language: "id", Title: "Tulang Panggul (Pelvis)", Description: "Cincin tulang panggul yang menyalurkan beban tulang belakang ke kedua tulang paha."},
		{EntityType: "structure", EntitySlug: "femur", Language: "id", Title: "Tulang Paha (Femur)", Description: "Tulang terpanjang dan terkuat pada tubuh manusia yang menyalurkan beban dari panggul ke lutut."},
		{EntityType: "structure", EntitySlug: "tibia-fibula", Language: "id", Title: "Tulang Betis & Kering (Tibia & Fibula)", Description: "Tulang kering penopang beban utama dan tulang betis lateral penstabil pergelangan kaki."},
		{EntityType: "structure", EntitySlug: "scapula", Language: "id", Title: "Tulang Belikat (Skapula)", Description: "Tulang segitiga pipih di punggung atas yang membentuk sendi bahu bersama humerus dan klavikula."},
		{EntityType: "structure", EntitySlug: "patella", Language: "id", Title: "Tempurung Lutut (Patela)", Description: "Tulang sesamoid terbesar yang melindungi sendi lutut dan meningkatkan daya ungkit otot kuadrisep."},
		{EntityType: "structure", EntitySlug: "sacrum", Language: "id", Title: "Tulang Kelangkang (Sakrum)", Description: "Tulang segitiga hasil penyatuan lima vertebra sakral yang menghubungkan tulang belakang dengan panggul."},
		{EntityType: "structure", EntitySlug: "mandible", Language: "id", Title: "Tulang Rahang Bawah (Mandibula)", Description: "Satu-satunya tulang tengkorak yang dapat bergerak bebas pada sendi temporomandibular untuk mengunyah."},
		{EntityType: "structure", EntitySlug: "hand-bones", Language: "id", Title: "Tulang Tangan (Karpal, Metakarpal & Falang)", Description: "Rangkaian 27 tulang per tangan yang memungkinkan genggaman presisi dan ketangkasan jari."},
		{EntityType: "structure", EntitySlug: "foot-bones", Language: "id", Title: "Tulang Kaki (Tarsal, Metatarsal & Falang)", Description: "Lengkungan tulang kaki yang meredam benturan dan menopang dorongan saat berjalan."},
		{EntityType: "structure", EntitySlug: "pectoralis-major", Language: "id", Title: "Otot Dada Besar (Pektoralis Mayor)", Description: "Otot kipas besar di dinding dada anterior yang mengadduksi dan memutar bahu ke dalam."},
		{EntityType: "structure", EntitySlug: "deltoid", Language: "id", Title: "Otot Bahu (Deltoid)", Description: "Otot berkontur segitiga yang menyelubungi bahu dan menjadi penggerak utama abduksi lengan."},
		{EntityType: "structure", EntitySlug: "biceps-brachii", Language: "id", Title: "Otot Bisep Lengan (Bisep Brakii)", Description: "Otot berkepala dua di kompartemen anterior lengan atas untuk supinasi lengan bawah dan fleksi siku."},
		{EntityType: "structure", EntitySlug: "triceps-brachii", Language: "id", Title: "Otot Trisep Lengan (Trisep Brakii)", Description: "Otot berkepala tiga di lengan atas posterior yang menjadi ekstensor utama sendi siku."},
		{EntityType: "structure", EntitySlug: "rectus-abdominis", Language: "id", Title: "Otot Perut Lurus (Rektus Abdominis)", Description: "Otot berpasangan di dinding perut anterior yang memfleksikan batang tubuh dan menstabilkan panggul."},
		{EntityType: "structure", EntitySlug: "external-oblique", Language: "id", Title: "Otot Perut Serong Luar (Oblikus Eksternus)", Description: "Otot dinding perut lateral superfisial yang berperan dalam rotasi batang tubuh dan kompresi abdomen."},
		{EntityType: "structure", EntitySlug: "trapezius", Language: "id", Title: "Otot Trapezius", Description: "Otot superfisial lebar di leher dan punggung atas yang mengangkat, menarik, dan memutar tulang belikat."},
		{EntityType: "structure", EntitySlug: "latissimus-dorsi", Language: "id", Title: "Otot Punggung Lebar (Latisimus Dorsi)", Description: "Otot lebar punggung bawah yang mengekstensikan, mengadduksi, dan memutar lengan ke medial."},
		{EntityType: "structure", EntitySlug: "gluteus-maximus", Language: "id", Title: "Otot Bokong Besar (Gluteus Maksimus)", Description: "Otot panggul terbesar yang menghasilkan ekstensi pinggul kuat saat berdiri dan memanjat."},
		{EntityType: "structure", EntitySlug: "quadriceps-femoris", Language: "id", Title: "Otot Paha Depan (Kuadrisep Femoris)", Description: "Kelompok empat otot paha anterior yang menjadi ekstensor utama sendi lutut."},
		{EntityType: "structure", EntitySlug: "gastrocnemius", Language: "id", Title: "Otot Betis Superfisial (Gastroknemius)", Description: "Otot berkepala dua di betis belakang yang melakukan plantarfleksi pergelangan kaki dan fleksi lutut."},
		{EntityType: "structure", EntitySlug: "diaphragm", Language: "id", Title: "Diafragma", Description: "Otot berbentuk kubah yang memisahkan rongga dada dan perut serta menjadi otot utama inspirasi."},
		{EntityType: "structure", EntitySlug: "sternocleidomastoid", Language: "id", Title: "Otot Sternokleidomastoideus", Description: "Otot leher diagonal yang memutar kepala ke sisi berlawanan dan memfleksikan leher."},
		{EntityType: "structure", EntitySlug: "hamstrings", Language: "id", Title: "Otot Paha Belakang (Hamstring)", Description: "Kelompok otot paha posterior yang mengekstensikan pinggul dan memfleksikan lutut."},
		{EntityType: "structure", EntitySlug: "soleus", Language: "id", Title: "Otot Betis Dalam (Soleus)", Description: "Otot betis dalam di bawah gastroknemius yang menjaga postur berdiri melalui plantarfleksi berkelanjutan."},
		{EntityType: "structure", EntitySlug: "heart", Language: "id", Title: "Jantung", Description: "Organ pompa otot beruang empat di mediastinum tengah yang mengalirkan darah ke sirkulasi paru dan sistemik."},
		{EntityType: "structure", EntitySlug: "aorta", Language: "id", Title: "Aorta", Description: "Arteri sistemik terbesar yang menerima darah beroksigen dari ventrikel kiri untuk didistribusikan ke seluruh tubuh."},
		{EntityType: "structure", EntitySlug: "superior-vena-cava", Language: "id", Title: "Vena Kava Superior", Description: "Vena besar yang mengembalikan darah miskin oksigen dari kepala, leher, dan ekstremitas atas ke atrium kanan."},
		{EntityType: "structure", EntitySlug: "inferior-vena-cava", Language: "id", Title: "Vena Kava Inferior", Description: "Vena besar retroperitoneal yang mengalirkan darah balik dari tubuh bagian bawah menuju atrium kanan."},
		{EntityType: "structure", EntitySlug: "pulmonary-artery", Language: "id", Title: "Arteri Pulmonalis", Description: "Pembuluh darah yang membawa darah terdeoksigenasi dari ventrikel kanan menuju kedua paru-paru."},
		{EntityType: "structure", EntitySlug: "pulmonary-veins", Language: "id", Title: "Vena Pulmonalis", Description: "Empat pembuluh vena yang mengembalikan darah kaya oksigen dari paru-paru ke atrium kiri jantung."},
		{EntityType: "structure", EntitySlug: "carotid-arteries", Language: "id", Title: "Arteri Karotis Komunis", Description: "Sepasang arteri leher utama di dalam selubung karotis yang memasok darah beroksigen ke otak, wajah, dan leher."},
		{EntityType: "structure", EntitySlug: "internal-jugular-veins", Language: "id", Title: "Vena Jugularis Interna", Description: "Sepasang vena leher dalam yang mengalirkan darah balik dari rongga tengkorak, wajah, dan struktur leher dalam."},
		{EntityType: "structure", EntitySlug: "subclavian-vessels", Language: "id", Title: "Pembuluh Subklavia", Description: "Sepasang arteri dan vena subklavia yang memasok dan mengalirkan darah ekstremitas atas serta sirkulasi serebral posterior."},
		{EntityType: "structure", EntitySlug: "renal-arteries", Language: "id", Title: "Arteri Renalis", Description: "Cabang lateral berpasangan dari aorta abdominalis yang menyalurkan sekitar 20% curah jantung ke kedua ginjal."},
		{EntityType: "structure", EntitySlug: "iliac-vessels", Language: "id", Title: "Pembuluh Iliaka Komunis", Description: "Percabangan terminal aorta abdominalis beserta vena iliaka komunis yang memasok organ panggul dan tungkai bawah."},
		{EntityType: "structure", EntitySlug: "thalamus", Language: "id", Title: "Talamus", Description: "Sepasang nukleus substansia grisea diensefalon yang menjadi stasiun relai utama sinyal sensorik dan motorik menuju korteks serebri."},
		{EntityType: "structure", EntitySlug: "hippocampus", Language: "id", Title: "Hipokampus", Description: "Struktur limbik di lobus temporal medial yang mengonsolidasi memori jangka pendek menjadi memori jangka panjang dan navigasi spasial."},
		{EntityType: "structure", EntitySlug: "optic-nerves", Language: "id", Title: "Saraf Optik & Kiasma Optikum", Description: "Jalur saraf kranial II yang menghantarkan impuls visual retina melalui kiasma optikum menuju korteks penglihatan."},
		{EntityType: "structure", EntitySlug: "duodenum", Language: "id", Title: "Duodenum (Usus Dua Belas Jari)", Description: "Segmen proksimal berbentuk C dari usus halus yang menetralkan kimus lambung bersama empedu dan enzim pankreas."},
		{EntityType: "structure", EntitySlug: "biceps-femoris", Language: "id", Title: "Otot Bisep Femoris", Description: "Otot hamstring lateral berkepala dua di paha posterior yang memfleksikan lutut dan mengekstensikan pinggul."},
		{EntityType: "structure", EntitySlug: "carotid-artery", Language: "id", Title: "Arteri Karotis Komunis", Description: "Arteri utama leher yang memasok darah beroksigen ke kepala, wajah, dan otak."},
		{EntityType: "structure", EntitySlug: "internal-jugular-vein", Language: "id", Title: "Vena Jugularis Interna", Description: "Vena utama leher yang mengalirkan darah balik dari rongga tengkorak dan wajah."},
		{EntityType: "structure", EntitySlug: "subclavian-artery", Language: "id", Title: "Arteri Subklavia", Description: "Arteri utama yang memasok darah ke ekstremitas atas serta memberi cabang vertebral ke otak posterior."},
		{EntityType: "structure", EntitySlug: "brachiocephalic-trunk", Language: "id", Title: "Trunkus Brakiosefalika", Description: "Cabang pertama arkus aorta yang bercabang menjadi arteri karotis komunis kanan dan subklavia kanan."},
		{EntityType: "structure", EntitySlug: "femoral-artery", Language: "id", Title: "Arteri Femoralis", Description: "Arteri utama paha yang menyalurkan darah beroksigen ke ekstremitas bawah."},
		{EntityType: "structure", EntitySlug: "iliac-artery", Language: "id", Title: "Arteri Iliaka Komunis", Description: "Cabang terminal aorta abdominalis yang memasok darah ke organ panggul dan tungkai bawah."},
		{EntityType: "structure", EntitySlug: "brain", Language: "id", Title: "Otak (Ensefalon)", Description: "Pusat integrasi sistem saraf pusat yang mengatur kognisi, sensasi, gerak sadar, dan homeostasis."},
		{EntityType: "structure", EntitySlug: "spinal-cord", Language: "id", Title: "Sumsum Tulang Belakang (Medula Spinalis)", Description: "Jalur saraf silindris di dalam kanalis vertebralis yang menghantarkan sinyal antara otak dan tubuh serta mengatur refleks."},
		{EntityType: "structure", EntitySlug: "cerebellum", Language: "id", Title: "Otak Kecil (Serebelum)", Description: "Struktur fosa kranial posterior yang mengoordinasikan keseimbangan, ketepatan gerak, dan tonus otot."},
		{EntityType: "structure", EntitySlug: "brainstem", Language: "id", Title: "Batang Otak", Description: "Penghubung otak dan medula spinalis yang mengendalikan pusat vital pernapasan, denyut jantung, dan kesadaran."},
		{EntityType: "structure", EntitySlug: "corpus-callosum", Language: "id", Title: "Korpus Kalosum", Description: "Berkas serabut putih komisura terbesar yang menyinkronkan informasi antara hemisfer otak kiri dan kanan."},
		{EntityType: "structure", EntitySlug: "sciatic-nerve", Language: "id", Title: "Saraf Skias / Ischiadikus", Description: "Saraf perifer terbesar tubuh yang mempersarafi paha posterior, tungkai bawah, dan kaki."},
		{EntityType: "structure", EntitySlug: "trachea", Language: "id", Title: "Trakea (Batang Tenggorok)", Description: "Saluran udara berlapis cincin tulang rawan berbentuk C yang menghubungkan laring ke bronkus utama."},
		{EntityType: "structure", EntitySlug: "lungs", Language: "id", Title: "Paru-Paru", Description: "Sepasang organ spons di rongga toraks tempat berlangsungnya pertukaran oksigen dan karbon dioksida."},
		{EntityType: "structure", EntitySlug: "larynx", Language: "id", Title: "Laring (Kotak Suara)", Description: "Struktur tulang rawan di leher anterior yang melindungi saluran napas bawah dan menghasilkan suara."},
		{EntityType: "structure", EntitySlug: "bronchi", Language: "id", Title: "Bronkus Utama", Description: "Percabangan saluran napas dari karina trakea yang mengalirkan udara masuk ke paru kanan dan kiri."},
		{EntityType: "structure", EntitySlug: "liver", Language: "id", Title: "Hati (Hepar)", Description: "Organ kelenjar terbesar di kuadran kanan atas yang mengolah darah portal, memproduksi empedu, dan mendetoksifikasi zat."},
		{EntityType: "structure", EntitySlug: "stomach", Language: "id", Title: "Lambung (Gaster)", Description: "Organ pencernaan berongga di kuadran kiri atas yang mencerna makanan secara mekanik dan asam enzimatik."},
		{EntityType: "structure", EntitySlug: "pancreas", Language: "id", Title: "Pankreas", Description: "Kelenjar retroperitoneal dengan fungsi eksokrin (enzim cerna) dan endokrin (insulin serta glukagon)."},
		{EntityType: "structure", EntitySlug: "esophagus", Language: "id", Title: "Kerongkongan (Esofagus)", Description: "Saluran berotot yang mengalirkan bolus makanan dari faring menembus diafragma menuju lambung."},
		{EntityType: "structure", EntitySlug: "gallbladder", Language: "id", Title: "Kantung Empedu", Description: "Kantung kecil di bawah hati yang menyimpan dan memekatkan empedu untuk pencernaan lemak."},
		{EntityType: "structure", EntitySlug: "small-intestine", Language: "id", Title: "Usus Halus", Description: "Saluran cerna utama (duodenum, jejunum, ileum) tempat berlangsungnya sebagian besar penyerapan nutrisi."},
		{EntityType: "structure", EntitySlug: "colon", Language: "id", Title: "Usus Besar (Kolon)", Description: "Bingkai saluran cerna bagian akhir yang menyerap air dan elektrolit serta membentuk feses."},
		{EntityType: "structure", EntitySlug: "kidneys", Language: "id", Title: "Ginjal", Description: "Sepasang organ retroperitoneal yang menyaring darah, mengatur tekanan darah, dan memproduksi urine."},
		{EntityType: "structure", EntitySlug: "urinary-bladder", Language: "id", Title: "Kandung Kemih", Description: "Organ berotot di rongga panggul anterior yang menampung urine sementara sebelum miksi."},
		{EntityType: "structure", EntitySlug: "spleen", Language: "id", Title: "Limpa", Description: "Organ limfoid terbesar di kuadran kiri atas yang menyaring sel darah merah tua dan mendukung respons imun."},
		{EntityType: "structure", EntitySlug: "thymus", Language: "id", Title: "Timus", Description: "Organ limfoid primer di mediastinum superior tempat pematangan limfosit T."},
		{EntityType: "structure", EntitySlug: "hypothalamus", Language: "id", Title: "Hipotalamus", Description: "Pusat kontrol neuroendokrin di diensefalon ventral yang mengatur hipofisis, suhu tubuh, dan homeostasis."},
		{EntityType: "structure", EntitySlug: "pineal-gland", Language: "id", Title: "Kelenjar Pineal", Description: "Kelenjar endokrin kecil di epitalamus posterior yang menyekresikan melatonin untuk ritme tidur-bangun."},
	}
}
