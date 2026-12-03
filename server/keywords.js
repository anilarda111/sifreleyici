// 440+ özgün Türkçe Anahtar Kelime havuzu (ŞİFRELEYİCİ kutu oyunu için)
// Kural kitabındaki örnek kelimeler dahil, çağrışım gücü yüksek somut ve soyut kavramlar.

const RAW_KEYWORDS = [
  // Kural kitabındaki örnek kelimeler
  'KAHVE', 'KÖPRÜ', 'PİYANO', 'ÇÖL', 'GEMİ', 'GÜNEŞ', 'KÜTÜPHANE', 'ASLAN',
  'AKREP', 'LANETLİ', 'YÜZ',

  // Doğa ve Coğrafya
  'VOLKAN', 'OKYANUS', 'BUZUL', 'ŞELALE', 'MAĞARA', 'ORMAN', 'ADA', 'DAĞ',
  'VADİ', 'NEHİR', 'GÖL', 'BATAKLIK', 'YAYLA', 'KRATER', 'KANYON', 'SAHİL',
  'DALGA', 'FIRTINA', 'ŞİMŞEK', 'GÖKKUŞAĞI', 'SİS', 'ÇIĞ', 'DEPREM', 'TUFAN',
  'RÜZGAR', 'KASIRGA', 'BULUT', 'YAĞMUR', 'KAR', 'DOLU', 'AY', 'YILDIZ',
  'GEZEGEN', 'KUYRUKLUYILDIZ', 'TUTULMA', 'GALAKSİ', 'UFUK', 'GÜNDOĞUMU', 'GECE', 'MEVSİM',
  'İLKBAHAR', 'SONBAHAR', 'KIŞ', 'YAZ', 'TOPRAK', 'KAYA', 'KUM', 'ÇAMUR',
  'ATEŞ', 'KÜL', 'DUMAN', 'ALEV', 'KIVILCIM', 'BUHAR', 'KRİSTAL', 'ELMAS',
  'ALTIN', 'GÜMÜŞ', 'DEMİR', 'BAKIR', 'MERMER', 'KEHRİBAR', 'İNCİ', 'ZÜMRÜT',
  'YAKUT', 'SAFİR', 'KÖMÜR', 'PETROL', 'TUZ', 'FOSİL',

  // Hayvanlar ve Bitkiler
  'KARTAL', 'BAYKUŞ', 'PENGUEN', 'FLAMİNGO', 'PAPAĞAN', 'KUĞU', 'TAVUSKUŞU', 'GÜVERCİN',
  'KARGA', 'ŞAHİN', 'YARASA', 'YUNUS', 'BALİNA', 'KÖPEKBALIĞI', 'AHTAPOT', 'DENİZANASI',
  'KAPLUMBAĞA', 'TİMSAH', 'BUKALEMUN', 'KOBRA', 'KURBAĞA', 'KELEBEK', 'ARI', 'KARINCA',
  'ÖRÜMCEK', 'ATEŞBÖCEĞİ', 'CİRCİRBÖCEĞİ', 'FİL', 'ZÜRAFA', 'ZEBRA', 'KAPLAN', 'PANTER',
  'KURT', 'TİLKİ', 'AYI', 'PANDA', 'KANGURU', 'KOALA', 'DEVE', 'GÜVERTE',
  'AT', 'GEYİK', 'KİRPİ', 'SİNCAP', 'KUNDUZ', 'FOK', 'MAYMUN', 'GORİL',
  'KEDİ', 'KÖPEK', 'HOROZ', 'KOYUN', 'İNEK', 'EJDERHA', 'ANKA', 'TEKBOYNUZ',
  'KAKTÜS', 'ORKİDE', 'GÜL', 'LALE', 'PAPATYA', 'AYÇİÇEĞİ', 'NİLÜFER', 'BAMBU',
  'PALMİYE', 'ÇINAR', 'ZEYTİN', 'SARMAŞIK', 'YOSUN', 'MANTAR', 'TOHUM', 'KÖK',

  // Yiyecek ve İçecek
  'EKMEK', 'PEYNİR', 'BAL', 'ÇİKOLATA', 'DONDURMA', 'PASTA', 'BAKLAVA', 'SİMİT',
  'BÖREK', 'PİZZA', 'MAKARNA', 'ÇORBA', 'SALATA', 'KEBAP', 'SUSHI', 'HAMBURGER',
  'PATATES', 'DOMATES', 'BİBER', 'SOĞAN', 'SARIMSAK', 'LİMON', 'PORTAKAL', 'ELMA',
  'NAR', 'İNCİR', 'ÜZÜM', 'ÇİLEK', 'KİRAZ', 'KARPUZ', 'KAVUN', 'MUZ',
  'HİNDİSTANCEVİZİ', 'CEVİZ', 'FINDIK', 'BADEM', 'ÇAY', 'SÜT', 'ŞARAP', 'LİMONATA',
  'ŞERBET', 'BOZA', 'BAHARAT', 'TARÇIN', 'VANİLYA', 'KARABİBER', 'ŞEKER', 'SİRKE',

  // Mekanlar ve Yapılar
  'KALE', 'SARAY', 'KULE', 'PİRAMİT', 'TAPINAK', 'CAMİ', 'KİLİSE', 'MÜZE',
  'TİYATRO', 'SİNEMA', 'STADYUM', 'SİRK', 'LUNAPARK', 'OTEL', 'HASTANE', 'OKUL',
  'ÜNİVERSİTE', 'FABRİKA', 'LİMAN', 'HAVALİMANI', 'İSTASYON', 'METRO', 'TÜNEL', 'BARAJ',
  'FENER', 'DEĞİRMEN', 'ÇİFTLİK', 'SERA', 'PAZAR', 'ÇARŞI', 'FIRIN', 'ECZANE',
  'BERBER', 'ATÖLYE', 'LABORATUVAR', 'GÖZLEMEVİ', 'HAPİSHANE', 'MAHKEME', 'BANKA', 'BALKON',
  'TERAS', 'BODRUM', 'TAVANARASI', 'BAHÇE', 'AVLU', 'MEYDAN', 'BULVAR', 'SOKAK',
  'ÇIKMAZ', 'MEZARLIK', 'HARABE', 'SIĞINAK', 'ÇADIR', 'İGLO', 'KULÜBE', 'GÖKDELEN',

  // Eşyalar ve Teknoloji
  'PUSULA', 'DÜRBÜN', 'MİKROSKOP', 'TELESKOP', 'AYNA', 'KUMSAATİ', 'SAAT', 'TAKVİM',
  'ANAHTAR', 'KİLİT', 'KASA', 'SANDIK', 'BAVUL', 'ŞEMSİYE', 'GÖZLÜK', 'MASKE',
  'TAÇ', 'YÜZÜK', 'KOLYE', 'BİLEZİK', 'ZİNCİR', 'HALAT', 'ÇAPA', 'YELKEN',
  'KÜREK', 'DÜMEN', 'TEKERLEK', 'PEDAL', 'MOTOR', 'PİL', 'MIKNATIS', 'AMPUL',
  'MUM', 'MEŞALE', 'KİBRİT', 'ÇAKMAK', 'MAKAS', 'İĞNE', 'İPLİK', 'DÜĞME',
  'FERMUAR', 'ÇEKİÇ', 'TESTERE', 'ÇİVİ', 'VİDA', 'MERDİVEN', 'FIRÇA', 'PALET',
  'TUVAL', 'KALEM', 'SİLGİ', 'DEFTER', 'ZARF', 'PUL', 'MÜHÜR', 'HARİTA',
  'KÜRE', 'KİTAP', 'GAZETE', 'DERGİ', 'ALBÜM', 'KAMERA', 'MİKROFON', 'HOPARLÖR',
  'KULAKLIK', 'RADYO', 'TELEVİZYON', 'TELEFON', 'BİLGİSAYAR', 'KLAVYE', 'EKRAN', 'ROBOT',
  'DRONE', 'UYDU', 'ROKET', 'LAZER', 'RADAR', 'ANTEN', 'KABLO', 'PRİZ',

  // Ulaşım
  'TREN', 'UÇAK', 'HELİKOPTER', 'BALON', 'ZEPLİN', 'DENİZALTI', 'YAT', 'KANO',
  'SAL', 'FERİBOT', 'TRAMVAY', 'OTOBÜS', 'TAKSİ', 'KAMYON', 'TRAKTÖR', 'AMBULANS',
  'İTFAİYE', 'BİSİKLET', 'MOTOSİKLET', 'KAYKAY', 'PATEN', 'KIZAK', 'TELEFERİK', 'ASANSÖR',
  'PARAŞÜT', 'KARAVAN', 'FAYTON',

  // Sanat, Müzik ve Kültür
  'KEMAN', 'GİTAR', 'DAVUL', 'FLÜT', 'SAKSAPHON', 'ARP', 'BAĞLAMA', 'NEY',
  'TROMPET', 'AKORDEON', 'ORKESTRA', 'KORO', 'OPERA', 'BALE', 'TANGO', 'VALS',
  'SENFONİ', 'NOTA', 'RİTİM', 'MELODİ', 'KONSER', 'SAHNE', 'PERDE', 'DEKOR',
  'KOSTÜM', 'HEYKEL', 'MOZAİK', 'FOTOGRAF', 'KARİKATÜR', 'ROMAN', 'ŞİİR', 'MASAL',
  'EFSANE', 'DESTAN', 'TİYATROCU', 'PALYAÇO', 'SİHİRBAZ', 'KUKLA', 'GÖLGEOYUNU', 'ORİGAMİ',
  'SERAMİK', 'HALI', 'KİLİM', 'VİTRAJ', 'GRAFFİTİ', 'DÖVME',

  // Spor ve Oyun
  'FUTBOL', 'BASKETBOL', 'TENİS', 'VOLEYBOL', 'YÜZME', 'BOKS', 'GÜREŞ', 'ESKRİM',
  'OKÇULUK', 'GOLF', 'BOVLİNG', 'BİLARDO', 'SATRANÇ', 'TAVLA', 'DOMİNO', 'ZAR',
  'KART', 'YAPBOZ', 'UÇURTMA', 'TOPAÇ', 'SALINCAK', 'KAYDIRAK', 'TRAMBOLİN', 'MARATON',
  'OLİMPİYAT', 'MADALYA', 'KUPA', 'HAKEM', 'DÜDÜK', 'KALE', 'POTA', 'RAKET',
  'KASK', 'ELDİVEN', 'DALIŞ', 'SÖRF', 'KAYAK', 'TIRMANIŞ', 'KAMP',

  // Meslekler ve Karakterler
  'KAPTAN', 'PİLOT', 'ASTRONOT', 'DEDEKTİF', 'CASUS', 'KORSAN', 'ŞÖVALYE', 'SAMURAY',
  'NİNJA', 'VİKİNG', 'FİRAVUN', 'SULTAN', 'KRALİÇE', 'PRENS', 'BÜYÜCÜ', 'CADI',
  'VAMPİR', 'HAYALET', 'ZOMBİ', 'DEV', 'CÜCE', 'PERİ', 'DENİZKIZI', 'KAHRAMAN',
  'DOKTOR', 'CERRAH', 'MİMAR', 'MÜHENDİS', 'AVUKAT', 'YARGIÇ', 'ÖĞRETMEN', 'PROFESÖR',
  'BİLİMADAMI', 'RESSAM', 'YAZAR', 'GAZETECİ', 'AŞÇI', 'GARSON', 'TERZİ', 'DEMİRCİ',
  'MARANGOZ', 'BAHÇIVAN', 'ÇOBAN', 'BALIKÇI', 'MADENCİ', 'İTFAİYECİ', 'POLİS', 'ASKER',

  // Giyim ve Moda
  'ŞAPKA', 'BERE', 'ATKI', 'PALTO', 'CEKET', 'GÖMLEK', 'KRAVAT', 'PAPYON',
  'YELEK', 'KAZAK', 'PANTOLON', 'ETEK', 'ELBİSE', 'PİJAMA', 'BORNOZ', 'ÇİZME',
  'TERLİK', 'TOPUKLU', 'KEMER', 'ÇANTA', 'CÜZDAN', 'MENDİL', 'İPEK', 'KADİFE',
  'YÜN', 'PAMUK', 'DERİ', 'KOT',

  // Ev ve Günlük Yaşam
  'KOLTUK', 'MASA', 'SANDALYE', 'YATAK', 'YASTIK', 'YORGAN', 'BATTANİYE', 'DOLAP',
  'RAF', 'ÇEKMECE', 'ŞÖMİNE', 'SOBA', 'KLİMA', 'VANTİLATÖR', 'PERDE', 'PANJUR',
  'AVİZE', 'ABAJUR', 'VAZO', 'ÇERÇEVE', 'TABAK', 'BARDAK', 'FİNCAN', 'ÇAYDANLIK',
  'TENCERE', 'TAVA', 'BIÇAK', 'ÇATAL', 'KAŞIK', 'SÜPÜRGE', 'KOVA', 'SABUN',
  'HAVLU', 'TARAK', 'PARFÜM', 'RUJ', 'OJE', 'KREM', 'YARABANDI', 'TERMOMETRE',

  // Soyut Kavramlar, Bilim ve Gizem
  'ZAMAN', 'RÜYA', 'KABUS', 'GÖLGE', 'YANKI', 'SESSİZLİK', 'SIR', 'GİZEM',
  'BİLMECE', 'LABİRENT', 'TUZAK', 'ŞİFRE', 'PAROLA', 'İMZA', 'PARMAKİZİ', 'İPUCU',
  'KANIT', 'YALAN', 'GERÇEK', 'ADALET', 'ÖZGÜRLÜK', 'BARIŞ', 'SAVAŞ', 'ZAFER',
  'YENİLGİ', 'ŞANS', 'KADER', 'MUCİZE', 'UMUT', 'KORKU', 'CESARET', 'ÖFKE',
  'NEŞE', 'HÜZÜN', 'AŞK', 'DOSTLUK', 'İHANET', 'KISKANÇLIK', 'GURUR', 'MERAK',
  'HAFIZA', 'UNUTKANLIK', 'ZEKA', 'YARATICILIK', 'DENGE', 'KAOS', 'UYUM', 'ZITLIK',
  'SINIR', 'SONSUZLUK', 'BOŞLUK', 'YERÇEKİMİ', 'ATOM', 'MOLEKÜL', 'ENERJİ', 'FREKANS',
  'VİRÜS', 'AŞI', 'GEN', 'HÜCRE', 'BEYİN', 'KALP', 'İSKELET', 'NABIZ',
  'NEFES', 'GÖZYAŞI', 'KAHKAHA', 'FISILTI', 'ÇIĞLIK', 'ALKİŞ', 'SELAM', 'VEDA',
  'DÜĞÜN', 'BAYRAM', 'KARNAVAL', 'FESTİVAL', 'YILBAŞI', 'DOĞUMGÜNÜ', 'HEDİYE', 'SÜRPRİZ',
  'DİLEK', 'FAL', 'BURÇ', 'TILSIM', 'NAZAR', 'PİYANGO', 'BAHİS', 'MİRAS',
  'HAZİNE', 'DEFİNE', 'ANTİKA', 'KOLEKSİYON', 'MÜZAYEDE', 'REKOR', 'MODA', 'TREND',
];

// Tekrarları temizle ve benzersiz havuz oluştur
export const KEYWORDS = Array.from(new Set(RAW_KEYWORDS.map((w) => w.trim().toLocaleUpperCase('tr-TR'))));

export function normalizeTurkish(str) {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR');
}
