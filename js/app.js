/* ============================================================
   app.js — Ders Programı uygulaması
   ============================================================ */

import { PERIOD_TIMES, DAY_NAMES } from "./seed.js";
import * as store from "./store.js";
import * as sync from "./sync.js";
import { getFile, putFile, deleteFile } from "./pdfdb.js";
import { KSDT } from "./ksdt.js";
import { LIBRARY } from "./books.js";
import { BOOK_PAGES } from "./book-pages.js";
import { OFFICIAL_LINKS, OFFICIAL_LINKS_GENERAL, OYSS_DATES, EXAM_SYSTEM, EXTRA_CURRICULUM } from "./content.js";

/* ---------- yardımcılar ---------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const MONTHS_LONG = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayISO() { return isoDate(new Date()); }
function parseDate(iso) { const [y, m, d] = String(iso).split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(iso, n) { const d = parseDate(iso); d.setDate(d.getDate() + n); return isoDate(d); }
function daysUntil(iso) { return Math.round((parseDate(iso) - parseDate(todayISO())) / 86400000); }
function fmtDate(iso) {
  if (!iso) return "";
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}
function fmtDateShort(iso) {
  if (!iso) return "";
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
function weekdayIndex(d = new Date()) { return (d.getDay() + 6) % 7; } // 0 = Pazartesi
function countLabel(n) {
  if (n < 0) return "Geçti";
  if (n === 0) return "Bugün!";
  if (n === 1) return "Yarın";
  return `${n} gün`;
}
function subjOf(id) { return store.list("subjects").find((s) => s.id === id) || null; }
function subjectName(id) { const s = subjOf(id); return s ? s.name : "Ders"; }
function subjectShort(id) { const s = subjOf(id); return s ? s.short : "?"; }
function subjectColor(id) { const s = subjOf(id); return s ? s.color : "#8a8f94"; }
function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9çğıöşü]+/gi, "-").replace(/^-+|-+$/g, ""); }

/* Kitaplardaki sayfa eşleşmeleri (tools/index_books.py üretir) */
function bookSlug(s) {
  return String(s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function bookPagesFor(subjectId, topic) {
  const data = BOOK_PAGES[subjectId];
  if (!data) return null;
  const key = topic.code || bookSlug(topic.outcome || "");
  const hit = data.items[key];
  if (!hit) return null;
  return { path: data.book.path, name: data.book.name, start: hit.start, end: hit.end };
}
function bookUnitRange(subjectId, unit) {
  const data = BOOK_PAGES[subjectId];
  if (!data || !unit) return null;
  return data.units[unit] || null;
}
function fmtSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function subjectOptions(selected, { all = false } = {}) {
  const list = store.list("subjects").slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  return (all ? `<option value="">Tümü</option>` : "") +
    list.map((s) => `<option value="${esc(s.id)}" ${s.id === selected ? "selected" : ""}>${esc(s.name)}</option>`).join("");
}
function subjectChip(id) {
  const s = subjOf(id);
  if (!s) return "";
  return `<span class="chip" style="background:${esc(s.color)}1a;color:${esc(s.color)};border-color:${esc(s.color)}40">${esc(s.short)}</span>`;
}

function toast(msg, type = "") {
  const root = $("#toast-root");
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = msg;
  root.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

/* ---------- tema ---------- */

const darkMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function resolveTheme(t) {
  if (t === "auto") return darkMedia && darkMedia.matches ? "dark" : "light";
  return t === "dark" ? "dark" : "light";
}
function applyTheme(t) {
  const pref = t || store.getState().settings.theme || "light";
  document.documentElement.dataset.theme = resolveTheme(pref);
}
if (darkMedia && darkMedia.addEventListener) {
  darkMedia.addEventListener("change", () => applyTheme());
}
applyTheme();

/* ---------- modal ---------- */

function openModal({ title, body, submitLabel = "Kaydet", cancelLabel = "Vazgeç", onSubmit }) {
  const root = $("#modal-root");
  root.innerHTML = `
    <div class="modal-overlay">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <h2 id="modal-title">${esc(title)}</h2>
          <button type="button" class="icon-btn plain" data-action="modal-close" aria-label="Kapat">✕</button>
        </div>
        <form data-modal-form novalidate>
          <div class="modal-body">${body}</div>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" data-action="modal-close">${esc(cancelLabel)}</button>
            <button type="submit" class="btn">${esc(submitLabel)}</button>
          </div>
        </form>
      </div>
    </div>`;
  const form = $("[data-modal-form]", root);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    onSubmit(new FormData(form));
  });
  $(".modal-overlay", root).addEventListener("mousedown", (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  setTimeout(() => {
    const first = $("input, select, textarea", root);
    if (first) first.focus();
  }, 60);
}

function closeModal() { $("#modal-root").innerHTML = ""; }

/* ---------- ders / ders programı yardımcıları ---------- */

function lessonsForDay(day) {
  return store.list("lessons").filter((l) => l.day === day).sort((a, b) => a.period - b.period);
}

function upcomingExams() {
  return store.list("exams")
    .filter((e) => daysUntil(e.date) >= 0)
    .sort((a, b) => (a.date + (a.time || "")) < (b.date + (b.time || "")) ? -1 : 1);
}

/* ---------- görünümler ---------- */

function viewBugun() {
  const wi = weekdayIndex();
  const today = todayISO();
  const next = upcomingExams()[0];
  const lessons = wi < 5 ? lessonsForDay(wi + 1) : [];
  const tasks = store.list("tasks").filter((t) => t.date === today).sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
  const hw = store.list("homework").filter((h) => !h.done && h.due <= today).sort((a, b) => a.due < b.due ? -1 : 1);
  const now = new Date();

  let hero = "";
  if (next) {
    const n = daysUntil(next.date);
    hero = `
      <section class="hero">
        <div class="hero-kicker">En yakın sınav · ${esc(fmtDate(next.date))}</div>
        <h2>${esc(subjectName(next.subjectId))}${next.title ? " · " + esc(next.title) : ""}</h2>
        <div class="hero-count">
          ${n === 0
            ? `<div class="num">Bugün<small>başarılar!</small></div>`
            : n === 1
              ? `<div class="num">Yarın<small>hazır mısın?</small></div>`
              : `<div class="num">${n}<small>gün kaldı</small></div>`}
        </div>
        <div class="hero-meta">
          ${next.time ? `<span class="chip">${esc(next.time)}</span>` : ""}
          ${next.room ? `<span class="chip">${esc(next.room)}</span>` : ""}
          ${next.topics ? `<span class="chip">Konular: ${esc(next.topics.slice(0, 60))}${next.topics.length > 60 ? "…" : ""}</span>` : ""}
        </div>
      </section>`;
  } else {
    hero = `
      <section class="hero">
        <div class="hero-kicker">Sınav takvimi</div>
        <h2>Yaklaşan sınav yok</h2>
        <p class="hero-empty">Öğretmenin sınav tarihini duyurduğunda "Sınavlar" bölümünden ekle; geri sayım burada görünsün.</p>
      </section>`;
  }

  const lessonList = lessons.length
    ? lessons.map((l) => `<div class="task" style="padding:8px 14px">
        <span class="chip" style="min-width:52px;justify-content:center">${l.period}. ders</span>
        <div class="task-main">
          <div class="task-text">${esc(subjectName(l.subjectId))}</div>
          <div class="task-meta"><span class="small muted">${esc(l.teacher || "")}${l.room ? " · " + esc(l.room) : ""}</span></div>
        </div>
        <span class="small muted mono">${esc(l.start || PERIOD_TIMES[l.period - 1]?.[0] || "")}–${esc(l.end || PERIOD_TIMES[l.period - 1]?.[1] || "")}</span>
      </div>`).join("")
    : `<div class="empty" style="border:none;padding:14px">${wi >= 5 ? "Bugün ders yok, iyi dinlen." : "Bugün için ders bulunamadı."}</div>`;

  const taskList = tasks.length
    ? tasks.map((t) => `
      <div class="task ${t.done ? "done" : ""}">
        <button class="check" role="checkbox" aria-checked="${t.done ? "true" : "false"}" data-action="task-toggle" data-id="${esc(t.id)}" aria-label="Tamamla"></button>
        <div class="task-main">
          <div class="task-text">${esc(t.text)}</div>
          ${t.subjectId ? `<div class="task-meta">${subjectChip(t.subjectId)}</div>` : ""}
        </div>
        <div class="task-actions">
          <button class="icon-btn plain" data-action="task-del" data-id="${esc(t.id)}" title="Sil" aria-label="Sil">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>
      </div>`).join("")
    : `<div class="empty" style="border:none;padding:14px">Bugün için çalışma maddesi yok. Aşağıdan ekle.</div>`;

  const hwList = hw.length
    ? hw.map((h) => `
      <div class="task">
        <button class="check" role="checkbox" aria-checked="false" data-action="hw-toggle" data-id="${esc(h.id)}" aria-label="Tamamla"></button>
        <div class="task-main">
          <div class="task-text">${esc(h.title)}</div>
          <div class="task-meta">${subjectChip(h.subjectId)}
            <span class="chip ${daysUntil(h.due) < 0 ? "chip-danger" : "chip-terra"}">${daysUntil(h.due) < 0 ? `${-daysUntil(h.due)} gün gecikti` : daysUntil(h.due) === 0 ? "Bugün teslim" : `${daysUntil(h.due)} gün`}</span>
          </div>
        </div>
      </div>`).join("")
    : "";

  return `
    <div class="page-head">
      <div>
        <h1>Bugün</h1>
        <div class="sub">${DAY_NAMES[wi]}, ${now.getDate()} ${MONTHS_LONG[now.getMonth()]} ${now.getFullYear()}</div>
      </div>
    </div>
    ${hero}

    <div class="section-title"><h2>Bugünün dersleri</h2><span class="hint">${lessons.length ? `${lessons[0].start || ""}–${lessons[lessons.length - 1].end || ""}` : ""}</span></div>
    <div class="card">${lessonList}</div>

    <div class="section-title"><h2>Çalışma listesi</h2><span class="hint">${tasks.filter((t) => t.done).length}/${tasks.length} tamam</span></div>
    <div class="card">
      ${taskList}
      <form data-form="task-add" class="quick-form">
        <input type="text" name="text" placeholder="Ne çalışacaksın?" required />
        <select name="subjectId">
          <option value="">Ders (isteğe bağlı)</option>
          ${subjectOptions("")}
        </select>
        <button class="btn btn-sm" type="submit">Ekle</button>
      </form>
    </div>

    ${hw.length ? `
    <div class="section-title"><h2>Yetişmesi gereken ödevler</h2><a class="hint" href="#/odevler">Tümü →</a></div>
    <div class="card">${hwList}</div>` : ""}
  `;
}

function viewSinavlar() {
  const all = store.list("exams").sort((a, b) => (a.date + (a.time || "")) < (b.date + (b.time || "")) ? -1 : 1);
  const upcoming = all.filter((e) => daysUntil(e.date) >= 0);
  const past = all.filter((e) => daysUntil(e.date) < 0).reverse();

  const examItem = (e, isPast = false) => {
    const d = parseDate(e.date);
    const n = daysUntil(e.date);
    return `
    <article class="exam ${isPast ? "past" : ""}">
      <div class="date-block" style="background:${esc(subjectColor(e.subjectId))}14">
        <div class="d" style="color:${esc(subjectColor(e.subjectId))}">${d.getDate()}</div>
        <div class="m">${MONTHS_SHORT[d.getMonth()]}</div>
      </div>
      <div class="exam-main">
        <div class="exam-title">
          <strong>${esc(subjectName(e.subjectId))}</strong>
          ${e.title ? `<span class="chip chip-quiet">${esc(e.title)}</span>` : ""}
        </div>
        <div class="exam-meta">
          ${e.time ? `<span class="chip">${esc(e.time)}</span>` : ""}
          ${e.room ? `<span class="chip">${esc(e.room)}</span>` : ""}
          <span class="chip chip-quiet">${esc(fmtDate(e.date))}</span>
        </div>
        ${e.topics ? `<div class="exam-note">Konular: ${esc(e.topics)}</div>` : ""}
      </div>
      <div class="exam-side">
        ${isPast ? "" : `<div class="count ${n === 0 ? "today" : n <= 3 ? "hot" : ""}">${countLabel(n)}</div>`}
        <div class="exam-actions">
          <button class="icon-btn plain" data-action="exam-edit" data-id="${esc(e.id)}" title="Düzenle" aria-label="Düzenle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn plain danger" data-action="exam-del" data-id="${esc(e.id)}" title="Sil" aria-label="Sil">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>
      </div>
    </article>`;
  };

  return `
    <div class="page-head">
      <div><h1>Sınavlar</h1><div class="sub">Geri sayım, tarih ve konu takibi</div></div>
      <div class="page-actions"><button class="btn" data-action="exam-add">+ Sınav ekle</button></div>
    </div>
    ${upcoming.length ? `<div class="exam-list">${upcoming.map((e) => examItem(e)).join("")}</div>` : `<div class="empty"><strong>Yaklaşan sınav yok</strong>Sınav tarihleri açıklandıkça ekle.</div>`}
    ${past.length ? `
      <div class="section-title"><h2>Geçmiş sınavlar</h2><span class="hint">${past.length}</span></div>
      <div class="exam-list">${past.slice(0, 20).map((e) => examItem(e, true)).join("")}</div>` : ""}
  `;
}

const HOMEWORK_GROUPS = [
  { key: "overdue", label: "Gecikmiş", test: (d) => d < 0 },
  { key: "today", label: "Bugün", test: (d) => d === 0 },
  { key: "tomorrow", label: "Yarın", test: (d) => d === 1 },
  { key: "week", label: "Bu hafta", test: (d) => d > 1 && d <= 7 },
  { key: "later", label: "Daha sonra", test: (d) => d > 7 },
];

let hwFilter = "";

function viewOdevler() {
  const all = store.list("homework");
  const open = all.filter((h) => !h.done).sort((a, b) => a.due < b.due ? -1 : 1);
  const done = all.filter((h) => h.done).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const filtered = hwFilter ? open.filter((h) => h.subjectId === hwFilter) : open;

  const item = (h) => `
    <div class="task ${h.done ? "done" : ""}">
      <button class="check" role="checkbox" aria-checked="${h.done ? "true" : "false"}" data-action="hw-toggle" data-id="${esc(h.id)}" aria-label="Tamamla"></button>
      <div class="task-main">
        <div class="task-text">${esc(h.title)}</div>
        <div class="task-meta">
          ${subjectChip(h.subjectId)}
          <span class="chip ${!h.done && daysUntil(h.due) < 0 ? "chip-danger" : "chip-quiet"}">${h.done ? "tamamlandı" : fmtDateShort(h.due) + " · " + countLabel(daysUntil(h.due))}</span>
          ${h.note ? `<span class="small muted">${esc(h.note)}</span>` : ""}
        </div>
      </div>
      <div class="task-actions">
        <button class="icon-btn plain" data-action="hw-edit" data-id="${esc(h.id)}" title="Düzenle" aria-label="Düzenle">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button class="icon-btn plain danger" data-action="hw-del" data-id="${esc(h.id)}" title="Sil" aria-label="Sil">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
        </button>
      </div>
    </div>`;

  const groups = HOMEWORK_GROUPS.map((g) => {
    const items = filtered.filter((h) => g.test(daysUntil(h.due))).sort((a, b) => a.due < b.due ? -1 : 1);
    if (!items.length) return "";
    return `<div class="section-title"><h2>${g.label}</h2><span class="hint">${items.length}</span></div><div class="card">${items.map(item).join("")}</div>`;
  }).join("");

  const subjectsWithHw = [...new Set(all.map((h) => h.subjectId))];

  return `
    <div class="page-head">
      <div><h1>Ödevler</h1><div class="sub">${open.length} açık ödev</div></div>
      <div class="page-actions"><button class="btn" data-action="hw-add">+ Ödev ekle</button></div>
    </div>
    ${subjectsWithHw.length ? `<div class="day-select">
      <button class="chip ${!hwFilter ? "chip-accent" : ""}" data-action="hw-filter" data-id="">Tümü</button>
      ${subjectsWithHw.map((id) => `<button class="chip ${hwFilter === id ? "chip-accent" : ""}" data-action="hw-filter" data-id="${esc(id)}" style="${hwFilter === id ? "" : `color:${esc(subjectColor(id))}`}">${esc(subjectShort(id))}</button>`).join("")}
    </div>` : ""}
    ${groups || `<div class="empty"><strong>Açık ödev yok</strong>Yeni ödev eklemek için yukarıdaki düğmeyi kullan.</div>`}
    ${done.length ? `<div class="section-title"><h2>Tamamlanan</h2><span class="hint">${done.length}</span></div><div class="card">${done.slice(0, 15).map(item).join("")}</div>` : ""}
  `;
}

function viewProgram() {
  const wi = weekdayIndex();
  const lessons = store.list("lessons");
  const byCell = new Map();
  for (const l of lessons) byCell.set(`${l.day}:${l.period}`, l);

  const rows = PERIOD_TIMES.map(([start, end], i) => {
    const period = i + 1;
    const cells = [1, 2, 3, 4, 5].map((day) => {
      const l = byCell.get(`${day}:${period}`);
      const isToday = day === wi + 1;
      return `<td class="${isToday ? "today-col" : ""}" data-action="lesson-edit" data-day="${day}" data-period="${period}" style="cursor:pointer;min-width:104px">
        ${l ? `<div class="lesson">
            <span class="s" style="color:${esc(subjectColor(l.subjectId))}">${esc(subjectShort(l.subjectId))}</span>
            <span class="t">${esc(l.teacher || "")}</span>
            ${l.room ? `<span class="r">${esc(l.room)}</span>` : ""}
          </div>` : `<div class="lesson free"><span class="s">boş</span></div>`}
      </td>`;
    }).join("");
    return `<tr><td class="period-cell">${period}. ders<br/><span class="mono">${start}–${end}</span></td>${cells}</tr>`;
  }).join("");

  return `
    <div class="page-head">
      <div><h1>Ders Programı</h1><div class="sub">9/A · Selma Yiğitalp Anadolu Lisesi · haftalık</div></div>
    </div>
    <div class="timetable-wrap">
      <table class="timetable">
        <thead><tr><th>Saat</th>${DAY_NAMES.slice(0, 5).map((d, i) => `<th>${d}${i === wi ? " · bugün" : ""}</th>`).join("")}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="small muted" style="margin-top:10px">Bir hücreye dokunarak dersi değiştirebilirsin.</p>
  `;
}

function viewDersler() {
  const subjects = store.list("subjects").slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const exams = upcomingExams();
  const notes = store.list("notes");
  const files = store.list("files");
  const topics = store.list("topics");

  const tiles = subjects.map((s) => {
    const ex = exams.find((e) => e.subjectId === s.id);
    const cls = KSDT[s.id];
    const total = cls ? cls.curriculum.reduce((n, u) => n + u.topics.length, 0) : 0;
    const progressed = topics.filter((t) => t.subjectId === s.id && t.level > 0).length;
    const noteCount = notes.filter((n) => n.subjectId === s.id).length;
    const fileCount = files.filter((f) => f.subjectId === s.id).length;
    return `
      <a class="subject-tile" href="#/ders/${esc(s.id)}/konular">
        ${ex ? `<span class="badge">${countLabel(daysUntil(ex.date))}</span>` : ""}
        <span class="dot" style="background:${esc(s.color)}"></span>
        <strong>${esc(s.name)}</strong>
        <span class="meta">
          ${total ? `<span>${progressed}/${total} konu</span>` : ""}
          ${noteCount ? `<span>${noteCount} not</span>` : ""}
          ${fileCount ? `<span>${fileCount} PDF</span>` : ""}
        </span>
      </a>`;
  }).join("");

  return `
    <div class="page-head">
      <div><h1>Dersler</h1><div class="sub">Konular, notlar, PDF'ler ve senaryolar</div></div>
    </div>
    <div class="subject-grid">${tiles}</div>
  `;
}

function tabKonular(subject) {
  const data = KSDT[subject.id];
  const stored = store.list("topics").filter((t) => t.subjectId === subject.id);
  const levelOf = (id) => { const t = stored.find((x) => x.id === id); return t ? t.level || 0 : 0; };
  const keyOf = (unit, topic) => `${subject.id}::${topic.code || slug(topic.outcome)}`;

  const units = data
    ? data.curriculum
    : (EXTRA_CURRICULUM[subject.id] || []).map((u) => ({
        unit: u.unit,
        topics: u.topics.map((t) => ({ topic: "", code: "", outcome: t })),
      }));
  const total = units.reduce((n, u) => n + u.topics.length, 0);
  const done = units.reduce((n, u) => n + u.topics.filter((t) => levelOf(keyOf(u.unit, t)) === 2).length, 0);
  const custom = stored.filter((t) => t.custom);

  const unitHtml = units.map((u) => {
    const ur = bookUnitRange(subject.id, u.unit);
    return `
    <div class="topic-unit">
      <h3>${esc(u.unit || "Genel")} ${ur ? `<span class="chip chip-quiet">kitapta s. ${ur.start}${ur.end > ur.start ? "–" + ur.end : ""}</span>` : ""}</h3>
      <div class="topic-list">
        ${u.topics.map((t) => {
          const key = keyOf(u.unit, t);
          const lvl = levelOf(key);
          const bp = bookPagesFor(subject.id, t);
          return `<div class="topic-row">
            <span class="t-name ${lvl === 2 ? "dim" : ""}">${esc(t.topic || t.outcome)} ${t.code ? `<span class="small muted">· ${esc(t.code)}</span>` : ""}</span>
            ${bp ? `<a class="chip chip-quiet" style="text-decoration:none" href="${encodeURI(bp.path)}#page=${bp.start}" target="_blank" rel="noopener" title="Kitapta aç">Kitap s. ${bp.start}${bp.end > bp.start ? "–" + bp.end : ""}</a>` : ""}
            <button class="level-pill" data-level="${lvl}" data-action="topic-cycle"
              data-id="${esc(key)}" data-subject="${esc(subject.id)}" data-unit="${esc(u.unit || "")}"
              data-name="${esc(t.topic || t.outcome)}" title="Durumu değiştir">${["Çalışılmadı", "Tekrar", "Biliyorum"][lvl]}</button>
          </div>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");

  const bookData = BOOK_PAGES[subject.id];
  return `
    <div class="card" style="padding:16px 18px;margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px">
        <strong style="font-family:var(--font-display);font-size:15px">2. Yazılı hazırlığı</strong>
        <span class="small muted">${done}/${total} konu tamam${data && data.note ? " · " + esc(data.note) : ""}</span>
      </div>
      <div class="progress"><span style="width:${total ? Math.round((done / total) * 100) : 0}%;background:${esc(subject.color)}"></span></div>
      ${bookData ? `<div class="small muted" style="margin-top:8px">📚 ${esc(bookData.book.name)} · <a href="${encodeURI(bookData.book.path)}" target="_blank" rel="noopener">PDF'i aç</a> · her konunun yanında kitabındaki sayfa aralığı yazar.</div>` : ""}
    </div>
    ${unitHtml || `<div class="empty"><strong>Konu listesi yok</strong>Bu ders için resmî senaryo tablosu yayımlanmamış olabilir.</div>`}
    ${!data && EXTRA_CURRICULUM[subject.id] ? `<p class="small muted" style="margin-top:10px">Bu ders için ÖDSGM tablosu yok; kapsam müfredat temalarından çıkarıldı, kesin değildir.</p>` : ""}
    ${custom.length ? `
      <div class="topic-unit">
        <h3>Kendi eklediklerim</h3>
        <div class="topic-list">
          ${custom.map((t) => `<div class="topic-row">
            <span class="t-name ${t.level === 2 ? "dim" : ""}">${esc(t.name)}</span>
            <button class="level-pill" data-level="${t.level || 0}" data-action="topic-cycle"
              data-id="${esc(t.id)}" data-subject="${esc(subject.id)}" data-unit="${esc(t.unit || "Kendi eklediklerim")}"
              data-name="${esc(t.name)}">${["Çalışılmadı", "Tekrar", "Biliyorum"][t.level || 0]}</button>
            <button class="icon-btn plain danger" data-action="topic-del" data-id="${esc(t.id)}" aria-label="Sil" title="Sil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
            </button>
          </div>`).join("")}
        </div>
      </div>` : ""}
    <div style="margin-top:14px">
      <button class="btn btn-ghost btn-sm" data-action="topic-add" data-subject="${esc(subject.id)}">+ Kendi konunu ekle</button>
    </div>
  `;
}

let scenarioSel = {};

function tabSenaryolar(subject) {
  const data = KSDT[subject.id];
  const links = OFFICIAL_LINKS[subject.id] || [];

  const systemCard = `
    <details class="card" style="padding:12px 16px;margin-bottom:14px">
      <summary style="cursor:pointer;font-weight:600;font-size:13.5px;color:var(--accent)">Sınav nasıl hazırlanıyor?</summary>
      <ul style="margin:10px 0 0;padding-left:18px;font-size:13px;color:var(--ink-soft)">
        ${EXAM_SYSTEM.map((t) => `<li style="margin-bottom:6px">${esc(t)}</li>`).join("")}
      </ul>
    </details>`;

  const linksBlock = `
    <div class="section-title"><h2>Resmî kaynaklar</h2></div>
    <div class="official-links">
      ${links.map((l) => `<a class="official-link" href="${esc(l.url)}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/></svg>
        ${esc(l.label)} <span class="ext">${esc(l.ext || "")}</span>
      </a>`).join("")}
    </div>`;

  if (!data || !data.scenarios.length) {
    return `
      ${systemCard}
      <div class="empty"><strong>Senaryo tablosu yok</strong>
        ${data && data.note ? esc(data.note) : "Bu ders için ÖDSGM senaryo tablosu yayımlanmamış (seçmeli dersler için tablo yayımlanmıyor)."}
      </div>
      <p class="small muted" style="margin:12px 0">Senaryoların resmî tablosu ve örnek kâğıtlar için aşağıdaki bağlantılara bakabilirsin.</p>
      ${linksBlock}`;
  }

  const selNo = scenarioSel[subject.id] || data.scenarios[0].no;
  const sc = data.scenarios.find((s) => s.no === selNo) || data.scenarios[0];

  const grouped = [];
  for (const it of sc.items) {
    let g = grouped.find((x) => x.unit === it.unit);
    if (!g) { g = { unit: it.unit, items: [] }; grouped.push(g); }
    g.items.push(it);
  }

  return `
    ${systemCard}
    <p class="small muted" style="margin:0 0 10px">Senaryoyu okulunun zümresi seçer; bilmiyorsan öğretmenine sor. Aşağıda her senaryoda hangi konudan kaç soru çıktığını görebilirsin.</p>
    <div class="day-select">
      ${data.scenarios.map((s) => `<button class="chip ${s.no === sc.no ? "chip-accent" : ""}" data-action="scenario-select" data-subject="${esc(subject.id)}" data-no="${s.no}">Senaryo ${s.no} · ${s.total} soru</button>`).join("")}
    </div>
    <div class="card" style="padding:16px 18px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px">
        <strong style="font-family:var(--font-display);font-size:17px">Senaryo ${sc.no}</strong>
        <span class="chip chip-terra">${sc.total} soru · 100 puan</span>
      </div>
      ${grouped.map((g) => `
        <div class="topic-unit">
          <h3>${esc(g.unit || "Genel")}</h3>
          <div class="topic-list">
            ${g.items.map((it) => `<div class="topic-row">
              <span class="t-name">${esc(it.outcome)} ${it.code ? `<span class="small muted">· ${esc(it.code)}</span>` : ""}</span>
              <span class="puan">${it.count} soru</span>
            </div>`).join("")}
          </div>
        </div>`).join("")}
    </div>
    ${linksBlock}`;
}

function tabNotlar(subject) {
  const notes = store.list("notes").filter((n) => n.subjectId === subject.id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!notes.length) {
    return `<div class="empty"><strong>Henüz not yok</strong>Ders sırasında tuttuğun notları buraya ekle; telefon ve bilgisayar arasında eşitlenir.</div>
      <div style="margin-top:12px"><button class="btn" data-action="note-add" data-subject="${esc(subject.id)}">+ Not ekle</button></div>`;
  }
  return `
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
      <button class="btn btn-sm" data-action="note-add" data-subject="${esc(subject.id)}">+ Not ekle</button>
    </div>
    <div class="note-list">
      ${notes.map((n) => `
        <article class="note-card card">
          <h3>${esc(n.title || "Not")}</h3>
          <div class="note-meta">${esc(fmtDate(isoDate(new Date(n.updatedAt || Date.now()))))}</div>
          <div class="note-body clamped">${esc(n.body || "")}</div>
          <div class="note-foot">
            <button class="btn btn-ghost btn-sm" data-action="note-expand">Devamını oku</button>
            <div class="note-actions">
              <button class="icon-btn plain" data-action="note-edit" data-id="${esc(n.id)}" title="Düzenle" aria-label="Düzenle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
              <button class="icon-btn plain danger" data-action="note-del" data-id="${esc(n.id)}" title="Sil" aria-label="Sil">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
              </button>
            </div>
          </div>
        </article>`).join("")}
    </div>`;
}

function tabDosyalar(subject) {
  const files = store.list("files").filter((f) => f.subjectId === subject.id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const ses = store.getState().settings.session;
  const lib = LIBRARY[subject.id] || { books: [], questions: [] };
  const libSection = (items, kind, title) => {
    if (!items.length) return "";
    return `
      <div class="section-title" style="margin-top:0"><h2 style="font-size:15px">${title}</h2><span class="hint">${items.length} PDF</span></div>
      <div class="file-list" style="margin-bottom:14px">
        ${items.map((f) => `
          <a class="file-row" href="${encodeURI(f.path)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">
            <div class="f-icon" style="background:${kind === "book" ? "#2c5f8a18" : "#c4552d18"};color:${kind === "book" ? "#2c5f8a" : "#c4552d"}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            </div>
            <div class="f-main">
              <div class="f-name">${esc(f.name)}</div>
              <div class="f-meta">${fmtSize(f.size)} · ${kind === "book" ? "ders kitabı" : "örnek sorular"}</div>
            </div>
            <div class="f-actions"><span class="chip chip-quiet">Aç ↗</span></div>
          </a>`).join("")}
      </div>`;
  };

  return `
    <label class="upload-zone">
      <input type="file" accept="application/pdf,.pdf" multiple data-upload data-subject="${esc(subject.id)}" />
      <strong>PDF yükle</strong> · ders kitabı, senaryo, örnek soru…<br/>
      dosyalar bu cihazda saklanır${ses ? " ve hesabına eşitlenir" : ""}
    </label>
    ${libSection(lib.books, "book", "Kütüphane · ders kitabı")}
    ${libSection(lib.questions, "questions", "Örnek sorular · OGM Materyal")}
    ${files.length ? `<div class="section-title" style="margin-top:0"><h2 style="font-size:15px">Yüklediklerim</h2><span class="hint">${files.length}</span></div>
    <div class="file-list">
      ${files.map((f) => `
        <div class="file-row">
          <div class="f-icon" style="background:${esc(subject.color)}18;color:${esc(subject.color)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
          </div>
          <div class="f-main">
            <div class="f-name">${esc(f.name)}</div>
            <div class="f-meta">${fmtSize(f.size)} · ${esc(fmtDateShort(isoDate(new Date(f.updatedAt || Date.now()))))}${f.uploadedAt ? " · sunucuda" : ""}</div>
          </div>
          <div class="f-actions">
            <button class="icon-btn plain" data-action="file-open" data-id="${esc(f.id)}" title="Aç" aria-label="Aç">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button class="icon-btn plain danger" data-action="file-del" data-id="${esc(f.id)}" title="Sil" aria-label="Sil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
            </button>
          </div>
        </div>`).join("")}
    </div>` : (libSection(lib.books, "book", "") === "" && libSection(lib.questions, "questions", "") === "" ? `<div class="empty"><strong>PDF yok</strong>Resmî senaryoları ve ders kitaplarını buraya yükleyebilirsin.</div>` : "")}
    ${lib.books.length || lib.questions.length ? `<p class="small muted" style="margin-top:10px">Kütüphane dosyaları proje klasöründen gelir; siteyi yayınladığın yerde klasör de yüklüyse her cihazdan açılır.</p>` : ""}
  `;
}

const DERS_TABS = [
  ["konular", "Konular"],
  ["senaryolar", "Senaryolar"],
  ["notlar", "Notlar"],
  ["dosyalar", "PDF'ler"],
];

function viewDers(id, tab = "konular") {
  const subject = subjOf(id);
  if (!subject) return `<div class="empty"><strong>Ders bulunamadı</strong></div>`;
  const notes = store.list("notes").filter((n) => n.subjectId === id).length;
  const files = store.list("files").filter((f) => f.subjectId === id).length;
  const sc = KSDT[id] ? KSDT[id].scenarios.length : 0;

  const counts = { konular: "", senaryolar: sc ? String(sc) : "", notlar: notes ? String(notes) : "", dosyalar: files ? String(files) : "" };
  const body =
    tab === "senaryolar" ? tabSenaryolar(subject)
    : tab === "notlar" ? tabNotlar(subject)
    : tab === "dosyalar" ? tabDosyalar(subject)
    : tabKonular(subject);

  return `
    <a class="back-link" href="#/dersler">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
      Dersler
    </a>
    <div class="subject-head">
      <span class="dot-big" style="background:${esc(subject.color)}"></span>
      <h1>${esc(subject.name)}</h1>
    </div>
    <div class="sub muted small">${esc(subject.teacher || "")}</div>
    <div class="seg">
      ${DERS_TABS.map(([key, label]) => `<button class="${tab === key ? "active" : ""}" data-action="ders-tab" data-subject="${esc(id)}" data-tab="${key}">${label}${counts[key] ? `<span class="n">${counts[key]}</span>` : ""}</button>`).join("")}
    </div>
    <div>${body}</div>
  `;
}

function viewAyarlar() {
  const s = store.getState().settings;
  const signed = sync.isSignedIn();
  const configured = sync.isConfigured();
  const theme = s.theme || "light";
  const last = s.lastSyncAt ? new Date(s.lastSyncAt).toLocaleString("tr-TR") : "henüz eşitlenmedi";

  return `
    <div class="page-head"><div><h1>Ayarlar</h1><div class="sub">Profil, senkronizasyon ve yedekleme</div></div></div>
    <div class="settings-grid">

      <section class="settings-card card">
        <h2>Profil</h2>
        <p class="desc">Uygulamada görünen bilgiler.</p>
        <form data-form="profile-save">
          <div class="field"><label>Ad Soyad</label><input type="text" name="studentName" value="${esc(s.studentName || "")}" placeholder="Adın"/></div>
          <div class="field-row">
            <div class="field"><label>Sınıf</label><input type="text" name="className" value="${esc(s.className || "")}" placeholder="9/A"/></div>
            <div class="field"><label>Okul</label><input type="text" name="schoolName" value="${esc(s.schoolName || "")}" placeholder="Okulun"/></div>
          </div>
          <button class="btn btn-sm" type="submit">Kaydet</button>
        </form>
      </section>

      <section class="settings-card card">
        <h2>Senkronizasyon</h2>
        <p class="desc">Telefon ve bilgisayar arasında eşitlemek için ücretsiz bir Supabase hesabı kullanılır. Kurulum: README dosyasındaki adımlar + <span class="mono">supabase/schema.sql</span>.</p>

        <div class="auth-status ${signed ? "on" : ""}"><span class="dot"></span>${signed ? `Giriş yapıldı: ${esc(s.email || "")}` : "Giriş yapılmadı · veriler yalnızca bu cihazda"}</div>

        <form data-form="sync-config">
          <div class="field"><label>Supabase proje adresi</label>
            <input type="url" name="supabaseUrl" value="${esc(s.supabaseUrl || "")}" placeholder="https://xxxx.supabase.co"/></div>
          <div class="field"><label>Anon (public) anahtar</label>
            <input type="text" name="supabaseKey" value="${esc(s.supabaseKey || "")}" placeholder="eyJhbGci…"/></div>
          <button class="btn btn-ghost btn-sm" type="submit">Sunucu bilgilerini kaydet</button>
        </form>

        <hr class="divider"/>

        ${configured ? (signed ? `
          <div class="row-actions">
            <button class="btn" data-action="sync-now">Şimdi eşitle</button>
            <button class="btn btn-ghost" data-action="auth-out">Çıkış yap</button>
          </div>
          <p class="small muted" style="margin-top:10px">Son eşitleme: ${esc(last)}</p>
        ` : `
          <form data-form="auth">
            <div class="field"><label>E-posta</label><input type="email" name="email" required value="${esc(s.email || "")}" autocomplete="email"/></div>
            <div class="field"><label>Şifre</label><input type="password" name="password" required minlength="6" autocomplete="current-password"/></div>
            <div class="row-actions">
              <button class="btn" type="submit" name="mode" value="signin">Giriş yap</button>
              <button class="btn btn-ghost" type="submit" name="mode" value="signup">Hesap oluştur</button>
            </div>
            <p class="small muted" style="margin-top:10px">İlk kez kullanıyorsan önce "Hesap oluştur"; e-posta onayı istendiyse e-postandaki bağlantıya tıkladıktan sonra giriş yap.</p>
          </form>
        `) : `<p class="small muted">Önce sunucu adresini ve anahtarı kaydet.</p>`}
      </section>

      <section class="settings-card card">
        <h2>Yedekleme</h2>
        <p class="desc">Tüm verilerin tek bir JSON dosyasında. Eşitleme olmadan da cihazlar arasında taşıyabilirsin.</p>
        <div class="row-actions">
          <button class="btn btn-ghost" data-action="backup-export">Yedeği indir</button>
          <label class="btn btn-ghost" style="cursor:pointer">
            Yedekten yükle
            <input type="file" accept="application/json,.json" data-backup-import style="display:none"/>
          </label>
        </div>
      </section>

      <section class="settings-card card">
        <h2>Görünüm</h2>
        <p class="desc">Tema tercihi bu cihazda saklanır.</p>
        <div class="day-select" style="margin:0">
          <button class="chip ${theme === "light" ? "chip-accent" : ""}" data-action="theme-set" data-id="light">Açık</button>
          <button class="chip ${theme === "dark" ? "chip-accent" : ""}" data-action="theme-set" data-id="dark">Koyu</button>
          <button class="chip ${theme === "auto" ? "chip-accent" : ""}" data-action="theme-set" data-id="auto">Sistem</button>
        </div>
      </section>

      <section class="settings-card card">
        <h2>Uygulama</h2>
        <p class="desc">Telefona kurmak için tarayıcıda "Ana ekrana ekle" (Chrome: ⋮ menüsü → Ana ekrana ekle · iPhone Safari: Paylaş → Ana Ekrana Ekle) seçeneğini kullan. İnternet olmadan da açılır.</p>
        <div class="row-actions">
          <button class="btn btn-danger btn-sm" data-action="reset-all">Tüm verileri sıfırla</button>
        </div>
      </section>

    </div>
  `;
}

/* ---------- yönlendirme ---------- */

const NAV_ALIAS = { ders: "dersler" };

function parseHash() {
  const h = location.hash.replace(/^#\/?/, "") || "bugun";
  const [view, ...rest] = h.split("/");
  return { view, rest };
}

function render() {
  const { view, rest } = parseHash();
  const v = $("#view");
  let html = "";
  switch (view) {
    case "bugun": html = viewBugun(); break;
    case "sinavlar": html = viewSinavlar(); break;
    case "odevler": html = viewOdevler(); break;
    case "program": html = viewProgram(); break;
    case "dersler": html = viewDersler(); break;
    case "ders": html = viewDers(rest[0], rest[1] || "konular"); break;
    case "ayarlar": html = viewAyarlar(); break;
    default: html = viewBugun();
  }
  v.innerHTML = html;

  const navKey = NAV_ALIAS[view] || view;
  $$("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));

  const chip = $("#today-chip");
  if (chip) {
    const now = new Date();
    chip.textContent = `${DAY_NAMES[weekdayIndex(now)]}, ${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`;
  }
  updateSyncBadge();
}

/* ---------- eşitleme rozeti ---------- */

function setSyncBadge(state, text) {
  const badge = $("#sync-badge");
  const label = $("#sync-badge-text");
  if (badge) badge.dataset.state = state;
  if (label) label.textContent = text;
}

function updateSyncBadge() {
  if (!sync.isSignedIn()) { setSyncBadge("offline", "Yerel kayıt"); return; }
  let pending = 0;
  for (const c of store.COLLECTIONS) {
    for (const r of store.list(c, { includeDeleted: true })) {
      if ((r.syncedAt || 0) < (r.updatedAt || 0)) pending += 1;
    }
  }
  if (pending) setSyncBadge("pending", `${pending} değişiklik bekliyor`);
  else setSyncBadge("synced", "Eşitlendi");
}

async function runSync(silent = false) {
  if (!sync.isSignedIn()) {
    toast("Eşitlemek için Ayarlar'dan giriş yap", "err");
    if (!silent) location.hash = "#/ayarlar";
    return;
  }
  if (!navigator.onLine) {
    if (!silent) toast("İnternet yok · çevrimdışı çalışmaya devam edebilirsin", "err");
    return;
  }
  try {
    setSyncBadge("pending", "Eşitleniyor…");
    const res = await sync.syncNow((msg) => setSyncBadge("pending", msg));
    toast(`Eşitlendi · ${res.pushed} gönderildi, ${res.pulled} alındı`, "ok");
    render();
  } catch (err) {
    console.error(err);
    setSyncBadge("error", "Eşitleme hatası");
    if (!silent) toast(err.message || "Eşitleme başarısız", "err");
  }
}

/* ---------- form işleyicileri ---------- */

function examForm(exam = null) {
  openModal({
    title: exam ? "Sınavı düzenle" : "Sınav ekle",
    submitLabel: exam ? "Güncelle" : "Ekle",
    body: `
      <div class="field"><label>Ders</label><select name="subjectId" required>${subjectOptions(exam ? exam.subjectId : "")}</select></div>
      <div class="field-row">
        <div class="field"><label>Sınav adı</label><input type="text" name="title" value="${esc(exam ? exam.title : "")}" placeholder="1. Yazılı"/></div>
        <div class="field"><label>Tarih</label><input type="date" name="date" required value="${esc(exam ? exam.date : todayISO())}"/></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Saat</label><input type="time" name="time" value="${esc(exam ? exam.time : "")}"/></div>
        <div class="field"><label>Sınıf / salon</label><input type="text" name="room" value="${esc(exam ? exam.room : "")}" placeholder="ör. 9/A"/></div>
      </div>
      <div class="field"><label>Konular</label><textarea name="topics" placeholder="Sınavda sorumlu olduğun konular...">${esc(exam ? exam.topics : "")}</textarea></div>
    `,
    onSubmit: (fd) => {
      const data = Object.fromEntries(fd.entries());
      if (!data.date) { toast("Tarih gerekli", "err"); return; }
      store.upsert("exams", { id: exam ? exam.id : undefined, ...data });
      closeModal();
      toast(exam ? "Sınav güncellendi" : "Sınav eklendi", "ok");
    },
  });
}

function homeworkForm(hw = null) {
  openModal({
    title: hw ? "Ödevi düzenle" : "Ödev ekle",
    submitLabel: hw ? "Güncelle" : "Ekle",
    body: `
      <div class="field"><label>Ders</label><select name="subjectId" required>${subjectOptions(hw ? hw.subjectId : "")}</select></div>
      <div class="field"><label>Ödev</label><input type="text" name="title" required value="${esc(hw ? hw.title : "")}" placeholder="ör. sayfa 45–48 alıştırmalar"/></div>
      <div class="field"><label>Teslim günü</label><input type="date" name="due" required value="${esc(hw ? hw.due : todayISO())}"/></div>
      <div class="field"><label>Açıklama (isteğe bağlı)</label><textarea name="note" style="min-height:70px">${esc(hw ? hw.note : "")}</textarea></div>
    `,
    onSubmit: (fd) => {
      const data = Object.fromEntries(fd.entries());
      if (!data.title) { toast("Ödev başlığı gerekli", "err"); return; }
      store.upsert("homework", { id: hw ? hw.id : undefined, done: hw ? hw.done : false, ...data });
      closeModal();
      toast(hw ? "Ödev güncellendi" : "Ödev eklendi", "ok");
    },
  });
}

function noteForm(subjectId, note = null) {
  openModal({
    title: note ? "Notu düzenle" : "Not ekle",
    submitLabel: "Kaydet",
    body: `
      <div class="field"><label>Başlık</label><input type="text" name="title" value="${esc(note ? note.title : "")}" placeholder="ör. Üslü sayılar"></div>
      <div class="field"><label>Not</label><textarea name="body" style="min-height:180px" placeholder="...">${esc(note ? note.body : "")}</textarea></div>
    `,
    onSubmit: (fd) => {
      const data = Object.fromEntries(fd.entries());
      store.upsert("notes", { id: note ? note.id : undefined, subjectId, ...data });
      closeModal();
      toast("Not kaydedildi", "ok");
    },
  });
}

function topicForm(subjectId) {
  openModal({
    title: "Konu ekle",
    submitLabel: "Ekle",
    body: `
      <div class="field"><label>Konu adı</label><input type="text" name="name" required placeholder="ör. Fonksiyonlarda grafik yorumlama"/></div>
    `,
    onSubmit: (fd) => {
      const name = String(fd.get("name") || "").trim();
      if (!name) return;
      store.upsert("topics", { id: store.uid(), subjectId, unit: "Kendi eklediklerim", name, level: 0, custom: true });
      closeModal();
      toast("Konu eklendi", "ok");
    },
  });
}

function lessonForm(day, period) {
  const existing = store.list("lessons").find((l) => l.day === day && l.period === period);
  openModal({
    title: `${DAY_NAMES[day - 1]} · ${period}. ders`,
    submitLabel: "Kaydet",
    body: `
      <div class="field"><label>Ders</label><select name="subjectId">${subjectOptions(existing ? existing.subjectId : "", { all: true })}</select></div>
      <div class="field-row">
        <div class="field"><label>Öğretmen</label><input type="text" name="teacher" value="${esc(existing ? existing.teacher : "")}"/></div>
        <div class="field"><label>Sınıf</label><input type="text" name="room" value="${esc(existing ? existing.room : "")}"/></div>
      </div>
      ${existing ? `<p class="small muted">Dersi boş bırakmak için aşağıdaki "Dersi temizle" düğmesini kullan.</p>` : ""}
    `,
    onSubmit: (fd) => {
      const data = Object.fromEntries(fd.entries());
      if (!data.subjectId) { toast("Ders seç", "err"); return; }
      const times = PERIOD_TIMES[period - 1] || [];
      if (existing) {
        store.upsert("lessons", { ...existing, subjectId: data.subjectId, teacher: data.teacher, room: data.room });
      } else {
        store.upsert("lessons", { id: store.uid(), day, period, subjectId: data.subjectId, teacher: data.teacher, room: data.room, start: times[0] || "", end: times[1] || "" });
      }
      closeModal();
      toast("Program güncellendi", "ok");
    },
  });
}

/* ---------- olaylar ---------- */

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;

  switch (action) {
    case "modal-close": closeModal(); break;

    case "theme-toggle": {
      const cur = store.getState().settings.theme || "light";
      store.saveSettings({ theme: resolveTheme(cur) === "dark" ? "light" : "dark" });
      applyTheme();
      break;
    }
    case "theme-set":
      store.saveSettings({ theme: el.dataset.id });
      applyTheme();
      break;

    case "ders-tab": location.hash = `#/ders/${el.dataset.subject}/${el.dataset.tab}`; break;
    case "scenario-select":
      scenarioSel[el.dataset.subject] = Number(el.dataset.no);
      render();
      break;

    /* görevler */
    case "task-toggle": {
      const t = store.find("tasks", id);
      if (t) store.patch("tasks", id, { done: !t.done });
      break;
    }
    case "task-del": store.remove("tasks", id); break;

    /* ödevler */
    case "hw-add": homeworkForm(); break;
    case "hw-edit": { const h = store.find("homework", id); if (h) homeworkForm(h); break; }
    case "hw-del": if (confirm("Ödev silinsin mi?")) store.remove("homework", id); break;
    case "hw-toggle": { const h = store.find("homework", id); if (h) store.patch("homework", id, { done: !h.done }); break; }
    case "hw-filter": hwFilter = id; render(); break;

    /* sınavlar */
    case "exam-add": examForm(); break;
    case "exam-edit": { const x = store.find("exams", id); if (x) examForm(x); break; }
    case "exam-del": if (confirm("Sınav silinsin mi?")) store.remove("exams", id); break;

    /* program */
    case "lesson-edit": lessonForm(Number(el.dataset.day), Number(el.dataset.period)); break;

    /* konular */
    case "topic-cycle": {
      const cur = Number(el.dataset.level || 0);
      const next = (cur + 1) % 3;
      store.upsert("topics", {
        id,
        subjectId: el.dataset.subject,
        unit: el.dataset.unit,
        name: el.dataset.name,
        level: next,
        custom: !id.includes("::"),
      });
      break;
    }
    case "topic-add": topicForm(el.dataset.subject); break;
    case "topic-del": store.remove("topics", id); break;

    /* notlar */
    case "note-add": noteForm(el.dataset.subject); break;
    case "note-edit": { const n = store.find("notes", id); if (n) noteForm(n.subjectId, n); break; }
    case "note-del": if (confirm("Not silinsin mi?")) store.remove("notes", id); break;
    case "note-expand": {
      const body = el.closest(".note-card")?.querySelector(".note-body");
      if (body) {
        const open = body.classList.toggle("open");
        body.classList.toggle("clamped", !open);
        el.textContent = open ? "Daralt" : "Devamını oku";
      }
      break;
    }

    /* dosyalar */
    case "file-open": openFile(id); break;
    case "file-del": {
      if (!confirm("Dosya silinsin mi? (diğer cihazlarda da silinir)")) break;
      store.remove("files", id);
      await deleteFile(id);
      toast("Dosya silindi");
      break;
    }

    /* eşitleme */
    case "sync-now": runSync(); break;
    case "auth-out":
      await sync.signOut();
      toast("Çıkış yapıldı");
      render();
      break;

    /* yedekleme */
    case "backup-export": exportBackup(); break;
    case "reset-all":
      if (confirm("TÜM veriler silinecek (notlar, ödevler, PDF'ler). Emin misin?")) {
        localStorage.removeItem("dersProgrami.v1");
        indexedDB.deleteDatabase("dersProgramiFiles");
        location.reload();
      }
      break;
  }
});

document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-form]");
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);

  switch (form.dataset.form) {
    case "task-add": {
      const text = String(fd.get("text") || "").trim();
      if (!text) return;
      store.upsert("tasks", { id: store.uid(), text, subjectId: fd.get("subjectId") || "", date: todayISO(), done: false });
      form.reset();
      break;
    }
    case "profile-save":
      store.saveSettings({
        studentName: fd.get("studentName"),
        className: fd.get("className"),
        schoolName: fd.get("schoolName"),
      });
      toast("Profil kaydedildi", "ok");
      break;
    case "sync-config":
      store.saveSettings({
        supabaseUrl: String(fd.get("supabaseUrl") || "").trim(),
        supabaseKey: String(fd.get("supabaseKey") || "").trim(),
      });
      toast("Sunucu bilgileri kaydedildi", "ok");
      render();
      break;
    case "auth": {
      const email = String(fd.get("email") || "").trim();
      const password = String(fd.get("password") || "");
      const mode = e.submitter ? e.submitter.value : "signin";
      authFlow(mode, email, password);
      break;
    }
  }
});

document.addEventListener("change", async (e) => {
  const input = e.target;

  if (input.matches("[data-upload]")) {
    const subjectId = input.dataset.upload;
    const files = [...input.files];
    let ok = 0;
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
        toast(`${file.name}: sadece PDF`, "err");
        continue;
      }
      const id = store.uid();
      await putFile(id, file);
      store.upsert("files", { id, subjectId, name: file.name, size: file.size, mime: "application/pdf", uploadedAt: 0 });
      ok += 1;
    }
    input.value = "";
    if (ok) toast(`${ok} dosya eklendi`, "ok");
  }

  if (input.matches("[data-backup-import]")) {
    const file = input.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      toast("Yedek yüklendi", "ok");
    } catch (err) {
      toast("Yedek yüklenemedi: " + err.message, "err");
    }
    input.value = "";
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

window.addEventListener("hashchange", () => {
  closeModal();
  render();
});

/* ---------- dosya işlemleri ---------- */

async function openFile(id) {
  const f = store.find("files", id);
  let blob = await getFile(id);
  if (!blob && f && sync.isSignedIn() && f.uploadedAt) {
    const userId = store.getState().settings.session.user_id;
    try {
      toast("Dosya indiriliyor…");
      blob = await sync.downloadFile(userId, id);
      if (blob) await putFile(id, blob);
    } catch (err) {
      toast("İndirilemedi: " + err.message, "err");
    }
  }
  if (!blob) {
    toast("Dosya bu cihazda yok; önce eşitle", "err");
    return;
  }
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function exportBackup() {
  const blob = new Blob([store.exportJSON()], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ders-programi-yedek-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Yedek indirildi", "ok");
}

async function authFlow(mode, email, password) {
  try {
    if (mode === "signup") {
      const res = await sync.signUp(email, password);
      if (res.confirmNeeded) {
        toast("Hesap oluşturuldu · e-postandaki onay bağlantısına tıkla, sonra giriş yap", "ok");
      } else {
        toast("Hesap oluşturuldu ve giriş yapıldı", "ok");
      }
    } else {
      await sync.signIn(email, password);
      toast("Giriş yapıldı", "ok");
    }
    render();
    if (sync.isSignedIn()) runSync(true);
  } catch (err) {
    toast(err.message || "Giriş başarısız", "err");
  }
}

/* ---------- başlangıç ---------- */

// İlk açılışta ülke geneli sınav tarihini ekle
(function seedKnownExams() {
  const exams = store.list("exams");
  for (const d of OYSS_DATES) {
    if (!exams.some((e) => e.subjectId === d.subjectId && e.date === d.date)) {
      store.upsert("exams", { id: `E${d.subjectId}-${d.date}`, subjectId: d.subjectId, title: d.title, date: d.date, time: "", room: "", topics: d.note || "" }, { silent: true });
    }
  }
})();

store.subscribe(() => render());
render();

// Çevrimiçiyse sessizce eşitle; internet geri gelince otomatik eşitle
if (sync.isSignedIn()) {
  setTimeout(() => runSync(true), 1200);
}
window.addEventListener("online", () => {
  if (sync.isSignedIn()) runSync(true);
});

// Çevrimdışı kullanım (service worker)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("SW kaydı başarısız:", err));
  });
}
