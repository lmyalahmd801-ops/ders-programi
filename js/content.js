/* ============================================================
   content.js — resmî bağlantılar ve sabit bilgiler
   Senaryo tabloları ve müfredat js/ksdt.js içinde (otomatik üretilir).
   ============================================================ */

const KSDT_PAGE = "https://odsgm.meb.gov.tr/www/1donem-konu-soru-dagilim-tablolari-2026-2027/icerik/1724";
const OYSS = "https://maarifatlas.com/oyss/9-sinif";

// Ders sayfası -> sınav sayfası (örnek kâğıtlar ücretsiz hesapla açılır)
const ATLAS = {
  tde: `${OYSS}/turk-dili-ve-edebiyati/1-donem-2-yazili`,
  mat: `${OYSS}/matematik`,
  fiz: `${OYSS}/fizik/1-donem-2-yazili`,
  kim: `${OYSS}/kimya/1-donem-2-yazili`,
  bio: `${OYSS}/biyoloji/1-donem-2-yazili`,
  tar: `${OYSS}/tarih/1-donem-2-yazili`,
  cog: `${OYSS}/cografya/1-donem-2-yazili`,
  din: `${OYSS}/din-kulturu-ve-ahlak-bilgisi/1-donem-2-yazili`,
  ing: `${OYSS}/ingilizce/1-donem-2-yazili`,
};

const KSDT_PDF = {
  tde: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/edebiyat2.xlsx",
  mat: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/matematik2.xlsx",
  fiz: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/fizik2.xlsx",
  kim: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/kimya4.xlsx",
  bio: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/biyoloji3_4.xlsx",
  cog: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/cografya4.xlsx",
  tar: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/tarih3.xlsx",
  din: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/dkab_lise3.xlsx",
  ing: "https://cdn.eba.gov.tr/yardimcikaynaklar/2026/09/KSDT/ingilizce_lise2.xlsx",
};

export const OFFICIAL_LINKS = {};
for (const id of Object.keys(ATLAS)) {
  OFFICIAL_LINKS[id] = [
    { label: "Örnek kâğıtlar (Maarif Atlas, ücretsiz hesap)", url: ATLAS[id], ext: "maarifatlas.com" },
    { label: "Resmî konu soru dağılım tablosu (ÖDSGM, xlsx)", url: KSDT_PDF[id], ext: "meb.gov.tr" },
  ];
}

export const OFFICIAL_LINKS_GENERAL = [
  { label: "ÖDSGM 2026-2027 1. dönem tabloları", url: KSDT_PAGE, ext: "meb.gov.tr" },
  { label: "9. sınıf OYSS sınav takvimi ve örnekler", url: OYSS, ext: "maarifatlas.com" },
];

// Bilinen ülke geneli sınav tarihleri (Maarif Atlas / ÖDSGM takvimi)
export const OYSS_DATES = [
  { subjectId: "mat", title: "1. Dönem 2. Yazılı (Ülke Geneli)", date: "2027-01-06", note: "Matematik 1. dönem 2. yazılı ülke genelidir." },
];

// Yazılı sınav sistemi hakkında özet bilgi
export const EXAM_SYSTEM = [
  "Sınav 40 dakika sürer ve 100 puan üzerinden değerlendirilir; sorular açık uçlu/kısa cevaplıdır (çoktan seçmeli yoktur).",
  "Senaryoyu okulunun zümresi seçer. İki soruyu zümre yazar, kalanı Bakanlık soru havuzundan gelir; her sorunun puanını zümre belirler.",
  "Puanlamada doğru / kısmi doğru / yanlış dikkate alınır. Cevabını örnek çözümle karşılaştırıp kendini puanlayabilirsin.",
  "2. yazılı kapsamı dönemin başından itibaren işlenen konuları içerir; senaryoda hangi konudan kaç soru çıktığını bu sekmede görebilirsin.",
];

// ÖDSGM tablosu olmayan dersler için müfredat temaları (yaklaşık kapsam)
export const EXTRA_CURRICULUM = {
  gsm: [
    { unit: "Görsel Sanatlar · 1. Tema: Sanata Bakış", topics: ["Sanat dalları ile ilgili görsel kılavuz hazırlama", "Kendine mal etme yaklaşımı ile görsel kompozisyon", "Sanat dalları, telif ve fikri mülkiyet hakları"] },
    { unit: "Müzik · 1. Tema: Müzik Dili", topics: ["İstiklal Marşı", "Temel müzik yazı ve işaretleri", "İki vuruşlu ölçü türleri", "Müzikte tonal yapı"] },
  ],
  bed: [
    { unit: "1. Tema: Zindelik ve Fiziksel Aktivite", topics: ["Hayat boyu egzersiz alışkanlığının sağlığa etkileri", "Fiziksel uygunluk bileşenlerinden güç"] },
  ],
  sag: [
    { unit: "1. Sağlıklı İnsan ve Toplum", topics: ["Sağlık ve sağlığın toplum üzerindeki etkileri", "Halk sağlığı ve sağlık hizmetleri", "Kişisel hijyen ve temizlik", "Hastalıklar ve engellilik", "İlaçlar", "Sağlıkta biyopsikososyal yaklaşım"] },
    { unit: "2. Sağlıklı Yaşam Alışkanlıkları", topics: ["Fiziksel aktivite", "Uyku düzeni", "Sağlıklı beslenme", "Gıda kaynaklı hastalıkları önleme"] },
    { unit: "3. Ergenlik ve Sosyal Yaşam", topics: ["Ergenlik", "Stres yönetimi", "Bağımlılıklar"] },
    { unit: "4. Hayat Kurtaran Bilgiler", topics: ["İlk yardım", "Sağlık ve güvenli yaşam"] },
    { unit: "5. Güvenli Ulaşım ve Trafik Bilinci", topics: ["Trafik kültürü", "Yaya-yolcu-sürücü kuralları", "Trafik ve çevre"] },
  ],
};
