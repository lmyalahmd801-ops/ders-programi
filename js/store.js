/* ============================================================
   store.js — yerel veri katmanı
   Tüm veri localStorage'da tek bir JSON olarak tutulur.
   PDF içerikleri pdfdb.js (IndexedDB) içinde saklanır.
   ============================================================ */

import { SUBJECTS, LESSONS, SEED_VERSION } from "./seed.js";

const KEY = "dersProgrami.v1";

export const COLLECTIONS = ["subjects", "lessons", "exams", "homework", "tasks", "topics", "notes", "files", "slots", "pomos"];

let state = null;
const listeners = new Set();

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function nowMs() {
  return Date.now();
}

function emptyState() {
  return {
    v: 1,
    settings: {
      supabaseUrl: "",
      supabaseKey: "",
      email: "",
      session: null,
      lastSyncAt: 0,
      lastSyncStatus: "offline",
      theme: "light",
      lang: "tr",
      studentName: "",
      className: "9/A",
      schoolName: "Selma Yiğitalp Anadolu Lisesi",
    },
    subjects: [],
    lessons: [],
    exams: [],
    homework: [],
    tasks: [],
    topics: [],
    notes: [],
    files: [],
    slots: [],
    pomos: [],
  };
}

function seedState(s) {
  const t = nowMs();
  s.subjects = SUBJECTS.map((sub, i) => ({
    id: sub.id,
    name: sub.name,
    short: sub.short,
    teacher: sub.teacher || "",
    color: sub.color,
    order: i,
    updatedAt: t,
    syncedAt: 0,
    deleted: false,
  }));
  s.lessons = LESSONS.map((l) => ({
    id: `L${l.day}-${l.period}`,
    day: l.day,
    period: l.period,
    subjectId: l.subjectId,
    teacher: l.teacher || "",
    room: l.room || "",
    start: l.start || "",
    end: l.end || "",
    updatedAt: t,
    syncedAt: 0,
    deleted: false,
  }));
  s.settings.seedVersion = SEED_VERSION;
  return s;
}

/* Ders programı düzeltmeleri: yalnızca programı ve ders bilgilerini yeniler,
   notları/ödevleri/PDF'leri korur. */
function migrateSeed(s) {
  const t = nowMs();
  s.lessons = LESSONS.map((l) => ({
    id: `L${l.day}-${l.period}`,
    day: l.day,
    period: l.period,
    subjectId: l.subjectId,
    teacher: l.teacher || "",
    room: l.room || "",
    start: l.start || "",
    end: l.end || "",
    updatedAt: t,
    syncedAt: 0,
    deleted: false,
  }));
  for (const sub of SUBJECTS) {
    const existing = s.subjects.find((x) => x.id === sub.id);
    if (existing) {
      Object.assign(existing, {
        name: sub.name,
        short: sub.short,
        teacher: sub.teacher || "",
        color: sub.color,
        updatedAt: t,
        deleted: false,
      });
    } else {
      s.subjects.push({
        id: sub.id,
        name: sub.name,
        short: sub.short,
        teacher: sub.teacher || "",
        color: sub.color,
        order: s.subjects.length,
        updatedAt: t,
        syncedAt: 0,
        deleted: false,
      });
    }
  }
  s.settings.seedVersion = SEED_VERSION;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        // Eski sürümlerle uyum: eksik alanları tamamla
        const base = emptyState();
        const merged = { ...base, ...parsed, settings: { ...base.settings, ...(parsed.settings || {}) } };
        for (const c of COLLECTIONS) if (!Array.isArray(merged[c])) merged[c] = [];
        if ((merged.settings.seedVersion || 0) < SEED_VERSION) {
          migrateSeed(merged);
          try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch { /* yoksay */ }
        }
        return merged;
      } catch (parseErr) {
        // Bozuk veriyi silmeden önce yedekle
        try { localStorage.setItem(`${KEY}.corrupt.${Date.now()}`, raw); } catch { /* yer yoksa yoksay */ }
        console.warn("Yerel veri bozuk; yedeklendi:", parseErr);
      }
    }
  } catch (err) {
    console.warn("Yerel veri okunamadı:", err);
  }
  const fresh = seedState(emptyState());
  try {
    localStorage.setItem(KEY, JSON.stringify(fresh));
  } catch { /* depolama kapalıysa yine de bellekte çalış */ }
  return fresh;
}

export function getState() {
  if (!state) state = load();
  return state;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.warn("Veri kaydedilemedi:", err);
    try {
      window.dispatchEvent(new CustomEvent("dp-storage-error", { detail: String(err && err.message || err) }));
    } catch { /* pencere yoksa yoksay */ }
    return false;
  }
}

function emit(detail) {
  for (const fn of listeners) fn(state, detail);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* Başka bir sekmede değişiklik olduysa bellekteki durumu tazele */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try {
      state = load();
      emit({ type: "external" });
    } catch (err) {
      console.warn("Dış değişiklik okunamadı:", err);
    }
  });
}

export function saveSettings(patch) {
  getState();
  Object.assign(state.settings, patch);
  persist();
  emit({ type: "settings" });
}

/* ---------- Kayıt işlemleri ---------- */

export function list(collection, { includeDeleted = false } = {}) {
  const arr = getState()[collection] || [];
  return includeDeleted ? arr : arr.filter((r) => !r.deleted);
}

export function find(collection, id) {
  return (getState()[collection] || []).find((r) => r.id === id && !r.deleted) || null;
}

export function upsert(collection, record, { silent = false } = {}) {
  getState();
  const arr = state[collection];
  const t = nowMs();
  const data = { ...record, updatedAt: t, syncedAt: record.syncedAt || 0, deleted: false };
  if (!data.id) data.id = uid();
  const idx = arr.findIndex((r) => r.id === data.id);
  if (idx >= 0) {
    data.syncedAt = arr[idx].syncedAt || 0;
    arr[idx] = data;
  } else {
    arr.push(data);
  }
  persist();
  if (!silent) emit({ type: "change", collection, id: data.id });
  return data;
}

export function patch(collection, id, changes, opts = {}) {
  const rec = find(collection, id);
  if (!rec) return null;
  return upsert(collection, { ...rec, ...changes }, opts);
}

export function remove(collection, id) {
  getState();
  const rec = state[collection].find((r) => r.id === id);
  if (!rec) return;
  rec.deleted = true;
  rec.updatedAt = nowMs();
  persist();
  emit({ type: "change", collection, id });
}

/* Senkronizasyon sonrası: sunucudan gelen kayıtları yerelle birleştir */
export function mergeRemote(collection, recordId, remoteData, remoteUpdatedAt) {
  getState();
  const arr = state[collection];
  if (!Array.isArray(arr)) return; // bilinmeyen koleksiyon (eski test kayıtları vb.) yoksay
  const idx = arr.findIndex((r) => r.id === recordId);
  const incoming = { ...remoteData, id: recordId, updatedAt: remoteUpdatedAt, syncedAt: nowMs() };
  if (idx === -1) {
    arr.push(incoming);
  } else if (remoteUpdatedAt > (arr[idx].updatedAt || 0)) {
    arr[idx] = incoming;
  } else {
    arr[idx].syncedAt = nowMs();
  }
}

export function markSynced(collection, id, at) {
  const rec = (getState()[collection] || []).find((r) => r.id === id);
  if (rec) rec.syncedAt = at;
}

/* Aynı şeyi iki kez temsil eden kayıtları (ör. aynı ders + tarih sınavı)
   tekilleştirir: en yeni olan kalır, diğerleri silinmiş işaretlenir. */
export function dedupe(collection, keyFn) {
  getState();
  const arr = state[collection] || [];
  const keep = new Map();
  for (const rec of arr) {
    if (rec.deleted) continue;
    const k = keyFn(rec);
    const prev = keep.get(k);
    if (!prev || (rec.updatedAt || 0) > (prev.updatedAt || 0)) keep.set(k, rec);
  }
  let changed = 0;
  for (const rec of arr) {
    if (rec.deleted) continue;
    const winner = keep.get(keyFn(rec));
    if (winner && winner.id !== rec.id) {
      rec.deleted = true;
      rec.updatedAt = nowMs();
      changed += 1;
    }
  }
  if (changed) persist();
  return changed;
}

export function persistAfterSync() {
  persist();
  emit({ type: "sync" });
}

export function exportJSON() {
  // Güvenlik: oturum jetonları ve sunucu anahtarı yedeğe dahil edilmez
  const copy = JSON.parse(JSON.stringify(getState()));
  if (copy.settings) {
    copy.settings.session = null;
    copy.settings.supabaseKey = "";
    copy.settings.supabaseUrl = "";
  }
  return JSON.stringify(copy, null, 2);
}

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.subjects)) {
    throw new Error("Geçersiz yedek dosyası");
  }
  getState();
  // Mevcut durumu önce yedekle
  try { localStorage.setItem(`${KEY}.before-import`, JSON.stringify(state)); } catch { /* yoksay */ }

  // Sunucu/oturum ayarları korunur, diğer ayarlar yedekten gelir
  const keep = state.settings;
  const merged = { ...emptyState(), ...parsed, settings: { ...(parsed.settings || {}), ...keep } };
  for (const c of COLLECTIONS) if (!Array.isArray(merged[c])) merged[c] = [];
  state = merged;
  persist();
  emit({ type: "import" });
}
