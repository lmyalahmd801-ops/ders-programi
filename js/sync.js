/* ============================================================
   sync.js — Supabase ile hesap senkronizasyonu
   - E-posta + şifre girişi
   - records tablosu üzerinden son yazan kazanır birleştirme
   - PDF'ler Supabase Storage'daki "ders-dosyalar" kovasında
   Sunucu adresi ve anahtar Ayarlar ekranından girilir.
   ============================================================ */

import {
  getState, saveSettings, COLLECTIONS, mergeRemote, markSynced,
  persistAfterSync, list,
} from "./store.js";
import { getFile, putFile } from "./pdfdb.js";

const BUCKET = "ders-dosyalar";

function cfg() {
  const s = getState().settings;
  return { url: (s.supabaseUrl || "").replace(/\/+$/, ""), key: s.supabaseKey || "" };
}

function session() {
  return getState().settings.session;
}

function headers(extra = {}) {
  const { key } = cfg();
  const ses = session();
  const h = { apikey: key, ...extra };
  if (ses && ses.access_token) h.Authorization = `Bearer ${ses.access_token}`;
  return h;
}

async function request(path, { method = "GET", body, headers: extraHeaders, raw = false } = {}) {
  const { url } = cfg();
  if (!url) throw new Error("Sunucu adresi girilmemiş (Ayarlar → Senkronizasyon)");
  const res = await fetch(`${url}${path}`, {
    method,
    headers: headers(extraHeaders),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      msg = j.msg || j.message || j.error_description || j.error || msg;
    } catch { /* yanıt JSON değil */ }
    throw new Error(msg);
  }
  if (raw) return res;
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/* ---------- Hesap ---------- */

export async function signUp(email, password) {
  const data = await request("/auth/v1/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { email, password },
  });
  if (data && data.access_token) {
    saveSettings({ session: normalizeSession(data), email });
    return { confirmNeeded: false };
  }
  // E-posta onayı açıksa oturum dönmez
  return { confirmNeeded: true };
}

export async function signIn(email, password) {
  const data = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { email, password },
  });
  saveSettings({ session: normalizeSession(data), email });
  return data;
}

export async function signOut() {
  const ses = session();
  try {
    if (ses) {
      await request("/auth/v1/logout", { method: "POST", headers: { "Content-Type": "application/json" } });
    }
  } catch { /* çevrimdışı olabilir; yerel oturumu yine de temizle */ }
  saveSettings({ session: null });
}

function normalizeSession(data) {
  const expiresAt = Date.now() + (data.expires_in ? data.expires_in * 1000 : 3600 * 1000) - 60000;
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    user_id: (data.user && data.user.id) || null,
    expires_at: expiresAt,
  };
}

async function ensureFreshSession() {
  const ses = session();
  if (!ses) throw new Error("Önce giriş yap");
  if (Date.now() < ses.expires_at) return ses;

  // Başka bir sekme jetonu çoktan yenilemiş olabilir (refresh token tek kullanımlık)
  try {
    const disk = JSON.parse(localStorage.getItem("dersProgrami.v1") || "{}");
    const diskSes = disk.settings && disk.settings.session;
    if (diskSes && diskSes.access_token && diskSes.access_token !== ses.access_token && Date.now() < diskSes.expires_at) {
      saveSettings({ session: diskSes });
      return diskSes;
    }
  } catch { /* yoksay */ }

  const doRefresh = async () => {
    const data = await request("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: { refresh_token: session().refresh_token },
    });
    saveSettings({ session: normalizeSession(data) });
    return getState().settings.session;
  };

  if (navigator.locks && navigator.locks.request) {
    return navigator.locks.request("ders-token-refresh", async () => {
      const again = session();
      if (again && Date.now() < again.expires_at) return again;
      return doRefresh();
    });
  }
  return doRefresh();
}

/* ---------- Kayıt senkronizasyonu ---------- */

function stripForRemote(rec) {
  const { syncedAt, ...rest } = rec;
  return rest;
}

export async function syncNow(onProgress = () => {}) {
  const { url, key } = cfg();
  if (!url || !key) throw new Error("Önce Ayarlar'dan sunucu adresi ve anahtarı gir");
  const ses = await ensureFreshSession();
  const userId = ses.user_id;
  if (!userId) throw new Error("Oturum bilgisi eksik; tekrar giriş yap");

  onProgress("Sunucudaki yenilikler alınıyor…");
  const since = getState().settings.lastSyncAt || 0;
  let path = "/rest/v1/records?select=collection,record_id,data,updated_at,deleted,synced_at&order=synced_at.asc";
  if (since) path += `&synced_at=gt.${encodeURIComponent(new Date(since).toISOString())}`;

  const PAGE = 1000;
  let offset = 0;
  let pulled = 0;
  let maxSyncedMs = 0;
  for (;;) {
    const rows = await request(`${path}&limit=${PAGE}&offset=${offset}`, {
      headers: { Range: `${offset}-${offset + PAGE - 1}` },
    });
    if (!rows || rows.length === 0) break;
    for (const row of rows) {
      if (row.synced_at) maxSyncedMs = Math.max(maxSyncedMs, Date.parse(row.synced_at));
      if (!row.data) continue;
      mergeRemote(row.collection, row.record_id, row.data, row.updated_at);
      pulled += 1;
    }
    if (rows.length < PAGE) break;
    offset += PAGE;
  }
  persistAfterSync();

  // İmleç sunucu saatinden: istemci saati kaymış olsa da satır atlanmaz.
  // 5 dk örtüşme bırakılır; birleştirme aynı kaydı tekrar alsa da zararsızdır.
  let cursor = since;
  if (maxSyncedMs) cursor = Math.max(0, maxSyncedMs - 300000);
  else if (!since) cursor = Date.now() - 300000;
  saveSettings({ lastSyncAt: cursor });

  onProgress("Değişiklikler yükleniyor…");
  const pushRows = [];
  for (const collection of COLLECTIONS) {
    for (const rec of list(collection, { includeDeleted: true })) {
      if ((rec.syncedAt || 0) < (rec.updatedAt || 0)) {
        pushRows.push({
          user_id: userId,
          collection,
          record_id: rec.id,
          data: stripForRemote(rec),
          updated_at: rec.updatedAt || Date.now(),
          deleted: !!rec.deleted,
        });
      }
    }
  }

  const CHUNK = 150;
  for (let i = 0; i < pushRows.length; i += CHUNK) {
    await request("/rest/v1/records?on_conflict=user_id,collection,record_id", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: pushRows.slice(i, i + CHUNK),
    });
  }
  const pushedAt = Date.now();
  for (const row of pushRows) markSynced(row.collection, row.record_id, pushedAt);

  onProgress("Dosyalar eşitleniyor…");
  await syncFiles(userId, onProgress);

  saveSettings({ lastSyncStatus: "ok" });
  persistAfterSync();
  return { pushed: pushRows.length, pulled };
}

/* ---------- PDF dosyaları ---------- */

async function syncFiles(userId, onProgress) {
  const files = list("files");
  const { url } = cfg();
  let uploaded = 0;
  for (const f of files) {
    if (f.uploadedAt && f.uploadedAt >= f.updatedAt) continue;
    const blob = await getFile(f.id);
    if (!blob) continue;
    onProgress(`Yükleniyor: ${f.name}`);
    const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${userId}/${f.id}.pdf`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/pdf", "x-upsert": "true" }),
      body: blob,
    });
    if (!res.ok) throw new Error(`Dosya yüklenemedi: ${f.name} (${res.status})`);
    f.uploadedAt = Date.now();
    f.updatedAt = Date.now();
    f.syncedAt = 0;
    uploaded += 1;
  }
  return uploaded;
}

export async function downloadFile(userId, fileId) {
  const { url } = cfg();
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${userId}/${fileId}.pdf`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`Dosya indirilemedi (${res.status})`);
  const blob = await res.blob();
  await putFile(fileId, blob);
  return blob;
}

export async function deleteRemoteFile(userId, fileId) {
  const { url } = cfg();
  await fetch(`${url}/storage/v1/object/${BUCKET}/${userId}/${fileId}.pdf`, {
    method: "DELETE",
    headers: headers(),
  });
}

export function isConfigured() {
  const { url, key } = cfg();
  return !!(url && key);
}

export function isSignedIn() {
  return !!session();
}
