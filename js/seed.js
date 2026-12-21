/* ============================================================
   seed.js — ilk açılışta yüklenen veriler
   Gerçek 9/A haftalık programı (Selma Yiğitalp Anadolu Lisesi)
   ============================================================ */

export const SUBJECTS = [
  { id: "tde",   name: "Türk Dili ve Edebiyatı",      short: "TDE",      teacher: "Harika Didem Sorguçu",     color: "#8a4b2c" },
  { id: "mat",   name: "Matematik",                   short: "Mat",      teacher: "Nursema Demiroğlu",        color: "#2c5f8a" },
  { id: "fiz",   name: "Fizik",                       short: "Fizik",    teacher: "Aytekin Arı",              color: "#5d5491" },
  { id: "kim",   name: "Kimya",                       short: "Kimya",    teacher: "Şehnaz Müştü",             color: "#a14d7c" },
  { id: "bio",   name: "Biyoloji",                    short: "Biyo",     teacher: "Hüseyin Erenler",          color: "#3c7a4a" },
  { id: "tar",   name: "Tarih",                       short: "Tarih",    teacher: "Asiye Aktaş Keşiçi",       color: "#9a6b1f" },
  { id: "cog",   name: "Coğrafya",                    short: "Coğr",     teacher: "Deniz Erdem",              color: "#2f7d6b" },
  { id: "ing",   name: "İngilizce (1. Yabancı Dil)",  short: "İng",      teacher: "Ramazan Ömür Yalçın",      color: "#b3542e" },
  { id: "din",   name: "Din Kültürü ve Ahlak Bilgisi", short: "Din",     teacher: "İsmail Zeki Erdoğan",      color: "#6b7a2e" },
  { id: "sag",   name: "Sağlık Bilgisi ve Trafik Kültürü", short: "Sağlık", teacher: "Hüseyin Erenler",        color: "#b23a5c" },
  { id: "tdb",   name: "Temel Dini Bilgi",            short: "TDB",      teacher: "İsmail Zeki Erdoğan",      color: "#757a35" },
  { id: "adab",  name: "Seçmeli Adab-ı Muaşeret",     short: "Adab",     teacher: "Orhan Karakaya",           color: "#8a6d3b" },
  { id: "bil",   name: "Seçmeli Bilişim Teknolojileri ve Yazılım", short: "Bilişim", teacher: "Serdar Sağıroğlu", color: "#3d6e8f" },
  { id: "yab2",  name: "Seçmeli 2. Yabancı Dil",      short: "2. Yab.",  teacher: "Fisun Contarlı",           color: "#5b5b9e" },
  { id: "prj",   name: "Seçmeli Proje Tasarımı ve Uygulamaları", short: "Proje", teacher: "Yeliz Gökçe Çoban",   color: "#4d7a5f" },
  { id: "gsm",   name: "Görsel Sanatlar / Müzik",     short: "GS-MZ",    teacher: "Bahar Durukan · Ayşin Günlü", color: "#b0578d" },
  { id: "bed",   name: "Beden Eğitimi ve Spor",       short: "Beden",    teacher: "Tolga Doğan",              color: "#c4552d" },
  { id: "reh",   name: "Rehberlik",                   short: "Rehberlik", teacher: "Asiye Aktaş Keşiçi",      color: "#7d7f84" },
];

/* Ders saatleri: 13:30–18:20 (öğleden sonra oturumu) */
const TIMES = [
  ["13:30", "14:00"],
  ["14:05", "14:35"],
  ["14:45", "15:15"],
  ["15:20", "15:50"],
  ["16:00", "16:30"],
  ["16:35", "17:05"],
  ["17:15", "17:45"],
  ["17:50", "18:20"],
];

function row(day, subjectId, teacher, periods) {
  return periods.map((period) => ({
    day,
    period,
    subjectId,
    teacher,
    start: TIMES[period - 1][0],
    end: TIMES[period - 1][1],
  }));
}

/* day: 1 = Pazartesi … 5 = Cuma */
export const LESSONS = [
  // Pazartesi
  ...row(1, "cog", "Deniz Erdem", [1, 2]),
  ...row(1, "ing", "Ramazan Ömür Yalçın", [3, 4]),
  ...row(1, "bil", "Serdar Sağıroğlu", [5]),
  ...row(1, "sag", "Hüseyin Erenler", [6]),
  ...row(1, "adab", "Orhan Karakaya", [7]),
  ...row(1, "tdb", "İsmail Zeki Erdoğan", [8]),
  // Salı
  ...row(2, "kim", "Şehnaz Müştü", [1, 2]),
  ...row(2, "mat", "Nursema Demiroğlu", [3, 4]),
  ...row(2, "prj", "Yeliz Gökçe Çoban", [5, 6]),
  ...row(2, "tde", "Harika Didem Sorguçu", [7, 8]),
  // Çarşamba
  ...row(3, "mat", "Nursema Demiroğlu", [1, 2]),
  ...row(3, "ing", "Ramazan Ömür Yalçın", [3, 4]),
  ...row(3, "tde", "Harika Didem Sorguçu", [5, 6]),
  ...row(3, "din", "İsmail Zeki Erdoğan", [7]),
  ...row(3, "reh", "Asiye Aktaş Keşiçi", [8]),
  // Perşembe
  ...row(4, "tar", "Asiye Aktaş Keşiçi", [1, 2]),
  ...row(4, "yab2", "Fisun Contarlı", [3, 4]),
  ...row(4, "mat", "Nursema Demiroğlu", [5, 6]),
  ...row(4, "bio", "Hüseyin Erenler", [7, 8]),
  // Cuma
  ...row(5, "fiz", "Aytekin Arı", [1, 2]),
  ...row(5, "tde", "Harika Didem Sorguçu", [3, 4]),
  ...row(5, "gsm", "Bahar Durukan · Ayşin Günlü", [5, 6]),
  ...row(5, "bed", "Tolga Doğan", [7, 8]),
];

export const PERIOD_TIMES = TIMES;
export const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

/* Seed verisi değiştiğinde artır: eski tarayıcı verileri otomatik güncellenir
   (yalnızca ders programı ve öğretmen adları; notlar/ödevler korunur). */
export const SEED_VERSION = 3;
