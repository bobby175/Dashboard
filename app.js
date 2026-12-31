/* Catalyst — Web App (PWA)
 *
 * Sinkron dua arah dengan aplikasi Android lewat backend yang sama (Apps Script Web App
 * + Webhook Secret). Bisa dipasang seperti aplikasi dan dipakai untuk menambah / mengubah /
 * menghapus transaksi, transfer, hutang & cicilan, budget, goal tabungan, dan transaksi berulang.
 *
 * Scan foto struk kamera tetap khusus di aplikasi HP; web menyediakan Catat Suara / Kalimat Cepat,
 * Dompet Terkelompok, serta manajemen Hutang & Riwayat Cicilan penuh.
 *
 * Tidak ada server sendiri: semua request langsung ke URL Apps Script milik pengguna.
 */
"use strict";

const APP_VERSION = "3.9.14";
const APK_FILENAME = "Catalyst-v3.9.14-release.apk";
const APK_SIZE_LABEL = "~37,5 MB";
function apkDownloadUrl() {
  return (typeof window !== "undefined" && window.CATALYST_APK_URL && String(window.CATALYST_APK_URL).trim())
    ? String(window.CATALYST_APK_URL).trim()
    : `https://raw.githubusercontent.com/bobby175/FileApk/main/Catalyst/${APK_FILENAME}`;
}
function isAndroidDevice() {
  const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
  if (/iPad|iPhone|iPod|Windows|Macintosh|Mac OS X/i.test(ua)) return false;
  return /Android/i.test(ua);
}

const LS_KEY = "ck_dashboard_config_v1";
const LS_HIDE = "ck_dashboard_hide";
const LS_ACCOUNT_ORDER = "ck_dashboard_account_order";
const LS_WEB_LOCK_CFG = "ck_dashboard_web_lock_v1";
const SS_WEB_LOCK_UNLOCKED = "ck_dashboard_web_unlocked_v1";
const SS_WEB_LOCK_LAST_ACT = "ck_dashboard_web_last_act_v1";
const LS_FLOATING_AI_POS = "ck_dashboard_floating_ai_pos_v1";
const LS_MONEY_ORDER = "ck_dashboard_money_order_v1";
const LS_MONEY_HIDDEN = "ck_dashboard_money_hidden_v1";
const LS_CUSTOM_CATEGORIES = "ck_dashboard_custom_categories_v1";
const LS_CUSTOM_BLOCK_RULES = "ck_dashboard_custom_block_rules_v1";
const LS_ADDED_ACCOUNTS = "ck_dashboard_added_accounts_v1";
const LS_ACCOUNT_PREFS_AT = "ck_dashboard_account_prefs_at_v1";
const LS_ACCOUNT_PREFS_DIRTY = "ck_dashboard_account_prefs_dirty_v1";
const LS_ACCOUNT_PREFS_SYNCED_URL = "ck_dashboard_account_prefs_synced_url_v1";
const LS_THEME = "ck_dashboard_theme";
const LS_PALETTE = "ck_dashboard_palette";
const LS_EXPORT_OPTS = "ck_dashboard_export_opts_v1";
const LS_CACHE = "ck_dashboard_cache_v1";
const LS_NOTIFY = "ck_dashboard_notify";
const LS_INSTALL_DISMISS = "ck_dashboard_install_dismissed";
const LS_STATS_PREFS = "ck_dashboard_stats_prefs_v1";
const LS_RECEPTION_MODE = "ck_dashboard_reception_mode";
const LS_ENVELOPE_CFG = "ck_dashboard_envelope_cfg";
const LS_BUSINESS_MODE = "ck_dashboard_business_mode";
const LS_BUSINESS_CFG = "ck_dashboard_business_cfg";
const LS_GEMINI_KEY = "ck_dashboard_gemini_key";
const LS_NO_SPEND = "ck_dashboard_no_spend_v1";
const LS_NO_SPEND_PENDING = "ck_dashboard_no_spend_pending_v1";
const LS_NO_SPEND_SYNCED_URL = "ck_dashboard_no_spend_synced_url_v1";
const LS_HOME_TICKER_MODE = "ck_dashboard_home_ticker_mode_v1";
const LS_NONCRYPTO_MANUAL_PRICES = "ck_dashboard_noncrypto_prices_v1";

function loadHomeTickerMode() {
  try {
    return localStorage.getItem(LS_HOME_TICKER_MODE) === "non_crypto" ? "non_crypto" : "crypto";
  } catch (e) { return "crypto"; }
}
function saveHomeTickerMode(mode) {
  const clean = mode === "non_crypto" ? "non_crypto" : "crypto";
  state.homeTickerMode = clean;
  try { localStorage.setItem(LS_HOME_TICKER_MODE, clean); } catch (e) { /* abaikan */ }
  return clean;
}
function loadNonCryptoManualPrices() {
  try {
    const obj = JSON.parse(localStorage.getItem(LS_NONCRYPTO_MANUAL_PRICES) || "{}");
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch (e) { /* abaikan */ }
  return {};
}
function saveNonCryptoManualPrice(coinId, priceIdr) {
  const id = String(coinId || "").trim().toLowerCase();
  if (!id || !(priceIdr > 0)) return;
  const map = loadNonCryptoManualPrices();
  map[id] = Number(priceIdr);
  try { localStorage.setItem(LS_NONCRYPTO_MANUAL_PRICES, JSON.stringify(map)); } catch (e) { /* abaikan */ }
}
function isNonCryptoAssetWeb(coinId) {
  if (window.CatalystCatalog && typeof window.CatalystCatalog.isNonCryptoId === "function") {
    return window.CatalystCatalog.isNonCryptoId(coinId);
  }
  return /^(gold|idx|us|mf|bond|nc):/i.test(String(coinId || "").trim());
}

function loadNoSpendDates() {
  try {
    const arr = JSON.parse(localStorage.getItem(LS_NO_SPEND) || "[]");
    if (Array.isArray(arr)) return [...new Set(arr.map((s) => String(s || "").trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))].sort();
  } catch (e) { /* abaikan */ }
  return [];
}

function saveNoSpendDates(arr) {
  const clean = [...new Set((arr || []).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))].sort().slice(-400);
  try { localStorage.setItem(LS_NO_SPEND, JSON.stringify(clean)); } catch (e) { /* abaikan */ }
  return clean;
}

function loadNoSpendPending() {
  try {
    const obj = JSON.parse(localStorage.getItem(LS_NO_SPEND_PENDING) || "{}");
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch (e) { /* abaikan */ }
  return {};
}

function saveNoSpendPending(map) {
  try {
    if (!map || Object.keys(map).length === 0) localStorage.removeItem(LS_NO_SPEND_PENDING);
    else localStorage.setItem(LS_NO_SPEND_PENDING, JSON.stringify(map));
  } catch (e) { /* abaikan */ }
}

function loadEnvelopeCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_ENVELOPE_CFG) || "null");
    if (raw && raw.url && raw.secret) return { url: String(raw.url).trim(), secret: String(raw.secret).trim() };
  } catch (e) { /* abaikan */ }
  return null;
}

function loadBusinessCfg() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_BUSINESS_CFG) || "null");
    if (raw && raw.url && raw.secret) return { url: String(raw.url).trim(), secret: String(raw.secret).trim() };
  } catch (e) { /* abaikan */ }
  return null;
}

function loadGeminiKey() {
  try { return String(localStorage.getItem(LS_GEMINI_KEY) || "").trim(); } catch (e) { return ""; }
}
const vertexExpressKeyCache = Object.create(null);

function validateGeminiApiKeyFormatWeb(rawKey) {
  const clean = String(rawKey || "").trim();
  if (!clean) return { ok: false, message: "API Key Gemini kosong." };
  if (/\s/.test(clean)) {
    return { ok: false, message: "API Key tidak boleh mengandung spasi atau baris baru. Salin ulang key utuh dari Google AI Studio." };
  }
  if (clean.includes("...")) {
    return { ok: false, message: "API Key masih berupa contoh/placeholder. Salin API Key asli dari aistudio.google.com/apikey." };
  }
  const okLegacy = /^AIza[0-9A-Za-z_-]{31,80}$/.test(clean);
  const okAq = /^AQ\.[0-9A-Za-z_.-]{20,250}$/.test(clean);
  if (!okLegacy && !okAq) {
    if (!clean.startsWith("AIza") && !clean.startsWith("AQ.")) {
      return { ok: false, message: "Format API Key Gemini tidak valid — harus diawali \"AIza...\" atau \"AQ....\"." };
    }
    return { ok: false, message: `Panjang atau karakter API Key Gemini tidak valid (${clean.length} karakter). Pastikan key disalin utuh.` };
  }
  return { ok: true, key: clean };
}

async function fetchGeminiGenerateContentWeb(rawKey, payload) {
  const clean = String(rawKey || "").trim();
  const enc = encodeURIComponent(clean);
  const devUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${enc}`;
  const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${enc}`;
  const body = JSON.stringify(payload);
  const isAq = clean.startsWith("AQ.");

  if (isAq && vertexExpressKeyCache[clean]) {
    return fetch(vertexUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  }
  const resp = await fetch(devUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  if (resp.ok || !isAq) return resp;

  const clonedText = await resp.clone().text().catch(() => "");
  const isLeaked = /reported as leaked|leaked/i.test(clonedText);
  if (!isLeaked && [400, 401, 403, 404].includes(resp.status)) {
    const vResp = await fetch(vertexUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (vResp.ok) {
      vertexExpressKeyCache[clean] = true;
      return vResp;
    }
    return vResp.status !== 404 ? vResp : resp;
  }
  return resp;
}

async function validateGeminiApiKeyLiveWeb(rawKey) {
  const fmt = validateGeminiApiKeyFormatWeb(rawKey);
  if (!fmt.ok) return fmt;
  const clean = fmt.key;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, message: "Tidak bisa memverifikasi API Key saat offline. Sambungkan internet lalu coba lagi." };
  }
  try {
    const resp = await fetchGeminiGenerateContentWeb(clean, {
      contents: [{ parts: [{ text: "ok" }] }],
      generationConfig: { maxOutputTokens: 1, thinkingConfig: { thinkingBudget: 0 } },
    });
    if (resp.ok) {
      return {
        ok: true,
        key: clean,
        message: vertexExpressKeyCache[clean]
          ? "API Key Gemini (Vertex AI AQ.) valid & aktif ✓"
          : "API Key Gemini valid & aktif ✓",
      };
    }
    let bodyText = "";
    try { bodyText = await resp.text(); } catch (e) {}
    const lower = bodyText.toLowerCase();
    if (lower.includes("reported as leaked") || lower.includes("leaked")) {
      return { ok: false, message: "API Key Gemini ini diblokir Google karena terdeteksi bocor. Buat API Key baru gratis di aistudio.google.com/apikey." };
    }
    if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || (resp.status === 400 && lower.includes("api key"))) {
      return { ok: false, message: "API Key Gemini tidak valid. Periksa kembali atau buat kunci baru di aistudio.google.com/apikey." };
    }
    if (resp.status === 401) {
      return { ok: false, message: "API Key tidak terautentikasi (401). Jika key AQ. baru saja dibuat, tunggu ±1 menit hingga aktif lalu coba lagi." };
    }
    if (resp.status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
      return { ok: false, message: "API Key tidak dapat diverifikasi karena kuota/limit sedang penuh (429). Coba beberapa saat lagi atau gunakan kunci baru." };
    }
    if (resp.status === 403) {
      return { ok: false, message: "Akses API Key Gemini ditolak Google (403). Pastikan kunci aktif & tidak dibatasi." };
    }
    return { ok: false, message: `Verifikasi API Key gagal (HTTP ${resp.status}). Periksa kembali API Key Anda.` };
  } catch (err) {
    return { ok: false, message: "Gagal menghubungi server Google Gemini untuk verifikasi. Periksa koneksi internet lalu coba lagi." };
  }
}

const DEFAULT_STATS_SECTIONS = [
  "insights", "heatmap", "cashflow", "category", "wallets", "merchants", "compare", "progress", "export"
];
const STATS_SECTIONS_META = {
  insights: { emoji: "💡", title: "Ringkasan & Insight Pintar", desc: "Rasio tabungan, tren bulan lalu, hari terboros" },
  heatmap: { emoji: "🗓️", title: "Kalender Pengeluaran Harian", desc: "Peta intensitas jajan tgl 1–31" },
  cashflow: { emoji: "🌊", title: "Grafik Arus Kas", desc: "Pemasukan vs pengeluaran (Area / Batang)" },
  category: { emoji: "🍩", title: "Donut & Rincian Kategori", desc: "Breakdown pengeluaran & pemasukan" },
  wallets: { emoji: "👛", title: "Pengeluaran per Dompet", desc: "Porsi pemakaian BCA, DANA, Tunai, dll" },
  merchants: { emoji: "🏪", title: "Merchant Teratas", desc: "Tempat paling sering transaksi bulan ini" },
  compare: { emoji: "📈", title: "Dibanding Bulan Lalu", desc: "Perbandingan kategori MoM" },
  progress: { emoji: "🎯", title: "Progress Budget & Goal", desc: "Ringkasan target keuangan bulan ini" },
  export: { emoji: "📄", title: "Ekspor Laporan Bulanan", desc: "Unduh PDF / CSV laporan resmi" },
};
const STATS_TAB_GROUPS = {
  flow: ["insights", "cashflow", "heatmap"],
  category: ["category", "wallets", "merchants", "compare"],
  target: ["progress", "export"],
};

function sanitizeStatsPrefs(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const validSet = new Set(DEFAULT_STATS_SECTIONS);
  const rawOrder = Array.isArray(src.sectionOrder) ? src.sectionOrder : [];
  const seen = new Set();
  const sectionOrder = [];
  rawOrder.forEach((id) => { if (validSet.has(id) && !seen.has(id)) { seen.add(id); sectionOrder.push(id); } });
  DEFAULT_STATS_SECTIONS.forEach((id) => { if (!seen.has(id)) sectionOrder.push(id); });
  const rawEnabled = Array.isArray(src.enabledSections) ? src.enabledSections.filter((id) => validSet.has(id)) : DEFAULT_STATS_SECTIONS;
  return {
    useTabs: !!src.useTabs,
    useBarChart: !!src.useBarChart,
    showHeroSavingsRing: src.showHeroSavingsRing !== false,
    enabledSections: rawEnabled.length > 0 ? [...new Set(rawEnabled)] : [...DEFAULT_STATS_SECTIONS],
    sectionOrder,
  };
}

function loadStatsPrefs() {
  try { return sanitizeStatsPrefs(JSON.parse(localStorage.getItem(LS_STATS_PREFS) || "null")); }
  catch (e) { return sanitizeStatsPrefs(null); }
}
function saveStatsPrefs() {
  state.statsPrefs = sanitizeStatsPrefs(state.statsPrefs);
  try { localStorage.setItem(LS_STATS_PREFS, JSON.stringify(state.statsPrefs)); } catch (e) { /* abaikan */ }
}

const API_TIMEOUT_MS = 45000;
const HOME_LIST_LIMIT = 30;

// Kategori & akun sama dengan aplikasi Android (ui/Categories.kt & ui/Accounts.kt)
const CATEGORY_LIST = ["Makanan", "Belanja", "Transportasi", "Kesehatan", "Hiburan", "Tagihan", "Gaji", "Bonus", "Lainnya"];
const CATEGORY_STYLES = {
  Makanan: { emoji: "🍜", c: "#EA580C", bg: "#FFEDD5" },
  Belanja: { emoji: "🛍️", c: "#DB2777", bg: "#FCE7F3" },
  Transportasi: { emoji: "🛵", c: "#2563EB", bg: "#DBEAFE" },
  Kesehatan: { emoji: "💊", c: "#059669", bg: "#D1FAE5" },
  Hiburan: { emoji: "🎬", c: "#7C3AED", bg: "#EDE9FE" },
  Tagihan: { emoji: "🧾", c: "#0891B2", bg: "#CFFAFE" },
  Gaji: { emoji: "💰", c: "#15803D", bg: "#DCFCE7" },
  Bonus: { emoji: "🎁", c: "#CA8A04", bg: "#FEF9C3" },
  Lainnya: { emoji: "✨", c: "#A04FD6", bg: "#F3E8FF" },
  Transfer: { emoji: "🔁", c: "#8E5BD8", bg: "#EFE4FF" },
  "Saldo Awal": { emoji: "🏦", c: "#059669", bg: "#D1FAE5" },
  "Penyesuaian Saldo": { emoji: "⚖️", c: "#0284C7", bg: "#E0F2FE" },
  Hutang: { emoji: "🤝", c: "#E11D48", bg: "#FFE4E6" },
  Piutang: { emoji: "🤝", c: "#047857", bg: "#D1FAE5" },
};

const DEFAULT_ACCOUNT_ORDER = window.CatalystCatalog ? window.CatalystCatalog.DEFAULT_ORDER : ["Tunai", "DANA", "GoPay", "OVO", "ShopeePay", "BCA", "Mandiri", "BRI", "BNI", "Kartu Kredit", "Lainnya"];
const ACCOUNT_GROUP_META = window.CatalystCatalog ? window.CatalystCatalog.ACCOUNT_GROUP_META : {
  EWALLET: { title: "E-Wallet", tabLabel: "E-Wallet" },
  DIGITAL_BANK: { title: "Bank Digital", tabLabel: "Bank Digital" },
  BANK: { title: "Bank Konvensional", tabLabel: "Bank" },
  OTHER: { title: "Tunai & Lainnya", tabLabel: "Tunai" },
};
// Akun tabungan goal memakai ikon toples tabungan (bukan celengan babi)
const GOAL_ACCOUNT_STYLE = { emoji: "💰", svg: "i-jar", c: "#C9367A", bg: "#FFE3F0", group: "OTHER", catLabel: "Tabungan" };
const JAR_ICON = `<svg class="art" aria-hidden="true"><use href="#i-jar"/></svg>`;

const FREQ_LABEL = { DAILY: "Harian", WEEKLY: "Mingguan", MONTHLY: "Bulanan", YEARLY: "Tahunan" };
const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]; // 1..7 (sama dengan app)
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const PALETTE = ["#EC4899", "#8B5CF6", "#F59E0B", "#10B981", "#38BDF8", "#FB7185", "#C084FC", "#84CC16", "#FB923C"];

const state = {
  url: "",
  secret: "",
  localMode: false,
  regMode: "local",
  regStep: "choose",
  regPendingCloud: null,
  regInitialRows: [{ wallet: "Tunai", amountRaw: "" }],
  telegram: null, // { token, chatId } dari file config (opsional)
  transactions: [],
  budgets: [],
  goals: [],
  recurring: [],
  debts: [],
  debtPayments: [],
  envelopes: [],
  gifts: [],
  crypto: [],
  bankPockets: [],
  bankDeposits: [],
  creditCards: [],
  creditInstallments: [],
  businessTransactions: [],
  bizMonth: currentYM(),
  bizTab: "tx",
  bizFilterType: "ALL",
  bizSearch: "",
  vaultBank: "Krom Bank",
  vaultTab: "pockets",
  cryptoQuotes: {},
  cryptoUsdIdr: 16200,
  cryptoSource: "",
  nonCryptoSource: "",
  cryptoLastFetch: 0,
  cryptoSearch: "",
  investMode: "crypto",
  nonCryptoCat: "all",
  homeTickerMode: loadHomeTickerMode(),
  envTab: "in",
  envSort: "newest",
  envReplyFilter: "all",
  envSearch: "",
  debtTab: "HUTANG",
  debtFilter: "ALL",
  loadedAt: 0,
  loading: false,
  page: "home",
  month: currentYM(), // bulan untuk Riwayat & Statistik
  budgetMonth: currentYM(),
  gran: "harian",
  statsTab: "flow",
  statsCatType: "EXPENSE",
  statsSelectedDay: null,
  statsPrefs: loadStatsPrefs(),
  receptionMode: false,
  envCfg: loadEnvelopeCfg(),
  businessMode: localStorage.getItem(LS_BUSINESS_MODE) === "1",
  bizCfg: loadBusinessCfg(),
  geminiKey: loadGeminiKey(),
  home: { tipe: null, akun: null, q: "", sort: "newest" },
  hist: { tipe: null, akun: null, q: "", sort: "newest" },
  hide: localStorage.getItem(LS_HIDE) === "1",
  theme: localStorage.getItem(LS_THEME) || "system",
  palette: localStorage.getItem(LS_PALETTE) || "berry",
  notify: localStorage.getItem(LS_NOTIFY) !== "0",
};

let cashflowChart = null;
let categoryChart = null;
let deferredInstallPrompt = null;
let refreshTimer = null;

// Layar PC (≥ 1024px): sidebar, ringkasan samping di Home, riwayat dalam bentuk tabel
const desktopQuery = window.matchMedia("(min-width: 1024px)");
function isDesktop() { return desktopQuery.matches; }

// ---------------- Utils: tanggal ----------------
function pad2(n) { return String(n).padStart(2, "0"); }
function currentYM() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function nowHms() {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
function addMonths(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function monthLabel(ym) {
  const [y, m] = (ym || "").split("-").map(Number);
  return `${MONTHS[m - 1] || m} ${y}`;
}
function ymOf(iso) { return (iso || "").slice(0, 7); }
function parseIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}
function isoOf(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }
function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function addDaysIso(iso, n) {
  const p = parseIso(iso);
  if (!p) return iso;
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10);
}
/** 1 = Senin ... 7 = Minggu (sama dengan aplikasi). */
function weekdayOf(iso) {
  const p = parseIso(iso);
  if (!p) return 1;
  const js = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); // 0 = Minggu
  return js === 0 ? 7 : js;
}
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function dateLabel(iso, withYear = false) {
  const p = parseIso(iso);
  if (!p) return iso || "-";
  const d = new Date(p.y, p.m - 1, p.d);
  return d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}
function longDateLabel(iso) {
  const p = parseIso(iso);
  if (!p) return iso || "-";
  return new Date(p.y, p.m - 1, p.d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
function monthsBetween(fromIso, toIso) {
  const a = parseIso(fromIso);
  const b = parseIso(toIso);
  if (!a || !b) return 0;
  return (b.y - a.y) * 12 + (b.m - a.m);
}
function greeting() {
  const h = new Date().getHours();
  if (h >= 4 && h <= 10) return "Selamat pagi ☀️";
  if (h >= 11 && h <= 14) return "Selamat siang 🌤️";
  if (h >= 15 && h <= 17) return "Selamat sore 🌇";
  return "Selamat malam 🌙";
}

// ---------------- Utils: angka & teks ----------------
function fmtRpRaw(n) {
  const v = Number(n) || 0;
  const neg = v < 0 ? "-" : "";
  return "Rp " + neg + Math.abs(Math.round(v)).toLocaleString("id-ID");
}
function fmtCryptoRp(n) {
  const v = Number(n) || 0;
  const neg = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a === 0) return "Rp 0";
  if (a >= 100) return "Rp " + neg + Math.round(a).toLocaleString("id-ID");
  if (a >= 1) return "Rp " + neg + a.toFixed(2).replace(".", ",");
  if (a >= 0.01) return "Rp " + neg + a.toFixed(3).replace(".", ",");
  return "Rp " + neg + a.toFixed(5).replace(".", ",");
}
function fmtCryptoTickerPrice(n) {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  if (a >= 1e9) return "Rp " + (v / 1e9).toFixed(2).replace(".", ",") + "M";
  if (a >= 1e7) return "Rp " + (v / 1e6).toFixed(1).replace(".", ",") + "jt";
  if (a >= 1e6) return "Rp " + (v / 1e6).toFixed(2).replace(".", ",") + "jt";
  if (a >= 1e4) return "Rp " + (v / 1e3).toFixed(1).replace(".", ",") + "rb";
  if (a >= 100) return "Rp " + Math.round(v).toLocaleString("id-ID");
  if (a >= 1) return "Rp " + v.toFixed(2).replace(".", ",");
  if (a >= 0.01) return "Rp " + v.toFixed(3).replace(".", ",");
  return "Rp " + v.toFixed(5).replace(".", ",");
}
function fmtRp(n) { return state.hide ? "Rp ••••••" : fmtRpRaw(n); }
function fmtCompactSignedPct(pct) {
  const clamped = clamp(pct, -999, 999);
  const sign = clamped > 0 ? "+" : clamped < 0 ? "-" : "";
  const mag = Math.abs(clamped);
  let num;
  if (mag >= 10) {
    num = String(Math.round(mag));
  } else {
    const r1 = Math.round(mag * 10) / 10;
    num = r1 % 1 === 0 ? String(Math.round(r1)) : r1.toFixed(1).replace(".", ",");
  }
  return `${sign}${num}%`;
}
function formatMonthlyAssetGrowth(net, currentBalance = NaN) {
  if (state.hide) return { text: "••••", cls: "", dir: "↗" };
  const v = Number(net);
  const rounded = Number.isFinite(v) ? Math.round(v) : 0;
  let pctSuffix = "";
  const bal = Number(currentBalance);
  if (rounded !== 0 && Number.isFinite(bal)) {
    const startAsset = bal - v;
    const base = startAsset > 0 ? startAsset : (bal > 0 ? bal : 0);
    if (base > 0) {
      const pct = (v / base) * 100;
      if (Number.isFinite(pct) && Math.abs(pct) >= 0.05) {
        pctSuffix = ` (${fmtCompactSignedPct(pct)})`;
      }
    }
  }
  if (rounded > 0) return { text: `▲ +${fmtRpRaw(rounded)}${pctSuffix}`, cls: "pos", dir: "↗" };
  if (rounded < 0) return { text: `▼ -${fmtRpRaw(Math.abs(rounded))}${pctSuffix}`, cls: "neg", dir: "↘" };
  return { text: fmtRpRaw(0), cls: "", dir: "↗" };
}
function formatMomDelta(current, previous) {
  if (state.hide) return { text: "••••", cls: "" };
  const cur = Number(current);
  const prev = Number(previous);
  if (!Number.isFinite(cur) || !Number.isFinite(prev) || prev <= 0) {
    return { text: "Bulan ini", cls: "" };
  }
  const pct = ((cur - prev) / prev) * 100;
  if (!Number.isFinite(pct)) return { text: "Bulan ini", cls: "" };
  const rounded = Math.round(clamp(pct, -999, 999));
  if (rounded > 0) return { text: `+${rounded}% dari bln lalu`, cls: "pos" };
  if (rounded < 0) return { text: `${rounded}% dari bln lalu`, cls: "neg" };
  return { text: "Sama dgn bln lalu", cls: "" };
}
function shortRp(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace(".", ",") + "M";
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace(".", ",") + "jt";
  if (a >= 1e3) return Math.round(n / 1e3) + "rb";
  return String(Math.round(n));
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function uuid() {
  if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function sameText(a, b) { return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase(); }
function extractTags(text) { return [...new Set((String(text || "").match(/#[\p{L}\p{N}_-]+/gu) || []).map((t) => t.slice(1)))]; }

function isTransfer(t) { return (t.kategori || "").toLowerCase() === "transfer"; }
function isInitialBalance(t) {
  const cat = (t.kategori || "").toLowerCase();
  return cat === "saldo awal" || cat === "penyesuaian saldo";
}
function isFlowExcluded(t) { return isTransfer(t) || isInitialBalance(t); }
function isIncome(t) { return (t.tipe || "").toLowerCase() === "pemasukan"; }
function isExpense(t) { return (t.tipe || "").toLowerCase() === "pengeluaran"; }

const CUSTOM_CAT_PALETTE = [
  { tint: "#7C3AED", bg: "#EDE9FE" },
  { tint: "#DB2777", bg: "#FCE7F3" },
  { tint: "#EA580C", bg: "#FFEDD5" },
  { tint: "#059669", bg: "#D1FAE5" },
  { tint: "#2563EB", bg: "#DBEAFE" },
  { tint: "#0891B2", bg: "#CFFAFE" },
  { tint: "#CA8A04", bg: "#FEF9C3" },
  { tint: "#E11D48", bg: "#FFE4E6" },
  { tint: "#4F46E5", bg: "#E0E7FF" },
];

function isSafeSvgPathWeb(d) {
  const s = String(d || "").trim();
  if (s.length < 4 || s.length > 900) return false;
  if (!/^[Mm]/.test(s)) return false;
  return /^[MmLlHhVvCcSsQqTtAaZz0-9.,+\-\s]+$/.test(s);
}
function normalizeHexColorWeb(v, fallback) {
  const s = String(v || "").trim();
  return /^#[0-9A-Fa-f]{6}$/.test(s) ? s.toUpperCase() : fallback;
}
function sanitizeCustomCategoryWeb(item) {
  if (!item || typeof item !== "object") return null;
  const name = String(item.name || "").trim().slice(0, 32);
  if (!name) return null;
  const rawSvg = String(item.svgPath || "").trim();
  return {
    name,
    iconKey: String(item.iconKey || "category").trim().toLowerCase().slice(0, 32) || "category",
    svgPath: isSafeSvgPathWeb(rawSvg) ? rawSvg : "",
    emoji: String(item.emoji || "✨").trim().slice(0, 8) || "✨",
    tintHex: normalizeHexColorWeb(item.tintHex, "#7C3AED"),
    bgHex: normalizeHexColorWeb(item.bgHex, "#EDE9FE"),
    updatedAt: Number(item.updatedAt) || 0,
  };
}
function normalizeCustomCategoriesWeb(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const clean = sanitizeCustomCategoryWeb(raw);
    if (!clean) continue;
    const key = clean.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 60) break;
  }
  return out;
}
function loadCustomCategories() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_CUSTOM_CATEGORIES) || "[]");
    return normalizeCustomCategoriesWeb(raw);
  } catch (e) { return []; }
}
function saveCustomCategories(list, { sync = true } = {}) {
  const clean = normalizeCustomCategoriesWeb(list);
  try { localStorage.setItem(LS_CUSTOM_CATEGORIES, JSON.stringify(clean)); } catch (e) { /* abaikan */ }
  if (sync) markAccountPrefsDirtyAndPush();
  return clean;
}
function upsertCustomCategoryWeb(cat) {
  const clean = sanitizeCustomCategoryWeb({ ...cat, updatedAt: Date.now() });
  if (!clean) return loadCustomCategories();
  const cur = loadCustomCategories().filter((c) => !sameText(c.name, clean.name));
  cur.push(clean);
  return saveCustomCategories(cur, { sync: true });
}
function removeCustomCategoryWeb(name) {
  const cur = loadCustomCategories().filter((c) => !sameText(c.name, name));
  return saveCustomCategories(cur, { sync: true });
}
function allCategoryNamesWeb() {
  const out = [...CATEGORY_LIST];
  const seen = new Set(out.map((n) => n.toLowerCase()));
  loadCustomCategories().forEach((c) => {
    const k = c.name.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(c.name); }
  });
  return out;
}
function categoryStyle(name) {
  const key = Object.keys(CATEGORY_STYLES).find((k) => sameText(k, name));
  if (key) return CATEGORY_STYLES[key];
  const custom = loadCustomCategories().find((c) => sameText(c.name, name));
  if (custom) {
    return {
      emoji: custom.emoji || "✨",
      c: custom.tintHex || "#7C3AED",
      bg: custom.bgHex || "#EDE9FE",
      svgPath: custom.svgPath || "",
      iconKey: custom.iconKey || "category",
      isCustom: true,
    };
  }
  return CATEGORY_STYLES.Lainnya;
}
function categoryIconHtml(name, sizePx = 18) {
  const cs = categoryStyle(name);
  if (cs.svgPath && isSafeSvgPathWeb(cs.svgPath)) {
    return `<svg class="cat-svg-ico" width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" fill="currentColor" style="color:${cs.c}" aria-hidden="true"><path d="${esc(cs.svgPath)}"/></svg>`;
  }
  return esc(cs.emoji || "✨");
}
function generateCategoryIconLocallyWeb(rawName) {
  const name = String(rawName || "").trim().slice(0, 32) || "Custom";
  const lower = name.toLowerCase();
  const rules = [
    { re: /kopi|cafe|kafe|coffee|minum|boba|teh/, emoji: "☕", tint: "#9A3412", bg: "#FFEDD5", svg: "M4 6h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V6zm12 2h2a2 2 0 0 1 0 4h-2V8zM4 20h14v2H4v-2z" },
    { re: /kucing|anjing|pet|hewan|peliharaan/, emoji: "🐾", tint: "#B45309", bg: "#FEF3C7", svg: "M4.5 9.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm4.5-3a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm4.5 3a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM12 11c2.8 0 5.5 2.4 5.5 5.2 0 1.8-1.4 2.8-3 2.8-1 0-1.7-.4-2.5-.4s-1.5.4-2.5.4c-1.6 0-3-1-3-2.8C6.5 13.4 9.2 11 12 11z" },
    { re: /gym|fitnes|olahraga|lari|futsal|badminton|sport/, emoji: "🏋️", tint: "#059669", bg: "#D1FAE5", svg: "M20.57 14.86L22 13.43 20.57 12 17 15.57 8.43 7 12 3.43 10.57 2 9.14 3.43 7.71 2 5.57 4.14 4.14 2.71 2.71 4.14l1.43 1.43L2 7.71l1.43 1.43L2 10.57 3.43 12 7 8.43 15.57 17 12 20.57 13.43 22l1.43-1.43L16.29 22l2.14-2.14 1.43 1.43 1.43-1.43-1.43-1.43L22 16.29z" },
    { re: /game|gaming|steam|topup|esport|ps5|nintendo/, emoji: "🎮", tint: "#7C3AED", bg: "#EDE9FE", svg: "M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" },
    { re: /bensin|bbm|pertamina|parkir|tol|servis|motor|mobil/, emoji: "⛽", tint: "#2563EB", bg: "#DBEAFE", svg: "M19.77 7.23l-3.77-3.77-1.06 1.06 2.11 2.11a2.5 2.5 0 0 0 1.45 4.35v7.52a1 1 0 0 1-2 0V14a2 2 0 0 0-2-2h-1V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v16h10v-7.5h1.5v5a2.5 2.5 0 0 0 5 0V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5z" },
    { re: /skincare|salon|kosmetik|makeup|barber|cukur|kecantikan/, emoji: "✨", tint: "#DB2777", bg: "#FCE7F3", svg: "M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2zm7 12l1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14z" },
    { re: /sekolah|kuliah|buku|kursus|les|pendidikan|edukasi/, emoji: "📚", tint: "#4F46E5", bg: "#E0E7FF", svg: "M12 3L1 9l11 6 9-4.91V17h2V9L12 3zm-7 9.18V16l7 3.82L19 16v-3.82L12 16l-7-3.82z" },
    { re: /sedekah|zakat|donasi|amal|infaq|sosial/, emoji: "🤲", tint: "#047857", bg: "#D1FAE5", svg: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" },
    { re: /liburan|wisata|hotel|tiket|pesawat|travel|jalan/, emoji: "✈️", tint: "#0891B2", bg: "#CFFAFE", svg: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" },
    { re: /invest|saham|reksa|emas|crypto|tabung/, emoji: "📈", tint: "#059669", bg: "#D1FAE5", svg: "M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" },
    { re: /kos|kontrak|sewa|rumah|listrik|air|wifi|internet/, emoji: "🏠", tint: "#0284C7", bg: "#E0F2FE", svg: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" },
    { re: /anak|bayi|susu|popok|keluarga/, emoji: "🍼", tint: "#EC4899", bg: "#FCE7F3", svg: "M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-7 16c0-3.3 3.1-6 7-6s7 2.7 7 6v2H5v-2z" },
  ];
  const hit = rules.find((r) => r.re.test(lower));
  if (hit) {
    return sanitizeCustomCategoryWeb({
      name,
      iconKey: "custom",
      svgPath: hit.svg,
      emoji: hit.emoji,
      tintHex: hit.tint,
      bgHex: hit.bg,
      updatedAt: Date.now(),
    });
  }
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  const pal = CUSTOM_CAT_PALETTE[Math.abs(hash) % CUSTOM_CAT_PALETTE.length];
  return sanitizeCustomCategoryWeb({
    name,
    iconKey: "category",
    svgPath: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
    emoji: "🏷️",
    tintHex: pal.tint,
    bgHex: pal.bg,
    updatedAt: Date.now(),
  });
}
async function generateCategoryIconWithAiWeb(rawName) {
  const name = String(rawName || "").trim().slice(0, 32);
  const local = generateCategoryIconLocallyWeb(name);
  const key = state.geminiKey || loadGeminiKey();
  if (!key || !name) return { category: local, usedAi: false };
  try {
    const prompt = [
      `Buatkan desain ikon kategori keuangan sederhana dan minimalis untuk kategori "${name}".`,
      "Aturan WAJIB untuk svgPath:",
      "- Hanya 1 atribut SVG path 'd' untuk viewBox 0 0 24 24 (koordinat di antara 2..22), gaya solid Material Icon yang bersih dan langsung mudah dikenali.",
      "- Gunakan hanya command M/m, L/l, H/h, V/v, C/c, S/s, Q/q, A/a, Z/z dan angka.",
      "- Panjang maksimal 700 karakter.",
      "Balas HANYA JSON valid dengan skema:",
      `{"svgPath": "M...", "emoji": "1 emoji cocok", "tintHex": "#RRGGBB warna gelap elegan", "bgHex": "#RRGGBB warna pastel lembut"}`,
    ].join("\n");
    const parsed = await callGeminiJson([{ text: prompt }], 0.3);
    const merged = sanitizeCustomCategoryWeb({
      name,
      iconKey: "ai",
      svgPath: isSafeSvgPathWeb(parsed && parsed.svgPath) ? parsed.svgPath : local.svgPath,
      emoji: (parsed && parsed.emoji) || local.emoji,
      tintHex: (parsed && parsed.tintHex) || local.tintHex,
      bgHex: (parsed && parsed.bgHex) || local.bgHex,
      updatedAt: Date.now(),
    });
    return { category: merged || local, usedAi: isSafeSvgPathWeb(parsed && parsed.svgPath) };
  } catch (e) {
    return { category: local, usedAi: false, error: e && e.message ? e.message : "" };
  }
}
function openCustomCategorySheet({ onSelect = null } = {}) {
  let draft = generateCategoryIconLocallyWeb("");
  draft.name = "";
  let lockedByUser = false;
  let generating = false;
  let aiNotice = "";

  const draw = (body) => {
    const saved = loadCustomCategories();
    const previewHtml = draft.svgPath
      ? `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" style="color:${draft.tintHex}"><path d="${esc(draft.svgPath)}"/></svg>`
      : esc(draft.emoji || "✨");
    body.innerHTML = `
      <form class="form" id="customCatForm" novalidate>
        <div class="cat-preview-card">
          <div class="cat-preview-badge" style="background:${draft.bgHex};color:${draft.tintHex}">${previewHtml}</div>
          <div style="flex:1;min-width:0">
            <b style="display:block;font-size:15px">${esc(draft.name || "Nama Kategori Baru")}</b>
            <small style="color:var(--muted);font-weight:600">${esc(aiNotice || "Logo otomatis dibuat AI & disimpan ke Cloud agar tidak digenerate ulang.")}</small>
          </div>
        </div>
        <label class="field">
          <span class="field-label">Nama Kategori</span>
          <input type="text" id="ccName" maxlength="32" placeholder="Mis. Kopi, Skincare, Kucing, Gym, Bensin..." value="${esc(draft.name)}" autocomplete="off" required />
        </label>
        <div style="display:flex;gap:8px;margin-bottom:8px">
          <button type="button" class="btn btn-soft btn-sm" id="ccGenBtn" ${generating ? "disabled" : ""} style="flex:1">
            ${generating ? "⏳ Membuat Logo AI..." : (lockedByUser ? "🔄 Generate Ulang AI" : "✨ Generate Logo AI")}
          </button>
        </div>
        <div class="field">
          <span class="field-label">Warna Aksen</span>
          <div class="cat-swatch-row">
            ${CUSTOM_CAT_PALETTE.map((p, idx) => `
              <button type="button" class="cat-swatch ${sameText(p.tint, draft.tintHex) ? "active" : ""}" data-cc-pal="${idx}" style="background:${p.tint}" aria-label="Warna ${idx + 1}"></button>
            `).join("")}
          </div>
        </div>
        <div class="form-error" role="alert"></div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" data-sheet-close>Batal</button>
          <button type="submit" class="btn btn-primary" id="ccSaveBtn" ${generating ? "disabled" : ""}>Simpan &amp; Pakai</button>
        </div>
      </form>
      ${saved.length > 0 ? `
        <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--line)">
          <div class="field-label">Kategori Custom Tersimpan (${saved.length})</div>
          <div class="cat-saved-list">
            ${saved.map((c) => `
              <div class="cat-saved-row">
                <span class="cat-saved-ico" style="background:${c.bgHex};color:${c.tintHex}">${categoryIconHtml(c.name, 16)}</span>
                <b style="flex:1;font-size:13px">${esc(c.name)}</b>
                <button type="button" class="btn btn-ghost btn-sm" data-cc-pick="${esc(c.name)}">Pakai</button>
                <button type="button" class="btn btn-danger-soft btn-sm" data-cc-del="${esc(c.name)}">Hapus</button>
              </div>`).join("")}
          </div>
        </div>` : ""}
    `;

    const nameInp = body.querySelector("#ccName");
    const genBtn = body.querySelector("#ccGenBtn");
    const form = body.querySelector("#customCatForm");
    const previewBadge = body.querySelector(".cat-preview-badge");
    const previewTitle = body.querySelector(".cat-preview-card b");

    nameInp.addEventListener("input", () => {
      const typed = nameInp.value.trim().replace(/\s+/g, " ");
      if (!typed) {
        lockedByUser = false;
        draft = generateCategoryIconLocallyWeb("");
        draft.name = "";
        aiNotice = "";
        if (previewTitle) previewTitle.textContent = "Nama Kategori Baru";
        return;
      }
      const existing = loadCustomCategories().find((c) => sameText(c.name, typed));
      if (existing && !lockedByUser) {
        draft = { ...existing };
        lockedByUser = true;
        aiNotice = "Sudah tersimpan di Cloud — langsung dipakai tanpa generate ulang.";
        draw(body);
        const refocus = body.querySelector("#ccName");
        if (refocus) { refocus.focus(); refocus.setSelectionRange(refocus.value.length, refocus.value.length); }
        return;
      }
      if (!lockedByUser) {
        draft = generateCategoryIconLocallyWeb(typed);
        draft.name = typed;
        if (previewBadge) {
          previewBadge.style.background = draft.bgHex;
          previewBadge.style.color = draft.tintHex;
          previewBadge.innerHTML = draft.svgPath
            ? `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" style="color:${draft.tintHex}"><path d="${esc(draft.svgPath)}"/></svg>`
            : esc(draft.emoji || "✨");
        }
      } else {
        // Logo sudah di-generate / disesuaikan: jangan reset agar tidak berubah saat disimpan
        draft.name = typed;
      }
      if (previewTitle) previewTitle.textContent = typed;
    });

    genBtn.addEventListener("click", async () => {
      const cleanName = nameInp.value.trim().replace(/\s+/g, " ");
      if (!cleanName) return setFormError(form, "Isi nama kategori terlebih dahulu.");
      const existing = loadCustomCategories().find((c) => sameText(c.name, cleanName));
      if (existing && !lockedByUser) {
        draft = { ...existing };
        lockedByUser = true;
        aiNotice = "Logo sudah ada di Cloud — klik Generate Ulang AI jika ingin membuat logo baru.";
        return draw(body);
      }
      generating = true;
      draft.name = cleanName;
      draw(body);
      const res = await generateCategoryIconWithAiWeb(cleanName);
      generating = false;
      draft = res.category;
      lockedByUser = true;
      aiNotice = res.usedAi
        ? "Logo vektor selesai dibuat Gemini AI (siap disimpan permanen ke Cloud)."
        : (res.error ? `Mode lokal dipakai (${res.error.slice(0, 60)}).` : "Ikon pintar lokal siap dipakai (isi Gemini Key di Pengaturan untuk generator AI).");
      draw(body);
    });

    body.querySelectorAll("[data-cc-pal]").forEach((btn) => btn.addEventListener("click", () => {
      const pal = CUSTOM_CAT_PALETTE[Number(btn.dataset.ccPal)] || CUSTOM_CAT_PALETTE[0];
      draft.tintHex = pal.tint;
      draft.bgHex = pal.bg;
      lockedByUser = true;
      draw(body);
    }));

    body.querySelectorAll("[data-cc-pick]").forEach((btn) => btn.addEventListener("click", () => {
      const picked = btn.dataset.ccPick;
      closeSheet();
      if (onSelect) onSelect(picked);
    }));

    body.querySelectorAll("[data-cc-del]").forEach((btn) => btn.addEventListener("click", () => {
      removeCustomCategoryWeb(btn.dataset.ccDel);
      render();
      draw(body);
      toast(`Kategori "${btn.dataset.ccDel}" dihapus.`);
    }));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (generating) return;
      const cleanName = nameInp.value.trim().replace(/\s+/g, " ");
      if (!cleanName) return setFormError(form, "Nama kategori wajib diisi.");
      if (CATEGORY_LIST.some((b) => sameText(b, cleanName))) {
        closeSheet();
        if (onSelect) onSelect(CATEGORY_LIST.find((b) => sameText(b, cleanName)));
        return;
      }
      const existing = loadCustomCategories().find((c) => sameText(c.name, cleanName));
      if (existing && !lockedByUser) {
        closeSheet();
        if (onSelect) onSelect(existing.name);
        return;
      }
      // Simpan PERSIS logo yang sedang tampil di preview — JANGAN generate AI ulang saat simpan.
      const toSave = lockedByUser
        ? { ...draft, name: cleanName }
        : { ...generateCategoryIconLocallyWeb(cleanName), name: cleanName };
      upsertCustomCategoryWeb(toSave);
      render();
      closeSheet();
      toast(`Kategori "${cleanName}" tersimpan & disinkronkan ke Cloud ✓`);
      if (onSelect) onSelect(cleanName);
    });
  };

  openSheet("Kategori Custom ✨", "<div></div>", draw);
}
function accountStyle(name) {
  if (window.CatalystCatalog) return window.CatalystCatalog.findAccount(name);
  if (/^tabungan\b/i.test(name || "")) return GOAL_ACCOUNT_STYLE;
  return { name: name || "Lainnya", emoji: "💳", c: "#475569", tint: "#475569", bg: "#E2E8F0", group: "OTHER", catLabel: "Lainnya" };
}
function accountLogoHtml(name, sizePx = 36, opts = undefined) {
  if (window.CatalystCatalog) return window.CatalystCatalog.logoHtml(name, sizePx, opts);
  const s = accountStyle(name);
  const bg = opts && opts.seamless ? "transparent" : s.bg;
  return `<span class="acct-logo-wrap" style="width:${sizePx}px;height:${sizePx}px;border-radius:10px;background:${bg};color:${s.tint || s.c}" aria-hidden="true">${s.svg ? JAR_ICON : esc(s.emoji || "💳")}</span>`;
}
function catVars(name) {
  const s = categoryStyle(name);
  return `--c:${s.c};--cbg:${s.bg}`;
}
function acctVars(name) {
  const s = accountStyle(name);
  const color = s.tint || s.c || "#475569";
  return `--ac:${color};--abg:${s.bg}`;
}

// ---------------- Dompet ditambahkan user & Urutan akun (sama seperti app Android) ----------------
function loadAddedAccounts() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_ADDED_ACCOUNTS) || "null");
    if (Array.isArray(raw)) return raw.map((x) => String(x || "").trim()).filter(Boolean);
  } catch (e) { /* abaikan */ }
  return [];
}
function saveAddedAccounts(list, { sync = true } = {}) {
  const seen = new Map();
  (list || []).forEach((n) => {
    const clean = String(n || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
  });
  const out = [...seen.values()];
  localStorage.setItem(LS_ADDED_ACCOUNTS, JSON.stringify(out));
  if (sync) markAccountPrefsDirtyAndPush();
  return out;
}
function addAddedAccount(name) {
  const clean = String(name || "").trim();
  if (!clean) return loadAddedAccounts();
  const s = accountStyle(clean);
  const canonical = s && s.logoKey !== "custom" && !/^tabungan\b/i.test(clean) ? s.name : clean;
  const cur = loadAddedAccounts();
  if (!cur.some((x) => sameText(x, canonical))) {
    cur.push(canonical);
    saveAccountOrder([...savedAccountOrder(), canonical], { sync: false });
    return saveAddedAccounts(cur, { sync: true });
  }
  return cur;
}
function toggleAddedAccount(name) {
  const clean = String(name || "").trim();
  if (!clean) return false;
  const cur = loadAddedAccounts();
  const idx = cur.findIndex((x) => sameText(x, clean));
  if (idx >= 0) {
    cur.splice(idx, 1);
    saveAddedAccounts(cur, { sync: true });
    return false;
  }
  cur.push(clean);
  saveAccountOrder([...savedAccountOrder(), clean], { sync: false });
  saveAddedAccounts(cur, { sync: true });
  return true;
}
function savedAccountOrder() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_ACCOUNT_ORDER) || "[]");
    return Array.isArray(raw) ? raw.filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}
function dedupAccountOrder(list) {
  const seen = new Map();
  (list || []).forEach((n) => {
    const clean = String(n || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
  });
  return [...seen.values()];
}
function normalizedAccountOrder(extraNames = []) {
  return dedupAccountOrder([...savedAccountOrder(), ...DEFAULT_ACCOUNT_ORDER, ...extraNames]);
}
function saveAccountOrder(order, { sync = true } = {}) {
  // Utamakan urutan baru dari user di posisi terdepan (jangan ditimpa urutan lama)
  const next = dedupAccountOrder([...(order || []), ...savedAccountOrder(), ...DEFAULT_ACCOUNT_ORDER]);
  localStorage.setItem(LS_ACCOUNT_ORDER, JSON.stringify(next));
  if (sync) markAccountPrefsDirtyAndPush();
  return next;
}
const DEFAULT_MONEY_ORDER = ["debt", "credit", "vault", "crypto", "budget", "goal", "recurring", "envelope"];
const MONEY_SECTIONS_META = {
  debt: { emoji: "🤝", title: "Hutang & Piutang", desc: "Cicilan & riwayat pembayaran" },
  credit: { emoji: "💳", title: "Kartu Kredit & PayLater", desc: "Limit terpakai, jatuh tempo & cicilan" },
  vault: { emoji: "🏦", title: "Kantong Bank & Deposito", desc: "Sub-kantong, bunga tgl 28 & deposito" },
  crypto: { emoji: "🪙", title: "Portofolio Crypto", desc: "Harga live IDR/USD & profit" },
  budget: { emoji: "🧮", title: "Budget Bulanan", desc: "Batas belanja per kategori" },
  goal: { emoji: "🎯", title: "Goal Tabungan", desc: "Target tabungan & progres" },
  recurring: { emoji: "🔁", title: "Transaksi Berulang", desc: "Jadwal rutin gaji & tagihan" },
  envelope: { emoji: "💌", title: "Amplop Resepsi", desc: "Catatan amplop & kado acara" },
};
function normalizeMoneyOrder(raw) {
  const valid = new Set(DEFAULT_MONEY_ORDER);
  const out = [];
  const seen = new Set();
  (Array.isArray(raw) ? raw : []).forEach((item) => {
    const id = String(item || "").trim().toLowerCase();
    if (!id || !valid.has(id) || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  });
  DEFAULT_MONEY_ORDER.forEach((id) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  });
  return out;
}
function savedMoneyOrder() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_MONEY_ORDER) || "[]");
    if (!Array.isArray(raw) || raw.length === 0) return [];
    const valid = new Set(DEFAULT_MONEY_ORDER);
    const filtered = raw.map((x) => String(x || "").trim().toLowerCase()).filter((x) => valid.has(x));
    return filtered.length > 0 ? normalizeMoneyOrder(filtered) : [];
  } catch (e) {
    return [];
  }
}
function effectiveMoneyOrder() {
  return normalizeMoneyOrder(savedMoneyOrder());
}
function saveMoneyOrder(order, { sync = true } = {}) {
  const next = normalizeMoneyOrder(order);
  try { localStorage.setItem(LS_MONEY_ORDER, JSON.stringify(next)); } catch (e) { /* abaikan */ }
  if (sync) markAccountPrefsDirtyAndPush();
  return next;
}
function normalizeMoneyHidden(raw) {
  const valid = new Set(DEFAULT_MONEY_ORDER);
  const seen = new Set();
  const out = [];
  (Array.isArray(raw) ? raw : []).forEach((item) => {
    const id = String(item || "").trim().toLowerCase();
    if (!id || !valid.has(id) || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  });
  if (out.length >= DEFAULT_MONEY_ORDER.length) out.pop();
  return out;
}
function savedMoneyHidden() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_MONEY_HIDDEN) || "[]");
    return normalizeMoneyHidden(raw);
  } catch (e) {
    return [];
  }
}
function saveMoneyHidden(hidden, { sync = true } = {}) {
  const next = normalizeMoneyHidden(hidden);
  try { localStorage.setItem(LS_MONEY_HIDDEN, JSON.stringify(next)); } catch (e) { /* abaikan */ }
  if (sync) markAccountPrefsDirtyAndPush();
  return next;
}
function saveMoneyLayout(order, hidden, { sync = true } = {}) {
  const nextOrder = saveMoneyOrder(order, { sync: false });
  const nextHidden = saveMoneyHidden(hidden, { sync: false });
  if (sync) markAccountPrefsDirtyAndPush();
  return { order: nextOrder, hidden: nextHidden };
}
function applyMoneyOrderToDom() {
  const grid = document.getElementById("moneyGrid");
  if (!grid) return;
  const order = effectiveMoneyOrder();
  const hiddenSet = new Set(savedMoneyHidden());
  const dot = document.getElementById("moneyFilterDot");
  if (dot) dot.classList.toggle("hidden", hiddenSet.size === 0);
  const visibleOrder = order.filter((id) => !hiddenSet.has(id));
  const budgetIdx = visibleOrder.indexOf("budget");
  const goalIdx = visibleOrder.indexOf("goal");
  const pairAdjacent = budgetIdx >= 0 && goalIdx >= 0 && Math.abs(budgetIdx - goalIdx) === 1;
  order.forEach((id) => {
    const sec = grid.querySelector(`[data-money-sec="${id}"]`);
    if (!sec) return;
    sec.classList.toggle("hidden", hiddenSet.has(id));
    if (id === "budget" || id === "goal") {
      sec.classList.toggle("span-2", !pairAdjacent);
    }
    grid.appendChild(sec);
  });
}

function normalizeCustomBlockRulesWeb(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const pattern = String(item.pattern || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (pattern.length < 2) continue;
    const appFilter = String(item.appFilter || "").trim().slice(0, 60);
    const key = `${pattern.toLowerCase()}||${appFilter.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: String(item.id || "").trim() || uuid(),
      pattern,
      appFilter,
      createdAt: Number(item.createdAt) || Date.now(),
    });
    if (out.length >= 120) break;
  }
  return out;
}
function loadCustomBlockRules() {
  try { return normalizeCustomBlockRulesWeb(JSON.parse(localStorage.getItem(LS_CUSTOM_BLOCK_RULES) || "[]")); }
  catch (e) { return []; }
}
function saveCustomBlockRules(list, { sync = true } = {}) {
  const clean = normalizeCustomBlockRulesWeb(list);
  try { localStorage.setItem(LS_CUSTOM_BLOCK_RULES, JSON.stringify(clean)); } catch (e) { /* abaikan */ }
  if (sync) markAccountPrefsDirtyAndPush();
  return clean;
}

function currentAccountPrefsPayload() {
  const at = Number(localStorage.getItem(LS_ACCOUNT_PREFS_AT) || 0) || Date.now();
  return {
    accountOrder: normalizedAccountOrder(loadAddedAccounts()),
    addedAccounts: loadAddedAccounts(),
    customAccountGroups: {},
    moneyOrder: effectiveMoneyOrder(),
    hiddenMoneySections: savedMoneyHidden(),
    customCategories: loadCustomCategories(),
    customBlockRules: loadCustomBlockRules(),
    updatedAt: at,
  };
}
let accountPrefsSyncInFlight = false;
function markAccountPrefsDirtyAndPush() {
  const now = Date.now();
  try {
    localStorage.setItem(LS_ACCOUNT_PREFS_AT, String(now));
    localStorage.setItem(LS_ACCOUNT_PREFS_DIRTY, "1");
  } catch (e) { /* abaikan */ }
  if (!state.url || isLocalMode()) return;
  pushAccountPrefsToCloud(true);
}
function pushAccountPrefsToCloud(force = false) {
  if (!state.url || isLocalMode() || accountPrefsSyncInFlight) return;
  accountPrefsSyncInFlight = true;
  const payload = currentAccountPrefsPayload();
  const curMoneyOrder = effectiveMoneyOrder();
  const curHidden = savedMoneyHidden();
  const curCustomCats = loadCustomCategories();
  const curBlockRules = loadCustomBlockRules();
  const hasCustomMoneyOrder = savedMoneyOrder().length > 0 && JSON.stringify(curMoneyOrder) !== JSON.stringify(DEFAULT_MONEY_ORDER);
  api.accountPrefsSync(payload, force)
    .then((res) => {
      if (res && res.accountPrefs) {
        const respVer = Number(res.apiVersion) || 0;
        const moneyPersisted = respVer >= 9 ||
          (Array.isArray(res.accountPrefs.moneyOrder) && res.accountPrefs.moneyOrder.length > 0) ||
          !hasCustomMoneyOrder;
        const hiddenPersisted = respVer >= 11 || curHidden.length === 0;
        const customCatsPersisted = respVer >= 13 || curCustomCats.length === 0;
        const blocksPersisted = respVer >= 14 || curBlockRules.length === 0;
        try {
          if (moneyPersisted && hiddenPersisted && customCatsPersisted && blocksPersisted) {
            localStorage.removeItem(LS_ACCOUNT_PREFS_DIRTY);
            localStorage.setItem(LS_ACCOUNT_PREFS_AT, String(Number(res.accountPrefs.updatedAt) || payload.updatedAt));
            localStorage.setItem(LS_ACCOUNT_PREFS_SYNCED_URL, state.url);
          }
        } catch (e) { /* abaikan */ }
      }
    })
    .catch(() => { /* jika offline / Code.gs belum v8-v13, akan otomatis retry saat sync berikutnya */ })
    .finally(() => { accountPrefsSyncInFlight = false; });
}
function reconcileCloudAccountPrefs(cloud, apiVersion) {
  if (!cloud || typeof cloud !== "object") return;
  const cloudOrder = dedupAccountOrder(cloud.accountOrder || []);
  const cloudAdded = dedupAccountOrder(cloud.addedAccounts || []);
  const cloudMoneyOrder = Array.isArray(cloud.moneyOrder) && cloud.moneyOrder.length > 0
    ? normalizeMoneyOrder(cloud.moneyOrder)
    : [];
  const cloudHiddenMoney = Array.isArray(cloud.hiddenMoneySections)
    ? normalizeMoneyHidden(cloud.hiddenMoneySections)
    : [];
  const cloudCustomCats = Array.isArray(cloud.customCategories)
    ? normalizeCustomCategoriesWeb(cloud.customCategories)
    : [];
  const cloudBlockRules = Array.isArray(cloud.customBlockRules)
    ? normalizeCustomBlockRulesWeb(cloud.customBlockRules)
    : [];
  const cloudAt = Number(cloud.updatedAt) || 0;
  const localDirty = localStorage.getItem(LS_ACCOUNT_PREFS_DIRTY) === "1";
  const localAt = Number(localStorage.getItem(LS_ACCOUNT_PREFS_AT) || 0);
  const alreadySynced = localStorage.getItem(LS_ACCOUNT_PREFS_SYNCED_URL) === state.url;
  const curMoneySaved = savedMoneyOrder();
  const curHiddenSaved = savedMoneyHidden();
  const curCustomCats = loadCustomCategories();
  const curBlockRules = loadCustomBlockRules();
  const hasCustomLocalMoney = curMoneySaved.length > 0 && JSON.stringify(curMoneySaved) !== JSON.stringify(DEFAULT_MONEY_ORDER);
  const cloudEmpty = cloudAt <= 0 && cloudOrder.length === 0 && cloudAdded.length === 0 && cloudMoneyOrder.length === 0 && cloudHiddenMoney.length === 0 && cloudCustomCats.length === 0 && cloudBlockRules.length === 0;
  const localHasCustomMoneyNotOnCloud = apiVersion >= 9 && cloudMoneyOrder.length === 0 && hasCustomLocalMoney;
  const localHasHiddenNotOnCloud = apiVersion >= 11 && cloudHiddenMoney.length === 0 && curHiddenSaved.length > 0;
  const localHasCustomCatsNotOnCloud = apiVersion >= 13 && cloudCustomCats.length === 0 && curCustomCats.length > 0;
  const localHasBlocksNotOnCloud = apiVersion >= 14 && cloudBlockRules.length === 0 && curBlockRules.length > 0;

  if (
    localDirty ||
    localHasCustomMoneyNotOnCloud ||
    localHasHiddenNotOnCloud ||
    localHasCustomCatsNotOnCloud ||
    localHasBlocksNotOnCloud ||
    (cloudEmpty && !alreadySynced && (savedAccountOrder().length > 0 || loadAddedAccounts().length > 0 || curMoneySaved.length > 0 || curHiddenSaved.length > 0 || curCustomCats.length > 0 || curBlockRules.length > 0)) ||
    (localAt > cloudAt && localAt > 0)
  ) {
    if (apiVersion >= 8) pushAccountPrefsToCloud(localDirty || localHasCustomMoneyNotOnCloud || localHasHiddenNotOnCloud || localHasCustomCatsNotOnCloud || localHasBlocksNotOnCloud);
    return;
  }
  if (cloudOrder.length > 0 || cloudAdded.length > 0 || cloudMoneyOrder.length > 0 || Array.isArray(cloud.hiddenMoneySections) || (apiVersion >= 13 && Array.isArray(cloud.customCategories)) || (apiVersion >= 14 && Array.isArray(cloud.customBlockRules))) {
    if (cloudOrder.length > 0 || cloudAdded.length > 0) {
      saveAddedAccounts(cloudAdded, { sync: false });
      if (cloudOrder.length > 0) saveAccountOrder(cloudOrder, { sync: false });
    }
    if (cloudMoneyOrder.length > 0) {
      saveMoneyOrder(cloudMoneyOrder, { sync: false });
    }
    if (apiVersion >= 11 && Array.isArray(cloud.hiddenMoneySections)) {
      saveMoneyHidden(cloudHiddenMoney, { sync: false });
    }
    if (apiVersion >= 13 && Array.isArray(cloud.customCategories)) {
      saveCustomCategories(cloudCustomCats, { sync: false });
    }
    if (apiVersion >= 14 && Array.isArray(cloud.customBlockRules)) {
      saveCustomBlockRules(cloudBlockRules, { sync: false });
    }
    applyMoneyOrderToDom();
    try {
      localStorage.removeItem(LS_ACCOUNT_PREFS_DIRTY);
      if (cloudAt > 0) localStorage.setItem(LS_ACCOUNT_PREFS_AT, String(cloudAt));
      if (apiVersion >= 8 && state.url) localStorage.setItem(LS_ACCOUNT_PREFS_SYNCED_URL, state.url);
    } catch (e) { /* abaikan */ }
  }
}
function sortAccounts(names) {
  const order = normalizedAccountOrder(names);
  const index = new Map(order.map((name, i) => [name.toLowerCase(), i]));
  return names.slice().sort((a, b) => {
    const ia = index.has(a.toLowerCase()) ? index.get(a.toLowerCase()) : Number.MAX_SAFE_INTEGER;
    const ib = index.has(b.toLowerCase()) ? index.get(b.toLowerCase()) : Number.MAX_SAFE_INTEGER;
    return ia - ib || a.localeCompare(b, "id-ID");
  });
}
/** Akun aktif milik user: daftar yang ditambahkan user + akun yang pernah dipakai di transaksi / goal / kantong bank. */
function parentBankOf(accountName) {
  const s = String(accountName || "").trim();
  const idx = s.indexOf(" · ");
  return idx > 0 ? s.slice(0, idx).trim() : s;
}

function allAccountNames() {
  const seen = new Map();
  const added = loadAddedAccounts().map(parentBankOf);
  const txAccounts = state.transactions.map((t) => parentBankOf(t.akun));
  const goalAccounts = state.goals.map((g) => parentBankOf(g.goalAkun));
  const vaultBanks = [
    ...(state.bankPockets || []).filter((p) => p.active !== false).map((p) => p.bankName),
    ...(state.bankDeposits || []).map((d) => d.bankName),
  ];
  const seed = [...added, ...txAccounts, ...goalAccounts, ...vaultBanks]
    .filter((n) => n && String(n).trim());
  if (seed.length === 0) seed.push("Tunai");
  seed.forEach((n) => {
    const clean = String(n).trim();
    const k = clean.toLowerCase();
    if (!seen.has(k)) seen.set(k, clean);
  });
  return sortAccounts([...seen.values()]);
}

// ---------------- Network ----------------
function envelopeEndpoint() {
  if (state.envCfg && state.envCfg.url && state.envCfg.secret) return state.envCfg;
  return { url: state.url, secret: state.secret };
}

function businessEndpoint() {
  if (state.bizCfg && state.bizCfg.url && state.bizCfg.secret) return state.bizCfg;
  if (isLocalMode()) return { url: "", secret: "" };
  return { url: state.url, secret: state.secret };
}

async function callApiAt(target, action, extra = {}) {
  const url = target && target.url ? target.url : "";
  const secret = target && target.secret ? target.secret : "";
  if (!url) throw new Error("URL Apps Script belum diisi.");
  const payload = JSON.stringify({ secret, action, ...extra });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
  let resp;
  try {
    // text/plain → hindari CORS preflight (Apps Script tidak menangani OPTIONS)
    resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: payload,
      redirect: "follow",
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e.name === "AbortError") throw new Error("Server terlalu lama merespons. Coba lagi sebentar lagi.");
    throw new Error(navigator.onLine === false
      ? "Kamu sedang offline. Sambungkan internet dulu."
      : "Tidak bisa menghubungi server. Cek koneksi / URL Web App.");
  } finally {
    clearTimeout(timer);
  }
  const text = await resp.text();
  let json;
  try { json = JSON.parse(text); } catch (e) { throw new Error("Respons tidak valid (cek URL Web App)."); }
  if (json.ok === false) {
    if ((json.error || "").toLowerCase().includes("unauthorized"))
      throw new Error("Secret salah / tidak cocok dengan Apps Script.");
    throw new Error(json.error || "Backend menolak permintaan.");
  }
  return json;
}

async function callApi(action, extra = {}) {
  return callApiAt({ url: state.url, secret: state.secret }, action, extra);
}

function isLocalMode() {
  return !!state.localMode && !state.url;
}

function ensureOnline() {
  if (isLocalMode()) return;
  if (navigator.onLine === false) throw new Error("Kamu sedang offline. Sambungkan internet dulu untuk menyimpan.");
}

function localOr(fn) {
  if (isLocalMode()) return Promise.resolve({ ok: true, local: true });
  return fn();
}

function envOr(fn) {
  if (!envelopeEndpoint().url) return Promise.resolve({ ok: true, local: true });
  return fn();
}

function bizOr(fn) {
  if (!businessEndpoint().url) return Promise.resolve({ ok: true, local: true });
  return fn();
}

/** Notifikasi Telegram: pakai bot dari file config kalau ada; kalau tidak, Apps Script memakai Script Properties. */
function notifyExtras() {
  const extra = { notify: state.notify };
  if (state.notify && state.telegram && state.telegram.token && state.telegram.chatId) extra.telegram = state.telegram;
  return extra;
}

const api = {
  saveTx: (tx) => localOr(() => callApi("save", { transaction: tx, ...notifyExtras() })),
  updateTx: (tx) => localOr(() => callApi("update", { transaction: tx })),
  async deleteTx(id) {
    if (isLocalMode()) return { ok: true, local: true };
    try {
      await callApi("delete", { id });
    } catch (e) {
      if (/tidak ditemukan/i.test(e.message)) return; // sudah terhapus (mis. retry) → anggap beres
      throw e;
    }
  },
  transfer: (t) => localOr(() => callApi("transfer", { transfer: t, ...notifyExtras() })),
  budgetUpsert: (b) => localOr(() => callApi("budgetUpsert", { budget: b })),
  budgetDelete: (id) => localOr(() => callApi("budgetDelete", { id })),
  goalUpsert: (g) => localOr(() => callApi("goalUpsert", { goal: g })),
  goalDelete: (id) => localOr(() => callApi("goalDelete", { id })),
  recurringUpsert: (r) => localOr(() => callApi("recurringUpsert", { recurring: r })),
  recurringDelete: (id) => localOr(() => callApi("recurringDelete", { id })),
  debtUpsert: (d) => localOr(() => callApi("debtUpsert", { debt: d })),
  debtDelete: (id) => localOr(() => callApi("debtDelete", { id })),
  debtPaymentUpsert: (p) => localOr(() => callApi("debtPaymentUpsert", { payment: p })),
  debtPaymentDelete: (id) => localOr(() => callApi("debtPaymentDelete", { id })),
  envelopeUpsert: (e) => envOr(() => callApiAt(envelopeEndpoint(), "envelopeUpsert", { envelope: e })),
  envelopeBatchUpsert: (envelopes) => envOr(() => callApiAt(envelopeEndpoint(), "envelopeBatchUpsert", { envelopes })),
  envelopeDelete: (id) => envOr(() => callApiAt(envelopeEndpoint(), "envelopeDelete", { id })),
  giftUpsert: (g) => envOr(() => callApiAt(envelopeEndpoint(), "giftUpsert", { gift: g })),
  giftBatchUpsert: (gifts) => envOr(() => callApiAt(envelopeEndpoint(), "giftBatchUpsert", { gifts })),
  giftDelete: (id) => envOr(() => callApiAt(envelopeEndpoint(), "giftDelete", { id })),
  cryptoList: () => localOr(() => callApi("cryptoList")),
  cryptoUpsert: (c) => localOr(() => callApi("cryptoUpsert", { crypto: c })),
  cryptoDelete: (id) => localOr(() => callApi("cryptoDelete", { id })),
  pocketList: () => localOr(() => callApi("pocketList")),
  pocketUpsert: (p) => localOr(() => callApi("pocketUpsert", { pocket: p })),
  pocketDelete: (id) => localOr(() => callApi("pocketDelete", { id })),
  depositList: () => localOr(() => callApi("depositList")),
  depositUpsert: (d) => localOr(() => callApi("depositUpsert", { deposit: d })),
  depositDelete: (id) => localOr(() => callApi("depositDelete", { id })),
  businessList: () => bizOr(() => callApiAt(businessEndpoint(), "businessList")),
  businessUpsert: (b) => bizOr(() => callApiAt(businessEndpoint(), "businessUpsert", { businessTransaction: b })),
  businessBatchUpsert: (list) => bizOr(() => callApiAt(businessEndpoint(), "businessBatchUpsert", { businessTransactions: list })),
  businessDelete: (id) => bizOr(() => callApiAt(businessEndpoint(), "businessDelete", { id })),
  creditCardUpsert: (c) => localOr(() => callApi("creditCardUpsert", { creditCard: c })),
  creditCardDelete: (id) => localOr(() => callApi("creditCardDelete", { id })),
  creditInstallmentUpsert: (it) => localOr(() => callApi("creditInstallmentUpsert", { creditInstallment: it })),
  creditInstallmentDelete: (id) => localOr(() => callApi("creditInstallmentDelete", { id })),
  uploadReceiptPhoto: (txId, base64, fileName) => callApi("uploadReceiptPhoto", { txId, base64, fileName, mimeType: "image/jpeg" }),
  getReceiptPhoto: (fileId) => callApi("getReceiptPhoto", { fileId }),
  deleteReceiptPhoto: (fileId) => localOr(() => callApi("deleteReceiptPhoto", { fileId })),
  pushAllData: (payload) => callApi("pushAllData", payload),
  streakNoSpendToggle: (date, enabled) => localOr(() => callApi("streakNoSpendToggle", { date, enabled })),
  streakNoSpendSync: (dates, mode = "merge") => localOr(() => callApi("streakNoSpendSync", { dates, mode })),
  accountPrefsSync: (accountPrefs, force = false) => localOr(() => callApi("accountPrefsSync", { accountPrefs, force })),
  resetAllData: (opts = {}) => localOr(() => callApi("resetAllData", {
    includeReception: !!opts.includeReception,
    resetAccountPrefs: !!opts.resetAccountPrefs,
  })),
};

// ---------------- Data ----------------
async function loadDashboardData() {
  const ep = envelopeEndpoint();
  const bizEp = businessEndpoint();
  const usesCustomEnv = !!(ep.url && (ep.url !== state.url || ep.secret !== state.secret));
  const usesCustomBiz = !!(bizEp.url && (bizEp.url !== state.url || bizEp.secret !== state.secret));
  const fetchEnv = () => safe(() => callApiAt(ep, "envelopeList").then((r) => r.envelopes || []), []);
  const fetchGifts = () => safe(() => callApiAt(ep, "giftList").then((r) => r.gifts || []), []);
  const fetchBiz = () => bizEp.url ? safe(() => callApiAt(bizEp, "businessList").then((r) => r.businessTransactions || []), []) : Promise.resolve([]);
  const fetchCrypto = () => safe(() => callApi("cryptoList").then((r) => r.crypto || []), []);
  const fetchPockets = () => safe(() => callApi("pocketList").then((r) => r.bankPockets || []), []);
  const fetchDeposits = () => safe(() => callApi("depositList").then((r) => r.bankDeposits || []), []);

  const combined = state.url ? await safe(() => callApi("dashboardData"), null) : null;
  if (combined) {
    const missing = [];
    if (!Array.isArray(combined.transactions)) missing.push(callApi("list").then((r) => { combined.transactions = r.transactions || []; }));
    if (!Array.isArray(combined.budgets)) missing.push(safe(() => callApi("budgetList").then((r) => r.budgets || []), []).then((v) => { combined.budgets = v; }));
    if (!Array.isArray(combined.goals)) missing.push(safe(() => callApi("goalList").then((r) => r.goals || []), []).then((v) => { combined.goals = v; }));
    if (!Array.isArray(combined.recurring)) missing.push(safe(() => callApi("recurringList").then((r) => r.recurring || []), []).then((v) => { combined.recurring = v; }));
    if (!Array.isArray(combined.debts)) missing.push(safe(() => callApi("debtList").then((r) => r.debts || []), []).then((v) => { combined.debts = v; }));
    if (!Array.isArray(combined.debtPayments)) missing.push(safe(() => callApi("debtPaymentList").then((r) => r.payments || []), []).then((v) => { combined.debtPayments = v; }));
    if (!Array.isArray(combined.crypto)) missing.push(fetchCrypto().then((v) => { combined.crypto = v; }));
    if (!Array.isArray(combined.bankPockets)) combined.bankPockets = [];
    if (!Array.isArray(combined.bankDeposits)) combined.bankDeposits = [];
    if (usesCustomEnv || !Array.isArray(combined.envelopes)) missing.push(fetchEnv().then((v) => { combined.envelopes = v; }));
    if (usesCustomEnv || !Array.isArray(combined.gifts)) missing.push(fetchGifts().then((v) => { combined.gifts = v; }));
    if (usesCustomBiz || !Array.isArray(combined.businessTransactions)) missing.push(fetchBiz().then((v) => { combined.businessTransactions = v; }));
    if (missing.length) await Promise.all(missing);
    return combined;
  }

  if (!state.url) {
    const [envelopes, gifts, businessTransactions] = await Promise.all([fetchEnv(), fetchGifts(), fetchBiz()]);
    return { transactions: [], budgets: [], goals: [], recurring: [], debts: [], debtPayments: [], envelopes, gifts, crypto: [], bankPockets: [], bankDeposits: [], businessTransactions };
  }

  const [tx, budgets, goals, recurring, debts, debtPayments, envelopes, gifts, crypto, bankPockets, bankDeposits, businessTransactions] = await Promise.all([
    callApi("list"),
    safe(() => callApi("budgetList").then((r) => r.budgets || []), []),
    safe(() => callApi("goalList").then((r) => r.goals || []), []),
    safe(() => callApi("recurringList").then((r) => r.recurring || []), []),
    safe(() => callApi("debtList").then((r) => r.debts || []), []),
    safe(() => callApi("debtPaymentList").then((r) => r.payments || []), []),
    fetchEnv(),
    fetchGifts(),
    fetchCrypto(),
    fetchPockets(),
    fetchDeposits(),
    fetchBiz(),
  ]);
  return { transactions: tx.transactions || [], budgets, goals, recurring, debts, debtPayments, envelopes, gifts, crypto, bankPockets, bankDeposits, businessTransactions };
}

async function safe(fn, fallback) {
  try { return await fn(); } catch (e) { return fallback; }
}

function normalizeTx(t) {
  const rawDate = String(t.tanggal || "").trim();
  const safeDate = parseIso(rawDate) ? rawDate : (/^(null|undefined|nan|n\/a|-)$/i.test(rawDate) || !rawDate ? todayIso() : rawDate);
  return {
    id: String(t.id),
    tanggal: safeDate,
    jam: String(t.jam || ""),
    tipe: String(t.tipe || ""),
    kategori: String(t.kategori || ""),
    merchant: String(t.merchant || ""),
    deskripsi: String(t.deskripsi || ""),
    jumlah: Number(t.jumlah) || 0,
    sumber: String(t.sumber || ""),
    akun: String(t.akun || "Tunai").trim() || "Tunai",
    receiptCloudId: String(t.receiptCloudId || "").trim(),
  };
}

function normalizeDebt(d) {
  const amount = Number(d.amount) || 0;
  const paidAmount = Number(d.paidAmount) || 0;
  const tipeRaw = String(d.tipe || "HUTANG").toUpperCase();
  const tipe = tipeRaw.includes("PIUTANG") ? "PIUTANG" : "HUTANG";
  return {
    id: String(d.id ?? "").trim(),
    tipe,
    personName: String(d.personName || "").trim(),
    amount,
    paidAmount,
    tanggal: String(d.tanggal || todayIso()),
    dueDate: String(d.dueDate || ""),
    akun: String(d.akun || "Tunai").trim() || "Tunai",
    catatan: String(d.catatan || ""),
    settled: d.settled === true || (amount > 0 && paidAmount >= amount - 0.01),
  };
}

function normalizeDebtPayment(p) {
  return {
    id: String(p.id ?? "").trim(),
    debtId: String(p.debtId ?? "").trim(),
    tipe: String(p.tipe || "HUTANG").toUpperCase().includes("PIUTANG") ? "PIUTANG" : "HUTANG",
    personName: String(p.personName || ""),
    amount: Number(p.amount) || 0,
    tanggal: String(p.tanggal || todayIso()),
    jam: String(p.jam || ""),
    akun: String(p.akun || "Tunai").trim() || "Tunai",
    catatan: String(p.catatan || ""),
    linkedTxId: p.linkedTxId ? String(p.linkedTxId).trim() : null,
  };
}

function normalizeEnvelope(e) {
  return {
    id: String(e.id ?? "").trim(),
    personName: String(e.personName || "").trim(),
    address: String(e.address || "").trim(),
    amount: Number(e.amount) || 0,
    tanggal: String(e.tanggal || todayIso()),
    jam: String(e.jam || ""),
    catatan: String(e.catatan || "").trim(),
    replied: e.replied === true || String(e.replied || "").toLowerCase() === "ya" || String(e.replied || "").toLowerCase() === "true",
    repliedAt: String(e.repliedAt || "").trim(),
    linkedGiftId: String(e.linkedGiftId || "").trim(),
  };
}

function normalizeGift(g) {
  const gt = String(g.giftType || "UANG").toUpperCase();
  const giftType = gt === "KADO" || gt === "KEDUANYA" ? gt : "UANG";
  return {
    id: String(g.id ?? "").trim(),
    recipientName: String(g.recipientName || "").trim(),
    address: String(g.address || "").trim(),
    eventName: String(g.eventName || "Pernikahan").trim() || "Pernikahan",
    giftType,
    amount: Number(g.amount) || 0,
    giftDetail: String(g.giftDetail || "").trim(),
    tanggal: String(g.tanggal || todayIso()),
    jam: String(g.jam || ""),
    catatan: String(g.catatan || "").trim(),
    isReply: g.isReply === true || String(g.isReply || "").toLowerCase() === "balas" || String(g.isReply || "").toLowerCase() === "true",
    linkedEnvelopeId: String(g.linkedEnvelopeId || "").trim(),
  };
}

function normalizeCrypto(c) {
  return {
    id: String(c.id),
    coinId: String(c.coinId || "").trim().toLowerCase(),
    symbol: String(c.symbol || "").trim().toUpperCase(),
    name: String(c.name || "").trim(),
    quantity: Number(c.quantity) || 0,
    avgBuyPriceIdr: Number(c.avgBuyPriceIdr) || 0,
    catatan: String(c.catatan || "").trim(),
    alertHighIdr: Number(c.alertHighIdr) || 0,
    alertLowIdr: Number(c.alertLowIdr) || 0,
    alertEnabled: !!c.alertEnabled,
  };
}

function normalizeBankPocket(p) {
  const bankName = String(p.bankName || "").trim();
  return {
    id: String(p.id || "").trim(),
    bankName,
    name: String(p.name || "").trim(),
    pocketType: String(p.pocketType || "CUSTOM").trim().toUpperCase(),
    icon: String(p.icon || "💰"),
    interestRatePa: Math.max(0, Number(p.interestRatePa) || 0),
    taxRate: clamp(p.taxRate !== undefined && p.taxRate !== null ? Number(p.taxRate) : 20, 0, 100),
    payoutDay: clamp(Math.round(Number(p.payoutDay) || 28), 1, 28),
    autoPostInterest: p.autoPostInterest !== false,
    lastInterestMonth: String(p.lastInterestMonth || "").trim(),
    autoTransferEnabled: !!p.autoTransferEnabled,
    autoTransferAmount: Math.max(0, Number(p.autoTransferAmount) || 0),
    autoTransferDay: clamp(Math.round(Number(p.autoTransferDay) || 1), 1, 28),
    autoTransferSourceAccount: String(p.autoTransferSourceAccount || bankName).trim() || bankName,
    lastAutoTransferMonth: String(p.lastAutoTransferMonth || "").trim(),
    targetAmount: Math.max(0, Number(p.targetAmount) || 0),
    autoRouteCashback: !!p.autoRouteCashback,
    active: p.active !== false,
  };
}

function normalizeBankDeposit(d) {
  const bankName = String(d.bankName || "").trim();
  const tenorDays = Math.max(1, Math.round(Number(d.tenorDays) || 90));
  const startDate = parseIso(d.startDate) ? d.startDate : todayIso();
  const maturityDate = parseIso(d.maturityDate) ? d.maturityDate : addDaysIso(startDate, tenorDays);
  return {
    id: String(d.id || "").trim(),
    bankName,
    title: String(d.title || "").trim(),
    sourceAccount: String(d.sourceAccount || bankName).trim() || bankName,
    principal: Math.max(0, Number(d.principal) || 0),
    interestRatePa: Math.max(0, Number(d.interestRatePa) || 0),
    taxRate: clamp(d.taxRate !== undefined && d.taxRate !== null ? Number(d.taxRate) : 20, 0, 100),
    tenorDays,
    tenorLabel: String(d.tenorLabel || `${tenorDays} Hari`).trim(),
    startDate,
    maturityDate,
    rolloverMode: String(d.rolloverMode || "LIQUIDATE").trim().toUpperCase(),
    status: String(d.status || "ACTIVE").trim().toUpperCase(),
    earnedInterestNet: Math.max(0, Number(d.earnedInterestNet) || 0),
  };
}

function normalizeBusinessTx(b) {
  const rawJenis = String(b.jenis || "PENJUALAN").trim().toUpperCase();
  const jenis = rawJenis === "PENJUALAN" || rawJenis === "OMZET" || rawJenis === "PENDAPATAN" || rawJenis === "PEMASUKAN"
    ? "PENJUALAN"
    : rawJenis === "MODAL" || rawJenis === "CAPITAL"
      ? "MODAL"
      : rawJenis === "PRIVE" || rawJenis === "DIVIDEN" || rawJenis === "DRAWING"
        ? "PRIVE"
        : "BIAYA";
  const rawDate = String(b.tanggal || "").trim();
  const tanggal = parseIso(rawDate) ? rawDate : todayIso();
  return {
    id: String(b.id || "").trim(),
    tanggal,
    jam: String(b.jam || "").trim(),
    jenis,
    kategori: String(b.kategori || "").trim() || (BIZ_CATEGORIES[jenis] ? BIZ_CATEGORIES[jenis][0] : "Lainnya"),
    deskripsi: String(b.deskripsi || "").trim(),
    pihak: String(b.pihak || "").trim(),
    jumlah: Math.max(0, Number(b.jumlah) || 0),
    akunKas: String(b.akunKas || "Kas Tunai Toko").trim() || "Kas Tunai Toko",
    sumber: String(b.sumber || "manual").trim() || "manual",
  };
}

function applyData(data) {
  state.transactions = (data.transactions || []).filter((t) => t && t.id).map(normalizeTx);
  state.budgets = (data.budgets || []).filter((b) => b && b.id);
  state.goals = (data.goals || []).filter((g) => g && g.id);
  state.recurring = (data.recurring || []).filter((r) => r && r.id);
  state.debts = (data.debts || []).filter((d) => d && d.id).map(normalizeDebt);
  state.debtPayments = (data.debtPayments || []).filter((p) => p && p.id && p.debtId).map(normalizeDebtPayment);
  state.envelopes = (data.envelopes || []).filter((x) => x && x.id && x.personName).map(normalizeEnvelope);
  state.gifts = (data.gifts || []).filter((x) => x && x.id && x.recipientName).map(normalizeGift);
  state.crypto = (data.crypto || []).filter((x) => x && x.id && x.coinId).map(normalizeCrypto);
  state.bankPockets = (data.bankPockets || []).filter((x) => x && x.id && x.bankName && x.name).map(normalizeBankPocket);
  state.bankDeposits = (data.bankDeposits || []).filter((x) => x && x.id && x.bankName && x.title).map(normalizeBankDeposit);
  if (Array.isArray(data.creditCards)) {
    state.creditCards = data.creditCards.filter((x) => x && x.id && x.name).map(normalizeCreditCardWeb);
  }
  if (Array.isArray(data.creditInstallments)) {
    state.creditInstallments = data.creditInstallments.filter((x) => x && x.id && x.cardId).map(normalizeCreditInstallmentWeb);
  }
  if (Array.isArray(data.businessTransactions)) {
    state.businessTransactions = data.businessTransactions.filter((x) => x && x.id && Number(x.jumlah) > 0).map(normalizeBusinessTx);
  }
  if (Array.isArray(data.noSpendCheckIns)) {
    reconcileCloudNoSpend(data.noSpendCheckIns, Number(data.apiVersion) || 0);
  }
  if (data.accountPrefs && typeof data.accountPrefs === "object") {
    reconcileCloudAccountPrefs(data.accountPrefs, Number(data.apiVersion) || 0);
  }
}

let noSpendSyncInFlight = false;
function reconcileCloudNoSpend(cloudDates, apiVersion) {
  const cleanCloud = [...new Set((cloudDates || []).map((s) => String(s || "").trim().slice(0, 10)).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))].sort();
  const pending = loadNoSpendPending();
  const pendingKeys = Object.keys(pending).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
  const localDates = loadNoSpendDates();
  const alreadyMigrated = localStorage.getItem(LS_NO_SPEND_SYNCED_URL) === state.url;

  if (pendingKeys.length > 0) {
    const mergedSet = new Set(cleanCloud);
    for (const k of pendingKeys) {
      if (pending[k]) mergedSet.add(k);
      else mergedSet.delete(k);
    }
    const merged = saveNoSpendDates([...mergedSet]);
    if (apiVersion >= 7 && state.url && !isLocalMode() && !noSpendSyncInFlight) {
      noSpendSyncInFlight = true;
      api.streakNoSpendSync(merged, "replace")
        .then((res) => {
          if (res && Array.isArray(res.noSpendCheckIns)) {
            saveNoSpendDates(res.noSpendCheckIns);
            saveNoSpendPending({});
            try { localStorage.setItem(LS_NO_SPEND_SYNCED_URL, state.url); } catch (e) { /* abaikan */ }
            renderHeroStreak();
          }
        })
        .catch(() => { /* coba lagi di sinkron berikutnya */ })
        .finally(() => { noSpendSyncInFlight = false; });
    }
    return;
  }

  // Migrasi pertama kali ke backend v7: gabungkan check-in lokal lama ke cloud agar tidak hilang
  const hasUnsyncedLocal = !alreadyMigrated && localDates.some((d) => !cleanCloud.includes(d));
  if (hasUnsyncedLocal) {
    const merged = saveNoSpendDates([...cleanCloud, ...localDates]);
    if (apiVersion >= 7 && state.url && !isLocalMode() && !noSpendSyncInFlight) {
      noSpendSyncInFlight = true;
      api.streakNoSpendSync(merged, "merge")
        .then((res) => {
          if (res && Array.isArray(res.noSpendCheckIns)) {
            saveNoSpendDates(res.noSpendCheckIns);
            try { localStorage.setItem(LS_NO_SPEND_SYNCED_URL, state.url); } catch (e) { /* abaikan */ }
            renderHeroStreak();
          }
        })
        .catch(() => { /* abaikan */ })
        .finally(() => { noSpendSyncInFlight = false; });
    }
    return;
  }

  saveNoSpendDates(cleanCloud);
  if (apiVersion >= 7 && state.url) {
    try { localStorage.setItem(LS_NO_SPEND_SYNCED_URL, state.url); } catch (e) { /* abaikan */ }
  }
}

function saveCache() {
  try {
    localStorage.setItem(LS_CACHE, JSON.stringify({
      v: 2, at: Date.now(), url: state.url, envUrl: state.envCfg ? state.envCfg.url : "", bizUrl: state.bizCfg ? state.bizCfg.url : "",
      transactions: state.transactions, budgets: state.budgets, goals: state.goals, recurring: state.recurring,
      debts: state.debts, debtPayments: state.debtPayments, envelopes: state.envelopes, gifts: state.gifts,
      crypto: state.crypto, bankPockets: state.bankPockets, bankDeposits: state.bankDeposits,
      creditCards: state.creditCards, creditInstallments: state.creditInstallments,
      businessTransactions: state.businessTransactions,
    }));
  } catch (e) { /* kuota penuh → abaikan, data tetap ada di memori */ }
}

function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(LS_CACHE) || "null");
    if (c && (c.v === 1 || c.v === 2) && c.url === state.url) return c;
  } catch (e) { /* cache rusak → abaikan */ }
  return null;
}

// Naik setiap ada perubahan lokal; hasil fetch yang dimulai sebelum perubahan dianggap basi.
let localRev = 0;
let reloadQueued = false;

async function loadAll({ silent = false } = {}) {
  const hasCustomEnv = !!(state.envCfg && state.envCfg.url && state.envCfg.secret);
  const hasCustomBiz = !!(state.bizCfg && state.bizCfg.url && state.bizCfg.secret);
  if (isLocalMode() && !hasCustomEnv && !hasCustomBiz) {
    saveCache();
    render();
    setStatus("Mode Lokal · Tersimpan di browser");
    if (!silent) toast("Mode Database Lokal aktif — data tersimpan di browser ini 📱");
    return;
  }
  if (state.loading) { reloadQueued = true; return; }
  state.loading = true;
  setSyncing(true);
  if (!silent && !state.loadedAt) showLoader(true);
  const revAtStart = localRev;
  try {
    const data = await loadDashboardData();
    if (revAtStart !== localRev) {
      // Ada transaksi yang baru disimpan selama fetch berjalan → jangan timpa, ambil ulang.
      reloadQueued = true;
      return;
    }
    if (isLocalMode() && (hasCustomEnv || hasCustomBiz)) {
      if (hasCustomEnv) {
        state.envelopes = (data.envelopes || []).filter((x) => x && x.id && x.personName).map(normalizeEnvelope);
        state.gifts = (data.gifts || []).filter((x) => x && x.id && x.recipientName).map(normalizeGift);
      }
      if (hasCustomBiz) {
        state.businessTransactions = (data.businessTransactions || []).filter((x) => x && x.id && Number(x.jumlah) > 0).map(normalizeBusinessTx);
      }
    } else {
      applyData(data);
    }
    state.loadedAt = Date.now();
    saveCache();
    render();
    setStatus(isLocalMode()
      ? (hasCustomBiz ? "Mode Lokal · Bisnis tersinkron" : "Mode Lokal · Resepsi tersinkron")
      : "Tersinkron • " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
  } catch (e) {
    setStatus("Gagal sinkron: " + e.message);
    if (!silent) toast(e.message, "error");
  } finally {
    state.loading = false;
    setSyncing(false);
    showLoader(false);
    if (reloadQueued) {
      reloadQueued = false;
      scheduleRefresh();
    }
  }
}

/** Setelah menyimpan, tarik ulang data diam-diam supaya sama persis dengan Sheet. */
function scheduleRefresh() {
  if (isLocalMode() && !(state.envCfg && state.envCfg.url) && !(state.bizCfg && state.bizCfg.url)) return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => loadAll({ silent: true }), 1500);
}

function commitLocal() {
  localRev++;
  saveCache();
  render();
  scheduleRefresh();
}

function upsertById(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
}
function removeById(list, id) {
  const sid = String(id ?? "").trim();
  const i = list.findIndex((x) => String(x.id ?? "").trim() === sid);
  if (i >= 0) list.splice(i, 1);
}

// ---------------- Perhitungan ----------------
function accountBalances() {
  const map = {};
  for (const t of state.transactions) {
    const akun = t.akun || "Tunai";
    const delta = isIncome(t) ? t.jumlah : isExpense(t) ? -t.jumlah : 0;
    map[akun] = (map[akun] || 0) + delta;
  }
  return map;
}
function rolledAccountBalances() {
  const raw = accountBalances();
  const rolled = {};
  for (const [akun, val] of Object.entries(raw)) {
    const parent = parentBankOf(akun);
    rolled[parent] = (rolled[parent] || 0) + val;
  }
  return rolled;
}
function pocketAccountName(p) {
  return String(p.pocketType || "").toUpperCase() === "MAIN" ? p.bankName : `${p.bankName} · ${p.name}`;
}
function depositAccountName(d) {
  return `${d.bankName} · Dep. ${String(d.title || "").trim().slice(0, 28)}`;
}
function estimateMonthlyInterest(balance, ratePa, taxRate = 20, days = 30) {
  if (!(balance > 0) || !(ratePa > 0) || !(days > 0)) return { gross: 0, tax: 0, net: 0 };
  const gross = balance * (ratePa / 100) * (days / 365);
  const tax = gross * (clamp(taxRate, 0, 100) / 100);
  const net = Math.max(0, gross - tax);
  return { gross: Math.round(gross), tax: Math.round(tax), net: Math.round(net) };
}
function calculateDepositYieldWeb(d) {
  const principal = Math.max(0, Number(d.principal) || 0);
  const days = Math.max(1, Number(d.tenorDays) || 90);
  const rate = Math.max(0, Number(d.interestRatePa) || 0);
  const taxRate = clamp(d.taxRate !== undefined ? Number(d.taxRate) : 20, 0, 100);
  const gross = Math.round(principal * (rate / 100) * (days / 365));
  const tax = Math.round(gross * (taxRate / 100));
  const net = Math.max(0, gross - tax);
  const startMs = Date.parse(`${d.startDate}T00:00:00Z`) || Date.now();
  const matMs = Date.parse(`${d.maturityDate}T00:00:00Z`) || (startMs + days * 86400000);
  const todayMs = Date.parse(`${todayIso()}T00:00:00Z`) || startMs;
  const span = Math.max(86400000, matMs - startMs);
  const progress = clamp((todayMs - startMs) / span, 0, 1);
  const daysRemaining = Math.max(0, Math.ceil((matMs - todayMs) / 86400000));
  return { principal, gross, tax, net, total: principal + net, progress, daysRemaining, isDue: todayIso() >= d.maturityDate };
}
function vaultMetaByBank() {
  const map = {};
  (state.bankPockets || []).filter((p) => p.active !== false).forEach((p) => {
    const k = p.bankName.toLowerCase();
    if (!map[k]) map[k] = { bankName: p.bankName, pockets: 0, deposits: 0 };
    map[k].pockets += 1;
  });
  (state.bankDeposits || []).filter((d) => d.status === "ACTIVE").forEach((d) => {
    const k = d.bankName.toLowerCase();
    if (!map[k]) map[k] = { bankName: d.bankName, pockets: 0, deposits: 0 };
    map[k].deposits += 1;
  });
  return map;
}
function vaultBadgeText(meta) {
  if (!meta) return "";
  const parts = [];
  if (meta.pockets > 0) parts.push(`${meta.pockets} Kantong`);
  if (meta.deposits > 0) parts.push(`${meta.deposits} Dep`);
  return parts.join(" · ");
}
function balanceOf(akun) {
  const map = accountBalances();
  const key = Object.keys(map).find((k) => sameText(k, akun));
  return key ? map[key] : 0;
}
function totalBalance() { return Object.values(accountBalances()).reduce((a, b) => a + b, 0); }
function monthTx(ym) { return state.transactions.filter((t) => ymOf(t.tanggal) === ym); }
function sortTxDesc(rows) {
  return rows.slice().sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
}
function monthTotals(ym) {
  const rows = monthTx(ym).filter((t) => !isFlowExcluded(t));
  const income = rows.filter(isIncome).reduce((a, t) => a + t.jumlah, 0);
  const expense = rows.filter(isExpense).reduce((a, t) => a + t.jumlah, 0);
  return { income, expense, net: income - expense, count: monthTx(ym).length };
}
function expenseByCategory(ym) {
  const by = {};
  monthTx(ym).filter((t) => isExpense(t) && !isTransfer(t)).forEach((t) => {
    const k = categoryKey(t.kategori);
    by[k] = (by[k] || 0) + t.jumlah;
  });
  return by;
}
function categoryKey(name) {
  return allCategoryNamesWeb().find((c) => sameText(c, name)) || (String(name || "").trim() || "Lainnya");
}

/** Cari pasangan transaksi transfer (keluar ↔ masuk). Aplikasi tidak menyimpan link pasangan. */
function findTransferPair(t) {
  if (!t || !isTransfer(t)) return null;
  const candidates = state.transactions.filter((o) =>
    o.id !== t.id && isTransfer(o) &&
    o.tanggal === t.tanggal && (o.jam || "") === (t.jam || "") &&
    Math.abs(o.jumlah - t.jumlah) < 0.005 && (o.deskripsi || "") === (t.deskripsi || "") &&
    (isIncome(t) ? isExpense(o) : isIncome(o)));
  if (candidates.length === 0) return null;
  const out = isExpense(t) ? t : null;
  const inn = isIncome(t) ? t : null;
  const match = candidates.find((o) => {
    if (out) return sameText(out.merchant, "Transfer ke " + o.akun) && sameText(o.merchant, "Transfer dari " + out.akun);
    return sameText(o.merchant, "Transfer ke " + inn.akun) && sameText(inn.merchant, "Transfer dari " + o.akun);
  }) || candidates[0];
  return out ? { out, inn: match } : { out: match, inn };
}

// ---------------- Jadwal transaksi berulang (port dari RecurringRepository.kt) ----------------
function nextRunAfter(iso, rule) {
  const f = String(rule.frequency || "").toUpperCase();
  const p = parseIso(iso);
  if (!p) return iso;
  if (f === "WEEKLY") return addDaysIso(iso, 7);
  if (f === "MONTHLY") {
    let y = p.y; let m = p.m + 1;
    if (m > 12) { m = 1; y += 1; }
    return isoOf(y, m, clamp(Number(rule.dayOfMonth) || 1, 1, daysInMonth(y, m)));
  }
  if (f === "YEARLY") {
    const y = p.y + 1;
    const m = clamp(Number(rule.monthOfYear) || 1, 1, 12);
    return isoOf(y, m, clamp(Number(rule.dayOfMonth) || 1, 1, daysInMonth(y, m)));
  }
  return addDaysIso(iso, 1);
}
/** Perkiraan jadwal berikutnya (≥ hari ini). nextRunDate di Sheet bisa tertinggal karena HP memperbaruinya lokal. */
function upcomingRun(rule) {
  let cur = rule.nextRunDate || rule.startDate;
  if (!parseIso(cur)) return null;
  const today = todayIso();
  for (let i = 0; i < 800 && cur < today; i++) cur = nextRunAfter(cur, rule);
  if (rule.endDate && cur > rule.endDate) return null;
  return cur;
}
/** Tanggal mulai yang cocok dengan pola (≥ hari ini), dipakai sebagai saran di form. */
function suggestStartDate(freq, dayOfMonth, dayOfWeek, monthOfYear) {
  const today = todayIso();
  const t = parseIso(today);
  if (freq === "WEEKLY") {
    const diff = (Number(dayOfWeek) - weekdayOf(today) + 7) % 7;
    return addDaysIso(today, diff);
  }
  if (freq === "MONTHLY") {
    let y = t.y; let m = t.m;
    let cand = isoOf(y, m, clamp(dayOfMonth, 1, daysInMonth(y, m)));
    if (cand < today) {
      m += 1; if (m > 12) { m = 1; y += 1; }
      cand = isoOf(y, m, clamp(dayOfMonth, 1, daysInMonth(y, m)));
    }
    return cand;
  }
  if (freq === "YEARLY") {
    const mm = clamp(monthOfYear, 1, 12);
    let cand = isoOf(t.y, mm, clamp(dayOfMonth, 1, daysInMonth(t.y, mm)));
    if (cand < today) cand = isoOf(t.y + 1, mm, clamp(dayOfMonth, 1, daysInMonth(t.y + 1, mm)));
    return cand;
  }
  return today;
}
function describeSchedule(r) {
  const f = String(r.frequency || "").toUpperCase();
  if (f === "WEEKLY") return `Mingguan · tiap ${WEEKDAYS[clamp(weekdayOf(r.startDate || todayIso()), 1, 7) - 1]}`;
  if (f === "MONTHLY") return `Bulanan · tgl ${r.dayOfMonth}`;
  if (f === "YEARLY") return `Tahunan · ${r.dayOfMonth} ${MONTHS[clamp(Number(r.monthOfYear) || 1, 1, 12) - 1]}`;
  return FREQ_LABEL[f] || f || "Harian";
}

// ---------------- Budget & goal ----------------
function budgetView(b) {
  const spent = monthTx(b.bulan)
    .filter((t) => isExpense(t) && !isTransfer(t) && sameText(t.kategori, b.kategori))
    .reduce((a, t) => a + t.jumlah, 0);
  const limit = Number(b.limitAmount) || 0;
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  const status = b.enabled === false ? "off" : pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";
  return { b, spent, limit, pct, sisa: limit - spent, status };
}

function goalView(g) {
  const saldo = g.goalAkun ? balanceOf(g.goalAkun) : 0;
  const target = Number(g.targetAmount) || 0;
  const pct = target > 0 ? (saldo / target) * 100 : 0;
  const remaining = Math.max(target - saldo, 0);
  const today = todayIso();
  const months = Math.max(monthsBetween(today, g.deadline), 0);
  const required = months > 0 ? remaining / months : remaining;
  const overdue = !!g.deadline && g.deadline < today;
  let status;
  if (saldo >= target && target > 0) status = "done";
  else if (overdue) status = "overdue";
  else if (!g.autoDebit || !(Number(g.monthlyAllocation) > 0)) status = "manual";
  else if (Number(g.monthlyAllocation) >= required) status = "ontrack";
  else status = "behind";
  return { g, saldo, target, pct, remaining, months, required, status };
}

// ---------------- Render umum ----------------
function render() {
  renderHome();
  renderPage(state.page);
}

function renderPage(page) {
  applyReceptionModeUi();
  if (page === "home") renderHome();
  else if (page === "history") renderHistory();
  else if (page === "stats") renderStats();
  else if (page === "money") renderMoney();
  else if (page === "crypto") {
    renderCrypto();
    if (Date.now() - state.cryptoLastFetch > 90000) fetchCryptoMarketQuotes().catch(() => {});
  }
  else if (page === "envelopes") renderEnvelopes();
  else if (page === "business") renderBusiness();
  else if (page === "settings") renderSettings();
  document.querySelectorAll("[data-month-label]").forEach((el) => { el.textContent = monthLabel(state.month); });
}

function txRow(t) {
  const inc = isIncome(t);
  const transfer = isTransfer(t);
  const cs = categoryStyle(transfer ? "Transfer" : t.kategori);
  const title = t.merchant || t.kategori || t.deskripsi || "(tanpa nama)";
  const tags = extractTags(t.deskripsi).slice(0, 3);
  const amtClass = transfer ? "amt-neutral" : inc ? "amt-in" : "amt-out";
  return `
    <button class="tx" type="button" data-tx="${esc(t.id)}">
      <span class="tx-ico" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(transfer ? "Transfer" : t.kategori, 20)}</span>
      <span class="tx-main">
        <span class="tx-title">${esc(title)}</span>
        <span class="tx-sub">
          <span>${esc(dateLabel(t.tanggal))}${t.jam ? " · " + esc(t.jam.slice(0, 5)) : ""}</span>
          <span class="acct-tag" style="${acctVars(t.akun)}">${esc(t.akun)}</span>
          ${transfer ? "" : `<span>${esc(categoryKey(t.kategori))}</span>`}
          ${tags.map((g) => `<span class="tag">#${esc(g)}</span>`).join("")}
        </span>
      </span>
      <span class="tx-amt ${amtClass}">${inc ? "+" : "−"} ${esc(fmtRp(t.jumlah))}</span>
    </button>`;
}

function emptyState(emoji, text, actionHtml = "") {
  return `<div class="empty"><span class="empty-emoji" aria-hidden="true">${emoji}</span>${esc(text)}${actionHtml}</div>`;
}

function matchesAccountFilter(txAkun, filterAkun) {
  if (!filterAkun) return true;
  if (sameText(txAkun, filterAkun)) return true;
  // Jika filter adalah nama bank/dompet induk (bukan sub-kantong spesifik), sertakan semua kantong/deposito di bawah bank tersebut
  if (!String(filterAkun).includes(" · ")) {
    return sameText(parentBankOf(txAkun), filterAkun);
  }
  return false;
}
function applyFilters(rows, f) {
  let out = rows;
  if (f.tipe) out = out.filter((t) => sameText(t.tipe, f.tipe));
  if (f.akun) out = out.filter((t) => matchesAccountFilter(t.akun, f.akun));
  if (f.q) {
    const q = f.q.toLowerCase();
    out = out.filter((t) => [t.merchant, t.deskripsi, t.kategori, t.akun].join(" ").toLowerCase().includes(q));
  }
  return out;
}

const TX_SORT_LABELS = {
  newest: "Terbaru",
  oldest: "Terlama",
  amount_desc: "Nominal Terbesar",
  amount_asc: "Nominal Terkecil",
};

function sortTxRows(rows, sort = "newest") {
  const copy = rows.slice();
  if (sort === "oldest") {
    return copy.sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || "")));
  }
  if (sort === "amount_desc") {
    return copy.sort((a, b) => (b.jumlah - a.jumlah) || (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
  }
  if (sort === "amount_asc") {
    return copy.sort((a, b) => (a.jumlah - b.jumlah) || (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
  }
  return sortTxDesc(copy);
}

function renderTxFilterMenu(scopeName, f, accountNames) {
  const prefix = scopeName === "hist" ? "hist" : "home";
  const btn = document.getElementById(`${prefix}FilterBtn`);
  const dot = document.getElementById(`${prefix}FilterDot`);
  const menu = document.getElementById(`${prefix}FilterMenu`);
  const meta = document.getElementById(`${prefix}FilterMeta`);
  const sort = f.sort || "newest";
  const hasActiveOpt = !!f.tipe || !!f.akun || sort !== "newest";
  if (btn) btn.classList.toggle("filtered", hasActiveOpt);
  if (dot) {
    dot.classList.toggle("hidden", !hasActiveOpt);
    dot.style.background = sameText(f.tipe, "Pemasukan")
      ? "#10B981"
      : sameText(f.tipe, "Pengeluaran")
        ? "#F43F5E"
        : "var(--primary)";
  }
  if (meta) {
    if (hasActiveOpt) {
      const tags = [
        f.tipe || null,
        f.akun || null,
        sort !== "newest" ? (TX_SORT_LABELS[sort] || sort) : null,
      ].filter(Boolean);
      meta.classList.remove("hidden");
      meta.innerHTML = `<span>${esc(tags.join(" · "))}</span><button type="button" class="tx-filter-reset" data-tx-filter-reset="${scopeName}">Reset</button>`;
    } else {
      meta.classList.add("hidden");
      meta.innerHTML = "";
    }
  }
  if (!menu) return;
  const sortItems = Object.entries(TX_SORT_LABELS).map(([val, lbl]) => {
    const active = sort === val;
    return `<button class="env-sort-item ${active ? "active" : ""}" type="button" data-tx-filter-scope="${scopeName}" data-tx-filter-kind="sort" data-tx-filter-value="${val}"><span class="chk">${active ? "✓" : ""}</span>${esc(lbl)}</button>`;
  }).join("");
  const tipeItems = [
    { v: "", lbl: "Semua", dotCls: "" },
    { v: "Pemasukan", lbl: "Pemasukan", dotCls: "sdot-green" },
    { v: "Pengeluaran", lbl: "Pengeluaran", dotCls: "sdot-rose" },
  ].map((t) => {
    const active = (!f.tipe && !t.v) || (t.v && sameText(f.tipe, t.v));
    return `<button class="env-sort-item ${active ? "active" : ""}" type="button" data-tx-filter-scope="${scopeName}" data-tx-filter-kind="tipe" data-tx-filter-value="${esc(t.v)}"><span class="chk">${active ? "✓" : ""}</span>${t.dotCls ? `<i class="sdot ${t.dotCls}"></i>` : ""}${esc(t.lbl)}</button>`;
  }).join("");
  const uniqueAccts = [...new Set(accountNames)];
  const akunItems = uniqueAccts.length ? `
    <div class="env-sort-sep"></div>
    <div class="env-sort-head">Dompet &amp; Akun</div>
    <button class="env-sort-item ${!f.akun ? "active" : ""}" type="button" data-tx-filter-scope="${scopeName}" data-tx-filter-kind="akun" data-tx-filter-value=""><span class="chk">${!f.akun ? "✓" : ""}</span>Semua Akun</button>
    ${uniqueAccts.map((a) => {
      const active = sameText(f.akun, a);
      return `<button class="env-sort-item ${active ? "active" : ""}" type="button" data-tx-filter-scope="${scopeName}" data-tx-filter-kind="akun" data-tx-filter-value="${esc(a)}"><span class="chk">${active ? "✓" : ""}</span>${esc(a)}</button>`;
    }).join("")}
  ` : "";
  const resetItem = (hasActiveOpt || f.q) ? `
    <div class="env-sort-sep"></div>
    <button class="env-sort-item" type="button" data-tx-filter-reset="${scopeName}" style="color:#F43F5E"><span class="chk">✕</span>Reset Filter</button>
  ` : "";
  menu.innerHTML = `
    <div class="env-sort-head">Urutkan</div>
    ${sortItems}
    <div class="env-sort-sep"></div>
    <div class="env-sort-head">Tipe Transaksi</div>
    ${tipeItems}
    ${akunItems}
    ${resetItem}
  `;
}

// ---------------- Home ----------------
function latestTx() { return sortTxDesc(state.transactions)[0] || null; }

// ---------------- Api Streak Rajin Mencatat (gaya TikTok) ----------------
const STREAK_TIERS = [
  { id: "spark", title: "Percikan Awal", level: 1, minDays: 0, next: 3, accent: "#D97706", outer: ["#FCD34D", "#F59E0B"], inner: ["#FFFBEB", "#FDE68A"] },
  { id: "orange", title: "Api Oranye", level: 2, minDays: 3, next: 10, accent: "#EA580C", outer: ["#FFB703", "#FF5400"], inner: ["#FFF3B0", "#FF9E00"] },
  { id: "berry", title: "Api Berry", level: 3, minDays: 10, next: 30, accent: "#D63F86", outer: ["#FF6B8B", "#D63F86"], inner: ["#FFE57F", "#FF6B6B"] },
  { id: "purple", title: "Api Ungu", level: 4, minDays: 30, next: 100, accent: "#8B5CF6", outer: ["#38BDF8", "#8B5CF6", "#EC4899"], inner: ["#E0F2FE", "#C084FC"] },
  { id: "rainbow", title: "Api Pelangi", level: 5, minDays: 100, next: null, accent: "#9333EA", outer: ["#FFD166", "#FF4D8D", "#8B5CF6", "#10B981"], inner: ["#FFFFFF", "#FFE57F"] },
];

function streakTierForDays(days) {
  if (days >= 100) return STREAK_TIERS[4];
  if (days >= 30) return STREAK_TIERS[3];
  if (days >= 10) return STREAK_TIERS[2];
  if (days >= 3) return STREAK_TIERS[1];
  return STREAK_TIERS[0];
}

function isoToEpochDay(iso) {
  const p = parseIso(iso);
  if (!p) return null;
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000);
}

function epochDayToIso(epochDay) {
  const dt = new Date(epochDay * 86400000);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function flameSvg(tier, size = 20, dimmed = false) {
  const t = typeof tier === "string" ? (STREAK_TIERS.find((x) => x.id === tier) || STREAK_TIERS[0]) : tier;
  const uid = `${t.id}_${size}_${dimmed ? "d" : "a"}_${Math.random().toString(36).slice(2, 6)}`;
  const outerCols = dimmed ? ["#FBBF24", "#D97706"] : t.outer;
  const innerCols = dimmed ? ["#FEF3C7", "#FDE68A"] : t.inner;
  const stops = (cols) => cols.map((c, i) => `<stop offset="${Math.round((i / Math.max(1, cols.length - 1)) * 100)}%" stop-color="${c}"/>`).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" style="display:block;flex:none;opacity:${dimmed ? 0.78 : 1}">
    <defs>
      <linearGradient id="fo_${uid}" x1="0" y1="0" x2="0" y2="1">${stops(outerCols)}</linearGradient>
      <linearGradient id="fi_${uid}" x1="0" y1="0" x2="0" y2="1">${stops(innerCols)}</linearGradient>
    </defs>
    <path d="M50 4 C56 22 77 30 84 50 C90 72 74 95 50 96 C25 95 11 74 16 52 C19 38 29 30 32 22 C34 32 38 35 42 32 C44 20 45 11 50 4 Z" fill="url(#fo_${uid})"/>
    <path d="M51 40 C62 52 70 64 67 77 C64 88 57 92 50 92 C41 92 33 84 34 73 C35 60 45 52 51 40 Z" fill="url(#fi_${uid})"/>
  </svg>`;
}

function computeStreakStats() {
  const today = todayIso();
  const todayEpoch = isoToEpochDay(today);
  const noSpendList = loadNoSpendDates();
  const txDays = new Set();
  state.transactions.forEach((t) => {
    const d = isoToEpochDay(t.tanggal);
    if (d !== null && d <= todayEpoch) txDays.add(d);
  });
  const noSpendDays = new Set();
  noSpendList.forEach((s) => {
    const d = isoToEpochDay(s);
    if (d !== null && d <= todayEpoch) noSpendDays.add(d);
  });
  const activeDays = new Set([...txDays, ...noSpendDays]);
  const sorted = [...activeDays].sort((a, b) => a - b);

  let streak = 0, bestStreak = 0, shields = 0, prevDay = null;
  const frozenDays = new Set();
  for (const day of sorted) {
    if (prevDay === null) {
      streak = 1;
    } else {
      const gap = day - prevDay;
      if (gap === 1) {
        streak += 1;
      } else if (gap === 2 && shields > 0) {
        shields -= 1;
        frozenDays.add(prevDay + 1);
        streak += 1;
      } else {
        streak = 1;
        shields = 0;
      }
    }
    if (streak % 7 === 0 && shields < 2) shields += 1;
    if (streak > bestStreak) bestStreak = streak;
    prevDay = day;
  }

  const loggedToday = activeDays.has(todayEpoch);
  const checkedInNoSpendToday = noSpendDays.has(todayEpoch);
  let currentStreak = 0, isAtRisk = false, shieldProtectingYesterday = false, shieldsAvailable = 0;
  if (prevDay !== null) {
    const gapToToday = todayEpoch - prevDay;
    if (gapToToday === 0) {
      currentStreak = streak; shieldsAvailable = shields;
    } else if (gapToToday === 1) {
      currentStreak = streak; isAtRisk = true; shieldsAvailable = shields;
    } else if (gapToToday === 2 && shields > 0) {
      currentStreak = streak; isAtRisk = true; shieldProtectingYesterday = true;
      frozenDays.add(todayEpoch - 1); shieldsAvailable = shields;
    }
  }

  const dowMon0 = (((todayEpoch + 3) % 7) + 7) % 7;
  const mondayEpoch = todayEpoch - dowMon0;
  const labels = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const weekDays = labels.map((label, i) => {
    const d = mondayEpoch + i;
    const isToday = d === todayEpoch;
    let st = "future";
    if (activeDays.has(d)) st = "active";
    else if (frozenDays.has(d)) st = "frozen";
    else if (isToday) st = "pending";
    else if (d < todayEpoch) st = "missed";
    return { label, iso: epochDayToIso(d), state: st, isToday };
  });

  const badges = [
    { label: "3 Hari", emoji: "🔥", unlocked: bestStreak >= 3 },
    { label: "7 Hari", emoji: "⚡", unlocked: bestStreak >= 7 },
    { label: "14 Hari", emoji: "🩷", unlocked: bestStreak >= 14 },
    { label: "30 Hari", emoji: "💜", unlocked: bestStreak >= 30 },
    { label: "100 Hari", emoji: "🌈", unlocked: bestStreak >= 100 },
    { label: "Hari Hemat", emoji: "💚", unlocked: noSpendDays.size > 0 },
  ];

  return {
    currentStreak, bestStreak, tier: streakTierForDays(currentStreak),
    loggedToday, checkedInNoSpendToday, isAtRisk, shieldProtectingYesterday,
    shieldsAvailable, weekDays, badges,
  };
}

function renderHeroStreak() {
  const btn = document.getElementById("streakBtn");
  if (!btn) return;
  const s = computeStreakStats();
  const atRisk = s.isAtRisk && !s.loggedToday && s.currentStreak > 0;
  btn.classList.toggle("at-risk", atRisk);
  btn.innerHTML = `${flameSvg(s.tier, 17, atRisk || s.currentStreak === 0)}<span>${s.currentStreak}</span>${atRisk ? '<span class="streak-risk-dot" aria-hidden="true"></span>' : ""}`;
  btn.title = `${s.currentStreak} Hari Beruntun (${s.tier.title})`;
}

function openStreakSheet() {
  const s = computeStreakStats();
  const atRisk = s.isAtRisk && !s.loggedToday && s.currentStreak > 0;
  let statusText;
  if (s.loggedToday && s.tier.next) {
    statusText = `Api hari ini sudah menyala! ${Math.max(1, s.tier.next - s.currentStreak)} hari lagi menuju tier berikutnya.`;
  } else if (s.loggedToday) {
    statusText = "Luar biasa! Kamu sudah mencapai tier tertinggi Api Pelangi.";
  } else if (s.shieldProtectingYesterday) {
    statusText = "❄️ 1 Perisai melindungi kemarin! Catat hari ini agar api tetap menyala.";
  } else if (atRisk) {
    statusText = "⏳ Belum tercatat hari ini. Catat 1 transaksi atau Check-in Rp 0 sebelum tengah malam!";
  } else {
    statusText = "Catat 1 transaksi (atau Check-in Rp 0) hari ini untuk menyalakan api streak!";
  }

  const evoItems = [
    { tier: STREAK_TIERS[1], lbl: "3h" },
    { tier: STREAK_TIERS[2], lbl: "10h" },
    { tier: STREAK_TIERS[3], lbl: "30h" },
    { tier: STREAK_TIERS[4], lbl: "100h" },
  ];
  const evoHtml = evoItems.map((it, idx) => {
    const reached = s.currentStreak >= it.tier.minDays;
    const isCur = s.tier.id === it.tier.id;
    const line = idx < evoItems.length - 1
      ? `<div class="streak-evo-line ${s.currentStreak >= evoItems[idx + 1].tier.minDays ? "reached" : ""}"></div>`
      : "";
    return `<div class="streak-evo-node ${reached ? "reached" : ""} ${isCur ? "active" : ""}" style="--node-accent:${it.tier.accent}">
      <div class="streak-evo-circle">${flameSvg(it.tier, isCur ? 22 : 17, !reached)}</div>
      <span>${it.lbl}</span>
    </div>${line}`;
  }).join("");

  const weekHtml = s.weekDays.map((d) => {
    let dot;
    if (d.state === "active" && d.isToday) dot = `<div class="streak-day-dot today-ok">✓</div>`;
    else if (d.state === "active") dot = `<div class="streak-day-dot active">${flameSvg(s.tier, 18, false)}</div>`;
    else if (d.state === "frozen") dot = `<div class="streak-day-dot frozen">❄️</div>`;
    else if (d.state === "pending") dot = `<div class="streak-day-dot pending">${flameSvg(s.tier, 16, true)}</div>`;
    else dot = `<div class="streak-day-dot idle"></div>`;
    return `<div class="streak-day ${d.isToday ? "today" : ""}"><span class="streak-day-lbl">${d.label}</span>${dot}</div>`;
  }).join("");

  const badgesHtml = s.badges.map((b) =>
    `<span class="streak-badge-chip ${b.unlocked ? "unlocked" : ""}">${b.emoji} ${esc(b.label)}</span>`
  ).join("");

  let actionHtml;
  if (!s.loggedToday) {
    actionHtml = `<button class="btn btn-primary btn-block setup-primary-btn" type="button" data-action="toggle-no-spend">Hari Ini Tanpa Belanja (Check-in Rp 0)</button>`;
  } else if (s.checkedInNoSpendToday) {
    actionHtml = `<button class="btn btn-ghost btn-block setup-primary-btn" type="button" data-action="toggle-no-spend">✓ Check-in Tanpa Belanja Hari Ini (Batalkan)</button>`;
  } else {
    actionHtml = `<div class="streak-safe-banner">✓ Transaksi hari ini sudah tercatat — Api aman!</div>`;
  }

  openSheet("Api Streak", `
    <div class="streak-sheet" style="--streak-accent:${s.tier.accent}">
      <div class="streak-flame-aura">${flameSvg(s.tier, 64, atRisk || s.currentStreak === 0)}</div>
      <h2 class="streak-big-title">${s.currentStreak} Hari Beruntun</h2>
      <span class="streak-tier-pill">${esc(s.tier.title)} · Level ${s.tier.level}</span>
      <p class="streak-sub ${atRisk ? "risk" : ""}">${esc(statusText)}</p>

      <div class="streak-evo">
        <div class="streak-evo-title">Evolusi Warna Api</div>
        <div class="streak-evo-row">${evoHtml}</div>
      </div>

      <div class="streak-week">${weekHtml}</div>

      <div class="streak-stats-grid">
        <div class="streak-stat-box">
          <div class="k">Rekor Terbaik</div>
          <div class="v">${s.bestStreak} Hari</div>
        </div>
        <div class="streak-stat-box">
          <div class="k">Perisai Streak</div>
          <div class="v">${s.shieldsAvailable} ❄️</div>
          <div class="h">+1 tiap 7 hari (maks 2)</div>
        </div>
      </div>

      <div class="streak-badges">${badgesHtml}</div>
      ${actionHtml}
    </div>
  `);
}

function toggleNoSpendToday() {
  const today = todayIso();
  const list = loadNoSpendDates();
  const idx = list.indexOf(today);
  let added;
  if (idx >= 0) {
    list.splice(idx, 1);
    added = false;
  } else {
    list.push(today);
    added = true;
  }
  saveNoSpendDates(list);
  const pending = loadNoSpendPending();
  pending[today] = added;
  saveNoSpendPending(pending);
  renderHeroStreak();
  openStreakSheet();
  toast(added ? "🔥 Check-in Hari Tanpa Belanja (Rp 0) dicatat!" : "Check-in Rp 0 hari ini dibatalkan.");

  if (state.url && !isLocalMode()) {
    localRev++;
    api.streakNoSpendToggle(today, added)
      .then((res) => {
        if (res && Array.isArray(res.noSpendCheckIns)) {
          saveNoSpendDates(res.noSpendCheckIns);
          const p = loadNoSpendPending();
          delete p[today];
          saveNoSpendPending(p);
          try { localStorage.setItem(LS_NO_SPEND_SYNCED_URL, state.url); } catch (e) { /* abaikan */ }
          renderHeroStreak();
        }
      })
      .catch(() => { /* jika offline atau Code.gs belum v7, tetap tersimpan lokal & akan sync otomatis saat tersedia */ });
  }
}

function renderHome() {
  const ym = currentYM();
  const totals = monthTotals(ym);
  const prevTotals = monthTotals(addMonths(ym, -1));
  const curBal = totalBalance();
  document.getElementById("greeting").textContent = greeting();
  const localBadge = document.getElementById("heroLocalBadge");
  if (localBadge) localBadge.classList.toggle("hidden", !isLocalMode());
  document.getElementById("todayLabel").textContent = longDateLabel(todayIso());
  const balEl = document.getElementById("kpiBalance");
  if (balEl) {
    animateHeroBalanceWeb(balEl, curBal, state.hide);
  }
  const incEl = document.getElementById("kpiIncome");
  if (incEl) animateSimpleRpWeb(incEl, "kpi:income", totals.income, state.hide);
  const expEl = document.getElementById("kpiExpense");
  if (expEl) animateSimpleRpWeb(expEl, "kpi:expense", totals.expense, state.hide);
  const incMomEl = document.getElementById("kpiIncomeMom");
  if (incMomEl) {
    const m = formatMomDelta(totals.income, prevTotals.income);
    incMomEl.textContent = m.text;
    incMomEl.className = `pill-mom${m.cls ? " " + m.cls : ""}`;
  }
  const expMomEl = document.getElementById("kpiExpenseMom");
  if (expMomEl) {
    const m = formatMomDelta(totals.expense, prevTotals.expense);
    expMomEl.textContent = m.text;
    expMomEl.className = `pill-mom${m.cls ? " " + m.cls : ""}`;
  }
  const growthEl = document.getElementById("kpiGrowth");
  const growthLblEl = document.getElementById("kpiGrowthLabel");
  if (growthEl) {
    const g = formatMonthlyAssetGrowth(totals.net, curBal);
    growthEl.textContent = g.text;
    growthEl.classList.toggle("pos", g.cls === "pos");
    growthEl.classList.toggle("neg", g.cls === "neg");
    if (growthLblEl) growthLblEl.textContent = `Pertumbuhan bulan ini ${g.dir}`;
  }
  renderHeroStreak();
  for (const id of ["hideBtn", "sideHideBtn"]) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.innerHTML = `<svg class="ico"><use href="#${state.hide ? "i-eye-off" : "i-eye"}"/></svg>`;
    btn.setAttribute("aria-label", state.hide ? "Tampilkan saldo" : "Sembunyikan saldo");
    btn.title = btn.getAttribute("aria-label");
  }

  renderHeroTicker();
  if (Date.now() - state.cryptoLastFetch > 90000) fetchCryptoMarketQuotes().catch(() => {});
  renderAccounts();
  renderHomeSide();

  const monthRows = monthTx(ym);
  const accountNames = sortAccounts([...new Set(monthRows.map((t) => parentBankOf(t.akun)))]);
  renderTxFilterMenu("home", state.home, accountNames);
  renderHomeQuickChips(accountNames);
  const rows = sortTxRows(applyFilters(monthRows, state.home), state.home.sort);
  const list = document.getElementById("homeList");
  if (rows.length === 0) {
    const last = latestTx();
    if (monthRows.length > 0) {
      list.innerHTML = emptyState("🔎", "Tidak ada transaksi yang cocok dengan filter.");
    } else if (last) {
      // Ada data di bulan lain → arahkan ke bulan terakhir yang ada transaksinya
      list.innerHTML = emptyState("🗓️", `Belum ada transaksi bulan ini. Terakhir dicatat ${dateLabel(last.tanggal, true)}.`,
        `<br><button class="btn btn-soft btn-sm" type="button" data-action="history-latest">Lihat ${esc(monthLabel(ymOf(last.tanggal)))}</button>
         <button class="btn btn-primary btn-sm" type="button" data-action="add">➕ Catat</button>`);
    } else {
      list.innerHTML = emptyState("🌸", "Belum ada transaksi. Yuk mulai catat!", `<br><button class="btn btn-primary btn-sm" type="button" data-action="add">➕ Catat transaksi</button>`);
    }
    return;
  }
  const shown = rows.slice(0, HOME_LIST_LIMIT);
  list.innerHTML = shown.map(txRow).join("") + (rows.length > shown.length
    ? `<button class="btn btn-ghost btn-block more-btn" type="button" data-action="home-see-all-history">Lihat semua (${rows.length} transaksi)</button>`
    : "");
}

function renderHomeQuickChips(accountNames) {
  const el = document.getElementById("homeQuickChips");
  if (!el) return;
  const f = state.home;
  const allActive = !f.tipe && !f.akun;
  const chips = [
    `<button type="button" class="chip ${allActive ? "active" : ""}" data-home-qchip="all">Semua</button>`,
    `<button type="button" class="chip ${sameText(f.tipe, "Pengeluaran") ? "active" : ""}" data-home-qchip="tipe:Pengeluaran">Pengeluaran</button>`,
    `<button type="button" class="chip ${sameText(f.tipe, "Pemasukan") ? "active" : ""}" data-home-qchip="tipe:Pemasukan">Pemasukan</button>`,
    ...accountNames.slice(0, 6).map((acc) => {
      const act = sameText(f.akun, acc);
      return `<button type="button" class="chip ${act ? "active" : ""}" data-home-qchip="akun:${esc(acc)}">${esc(acc)}</button>`;
    }),
  ];
  el.innerHTML = chips.join("");
  el.querySelectorAll("[data-home-qchip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.homeQchip || "";
      if (val === "all") {
        state.home.tipe = "";
        state.home.akun = "";
      } else if (val.startsWith("tipe:")) {
        const t = val.slice(5);
        state.home.tipe = sameText(state.home.tipe, t) ? "" : t;
      } else if (val.startsWith("akun:")) {
        const a = val.slice(5);
        state.home.akun = sameText(state.home.akun, a) ? "" : a;
      }
      renderHome();
    });
  });
}

function miniProgress(emoji, name, pct, color, sub) {
  return `
    <div class="mini-prog">
      <div class="top"><span aria-hidden="true">${emoji}</span><span class="name">${esc(name)}</span><span style="color:${color}">${Math.round(pct)}%</span></div>
      <div class="bar"><span style="width:${clamp(pct, 0, 100).toFixed(1)}%;background:${color}"></span></div>
      <div class="sub">${sub}</div>
    </div>`;
}

/** Panel ringkasan di samping daftar transaksi (hanya terlihat di layar PC). */
function renderHomeSide() {
  const el = document.getElementById("homeSide");
  if (!el || !isDesktop()) return;
  const ym = currentYM();
  const t = monthTotals(ym);
  const budgets = state.budgets.filter((b) => b.bulan === ym && b.enabled !== false)
    .map(budgetView).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const goals = state.goals.filter((g) => g.enabled !== false).map(goalView).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const upcoming = state.recurring.filter((r) => r.enabled !== false)
    .map((r) => ({ r, next: upcomingRun(r) })).filter((x) => x.next)
    .sort((a, b) => a.next.localeCompare(b.next)).slice(0, 4);
  const topCats = Object.entries(expenseByCategory(ym)).sort((a, b) => b[1] - a[1]).slice(0, 4);

  el.innerHTML = `
    <section class="card side-card">
      <div class="card-head"><h2>📅 ${esc(monthLabel(ym))}</h2><button class="link-btn" type="button" data-goto="stats">Statistik ›</button></div>
      <div class="mini-stats">
        <div><span>Pemasukan</span><b class="amt-in">${esc(fmtRp(t.income))}</b></div>
        <div><span>Pengeluaran</span><b class="amt-out">${esc(fmtRp(t.expense))}</b></div>
        <div><span>Selisih</span><b>${esc(fmtRp(t.net))}</b></div>
      </div>
      ${topCats.length ? `<div style="margin-top:12px">${topCats.map(([name, val]) => {
        const pct = t.expense > 0 ? (val / t.expense) * 100 : 0;
        return miniProgress(categoryIconHtml(name, 15), name, pct, categoryStyle(name).c, esc(fmtRp(val)));
      }).join("")}</div>` : ""}
    </section>
    <section class="card side-card">
      <div class="card-head"><h2>🧮 Budget</h2><button class="link-btn" type="button" data-goto="money">Kelola ›</button></div>
      ${budgets.length
        ? budgets.map((v) => miniProgress(categoryIconHtml(v.b.kategori, 15), v.b.kategori, v.pct, STATUS_COLOR[v.status], `${esc(fmtRp(v.spent))} / ${esc(fmtRp(v.limit))}`)).join("")
        : `<p class="side-empty">Belum ada budget bulan ini.</p>`}
    </section>
    <section class="card side-card">
      <div class="card-head"><h2>🎯 Goal</h2><button class="link-btn" type="button" data-goto="money">Lihat ›</button></div>
      ${goals.length
        ? goals.map((v) => miniProgress(v.status === "done" ? "🏆" : "🎯", v.g.name, v.pct, v.status === "done" ? "#10B981" : "#C9367A", `${esc(fmtRp(v.saldo))} / ${esc(fmtRp(v.target))}`)).join("")
        : `<p class="side-empty">Belum ada goal tabungan.</p>`}
    </section>
    <section class="card side-card">
      <div class="card-head"><h2>🔁 Jadwal Berikutnya</h2></div>
      ${upcoming.length
        ? upcoming.map(({ r, next }) => `
          <div class="mini-stats" style="padding:6px 0;border-top:1px dashed var(--line)">
            <div><span>${esc(dateLabel(next))} · ${esc(r.merchant || r.kategori)}</span><b class="${sameText(r.tipe, "Pemasukan") ? "amt-in" : "amt-out"}">${esc(fmtRp(r.jumlah))}</b></div>
          </div>`).join("")
        : `<p class="side-empty">Belum ada transaksi berulang aktif.</p>`}
    </section>
    ${(() => {
      const hList = state.debts.filter((d) => !d.settled && d.tipe === "HUTANG");
      const pList = state.debts.filter((d) => !d.settled && d.tipe === "PIUTANG");
      const hSum = hList.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
      const pSum = pList.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
      return `
        <section class="card side-card">
          <div class="card-head"><h2>🤝 Hutang &amp; Piutang</h2><button class="link-btn" type="button" data-goto="money">Kelola ›</button></div>
          <div class="mini-stats">
            <div><span>Hutang Saya (${hList.length})</span><b class="amt-out">${esc(fmtRp(hSum))}</b></div>
            <div><span>Hutang Orang (${pList.length})</span><b class="amt-in">${esc(fmtRp(pSum))}</b></div>
          </div>
        </section>`;
    })()}`;
}

function renderAccounts() {
  const map = rolledAccountBalances();
  const vaultMap = vaultMetaByBank();
  const el = document.getElementById("accounts");
  const openBtn = document.getElementById("openWalletsBtn");
  // Tata letak tetap mengikuti urutan dompet user (termasuk yang bersaldo Rp 0 agar tidak berpindah-pindah)
  const shown = sortAccounts(allAccountNames());
  const totalPos = shown.reduce((s, n) => s + Math.max(0, Number(map[n]) || 0), 0);

  if (openBtn) openBtn.textContent = `Semua (${shown.length}) ›`;

  el.innerHTML = shown.map((name) => {
    const val = Number(map[name]) || 0;
    const ratio = val > 0 && totalPos > 0 ? clamp((val / totalPos) * 100, 6, 100) : 0;
    const vMeta = vaultMap[name.toLowerCase()];
    const vBadge = vaultBadgeText(vMeta);
    const isKrom = /^krom\b/i.test(name.trim());
    const isVaultPrimary = (vMeta && Number(vMeta.pocketCount) >= 3) || isKrom;
    const theme = window.CatalystCatalog && window.CatalystCatalog.cardTheme
      ? window.CatalystCatalog.cardTheme(name)
      : { mode: "soft", start: "", end: "" };
    const cardMode = isVaultPrimary ? "primary" : "soft";
    const cardCls = `acct acct-${cardMode}`;
    const pStart = isKrom ? "#6A4FE0" : (theme.start || "");
    const pEnd = isKrom ? "#421C94" : (theme.end || "");
    const cardVars = `${acctVars(name)};--card-s:${pStart};--card-e:${pEnd}`;
    const cleanName = String(name || "").trim();
    const nameLen = cleanName.length;
    const nameSizeCls = nameLen >= 13 ? "xs" : (nameLen >= 10 ? "sm" : (nameLen >= 8 ? "md" : ""));
    const compactVault = vBadge ? vBadge.replace(/Kantong/g, "Kt").replace(/Deposito/g, "Dep") : "";
    const valText = state.hide ? "Rp ••••" : fmtRpRaw(val);
    const valSizeCls = valText.length >= 14 ? "xs" : (valText.length >= 12 ? "sm" : "");
    return `
      <button class="${cardCls}" style="${cardVars}" type="button" data-open-wallet="${esc(name)}">
        <div class="acct-main">
          ${accountLogoHtml(name, 24, { seamless: isVaultPrimary })}
          <div class="acct-info">
            <div class="acct-name ${nameSizeCls}">${esc(name)}</div>
            ${compactVault ? `<div class="acct-vault-tag">${esc(compactVault)}</div>` : ""}
          </div>
        </div>
        <div class="acct-bottom">
          <div class="acct-val ${valSizeCls} ${val < 0 ? "neg" : ""}" data-acct-val="${esc(name)}">${esc(valText)}</div>
          <div class="acct-bar"><span style="width:${ratio.toFixed(1)}%"></span></div>
        </div>
      </button>`;
  }).join("");

  // Animasi Smooth Count-Up/Down + highlight border untuk tiap kartu Dompet & Akun
  if (!state.hide) {
    shown.forEach((name) => {
      const val = Number(map[name]) || 0;
      const valEl = [...el.querySelectorAll("[data-acct-val]")].find((node) => node.dataset.acctVal === name);
      if (!valEl) return;
      const cardEl = valEl.closest(".acct");
      animateWalletRpWeb(valEl, cardEl, `wallet:${name.toLowerCase()}`, val);
    });
  }
}

// =========================================================================
//  ANIMASI NOMINAL SMOOTH COUNT-UP/DOWN + PIL DELTA & FLASH (OPSI 3 + DELTA)
// =========================================================================
const animNumPrev = Object.create(null);
const animNumRaf = Object.create(null);

function cancelAnimNum(key) {
  if (animNumRaf[key]) {
    cancelAnimationFrame(animNumRaf[key]);
    delete animNumRaf[key];
  }
}

function runCountUpRaf(key, fromVal, toVal, durationMs, onFrame) {
  cancelAnimNum(key);
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const cur = fromVal + (toVal - fromVal) * eased;
    onFrame(cur, t >= 1);
    if (t < 1) {
      animNumRaf[key] = requestAnimationFrame(step);
    } else {
      delete animNumRaf[key];
    }
  };
  animNumRaf[key] = requestAnimationFrame(step);
}

function formatDigitsIdWeb(val) {
  const rounded = Math.round(Number(val) || 0);
  const neg = rounded < 0 ? "-" : "";
  return neg + Math.abs(rounded).toLocaleString("id-ID");
}

function animateHeroBalanceWeb(balEl, target, hidden) {
  const key = "kpi:balance";
  if (hidden) {
    cancelAnimNum(key);
    animNumPrev[key] = target;
    balEl.textContent = "Rp ••••••";
    return;
  }
  const hasPrev = Object.prototype.hasOwnProperty.call(animNumPrev, key);
  const prev = hasPrev ? animNumPrev[key] : 0;
  const delta = hasPrev ? (target - prev) : 0;
  const isUpdate = hasPrev && Math.abs(delta) >= 0.5;
  animNumPrev[key] = target;

  let numSpan = balEl.querySelector(".kpi-num-digits");
  if (!numSpan) {
    balEl.innerHTML = `<span class="rp-prefix">Rp</span><span class="kpi-num-digits">${esc(formatDigitsIdWeb(prev))}</span>`;
    numSpan = balEl.querySelector(".kpi-num-digits");
  }

  // Pil delta melayang & kilau warna hanya saat ada perubahan transaksi (bukan saat pertama buka)
  const oldPill = balEl.querySelector(".kpi-delta-pill");
  if (oldPill) oldPill.remove();
  numSpan.classList.remove("num-flash-up", "num-flash-down");

  if (isUpdate) {
    void numSpan.offsetWidth;
    numSpan.classList.add(delta > 0 ? "num-flash-up" : "num-flash-down");
    const pill = document.createElement("span");
    pill.className = `kpi-delta-pill ${delta > 0 ? "pos" : "neg"}`;
    pill.textContent = `${delta > 0 ? "+Rp " : "−Rp "}${Math.abs(Math.round(delta)).toLocaleString("id-ID")}`;
    balEl.appendChild(pill);
    setTimeout(() => { if (pill.parentNode) pill.remove(); }, 2300);
  }

  const fromVal = hasPrev ? prev : 0;
  if (Math.abs(target - fromVal) < 0.5) {
    numSpan.textContent = formatDigitsIdWeb(target);
    return;
  }
  runCountUpRaf(key, fromVal, target, hasPrev ? 520 : 720, (cur, done) => {
    numSpan.textContent = formatDigitsIdWeb(done ? target : cur);
  });
}

function animateSimpleRpWeb(el, key, target, hidden) {
  if (hidden) {
    cancelAnimNum(key);
    animNumPrev[key] = target;
    el.textContent = "Rp ••••••";
    return;
  }
  const hasPrev = Object.prototype.hasOwnProperty.call(animNumPrev, key);
  const prev = hasPrev ? animNumPrev[key] : 0;
  const delta = hasPrev ? (target - prev) : 0;
  animNumPrev[key] = target;

  el.classList.remove("num-flash-up", "num-flash-down");
  if (hasPrev && Math.abs(delta) >= 0.5) {
    void el.offsetWidth;
    el.classList.add(delta > 0 ? "num-flash-up" : "num-flash-down");
  }
  if (Math.abs(target - prev) < 0.5) {
    el.textContent = fmtRpRaw(target);
    return;
  }
  runCountUpRaf(key, prev, target, hasPrev ? 520 : 700, (cur, done) => {
    el.textContent = fmtRpRaw(done ? target : cur);
  });
}

function animateWalletRpWeb(valEl, cardEl, key, target) {
  const hasPrev = Object.prototype.hasOwnProperty.call(animNumPrev, key);
  const prev = hasPrev ? animNumPrev[key] : 0;
  const delta = hasPrev ? (target - prev) : 0;
  animNumPrev[key] = target;

  if (hasPrev && Math.abs(delta) >= 0.5 && cardEl) {
    const cls = delta > 0 ? "acct-flash-in" : "acct-flash-out";
    cardEl.classList.remove("acct-flash-in", "acct-flash-out");
    void cardEl.offsetWidth;
    cardEl.classList.add(cls);
    setTimeout(() => cardEl.classList.remove(cls), 1400);
  }
  if (Math.abs(target - prev) < 0.5) {
    valEl.textContent = fmtRpRaw(target);
    return;
  }
  runCountUpRaf(key, prev, target, hasPrev ? 500 : 660, (cur, done) => {
    valEl.textContent = fmtRpRaw(done ? target : cur);
  });
}

function openAddAccountCatalogSheet({ onSelect = null } = {}) {
  const catalog = window.CatalystCatalog ? window.CatalystCatalog.ACCOUNT_CATALOG : [];
  const cs = { tab: "ALL", q: "" };

  const draw = (body) => {
    const addedSet = new Set(loadAddedAccounts().map((x) => x.toLowerCase()));
    const q = cs.q.trim().toLowerCase();
    const filtered = catalog.filter((a) => {
      const tabOk = cs.tab === "ALL" || a.group === cs.tab;
      const qOk = !q || a.name.toLowerCase().includes(q) || (a.aliases || []).some((al) => al.toLowerCase().includes(q));
      return tabOk && qOk;
    });

    body.innerHTML = `
      <div class="form">
        <label class="search-wrap" style="margin-bottom:8px">
          <svg class="ico"><use href="#i-search"/></svg>
          <input type="search" id="catSearchInput" class="search" placeholder="Cari DANA, Krom Bank, Jago, SeaBank, BCA..." value="${esc(cs.q)}" />
        </label>
        <div class="seg seg-full" style="margin-bottom:10px">
          ${[["ALL", "Semua"], ["EWALLET", "E-Wallet"], ["DIGITAL_BANK", "Bank Digital"], ["BANK", "Bank"], ["OTHER", "Lainnya"]].map(([k, lbl]) => `
            <button type="button" class="seg-btn ${cs.tab === k ? "active" : ""}" data-cat-tab="${k}">${lbl}</button>
          `).join("")}
        </div>
        <div class="catalog-grid">
          ${filtered.map((a) => {
            const active = addedSet.has(a.name.toLowerCase());
            return `
              <button type="button" class="catalog-item ${active ? "active" : ""}" data-pick-catalog="${esc(a.name)}">
                ${accountLogoHtml(a.name, 34)}
                <div class="catalog-item-meta">
                  <div class="catalog-item-name">${esc(a.name)}</div>
                  <div class="catalog-item-cat">${esc(a.catLabel)}</div>
                </div>
                <span class="catalog-check">${active ? "✓" : "+"}</span>
              </button>`;
          }).join("")}
        </div>
        <div class="row-2" style="margin-top:12px;align-items:end">
          <label class="field" style="flex:1;margin:0"><span class="field-label">Atau Nama Dompet Kustom</span>
            <input type="text" id="catCustomName" maxlength="40" placeholder="Mis. Dompet Event / Brankas" /></label>
          <button type="button" class="btn btn-primary btn-sm" id="catCustomAddBtn" style="height:44px">+ Tambah</button>
        </div>
        <div class="form-actions" style="margin-top:10px">
          <button type="button" class="btn btn-primary btn-block" id="catDoneBtn">Selesai</button>
        </div>
      </div>`;

    const searchInput = body.querySelector("#catSearchInput");
    searchInput.addEventListener("input", () => {
      cs.q = searchInput.value;
      const pos = searchInput.selectionStart;
      draw(body);
      const next = body.querySelector("#catSearchInput");
      if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (e) {} }
    });
    body.querySelectorAll("[data-cat-tab]").forEach((b) => b.addEventListener("click", () => {
      cs.tab = b.dataset.catTab;
      draw(body);
    }));
    body.querySelectorAll("[data-pick-catalog]").forEach((b) => b.addEventListener("click", () => {
      const name = b.dataset.pickCatalog;
      if (onSelect) {
        addAddedAccount(name);
        renderAccounts();
        toast(`${name} ditambahkan & dipilih ✓`);
        onSelect(name);
        return;
      }
      const added = toggleAddedAccount(name);
      renderAccounts();
      toast(added ? `${name} ditambahkan ke Dompet & Akun ✓` : `${name} dihapus dari daftar aktif`);
      draw(body);
    }));
    body.querySelector("#catCustomAddBtn").addEventListener("click", () => {
      const custom = (body.querySelector("#catCustomName").value || "").trim();
      if (!custom) return toast("Tulis nama dompet dulu.", "error");
      addAddedAccount(custom);
      renderAccounts();
      toast(`${custom} ditambahkan ✓`);
      if (onSelect) return onSelect(custom);
      body.querySelector("#catCustomName").value = "";
      draw(body);
    });
    body.querySelector("#catDoneBtn").addEventListener("click", () => closeSheet());
  };

  openSheet("Tambah Dompet & Bank 🏦", "<div></div>", draw, { wide: true });
}

function openWalletSheet(initialAccount = null) {
  const map = rolledAccountBalances();
  const vaultMap = vaultMetaByBank();
  const ordered = allAccountNames().map((name) => {
    const style = accountStyle(name);
    const vMeta = vaultMap[name.toLowerCase()] || null;
    return {
      name,
      saldo: Number(map[name]) || 0,
      style,
      group: style.group || "OTHER",
      vMeta,
    };
  });
  const totalPos = ordered.reduce((s, x) => s + (x.saldo > 0 ? x.saldo : 0), 0);
  const initialIsZero = initialAccount
    ? Math.abs(ordered.find((x) => sameText(x.name, initialAccount))?.saldo || 0) <= 0.01
    : false;
  const ws = {
    filter: "ALL",
    hideZero: !initialIsZero && ordered.some((x) => Math.abs(x.saldo) > 0.01),
    expanded: initialAccount,
  };

  const renderSheetContent = (body) => {
    const visible = ordered.filter((x) => {
      const matchGroup = ws.filter === "ALL" || x.group === ws.filter;
      const matchBal = !ws.hideZero || Math.abs(x.saldo) > 0.01;
      return matchGroup && matchBal;
    });
    const groups = ["EWALLET", "DIGITAL_BANK", "BANK", "OTHER"]
      .filter((g) => ws.filter === "ALL" || ws.filter === g)
      .map((g) => ({ key: g, meta: ACCOUNT_GROUP_META[g] || { title: g }, items: visible.filter((x) => x.group === g) }))
      .filter((g) => g.items.length > 0);

    const groupsHtml = groups.length === 0
      ? `<div class="empty"><span class="empty-emoji">👛</span>Semua akun pada filter ini bersaldo Rp 0.${ws.hideZero ? `<br><button class="btn btn-soft btn-sm" type="button" id="wsShowZeroBtn">Tampilkan Akun Rp 0</button>` : ""}</div>`
      : groups.map((g) => {
          const gSum = g.items.reduce((s, x) => s + x.saldo, 0);
          return `
            <div class="wallet-group-hdr">
              <span>${esc(g.meta.title)}</span>
              <b>${esc(fmtRp(gSum))}</b>
            </div>
            ${g.items.map((it) => {
              const exp = ws.expanded && sameText(ws.expanded, it.name);
              const pct = it.saldo > 0 && totalPos > 0 ? Math.round((it.saldo / totalPos) * 100) : 0;
              const barW = it.saldo > 0 && totalPos > 0 ? clamp((it.saldo / totalPos) * 100, 2, 100) : 0;
              return `
                <div class="wallet-row ${exp ? "expanded" : ""}" style="${acctVars(it.name)}">
                  <div class="wallet-row-main" data-ws-toggle="${esc(it.name)}">
                    ${accountLogoHtml(it.name, 38)}
                    <div class="wallet-row-info">
                      <div class="wallet-row-title">
                        <span>${esc(it.name)}</span>
                        ${it.saldo > 0 && totalPos > 0 ? `<span class="wallet-pct">${pct}%</span>` : ""}
                      </div>
                      <div class="acct-bar" style="margin-top:6px"><span style="width:${barW.toFixed(1)}%"></span></div>
                    </div>
                    <div class="wallet-row-right">
                      <div class="wallet-row-bal ${it.saldo < 0 ? "amt-out" : ""}">${esc(fmtRp(it.saldo))}</div>
                      <div class="wallet-row-sub">${it.vMeta ? `🏦 ${esc(vaultBadgeText(it.vMeta))}` : esc(it.style.catLabel || "Lainnya")}</div>
                    </div>
                  </div>
                  ${exp ? `
                    <div class="wallet-qa">
                      <button class="btn btn-primary" type="button" data-ws-transfer="${esc(it.name)}">🔁 Pindah</button>
                      <button class="btn btn-soft" type="button" data-ws-add="${esc(it.name)}">➕ Catat</button>
                      <button class="btn btn-ghost" type="button" data-ws-hist="${esc(it.name)}">🧾 Riwayat</button>
                    </div>
                    <button class="btn btn-ghost btn-block btn-sm" style="margin-top:8px" type="button" data-ws-adjust="${esc(it.name)}">
                      ⚖️ Sesuaikan Saldo ${esc(it.name)}
                    </button>
                    ${(it.group === "DIGITAL_BANK" || it.group === "BANK" || it.vMeta) ? `
                      <button class="btn btn-soft btn-block btn-sm" style="margin-top:8px" type="button" data-ws-vault="${esc(it.name)}">
                        🏦 ${it.vMeta ? `Kelola Kantong & Deposito (${esc(vaultBadgeText(it.vMeta))})` : `Atur Kantong & Deposito ${esc(it.name)}`} ›
                      </button>` : ""}` : ""}
                </div>`;
            }).join("")}`;
        }).join("");

    body.innerHTML = `
      <div class="wallet-head-bar">
        <span style="font-size:12.5px;color:var(--muted);font-weight:700">Dikelompokkan otomatis · Tap akun untuk aksi</span>
        <span class="wallet-total-chip">${esc(fmtRp(totalBalance()))}</span>
      </div>
      <div class="seg seg-full">
        ${[["ALL", "Semua"], ["EWALLET", "E-Wallet"], ["DIGITAL_BANK", "Bank Digital"], ["BANK", "Bank"], ["OTHER", "Tunai"]].map(([k, lbl]) => `
          <button type="button" class="seg-btn ${ws.filter === k ? "active" : ""}" data-ws-filter="${k}">${lbl}</button>
        `).join("")}
      </div>
      <div class="wallet-switch-row">
        <span>Menampilkan ${visible.length} akun</span>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
          <span>Sembunyikan Rp 0</span>
          <span class="switch"><input type="checkbox" id="wsHideZero" ${ws.hideZero ? "checked" : ""} /><span class="track"></span></span>
        </label>
      </div>
      <div>${groupsHtml}</div>
      <div class="form-actions" style="margin-top:14px">
        <button class="btn btn-soft" type="button" id="wsAddBtn">+ Tambah Akun</button>
        <button class="btn btn-ghost" type="button" id="wsOrderBtn">Atur Urutan</button>
        <button class="btn btn-primary" type="button" id="wsTransferBtn">🔁 Pindah</button>
      </div>`;

    body.querySelectorAll("[data-ws-filter]").forEach((b) => b.addEventListener("click", () => {
      ws.filter = b.dataset.wsFilter;
      renderSheetContent(body);
    }));
    const hz = body.querySelector("#wsHideZero");
    if (hz) hz.addEventListener("change", () => { ws.hideZero = hz.checked; renderSheetContent(body); });
    const sz = body.querySelector("#wsShowZeroBtn");
    if (sz) sz.addEventListener("click", () => { ws.hideZero = false; renderSheetContent(body); });
    body.querySelectorAll("[data-ws-toggle]").forEach((row) => row.addEventListener("click", () => {
      const name = row.dataset.wsToggle;
      ws.expanded = ws.expanded && sameText(ws.expanded, name) ? null : name;
      renderSheetContent(body);
    }));
    body.querySelectorAll("[data-ws-transfer]").forEach((b) => b.addEventListener("click", () => {
      openTransferForm(null, b.dataset.wsTransfer);
    }));
    body.querySelectorAll("[data-ws-add]").forEach((b) => b.addEventListener("click", () => {
      openTxForm({ akun: b.dataset.wsAdd });
    }));
    body.querySelectorAll("[data-ws-hist]").forEach((b) => b.addEventListener("click", () => {
      openHistoryForAccount(b.dataset.wsHist);
    }));
    body.querySelectorAll("[data-ws-adjust]").forEach((b) => b.addEventListener("click", () => {
      openAdjustBalanceSheet(b.dataset.wsAdjust);
    }));
    body.querySelectorAll("[data-ws-vault]").forEach((b) => b.addEventListener("click", () => {
      openBankVaultSheet(b.dataset.wsVault);
    }));
    body.querySelector("#wsAddBtn").addEventListener("click", () => openAddAccountCatalogSheet());
    body.querySelector("#wsOrderBtn").addEventListener("click", () => openWalletOrderSheet());
    body.querySelector("#wsTransferBtn").addEventListener("click", () => openTransferForm());
  };

  openSheet("Akun Penyimpanan Dana 💳", "<div></div>", renderSheetContent);
}

function openAdjustBalanceSheet(accountName, { exactAccount = false, onAfterSave = null } = {}) {
  const cleanName = String(accountName || "Tunai").trim() || "Tunai";
  const currentBal = (exactAccount || cleanName.includes(" · "))
    ? (Number(accountBalances()[cleanName]) || 0)
    : (Number(rolledAccountBalances()[cleanName]) || Number(accountBalances()[cleanName]) || 0);
  let isNeg = currentBal < 0;
  const initDigits = Math.abs(Math.round(currentBal)) === 0
    ? ""
    : String(Math.abs(Math.round(currentBal))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const html = `
    <form class="form adj-form" id="adjustBalForm" novalidate>
      <div class="adj-wallet-head">
        ${accountLogoHtml(cleanName, 40, { seamless: true })}
        <div class="adj-wallet-meta">
          <b>${esc(cleanName)}</b>
          <span>Saldo aktual dompet</span>
        </div>
        <div class="adj-wallet-cur">
          <small>Tercatat</small>
          <b class="${currentBal < 0 ? "amt-out" : ""}">${esc(fmtRpRaw(currentBal))}</b>
        </div>
      </div>

      <div class="adj-hero-field">
        <span class="adj-hero-label">Saldo aktual sekarang</span>
        <div class="amount-wrap adj-amount-wrap ${isNeg ? "is-neg" : ""}" id="adjAmountWrap">
          <span id="adjPrefix">${isNeg ? "-Rp" : "Rp"}</span>
          <input type="text" inputmode="numeric" id="adjAmount" value="${esc(initDigits)}" placeholder="0" autocomplete="off" />
          <button type="button" class="adj-clear-btn ${initDigits ? "" : "hidden"}" id="adjClearBtn" aria-label="Hapus nominal">✕</button>
        </div>
      </div>

      <div class="adj-ctrl-row">
        <div class="seg seg-sm adj-sign-seg" role="group" aria-label="Tanda saldo">
          <button type="button" class="seg-btn ${!isNeg ? "active" : ""}" data-adj-sign="pos">Positif (+)</button>
          <button type="button" class="seg-btn ${isNeg ? "active" : ""}" data-adj-sign="neg">Minus (−)</button>
        </div>
        <button type="button" class="adj-zero-chip ${initDigits ? "" : "hidden"}" id="adjZeroBtn">Set Rp 0</button>
      </div>

      <div id="adjDiffBox" class="adj-diff-pill hidden">
        <span id="adjDiffLabel">Saldo bertambah</span>
        <b id="adjDiffVal">Rp 0</b>
      </div>

      <div class="adj-note-wrap">
        <input type="text" id="adjNote" placeholder="Catatan (opsional) · mis. hitung fisik / biaya admin" autocomplete="off" />
      </div>

      <button type="submit" class="btn btn-primary btn-block adj-submit-btn" id="adjSaveBtn">Simpan Penyesuaian</button>
      <p class="adj-footnote">Dicatat sebagai <b>Penyesuaian Saldo</b> · tidak memengaruhi grafik Pemasukan/Pengeluaran bulanan.</p>
    </form>`;

  openSheet("Sesuaikan Saldo", html, (body) => {
    const amtEl = body.querySelector("#adjAmount");
    const wrapEl = body.querySelector("#adjAmountWrap");
    const prefixEl = body.querySelector("#adjPrefix");
    const clearBtn = body.querySelector("#adjClearBtn");
    const zeroBtn = body.querySelector("#adjZeroBtn");
    const diffBox = body.querySelector("#adjDiffBox");
    const diffLabel = body.querySelector("#adjDiffLabel");
    const diffVal = body.querySelector("#adjDiffVal");
    const saveBtn = body.querySelector("#adjSaveBtn");
    const form = body.querySelector("#adjustBalForm");

    const computeTarget = () => {
      const mag = parseResetBalDigits(amtEl.value);
      return isNeg ? -mag : mag;
    };
    const syncSignUi = () => {
      prefixEl.textContent = isNeg ? "-Rp" : "Rp";
      wrapEl.classList.toggle("is-neg", isNeg);
      body.querySelectorAll("[data-adj-sign]").forEach((b) => {
        b.classList.toggle("active", (b.dataset.adjSign === "neg") === isNeg);
      });
    };
    const updateDiff = () => {
      const mag = parseResetBalDigits(amtEl.value);
      const hasInput = String(amtEl.value || "").trim().length > 0;
      clearBtn.classList.toggle("hidden", !hasInput);
      zeroBtn.classList.toggle("hidden", mag <= 0);
      const target = computeTarget();
      const diff = target - currentBal;
      const hasDiff = Math.abs(diff) >= 0.5;
      saveBtn.disabled = !hasDiff;
      if (!hasDiff) {
        diffBox.classList.add("hidden");
        return;
      }
      const up = diff > 0;
      diffBox.classList.remove("hidden");
      diffBox.classList.toggle("up", up);
      diffBox.classList.toggle("down", !up);
      diffLabel.textContent = up ? "↗ Saldo bertambah" : "↘ Saldo berkurang";
      diffVal.textContent = `${up ? "+" : "-"}${fmtRpRaw(Math.abs(diff))}`;
    };

    body.querySelectorAll("[data-adj-sign]").forEach((btn) => {
      btn.addEventListener("click", () => {
        isNeg = btn.dataset.adjSign === "neg";
        syncSignUi();
        updateDiff();
      });
    });
    const resetZero = () => {
      amtEl.value = "";
      isNeg = false;
      syncSignUi();
      updateDiff();
      amtEl.focus();
    };
    clearBtn.addEventListener("click", resetZero);
    zeroBtn.addEventListener("click", resetZero);
    amtEl.addEventListener("input", () => {
      const raw = amtEl.value.trim();
      if (raw.startsWith("-")) {
        isNeg = true;
        syncSignUi();
      }
      amtEl.value = formatResetBalDigits(raw);
      updateDiff();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const target = computeTarget();
      const diff = target - currentBal;
      if (Math.abs(diff) < 0.5) return;
      const note = String(body.querySelector("#adjNote").value || "").trim();
      const nowDt = new Date();
      const tx = {
        id: uuid(),
        tanggal: todayIso(),
        jam: `${pad2(nowDt.getHours())}:${pad2(nowDt.getMinutes())}`,
        tipe: diff > 0 ? "Pemasukan" : "Pengeluaran",
        kategori: "Penyesuaian Saldo",
        merchant: `Penyesuaian Saldo ${cleanName}`,
        deskripsi: note || `Penyesuaian dari ${fmtRpRaw(currentBal)} ke ${fmtRpRaw(target)}`,
        jumlah: Math.abs(diff),
        sumber: "penyesuaian-saldo",
        akun: cleanName,
      };
      saveBtn.disabled = true;
      saveBtn.textContent = "Menyimpan...";
      try {
        await api.saveTx(tx);
        state.transactions.unshift(tx);
        localRev++;
        saveCache();
        render();
        if (typeof onAfterSave === "function") onAfterSave();
        else closeSheet();
        toast(`Saldo ${cleanName} disesuaikan ke ${fmtRpRaw(target)} ✓`);
      } catch (err) {
        toast((err && err.message) || "Gagal menyesuaikan saldo.", "error");
        saveBtn.disabled = false;
        saveBtn.textContent = "Simpan Penyesuaian";
      }
    });
    updateDiff();
    setTimeout(() => amtEl.focus(), 60);
  });
}

function openWalletOrderSheet() {
  let current = allAccountNames();
  const draw = (body) => {
    body.innerHTML = `
      <p style="font-size:12.5px;color:var(--muted);font-weight:700;margin-bottom:10px">Geser naik atau turun urutan dompet di layar utama.</p>
      ${current.map((name, i) => `
          <div class="wallet-order-row" style="${acctVars(name)}">
            ${accountLogoHtml(name, 34)}
            <b>${esc(name)}</b>
            <button class="icon-btn icon-btn-sm" type="button" data-ord="-1" data-idx="${i}" ${i === 0 ? "disabled" : ""}>▲</button>
            <button class="icon-btn icon-btn-sm" type="button" data-ord="1" data-idx="${i}" ${i === current.length - 1 ? "disabled" : ""}>▼</button>
          </div>`).join("")}
      <div class="form-actions" style="margin-top:12px">
        <button class="btn btn-primary" type="button" id="ordDone">Selesai ✓</button>
      </div>`;
    body.querySelectorAll("[data-ord]").forEach((b) => b.addEventListener("click", () => {
      const idx = Number(b.dataset.idx);
      const next = idx + Number(b.dataset.ord);
      if (next < 0 || next >= current.length) return;
      const [m] = current.splice(idx, 1);
      current.splice(next, 0, m);
      saveAccountOrder(current);
      renderAccounts();
      draw(body);
    }));
    body.querySelector("#ordDone").addEventListener("click", () => openWalletSheet());
  };
  openSheet("Atur Urutan Akun", "<div></div>", draw);
}

function openHistoryForAccount(akun) {
  const clean = String(akun || "").trim();
  state.hist.akun = clean;
  state.hist.q = "";
  state.hist.tipe = "";
  const histSearch = document.getElementById("histSearch");
  if (histSearch) histSearch.value = "";
  // Jika bulan yang dipilih tidak punya transaksi dompet ini, lompat otomatis ke bulan terakhir dompet ini bertransaksi
  if (clean) {
    const curMatches = monthTx(state.month).some((t) => matchesAccountFilter(t.akun, clean));
    if (!curMatches) {
      const latestForAcct = sortTxDesc(state.transactions).find((t) => matchesAccountFilter(t.akun, clean));
      if (latestForAcct) state.month = ymOf(latestForAcct.tanggal);
    }
  }
  closeSheet();
  goTo("history");
}

// ---------------- Riwayat ----------------
function renderHistory() {
  const rowsMonth = monthTx(state.month);
  const sort = state.hist.sort || "newest";
  const rows = sortTxRows(applyFilters(rowsMonth, state.hist), sort);
  const activeWallet = state.hist.akun || "";
  const summarySource = activeWallet ? rows : rowsMonth;
  const nonTransfer = summarySource.filter((t) => !isFlowExcluded(t));
  const income = nonTransfer.filter(isIncome).reduce((s, t) => s + t.jumlah, 0);
  const expense = nonTransfer.filter(isExpense).reduce((s, t) => s + t.jumlah, 0);
  const net = income - expense;

  const walletBannerHtml = activeWallet ? `
    <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 13px;border-radius:14px;background:var(--primary-soft);border:1px solid color-mix(in srgb,var(--primary) 28%,transparent)">
      <div style="display:flex;align-items:center;gap:8px;min-width:0">
        ${accountLogoHtml(parentBankOf(activeWallet), 24)}
        <span style="font-size:12.5px;font-weight:800;color:var(--on-primary-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Riwayat khusus: ${esc(activeWallet)} (${rows.length})</span>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 10px;min-height:28px;font-size:11.5px;flex:none" data-tx-filter-reset="hist">Tampilkan Semua ✕</button>
    </div>` : "";

  document.getElementById("histSummary").innerHTML = `
    ${walletBannerHtml}
    <div class="sum-card"><div class="lbl">Pemasukan</div><div class="val amt-in">${esc(fmtRp(income))}</div></div>
    <div class="sum-card"><div class="lbl">Pengeluaran</div><div class="val amt-out">${esc(fmtRp(expense))}</div></div>
    <div class="sum-card"><div class="lbl">Selisih</div><div class="val">${esc(fmtRp(net))}</div></div>`;
  const acctOptions = sortAccounts([...new Set([...rowsMonth.map((t) => t.akun), ...(activeWallet ? [activeWallet] : [])])]);
  renderTxFilterMenu("hist", state.hist, acctOptions);

  const el = document.getElementById("histList");
  if (rows.length === 0) {
    el.innerHTML = emptyState(rowsMonth.length === 0 && !activeWallet ? "🗓️" : "🔎",
      activeWallet
        ? `Belum ada transaksi ${activeWallet} di ${monthLabel(state.month)}.`
        : (rowsMonth.length === 0 ? `Belum ada transaksi di ${monthLabel(state.month)}.` : "Tidak ada transaksi yang cocok."),
      activeWallet ? `<br><button class="btn btn-soft btn-sm" type="button" data-tx-filter-reset="hist">Tampilkan Semua Dompet</button>` : "");
    return;
  }
  const isFlatAmountSort = sort === "amount_desc" || sort === "amount_asc";
  if (isFlatAmountSort) {
    if (isDesktop()) {
      el.innerHTML = `
        <div class="table-card"><table class="tx-table">
          <thead><tr><th>Tanggal / Jam</th><th>Keterangan</th><th>Kategori</th><th>Akun</th><th class="right">Jumlah</th></tr></thead>
          <tbody>${rows.map((t) => {
            const inc = isIncome(t);
            const transfer = isTransfer(t);
            const cs = categoryStyle(transfer ? "Transfer" : t.kategori);
            const title = t.merchant || t.kategori || "(tanpa nama)";
            const amtClass = transfer ? "amt-neutral" : inc ? "amt-in" : "amt-out";
            return `
              <tr class="tx-row" data-tx="${esc(t.id)}" tabindex="0">
                <td class="cell-time">${esc(dateLabel(t.tanggal))}${t.jam ? " · " + esc(t.jam.slice(0, 5)) : ""}</td>
                <td class="cell-main"><b>${esc(title)}</b>${t.deskripsi ? `<span>${esc(t.deskripsi)}</span>` : ""}</td>
                <td><span class="cat-chip" style="--c:${cs.c};--cbg:${cs.bg}">${categoryIconHtml(transfer ? "Transfer" : t.kategori, 14)} ${esc(transfer ? "Transfer" : categoryKey(t.kategori))}</span></td>
                <td><span class="acct-tag" style="${acctVars(t.akun)}">${esc(t.akun)}</span></td>
                <td class="right tx-amt ${amtClass}">${inc ? "+" : "−"} ${esc(fmtRp(t.jumlah))}</td>
              </tr>`;
          }).join("")}</tbody>
        </table></div>`;
      return;
    }
    el.innerHTML = `<div class="tx-list">${rows.map(txRow).join("")}</div>`;
    return;
  }
  const groups = new Map();
  rows.forEach((t) => {
    if (!groups.has(t.tanggal)) groups.set(t.tanggal, []);
    groups.get(t.tanggal).push(t);
  });
  const dayNet = (list) => list.filter((t) => !isTransfer(t)).reduce((a, t) => a + (isIncome(t) ? t.jumlah : isExpense(t) ? -t.jumlah : 0), 0);
  const netHtml = (net, cls = "") => Math.round(net) === 0 ? "" :
    `<span class="${cls} ${net > 0 ? "amt-in" : "amt-out"}">${net > 0 ? "+" : "−"} ${esc(fmtRp(Math.abs(net)))}</span>`;

  if (isDesktop()) {
    // PC: tabel yang rapi, satu baris per transaksi, dikelompokkan per hari
    el.innerHTML = `
      <div class="table-card"><table class="tx-table">
        <thead><tr><th>Jam</th><th>Keterangan</th><th>Kategori</th><th>Akun</th><th class="right">Jumlah</th></tr></thead>
        <tbody>${[...groups.entries()].map(([date, list]) => `
          <tr class="day-row"><td colspan="5"><b>${esc(longDateLabel(date))}</b>${netHtml(dayNet(list), "day-net")}</td></tr>
          ${list.map(txTableRow).join("")}`).join("")}
        </tbody>
      </table></div>`;
    return;
  }
  el.innerHTML = [...groups.entries()].map(([date, list]) => `
      <div class="day-group">
        <div class="day-head"><b>${esc(longDateLabel(date))}</b>${netHtml(dayNet(list))}</div>
        <div class="tx-list">${list.map(txRow).join("")}</div>
      </div>`).join("");
}

function txTableRow(t) {
  const inc = isIncome(t);
  const transfer = isTransfer(t);
  const cs = categoryStyle(transfer ? "Transfer" : t.kategori);
  const title = t.merchant || t.kategori || "(tanpa nama)";
  const amtClass = transfer ? "amt-neutral" : inc ? "amt-in" : "amt-out";
  return `
    <tr class="tx-row" data-tx="${esc(t.id)}" tabindex="0">
      <td class="cell-time">${esc((t.jam || "").slice(0, 5) || "—")}</td>
      <td class="cell-main"><b>${esc(title)}</b>${t.deskripsi ? `<span>${esc(t.deskripsi)}</span>` : ""}</td>
      <td><span class="cat-chip" style="--c:${cs.c};--cbg:${cs.bg}">${categoryIconHtml(transfer ? "Transfer" : t.kategori, 14)} ${esc(transfer ? "Transfer" : categoryKey(t.kategori))}</span></td>
      <td><span class="acct-tag" style="${acctVars(t.akun)}">${esc(t.akun)}</span></td>
      <td class="right tx-amt ${amtClass}">${inc ? "+" : "−"} ${esc(fmtRp(t.jumlah))}</td>
    </tr>`;
}

// ---------------- Statistik ----------------
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function buildCashflowPoints() {
  const ym = state.month;
  const sum = (rows, pred) => rows.filter(pred).reduce((a, t) => a + t.jumlah, 0);
  if (state.gran === "bulanan") {
    const pts = [];
    for (let off = -5; off <= 0; off++) {
      const m = addMonths(ym, off);
      const mt = monthTx(m).filter((t) => !isFlowExcluded(t));
      pts.push({ label: MONTHS[Number(m.slice(5)) - 1].slice(0, 3), income: sum(mt, isIncome), expense: sum(mt, isExpense) });
    }
    return pts;
  }
  const [y, m] = ym.split("-").map(Number);
  const days = daysInMonth(y, m);
  const rows = monthTx(ym).filter((t) => !isFlowExcluded(t));
  const daily = [];
  for (let d = 1; d <= days; d++) {
    const iso = isoOf(y, m, d);
    const dt = rows.filter((t) => t.tanggal === iso);
    daily.push({ day: d, income: sum(dt, isIncome), expense: sum(dt, isExpense) });
  }
  if (state.gran === "mingguan") {
    const weeks = [];
    daily.forEach((b) => {
      const w = Math.floor((b.day - 1) / 7);
      if (!weeks[w]) weeks[w] = { label: "Mg " + (w + 1), income: 0, expense: 0 };
      weeks[w].income += b.income;
      weeks[w].expense += b.expense;
    });
    return weeks;
  }
  return daily.map((b) => ({ label: String(b.day), income: b.income, expense: b.expense }));
}

function categoryTotals(ym, wantIncome = false) {
  const by = {};
  monthTx(ym).filter((t) => !isFlowExcluded(t) && (wantIncome ? isIncome(t) : isExpense(t))).forEach((t) => {
    const k = categoryKey(t.kategori);
    by[k] = (by[k] || 0) + t.jumlah;
  });
  return by;
}

function isStatsSecVisible(id) {
  const prefs = state.statsPrefs || loadStatsPrefs();
  if (!prefs.enabledSections.includes(id)) return false;
  if (!prefs.useTabs) return true;
  const group = STATS_TAB_GROUPS[state.statsTab || "flow"] || STATS_TAB_GROUPS.flow;
  return group.includes(id);
}

function applyStatsPreset(preset) {
  const base = loadStatsPrefs();
  let next;
  if (preset === "web") {
    next = { ...base, useTabs: false, useBarChart: false, showHeroSavingsRing: false, enabledSections: ["cashflow", "category", "merchants", "compare"] };
  } else if (preset === "health") {
    next = { ...base, useTabs: true, useBarChart: false, showHeroSavingsRing: true, enabledSections: ["insights", "cashflow", "heatmap", "category", "progress", "export"] };
  } else if (preset === "pro") {
    next = { ...base, useTabs: false, useBarChart: true, showHeroSavingsRing: true, enabledSections: [...DEFAULT_STATS_SECTIONS] };
  } else {
    next = sanitizeStatsPrefs(null);
  }
  state.statsPrefs = sanitizeStatsPrefs(next);
  saveStatsPrefs();
}

function renderStats() {
  state.statsPrefs = sanitizeStatsPrefs(state.statsPrefs);
  const prefs = state.statsPrefs;
  if (state.statsSelectedDay && ymOf(state.statsSelectedDay) !== state.month) state.statsSelectedDay = null;

  renderStatsHero(prefs);

  const tabWrap = document.getElementById("statsTabWrap");
  if (tabWrap) {
    tabWrap.classList.toggle("hidden", !prefs.useTabs);
    tabWrap.querySelectorAll("[data-stats-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.statsTab === state.statsTab);
    });
  }

  document.querySelectorAll("#granSeg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.gran === state.gran));
  document.querySelectorAll("#cashflowTypeSeg .seg-btn").forEach((b) => {
    b.classList.toggle("active", (b.dataset.chartType === "bar") === prefs.useBarChart);
  });
  document.querySelectorAll("#catKindSeg .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.catKind === state.statsCatType);
  });

  const grid = document.getElementById("statsGrid");
  if (grid) {
    prefs.sectionOrder.forEach((id) => {
      const sec = grid.querySelector(`[data-stats-sec="${id}"]`);
      if (sec) {
        sec.classList.toggle("hidden", !isStatsSecVisible(id));
        grid.appendChild(sec);
      }
    });
  }

  if (isStatsSecVisible("insights")) renderStatsInsights();
  if (isStatsSecVisible("heatmap")) renderStatsHeatmap();
  if (isStatsSecVisible("cashflow")) renderCashflow();
  if (isStatsSecVisible("category")) renderCategory();
  if (isStatsSecVisible("wallets")) renderStatsWallets();
  if (isStatsSecVisible("merchants")) renderTopMerchants();
  if (isStatsSecVisible("compare")) renderCompare();
  if (isStatsSecVisible("progress")) renderStatsProgress();
  if (isStatsSecVisible("export")) {
    const sub = document.getElementById("statsExportSub");
    const cnt = monthTx(state.month).length;
    if (sub) sub.textContent = `Laporan ${monthLabel(state.month)} • ${cnt} transaksi siap diunduh PDF / CSV`;
  }
}

function renderStatsHero(prefs) {
  const el = document.getElementById("statsHeroSub");
  if (!el) return;
  const totals = monthTotals(state.month);
  const prevTotals = monthTotals(addMonths(state.month, -1));
  const momPct = prevTotals.expense > 0 ? ((totals.expense - prevTotals.expense) / prevTotals.expense) * 100 : null;
  const momText = momPct === null ? "" : `${momPct > 0 ? "▲" : momPct < 0 ? "▼" : "•"} ${Math.abs(momPct).toFixed(1)}% vs bln lalu`;

  if (!prefs.showHeroSavingsRing) {
    el.innerHTML = `<div class="hero-pills three">
      <div class="pill"><span class="pill-ico"><svg class="ico"><use href="#i-up"/></svg></span><div><div class="pill-label">Pemasukan</div><div class="pill-val">${esc(fmtRp(totals.income))}</div></div></div>
      <div class="pill"><span class="pill-ico"><svg class="ico"><use href="#i-down"/></svg></span><div><div class="pill-label">Pengeluaran</div><div class="pill-val">${esc(fmtRp(totals.expense))}</div></div></div>
      <div class="pill"><span class="pill-ico"><svg class="ico"><use href="#i-sparkle"/></svg></span><div><div class="pill-label">Selisih</div><div class="pill-val">${esc(fmtRp(totals.net))}</div></div></div>
    </div>`;
    return;
  }

  const rawRate = totals.income > 0 ? ((totals.income - totals.expense) / totals.income) * 100 : 0;
  const rateClamped = clamp(rawRate, 0, 100);
  const r = 30;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - rateClamped / 100);
  const ringColor = rawRate >= 20 ? "#86EFAC" : rawRate > 0 ? "#FDE047" : "#FDA4AF";

  el.innerHTML = `
    <div class="stats-ring-hero">
      <div class="stats-ring-svg" aria-hidden="true">
        <svg viewBox="0 0 76 76">
          <circle cx="38" cy="38" r="${r}" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="8"/>
          <circle cx="38" cy="38" r="${r}" fill="none" stroke="${ringColor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"/>
        </svg>
        <div class="stats-ring-center"><b>${totals.income > 0 ? Math.round(clamp(rawRate, -99, 100)) : 0}%</b><small>Tabung</small></div>
      </div>
      <div class="stats-ring-meta">
        <div class="stats-ring-row"><span>📈 Pemasukan</span><b>${esc(fmtRp(totals.income))}</b></div>
        <div class="stats-ring-row"><span>📉 Pengeluaran</span><b>${esc(fmtRp(totals.expense))}</b></div>
        <div class="stats-ring-row"><span>✨ Selisih Bersih</span><b>${esc(fmtRp(totals.net))}</b></div>
        ${momText ? `<span class="stats-mom-pill">${esc(momText)}</span>` : ""}
      </div>
    </div>`;
}

function renderStatsInsights() {
  const el = document.getElementById("statsInsights");
  if (!el) return;
  const rows = monthTx(state.month).filter((t) => !isFlowExcluded(t));
  if (rows.length === 0) {
    el.innerHTML = emptyState("💡", `Belum ada transaksi di ${monthLabel(state.month)} untuk dianalisis.`);
    return;
  }
  const totals = monthTotals(state.month);
  const prevTotals = monthTotals(addMonths(state.month, -1));
  const [y, m] = state.month.split("-").map(Number);
  const now = new Date();
  const curYm = currentYM();
  const activeDays = state.month === curYm ? now.getDate() : daysInMonth(y, m);
  const avgDaily = activeDays > 0 ? totals.expense / activeDays : 0;

  const byDay = new Map();
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  rows.filter(isExpense).forEach((t) => {
    byDay.set(t.tanggal, (byDay.get(t.tanggal) || 0) + t.jumlah);
    const p = parseIso(t.tanggal);
    if (p) byDow[(new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7] += t.jumlah;
  });
  let peakDay = null;
  let peakDayAmt = 0;
  byDay.forEach((v, k) => { if (v > peakDayAmt) { peakDayAmt = v; peakDay = k; } });
  let peakDow = 0;
  byDow.forEach((v, idx) => { if (v > byDow[peakDow]) peakDow = idx; });

  const momDiff = totals.expense - prevTotals.expense;
  const momPct = prevTotals.expense > 0 ? ((momDiff / prevTotals.expense) * 100) : null;
  const topCat = Object.entries(categoryTotals(state.month, false)).sort((a, b) => b[1] - a[1])[0];
  const saveRate = totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : 0;

  let tip = "Catat pemasukan dan pengeluaranmu secara rutin agar tren keuangan makin terbaca.";
  if (totals.expense > totals.income && totals.income > 0) {
    tip = `⚠️ Pengeluaran bulan ini melebihi pemasukan sebesar ${fmtRp(totals.expense - totals.income)}. Cek kategori ${topCat ? topCat[0] : "terbesar"}.`;
  } else if (saveRate >= 30) {
    tip = `🌟 Mantap! Rasio tabungan ${saveRate}% melampaui target ideal 20%. Pertahankan ritme ini!`;
  } else if (topCat) {
    const share = totals.expense > 0 ? Math.round((topCat[1] / totals.expense) * 100) : 0;
    tip = `💡 Pengeluaran terbesar ada di kategori ${topCat[0]} (${share}% dari total jajan bulan ini).`;
  }

  el.innerHTML = `
    <div class="insight-grid">
      <div class="insight-tile"><div class="lbl">Rata-rata Harian</div><div class="val">${esc(fmtRp(avgDaily))}/hr</div></div>
      <div class="insight-tile"><div class="lbl">Hari Terboros</div><div class="val">${peakDay ? esc(dateLabel(peakDay, true)) : "—"}</div><div class="lbl">${peakDayAmt > 0 ? esc(fmtRp(peakDayAmt)) : "Belum ada"}</div></div>
      <div class="insight-tile"><div class="lbl">Hari Favorit Jajan</div><div class="val">${byDow[peakDow] > 0 ? WEEKDAYS[peakDow] : "—"}</div></div>
      <div class="insight-tile"><div class="lbl">Tren vs Bulan Lalu</div><div class="val ${momDiff > 0 ? "amt-out" : "amt-in"}">${momPct === null ? "Baru" : `${momPct > 0 ? "▲" : momPct < 0 ? "▼" : "•"} ${Math.abs(momPct).toFixed(1)}%`}</div></div>
    </div>
    <div class="insight-tip">${esc(tip)}</div>`;
}

function renderStatsHeatmap() {
  const el = document.getElementById("statsHeatmap");
  const clearBtn = document.getElementById("heatmapClearBtn");
  if (!el) return;
  const [y, m] = state.month.split("-").map(Number);
  const days = daysInMonth(y, m);
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;

  const byDay = new Map();
  monthTx(state.month).filter((t) => isExpense(t) && !isTransfer(t)).forEach((t) => {
    byDay.set(t.tanggal, (byDay.get(t.tanggal) || 0) + t.jumlah);
  });
  const vals = [...byDay.values()];
  const maxV = vals.length > 0 ? Math.max(...vals) : 0;

  let cells = "";
  for (let i = 0; i < offset; i++) cells += `<div class="heat-cell empty" aria-hidden="true"></div>`;
  for (let d = 1; d <= days; d++) {
    const iso = isoOf(y, m, d);
    const v = byDay.get(iso) || 0;
    const ratio = maxV > 0 ? v / maxV : 0;
    const lv = v <= 0 ? "" : ratio >= 0.75 ? "lv4" : ratio >= 0.45 ? "lv3" : ratio >= 0.18 ? "lv2" : "lv1";
    const sel = state.statsSelectedDay === iso ? "selected" : "";
    cells += `<button type="button" class="heat-cell ${lv} ${sel}" data-heat-day="${iso}" title="${dateLabel(iso, true)}: ${fmtRp(v)}">${d}</button>`;
  }

  const selAmt = state.statsSelectedDay ? (byDay.get(state.statsSelectedDay) || 0) : 0;
  if (clearBtn) clearBtn.classList.toggle("hidden", !state.statsSelectedDay);

  el.innerHTML = `
    <div class="heat-dow"><span>Sn</span><span>Sl</span><span>Rb</span><span>Km</span><span>Jm</span><span>Sb</span><span>Mg</span></div>
    <div class="heat-grid">${cells}</div>
    <div class="heat-legend">
      <span>Max harian: <b>${maxV > 0 ? esc(fmtRp(maxV)) : "—"}</b></span>
      <span class="heat-scale"><span>Ringan</span><span class="heat-dot"></span><span class="heat-dot lv1"></span><span class="heat-dot lv2"></span><span class="heat-dot lv3"></span><span class="heat-dot lv4"></span><span>Tinggi</span></span>
    </div>
    ${state.statsSelectedDay ? `<div class="heat-detail"><span>📅 ${esc(dateLabel(state.statsSelectedDay, true))}</span><b>${esc(fmtRp(selAmt))}</b></div>` : ""}`;
}

function chartReady() { return typeof window.Chart !== "undefined"; }

function renderCashflow() {
  const canvas = document.getElementById("cashflowChart");
  const empty = document.getElementById("cashflowEmpty");
  const pts = buildCashflowPoints();
  const hasData = pts.some((p) => p.income > 0 || p.expense > 0);
  if (!chartReady() || !hasData) {
    if (cashflowChart) { cashflowChart.destroy(); cashflowChart = null; }
    canvas.parentElement.classList.add("hidden");
    empty.classList.remove("hidden");
    empty.textContent = chartReady() ? "Belum ada data di periode ini 🌱" : "Grafik belum termuat (butuh internet sekali untuk mengunduh library).";
    return;
  }
  canvas.parentElement.classList.remove("hidden");
  empty.classList.add("hidden");
  const tick = cssVar("--chart-tick");
  const grid = cssVar("--chart-grid");
  const inc = cssVar("--chart-income");
  const exp = cssVar("--chart-expense");
  const wantBar = !!(state.statsPrefs && state.statsPrefs.useBarChart);
  const targetType = wantBar ? "bar" : "line";

  const data = wantBar
    ? {
        labels: pts.map((p) => p.label),
        datasets: [
          { label: "Pemasukan", data: pts.map((p) => p.income), backgroundColor: inc + "CC", borderRadius: 6, maxBarThickness: 18 },
          { label: "Pengeluaran", data: pts.map((p) => p.expense), backgroundColor: exp + "CC", borderRadius: 6, maxBarThickness: 18 },
        ],
      }
    : {
        labels: pts.map((p) => p.label),
        datasets: [
          { label: "Pemasukan", data: pts.map((p) => p.income), borderColor: inc, backgroundColor: inc + "26", fill: true, tension: 0.4, pointRadius: 2, borderWidth: 2.5 },
          { label: "Pengeluaran", data: pts.map((p) => p.expense), borderColor: exp, backgroundColor: exp + "22", fill: true, tension: 0.4, pointRadius: 2, borderWidth: 2.5 },
        ],
      };

  const opts = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { labels: { color: tick, boxWidth: 10, usePointStyle: true, font: { family: "Nunito", weight: "700" } } },
      tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtRp(c.raw)}` } },
    },
    scales: {
      x: { ticks: { color: tick, maxTicksLimit: 10, font: { family: "Nunito" } }, grid: { color: grid } },
      y: { ticks: { color: tick, callback: (v) => (state.hide ? "•••" : shortRp(v)), font: { family: "Nunito" } }, grid: { color: grid }, beginAtZero: true },
    },
  };
  if (cashflowChart && cashflowChart.config.type !== targetType) {
    cashflowChart.destroy();
    cashflowChart = null;
  }
  if (cashflowChart) { cashflowChart.data = data; cashflowChart.options = opts; cashflowChart.update(); }
  else cashflowChart = new window.Chart(canvas, { type: targetType, data, options: opts });
}

function renderCategory() {
  const canvas = document.getElementById("categoryChart");
  const listEl = document.getElementById("categoryList");
  const titleEl = document.getElementById("statsCatTitle");
  const wantIncome = state.statsCatType === "INCOME";
  if (titleEl) titleEl.textContent = wantIncome ? "🍩 Pemasukan per Kategori" : "🍩 Pengeluaran per Kategori";

  const entries = Object.entries(categoryTotals(state.month, wantIncome)).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((a, e) => a + e[1], 0);
  if (entries.length === 0) {
    if (categoryChart) { categoryChart.destroy(); categoryChart = null; }
    canvas.parentElement.classList.add("hidden");
    listEl.innerHTML = emptyState("🍩", wantIncome ? "Belum ada pemasukan di bulan ini." : "Belum ada pengeluaran di bulan ini.");
    return;
  }
  listEl.innerHTML = entries.slice(0, 8).map(([name, val], i) => {
    const cs = categoryStyle(name);
    const pct = total > 0 ? (val / total) * 100 : 0;
    return `
      <div class="cat-row">
        <span class="emo" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(name, 18)}</span>
        <div><div class="name">${esc(name)}</div><div class="bar"><span style="width:${pct.toFixed(1)}%;background:${PALETTE[i % PALETTE.length]}"></span></div></div>
        <div class="val">${esc(fmtRp(val))}<small>${pct.toFixed(0)}%</small></div>
      </div>`;
  }).join("");
  if (!chartReady()) { canvas.parentElement.classList.add("hidden"); return; }
  canvas.parentElement.classList.remove("hidden");
  const data = {
    labels: entries.slice(0, 8).map((e) => e[0]),
    datasets: [{ data: entries.slice(0, 8).map((e) => e[1]), backgroundColor: PALETTE, borderWidth: 3, borderColor: cssVar("--surface"), hoverOffset: 6 }],
  };
  const opts = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "62%",
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.label}: ${fmtRp(c.raw)}` } } },
  };
  if (categoryChart) { categoryChart.data = data; categoryChart.options = opts; categoryChart.update(); }
  else categoryChart = new window.Chart(canvas, { type: "doughnut", data, options: opts });
}

function renderStatsWallets() {
  const el = document.getElementById("statsWallets");
  if (!el) return;
  const by = new Map();
  monthTx(state.month).filter((t) => isExpense(t) && !isTransfer(t)).forEach((t) => {
    const k = String(t.akun || "Tunai").trim() || "Tunai";
    const cur = by.get(k) || { akun: k, total: 0, count: 0 };
    cur.total += t.jumlah;
    cur.count += 1;
    by.set(k, cur);
  });
  const list = [...by.values()].sort((a, b) => b.total - a.total);
  const sum = list.reduce((a, x) => a + x.total, 0);
  if (list.length === 0) {
    el.innerHTML = emptyState("👛", "Belum ada pengeluaran tercatat di dompet bulan ini.");
    return;
  }
  el.innerHTML = list.slice(0, 8).map((w) => {
    const st = accountStyle(w.akun);
    const pct = sum > 0 ? (w.total / sum) * 100 : 0;
    return `
      <div class="cat-row">
        <span class="emo" style="--c:${st.c};--cbg:${st.bg}" aria-hidden="true">${st.emoji}</span>
        <div>
          <div class="name">${esc(w.akun)} <small class="muted" style="font-weight:700">· ${w.count}×</small></div>
          <div class="bar"><span style="width:${pct.toFixed(1)}%;background:${st.from}"></span></div>
        </div>
        <div class="val">${esc(fmtRp(w.total))}<small>${pct.toFixed(0)}%</small></div>
      </div>`;
  }).join("");
}

function renderTopMerchants() {
  const el = document.getElementById("topMerchants");
  const by = new Map();
  monthTx(state.month).filter((t) => isExpense(t) && !isTransfer(t) && t.merchant.trim()).forEach((t) => {
    const k = t.merchant.trim().toLowerCase();
    const cur = by.get(k) || { name: t.merchant.trim(), total: 0, count: 0 };
    cur.total += t.jumlah;
    cur.count += 1;
    by.set(k, cur);
  });
  const top = [...by.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  el.innerHTML = top.length === 0
    ? emptyState("🏪", "Belum ada pengeluaran dengan nama merchant.")
    : top.map((m, i) => `
      <div class="rank-row">
        <span class="rank-no">${i + 1}</span>
        <div class="rank-main"><b>${esc(m.name)}</b><span>${m.count}× transaksi</span></div>
        <div class="rank-val amt-out">${esc(fmtRp(m.total))}</div>
      </div>`).join("");
}

function renderCompare() {
  const el = document.getElementById("compareList");
  const now = expenseByCategory(state.month);
  const prev = expenseByCategory(addMonths(state.month, -1));
  const keys = [...new Set([...Object.keys(now), ...Object.keys(prev)])]
    .filter((k) => (now[k] || 0) > 0 || (prev[k] || 0) > 0)
    .sort((a, b) => (now[b] || 0) - (now[a] || 0));
  if (keys.length === 0) { el.innerHTML = emptyState("📈", "Belum ada pengeluaran untuk dibandingkan."); return; }
  el.innerHTML = keys.slice(0, 8).map((k) => {
    const a = prev[k] || 0;
    const b = now[k] || 0;
    let change;
    if (a === 0) change = `<small class="badge badge-info">Baru</small>`;
    else {
      const pct = ((b - a) / a) * 100;
      const up = pct > 0;
      change = `<small class="${up ? "amt-out" : "amt-in"}">${up ? "▲" : pct < 0 ? "▼" : "•"} ${Math.abs(pct).toFixed(1)}%</small>`;
    }
    const cs = categoryStyle(k);
    return `
      <div class="rank-row">
        <span class="rank-no cat" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(k, 17)}</span>
        <div class="rank-main"><b>${esc(k)}</b><span>Bulan lalu ${esc(fmtRp(a))}</span></div>
        <div class="rank-val">${esc(fmtRp(b))}${change}</div>
      </div>`;
  }).join("");
}

function renderStatsProgress() {
  const el = document.getElementById("statsProgress");
  if (!el) return;
  const budgets = state.budgets.filter((b) => b.bulan === state.month && b.enabled !== false).map(budgetView).sort((a, b) => b.pct - a.pct);
  const goals = state.goals.filter((g) => g.enabled !== false).map(goalView);
  if (budgets.length === 0 && goals.length === 0) {
    el.innerHTML = emptyState("🎯", "Belum ada budget atau goal aktif di bulan ini.");
    return;
  }
  const budgetHtml = budgets.slice(0, 4).map((v) => `
    <div class="stats-prog-mini">
      <div class="stats-prog-top"><span>${categoryIconHtml(v.b.kategori, 15)} Budget ${esc(v.b.kategori)}</span><span style="color:${STATUS_COLOR[v.status]}">${Math.round(v.pct)}%</span></div>
      <div class="bar"><span style="width:${clamp(v.pct, 0, 100).toFixed(1)}%;background:${STATUS_COLOR[v.status]}"></span></div>
      <div class="stats-prog-sub"><span>${esc(fmtRp(v.spent))} / ${esc(fmtRp(v.limit))}</span><span>Sisa ${esc(fmtRp(Math.max(0, v.sisa)))}</span></div>
    </div>`).join("");
  const goalHtml = goals.slice(0, 4).map((v) => {
    const color = v.status === "done" ? "#10B981" : "linear-gradient(90deg,#EC4899,#A04FD6)";
    return `
      <div class="stats-prog-mini">
        <div class="stats-prog-top"><span>${v.status === "done" ? "🏆" : "🎯"} Goal ${esc(v.g.name)}</span><span>${v.pct.toFixed(0)}%</span></div>
        <div class="bar"><span style="width:${clamp(v.pct, 0, 100).toFixed(1)}%;background:${color}"></span></div>
        <div class="stats-prog-sub"><span>${esc(fmtRp(v.saldo))} / ${esc(fmtRp(v.target))}</span><span>${GOAL_STATUS[v.status].label}</span></div>
      </div>`;
  }).join("");
  el.innerHTML = `<div class="stats-prog-sec">${budgetHtml}${goalHtml}</div>`;
}

function openStatsConfigSheet() {
  const draw = (body) => {
    const p = sanitizeStatsPrefs(state.statsPrefs);
    state.statsPrefs = p;
    const enabledSet = new Set(p.enabledSections);
    body.innerHTML = `
      <div class="field-label">Preset Cepat</div>
      <div class="preset-row">
        <button class="preset-btn" type="button" data-stats-preset="all"><b>✨ Semua Lengkap</b><span>9 widget aktif + Ring Hero</span></button>
        <button class="preset-btn" type="button" data-stats-preset="web"><b>🌐 Minimalis Web</b><span>Arus Kas, Donut, Merchant, MoM</span></button>
        <button class="preset-btn" type="button" data-stats-preset="health"><b>💚 Fokus Health</b><span>Tab 3 bagian + Ring + Insight</span></button>
        <button class="preset-btn" type="button" data-stats-preset="pro"><b>📊 Pro Analitik</b><span>Grafik batang + Kalender penuh</span></button>
      </div>
      <div class="field-label">Gaya Tampilan &amp; Grafik</div>
      <label class="switch-row">
        <div class="switch-text"><div class="switch-title">Mode 3 Tab Statistik</div><div class="switch-sub">Pisahkan jadi tab Arus Kas, Kategori &amp; Target</div></div>
        <span class="switch"><input type="checkbox" id="cfgStatsTabs" ${p.useTabs ? "checked" : ""} /><span class="track"></span></span>
      </label>
      <label class="switch-row">
        <div class="switch-text"><div class="switch-title">Grafik Batang Arus Kas</div><div class="switch-sub">Matikan untuk grafik garis / area lembut</div></div>
        <span class="switch"><input type="checkbox" id="cfgStatsBar" ${p.useBarChart ? "checked" : ""} /><span class="track"></span></span>
      </label>
      <label class="switch-row">
        <div class="switch-text"><div class="switch-title">Cincin Rasio Tabungan di Hero</div><div class="switch-sub">Tampilkan % tabungan &amp; tren bulan lalu di header</div></div>
        <span class="switch"><input type="checkbox" id="cfgStatsRing" ${p.showHeroSavingsRing ? "checked" : ""} /><span class="track"></span></span>
      </label>
      <div class="field-label" style="margin-top:12px">Aktifkan &amp; Urutkan Widget (${p.enabledSections.length}/${p.sectionOrder.length})</div>
      <div>
        ${p.sectionOrder.map((id, idx) => {
          const meta = STATS_SECTIONS_META[id] || { emoji: "📊", title: id, desc: "" };
          const on = enabledSet.has(id);
          return `
            <div class="stats-cfg-row">
              <span class="emo" aria-hidden="true">${meta.emoji}</span>
              <div class="meta"><b>${esc(meta.title)}</b><span>${esc(meta.desc)}</span></div>
              <div class="stats-cfg-arrows">
                <button class="icon-btn icon-btn-sm" type="button" data-stats-move="${idx}:-1" ${idx === 0 ? "disabled" : ""} aria-label="Naikkan">▲</button>
                <button class="icon-btn icon-btn-sm" type="button" data-stats-move="${idx}:1" ${idx === p.sectionOrder.length - 1 ? "disabled" : ""} aria-label="Turunkan">▼</button>
              </div>
              <span class="switch"><input type="checkbox" data-stats-sec-toggle="${id}" ${on ? "checked" : ""} /><span class="track"></span></span>
            </div>`;
        }).join("")}
      </div>
      <div class="form-actions" style="margin-top:14px">
        <button class="btn btn-ghost" type="button" id="cfgStatsReset">↺ Default</button>
        <button class="btn btn-primary" type="button" data-sheet-close>Selesai</button>
      </div>`;

    body.querySelectorAll("[data-stats-preset]").forEach((btn) => btn.addEventListener("click", () => {
      applyStatsPreset(btn.dataset.statsPreset);
      renderStats();
      draw(body);
      toast("Preset Statistik diterapkan ✨");
    }));
    body.querySelector("#cfgStatsTabs").addEventListener("change", (e) => {
      state.statsPrefs.useTabs = e.target.checked;
      saveStatsPrefs();
      renderStats();
    });
    body.querySelector("#cfgStatsBar").addEventListener("change", (e) => {
      state.statsPrefs.useBarChart = e.target.checked;
      saveStatsPrefs();
      renderStats();
    });
    body.querySelector("#cfgStatsRing").addEventListener("change", (e) => {
      state.statsPrefs.showHeroSavingsRing = e.target.checked;
      saveStatsPrefs();
      renderStats();
    });
    body.querySelectorAll("[data-stats-sec-toggle]").forEach((chk) => chk.addEventListener("change", () => {
      const id = chk.dataset.statsSecToggle;
      const cur = new Set(state.statsPrefs.enabledSections);
      if (chk.checked) cur.add(id);
      else if (cur.size > 1) cur.delete(id);
      else {
        chk.checked = true;
        return toast("Minimal 1 widget statistik harus aktif.", "error");
      }
      state.statsPrefs.enabledSections = [...cur];
      saveStatsPrefs();
      renderStats();
      draw(body);
    }));
    body.querySelectorAll("[data-stats-move]").forEach((btn) => btn.addEventListener("click", () => {
      const [idxStr, deltaStr] = btn.dataset.statsMove.split(":");
      const idx = Number(idxStr);
      const target = idx + Number(deltaStr);
      const arr = state.statsPrefs.sectionOrder.slice();
      if (target < 0 || target >= arr.length) return;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      state.statsPrefs.sectionOrder = arr;
      saveStatsPrefs();
      renderStats();
      draw(body);
    }));
    body.querySelector("#cfgStatsReset").addEventListener("click", () => {
      applyStatsPreset("all");
      renderStats();
      draw(body);
      toast("Pengaturan Statistik dikembalikan ke default ↺");
    });
  };
  openSheet("Atur Tampilan Statistik ⚙️", "<div></div>", draw);
}

// ---------------- Money: hutang, budget, goal, berulang, crypto, resepsi ----------------
function openMoneyOrderSheet() {
  let draft = effectiveMoneyOrder().slice();
  let hiddenDraft = new Set(savedMoneyHidden());
  const isCloud = !!(state.url && !isLocalMode());
  const draw = (body) => {
    const visCount = draft.filter((id) => !hiddenDraft.has(id)).length;
    body.innerHTML = `
      <div class="sheet-note-box">
        <span>${isCloud ? "☁️" : "💾"}</span>
        <span>${isCloud
          ? "Matikan sakelar untuk menyembunyikan kartu yang tidak dipakai, lalu tahan &amp; geser untuk mengurutkan. Tersinkron ke Cloud."
          : "Matikan sakelar untuk menyembunyikan kartu yang tidak dipakai, lalu tahan &amp; geser untuk mengurutkan."}</span>
      </div>
      <div class="field-label" style="margin-top:12px">Tampil ${visCount}/${draft.length} Kartu · Tahan &amp; Geser untuk Mengurutkan</div>
      <div id="moneyOrderList" class="money-drag-list">
        ${draft.map((id, idx) => {
          const meta = MONEY_SECTIONS_META[id] || { emoji: "👛", title: id, desc: "" };
          const isHidden = hiddenDraft.has(id);
          const disableSwitch = !isHidden && visCount <= 1;
          return `
            <div class="stats-cfg-row money-drag-row${isHidden ? " is-hidden-sec" : ""}" data-money-drag-id="${id}">
              <span class="money-order-rank">${idx + 1}</span>
              <span class="emo" aria-hidden="true">${meta.emoji}</span>
              <div class="meta"><b>${esc(meta.title)}</b><span>${isHidden ? "Disembunyikan" : esc(meta.desc)}</span></div>
              <label class="switch money-vis-switch" title="Tampilkan atau sembunyikan">
                <input type="checkbox" data-money-vis="${id}" ${!isHidden ? "checked" : ""} ${disableSwitch ? "disabled" : ""} />
                <span class="track"></span>
              </label>
              <span class="money-drag-handle" aria-hidden="true" title="Tahan lalu geser">☰</span>
            </div>`;
        }).join("")}
      </div>
      <div class="form-actions" style="margin-top:14px">
        <button class="btn btn-ghost" type="button" id="moneyOrderReset">↺ Default</button>
        <button class="btn btn-primary" type="button" id="moneyOrderSave">Simpan ✓</button>
      </div>`;

    const listEl = body.querySelector("#moneyOrderList");
    const syncRanksAndDraft = () => {
      const rows = [...listEl.querySelectorAll(".money-drag-row")];
      draft = rows.map((r) => r.dataset.moneyDragId);
      rows.forEach((r, i) => {
        const badge = r.querySelector(".money-order-rank");
        if (badge) badge.textContent = String(i + 1);
      });
    };

    listEl.querySelectorAll("[data-money-vis]").forEach((chk) => {
      chk.addEventListener("pointerdown", (e) => e.stopPropagation());
      chk.addEventListener("change", () => {
        const secId = chk.dataset.moneyVis;
        if (chk.checked) {
          hiddenDraft.delete(secId);
        } else if (draft.filter((id) => !hiddenDraft.has(id)).length > 1) {
          hiddenDraft.add(secId);
        }
        syncRanksAndDraft();
        draw(body);
      });
    });

    listEl.querySelectorAll(".money-drag-row").forEach((row) => {
      row.addEventListener("contextmenu", (e) => e.preventDefault());
      row.addEventListener("pointerdown", (startEv) => {
        if (startEv.target.closest(".money-vis-switch")) return;
        if (startEv.button !== 0 && startEv.pointerType === "mouse") return;
        const pointerId = startEv.pointerId;
        const startY = startEv.clientY;
        const startX = startEv.clientX;
        const isHandle = !!startEv.target.closest(".money-drag-handle");
        const holdDelay = startEv.pointerType === "touch" ? (isHandle ? 100 : 220) : (isHandle ? 0 : 140);
        let active = false;
        let anchorY = startY;
        let timer = null;

        const activate = () => {
          if (active) return;
          active = true;
          anchorY = lastY;
          row.classList.add("dragging");
          listEl.classList.add("is-dragging");
          try { row.setPointerCapture(pointerId); } catch (_) { /* abaikan */ }
          if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} }
        };

        let lastY = startY;
        if (holdDelay === 0) {
          activate();
        } else {
          timer = setTimeout(activate, holdDelay);
        }

        const onMove = (ev) => {
          if (ev.pointerId !== pointerId) return;
          lastY = ev.clientY;
          if (!active) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
              cleanup();
            }
            return;
          }
          ev.preventDefault();
          row.style.transform = `translateY(${ev.clientY - anchorY}px) scale(1.02)`;

          let swapped = false;
          for (let guard = 0; guard < 12; guard++) {
            const rect = row.getBoundingClientRect();
            const midY = rect.top + rect.height / 2;
            const prev = row.previousElementSibling;
            if (prev && prev.classList.contains("money-drag-row")) {
              const pRect = prev.getBoundingClientRect();
              if (midY < pRect.top + pRect.height / 2) {
                const beforeTop = rect.top;
                listEl.insertBefore(row, prev);
                const afterTop = row.getBoundingClientRect().top;
                anchorY += (afterTop - beforeTop);
                row.style.transform = `translateY(${ev.clientY - anchorY}px) scale(1.02)`;
                swapped = true;
                continue;
              }
            }
            const next = row.nextElementSibling;
            if (next && next.classList.contains("money-drag-row")) {
              const nRect = next.getBoundingClientRect();
              if (midY > nRect.top + nRect.height / 2) {
                const beforeTop = rect.top;
                listEl.insertBefore(next, row);
                const afterTop = row.getBoundingClientRect().top;
                anchorY += (afterTop - beforeTop);
                row.style.transform = `translateY(${ev.clientY - anchorY}px) scale(1.02)`;
                swapped = true;
                continue;
              }
            }
            break;
          }
          if (swapped) {
            syncRanksAndDraft();
            if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
          }
        };

        const cleanup = () => {
          if (timer) { clearTimeout(timer); timer = null; }
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onEnd);
          if (active) {
            row.classList.remove("dragging");
            row.style.transform = "";
            listEl.classList.remove("is-dragging");
            try { if (row.hasPointerCapture(pointerId)) row.releasePointerCapture(pointerId); } catch (_) { /* abaikan */ }
            syncRanksAndDraft();
          }
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== pointerId) return;
          cleanup();
        };

        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onEnd);
      });
    });

    body.querySelector("#moneyOrderReset").addEventListener("click", () => {
      draft = DEFAULT_MONEY_ORDER.slice();
      hiddenDraft = new Set();
      draw(body);
    });
    body.querySelector("#moneyOrderSave").addEventListener("click", () => {
      syncRanksAndDraft();
      saveMoneyLayout(draft, [...hiddenDraft], { sync: true });
      applyMoneyOrderToDom();
      closeSheet();
      const hNote = hiddenDraft.size > 0 ? ` (${hiddenDraft.size} disembunyikan)` : "";
      toast(isCloud ? `Filter & tata letak Money disimpan${hNote} & disinkronkan ✓` : `Filter & tata letak Money disimpan${hNote} ✓`);
    });
  };
  openSheet("Filter & Tata Letak Money", "<div></div>", draw);
}

function renderMoney() {
  applyMoneyOrderToDom();
  renderMoneyCreditSummary();
  renderMoneyVaultSummary();
  renderMoneyCryptoSummary();
  renderMoneyEnvelopeSummary();
  renderDebts();
  renderBudgets();
  renderGoals();
  renderRecurring();
  if (Date.now() - state.cryptoLastFetch > 90000) fetchCryptoMarketQuotes().catch(() => {});
}

// ---------------- Kantong Bank & Deposito (Krom Bank / Bank Digital) ----------------
function renderMoneyVaultSummary() {
  const el = document.getElementById("moneyVaultSummary");
  if (!el) return;
  const pockets = (state.bankPockets || []).filter((p) => p.active !== false);
  const activeDeps = (state.bankDeposits || []).filter((d) => d.status === "ACTIVE");
  const rawBal = accountBalances();
  const balOf = (acc) => {
    const k = Object.keys(rawBal).find((x) => sameText(x, acc));
    return k ? rawBal[k] : 0;
  };
  if (!pockets.length && !activeDeps.length) {
    el.innerHTML = `
      <div class="hint" style="margin-bottom:10px">Belum ada kantong atau deposito. Pasang 4 kantong Krom Bank (Utama 6%, Extra QRIS 20%, Emergency, Tabungan Nikah) dalam 1 klik!</div>
      <button class="btn btn-primary btn-sm" type="button" data-action="open-vault">🏦 Buka &amp; Pasang Preset Krom Bank</button>`;
    return;
  }
  const liquid = pockets.reduce((s, p) => s + balOf(pocketAccountName(p)), 0);
  const locked = activeDeps.reduce((s, d) => s + d.principal, 0);
  const estInt = pockets.reduce((s, p) => s + estimateMonthlyInterest(balOf(pocketAccountName(p)), p.interestRatePa, p.taxRate, 30).net, 0);
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div>
        <div style="font-size:12px;color:var(--muted);font-weight:700">${pockets.length} Kantong · ${activeDeps.length} Deposito Aktif</div>
        <div style="font-size:19px;font-weight:900">${esc(fmtRp(liquid + locked))}</div>
      </div>
      <div style="font-size:12.5px;font-weight:800;color:#059669">
        ✨ Est. +${esc(fmtRp(estInt))}/bln (tgl 28)
      </div>
    </div>`;
}

function openBankVaultSheet(initialBank = "") {
  const defaultBanks = ["Krom Bank", "Bank Jago", "SeaBank", "Blu by BCA", "Bank Saqu", "Superbank", "Jenius", "Bank Neo (BNC)", "Allo Bank", "BCA", "Mandiri", "BRI", "BNI"];
  if (initialBank) state.vaultBank = parentBankOf(initialBank);
  if (!state.vaultBank) state.vaultBank = "Krom Bank";

  const draw = (body) => {
    const rawBal = accountBalances();
    const balOf = (acc) => {
      const k = Object.keys(rawBal).find((x) => sameText(x, acc));
      return k ? rawBal[k] : 0;
    };
    const bankSet = [...new Set([
      state.vaultBank,
      ...(state.bankPockets || []).map((p) => p.bankName),
      ...(state.bankDeposits || []).map((d) => d.bankName),
      ...defaultBanks,
    ].filter(Boolean))];

    const bank = state.vaultBank;
    const pockets = (state.bankPockets || [])
      .filter((p) => p.active !== false && sameText(p.bankName, bank))
      .sort((a, b) => {
        const rank = (t) => (t === "MAIN" ? 0 : t === "EXTRA" ? 1 : 2);
        return rank(a.pocketType) - rank(b.pocketType);
      });
    const deposits = (state.bankDeposits || []).filter((d) => sameText(d.bankName, bank));
    const activeDeps = deposits.filter((d) => d.status === "ACTIVE").sort((a, b) => a.maturityDate.localeCompare(b.maturityDate));
    const histDeps = deposits.filter((d) => d.status !== "ACTIVE");

    const liquid = pockets.length > 0
      ? pockets.reduce((s, p) => s + balOf(pocketAccountName(p)), 0)
      : balOf(bank);
    const locked = activeDeps.reduce((s, d) => s + d.principal, 0);
    const estMonthlyInt = pockets.reduce((s, p) => s + estimateMonthlyInterest(balOf(pocketAccountName(p)), p.interestRatePa, p.taxRate, 30).net, 0);

    let tabHtml = "";
    if (state.vaultTab === "pockets") {
      const presetBanner = sameText(bank, "Krom Bank") && pockets.length === 0 ? `
        <div class="vault-preset-box">
          <b>✨ Preset 4 Kantong Krom Bank</b>
          <p>Pasang sekaligus: <b>Utama (6%)</b>, <b>Extra Cashback QRIS (20% + auto-routing)</b>, <b>Emergency (6,25% · Auto-debit Rp 150 rb/bln)</b>, dan <b>Tabungan Nikah (6,25% · Auto-topup Rp 3 jt/bln)</b>. Bunga tgl 28 dipotong pajak 20%.</p>
          <button type="button" class="btn btn-primary btn-block btn-sm" id="vaultInstallKromBtn">✨ Pasang 4 Kantong Krom Bank (1 Klik)</button>
        </div>` : "";

      const listHtml = pockets.length === 0
        ? emptyState("🏦", `Belum ada kantong di ${bank}.`, `<br><button class="btn btn-primary btn-sm" type="button" id="vaultEmptyAddPocket">+ Tambah Kantong</button>`)
        : `<div class="vault-list">${pockets.map((p) => {
            const acc = pocketAccountName(p);
            const bal = balOf(acc);
            const est = estimateMonthlyInterest(bal, p.interestRatePa, p.taxRate, 30);
            const pct = p.targetAmount > 0 ? clamp(Math.round((bal / p.targetAmount) * 100), 0, 100) : 0;
            const rateCls = p.pocketType === "EXTRA" ? "gold" : (p.pocketType === "MAIN" ? "purple" : "");
            return `
              <div class="vault-card ${p.pocketType === "EXTRA" ? "extra" : ""}">
                <div class="vault-card-head">
                  <div class="vault-ico">${esc(p.icon || "💰")}</div>
                  <div class="vault-meta">
                    <div class="vault-title-row">
                      <b>${esc(p.name)}</b>
                      <span class="vault-rate-pill ${rateCls}">${esc(String(p.interestRatePa).replace(".", ","))}%/thn</span>
                    </div>
                    <div class="vault-sub">
                      ${p.pocketType === "MAIN" ? `Utama · Pajak ${p.taxRate}% · Tgl ${p.payoutDay}` : p.autoRouteCashback ? `⚡ Cashback QRIS otomatis · Tgl ${p.payoutDay}` : `Custom · Pajak ${p.taxRate}% · Tgl ${p.payoutDay}`}
                    </div>
                  </div>
                  <div class="vault-right clickable" data-vp-adjust="${esc(acc)}" role="button" tabindex="0" title="Ketuk untuk sesuaikan saldo kantong">
                    <b>${esc(fmtRp(bal))}</b>
                    ${est.net > 0 ? `<small>+${esc(fmtRp(est.net))}/bln</small>` : `<small style="color:var(--muted)">Sesuaikan ✎</small>`}
                  </div>
                </div>
                <div class="vault-chip-row">
                  ${p.autoTransferEnabled && p.autoTransferAmount > 0 ? `<span class="vault-chip">🔁 Auto-debit ${esc(fmtRp(p.autoTransferAmount))}/bln · Tgl ${p.autoTransferDay}</span>` : ""}
                  ${p.targetAmount > 0 ? `<span class="vault-chip">🎯 Target ${esc(fmtRp(p.targetAmount))} (${pct}%)</span>` : ""}
                </div>
                ${p.targetAmount > 0 ? `<div class="acct-bar" style="margin-top:8px"><span style="width:${pct}%"></span></div>` : ""}
                <div class="vault-card-actions">
                  <button type="button" class="btn btn-soft btn-sm" data-vp-transfer="${esc(acc)}">⇄ Pindah</button>
                  <button type="button" class="btn btn-soft btn-sm" data-vp-adjust="${esc(acc)}">⚖️ Sesuaikan</button>
                  <button type="button" class="btn btn-soft btn-sm" data-vp-claim="${esc(p.id)}">✨ Bunga</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-vp-edit="${esc(p.id)}">✏️ Atur</button>
                </div>
              </div>`;
          }).join("")}</div>`;
      tabHtml = presetBanner + listHtml;
    } else if (state.vaultTab === "deposits") {
      tabHtml = activeDeps.length === 0
        ? emptyState("🔒", `Belum ada deposito aktif di ${bank}.`, `<br><button class="btn btn-primary btn-sm" type="button" id="vaultEmptyAddDep">+ Buat Deposito</button>`)
        : `<div class="vault-list">${activeDeps.map((d) => {
            const y = calculateDepositYieldWeb(d);
            const modeLbl = d.rolloverMode === "ARO" ? "ARO" : d.rolloverMode === "ARO_PLUS" ? "ARO+" : "Cair";
            return `
              <div class="vault-card dep">
                <div class="vault-card-head">
                  <div class="vault-ico">🔒</div>
                  <div class="vault-meta">
                    <div class="vault-title-row">
                      <b>${esc(d.title)}</b>
                      <span class="vault-rate-pill purple">${esc(modeLbl)}</span>
                    </div>
                    <div class="vault-sub">${esc(d.tenorLabel)} · ${esc(String(d.interestRatePa).replace(".", ","))}% p.a. (Pajak ${d.taxRate}%)</div>
                  </div>
                  <div class="vault-right">
                    <b>${esc(fmtRp(d.principal))}</b>
                    <small>+${esc(fmtRp(y.net))} bersih</small>
                  </div>
                </div>
                <div class="acct-bar" style="margin-top:10px"><span style="width:${Math.round(y.progress * 100)}%"></span></div>
                <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);font-weight:700;margin-top:5px">
                  <span>${y.isDue ? "⏰ Jatuh tempo hari ini!" : `Sisa ${y.daysRemaining} hari`}</span>
                  <span>Jatuh tempo ${esc(dateLabel(d.maturityDate, true))}</span>
                </div>
                <div class="vault-card-actions">
                  ${y.isDue
                    ? `<button type="button" class="btn btn-primary btn-sm" data-vd-mature="${esc(d.id)}">✨ Proses Jatuh Tempo</button>`
                    : `<button type="button" class="btn btn-danger-soft btn-sm" data-vd-break="${esc(d.id)}">Cairkan Awal</button>`}
                  <button type="button" class="btn btn-ghost btn-sm" data-vd-edit="${esc(d.id)}">✏️ Ubah</button>
                </div>
              </div>`;
          }).join("")}</div>`;
      if (histDeps.length > 0) {
        tabHtml += `<div style="margin-top:14px;font-size:12px;font-weight:800;color:var(--muted)">Riwayat Selesai (${histDeps.length})</div>
          <div class="vault-list">${histDeps.map((d) => `
            <div class="vault-card" style="opacity:0.8">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <div>
                  <b style="font-size:13px">${esc(d.title)} (${d.status === "MATURED" ? "Cair Jatuh Tempo" : "Cair Awal"})</b>
                  <div class="vault-sub">Pokok ${esc(fmtRp(d.principal))} · Bunga +${esc(fmtRp(d.earnedInterestNet))}</div>
                </div>
                <button type="button" class="btn btn-danger-soft btn-sm" data-vd-del="${esc(d.id)}">Hapus</button>
              </div>
            </div>`).join("")}</div>`;
      }
    } else {
      const sched = [];
      pockets.forEach((p) => {
        if (p.autoTransferEnabled && p.autoTransferAmount > 0) {
          sched.push({
            sort: p.autoTransferDay, cls: "", badge: `Tgl ${p.autoTransferDay}`,
            title: `Auto-Debit → ${p.name}`, sub: `Dari ${p.autoTransferSourceAccount || p.bankName} · tiap bulan`,
            amt: fmtRp(p.autoTransferAmount), pos: false,
          });
        }
      });
      if (pockets.some((p) => p.interestRatePa > 0)) {
        const pDay = pockets.find((p) => p.interestRatePa > 0)?.payoutDay || 28;
        sched.push({
          sort: pDay, cls: "int", badge: `Tgl ${pDay}`,
          title: `Bunga ${pockets.filter((p) => p.interestRatePa > 0).length} Kantong`,
          sub: "Estimasi bunga bersih setelah pajak 20% (otomatis di HP Android)",
          amt: `+${fmtRp(estMonthlyInt)}`, pos: true,
        });
      }
      activeDeps.forEach((d) => {
        const y = calculateDepositYieldWeb(d);
        sched.push({
          sort: 100 + y.daysRemaining, cls: "dep", badge: y.isDue ? "HARI INI" : `${y.daysRemaining} hr`,
          title: `Jatuh Tempo: ${d.title}`, sub: `${dateLabel(d.maturityDate, true)} · ${d.rolloverMode}`,
          amt: `+${fmtRp(y.net)}`, pos: true,
        });
      });
      sched.sort((a, b) => a.sort - b.sort);
      tabHtml = sched.length === 0
        ? emptyState("📅", "Belum ada jadwal auto-debit, bunga, atau deposito.")
        : `<div class="vault-list">${sched.map((s) => `
            <div class="vault-sched-row">
              <span class="vault-sched-badge ${s.cls}">${esc(s.badge)}</span>
              <div style="flex:1;min-width:0">
                <b style="font-size:13.5px;display:block">${esc(s.title)}</b>
                <span style="font-size:11.5px;color:var(--muted);font-weight:700">${esc(s.sub)}</span>
              </div>
              <b style="font-size:13.5px;color:${s.pos ? "#059669" : "var(--text)"}">${esc(s.amt)}</b>
            </div>`).join("")}</div>`;
    }

    body.innerHTML = `
      <div class="vault-hero">
        <div class="vault-hero-top">
          <select id="vaultBankSelect" class="vault-bank-select" aria-label="Pilih Bank">
            ${bankSet.map((b) => `<option value="${esc(b)}" ${sameText(b, bank) ? "selected" : ""}>🏦 ${esc(b)}</option>`).join("")}
          </select>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.22);color:#fff" id="vaultAddPocketBtn">+ Kantong</button>
            <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.22);color:#fff" id="vaultAddDepBtn">+ Deposito</button>
          </div>
        </div>
        <div style="font-size:11.5px;opacity:0.88;font-weight:700">Total Aset di ${esc(bank)}</div>
        <div class="vault-hero-bal">${esc(fmtRp(liquid + locked))}</div>
        <div class="vault-sub-grid">
          <div class="vault-sub-pill"><span>Likuid (Kantong)</span><b>${esc(fmtRp(liquid))}</b></div>
          <div class="vault-sub-pill"><span>Terkunci (Deposito)</span><b>${esc(fmtRp(locked))}</b></div>
        </div>
        <div class="vault-int-banner">✨ Est. Bunga Kantong (Tgl 28): +${esc(fmtRp(estMonthlyInt))} bersih/bln</div>
      </div>

      <div class="seg seg-full" style="margin-bottom:10px">
        <button type="button" class="seg-btn ${state.vaultTab === "pockets" ? "active" : ""}" data-vtab="pockets">Kantong (${pockets.length})</button>
        <button type="button" class="seg-btn ${state.vaultTab === "deposits" ? "active" : ""}" data-vtab="deposits">Deposito (${activeDeps.length})</button>
        <button type="button" class="seg-btn ${state.vaultTab === "schedule" ? "active" : ""}" data-vtab="schedule">Jadwal</button>
      </div>

      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button type="button" class="btn btn-soft btn-sm" style="flex:1" id="vaultTransferBtn">⇄ Pindah Kantong</button>
        <button type="button" class="btn btn-soft btn-sm" style="flex:1" id="vaultAdjustTopBtn">⚖️ Sesuaikan Saldo</button>
      </div>

      ${tabHtml}
    `;

    body.querySelector("#vaultBankSelect").addEventListener("change", (e) => {
      state.vaultBank = e.target.value;
      draw(body);
    });
    body.querySelectorAll("[data-vtab]").forEach((b) => b.addEventListener("click", () => {
      state.vaultTab = b.dataset.vtab;
      draw(body);
    }));
    body.querySelector("#vaultAddPocketBtn").addEventListener("click", () => openPocketForm(bank, null));
    body.querySelector("#vaultAddDepBtn").addEventListener("click", () => openDepositForm(bank, null));
    body.querySelector("#vaultTransferBtn").addEventListener("click", () => openInterPocketTransferForm(bank, bank));
    body.querySelector("#vaultAdjustTopBtn").addEventListener("click", () => {
      if (pockets.length === 0) {
        return openAdjustBalanceSheet(bank, { exactAccount: true, onAfterSave: () => openBankVaultSheet(bank) });
      }
      if (pockets.length === 1) {
        return openAdjustBalanceSheet(pocketAccountName(pockets[0]), { exactAccount: true, onAfterSave: () => openBankVaultSheet(bank) });
      }
      const pickHtml = `
        <div class="vault-list">
          ${pockets.map((p) => {
            const acc = pocketAccountName(p);
            const bal = balOf(acc);
            return `
              <button type="button" class="vault-card" style="text-align:left;cursor:pointer;display:flex;align-items:center;gap:10px;width:100%" data-pick-adj="${esc(acc)}">
                <div class="vault-ico">${esc(p.icon || "💰")}</div>
                <div class="vault-meta">
                  <div class="vault-title-row"><b>${esc(p.name)}</b></div>
                  <div class="vault-sub">${esc(acc)}</div>
                </div>
                <div class="vault-right"><b>${esc(fmtRp(bal))}</b></div>
              </button>`;
          }).join("")}
        </div>
        <div class="form-actions" style="margin-top:12px">
          <button type="button" class="btn btn-ghost" id="pickAdjBack">Kembali</button>
        </div>`;
      openSheet(`Pilih Kantong · ${bank}`, pickHtml, (pBody) => {
        pBody.querySelector("#pickAdjBack").addEventListener("click", () => openBankVaultSheet(bank));
        pBody.querySelectorAll("[data-pick-adj]").forEach((btn) => btn.addEventListener("click", () => {
          openAdjustBalanceSheet(btn.dataset.pickAdj, { exactAccount: true, onAfterSave: () => openBankVaultSheet(bank) });
        }));
      });
    });

    const emptyAddP = body.querySelector("#vaultEmptyAddPocket");
    if (emptyAddP) emptyAddP.addEventListener("click", () => openPocketForm(bank, null));
    const emptyAddD = body.querySelector("#vaultEmptyAddDep");
    if (emptyAddD) emptyAddD.addEventListener("click", () => openDepositForm(bank, null));

    const kromBtn = body.querySelector("#vaultInstallKromBtn");
    if (kromBtn) kromBtn.addEventListener("click", () => installKromPresetsWeb(kromBtn));

    body.querySelectorAll("[data-vp-transfer]").forEach((b) => b.addEventListener("click", () => {
      openInterPocketTransferForm(bank, b.dataset.vpTransfer);
    }));
    body.querySelectorAll("[data-vp-adjust]").forEach((b) => b.addEventListener("click", () => {
      openAdjustBalanceSheet(b.dataset.vpAdjust, { exactAccount: true, onAfterSave: () => openBankVaultSheet(bank) });
    }));
    body.querySelectorAll("[data-vp-edit]").forEach((b) => b.addEventListener("click", () => {
      const p = state.bankPockets.find((x) => x.id === b.dataset.vpEdit);
      if (p) openPocketForm(bank, p);
    }));
    body.querySelectorAll("[data-vp-claim]").forEach((b) => b.addEventListener("click", () => {
      const p = state.bankPockets.find((x) => x.id === b.dataset.vpClaim);
      if (p) openClaimPocketInterestForm(p);
    }));
    body.querySelectorAll("[data-vd-edit]").forEach((b) => b.addEventListener("click", () => {
      const d = state.bankDeposits.find((x) => x.id === b.dataset.vdEdit);
      if (d) openDepositForm(bank, d);
    }));
    body.querySelectorAll("[data-vd-break]").forEach((b) => b.addEventListener("click", () => {
      const d = state.bankDeposits.find((x) => x.id === b.dataset.vdBreak);
      if (d) openBreakDepositForm(d);
    }));
    body.querySelectorAll("[data-vd-mature]").forEach((b) => b.addEventListener("click", () => {
      const d = state.bankDeposits.find((x) => x.id === b.dataset.vdMature);
      if (d) processDepositMaturityWeb(d, b);
    }));
    body.querySelectorAll("[data-vd-del]").forEach((b) => b.addEventListener("click", async () => {
      const id = b.dataset.vdDel;
      if (!(await askConfirm("Hapus riwayat deposito ini?", { yes: "Hapus", emoji: "🗑️" }))) return;
      await deleteDepositWeb(id);
    }));
  };

  openSheet("🏦 Kantong Bank & Deposito", "<div></div>", draw, { wide: true });
}

async function installKromPresetsWeb(btn) {
  if (btn) btn.disabled = true;
  const ym = currentYM();
  const presets = [
    { id: uuid(), bankName: "Krom Bank", name: "Utama", pocketType: "MAIN", icon: "💳", interestRatePa: 6, taxRate: 20, payoutDay: 28, autoPostInterest: true, lastInterestMonth: "", autoTransferEnabled: false, autoTransferAmount: 0, autoTransferDay: 1, autoTransferSourceAccount: "Krom Bank", lastAutoTransferMonth: "", targetAmount: 0, autoRouteCashback: false, active: true },
    { id: uuid(), bankName: "Krom Bank", name: "Extra", pocketType: "EXTRA", icon: "⚡", interestRatePa: 20, taxRate: 20, payoutDay: 28, autoPostInterest: true, lastInterestMonth: "", autoTransferEnabled: false, autoTransferAmount: 0, autoTransferDay: 1, autoTransferSourceAccount: "Krom Bank", lastAutoTransferMonth: "", targetAmount: 0, autoRouteCashback: true, active: true },
    { id: uuid(), bankName: "Krom Bank", name: "Emergency", pocketType: "CUSTOM", icon: "🛡️", interestRatePa: 6.25, taxRate: 20, payoutDay: 28, autoPostInterest: true, lastInterestMonth: "", autoTransferEnabled: true, autoTransferAmount: 150000, autoTransferDay: 1, autoTransferSourceAccount: "Krom Bank", lastAutoTransferMonth: ym, targetAmount: 20000000, autoRouteCashback: false, active: true },
    { id: uuid(), bankName: "Krom Bank", name: "Tabungan Nikah", pocketType: "CUSTOM", icon: "💍", interestRatePa: 6.25, taxRate: 20, payoutDay: 28, autoPostInterest: true, lastInterestMonth: "", autoTransferEnabled: true, autoTransferAmount: 3000000, autoTransferDay: 25, autoTransferSourceAccount: "Krom Bank", lastAutoTransferMonth: ym, targetAmount: 100000000, autoRouteCashback: false, active: true },
  ];
  try {
    addAddedAccount("Krom Bank");
    localRev++;
    for (const p of presets) {
      upsertById(state.bankPockets, p);
      if (state.url) await api.pocketUpsert(p);
    }
    saveCache();
    render();
    toast("✨ 4 Kantong Krom Bank berhasil dipasang!");
    openBankVaultSheet("Krom Bank");
  } catch (e) {
    toast("Gagal menyimpan ke cloud: " + e.message, "error");
    if (btn) btn.disabled = false;
  }
}

function openPocketForm(bankName, existing = null) {
  const isNew = !existing;
  const p = existing ? { ...existing } : {
    id: uuid(), bankName, name: "", pocketType: "CUSTOM", icon: "🛡️",
    interestRatePa: 6.25, taxRate: 20, payoutDay: 28, autoPostInterest: true,
    lastInterestMonth: "", autoTransferEnabled: false, autoTransferAmount: 0,
    autoTransferDay: 1, autoTransferSourceAccount: bankName, lastAutoTransferMonth: "",
    targetAmount: 0, autoRouteCashback: false, active: true,
  };
  const sources = [...new Set([bankName, ...(state.bankPockets || []).filter((x) => sameText(x.bankName, bankName)).map(pocketAccountName)])];
  const existingAcc = !isNew ? pocketAccountName(p) : "";
  const existingBal = !isNew ? (Number(accountBalances()[existingAcc]) || 0) : 0;

  const html = `
    <form class="form" id="pocketForm">
      ${!isNew ? `
        <div class="vault-card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
          <div>
            <div class="vault-sub" style="margin-top:0">Saldo Kantong Saat Ini</div>
            <b style="font-size:17px;font-variant-numeric:tabular-nums">${esc(fmtRp(existingBal))}</b>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="pfAdjustBalBtn">⚖️ Sesuaikan Saldo</button>
        </div>` : ""}
      <div class="seg seg-full" style="margin-bottom:8px">
        <button type="button" class="seg-btn ${p.pocketType === "MAIN" ? "active" : ""}" data-ptype="MAIN">💳 Utama (6%)</button>
        <button type="button" class="seg-btn ${p.pocketType === "EXTRA" ? "active" : ""}" data-ptype="EXTRA">⚡ Extra (20%)</button>
        <button type="button" class="seg-btn ${p.pocketType === "CUSTOM" ? "active" : ""}" data-ptype="CUSTOM">🎯 Custom (6,25%)</button>
      </div>
      <div class="row-2">
        <label class="field" style="flex:0.35"><span class="field-label">Ikon</span><input id="pfIcon" type="text" maxlength="4" value="${esc(p.icon)}" /></label>
        <label class="field" style="flex:1"><span class="field-label">Nama Kantong</span><input id="pfName" type="text" required placeholder="Mis. Emergency / Tabungan Nikah" value="${esc(p.name)}" /></label>
      </div>
      <div class="row-2">
        <label class="field"><span class="field-label">Bunga %/thn</span><input id="pfRate" type="number" step="0.01" min="0" value="${esc(p.interestRatePa)}" /></label>
        <label class="field"><span class="field-label">Pajak %</span><input id="pfTax" type="number" step="0.1" min="0" max="100" value="${esc(p.taxRate)}" /></label>
      </div>
      <div class="row-2">
        <label class="field"><span class="field-label">Tgl Bagi Bunga (1-28)</span><input id="pfPayoutDay" type="number" min="1" max="28" value="${esc(p.payoutDay)}" /></label>
        <label class="field"><span class="field-label">Target Tabungan (Rp)</span><input id="pfTarget" type="number" min="0" placeholder="Opsional" value="${p.targetAmount || ""}" /></label>
      </div>
      <div class="vault-sim-box" id="pfSimBox"></div>
      <label class="field-check"><input type="checkbox" id="pfAutoInt" ${p.autoPostInterest ? "checked" : ""} /> <span>Catat bunga otomatis di HP tiap tanggal bagi bunga</span></label>
      <label class="field-check"><input type="checkbox" id="pfCashback" ${p.autoRouteCashback ? "checked" : ""} /> <span>⚡ Auto-Route Cashback QRIS (MacroDroid) ke kantong ini</span></label>
      <label class="field-check"><input type="checkbox" id="pfAutoTrf" ${p.autoTransferEnabled ? "checked" : ""} /> <span>🔁 Aktifkan Auto-Debit / Auto-Topup bulanan</span></label>
      <div id="pfAutoTrfFields" class="${p.autoTransferEnabled ? "" : "hidden"}">
        <div class="row-2">
          <label class="field"><span class="field-label">Nominal / bulan (Rp)</span><input id="pfAutoAmt" type="number" min="0" placeholder="150000" value="${p.autoTransferAmount || ""}" /></label>
          <label class="field"><span class="field-label">Tanggal (1-28)</span><input id="pfAutoDay" type="number" min="1" max="28" value="${esc(p.autoTransferDay)}" /></label>
        </div>
        <label class="field"><span class="field-label">Rekening Sumber</span>
          <select id="pfAutoSrc">${sources.map((s) => `<option value="${esc(s)}" ${sameText(s, p.autoTransferSourceAccount) ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        </label>
      </div>
      <div class="form-actions">
        ${!isNew ? `<button type="button" class="btn btn-danger-soft" id="pfDelBtn">Hapus</button>` : ""}
        <button type="button" class="btn btn-ghost" id="pfBackBtn">Kembali</button>
        <button type="submit" class="btn btn-primary" id="pfSaveBtn">Simpan Kantong</button>
      </div>
    </form>`;

  openSheet(isNew ? `Tambah Kantong · ${bankName}` : `Edit Kantong · ${p.name}`, html, (body) => {
    let curType = p.pocketType;
    const updateSim = () => {
      const rate = Number(body.querySelector("#pfRate").value) || 0;
      const tax = Number(body.querySelector("#pfTax").value) || 20;
      const sample = Number(body.querySelector("#pfAutoAmt").value) || Number(body.querySelector("#pfTarget").value) || 10000000;
      const sim = estimateMonthlyInterest(sample, rate, tax, 30);
      body.querySelector("#pfSimBox").innerHTML =
        `✨ Simulasi 30 hr (mis. saldo ${esc(fmtRpRaw(sample))}): Kotor ${esc(fmtRpRaw(sim.gross))} − Pajak ${tax}% (${esc(fmtRpRaw(sim.tax))}) = <b>+${esc(fmtRpRaw(sim.net))}/bln</b>`;
    };
    updateSim();
    ["#pfRate", "#pfTax", "#pfAutoAmt", "#pfTarget"].forEach((sel) => body.querySelector(sel).addEventListener("input", updateSim));
    body.querySelector("#pfAutoTrf").addEventListener("change", (e) => {
      body.querySelector("#pfAutoTrfFields").classList.toggle("hidden", !e.target.checked);
    });
    body.querySelectorAll("[data-ptype]").forEach((btn) => btn.addEventListener("click", () => {
      curType = btn.dataset.ptype;
      body.querySelectorAll("[data-ptype]").forEach((x) => x.classList.toggle("active", x.dataset.ptype === curType));
      if (curType === "MAIN") { body.querySelector("#pfIcon").value = "💳"; body.querySelector("#pfRate").value = "6"; if (!body.querySelector("#pfName").value) body.querySelector("#pfName").value = "Utama"; }
      else if (curType === "EXTRA") { body.querySelector("#pfIcon").value = "⚡"; body.querySelector("#pfRate").value = "20"; body.querySelector("#pfCashback").checked = true; if (!body.querySelector("#pfName").value) body.querySelector("#pfName").value = "Extra"; }
      else { body.querySelector("#pfIcon").value = "🛡️"; body.querySelector("#pfRate").value = "6.25"; }
      updateSim();
    }));
    body.querySelector("#pfBackBtn").addEventListener("click", () => openBankVaultSheet(bankName));
    const pfAdjBtn = body.querySelector("#pfAdjustBalBtn");
    if (pfAdjBtn && !isNew) {
      pfAdjBtn.addEventListener("click", () => {
        openAdjustBalanceSheet(existingAcc, { exactAccount: true, onAfterSave: () => openPocketForm(bankName, p) });
      });
    }
    const delBtn = body.querySelector("#pfDelBtn");
    if (delBtn) delBtn.addEventListener("click", async () => {
      if (!(await askConfirm(`Hapus kantong "${p.name}"? Riwayat transaksi tetap aman.`, { yes: "Hapus", emoji: "🗑️" }))) return;
      localRev++;
      removeById(state.bankPockets, p.id);
      if (state.url) await safe(() => api.pocketDelete(p.id));
      saveCache();
      render();
      toast("Kantong dihapus.");
      openBankVaultSheet(bankName);
    });
    body.querySelector("#pocketForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = body.querySelector("#pfSaveBtn");
      saveBtn.disabled = true;
      const next = normalizeBankPocket({
        ...p,
        bankName,
        pocketType: curType,
        icon: body.querySelector("#pfIcon").value.trim() || "💰",
        name: body.querySelector("#pfName").value.trim(),
        interestRatePa: Number(body.querySelector("#pfRate").value) || 0,
        taxRate: Number(body.querySelector("#pfTax").value) || 20,
        payoutDay: Number(body.querySelector("#pfPayoutDay").value) || 28,
        targetAmount: Number(body.querySelector("#pfTarget").value) || 0,
        autoPostInterest: body.querySelector("#pfAutoInt").checked,
        autoRouteCashback: body.querySelector("#pfCashback").checked,
        autoTransferEnabled: curType !== "MAIN" && body.querySelector("#pfAutoTrf").checked,
        autoTransferAmount: Number(body.querySelector("#pfAutoAmt").value) || 0,
        autoTransferDay: Number(body.querySelector("#pfAutoDay").value) || 1,
        autoTransferSourceAccount: body.querySelector("#pfAutoSrc").value || bankName,
      });
      if (!next.name) { saveBtn.disabled = false; return toast("Nama kantong wajib diisi.", "error"); }
      try {
        addAddedAccount(bankName);
        localRev++;
        upsertById(state.bankPockets, next);
        if (state.url) await api.pocketUpsert(next);
        saveCache();
        render();
        toast(`Kantong "${next.name}" tersimpan ✓`);
        openBankVaultSheet(bankName);
      } catch (err) {
        toast("Gagal menyimpan: " + err.message, "error");
        saveBtn.disabled = false;
      }
    });
  });
}

function openDepositForm(bankName, existing = null) {
  const isNew = !existing;
  const d = existing ? { ...existing } : {
    id: uuid(), bankName, title: "", sourceAccount: bankName, principal: 0,
    interestRatePa: 8.25, taxRate: 20, tenorDays: 90, tenorLabel: "3 Bulan",
    startDate: todayIso(), maturityDate: addDaysIso(todayIso(), 90),
    rolloverMode: "LIQUIDATE", status: "ACTIVE", earnedInterestNet: 0,
  };
  const sources = [...new Set([bankName, ...(state.bankPockets || []).filter((x) => sameText(x.bankName, bankName)).map(pocketAccountName)])];
  const tenors = [[14, "14 Hari"], [30, "1 Bulan"], [90, "3 Bulan"], [180, "6 Bulan"], [365, "12 Bulan"]];

  const html = `
    <form class="form" id="depositForm">
      <label class="field"><span class="field-label">Judul Deposito</span><input id="dfTitle" type="text" required placeholder="Mis. Dana Nikah 3 Bulan" value="${esc(d.title)}" /></label>
      <label class="field"><span class="field-label">Nominal Pokok (Rp)</span><input id="dfPrincipal" type="number" min="1" required ${!isNew ? "disabled" : ""} placeholder="15000000" value="${d.principal || ""}" /></label>
      <div class="field"><span class="field-label">Tenor</span>
        <div class="seg seg-full" id="dfTenorSeg">
          ${tenors.map(([days, lbl]) => `<button type="button" class="seg-btn ${d.tenorDays === days ? "active" : ""}" data-tenor-days="${days}" data-tenor-label="${lbl}">${lbl}</button>`).join("")}
        </div>
      </div>
      <div class="row-2">
        <label class="field"><span class="field-label">Bunga %/thn</span><input id="dfRate" type="number" step="0.01" min="0" value="${esc(d.interestRatePa)}" /></label>
        <label class="field"><span class="field-label">Pajak %</span><input id="dfTax" type="number" step="0.1" min="0" max="100" value="${esc(d.taxRate)}" /></label>
      </div>
      ${isNew ? `
        <div class="row-2">
          <label class="field"><span class="field-label">Tanggal Mulai</span><input id="dfStart" type="date" value="${esc(d.startDate)}" /></label>
          <label class="field"><span class="field-label">Rekening Sumber &amp; Cair</span>
            <select id="dfSrc">${sources.map((s) => `<option value="${esc(s)}" ${sameText(s, d.sourceAccount) ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
          </label>
        </div>
        <label class="field-check"><input type="checkbox" id="dfDeduct" checked /> <span>Pindahkan pokok dari rekening sumber (cegah double-count saldo)</span></label>` : ""}
      <div class="field"><span class="field-label">Saat Jatuh Tempo</span>
        <div class="seg seg-full">
          <button type="button" class="seg-btn ${d.rolloverMode === "LIQUIDATE" ? "active" : ""}" data-rmode="LIQUIDATE">Cair ke Utama</button>
          <button type="button" class="seg-btn ${d.rolloverMode === "ARO" ? "active" : ""}" data-rmode="ARO">ARO (Pokok)</button>
          <button type="button" class="seg-btn ${d.rolloverMode === "ARO_PLUS" ? "active" : ""}" data-rmode="ARO_PLUS">ARO+ (Digulung)</button>
        </div>
      </div>
      <div class="vault-sim-box" id="dfSimBox"></div>
      <div class="form-actions">
        ${!isNew ? `<button type="button" class="btn btn-danger-soft" id="dfDelBtn">Hapus</button>` : ""}
        <button type="button" class="btn btn-ghost" id="dfBackBtn">Kembali</button>
        <button type="submit" class="btn btn-primary" id="dfSaveBtn">${isNew ? "🔒 Buka Deposito" : "Simpan"}</button>
      </div>
    </form>`;

  openSheet(isNew ? `🔒 Buat Deposito · ${bankName}` : `Edit Deposito · ${d.title}`, html, (body) => {
    let tenorDays = d.tenorDays;
    let tenorLabel = d.tenorLabel;
    let rmode = d.rolloverMode;

    const updateSim = () => {
      const principal = Number(body.querySelector("#dfPrincipal").value) || 0;
      const rate = Number(body.querySelector("#dfRate").value) || 0;
      const tax = Number(body.querySelector("#dfTax").value) || 20;
      const start = body.querySelector("#dfStart")?.value || d.startDate;
      const mat = addDaysIso(start, tenorDays);
      const y = calculateDepositYieldWeb({ principal, interestRatePa: rate, taxRate: tax, tenorDays, startDate: start, maturityDate: mat });
      body.querySelector("#dfSimBox").innerHTML =
        `📊 Jatuh tempo <b>${esc(dateLabel(mat, true))}</b> (${tenorDays} hr)<br>Kotor ${esc(fmtRpRaw(y.gross))} − Pajak ${tax}% (${esc(fmtRpRaw(y.tax))}) = <b>Bunga Bersih +${esc(fmtRpRaw(y.net))}</b><br>Total saat cair: <b>${esc(fmtRpRaw(y.total))}</b>`;
    };
    updateSim();
    ["#dfPrincipal", "#dfRate", "#dfTax", "#dfStart"].forEach((sel) => {
      const el = body.querySelector(sel);
      if (el) el.addEventListener("input", updateSim);
    });
    if (isNew) {
      body.querySelectorAll("[data-tenor-days]").forEach((b) => b.addEventListener("click", () => {
        tenorDays = Number(b.dataset.tenorDays);
        tenorLabel = b.dataset.tenorLabel;
        body.querySelectorAll("[data-tenor-days]").forEach((x) => x.classList.toggle("active", Number(x.dataset.tenorDays) === tenorDays));
        updateSim();
      }));
    }
    body.querySelectorAll("[data-rmode]").forEach((b) => b.addEventListener("click", () => {
      rmode = b.dataset.rmode;
      body.querySelectorAll("[data-rmode]").forEach((x) => x.classList.toggle("active", x.dataset.rmode === rmode));
    }));
    body.querySelector("#dfBackBtn").addEventListener("click", () => openBankVaultSheet(bankName));
    const delBtn = body.querySelector("#dfDelBtn");
    if (delBtn) delBtn.addEventListener("click", async () => {
      if (!(await askConfirm(`Hapus deposito "${d.title}"?`, { yes: "Hapus", emoji: "🗑️" }))) return;
      await deleteDepositWeb(d.id);
    });
    body.querySelector("#depositForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = body.querySelector("#dfSaveBtn");
      saveBtn.disabled = true;
      const start = body.querySelector("#dfStart")?.value || d.startDate;
      const src = body.querySelector("#dfSrc")?.value || d.sourceAccount;
      const next = normalizeBankDeposit({
        ...d,
        bankName,
        title: body.querySelector("#dfTitle").value.trim(),
        principal: isNew ? (Number(body.querySelector("#dfPrincipal").value) || 0) : d.principal,
        interestRatePa: Number(body.querySelector("#dfRate").value) || 0,
        taxRate: Number(body.querySelector("#dfTax").value) || 20,
        tenorDays: isNew ? tenorDays : d.tenorDays,
        tenorLabel: isNew ? tenorLabel : d.tenorLabel,
        startDate: isNew ? start : d.startDate,
        maturityDate: isNew ? addDaysIso(start, tenorDays) : d.maturityDate,
        sourceAccount: isNew ? src : d.sourceAccount,
        rolloverMode: rmode,
      });
      if (!next.title || !(next.principal > 0)) { saveBtn.disabled = false; return toast("Judul & nominal wajib diisi.", "error"); }
      try {
        addAddedAccount(bankName);
        localRev++;
        if (isNew && body.querySelector("#dfDeduct")?.checked) {
          await executeWebTransfer(next.sourceAccount, depositAccountName(next), next.principal, next.startDate, `Buka Deposito ${next.title} (${next.tenorLabel}, ${next.interestRatePa}% p.a.) #deposito`);
        }
        upsertById(state.bankDeposits, next);
        if (state.url) await api.depositUpsert(next);
        saveCache();
        render();
        state.vaultTab = "deposits";
        toast(isNew ? `🔒 Deposito "${next.title}" dibuka!` : "Deposito diperbarui ✓");
        openBankVaultSheet(bankName);
      } catch (err) {
        toast("Gagal menyimpan deposito: " + err.message, "error");
        saveBtn.disabled = false;
      }
    });
  });
}

async function executeWebTransfer(fromAkun, toAkun, jumlah, tanggal, deskripsi) {
  const outId = uuid();
  const inId = uuid();
  const jam = new Date().toTimeString().slice(0, 5);
  const outTx = normalizeTx({ id: outId, tanggal, jam, tipe: "Pengeluaran", kategori: "Transfer", akun: fromAkun, merchant: `Transfer ke ${toAkun}`, deskripsi, jumlah, sumber: "transfer" });
  const inTx = normalizeTx({ id: inId, tanggal, jam, tipe: "Pemasukan", kategori: "Transfer", akun: toAkun, merchant: `Transfer dari ${fromAkun}`, deskripsi, jumlah, sumber: "transfer" });
  upsertById(state.transactions, outTx);
  upsertById(state.transactions, inTx);
  if (state.url) {
    await api.transfer({ fromAkun, toAkun, jumlah, tanggal, jam, deskripsi, outId, inId });
  }
}

function openInterPocketTransferForm(bankName, initialFrom = "") {
  const pockets = (state.bankPockets || []).filter((p) => p.active !== false && sameText(p.bankName, bankName));
  const opts = pockets.length > 0 ? pockets.map(pocketAccountName) : [bankName];
  if (opts.length < 2) {
    toast("Tambahkan minimal 2 kantong di bank ini dulu.", "error");
    return;
  }
  const fromDef = opts.find((x) => sameText(x, initialFrom)) || opts[0];
  const toDef = opts.find((x) => !sameText(x, fromDef)) || opts[1];
  const html = `
    <form class="form" id="vpTrfForm">
      <label class="field"><span class="field-label">Dari Kantong</span>
        <select id="vptFrom">${opts.map((o) => `<option value="${esc(o)}" ${sameText(o, fromDef) ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>
      </label>
      <label class="field"><span class="field-label">Ke Kantong</span>
        <select id="vptTo">${opts.map((o) => `<option value="${esc(o)}" ${sameText(o, toDef) ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>
      </label>
      <label class="field"><span class="field-label">Nominal (Rp)</span><input id="vptAmt" type="number" min="1" required placeholder="150000" /></label>
      <label class="field"><span class="field-label">Catatan (opsional)</span><input id="vptNote" type="text" placeholder="Top-up rutin" /></label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="vptBack">Kembali</button>
        <button type="submit" class="btn btn-primary" id="vptSubmit">Pindahkan Saldo</button>
      </div>
    </form>`;
  openSheet(`⇄ Pindah Kantong · ${bankName}`, html, (body) => {
    body.querySelector("#vptBack").addEventListener("click", () => openBankVaultSheet(bankName));
    body.querySelector("#vpTrfForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const from = body.querySelector("#vptFrom").value;
      const to = body.querySelector("#vptTo").value;
      const amt = Number(body.querySelector("#vptAmt").value) || 0;
      const note = body.querySelector("#vptNote").value.trim() || `Pindah saldo ${from} → ${to} #kantong`;
      if (sameText(from, to)) return toast("Kantong asal dan tujuan harus berbeda.", "error");
      if (!(amt > 0)) return toast("Nominal harus lebih dari 0.", "error");
      body.querySelector("#vptSubmit").disabled = true;
      try {
        localRev++;
        await executeWebTransfer(from, to, amt, todayIso(), note);
        saveCache();
        render();
        toast(`Berhasil pindah ${fmtRpRaw(amt)} ✓`);
        openBankVaultSheet(bankName);
      } catch (err) {
        toast("Gagal transfer: " + err.message, "error");
        body.querySelector("#vptSubmit").disabled = false;
      }
    });
  });
}

function openClaimPocketInterestForm(p) {
  const acc = pocketAccountName(p);
  const rawBal = accountBalances();
  const k = Object.keys(rawBal).find((x) => sameText(x, acc));
  const bal = k ? rawBal[k] : 0;
  const est = estimateMonthlyInterest(bal, p.interestRatePa, p.taxRate, 30);
  const html = `
    <form class="form" id="claimIntForm">
      <div class="vault-sim-box">
        Saldo saat ini: <b>${esc(fmtRpRaw(bal))}</b><br>
        Est. 30 hr (${p.interestRatePa}% − pajak ${p.taxRate}%): Kotor ${esc(fmtRpRaw(est.gross))} − Pajak ${esc(fmtRpRaw(est.tax))} = <b>+${esc(fmtRpRaw(est.net))}</b>
      </div>
      <label class="field"><span class="field-label">Nominal Bunga Bersih Diterima (Rp)</span>
        <input id="ciAmt" type="number" min="1" required value="${est.net || ""}" />
      </label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="ciBack">Kembali</button>
        <button type="submit" class="btn btn-primary" id="ciSave">✨ Catat Bunga</button>
      </div>
    </form>`;
  openSheet(`✨ Catat Bunga · ${p.name}`, html, (body) => {
    body.querySelector("#ciBack").addEventListener("click", () => openBankVaultSheet(p.bankName));
    body.querySelector("#claimIntForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const amt = Number(body.querySelector("#ciAmt").value) || 0;
      if (!(amt > 0)) return toast("Nominal bunga harus > 0.", "error");
      body.querySelector("#ciSave").disabled = true;
      try {
        localRev++;
        const ym = currentYM();
        const tx = normalizeTx({
          id: uuid(), tanggal: todayIso(), jam: new Date().toTimeString().slice(0, 5),
          tipe: "Pemasukan", kategori: "Investasi", akun: acc,
          merchant: `Bunga ${p.bankName}`,
          deskripsi: `Bunga kantong ${p.name} (${p.interestRatePa}% p.a., pajak ${p.taxRate}%, ${ym}) #bunga`,
          jumlah: amt, sumber: `pocket-interest:${p.id}:${ym}`,
        });
        upsertById(state.transactions, tx);
        const updatedP = { ...p, lastInterestMonth: ym };
        upsertById(state.bankPockets, updatedP);
        if (state.url) {
          await api.saveTx(tx);
          await api.pocketUpsert(updatedP);
        }
        saveCache();
        render();
        toast(`✨ Bunga ${fmtRpRaw(amt)} berhasil dicatat!`);
        openBankVaultSheet(p.bankName);
      } catch (err) {
        toast("Gagal mencatat bunga: " + err.message, "error");
        body.querySelector("#ciSave").disabled = false;
      }
    });
  });
}

function openBreakDepositForm(d) {
  const html = `
    <form class="form" id="breakDepForm">
      <p style="font-size:13px;color:var(--muted);margin:0 0 10px">Pokok <b>${esc(fmtRpRaw(d.principal))}</b> akan dikembalikan ke <b>${esc(d.sourceAccount)}</b>. Isi bunga cair awal jika ada (atau 0).</p>
      <label class="field"><span class="field-label">Bunga Cair Awal Bersih (Rp)</span><input id="bdInt" type="number" min="0" value="0" /></label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="bdBack">Batal</button>
        <button type="submit" class="btn btn-danger-soft" id="bdSave">Cairkan Awal</button>
      </div>
    </form>`;
  openSheet(`Cairkan Awal · ${d.title}`, html, (body) => {
    body.querySelector("#bdBack").addEventListener("click", () => openBankVaultSheet(d.bankName));
    body.querySelector("#breakDepForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      body.querySelector("#bdSave").disabled = true;
      const netInt = Math.max(0, Number(body.querySelector("#bdInt").value) || 0);
      try {
        localRev++;
        const today = todayIso();
        await executeWebTransfer(depositAccountName(d), d.sourceAccount, d.principal, today, `Pencairan Awal Deposito ${d.title} #deposito`);
        if (netInt > 0) {
          const tx = normalizeTx({
            id: uuid(), tanggal: today, jam: new Date().toTimeString().slice(0, 5),
            tipe: "Pemasukan", kategori: "Investasi", akun: d.sourceAccount,
            merchant: `Bunga Deposito ${d.bankName}`, deskripsi: `Bunga cair awal ${d.title} #deposito`,
            jumlah: netInt, sumber: `deposit-break:${d.id}`,
          });
          upsertById(state.transactions, tx);
          if (state.url) await api.saveTx(tx);
        }
        const updated = { ...d, status: "BROKEN", earnedInterestNet: d.earnedInterestNet + netInt };
        upsertById(state.bankDeposits, updated);
        if (state.url) await api.depositUpsert(updated);
        saveCache();
        render();
        toast(`Deposito "${d.title}" dicairkan ke ${d.sourceAccount}.`);
        openBankVaultSheet(d.bankName);
      } catch (err) {
        toast("Gagal mencairkan: " + err.message, "error");
        body.querySelector("#bdSave").disabled = false;
      }
    });
  });
}

async function processDepositMaturityWeb(d, btn) {
  if (btn) btn.disabled = true;
  const y = calculateDepositYieldWeb(d);
  const eventDate = d.maturityDate || todayIso();
  const targetAcc = d.rolloverMode === "ARO_PLUS" ? depositAccountName(d) : d.sourceAccount;
  try {
    localRev++;
    if (y.net >= 1) {
      const tx = normalizeTx({
        id: uuid(), tanggal: eventDate, jam: "08:00", tipe: "Pemasukan", kategori: "Investasi",
        akun: targetAcc, merchant: `Bunga Deposito ${d.bankName}`,
        deskripsi: `Bunga ${d.rolloverMode} ${d.title} (${d.tenorLabel}, ${d.interestRatePa}% - pajak ${d.taxRate}%) #deposito`,
        jumlah: y.net, sumber: `deposit-mature:${d.id}:${eventDate}`,
      });
      upsertById(state.transactions, tx);
      if (state.url) await api.saveTx(tx);
    }
    let updated;
    if (d.rolloverMode === "ARO") {
      updated = { ...d, startDate: eventDate, maturityDate: addDaysIso(eventDate, d.tenorDays), earnedInterestNet: d.earnedInterestNet + y.net };
    } else if (d.rolloverMode === "ARO_PLUS") {
      updated = { ...d, principal: d.principal + y.net, startDate: eventDate, maturityDate: addDaysIso(eventDate, d.tenorDays), earnedInterestNet: d.earnedInterestNet + y.net };
    } else {
      await executeWebTransfer(depositAccountName(d), d.sourceAccount, d.principal, eventDate, `Cair Pokok Deposito ${d.title} #deposito`);
      updated = { ...d, status: "MATURED", earnedInterestNet: d.earnedInterestNet + y.net };
    }
    upsertById(state.bankDeposits, updated);
    if (state.url) await api.depositUpsert(updated);
    saveCache();
    render();
    toast(`✨ Jatuh tempo "${d.title}" selesai diproses!`);
    openBankVaultSheet(d.bankName);
  } catch (err) {
    toast("Gagal memproses jatuh tempo: " + err.message, "error");
    if (btn) btn.disabled = false;
  }
}

async function deleteDepositWeb(id) {
  localRev++;
  removeById(state.bankDeposits, id);
  if (state.url) await safe(() => api.depositDelete(id));
  saveCache();
  render();
  toast("Deposito dihapus.");
  openBankVaultSheet(state.vaultBank);
}

// ---------------- Investasi (Crypto & Non-Crypto) + Running Ticker ----------------
const GRAMS_PER_TROY_OZ = 31.1034768;

async function fetchCryptoMarketQuotes({ force = false } = {}) {
  if (!force && Date.now() - state.cryptoLastFetch < 90000 && Object.keys(state.cryptoQuotes).length > 0) {
    return state.cryptoQuotes;
  }
  const catalog = window.CatalystCatalog ? window.CatalystCatalog.POPULAR_CRYPTO_CATALOG : [];
  const ncCatalog = window.CatalystCatalog ? (window.CatalystCatalog.POPULAR_NON_CRYPTO_CATALOG || []) : [];
  const wantedIds = new Set(catalog.map((c) => c.coinId));
  // Tambahkan PAXG & KAG untuk harga Emas & Perak live per gram (IDR) dalam 1 request CoinGecko
  wantedIds.add("pax-gold");
  wantedIds.add("kinesis-silver");
  state.crypto.forEach((h) => {
    if (h.coinId && !isNonCryptoAssetWeb(h.coinId)) wantedIds.add(h.coinId);
  });
  const idsParam = [...wantedIds].join(",");
  let quotes = {};
  let source = "CoinGecko";
  let ncSources = [];

  try {
    const resp = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=idr&ids=${encodeURIComponent(idsParam)}&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h`);
    if (resp.ok) {
      const arr = await resp.json();
      if (Array.isArray(arr) && arr.length > 0) {
        const byCg = {};
        arr.forEach((m) => {
          const id = String(m.id || "").toLowerCase();
          byCg[id] = m;
          if (id === "pax-gold" || id === "kinesis-silver") return;
          const meta = window.CatalystCatalog ? window.CatalystCatalog.findCryptoMeta(id, m.symbol) : null;
          quotes[id] = {
            coinId: id,
            symbol: meta ? meta.symbol : String(m.symbol || "").toUpperCase(),
            name: meta ? meta.name : String(m.name || m.symbol || id),
            priceIdr: Number(m.current_price) || 0,
            change24hPct: Number(m.price_change_percentage_24h) || 0,
            high24hIdr: Number(m.high_24h) || 0,
            low24hIdr: Number(m.low_24h) || 0,
            source: "CoinGecko",
          };
        });
        // Konversi Emas & Perak dari troy oz ke gram (IDR)
        ncCatalog.filter((c) => c.coingeckoMetalId).forEach((m) => {
          const raw = byCg[m.coingeckoMetalId];
          if (!raw || !(Number(raw.current_price) > 0)) return;
          const mult = Number(m.metalSpread) || 1.0;
          quotes[m.coinId] = {
            coinId: m.coinId,
            symbol: m.symbol,
            name: m.name,
            priceIdr: (Number(raw.current_price) / GRAMS_PER_TROY_OZ) * mult,
            change24hPct: Number(raw.price_change_percentage_24h) || 0,
            high24hIdr: ((Number(raw.high_24h) || Number(raw.current_price)) / GRAMS_PER_TROY_OZ) * mult,
            low24hIdr: ((Number(raw.low_24h) || Number(raw.current_price)) / GRAMS_PER_TROY_OZ) * mult,
            source: "Spot Emas",
          };
        });
        if (byCg["pax-gold"]) ncSources.push("Spot Emas");
      }
    }
  } catch (e) { /* lanjut fallback Indodax */ }

  if (Object.keys(quotes).filter((k) => !isNonCryptoAssetWeb(k)).length === 0) {
    try {
      const resp = await fetch("https://indodax.com/api/summaries");
      if (resp.ok) {
        const data = await resp.json();
        const tickers = data && data.tickers ? data.tickers : {};
        const prices24h = data && data.prices_24h ? data.prices_24h : {};
        source = "Indodax";
        catalog.forEach((meta) => {
          const t = tickers[meta.indodaxPair];
          if (!t) return;
          const last = Number(t.last) || 0;
          const high = Number(t.high) || 0;
          const low = Number(t.low) || 0;
          const prev24 = Number(prices24h[String(meta.indodaxPair || "").replace("_", "")]) || 0;
          const pct24 = prev24 > 0 ? ((last - prev24) / prev24) * 100 : 0;
          if (last > 0) {
            quotes[meta.coinId] = {
              coinId: meta.coinId,
              symbol: meta.symbol,
              name: meta.name,
              priceIdr: last,
              change24hPct: pct24,
              high24hIdr: high,
              low24hIdr: low,
              source: "Indodax",
            };
          }
        });
      }
    } catch (e) { /* abaikan bila offline */ }
  }

  // Ambil harga live Saham IDX, IHSG, Saham AS & ETF via Vercel Serverless /api/market (Yahoo Finance v8)
  try {
    const yahooTargets = [];
    const seenTk = new Set();
    const addTarget = (meta) => {
      if (!meta || !meta.yahooTicker || seenTk.has(meta.yahooTicker)) return;
      seenTk.add(meta.yahooTicker);
      yahooTargets.push(meta);
    };
    state.crypto.forEach((h) => {
      if (!isNonCryptoAssetWeb(h.coinId)) return;
      const m = window.CatalystCatalog ? window.CatalystCatalog.findNonCryptoMeta(h.coinId, h.symbol) : null;
      addTarget(m);
    });
    ncCatalog.filter((c) => c.yahooTicker).slice(0, 14).forEach(addTarget);

    if (yahooTargets.length > 0 && typeof window !== "undefined" && /^https?:/i.test(window.location.protocol)) {
      const syms = yahooTargets.map((t) => t.yahooTicker).join(",");
      const resp = await fetch(`/api/market?symbols=${encodeURIComponent(syms)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.ok && data.quotes) {
          const fx = Number(data.usdToIdr) > 10000 ? Number(data.usdToIdr) : (state.cryptoUsdIdr || 16200);
          state.cryptoUsdIdr = fx;
          yahooTargets.forEach((meta) => {
            const q = data.quotes[meta.yahooTicker];
            if (!q || !(Number(q.price) > 0)) return;
            const toIdr = (q.currency === "IDR" || meta.category === "idx") ? 1 : fx;
            quotes[meta.coinId] = {
              coinId: meta.coinId,
              symbol: meta.symbol,
              name: meta.name,
              priceIdr: Number(q.price) * toIdr,
              change24hPct: Number(q.changePct) || 0,
              high24hIdr: (Number(q.high) || Number(q.price)) * toIdr,
              low24hIdr: (Number(q.low) || Number(q.price)) * toIdr,
              source: "Yahoo Finance",
            };
          });
          ncSources.push("Yahoo Finance");
        }
      }
    }
  } catch (e) { /* aman jika dijalankan lokal tanpa /api/market */ }

  // Terapkan harga pasar manual tersimpan untuk Reksa Dana / Obligasi / Aset kustom
  const manualPrices = loadNonCryptoManualPrices();
  Object.keys(manualPrices).forEach((id) => {
    const p = Number(manualPrices[id]);
    if (p > 0 && !quotes[id]) {
      const m = window.CatalystCatalog ? window.CatalystCatalog.findNonCryptoMeta(id) : null;
      quotes[id] = {
        coinId: id,
        symbol: m ? m.symbol : id.toUpperCase(),
        name: m ? m.name : id,
        priceIdr: p,
        change24hPct: 0,
        high24hIdr: p,
        low24hIdr: p,
        source: "Manual",
      };
    }
  });

  if (Object.keys(quotes).length > 0) {
    state.cryptoQuotes = { ...state.cryptoQuotes, ...quotes };
    state.cryptoSource = source;
    if (ncSources.length) state.nonCryptoSource = [...new Set(ncSources)].join(" · ");
    state.cryptoLastFetch = Date.now();
    renderHeroTicker();
    if (state.page === "crypto") renderCrypto();
    if (state.page === "money") renderMoneyCryptoSummary();
  }
  return state.cryptoQuotes;
}

function cryptoTickerItems(mode = state.homeTickerMode) {
  const isNonCrypto = mode === "non_crypto";
  const seen = new Set();
  const list = [];
  const catalog = window.CatalystCatalog
    ? (isNonCrypto ? (window.CatalystCatalog.POPULAR_NON_CRYPTO_CATALOG || []) : window.CatalystCatalog.POPULAR_CRYPTO_CATALOG)
    : [];

  // 1) Utamakan aset milik pengguna pada mode aktif terlebih dahulu
  state.crypto.forEach((h) => {
    if (isNonCryptoAssetWeb(h.coinId) !== isNonCrypto) return;
    const id = String(h.coinId || "").toLowerCase();
    const meta = window.CatalystCatalog ? window.CatalystCatalog.findCryptoMeta(id, h.symbol) : null;
    const q = state.cryptoQuotes[id];
    const priceIdr = q && q.priceIdr > 0 ? q.priceIdr : (Number(h.avgBuyPriceIdr) || 0);
    if (priceIdr <= 0) return;
    const key = id || String(h.symbol || "").toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({
      coinId: key,
      symbol: (meta && meta.symbol) || String(h.symbol || "").toUpperCase(),
      accent: (meta && meta.accent) || "#FDE68A",
      priceIdr,
      pct: q ? q.change24hPct : 0,
      owned: true,
    });
  });

  // 2) Lengkapi dengan katalog teratas untuk mode aktif agar ticker penuh melingkar
  const MAX_TICKER_ITEMS = 24;
  for (const c of catalog) {
    if (list.length >= MAX_TICKER_ITEMS) break;
    if (seen.has(c.coinId)) continue;
    const q = state.cryptoQuotes[c.coinId];
    if (!q || !(q.priceIdr > 0)) continue;
    seen.add(c.coinId);
    list.push({
      coinId: c.coinId,
      symbol: c.symbol,
      accent: c.accent || "#E2E8F0",
      priceIdr: q.priceIdr,
      pct: q.change24hPct || 0,
      owned: false,
    });
  }
  return list;
}

function fmtTickerItemPrice(it) {
  if (it.coinId === "idx:ihsg") {
    return Math.round(it.priceIdr).toLocaleString("id-ID");
  }
  return fmtCryptoTickerPrice(it.priceIdr);
}

function renderHeroTicker() {
  const rowEl = document.getElementById("heroTickerRow");
  const modeBtn = document.getElementById("heroTickerModeBtn");
  const el = document.getElementById("heroTicker");
  if (!el) return;
  const isNonCrypto = state.homeTickerMode === "non_crypto";
  if (modeBtn) {
    modeBtn.textContent = isNonCrypto ? "📈 ▾" : "₿ ▾";
    modeBtn.title = isNonCrypto ? "Ticker: Non-Crypto (ketuk untuk ganti ke Crypto)" : "Ticker: Crypto (ketuk untuk ganti ke Non-Crypto)";
  }
  const items = cryptoTickerItems(state.homeTickerMode);
  if (!items.length || state.businessMode) {
    if (rowEl) rowEl.classList.add("hidden");
    el.innerHTML = "";
    delete el.dataset.tickerSig;
    return;
  }

  const minItemsPerGroup = 14;
  const repeatCount = items.length < minItemsPerGroup ? Math.ceil(minItemsPerGroup / items.length) : 1;
  const groupItems = [];
  for (let r = 0; r < repeatCount; r++) groupItems.push(...items);

  const sig = `${state.homeTickerMode}:${repeatCount}:${items.map((it) => it.coinId).join(",")}`;
  const existingTrack = el.querySelector(".hero-ticker-track");
  if (existingTrack && el.dataset.tickerSig === sig) {
    const byId = new Map(items.map((it) => [it.coinId, it]));
    el.querySelectorAll(".ticker-item[data-coin]").forEach((node) => {
      const it = byId.get(node.dataset.coin);
      if (!it) return;
      const up = it.pct >= 0;
      const priceEl = node.querySelector(".ticker-price");
      const pctEl = node.querySelector(".ticker-pct");
      if (priceEl) priceEl.textContent = fmtTickerItemPrice(it);
      if (pctEl) {
        pctEl.textContent = `${up ? "▲ +" : "▼ "}${it.pct.toFixed(2).replace(".", ",")}%`;
        pctEl.className = `ticker-pct ${up ? "up" : "down"}`;
      }
    });
    if (rowEl) rowEl.classList.remove("hidden");
    return;
  }

  const groupHtml = groupItems.map((it) => {
    const up = it.pct >= 0;
    const pctStr = `${up ? "▲ +" : "▼ "}${it.pct.toFixed(2).replace(".", ",")}%`;
    return `<span class="ticker-item" data-coin="${esc(it.coinId)}"><span class="ticker-dot" style="background:${esc(it.accent)}" aria-hidden="true"></span><span class="ticker-sym">${esc(it.symbol)}</span><span class="ticker-price">${esc(fmtTickerItemPrice(it))}</span><span class="ticker-pct ${up ? "up" : "down"}">${esc(pctStr)}</span></span><span class="ticker-sep" aria-hidden="true">•</span>`;
  }).join("");

  const durationSec = Math.max(28, Math.round(groupItems.length * 3.3));
  el.dataset.tickerSig = sig;
  if (rowEl) rowEl.classList.remove("hidden");
  el.innerHTML = `<div class="hero-ticker-track" style="--ticker-duration:${durationSec}s"><div class="hero-ticker-group">${groupHtml}</div><div class="hero-ticker-group" aria-hidden="true">${groupHtml}</div></div>`;
}

function cryptoPortfolioTotals(mode = null) {
  let totalValue = 0;
  let totalCost = 0;
  let count = 0;
  const manualPrices = loadNonCryptoManualPrices();
  state.crypto.forEach((h) => {
    const isNc = isNonCryptoAssetWeb(h.coinId);
    if (mode === "crypto" && isNc) return;
    if (mode === "non_crypto" && !isNc) return;
    const q = state.cryptoQuotes[h.coinId];
    const manualP = Number(manualPrices[String(h.coinId || "").toLowerCase()]) || 0;
    const price = q && q.priceIdr > 0 ? q.priceIdr : (manualP > 0 ? manualP : h.avgBuyPriceIdr);
    totalValue += h.quantity * price;
    totalCost += h.quantity * h.avgBuyPriceIdr;
    if (h.quantity > 0) count++;
  });
  const pnl = totalValue - totalCost;
  const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;
  return { totalValue, totalCost, pnl, pnlPct, count };
}

function renderMoneyCryptoSummary() {
  const el = document.getElementById("moneyCryptoSummary");
  if (!el) return;
  const cr = cryptoPortfolioTotals("crypto");
  const nc = cryptoPortfolioTotals("non_crypto");
  if (cr.count === 0 && nc.count === 0) {
    el.innerHTML = `<div class="hint">Belum ada aset investasi dicatat. Pilih <b>₿ Crypto ›</b> atau <b>📈 Non-Crypto ›</b> untuk pantau harga live &amp; tambah aset.</div>`;
    return;
  }
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <button type="button" data-open-invest="crypto" style="text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);cursor:pointer">
        <div style="font-size:11.5px;color:var(--muted);font-weight:700">₿ Crypto (${cr.count})</div>
        <div style="font-size:16px;font-weight:900;color:var(--ink);margin-top:2px">${esc(fmtRp(cr.totalValue))}</div>
      </button>
      <button type="button" data-open-invest="non_crypto" style="text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);cursor:pointer">
        <div style="font-size:11.5px;color:var(--muted);font-weight:700">📈 Non-Crypto (${nc.count})</div>
        <div style="font-size:16px;font-weight:900;color:var(--ink);margin-top:2px">${esc(fmtRp(nc.totalValue))}</div>
      </button>
    </div>`;
}

const cryptoChartCache = new Map();

function formatCryptoChartTimeWeb(tsMs, days) {
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const day = d.getDate();
  const mon = months[d.getMonth()];
  const hh = pad2(d.getHours());
  const mm = pad2(d.getMinutes());
  if (Number(days) <= 7) return `${day} ${mon} · ${hh}:${mm}`;
  if (Number(days) <= 90) return `${day} ${mon} · ${hh}:00`;
  return `${day} ${mon} ${d.getFullYear()}`;
}

async function fetchCryptoChartWeb(coinId, days = 1) {
  const key = `${coinId}:${days}`;
  const hit = cryptoChartCache.get(key);
  if (hit && Date.now() - hit.at < 90000 && hit.points.length >= 2) return hit.points;

  let points = [];
  const isNc = isNonCryptoAssetWeb(coinId);
  if (isNc) {
    const ncMeta = window.CatalystCatalog ? window.CatalystCatalog.findNonCryptoMeta(coinId) : null;
    if (ncMeta && ncMeta.coingeckoMetalId) {
      try {
        const resp = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(ncMeta.coingeckoMetalId)}/market_chart?vs_currency=idr&days=${encodeURIComponent(days)}`);
        if (resp.ok) {
          const data = await resp.json();
          const raw = Array.isArray(data && data.prices) ? data.prices : [];
          const mult = Number(ncMeta.metalSpread) || 1.0;
          const clean = raw
            .filter((p) => Array.isArray(p) && p.length >= 2 && Number(p[0]) > 0 && Number(p[1]) > 0)
            .map((p) => ({ ts: Number(p[0]), price: (Number(p[1]) / GRAMS_PER_TROY_OZ) * mult }));
          if (clean.length > 96) {
            const step = (clean.length - 1) / 95;
            for (let i = 0; i < 96; i++) points.push(clean[Math.round(i * step)]);
          } else {
            points = clean;
          }
        }
      } catch (e) { /* fallback */ }
    } else if (ncMeta && ncMeta.yahooTicker && typeof window !== "undefined" && /^https?:/i.test(window.location.protocol)) {
      try {
        const resp = await fetch(`/api/market?chart=${encodeURIComponent(ncMeta.yahooTicker)}&days=${encodeURIComponent(days)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.ok && Array.isArray(data.points) && data.points.length >= 2) {
            const fx = state.cryptoUsdIdr || 16200;
            const toIdr = (data.currency === "IDR" || ncMeta.category === "idx") ? 1 : fx;
            points = data.points.map((p) => ({ ts: Number(p.ts), price: Number(p.price) * toIdr }));
          }
        }
      } catch (e) { /* fallback */ }
    }
  } else {
    try {
      const resp = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=idr&days=${encodeURIComponent(days)}`);
      if (resp.ok) {
        const data = await resp.json();
        const raw = Array.isArray(data && data.prices) ? data.prices : [];
        const clean = raw
          .filter((p) => Array.isArray(p) && p.length >= 2 && Number(p[0]) > 0 && Number(p[1]) > 0)
          .map((p) => ({ ts: Number(p[0]), price: Number(p[1]) }));
        if (clean.length > 96) {
          const step = (clean.length - 1) / 95;
          for (let i = 0; i < 96; i++) points.push(clean[Math.round(i * step)]);
        } else {
          points = clean;
        }
      }
    } catch (e) { /* lanjut fallback */ }
  }

  if (points.length < 2) {
    const q = state.cryptoQuotes[coinId];
    const endPrice = (q && q.priceIdr > 0) ? q.priceIdr : 0;
    if (endPrice > 0) {
      const pct = Number(q && q.change24hPct) || 0;
      const startPrice = endPrice / (1 + pct / 100 || 1);
      const count = 24;
      const spanMs = Math.max(1, Number(days)) * 24 * 60 * 60 * 1000;
      const now = Date.now();
      for (let i = 0; i < count; i++) {
        const frac = i / (count - 1);
        const wave = Math.sin(frac * Math.PI * 2.5) * 0.004 * endPrice * (1 - frac);
        points.push({
          ts: Math.round(now - spanMs + frac * spanMs),
          price: Math.max(1, startPrice + (endPrice - startPrice) * frac + wave),
        });
      }
    }
  }

  if (points.length >= 2) {
    cryptoChartCache.set(key, { at: Date.now(), points });
  }
  return points;
}

function renderCrypto() {
  const mode = state.investMode === "non_crypto" ? "non_crypto" : "crypto";
  const isNc = mode === "non_crypto";
  const { totalValue, pnl, pnlPct, count } = cryptoPortfolioTotals(mode);
  const labelEl = document.getElementById("cryptoPortfolioLabel");
  const totalEl = document.getElementById("cryptoTotalIdr");
  const pnlEl = document.getElementById("cryptoPnlBadge");
  const cntEl = document.getElementById("cryptoCountBadge");
  const srcEl = document.getElementById("cryptoSourceSub");
  const rateEl = document.getElementById("cryptoRateLabel");
  const searchEl = document.getElementById("cryptoSearch");
  const marketHeadEl = document.getElementById("cryptoMarketHeading");
  const catBarEl = document.getElementById("nonCryptoCatBar");

  document.querySelectorAll("[data-invest-mode]").forEach((b) => {
    b.classList.toggle("active", b.dataset.investMode === mode);
  });
  document.querySelectorAll("[data-home-ticker]").forEach((b) => {
    b.classList.toggle("active", b.dataset.homeTicker === state.homeTickerMode);
  });

  if (labelEl) labelEl.textContent = isNc ? "Nilai Portofolio Non-Crypto" : "Nilai Portofolio Crypto";
  if (totalEl) totalEl.textContent = fmtRp(totalValue);
  if (pnlEl) {
    const up = pnl >= 0;
    pnlEl.className = `crypto-pnl-inline ${count > 0 ? (up ? "up" : "down") : ""}`;
    pnlEl.textContent = count > 0
      ? `${up ? "+" : "-"}${fmtRp(Math.abs(pnl))} (${up ? "+" : ""}${pnlPct.toFixed(2)}%)`
      : "Belum ada PnL";
  }
  if (cntEl) cntEl.textContent = `${count} aset`;
  if (srcEl) {
    srcEl.textContent = isNc
      ? (state.nonCryptoSource ? `${state.nonCryptoSource} · IDR` : "Emas · Saham IDX/AS · Reksa Dana")
      : (state.cryptoSource ? `${state.cryptoSource} · IDR` : "CoinGecko · Indodax IDR");
  }
  if (rateEl) rateEl.textContent = state.cryptoLastFetch ? "Update " + new Date(state.cryptoLastFetch).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "";
  if (searchEl) searchEl.placeholder = isNc ? "Cari EMAS, BBCA, BBRI, AAPL, NVDA, RDPU, SBN..." : "Cari BTC, ETH, SOL, XRP, HYPE, PEPE...";
  if (marketHeadEl) marketHeadEl.textContent = isNc ? "Instrumen Non-Crypto (IDR)" : "Harga Pasar Crypto (IDR)";

  if (catBarEl) {
    if (isNc) {
      const cats = window.CatalystCatalog ? (window.CatalystCatalog.NON_CRYPTO_CATEGORIES || []) : [];
      catBarEl.classList.remove("hidden");
      catBarEl.innerHTML = cats.map((c) => `<button type="button" class="inv-cat-chip ${state.nonCryptoCat === c.id ? "active" : ""}" data-nc-cat="${esc(c.id)}">${esc(c.label)}</button>`).join("");
    } else {
      catBarEl.classList.add("hidden");
      catBarEl.innerHTML = "";
    }
  }

  const qText = (state.cryptoSearch || "").trim().toLowerCase();
  const holdingsEl = document.getElementById("cryptoHoldingsList");
  const marketEl = document.getElementById("cryptoMarketList");
  if (!holdingsEl || !marketEl) return;

  const manualPrices = loadNonCryptoManualPrices();
  const myRows = state.crypto.filter((h) => {
    if (isNonCryptoAssetWeb(h.coinId) !== isNc) return false;
    if (isNc && state.nonCryptoCat !== "all") {
      const c = window.CatalystCatalog ? window.CatalystCatalog.nonCryptoCategoryOf(h.coinId) : "custom";
      if (c !== state.nonCryptoCat) return false;
    }
    return !qText || h.symbol.toLowerCase().includes(qText) || h.name.toLowerCase().includes(qText);
  });

  holdingsEl.innerHTML = myRows.length === 0
    ? emptyState(isNc ? "📈" : "🪙", qText ? "Tidak ada aset yang cocok." : (isNc ? "Belum ada aset Non-Crypto tersimpan." : "Belum ada aset crypto tersimpan."), `<br><button class="btn btn-primary btn-sm" type="button" data-action="add-crypto">+ Tambah Aset</button>`)
    : myRows.map((h) => {
        const meta = window.CatalystCatalog ? window.CatalystCatalog.findCryptoMeta(h.coinId, h.symbol) : null;
        const unit = window.CatalystCatalog ? window.CatalystCatalog.unitOfAsset(h.coinId, h.symbol) : h.symbol;
        const quote = state.cryptoQuotes[h.coinId];
        const manualP = Number(manualPrices[String(h.coinId || "").toLowerCase()]) || 0;
        const price = quote && quote.priceIdr > 0 ? quote.priceIdr : (manualP > 0 ? manualP : h.avgBuyPriceIdr);
        const val = h.quantity * price;
        const cost = h.quantity * h.avgBuyPriceIdr;
        const hpnl = val - cost;
        const up = hpnl >= 0;
        const accent = meta ? meta.accent : "#475569";
        return `
          <button type="button" class="crypto-row" data-crypto-open="${esc(h.coinId)}">
            <span class="crypto-badge" style="background:${accent}1A;color:${accent}">${esc(h.symbol.slice(0, 5))}</span>
            <div class="crypto-meta">
              <b>${esc(h.name || h.symbol)}</b>
              <small>${h.quantity} ${esc(unit)} · Avg ${esc(fmtCryptoRp(h.avgBuyPriceIdr))}</small>
            </div>
            <div class="crypto-right">
              <div class="crypto-val">${esc(fmtRp(val))}</div>
              <div class="crypto-pnl ${up ? "up" : "down"}">${up ? "+" : "-"}${esc(fmtRp(Math.abs(hpnl)))}</div>
            </div>
          </button>`;
      }).join("");

  const catalog = window.CatalystCatalog
    ? (isNc ? (window.CatalystCatalog.POPULAR_NON_CRYPTO_CATALOG || []) : window.CatalystCatalog.POPULAR_CRYPTO_CATALOG)
    : [];
  const marketRows = catalog.filter((c) => {
    if (isNc && state.nonCryptoCat !== "all" && c.category !== state.nonCryptoCat) return false;
    return !qText || c.symbol.toLowerCase().includes(qText) || c.name.toLowerCase().includes(qText);
  });
  marketEl.innerHTML = marketRows.map((c) => {
    const q = state.cryptoQuotes[c.coinId];
    const price = q ? q.priceIdr : 0;
    const pct = q ? q.change24hPct : 0;
    const up = pct >= 0;
    const priceText = price > 0
      ? (c.coinId === "idx:ihsg" ? Math.round(price).toLocaleString("id-ID") : fmtCryptoRp(price))
      : (isNc && !c.yahooTicker && !c.coingeckoMetalId ? "Manual" : "—");
    return `
      <button type="button" class="crypto-row" data-crypto-open="${esc(c.coinId)}">
        <span class="crypto-badge" style="background:${c.accent}1A;color:${c.accent}">${esc(c.symbol.slice(0, 5))}</span>
        <div class="crypto-meta">
          <b>${esc(c.name)}</b>
          <small>${esc(c.symbol)}${c.unit ? ` / ${esc(c.unit)}` : ""}${q && q.source ? ` · ${esc(q.source)}` : ""}</small>
        </div>
        <div class="crypto-right">
          <div class="crypto-val">${esc(priceText)}</div>
          <div class="crypto-pnl ${up ? "up" : "down"}">${price > 0 ? `${up ? "+" : ""}${pct.toFixed(2)}%` : "Detail ›"}</div>
        </div>
      </button>`;
  }).join("");
}

function openCryptoDetailSheet(coinId) {
  const catalog = window.CatalystCatalog ? window.CatalystCatalog.POPULAR_CRYPTO_CATALOG : [];
  const meta = catalog.find((c) => c.coinId === coinId) ||
    (window.CatalystCatalog ? window.CatalystCatalog.findCryptoMeta(coinId, coinId) : null) ||
    { coinId, symbol: String(coinId || "").toUpperCase().slice(0, 6), name: coinId, accent: "#475569" };
  const holding = state.crypto.find((h) => sameText(h.coinId, coinId)) || null;
  const quote = state.cryptoQuotes[coinId] || null;
  let activeDays = 1;
  let points = [];
  let selectedIdx = null;
  let loadingChart = true;

  const ranges = [
    { days: 1, label: "24J" },
    { days: 7, label: "7H" },
    { days: 30, label: "30H" },
    { days: 90, label: "90H" },
    { days: 365, label: "1T" },
  ];

  const html = `
    <div id="cryptoDetailRoot">
      <div class="crypto-detail-head">
        <div class="crypto-detail-coin">
          <span class="crypto-badge" style="background:${meta.accent}1A;color:${meta.accent}">${esc(meta.symbol.slice(0, 4))}</span>
          <div>
            <b style="display:block;font-size:15.5px">${esc(meta.name)}</b>
            <small style="color:var(--muted);font-weight:700">${esc(meta.symbol)} · IDR${quote && quote.source ? ` · ${esc(quote.source)}` : ""}</small>
          </div>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="cdActionHoldingBtn">${holding ? "Ubah Aset" : "+ Catat Aset"}</button>
      </div>
      <div class="crypto-detail-price" id="cdPrice">${quote && quote.priceIdr > 0 ? esc(fmtCryptoRp(quote.priceIdr)) : "—"}</div>
      <div class="crypto-detail-delta-row">
        <span id="cdDelta" class="crypto-pnl ${(quote && quote.change24hPct >= 0) ? "up" : "down"}">${quote ? `${quote.change24hPct >= 0 ? "+" : ""}${quote.change24hPct.toFixed(2)}% (24J)` : "Memuat..."}</span>
        <button type="button" class="crypto-live-btn hidden" id="cdLiveBtn">Live</button>
      </div>
      <div class="crypto-chart-stage" id="cdChartStage">
        <canvas class="crypto-chart-canvas" id="cdChartCanvas"></canvas>
        <div class="crypto-chart-tip hidden" id="cdChartTip"></div>
      </div>
      <div class="crypto-chart-hint" id="cdChartHint">Geser atau sentuh grafik untuk melihat harga &amp; jam tepatnya</div>
      <div class="crypto-range-tabs" id="cdRangeTabs">
        ${ranges.map((r) => `<button type="button" class="crypto-range-btn ${r.days === activeDays ? "active" : ""}" data-cd-days="${r.days}">${r.label}</button>`).join("")}
      </div>
      <div class="crypto-stat-grid">
        <div class="crypto-stat-cell"><span>Tertinggi 24J</span><b>${quote && quote.high24hIdr > 0 ? esc(fmtCryptoRp(quote.high24hIdr)) : "—"}</b></div>
        <div class="crypto-stat-cell"><span>Terendah 24J</span><b>${quote && quote.low24hIdr > 0 ? esc(fmtCryptoRp(quote.low24hIdr)) : "—"}</b></div>
      </div>
      ${holding ? (() => {
        const curP = quote && quote.priceIdr > 0 ? quote.priceIdr : holding.avgBuyPriceIdr;
        const val = holding.quantity * curP;
        const pnl = val - holding.quantity * holding.avgBuyPriceIdr;
        const up = pnl >= 0;
        return `
          <div class="crypto-stat-grid">
            <div class="crypto-stat-cell"><span>Kepemilikan (${esc(holding.symbol)})</span><b>${holding.quantity} ${esc(holding.symbol)}</b></div>
            <div class="crypto-stat-cell"><span>Nilai &amp; PnL</span><b class="${up ? "amt-in" : "amt-out"}">${esc(fmtRp(val))} (${up ? "+" : "-"}${esc(fmtRp(Math.abs(pnl)))})</b></div>
          </div>`;
      })() : ""}
    </div>`;

  openSheet(`${meta.symbol} · ${meta.name}`, html, (body) => {
    const priceEl = body.querySelector("#cdPrice");
    const deltaEl = body.querySelector("#cdDelta");
    const liveBtn = body.querySelector("#cdLiveBtn");
    const stage = body.querySelector("#cdChartStage");
    const canvas = body.querySelector("#cdChartCanvas");
    const tipEl = body.querySelector("#cdChartTip");
    const hintEl = body.querySelector("#cdChartHint");

    body.querySelector("#cdActionHoldingBtn").addEventListener("click", () => {
      if (holding) openCryptoForm(holding);
      else openCryptoForm(null, coinId);
    });

    const updateReadout = () => {
      const firstPrice = points.length >= 2 ? points[0].price : (quote ? quote.priceIdr : 0);
      const lastPrice = points.length >= 2 ? points[points.length - 1].price : (quote ? quote.priceIdr : 0);
      if (selectedIdx !== null && points[selectedIdx]) {
        const pt = points[selectedIdx];
        const diff = pt.price - firstPrice;
        const pct = firstPrice > 0 ? (diff / firstPrice) * 100 : 0;
        const up = diff >= 0;
        priceEl.textContent = fmtCryptoRp(pt.price);
        deltaEl.className = `crypto-pnl ${up ? "up" : "down"}`;
        deltaEl.textContent = `${up ? "+" : ""}${pct.toFixed(2)}% · ${formatCryptoChartTimeWeb(pt.ts, activeDays)}`;
        liveBtn.classList.remove("hidden");
      } else {
        const liveP = (quote && quote.priceIdr > 0) ? quote.priceIdr : lastPrice;
        const diff = points.length >= 2 ? (lastPrice - firstPrice) : 0;
        const pct = points.length >= 2 && firstPrice > 0 ? (diff / firstPrice) * 100 : (quote ? quote.change24hPct : 0);
        const up = pct >= 0;
        priceEl.textContent = liveP > 0 ? fmtCryptoRp(liveP) : "—";
        deltaEl.className = `crypto-pnl ${up ? "up" : "down"}`;
        const lbl = (ranges.find((r) => r.days === activeDays) || {}).label || "24J";
        deltaEl.textContent = `${up ? "+" : ""}${pct.toFixed(2)}% (${lbl})`;
        liveBtn.classList.add("hidden");
      }
    };

    const drawChart = () => {
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const rect = stage.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width || 320));
      const h = Math.max(180, Math.floor(rect.height || 224));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (loadingChart) {
        ctx.fillStyle = cssVar("--muted") || "#64748B";
        ctx.font = "600 12.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Memuat data grafik...", w / 2, h / 2);
        tipEl.classList.add("hidden");
        return;
      }
      if (points.length < 2) {
        ctx.fillStyle = cssVar("--muted") || "#64748B";
        ctx.font = "600 12.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Data grafik tidak tersedia saat ini", w / 2, h / 2);
        tipEl.classList.add("hidden");
        return;
      }

      const padTop = 34;
      const padBot = 18;
      const padX = 10;
      const plotW = w - padX * 2;
      const plotH = h - padTop - padBot;

      let minP = Infinity;
      let maxP = -Infinity;
      for (const p of points) {
        if (p.price < minP) minP = p.price;
        if (p.price > maxP) maxP = p.price;
      }
      const span = Math.max(maxP - minP, maxP * 0.001, 1);
      const xOf = (i) => padX + (i / (points.length - 1)) * plotW;
      const yOf = (val) => padTop + (1 - (val - minP) / span) * plotH;

      const refY = yOf(points[0].price);
      const endVal = selectedIdx !== null && points[selectedIdx] ? points[selectedIdx].price : points[points.length - 1].price;
      const up = endVal >= points[0].price;
      const stroke = up ? "#059669" : "#E11D48";
      const fillTop = up ? "rgba(5, 150, 105, 0.16)" : "rgba(225, 29, 72, 0.16)";
      const fillBot = up ? "rgba(5, 150, 105, 0.0)" : "rgba(225, 29, 72, 0.0)";

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, refY);
      ctx.lineTo(w - padX, refY);
      ctx.stroke();
      ctx.restore();

      const grad = ctx.createLinearGradient(0, padTop, 0, h - padBot);
      grad.addColorStop(0, fillTop);
      grad.addColorStop(1, fillBot);
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(points[0].price));
      for (let i = 1; i < points.length; i++) ctx.lineTo(xOf(i), yOf(points[i].price));
      ctx.lineTo(xOf(points.length - 1), h - padBot);
      ctx.lineTo(xOf(0), h - padBot);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(points[0].price));
      for (let i = 1; i < points.length; i++) ctx.lineTo(xOf(i), yOf(points[i].price));
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();

      if (selectedIdx !== null && points[selectedIdx]) {
        const pt = points[selectedIdx];
        const cx = xOf(selectedIdx);
        const cy = yOf(pt.price);

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(100, 116, 139, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, padTop - 8);
        ctx.lineTo(cx, h - padBot);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = stroke;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        tipEl.textContent = formatCryptoChartTimeWeb(pt.ts, activeDays);
        tipEl.classList.remove("hidden");
        const tipW = tipEl.offsetWidth || 96;
        const left = clamp(cx - tipW / 2, 6, Math.max(6, w - tipW - 6));
        tipEl.style.left = `${left}px`;
      } else {
        tipEl.classList.add("hidden");
      }
    };

    const scrubAtClientX = (clientX) => {
      if (points.length < 2) return;
      const rect = canvas.getBoundingClientRect();
      const frac = clamp((clientX - rect.left - 10) / Math.max(1, rect.width - 20), 0, 1);
      const nextIdx = Math.round(frac * (points.length - 1));
      if (nextIdx !== selectedIdx) {
        selectedIdx = nextIdx;
        updateReadout();
        drawChart();
      }
    };

    let dragging = false;
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      scrubAtClientX(e.clientX);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (dragging || e.pointerType === "mouse") scrubAtClientX(e.clientX);
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    canvas.addEventListener("pointerleave", (e) => {
      if (!dragging && e.pointerType === "mouse") {
        selectedIdx = null;
        updateReadout();
        drawChart();
      }
    });
    liveBtn.addEventListener("click", () => {
      selectedIdx = null;
      updateReadout();
      drawChart();
    });

    const loadRange = async (days) => {
      activeDays = days;
      selectedIdx = null;
      loadingChart = true;
      body.querySelectorAll("[data-cd-days]").forEach((b) => b.classList.toggle("active", Number(b.dataset.cdDays) === days));
      drawChart();
      const loaded = await fetchCryptoChartWeb(coinId, days);
      if (activeDays !== days) return;
      points = loaded;
      loadingChart = false;
      if (hintEl) hintEl.textContent = points.length >= 2 ? "Geser atau sentuh grafik untuk melihat harga & jam tepatnya" : "Grafik offline";
      updateReadout();
      drawChart();
    };

    body.querySelectorAll("[data-cd-days]").forEach((b) => b.addEventListener("click", () => {
      loadRange(Number(b.dataset.cdDays) || 1);
    }));

    loadRange(1);
  }, { wide: true });
}

function openCryptoForm(item = null, presetCoinId = null) {
  const isEdit = !!item;
  const isNc = item
    ? isNonCryptoAssetWeb(item.coinId)
    : (presetCoinId ? isNonCryptoAssetWeb(presetCoinId) : state.investMode === "non_crypto");
  const catalog = window.CatalystCatalog
    ? (isNc ? (window.CatalystCatalog.POPULAR_NON_CRYPTO_CATALOG || []) : window.CatalystCatalog.POPULAR_CRYPTO_CATALOG)
    : [];
  const preset = presetCoinId ? catalog.find((c) => c.coinId === presetCoinId) : null;
  const defaultItem = isNc
    ? { coinId: "gold:xau_gram", symbol: "EMAS", name: "Emas Dunia (per gram)" }
    : { coinId: "bitcoin", symbol: "BTC", name: "Bitcoin" };
  const seed = item || (preset ? { coinId: preset.coinId, symbol: preset.symbol, name: preset.name, quantity: 0, avgBuyPriceIdr: (state.cryptoQuotes[preset.coinId] || {}).priceIdr || 0, catatan: "" } : null);
  const f = {
    id: item ? item.id : uuid(),
    coinId: seed ? seed.coinId : defaultItem.coinId,
    symbol: seed ? seed.symbol : defaultItem.symbol,
    name: seed ? seed.name : defaultItem.name,
  };
  let isCustomMode = false;
  let customCat = "mf";
  let inputByRupiah = false;

  const liveQuote = state.cryptoQuotes[f.coinId];
  const manualMap = loadNonCryptoManualPrices();
  const initBuy = seed && seed.avgBuyPriceIdr > 0 ? seed.avgBuyPriceIdr : (liveQuote ? liveQuote.priceIdr : 0);
  const initCurPrice = (liveQuote && liveQuote.priceIdr > 0) ? liveQuote.priceIdr : (Number(manualMap[f.coinId.toLowerCase()]) || initBuy);
  const unitLbl = () => (window.CatalystCatalog ? window.CatalystCatalog.unitOfAsset(f.coinId, f.symbol) : f.symbol);

  const customCats = [
    { id: "mf", label: "Reksa Dana" },
    { id: "bond", label: "Obligasi/SBN" },
    { id: "gold", label: "Emas" },
    { id: "idx", label: "Saham IDX" },
    { id: "us", label: "Saham AS" },
    { id: "nc", label: "Lainnya" },
  ];

  const html = `
    <form class="adj-form" id="cryptoForm" novalidate>
      ${isNc && !isEdit ? `
      <div class="seg seg-full" id="crSourceSeg" role="tablist">
        <button type="button" class="seg-btn active" data-cr-src="catalog">Pilih Katalog</button>
        <button type="button" class="seg-btn" data-cr-src="custom">+ Aset Kustom</button>
      </div>` : ""}

      <div id="crCatalogWrap" class="inv-soft-field">
        <div class="inv-soft-head"><span class="inv-soft-label">${isNc ? "Instrumen Non-Crypto" : "Koin Crypto"}</span></div>
        <div class="inv-soft-input">
          <select id="crCoin" ${isEdit ? "disabled" : ""}>
            ${catalog.map((c) => `<option value="${esc(c.coinId)}" ${c.coinId === f.coinId ? "selected" : ""}>${esc(c.symbol)} — ${esc(c.name)}</option>`).join("")}
          </select>
        </div>
      </div>

      ${isNc && !isEdit ? `
      <div id="crCustomWrap" class="hidden" style="display:flex;flex-direction:column;gap:11px">
        <div class="inv-chip-row" id="crCustomCatRow">
          ${customCats.map((c) => `<button type="button" class="inv-soft-chip ${c.id === customCat ? "active" : ""}" data-cr-cat="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
        </div>
        <div class="inv-soft-field">
          <div class="inv-soft-head"><span class="inv-soft-label">Nama Instrumen</span></div>
          <div class="inv-soft-input"><input type="text" id="crCustomName" placeholder="Mis. Sucorinvest Money Market" /></div>
        </div>
        <div class="inv-soft-field">
          <div class="inv-soft-head"><span class="inv-soft-label">Kode / Simbol</span></div>
          <div class="inv-soft-input"><input type="text" id="crCustomSym" maxlength="8" placeholder="SMMF / BBTN" /></div>
        </div>
      </div>` : ""}

      <div class="seg seg-full" id="crInputModeSeg">
        <button type="button" class="seg-btn active" data-cr-mode="qty">Jumlah (${esc(unitLbl())})</button>
        <button type="button" class="seg-btn" data-cr-mode="rp">Nominal (Rp)</button>
      </div>

      <div class="adj-hero-field">
        <span class="adj-hero-label" id="crHeroLabel">Jumlah aset dimiliki</span>
        <div class="amount-wrap adj-amount-wrap">
          <span id="crHeroPrefix" class="hidden">Rp</span>
          <input type="text" inputmode="decimal" id="crHeroInput" value="${seed && seed.quantity > 0 ? seed.quantity : ""}" placeholder="0" autocomplete="off" />
          <span id="crHeroSuffix" class="inv-soft-suffix">${esc(unitLbl())}</span>
          <button type="button" class="adj-clear-btn hidden" id="crHeroClear" aria-label="Hapus">×</button>
        </div>
      </div>

      <div class="inv-chip-row hidden" id="crPresetRpRow">
        ${[["100000", "100rb"], ["500000", "500rb"], ["1000000", "1jt"], ["5000000", "5jt"]].map(([v, l]) => `<button type="button" class="inv-soft-chip" data-cr-preset="${v}">${l}</button>`).join("")}
      </div>

      <div class="inv-est-pill hidden" id="crEstPill">
        <span id="crEstLabel">Estimasi total</span>
        <b id="crEstValue">Rp 0</b>
      </div>

      <div class="inv-soft-field">
        <div class="inv-soft-head">
          <span class="inv-soft-label" id="crBuyLabel">Harga beli rata-rata / ${esc(unitLbl())}</span>
          <button type="button" class="inv-soft-link hidden" id="crUseMarketBtn">Pakai pasar</button>
        </div>
        <div class="inv-soft-input">
          <span class="inv-soft-prefix">Rp</span>
          <input type="text" inputmode="numeric" id="crBuy" value="${initBuy > 0 ? esc(formatAmountText(initBuy)) : ""}" placeholder="0" />
        </div>
      </div>

      ${isNc ? `
      <div class="inv-soft-field">
        <div class="inv-soft-head"><span class="inv-soft-label">Harga pasar / NAV saat ini (opsional)</span></div>
        <div class="inv-soft-input">
          <span class="inv-soft-prefix">Rp</span>
          <input type="text" inputmode="numeric" id="crCurPrice" value="${initCurPrice > 0 ? esc(formatAmountText(initCurPrice)) : ""}" placeholder="0" />
        </div>
      </div>` : ""}

      <div class="inv-soft-field">
        <div class="inv-soft-head"><span class="inv-soft-label">Catatan (opsional)</span></div>
        <div class="inv-soft-input">
          <input type="text" id="crNote" maxlength="120" value="${esc(seed ? seed.catatan : "")}" placeholder="${isNc ? "Mis. Bibit, Stockbit, Pegadaian" : "Mis. Indodax, Binance, Cold Wallet"}" />
        </div>
      </div>

      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="crDel"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary adj-submit-btn" id="crSave">${isEdit ? "Simpan Perubahan" : (isNc ? "Simpan Non-Crypto" : "Simpan Aset")}</button>
      </div>
    </form>`;

  openSheet(isEdit ? `Edit ${f.symbol}` : (isNc ? "Tambah Investasi Non-Crypto" : "Tambah Aset Crypto"), html, (body) => {
    const form = body.querySelector("#cryptoForm");
    const coinSel = body.querySelector("#crCoin");
    const catalogWrap = body.querySelector("#crCatalogWrap");
    const customWrap = body.querySelector("#crCustomWrap");
    const heroInput = body.querySelector("#crHeroInput");
    const heroPrefix = body.querySelector("#crHeroPrefix");
    const heroSuffix = body.querySelector("#crHeroSuffix");
    const heroLabel = body.querySelector("#crHeroLabel");
    const heroClear = body.querySelector("#crHeroClear");
    const presetRpRow = body.querySelector("#crPresetRpRow");
    const estPill = body.querySelector("#crEstPill");
    const estLabel = body.querySelector("#crEstLabel");
    const estValue = body.querySelector("#crEstValue");
    const buyInput = body.querySelector("#crBuy");
    const buyLabel = body.querySelector("#crBuyLabel");
    const useMarketBtn = body.querySelector("#crUseMarketBtn");
    const curInput = body.querySelector("#crCurPrice");

    bindAmountInput(buyInput);
    if (curInput) bindAmountInput(curInput);

    const parseQtyVal = (raw) => Number(String(raw || "").trim().replace(/\s+/g, "").replace(",", ".")) || 0;
    const syncUnitUi = () => {
      const u = isCustomMode ? "unit" : unitLbl();
      const modeQtyBtn = body.querySelector('[data-cr-mode="qty"]');
      if (modeQtyBtn) modeQtyBtn.textContent = `Jumlah (${u})`;
      if (heroSuffix) heroSuffix.textContent = u;
      if (buyLabel) buyLabel.textContent = `Harga beli rata-rata / ${u}`;
      const mq = state.cryptoQuotes[f.coinId];
      if (useMarketBtn) useMarketBtn.classList.toggle("hidden", !(mq && mq.priceIdr > 0 && !isCustomMode));
    };

    const updateEstimate = () => {
      const raw = heroInput.value.trim();
      heroClear.classList.toggle("hidden", !raw);
      const buy = readAmount(buyInput);
      const val = inputByRupiah ? readAmount(heroInput) : parseQtyVal(raw);
      if (val > 0 && buy > 0) {
        const u = isCustomMode ? "unit" : unitLbl();
        estPill.classList.remove("hidden");
        if (inputByRupiah) {
          const estQty = val / buy;
          estLabel.textContent = "Estimasi jumlah";
          estValue.textContent = `${Number(estQty.toFixed(6))} ${u}`;
        } else {
          estLabel.textContent = "Estimasi total";
          estValue.textContent = fmtRp(val * buy);
        }
      } else {
        estPill.classList.add("hidden");
      }
    };

    syncUnitUi();
    updateEstimate();

    heroInput.addEventListener("input", () => {
      if (inputByRupiah) {
        const digits = heroInput.value.replace(/[^\d]/g, "");
        heroInput.value = digits ? formatAmountText(Number(digits)) : "";
      }
      updateEstimate();
    });
    buyInput.addEventListener("input", updateEstimate);
    heroClear.addEventListener("click", () => {
      heroInput.value = "";
      updateEstimate();
      heroInput.focus();
    });

    if (useMarketBtn) {
      useMarketBtn.addEventListener("click", () => {
        const q = state.cryptoQuotes[f.coinId];
        if (q && q.priceIdr > 0) {
          buyInput.value = formatAmountText(q.priceIdr);
          updateEstimate();
        }
      });
    }

    body.querySelectorAll("[data-cr-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextRp = btn.dataset.crMode === "rp";
        if (nextRp === inputByRupiah) return;
        inputByRupiah = nextRp;
        body.querySelectorAll("[data-cr-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        heroInput.value = "";
        heroPrefix.classList.toggle("hidden", !inputByRupiah);
        heroSuffix.classList.toggle("hidden", inputByRupiah);
        presetRpRow.classList.toggle("hidden", !inputByRupiah);
        heroLabel.textContent = inputByRupiah ? "Nominal total pembelian (Rp)" : "Jumlah aset dimiliki";
        updateEstimate();
      });
    });

    body.querySelectorAll("[data-cr-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        heroInput.value = formatAmountText(Number(btn.dataset.crPreset) || 0);
        updateEstimate();
      });
    });

    body.querySelectorAll("[data-cr-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        isCustomMode = btn.dataset.crSrc === "custom";
        body.querySelectorAll("[data-cr-src]").forEach((b) => b.classList.toggle("active", b === btn));
        if (catalogWrap) catalogWrap.classList.toggle("hidden", isCustomMode);
        if (customWrap) customWrap.classList.toggle("hidden", !isCustomMode);
        syncUnitUi();
        updateEstimate();
      });
    });

    body.querySelectorAll("[data-cr-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        customCat = btn.dataset.crCat;
        body.querySelectorAll("[data-cr-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    if (coinSel && !isEdit) {
      coinSel.addEventListener("change", () => {
        const meta = catalog.find((c) => c.coinId === coinSel.value);
        if (!meta) return;
        f.coinId = meta.coinId; f.symbol = meta.symbol; f.name = meta.name;
        const q = state.cryptoQuotes[meta.coinId];
        if (q && q.priceIdr > 0) {
          buyInput.value = formatAmountText(q.priceIdr);
          if (curInput) curInput.value = formatAmountText(q.priceIdr);
        }
        syncUnitUi();
        updateEstimate();
      });
    }

    if (isEdit) {
      body.querySelector("#crDel").addEventListener("click", async (e) => {
        const ok = await askConfirm(`Hapus aset ${item.symbol} dari portofolio?`);
        if (!ok) return;
        try {
          await withBusy(e.currentTarget, "Menghapus...", async () => { ensureOnline(); await api.cryptoDelete(item.id); });
          removeById(state.crypto, item.id);
          closeSheet();
          toast("Aset investasi dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      if (isNc && !isEdit && isCustomMode) {
        const cName = String((body.querySelector("#crCustomName") || {}).value || "").trim();
        const cSymRaw = String((body.querySelector("#crCustomSym") || {}).value || "").trim().toUpperCase().replace(/[^A-Z0-9._-]/g, "").slice(0, 8);
        if (!cName && !cSymRaw) return setFormError(form, "Isi nama atau kode instrumen terlebih dahulu.");
        const sym = cSymRaw || cName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || "ASET";
        f.coinId = `${customCat}:${sym.toLowerCase()}`;
        f.symbol = sym;
        f.name = cName || sym;
      }
      const buy = readAmount(buyInput);
      const curP = curInput ? readAmount(curInput) : 0;
      const qty = inputByRupiah ? (buy > 0 ? readAmount(heroInput) / buy : 0) : parseQtyVal(heroInput.value);
      if (!(qty > 0)) return setFormError(form, inputByRupiah ? "Masukkan nominal & harga beli valid." : "Jumlah aset harus lebih dari 0.");
      const record = {
        id: f.id,
        coinId: f.coinId,
        symbol: f.symbol,
        name: f.name,
        quantity: Number(qty.toFixed(8)),
        avgBuyPriceIdr: buy,
        catatan: body.querySelector("#crNote").value.trim(),
        alertHighIdr: item ? item.alertHighIdr : 0,
        alertLowIdr: item ? item.alertLowIdr : 0,
        alertEnabled: item ? item.alertEnabled : false,
      };
      try {
        if (isNc && curP > 0) {
          saveNonCryptoManualPrice(f.coinId, curP);
          if (!state.cryptoQuotes[f.coinId] || state.cryptoQuotes[f.coinId].source === "Manual") {
            state.cryptoQuotes[f.coinId] = {
              coinId: f.coinId, symbol: f.symbol, name: f.name,
              priceIdr: curP, change24hPct: 0, high24hIdr: curP, low24hIdr: curP, source: "Manual",
            };
          }
        }
        await withBusy(body.querySelector("#crSave"), "Menyimpan...", async () => { ensureOnline(); await api.cryptoUpsert(record); });
        upsertById(state.crypto, normalizeCrypto(record));
        closeSheet();
        toast(isNc ? "Aset Non-Crypto tersimpan 📈" : "Aset crypto tersimpan 🪙");
        commitLocal();
        if (isNc && (f.coinId.startsWith("idx:") || f.coinId.startsWith("us:"))) {
          fetchCryptoMarketQuotes({ force: true });
        }
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

function paymentsForDebt(debtId) {
  return state.debtPayments
    .filter((p) => p.debtId === debtId)
    .slice()
    .sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
}

function renderDebts() {
  const tilesEl = document.getElementById("debtSummaryTiles");
  const ctrlEl = document.getElementById("debtControls");
  const listEl = document.getElementById("debtList");
  if (!tilesEl || !ctrlEl || !listEl) return;

  const activeHutang = state.debts.filter((d) => !d.settled && d.tipe === "HUTANG");
  const activePiutang = state.debts.filter((d) => !d.settled && d.tipe === "PIUTANG");
  const sumHutang = activeHutang.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
  const sumPiutang = activePiutang.reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);

  tilesEl.innerHTML = `
    <button type="button" class="debt-tile hutang ${state.debtTab === "HUTANG" ? "active" : ""}" data-debt-tab="HUTANG">
      <div class="lbl">Hutang Saya</div>
      <div class="val">${esc(fmtRp(sumHutang))}</div>
      <div class="sub">${activeHutang.length} belum lunas</div>
    </button>
    <button type="button" class="debt-tile piutang ${state.debtTab === "PIUTANG" ? "active" : ""}" data-debt-tab="PIUTANG">
      <div class="lbl">Hutang Orang ke Kita</div>
      <div class="val">${esc(fmtRp(sumPiutang))}</div>
      <div class="sub">${activePiutang.length} belum lunas</div>
    </button>`;

  ctrlEl.innerHTML = `
    <div class="seg seg-sm">
      <button type="button" class="seg-btn ${state.debtTab === "HUTANG" ? "active" : ""}" data-debt-tab="HUTANG">Hutang Saya</button>
      <button type="button" class="seg-btn ${state.debtTab === "PIUTANG" ? "active" : ""}" data-debt-tab="PIUTANG">Hutang Orang</button>
    </div>
    <div class="chips" style="margin:0;padding:0">
      ${[["ALL", "Semua"], ["ACTIVE", "Belum Lunas"], ["SETTLED", "Lunas"]].map(([k, lbl]) => `
        <button type="button" class="chip ${state.debtFilter === k ? "active" : ""}" data-debt-filter="${k}">${lbl}</button>
      `).join("")}
    </div>`;

  const shown = state.debts
    .filter((d) => d.tipe === state.debtTab)
    .filter((d) => state.debtFilter === "ALL" ? true : state.debtFilter === "ACTIVE" ? !d.settled : d.settled)
    .slice()
    .sort((a, b) => Number(a.settled) - Number(b.settled) || String(b.tanggal || "").localeCompare(String(a.tanggal || "")));

  if (shown.length === 0) {
    listEl.innerHTML = emptyState("🤝", state.debtTab === "HUTANG" ? "Belum ada catatan hutang kamu." : "Belum ada catatan hutang orang ke kamu.");
    return;
  }

  listEl.innerHTML = shown.map((d) => {
    const isH = d.tipe === "HUTANG";
    const rem = Math.max(0, d.amount - d.paidAmount);
    const pct = d.amount > 0 ? clamp((d.paidAmount / d.amount) * 100, 0, 100) : 0;
    const overdue = !d.settled && !!d.dueDate && d.dueDate < todayIso();
    const payments = paymentsForDebt(d.id);
    const latest = payments[0] || null;
    const accent = d.settled || !isH ? "#047857" : "#E11D48";
    const badgeCls = d.settled ? "badge-ok" : overdue ? "badge-bad" : d.paidAmount > 0 ? "badge-warn" : "badge-muted";
    const badgeLbl = d.settled ? "Lunas" : overdue ? "Jatuh tempo lewat" : d.paidAmount > 0 ? `Dicicil ${Math.round(pct)}%` : "Belum lunas";

    return `
      <div class="debt-card">
        <div class="debt-head">
          <span class="emo" style="background:${d.settled || !isH ? "var(--income-soft)" : "var(--expense-soft)"};color:${accent}" aria-hidden="true">👤</span>
          <div class="debt-meta">
            <div><b>${esc(d.personName)}</b><span class="badge ${badgeCls}">${badgeLbl}</span></div>
            <small>${esc(dateLabel(d.tanggal, true))}${d.dueDate ? " · Tempo " + esc(dateLabel(d.dueDate, true)) : ""}</small>
          </div>
          <button class="icon-btn icon-btn-sm" type="button" data-debt-edit="${esc(d.id)}" aria-label="Edit ${esc(d.personName)}" title="Edit"><svg class="ico"><use href="#i-edit"/></svg></button>
          <button class="icon-btn icon-btn-sm" type="button" data-debt-del="${esc(d.id)}" style="color:var(--expense)" aria-label="Hapus ${esc(d.personName)}" title="Hapus"><svg class="ico"><use href="#i-trash"/></svg></button>
        </div>
        <div class="debt-amt-row">
          <div>
            <div style="font-size:11.5px;color:var(--muted);font-weight:700">${d.settled ? "Total" : (isH ? "Sisa hutang" : "Sisa piutang")}</div>
            <div class="big" style="color:${accent}">${esc(fmtRp(d.settled ? d.amount : rem))}</div>
          </div>
          ${d.paidAmount > 0 && !d.settled ? `<div style="font-size:11.5px;color:var(--muted);font-weight:700">Terbayar ${esc(fmtRp(d.paidAmount))} / ${esc(fmtRp(d.amount))}</div>` : ""}
        </div>
        ${d.paidAmount > 0 || d.settled ? `<div class="bar"><span style="width:${pct.toFixed(1)}%;background:${d.settled ? "#10B981" : accent}"></span></div>` : ""}
        ${latest ? `<div style="margin-top:6px;font-size:11.5px;color:var(--muted);font-weight:700">${payments.length}x cicilan · Terakhir ${esc(dateLabel(latest.tanggal, true))} (${esc(fmtRp(latest.amount))})</div>` : ""}
        ${d.catatan ? `<div style="margin-top:6px;font-size:12px;color:var(--muted);font-weight:600">${esc(d.catatan)}</div>` : ""}
        <div class="debt-actions">
          <button class="btn btn-ghost" type="button" data-debt-history="${esc(d.id)}">🕒 Riwayat${payments.length ? ` (${payments.length})` : ""}</button>
          ${!d.settled ? `<button class="btn btn-primary" type="button" data-debt-pay="${esc(d.id)}" style="${isH ? "background:#E11D48" : "background:#047857"}">${isH ? "Bayar / Cicil" : "Terima Cicilan"}</button>` : ""}
        </div>
      </div>`;
  }).join("");
}

async function deleteDebtWithConfirm(debt, btn, { closeAfter = false, form = null } = {}) {
  if (!debt) return;
  const ok = await askConfirm(`Hapus catatan dengan "${debt.personName}" beserta riwayat cicilannya?`);
  if (!ok) return;
  const id = String(debt.id ?? "").trim();
  try {
    await withBusy(btn, closeAfter ? "Menghapus..." : "...", async () => { ensureOnline(); await api.debtDelete(id); });
    removeById(state.debts, id);
    state.debtPayments = state.debtPayments.filter((p) => String(p.debtId ?? "").trim() !== id);
    if (closeAfter) closeSheet();
    toast("Catatan dihapus 🗑️");
    commitLocal();
  } catch (err) {
    if (form) setFormError(form, err.message);
    else toast(err.message, "error");
  }
}

function openDebtForm(debt = null, defaultType = "HUTANG") {
  const isEdit = !!debt;
  const f = {
    id: debt ? debt.id : uuid(),
    tipe: debt ? debt.tipe : defaultType,
    akun: debt ? debt.akun : "Tunai",
    recordInitialTx: false,
  };
  const html = `
    <form class="form" id="debtForm" novalidate>
      <div class="type-toggle">
        <button type="button" class="type-btn out ${f.tipe === "HUTANG" ? "active" : ""}" data-dtipe="HUTANG">🔴 Hutang Saya</button>
        <button type="button" class="type-btn in ${f.tipe === "PIUTANG" ? "active" : ""}" data-dtipe="PIUTANG">🟢 Hutang Orang</button>
      </div>
      <label class="field"><span class="field-label" id="dPersonLbl">${f.tipe === "HUTANG" ? "Pinjam dari siapa?" : "Siapa yang berhutang?"}</span>
        <input id="dPerson" maxlength="60" placeholder="Nama orang / pihak" value="${esc(debt ? debt.personName : "")}" required /></label>
      ${amountFieldHtml("dAmount", debt ? debt.amount : 0)}
      <div class="row-2">
        <label class="field"><span class="field-label">Tanggal</span><input type="date" id="dDate" value="${esc(debt ? debt.tanggal : todayIso())}" required /></label>
        <label class="field"><span class="field-label">Jatuh tempo (opsional)</span><input type="date" id="dDue" value="${esc(debt ? debt.dueDate : "")}" /></label>
      </div>
      <div class="field"><span class="field-label">Akun</span>${pickGroup("dAkun", accountItems(), f.akun)}</div>
      <label class="field"><span class="field-label">Catatan (opsional)</span><input id="dNote" maxlength="160" placeholder="opsional" value="${esc(debt ? debt.catatan : "")}" /></label>
      ${!isEdit ? `
        <div class="switch-row">
          <div class="switch-text">
            <div class="switch-title">Catat ke transaksi &amp; saldo akun</div>
            <div class="switch-sub" id="dTxHint">${f.tipe === "HUTANG" ? "Menambah saldo akun (Pemasukan)." : "Mengurangi saldo akun (Pengeluaran)."}</div>
          </div>
          <label class="switch"><input type="checkbox" id="dRecordInit" /><span class="track"></span></label>
        </div>` : ""}
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="dDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="dSave">${isEdit ? "Simpan perubahan" : "Simpan 🤝"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Ubah Catatan Hutang" : "Catat Hutang / Piutang 🤝", html, (body) => {
    const form = body.querySelector("#debtForm");
    const amountEl = body.querySelector("#dAmount");
    bindAmountInput(amountEl);
    bindPickGroup(body, "dAkun", (v) => { f.akun = v; });

    body.querySelectorAll("[data-dtipe]").forEach((b) => b.addEventListener("click", () => {
      f.tipe = b.dataset.dtipe;
      body.querySelectorAll("[data-dtipe]").forEach((x) => x.classList.toggle("active", x === b));
      body.querySelector("#dPersonLbl").textContent = f.tipe === "HUTANG" ? "Pinjam dari siapa?" : "Siapa yang berhutang?";
      const hint = body.querySelector("#dTxHint");
      if (hint) hint.textContent = f.tipe === "HUTANG" ? "Menambah saldo akun (Pemasukan)." : "Mengurangi saldo akun (Pengeluaran).";
    }));

    if (isEdit) {
      body.querySelector("#dDelete").addEventListener("click", (e) => {
        const btn = e.currentTarget;
        return deleteDebtWithConfirm(debt, btn, { closeAfter: true, form });
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const person = body.querySelector("#dPerson").value.trim();
      const amt = readAmount(amountEl);
      const tanggal = body.querySelector("#dDate").value || todayIso();
      const dueDate = body.querySelector("#dDue").value || "";
      const catatan = body.querySelector("#dNote").value.trim();
      if (!person) return setFormError(form, "Nama pihak wajib diisi");
      if (!(amt > 0)) return setFormError(form, "Jumlah harus lebih dari 0");
      if (isEdit && amt < debt.paidAmount) return setFormError(form, `Tidak boleh kurang dari yang sudah dibayar (${fmtRpRaw(debt.paidAmount)})`);

      const paidAmount = isEdit ? debt.paidAmount : 0;
      const entity = {
        id: f.id,
        tipe: f.tipe,
        personName: person,
        amount: amt,
        paidAmount,
        tanggal,
        dueDate,
        akun: f.akun || "Tunai",
        catatan,
        settled: paidAmount >= amt - 0.01,
      };
      const recordInit = !isEdit && !!body.querySelector("#dRecordInit")?.checked;
      try {
        await withBusy(body.querySelector("#dSave"), "Menyimpan...", async () => {
          ensureOnline();
          await api.debtUpsert(entity);
          if (recordInit) {
            const isH = entity.tipe === "HUTANG";
            const tx = {
              id: uuid(),
              tanggal: entity.tanggal,
              jam: nowHms(),
              tipe: isH ? "Pemasukan" : "Pengeluaran",
              kategori: isH ? "Hutang" : "Piutang",
              akun: entity.akun,
              merchant: isH ? `Pinjam dari ${entity.personName}` : `Pinjamkan ke ${entity.personName}`,
              deskripsi: entity.catatan || (isH ? "Terima pinjaman" : "Pemberian pinjaman"),
              jumlah: entity.amount,
              sumber: `debt:${entity.id}`,
            };
            await api.saveTx(tx);
            upsertById(state.transactions, normalizeTx(tx));
          }
        });
        upsertById(state.debts, normalizeDebt(entity));
        state.debtTab = entity.tipe;
        closeSheet();
        toast("Catatan tersimpan 🤝");
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

function openPayDebtForm(debt) {
  const isH = debt.tipe === "HUTANG";
  const rem = Math.max(0, debt.amount - debt.paidAmount);
  if (rem <= 0) return toast("Hutang ini sudah lunas!");
  const remLong = Math.max(1, Math.round(rem));
  const f = { akun: debt.akun || "Tunai" };
  const quick = [
    ...(Math.floor(remLong / 4) >= 1 && Math.floor(remLong / 4) < remLong ? [["25%", Math.floor(remLong / 4)]] : []),
    ...(Math.floor(remLong / 2) >= 1 && Math.floor(remLong / 2) < remLong ? [["50%", Math.floor(remLong / 2)]] : []),
    ["Lunas", remLong],
  ];

  const html = `
    <form class="form" id="dpForm" novalidate>
      <div class="form-note">💡 <span>Sisa saat ini: <b>${esc(fmtRpRaw(rem))}</b></span></div>
      ${amountFieldHtml("dpAmount", remLong, "Nominal cicilan / bayar")}
      <div class="quick-chips">
        ${quick.map(([lbl, val]) => `<button type="button" class="quick-chip" data-quick-amt="${val}">${lbl}</button>`).join("")}
      </div>
      <div id="dpAfterHint" style="font-size:12px;font-weight:700;color:var(--muted);margin:-4px 0 12px">Status setelah ini: Lunas</div>
      <label class="field"><span class="field-label">Tanggal pembayaran</span><input type="date" id="dpDate" value="${todayIso()}" required /></label>
      <div class="field"><span class="field-label">${isH ? "Bayar pakai akun" : "Masuk ke akun"}</span>${pickGroup("dpAkun", accountItems(), f.akun)}</div>
      <label class="field"><span class="field-label">Catatan cicilan (opsional)</span><input id="dpNote" maxlength="140" placeholder="Mis. Cicilan ke-1, via transfer" /></label>
      <div class="switch-row">
        <div class="switch-text">
          <div class="switch-title">Catat ke transaksi &amp; saldo akun</div>
          <div class="switch-sub" id="dpSaldoHint">${isH ? `Saldo ${esc(f.akun)} berkurang otomatis.` : `Saldo ${esc(f.akun)} bertambah otomatis.`}</div>
        </div>
        <label class="switch"><input type="checkbox" id="dpRecordTx" checked /><span class="track"></span></label>
      </div>
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="dpSave">${isH ? "Catat Cicilan" : "Catat Terima"}</button>
      </div>
    </form>`;

  openSheet(isH ? `Bayar / Cicil ke ${debt.personName}` : `Terima Cicilan dari ${debt.personName}`, html, (body) => {
    const form = body.querySelector("#dpForm");
    const amtInput = body.querySelector("#dpAmount");
    const afterHint = body.querySelector("#dpAfterHint");
    bindAmountInput(amtInput);

    const updateAfter = () => {
      const v = readAmount(amtInput);
      const after = Math.max(0, rem - v);
      afterHint.textContent = v > 0
        ? (after < 1 ? "Status setelah ini: Lunas ✅" : `Sisa setelah cicilan ini: ${fmtRpRaw(after)}`)
        : `Sisa saat ini: ${fmtRpRaw(rem)}`;
    };
    amtInput.addEventListener("input", updateAfter);
    body.querySelectorAll("[data-quick-amt]").forEach((b) => b.addEventListener("click", () => {
      amtInput.value = formatAmountText(Number(b.dataset.quickAmt));
      updateAfter();
    }));
    bindPickGroup(body, "dpAkun", (v) => {
      f.akun = v;
      body.querySelector("#dpSaldoHint").textContent = isH ? `Saldo ${v} berkurang otomatis.` : `Saldo ${v} bertambah otomatis.`;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const payAmt = readAmount(amtInput);
      const payDate = body.querySelector("#dpDate").value || todayIso();
      const note = body.querySelector("#dpNote").value.trim();
      const recordTx = !!body.querySelector("#dpRecordTx").checked;
      if (!(payAmt > 0)) return setFormError(form, "Nominal harus lebih dari 0");
      if (payAmt > rem + 0.01) return setFormError(form, `Melebihi sisa (${fmtRpRaw(rem)})`);

      const effective = Math.min(payAmt, rem);
      const newPaid = Math.min(debt.amount, debt.paidAmount + effective);
      const isNowSettled = newPaid >= debt.amount - 0.01;
      const payTime = nowHms();
      const payNote = note || (isNowSettled ? `Pelunasan ${isH ? "Hutang Saya" : "Hutang Orang"}` : `Cicilan ${isH ? "Hutang Saya" : "Hutang Orang"}`);

      const updatedDebt = { ...debt, paidAmount: isNowSettled ? debt.amount : newPaid, settled: isNowSettled };
      const linkedTxId = recordTx ? uuid() : null;
      const payment = {
        id: uuid(),
        debtId: debt.id,
        tipe: debt.tipe,
        personName: debt.personName,
        amount: effective,
        tanggal: payDate,
        jam: payTime.slice(0, 5),
        akun: f.akun || "Tunai",
        catatan: payNote,
        linkedTxId,
      };
      const tx = recordTx ? {
        id: linkedTxId,
        tanggal: payDate,
        jam: payTime,
        tipe: isH ? "Pengeluaran" : "Pemasukan",
        kategori: isH ? "Hutang" : "Piutang",
        akun: f.akun || "Tunai",
        merchant: isH ? `Bayar hutang ke ${debt.personName}` : `Terima piutang dari ${debt.personName}`,
        deskripsi: payNote,
        jumlah: effective,
        sumber: `debt:${debt.id}`,
      } : null;

      try {
        await withBusy(body.querySelector("#dpSave"), "Menyimpan...", async () => {
          ensureOnline();
          await api.debtUpsert(updatedDebt);
          await api.debtPaymentUpsert(payment);
          if (tx) await api.saveTx(tx);
        });
        upsertById(state.debts, normalizeDebt(updatedDebt));
        upsertById(state.debtPayments, normalizeDebtPayment(payment));
        if (tx) upsertById(state.transactions, normalizeTx(tx));
        closeSheet();
        toast(isNowSettled ? "Hutang lunas! 🎉" : "Cicilan tercatat ✅");
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

function openDebtHistorySheet(debtId) {
  const draw = (body) => {
    const debt = state.debts.find((d) => d.id === debtId);
    if (!debt) return closeSheet();
    const isH = debt.tipe === "HUTANG";
    const rem = Math.max(0, debt.amount - debt.paidAmount);
    const pct = debt.amount > 0 ? clamp((debt.paidAmount / debt.amount) * 100, 0, 100) : 0;
    const payments = paymentsForDebt(debt.id);
    const accent = debt.settled || !isH ? "#047857" : "#E11D48";

    body.innerHTML = `
      <div class="card" style="background:var(--surface-2);margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <b>${esc(debt.personName)}</b>
          <span class="badge ${debt.settled ? "badge-ok" : "badge-warn"}">${debt.settled ? "Lunas" : `Dicicil ${Math.round(pct)}%`}</span>
        </div>
        <div class="summary3" style="margin-bottom:8px">
          <div class="sum-card"><div class="lbl">Total</div><div class="val">${esc(fmtRp(debt.amount))}</div></div>
          <div class="sum-card"><div class="lbl">Terbayar</div><div class="val amt-in">${esc(fmtRp(debt.paidAmount))}</div></div>
          <div class="sum-card"><div class="lbl">Sisa</div><div class="val" style="color:${accent}">${esc(fmtRp(rem))}</div></div>
        </div>
        <div class="bar"><span style="width:${pct.toFixed(1)}%;background:${debt.settled ? "#10B981" : accent}"></span></div>
      </div>
      <div style="font-size:13px;font-weight:800;margin-bottom:8px">Daftar Pembayaran (${payments.length})</div>
      ${payments.length === 0
        ? `<div class="empty">${debt.paidAmount > 0 ? `Sudah dibayar ${esc(fmtRpRaw(debt.paidAmount))} sebelumnya.` : "Belum ada riwayat cicilan / pembayaran."}</div>`
        : payments.map((p, idx) => `
          <div class="debt-hist-item">
            <span class="debt-hist-idx" style="background:${isH ? "var(--expense-soft)" : "var(--income-soft)"};color:${accent}">#${payments.length - idx}</span>
            <div style="flex:1;min-width:0">
              <div style="font-weight:900;font-size:14px">${esc(fmtRp(p.amount))} <span style="font-weight:700;color:var(--muted);font-size:12px">· ${esc(p.akun)}</span></div>
              <div style="font-size:11.5px;color:var(--muted);font-weight:600">${esc(dateLabel(p.tanggal, true))}${p.jam ? " · " + esc(p.jam.slice(0, 5)) : ""}</div>
              ${p.catatan ? `<div style="font-size:12px;color:var(--muted);margin-top:2px">${esc(p.catatan)}</div>` : ""}
              ${p.linkedTxId ? `<div style="font-size:11px;color:var(--income);font-weight:700;margin-top:2px">✓ Tercatat di transaksi &amp; saldo</div>` : ""}
            </div>
            <button class="icon-btn icon-btn-sm" type="button" data-del-payment="${esc(p.id)}" aria-label="Hapus cicilan"><svg class="ico"><use href="#i-trash"/></svg></button>
          </div>`).join("")}
      ${!debt.settled ? `
        <div class="form-actions" style="margin-top:12px">
          <button class="btn btn-primary" type="button" id="dhAddBtn">${isH ? "Tambah Cicilan / Bayar" : "Catat Cicilan Diterima"}</button>
        </div>` : ""}`;

    const addBtn = body.querySelector("#dhAddBtn");
    if (addBtn) addBtn.addEventListener("click", () => openPayDebtForm(debt));
    body.querySelectorAll("[data-del-payment]").forEach((b) => b.addEventListener("click", async () => {
      const p = payments.find((x) => x.id === b.dataset.delPayment);
      if (!p) return;
      const ok = await askConfirm(`Hapus pembayaran ${fmtRpRaw(p.amount)} pada ${dateLabel(p.tanggal, true)}?${p.linkedTxId ? ` Transaksi di akun ${p.akun} juga akan dihapus.` : ""}`);
      if (!ok) return;
      try {
        await withBusy(b, "...", async () => {
          ensureOnline();
          await api.debtPaymentDelete(p.id);
          if (p.linkedTxId) {
            await safe(() => api.deleteTx(p.linkedTxId), null);
            removeById(state.transactions, p.linkedTxId);
          }
          const newPaid = Math.max(0, debt.paidAmount - p.amount);
          const cleanPaid = newPaid < 0.01 ? 0 : newPaid;
          const updatedDebt = { ...debt, paidAmount: cleanPaid, settled: debt.amount > 0 && cleanPaid >= debt.amount - 0.01 };
          await api.debtUpsert(updatedDebt);
          upsertById(state.debts, normalizeDebt(updatedDebt));
          removeById(state.debtPayments, p.id);
        });
        toast("Riwayat pembayaran dihapus 🗑️");
        draw(body);
        commitLocal();
      } catch (err) { toast(err.message, "error"); }
    }));
  };
  openSheet("Riwayat Cicilan 🕒", "<div></div>", draw);
}

function budgetBadge(v) {
  if (v.status === "off") return `<span class="badge badge-muted">Nonaktif</span>`;
  if (v.status === "over") return `<span class="badge badge-bad">Terlewati ${esc(fmtRp(-v.sisa))}</span>`;
  if (v.status === "warn") return `<span class="badge badge-warn">Hampir habis</span>`;
  return `<span class="badge badge-ok">Sisa ${esc(fmtRp(v.sisa))}</span>`;
}
const STATUS_COLOR = { ok: "#10B981", warn: "#F59E0B", over: "#F43F5E", off: "#B9A3B4" };

function renderBudgets() {
  document.getElementById("budgetMonthLabel").textContent = monthLabel(state.budgetMonth);
  const el = document.getElementById("budgetList");
  const views = state.budgets.filter((b) => b.bulan === state.budgetMonth).map(budgetView).sort((a, b) => b.pct - a.pct);
  el.innerHTML = views.length === 0
    ? emptyState("🧮", `Belum ada budget untuk ${monthLabel(state.budgetMonth)}.`)
    : views.map((v) => {
      const cs = categoryStyle(v.b.kategori);
      return `
        <button class="prog-item" type="button" data-budget="${esc(v.b.id)}">
          <div class="prog-top">
            <span class="emo" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(v.b.kategori, 18)}</span>
            <span class="prog-name">${esc(v.b.kategori)}</span>
            <span class="prog-pct" style="color:${STATUS_COLOR[v.status]}">${Math.round(v.pct)}%</span>
          </div>
          <div class="bar"><span style="width:${clamp(v.pct, 0, 100).toFixed(1)}%;background:${STATUS_COLOR[v.status]}"></span></div>
          <div class="prog-sub"><span>${esc(fmtRp(v.spent))} / ${esc(fmtRp(v.limit))}</span>${budgetBadge(v)}</div>
        </button>`;
    }).join("");

  const prevMonth = addMonths(state.budgetMonth, -1);
  const copyable = copyableBudgets(prevMonth, state.budgetMonth);
  document.getElementById("budgetCopy").innerHTML = copyable.length > 0
    ? `<div class="copy-box"><span>📋 Ada ${copyable.length} budget di ${esc(monthLabel(prevMonth))} yang belum ada di bulan ini.</span>
        <button class="btn btn-soft btn-sm" type="button" data-action="copy-budgets"><svg class="ico"><use href="#i-copy"/></svg>Salin</button></div>`
    : "";
}

function copyableBudgets(fromYm, toYm) {
  const existing = state.budgets.filter((b) => b.bulan === toYm);
  return state.budgets.filter((b) => b.bulan === fromYm && b.enabled !== false &&
    !existing.some((e) => sameText(e.kategori, b.kategori)));
}

const GOAL_STATUS = {
  done: { cls: "badge-ok", label: "Tercapai 🎉" },
  ontrack: { cls: "badge-ok", label: "On-track" },
  behind: { cls: "badge-warn", label: "Behind" },
  manual: { cls: "badge-info", label: "Manual" },
  overdue: { cls: "badge-bad", label: "Deadline lewat" },
};

function renderGoals() {
  const el = document.getElementById("goalList");
  const goals = state.goals.slice().sort((a, b) => (a.enabled === false) - (b.enabled === false) || String(a.deadline || "9999").localeCompare(String(b.deadline || "9999")));
  if (goals.length === 0) {
    el.innerHTML = emptyState("🎯", "Belum ada goal. Yuk mulai menabung untuk impianmu!");
    return;
  }
  el.innerHTML = goals.map((g) => {
    const v = goalView(g);
    const st = GOAL_STATUS[v.status];
    const color = v.status === "done" ? "#10B981" : "linear-gradient(90deg,#EC4899,#A04FD6)";
    const meta = [
      `<span class="badge ${st.cls}">${st.label}</span>`,
      g.deadline ? `<span class="badge badge-muted">⏰ ${esc(dateLabel(g.deadline, true))}</span>` : "",
      v.status === "behind" ? `<span class="badge badge-warn">butuh +${esc(fmtRp(v.required - Number(g.monthlyAllocation || 0)))}/bln</span>` : "",
      v.months > 0 && v.remaining > 0 && v.status !== "overdue" ? `<span class="badge badge-muted">${esc(fmtRp(v.required))}/bln × ${v.months} bln</span>` : "",
      g.autoDebit && Number(g.monthlyAllocation) > 0 ? `<span class="badge badge-info">🔄 Auto ${esc(fmtRp(g.monthlyAllocation))}/bln dari ${esc(g.sourceAkun || "Tunai")}</span>` : "",
      g.enabled === false ? `<span class="badge badge-muted">Nonaktif</span>` : "",
    ].filter(Boolean).join("");
    return `
      <div class="goal-card ${g.enabled === false ? "disabled" : ""}">
        <div class="goal-head">
          <span class="emo" aria-hidden="true">${v.status === "done" ? "🏆" : "🎯"}</span>
          <div class="goal-title"><b>${esc(g.name)}</b><span>Akun: ${esc(g.goalAkun || "-")}</span></div>
          <button class="icon-btn icon-btn-sm" type="button" data-goal-edit="${esc(g.id)}" aria-label="Ubah goal ${esc(g.name)}"><svg class="ico"><use href="#i-edit"/></svg></button>
        </div>
        <div class="bar"><span style="width:${clamp(v.pct, 0, 100).toFixed(1)}%;background:${color}"></span></div>
        <div class="goal-nums"><span><span class="big">${esc(fmtRp(v.saldo))}</span> / ${esc(fmtRp(v.target))}</span><span>${v.pct.toFixed(1)}%</span></div>
        <div class="goal-meta">${meta}</div>
        <div class="goal-actions">
          <button class="btn btn-primary btn-sm" type="button" data-goal-tabung="${esc(g.id)}" ${g.enabled === false ? "disabled" : ""}>${JAR_ICON}Tabung</button>
        </div>
      </div>`;
  }).join("");
}

function renderRecurring() {
  const el = document.getElementById("recurringList");
  const rules = state.recurring.slice().sort((a, b) => (a.enabled === false) - (b.enabled === false) || String(upcomingRun(a) || "9999").localeCompare(String(upcomingRun(b) || "9999")));
  if (rules.length === 0) {
    el.innerHTML = emptyState("🔁", "Belum ada transaksi berulang. Cocok untuk gaji, langganan, dan tagihan.");
    return;
  }
  el.innerHTML = rules.map((r) => {
    const inc = sameText(r.tipe, "Pemasukan");
    const cs = categoryStyle(r.kategori);
    const next = upcomingRun(r);
    return `
      <div class="rec-item ${r.enabled === false ? "disabled" : ""}">
        <span class="tx-ico" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(r.kategori, 20)}</span>
        <div class="rec-main" data-recurring="${esc(r.id)}" role="button" tabindex="0" aria-label="Ubah ${esc(r.merchant || r.kategori)}">
          <div class="rec-title">${esc(r.merchant || r.kategori || "Transaksi berulang")}</div>
          <div class="rec-sub">${esc(describeSchedule(r))} · ${esc(r.akun || "Tunai")}</div>
          <div class="rec-sub">${r.enabled === false ? "⏸️ Dijeda" : next ? "Berikutnya: " + esc(dateLabel(next, true)) : "Selesai"}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
          <span class="rec-amt ${inc ? "amt-in" : "amt-out"}">${inc ? "+" : "−"} ${esc(fmtRp(r.jumlah))}</span>
          <label class="switch" title="${r.enabled === false ? "Aktifkan" : "Jeda"}">
            <input type="checkbox" data-recurring-toggle="${esc(r.id)}" ${r.enabled === false ? "" : "checked"} aria-label="Aktif: ${esc(r.merchant || r.kategori)}" />
            <span class="track"></span>
          </label>
        </div>
      </div>`;
  }).join("");
}

// ---------------- Amplop Resepsi, Kasih Kado & Mode Resepsi ----------------
function applyReceptionModeUi() {
  const on = !!state.businessMode;
  document.body.dataset.business = on ? "1" : "0";
  document.body.dataset.reception = "0";
  const sideAddLabel = document.getElementById("sideAddLabel");
  if (sideAddLabel) sideAddLabel.textContent = on ? "Catat Transaksi Bisnis" : "Catat Transaksi";
  document.querySelectorAll(".side-link").forEach((b) => {
    const t = b.dataset.tab;
    if (t === "business") {
      b.classList.toggle("hidden", !on);
    } else if (t === "settings") {
      b.classList.remove("hidden");
    } else {
      b.classList.toggle("hidden", on);
    }
  });
  const quick = document.getElementById("sideQuickGroup");
  if (quick) quick.classList.toggle("hidden", on);
  document.querySelectorAll(".bottom-nav .nav-tab").forEach((b) => {
    const t = b.dataset.tab;
    if (t === "business") b.classList.toggle("hidden", !on);
    else if (t === "home" || t === "stats" || t === "money") b.classList.toggle("hidden", on);
  });
  const modePill = document.getElementById("settingsModePill");
  if (modePill) modePill.dataset.active = on ? "business" : "finance";
  document.querySelectorAll("[data-mode-pill]").forEach((b) => {
    const active = (b.dataset.modePill === "business") === on;
    b.classList.toggle("active", active);
  });
  const settingsSub = document.getElementById("settingsSub");
  if (settingsSub) settingsSub.textContent = on ? "Mode Bisnis aktif — Atur link sheet (Gabung / Custom)." : "Atur tampilan & koneksi web.";
  const fab = document.getElementById("fabAdd");
  if (fab) fab.setAttribute("aria-label", on ? "Catat transaksi bisnis" : "Tambah transaksi");
}

const BIZ_TYPES = [
  { code: "PENJUALAN", label: "Penjualan / Omzet", shortLabel: "Penjualan", sub: "Pemasukan jualan produk/jasa", sign: 1, cls: "sale", ico: "📈" },
  { code: "BIAYA", label: "Biaya / HPP", shortLabel: "Biaya", sub: "Bahan baku, operasional, gaji", sign: -1, cls: "cost", ico: "📉" },
  { code: "MODAL", label: "Modal Masuk", shortLabel: "Modal", sub: "Modal awal atau tambah modal", sign: 1, cls: "cap", ico: "🏦" },
  { code: "PRIVE", label: "Tarik Prive", shortLabel: "Prive", sub: "Pengambilan pribadi / bagi hasil", sign: -1, cls: "draw", ico: "💼" },
];

const BIZ_CATEGORIES = {
  PENJUALAN: ["Penjualan Produk", "Penjualan Jasa", "Komisi / Fee", "Pendapatan Lain"],
  BIAYA: ["Bahan Baku / HPP", "Operasional", "Gaji / Upah", "Sewa & Listrik", "Iklan & Marketing", "Ongkir & Packing", "Biaya Admin", "Biaya Lain"],
  MODAL: ["Modal Awal", "Tambah Modal"],
  PRIVE: ["Tarik Prive", "Bagi Hasil"],
};

const BIZ_CASH_ACCOUNTS = ["Kas Tunai Toko", "QRIS Usaha", "Rekening Usaha", "Saldo Marketplace"];

function bizTypeMeta(code) {
  return BIZ_TYPES.find((t) => t.code === code) || BIZ_TYPES[1];
}

function isHppCategory(cat) {
  const s = String(cat || "").trim().toLowerCase();
  return s.includes("hpp") || s.includes("bahan baku") || s.includes("kulakan") || s.includes("modal barang");
}

function computeBusinessSummary(ym) {
  const all = state.businessTransactions || [];
  const monthItems = all.filter((t) => ymOf(t.tanggal) === ym);
  const prevYm = addMonths(ym, -1);
  const prevItems = all.filter((t) => ymOf(t.tanggal) === prevYm);

  let omzet = 0, hpp = 0, biayaOp = 0, modal = 0, prive = 0, salesCount = 0, expenseCount = 0;
  const revMap = new Map();
  const expMap = new Map();

  monthItems.forEach((t) => {
    const amt = Math.max(0, Number(t.jumlah) || 0);
    const cat = String(t.kategori || "").trim() || (BIZ_CATEGORIES[t.jenis] ? BIZ_CATEGORIES[t.jenis][0] : "Lainnya");
    if (t.jenis === "PENJUALAN") {
      omzet += amt;
      salesCount++;
      const cur = revMap.get(cat) || { amount: 0, count: 0 };
      revMap.set(cat, { amount: cur.amount + amt, count: cur.count + 1 });
    } else if (t.jenis === "BIAYA") {
      if (isHppCategory(cat)) hpp += amt;
      else biayaOp += amt;
      expenseCount++;
      const cur = expMap.get(cat) || { amount: 0, count: 0 };
      expMap.set(cat, { amount: cur.amount + amt, count: cur.count + 1 });
    } else if (t.jenis === "MODAL") {
      modal += amt;
    } else if (t.jenis === "PRIVE") {
      prive += amt;
    }
  });

  const totalBiaya = hpp + biayaOp;
  const labaKotor = omzet - hpp;
  const labaBersih = omzet - totalBiaya;
  const marginPct = omzet > 0 ? (labaBersih / omzet) * 100 : 0;
  const arusKasBulanIni = labaBersih + modal - prive;

  let prevOmzet = 0, prevBiaya = 0;
  prevItems.forEach((t) => {
    const amt = Math.max(0, Number(t.jumlah) || 0);
    if (t.jenis === "PENJUALAN") prevOmzet += amt;
    else if (t.jenis === "BIAYA") prevBiaya += amt;
  });
  const prevLabaBersih = prevOmzet - prevBiaya;

  const cashMap = new Map();
  BIZ_CASH_ACCOUNTS.forEach((a) => cashMap.set(a, { akunKas: a, balance: 0, txCount: 0 }));
  all.forEach((t) => {
    const acc = String(t.akunKas || BIZ_CASH_ACCOUNTS[0]).trim() || BIZ_CASH_ACCOUNTS[0];
    const meta = bizTypeMeta(t.jenis);
    const cur = cashMap.get(acc) || { akunKas: acc, balance: 0, txCount: 0 };
    cur.balance += Math.max(0, Number(t.jumlah) || 0) * meta.sign;
    cur.txCount += 1;
    cashMap.set(acc, cur);
  });
  const cashBalances = [...cashMap.values()].sort((a, b) => (b.txCount > 0 ? 1 : 0) - (a.txCount > 0 ? 1 : 0) || Math.abs(b.balance) - Math.abs(a.balance));
  const totalSaldoKas = cashBalances.reduce((s, c) => s + c.balance, 0);

  const revenueByCategory = [...revMap.entries()]
    .map(([name, v]) => ({ name, amount: v.amount, count: v.count, share: omzet > 0 ? v.amount / omzet : 0 }))
    .sort((a, b) => b.amount - a.amount);
  const expenseByCategory = [...expMap.entries()]
    .map(([name, v]) => ({ name, amount: v.amount, count: v.count, share: totalBiaya > 0 ? v.amount / totalBiaya : 0 }))
    .sort((a, b) => b.amount - a.amount);

  return {
    ym,
    monthLabel: monthLabel(ym),
    monthItems,
    omzet,
    hpp,
    labaKotor,
    biayaOperasional: biayaOp,
    totalBiaya,
    labaBersih,
    marginPct,
    modalMasuk: modal,
    tarikPrive: prive,
    arusKasBulanIni,
    totalSaldoKas,
    txCount: monthItems.length,
    salesCount,
    expenseCount,
    prevOmzet,
    prevTotalBiaya: prevBiaya,
    prevLabaBersih,
    revenueByCategory,
    expenseByCategory,
    cashBalances,
  };
}

function allBizCashAccounts() {
  const seen = new Map();
  [...BIZ_CASH_ACCOUNTS, ...(state.businessTransactions || []).map((t) => t.akunKas)].forEach((a) => {
    const clean = String(a || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
  });
  return [...seen.values()];
}

function renderBusiness() {
  const conn = state.bizCfg && state.bizCfg.url
    ? "Custom · Sheet Bisnis"
    : (state.url && !isLocalMode() ? "Utama · Gabung Sheet" : "Mode Lokal");
  const labelEl = document.getElementById("bizConnLabel");
  if (labelEl) labelEl.textContent = conn;

  const sum = computeBusinessSummary(state.bizMonth);
  const mLbl = document.getElementById("bizMonthLabel");
  if (mLbl) mLbl.textContent = sum.monthLabel;
  const mTitle = document.getElementById("bizMonthTitle");
  if (mTitle) mTitle.textContent = `Laba Bersih · ${sum.monthLabel}`;
  const netEl = document.getElementById("bizNetProfit");
  if (netEl) netEl.textContent = fmtRp(sum.labaBersih);
  const marginEl = document.getElementById("bizMarginSub");
  if (marginEl) {
    if (sum.omzet > 0 || sum.totalBiaya > 0) {
      marginEl.textContent = state.hide
        ? `Margin ••% · ${sum.txCount} transaksi`
        : `Margin laba ${sum.marginPct.toFixed(1).replace(".", ",")}% · ${sum.txCount} transaksi bulan ini`;
      marginEl.className = "biz-margin-pill " + (sum.labaBersih > 0 ? "pos" : sum.labaBersih < 0 ? "neg" : "");
    } else {
      marginEl.textContent = "";
      marginEl.className = "biz-margin-pill";
    }
  }
  const revEl = document.getElementById("bizRevenue");
  if (revEl) revEl.textContent = fmtRp(sum.omzet);
  const expEl = document.getElementById("bizExpense");
  if (expEl) expEl.textContent = fmtRp(sum.totalBiaya);
  const revSub = document.getElementById("bizRevSub");
  if (revSub) revSub.textContent = formatMomDelta(sum.omzet, sum.prevOmzet).text;
  const expSub = document.getElementById("bizExpSub");
  if (expSub) expSub.textContent = formatMomDelta(sum.totalBiaya, sum.prevTotalBiaya).text;

  document.querySelectorAll("[data-biz-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.bizTab === state.bizTab);
  });

  const body = document.getElementById("businessBody");
  if (!body) return;

  if (state.bizTab === "tx") {
    const q = String(state.bizSearch || "").trim().toLowerCase();
    const filtered = sum.monthItems
      .filter((t) => {
        if (state.bizFilterType !== "ALL" && t.jenis !== state.bizFilterType) return false;
        if (!q) return true;
        return [t.kategori, t.deskripsi, t.pihak, t.akunKas].some((s) => String(s || "").toLowerCase().includes(q));
      })
      .sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));

    const cashStripHtml = `
      <div class="block-head" style="margin-bottom:8px">
        <h2>Saldo Kas Usaha</h2>
        <button class="btn btn-soft btn-sm" type="button" data-action="add-biz-tx"><svg class="ico"><use href="#i-plus"/></svg>Catat</button>
      </div>
      <div class="biz-cash-strip">
        <div class="biz-cash-card total">
          <small>Total Kas Usaha</small>
          <b class="${!state.hide && sum.totalSaldoKas < 0 ? "amt-out" : ""}">${esc(fmtRp(sum.totalSaldoKas))}</b>
        </div>
        ${sum.cashBalances.map((c) => `
          <div class="biz-cash-card">
            <small>${esc(c.akunKas)}</small>
            <b class="${!state.hide && c.balance < 0 ? "amt-out" : ""}">${esc(fmtRp(c.balance))}</b>
          </div>`).join("")}
      </div>`;

    const filterHtml = `
      <div class="env-search-row" style="margin-bottom:10px">
        <label class="search-wrap" style="margin:0;flex:1">
          <svg class="ico"><use href="#i-search"/></svg>
          <input type="search" id="bizSearchInput" class="search" placeholder="Cari penjualan, biaya, pelanggan, atau kas..." value="${esc(state.bizSearch)}" />
        </label>
      </div>
      <div class="chips" style="margin-bottom:12px">
        ${[["ALL", "Semua"], ...BIZ_TYPES.map((t) => [t.code, t.shortLabel])].map(([code, lbl]) => `
          <button type="button" class="chip ${state.bizFilterType === code ? "active" : ""}" data-biz-filter="${code}">${esc(lbl)}</button>
        `).join("")}
      </div>`;

    let listHtml = "";
    if (filtered.length === 0) {
      const hasFilter = state.bizFilterType !== "ALL" || !!q;
      listHtml = `
        <section class="card" style="text-align:center;padding:24px 16px">
          <div style="font-size:30px;margin-bottom:6px">💼</div>
          <b style="display:block;font-size:14.5px;margin-bottom:4px">${hasFilter ? "Tidak ada transaksi yang cocok" : `Belum ada transaksi bisnis di ${esc(sum.monthLabel)}`}</b>
          <p class="card-sub" style="margin-bottom:14px">${hasFilter ? "Ubah kata kunci pencarian atau pilih filter jenis lainnya." : "Catat penjualan, biaya/HPP, modal, atau tarik prive. Laporan laba rugi terhitung otomatis."}</p>
          ${hasFilter ? "" : `<button class="btn btn-primary btn-sm" type="button" data-action="add-biz-tx">+ Catat Transaksi Pertama</button>`}
        </section>`;
    } else {
      const byDate = new Map();
      filtered.forEach((t) => {
        if (!byDate.has(t.tanggal)) byDate.set(t.tanggal, []);
        byDate.get(t.tanggal).push(t);
      });
      listHtml = [...byDate.entries()].map(([tgl, rows]) => `
        <div class="block-head" style="margin:10px 2px 6px">
          <span style="font-size:12px;font-weight:800;color:var(--muted)">${esc(dateLabel(tgl, true))}</span>
          <span style="font-size:11.5px;font-weight:700;color:var(--muted)">${rows.length} transaksi</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${rows.map((t) => {
            const m = bizTypeMeta(t.jenis);
            const title = t.deskripsi || t.kategori || m.label;
            const metaParts = [
              t.kategori && !sameText(t.kategori, title) ? t.kategori : "",
              t.pihak,
              t.akunKas,
              (t.jam || "").slice(0, 5),
            ].filter(Boolean).join(" · ");
            const sign = m.sign > 0 ? "+" : "-";
            return `
              <button type="button" class="biz-tx-row" data-biz-tx="${esc(t.id)}">
                <span class="biz-tx-ico ${m.cls}" aria-hidden="true">${m.ico}</span>
                <span class="biz-tx-meta">
                  <b>${esc(title)}</b>
                  <small>${esc(metaParts || m.label)}</small>
                </span>
                <span class="biz-tx-amt ${m.cls}">${state.hide ? "••••" : `${sign} ${esc(fmtRpRaw(t.jumlah))}`}</span>
              </button>`;
          }).join("")}
        </div>`).join("");
    }

    body.innerHTML = cashStripHtml + filterHtml + listHtml;
    const inp = body.querySelector("#bizSearchInput");
    if (inp) {
      inp.addEventListener("input", () => {
        state.bizSearch = inp.value;
        const pos = inp.selectionStart;
        renderBusiness();
        const nextInp = document.getElementById("bizSearchInput");
        if (nextInp) {
          nextInp.focus();
          if (pos !== null) try { nextInp.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ }
        }
      });
    }
    return;
  }

  // Tab Laporan Laba Rugi
  const profitDelta = sum.labaBersih - sum.prevLabaBersih;
  const hasPrev = sum.prevOmzet > 0 || sum.prevTotalBiaya > 0;
  const renderBars = (title, list, cls) => {
    if (!list.length) return "";
    return `
      <section class="card" style="margin-top:14px">
        <div class="card-head"><h2>${esc(title)}</h2></div>
        ${list.map((r) => `
          <div class="biz-bar-row">
            <div class="biz-bar-head">
              <span>${esc(r.name)} (${r.count}x)</span>
              <span>${state.hide ? "••••" : `${esc(fmtRpRaw(r.amount))} · ${Math.round(r.share * 100)}%`}</span>
            </div>
            <div class="biz-bar-track"><div class="biz-bar-fill ${cls}" style="width:${Math.max(2, Math.round(r.share * 100))}%"></div></div>
          </div>`).join("")}
      </section>`;
  };

  body.innerHTML = `
    <section class="card">
      <div class="card-head">
        <div>
          <h2>Laporan Laba Rugi</h2>
          <p class="card-sub">${esc(sum.monthLabel)}</p>
        </div>
        <span class="set-pill-badge ${sum.labaBersih >= 0 ? "active" : ""}">Margin ${state.hide ? "••%" : `${sum.marginPct.toFixed(1).replace(".", ",")}%`}</span>
      </div>
      <div class="biz-pnl-row"><span>Omzet Penjualan (${sum.salesCount}x)</span><b class="amt-in">${esc(fmtRp(sum.omzet))}</b></div>
      <div class="biz-pnl-row sub"><span>(−) Bahan Baku / HPP</span><b class="amt-out">${esc(fmtRp(-sum.hpp))}</b></div>
      <div class="biz-pnl-row"><span><b>= Laba Kotor</b></span><b>${esc(fmtRp(sum.labaKotor))}</b></div>
      <div class="biz-pnl-row sub"><span>(−) Biaya Operasional</span><b class="amt-out">${esc(fmtRp(-sum.biayaOperasional))}</b></div>
      <div class="biz-pnl-row total">
        <span>Laba Bersih Bulan Ini</span>
        <b class="${sum.labaBersih >= 0 ? "amt-in" : "amt-out"}">${esc(fmtRp(sum.labaBersih))}</b>
      </div>
      ${hasPrev ? `<p class="card-sub" style="margin-top:8px;font-weight:700;color:${profitDelta >= 0 ? "var(--income)" : "var(--expense)"}">
        ${state.hide ? "Perbandingan bulan lalu: ••••" : `vs Bulan Lalu (${fmtRpRaw(sum.prevLabaBersih)}): ${profitDelta >= 0 ? "+" : "-"}${fmtRpRaw(Math.abs(profitDelta))}`}
      </p>` : ""}
    </section>

    <section class="card" style="margin-top:14px">
      <div class="card-head"><h2>Arus Kas &amp; Ekuitas</h2></div>
      <div class="biz-pnl-row"><span>Laba Bersih Operasional</span><b>${esc(fmtRp(sum.labaBersih))}</b></div>
      <div class="biz-pnl-row sub"><span>(+) Modal Masuk</span><b style="color:#4F46E5">${esc(fmtRp(sum.modalMasuk))}</b></div>
      <div class="biz-pnl-row sub"><span>(−) Tarik Prive / Bagi Hasil</span><b style="color:#B45309">${esc(fmtRp(-sum.tarikPrive))}</b></div>
      <div class="biz-pnl-row total"><span>Arus Kas Bersih Bulan Ini</span><b>${esc(fmtRp(sum.arusKasBulanIni))}</b></div>
      <div class="biz-pnl-row" style="padding-top:6px"><span><b>Total Saldo Kas Usaha Saat Ini</b></span><b style="color:var(--primary)">${esc(fmtRp(sum.totalSaldoKas))}</b></div>
    </section>

    ${renderBars("Sumber Omzet per Kategori", sum.revenueByCategory, "sale")}
    ${renderBars("Komposisi Biaya per Kategori", sum.expenseByCategory, "cost")}

    <section class="card" style="margin-top:14px">
      <div class="card-head stats-card-head-wrap">
        <div>
          <h2>Ekspor Laporan Laba Rugi</h2>
          <p class="card-sub">Unduh rekap laba rugi &amp; transaksi usaha ${esc(sum.monthLabel)}</p>
        </div>
        <div class="stats-export-btns">
          <button class="btn btn-soft btn-sm" type="button" data-biz-export="xlsx">📗 Excel</button>
          <button class="btn btn-soft btn-sm" type="button" data-biz-export="csv">📊 CSV</button>
          <button class="btn btn-primary btn-sm" type="button" data-biz-export="pdf">📄 Unduh PDF</button>
        </div>
      </div>
    </section>`;
}

function openBusinessLinkConfigSheet() {
  const customBiz = !!(state.bizCfg && state.bizCfg.url && state.bizCfg.secret);
  const local = isLocalMode();
  let useSep = state.bizLinkChoiceCustom !== undefined ? state.bizLinkChoiceCustom : customBiz;
  const draw = (body) => {
    body.innerHTML = `
      <label class="switch-row" style="cursor:pointer;gap:10px">
        <input type="radio" name="bizPopupMode" value="same" ${!useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
        <div class="switch-text">
          <div class="switch-title">${local ? "Simpan Lokal (Browser Ini)" : "Utama · Gabung Sheet Keuangan"}</div>
          <div class="switch-sub">${local ? "Data bisnis tersimpan di browser ini." : "Satu Google Sheet dengan tab <b>TransaksiBisnis</b> terpisah otomatis."}</div>
        </div>
      </label>
      <label class="switch-row" style="cursor:pointer;gap:10px">
        <input type="radio" name="bizPopupMode" value="diff" ${useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
        <div class="switch-text">
          <div class="switch-title">Custom · Spreadsheet Khusus Bisnis</div>
          <div class="switch-sub">Gunakan Apps Script &amp; Google Sheet terpisah khusus usaha.</div>
        </div>
      </label>
      ${useSep ? `
        <form class="form" id="bizInlineCfg" style="margin-top:10px" novalidate>
          <div class="setup-quick-row" style="margin-bottom:8px">
            <button type="button" class="btn btn-soft btn-sm" data-action="copy-code-gs">📋 Salin Code.gs</button>
            <a class="btn btn-ghost btn-sm" href="https://sheets.new" target="_blank" rel="noopener noreferrer">🌐 Sheets Baru</a>
          </div>
          <label class="field"><span class="field-label">URL Web App Khusus Bisnis</span>
            <input type="url" id="bizUrl" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(state.bizCfg ? state.bizCfg.url : "")}" /></label>
          <label class="field"><span class="field-label">Secret Bisnis (min. 8 karakter)</span>
            <div class="setup-secret-wrap">
              <input type="text" id="bizSecret" placeholder="secret bisnis" value="${esc(state.bizCfg ? state.bizCfg.secret : "")}" />
              <button type="button" class="setup-eye-btn" data-action="gen-biz-secret" title="Acak secret">🎲</button>
            </div>
          </label>
          <div class="form-error" id="bizCfgErr" role="alert"></div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary btn-block">Hubungkan &amp; Simpan</button>
          </div>
        </form>` : ""}`;
    body.querySelectorAll('input[name="bizPopupMode"]').forEach((r) => {
      r.addEventListener("change", () => {
        useSep = r.value === "diff";
        state.bizLinkChoiceCustom = useSep;
        if (!useSep && state.bizCfg) {
          state.bizCfg = null;
          localStorage.removeItem(LS_BUSINESS_CFG);
          toast("Beralih ke koneksi Utama ✓");
          renderBusiness();
          loadAll({ silent: true });
        }
        draw(body);
      });
    });
  };
  openSheet("Koneksi Workspace Bisnis", "<div></div>", draw);
}

function openBusinessTxForm(existing = null) {
  const isEdit = !!(existing && existing.id);
  let jenis = existing ? existing.jenis : "PENJUALAN";
  let kategori = existing ? existing.kategori : BIZ_CATEGORIES[jenis][0];
  let akunKas = existing ? existing.akunKas : BIZ_CASH_ACCOUNTS[0];
  const initDigits = existing && Number(existing.jumlah) > 0
    ? String(Math.round(Number(existing.jumlah))).replace(/\B(?=(\d{3})+(?!\d))/g, ".")
    : "";
  const nowDt = new Date();
  const initTanggal = existing && existing.tanggal ? existing.tanggal : todayIso();
  const initJam = existing && existing.jam ? existing.jam.slice(0, 5) : `${pad2(nowDt.getHours())}:${pad2(nowDt.getMinutes())}`;

  const renderForm = (body) => {
    const curAmt = body.querySelector("#bizAmt")?.value ?? initDigits;
    const curDesc = body.querySelector("#bizDesc")?.value ?? (existing ? existing.deskripsi : "");
    const curParty = body.querySelector("#bizParty")?.value ?? (existing ? existing.pihak : "");
    const curDate = body.querySelector("#bizDate")?.value ?? initTanggal;
    const curTime = body.querySelector("#bizTime")?.value ?? initJam;
    const cats = BIZ_CATEGORIES[jenis] || BIZ_CATEGORIES.BIAYA;
    const accs = allBizCashAccounts();

    body.innerHTML = `
      <form class="form" id="bizTxForm" novalidate>
        <div class="biz-type-grid">
          ${BIZ_TYPES.map((t) => `
            <button type="button" class="biz-type-btn ${jenis === t.code ? "active" : ""}" data-biz-pick-type="${t.code}">
              <b>${t.ico} ${esc(t.shortLabel)}</b>
              <small>${esc(t.sub)}</small>
            </button>`).join("")}
        </div>
        <div class="adj-hero-field" style="margin-bottom:12px">
          <span class="adj-hero-label">Nominal (${esc(bizTypeMeta(jenis).label)})</span>
          <div class="amount-wrap adj-amount-wrap">
            <span>Rp</span>
            <input type="text" inputmode="numeric" id="bizAmt" value="${esc(curAmt)}" placeholder="0" autocomplete="off" />
          </div>
        </div>
        <div class="field">
          <span class="field-label">Kategori</span>
          <div class="chips">${cats.map((c) => `<button type="button" class="chip ${sameText(kategori, c) ? "active" : ""}" data-biz-pick-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        </div>
        <div class="field">
          <span class="field-label">Akun Kas Usaha</span>
          <div class="chips">${accs.map((a) => `<button type="button" class="chip ${sameText(akunKas, a) ? "active" : ""}" data-biz-pick-acc="${esc(a)}">${esc(a)}</button>`).join("")}</div>
        </div>
        <label class="field">
          <span class="field-label">Catatan / Item</span>
          <input type="text" id="bizDesc" value="${esc(curDesc)}" placeholder="Mis. 5 pcs Kopi Susu / Belanja bahan baku" />
        </label>
        <label class="field">
          <span class="field-label">${jenis === "PENJUALAN" ? "Pelanggan (opsional)" : jenis === "BIAYA" ? "Supplier / Vendor (opsional)" : "Pihak (opsional)"}</span>
          <input type="text" id="bizParty" value="${esc(curParty)}" placeholder="Nama pelanggan / supplier" />
        </label>
        <div class="row-2">
          <label class="field"><span class="field-label">Tanggal</span><input type="date" id="bizDate" value="${esc(curDate)}" /></label>
          <label class="field"><span class="field-label">Jam</span><input type="time" id="bizTime" value="${esc(curTime)}" /></label>
        </div>
        <div class="form-error" id="bizFormErr" role="alert"></div>
        <button type="submit" class="btn btn-primary btn-block adj-submit-btn" id="bizSaveBtn">${isEdit ? "Simpan Perubahan" : `Simpan ${bizTypeMeta(jenis).shortLabel}`}</button>
      </form>`;

    const amtEl = body.querySelector("#bizAmt");
    amtEl.addEventListener("input", () => { amtEl.value = formatResetBalDigits(amtEl.value); });
    body.querySelectorAll("[data-biz-pick-type]").forEach((b) => b.addEventListener("click", () => {
      const next = b.dataset.bizPickType;
      if (jenis !== next) {
        jenis = next;
        kategori = (BIZ_CATEGORIES[jenis] || ["Lainnya"])[0];
        renderForm(body);
      }
    }));
    body.querySelectorAll("[data-biz-pick-cat]").forEach((b) => b.addEventListener("click", () => {
      kategori = b.dataset.bizPickCat;
      body.querySelectorAll("[data-biz-pick-cat]").forEach((x) => x.classList.toggle("active", sameText(x.dataset.bizPickCat, kategori)));
    }));
    body.querySelectorAll("[data-biz-pick-acc]").forEach((b) => b.addEventListener("click", () => {
      akunKas = b.dataset.bizPickAcc;
      body.querySelectorAll("[data-biz-pick-acc]").forEach((x) => x.classList.toggle("active", sameText(x.dataset.bizPickAcc, akunKas)));
    }));
    body.querySelector("#bizTxForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const amount = parseResetBalDigits(amtEl.value);
      const errEl = body.querySelector("#bizFormErr");
      if (errEl) errEl.textContent = "";
      if (amount <= 0) {
        if (errEl) errEl.textContent = "Nominal harus lebih dari Rp 0.";
        return;
      }
      const record = normalizeBusinessTx({
        id: isEdit ? existing.id : uuid(),
        tanggal: body.querySelector("#bizDate").value || todayIso(),
        jam: body.querySelector("#bizTime").value || initJam,
        jenis,
        kategori,
        deskripsi: body.querySelector("#bizDesc").value || "",
        pihak: body.querySelector("#bizParty").value || "",
        jumlah: amount,
        akunKas,
        sumber: existing ? existing.sumber : "manual",
      });
      const btn = body.querySelector("#bizSaveBtn");
      try {
        await withBusy(btn, "Menyimpan...", async () => {
          await api.businessUpsert(record);
        });
        upsertById(state.businessTransactions, record);
        state.bizMonth = ymOf(record.tanggal);
        closeSheet();
        toast(isEdit ? "Transaksi bisnis diperbarui ✓" : `${bizTypeMeta(jenis).shortLabel} tercatat ✓`);
        commitLocal();
      } catch (err) {
        if (errEl) errEl.textContent = (err && err.message) || "Gagal menyimpan transaksi bisnis.";
      }
    });
  };

  openSheet(isEdit ? "Edit Transaksi Bisnis" : "Catat Transaksi Bisnis", "<div></div>", renderForm);
}

function openBusinessTxDetail(id) {
  const tx = (state.businessTransactions || []).find((x) => x.id === id);
  if (!tx) return;
  const m = bizTypeMeta(tx.jenis);
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px">
      <div style="font-size:12px;font-weight:800;color:var(--primary)">${m.ico} ${esc(m.label)}</div>
      <div style="font-size:26px;font-weight:900">${esc(fmtRp(tx.jumlah))}</div>
      <div class="biz-pnl-row"><span>Kategori</span><b>${esc(tx.kategori)}</b></div>
      <div class="biz-pnl-row"><span>Akun Kas Usaha</span><b>${esc(tx.akunKas)}</b></div>
      <div class="biz-pnl-row"><span>Tanggal</span><b>${esc(longDateLabel(tx.tanggal))} ${esc((tx.jam || "").slice(0, 5))}</b></div>
      ${tx.pihak ? `<div class="biz-pnl-row"><span>Pihak</span><b>${esc(tx.pihak)}</b></div>` : ""}
      ${tx.deskripsi ? `<div class="biz-pnl-row"><span>Catatan</span><b>${esc(tx.deskripsi)}</b></div>` : ""}
      <div class="form-actions" style="margin-top:8px">
        <button type="button" class="btn btn-danger" id="bizDetDel" style="flex:1">Hapus</button>
        <button type="button" class="btn btn-primary" id="bizDetEdit" style="flex:1">Edit</button>
      </div>
    </div>`;
  openSheet("Detail Transaksi Bisnis", html, (body) => {
    body.querySelector("#bizDetEdit").addEventListener("click", () => openBusinessTxForm(tx));
    body.querySelector("#bizDetDel").addEventListener("click", async () => {
      const ok = await askConfirm(`Hapus ${m.shortLabel} (${tx.kategori}) sebesar ${fmtRpRaw(tx.jumlah)}?`, { yes: "Hapus", emoji: "🗑️" });
      if (!ok) return;
      try {
        await api.businessDelete(tx.id);
        state.businessTransactions = state.businessTransactions.filter((x) => x.id !== tx.id);
        closeSheet();
        toast("Transaksi bisnis dihapus");
        commitLocal();
      } catch (err) {
        toast((err && err.message) || "Gagal menghapus transaksi.", "error");
      }
    });
  });
}

function downloadBusinessCsv() {
  const sum = computeBusinessSummary(state.bizMonth);
  const lines = [
    ["Laporan Laba Rugi Bisnis", sum.monthLabel],
    ["Omzet Penjualan", Math.round(sum.omzet)],
    ["Bahan Baku / HPP", Math.round(sum.hpp)],
    ["Laba Kotor", Math.round(sum.labaKotor)],
    ["Biaya Operasional", Math.round(sum.biayaOperasional)],
    ["Total Biaya Usaha", Math.round(sum.totalBiaya)],
    ["Laba Bersih", Math.round(sum.labaBersih)],
    ["Margin Laba (%)", `${sum.marginPct.toFixed(1)}%`],
    ["Modal Masuk", Math.round(sum.modalMasuk)],
    ["Tarik Prive", Math.round(sum.tarikPrive)],
    ["Arus Kas Bersih Bulan Ini", Math.round(sum.arusKasBulanIni)],
    ["Total Saldo Kas Usaha", Math.round(sum.totalSaldoKas)],
    [],
    ["Saldo Kas Usaha per Akun"],
    ...sum.cashBalances.map((c) => [c.akunKas, Math.round(c.balance)]),
    [],
    ["Tanggal", "Jam", "Jenis", "Kategori", "Deskripsi", "Pihak", "Akun Kas", "Jumlah"],
    ...sum.monthItems
      .slice()
      .sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || "")))
      .map((t) => [t.tanggal, (t.jam || "").slice(0, 5), bizTypeMeta(t.jenis).label, t.kategori, t.deskripsi, t.pihak, t.akunKas, Math.round(t.jumlah)]),
  ];
  const csv = lines.map((row) => row.map(csvCell).join(";")).join("\n");
  downloadBlob(`laporan-bisnis-${sum.ym}.csv`, "\ufeff" + csv, "text/csv;charset=utf-8");
  toast("Laporan Bisnis CSV diunduh 📊");
}

function downloadBusinessXlsx() {
  const sum = computeBusinessSummary(state.bizMonth);
  if (!window.CatalystExport) return downloadBusinessCsv();
  const ok = window.CatalystExport.downloadMultiSheetXlsx(`catalyst-bisnis-${sum.ym}.xlsx`, [
    {
      name: "Laba Rugi",
      rows: [
        ["CATALYST MODE BISNIS · LAPORAN LABA RUGI", sum.monthLabel],
        [],
        ["Struktur Laba Rugi", "Jumlah (Rp)"],
        ["Pendapatan / Omzet Penjualan", Math.round(sum.omzet)],
        ["(-) Bahan Baku / HPP", Math.round(sum.hpp)],
        ["= Laba Kotor", Math.round(sum.labaKotor)],
        ["(-) Biaya Operasional", Math.round(sum.biayaOperasional)],
        ["= Laba Bersih", Math.round(sum.labaBersih)],
        ["Margin Laba (%)", `${sum.marginPct.toFixed(1)}%`],
        [],
        ["Arus Kas & Kas Usaha", "Jumlah (Rp)"],
        ["(+) Modal Masuk", Math.round(sum.modalMasuk)],
        ["(-) Tarik Prive", Math.round(sum.tarikPrive)],
        ["= Arus Kas Bersih Bulan Ini", Math.round(sum.arusKasBulanIni)],
        ["Total Saldo Kas Usaha", Math.round(sum.totalSaldoKas)],
      ],
    },
    {
      name: "Transaksi Bisnis",
      rows: [
        ["Tanggal", "Jam", "Jenis", "Kategori", "Deskripsi", "Pihak", "Akun Kas", "Jumlah (Rp)"],
        ...sum.monthItems
          .slice()
          .sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")))
          .map((t) => {
            const m = bizTypeMeta(t.jenis);
            return [t.tanggal, (t.jam || "").slice(0, 5), m.label, t.kategori, t.deskripsi, t.pihak, t.akunKas, Math.round((t.jumlah || 0) * m.sign)];
          }),
      ],
    },
    {
      name: "Kas Usaha",
      rows: [
        ["Akun Kas Usaha", "Saldo Akhir (Rp)"],
        ...sum.cashBalances.map((c) => [c.akunKas, Math.round(c.balance)]),
      ],
    },
  ]);
  if (!ok) {
    toast("Library Excel belum termuat, mengunduh CSV sebagai alternatif.", "info");
    return downloadBusinessCsv();
  }
  toast("Laporan Bisnis Excel (.xlsx) diunduh 📗");
}

function downloadBusinessPdf(opts) {
  if (!window.CatalystExport || !window.jspdf || !window.jspdf.jsPDF) {
    toast("Library PDF belum termuat. Coba lagi saat online.", "error");
    return;
  }
  const sum = computeBusinessSummary(state.bizMonth);
  const resolved = { ...loadExportOpts(), ...(opts || {}), paletteId: state.palette };
  window.CatalystExport.downloadBusinessPdf(sum, bizTypeMeta, resolved);
  toast("Laporan Bisnis PDF diunduh 📄");
}

function openReceptionLinkConfigSheet() {
  const customEnv = !!(state.envCfg && state.envCfg.url && state.envCfg.secret);
  const local = isLocalMode();
  let useSep = state.envLinkChoiceCustom !== undefined ? state.envLinkChoiceCustom : customEnv;
  const draw = (body) => {
    body.innerHTML = `
      <label class="switch-row" style="cursor:pointer;gap:10px">
        <input type="radio" name="envPopupMode" value="same" ${!useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
        <div class="switch-text">
          <div class="switch-title">${local ? "Simpan Lokal (Browser Ini)" : "Gabungkan dengan Keuangan Utama"}</div>
          <div class="switch-sub">${local ? "Data amplop &amp; kado tersimpan di browser ini." : "Tab <b>AmplopResepsi</b> &amp; <b>KadoDiberikan</b> terpisah otomatis."}</div>
        </div>
      </label>
      <label class="switch-row" style="cursor:pointer;gap:10px">
        <input type="radio" name="envPopupMode" value="diff" ${useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
        <div class="switch-text">
          <div class="switch-title">Custom Spreadsheet Khusus Resepsi</div>
          <div class="switch-sub">Gunakan URL Apps Script &amp; Google Sheet terpisah.</div>
        </div>
      </label>
      ${useSep ? `
        <form class="form" id="recInlineCfg" style="margin-top:10px" novalidate>
          <div class="setup-quick-row" style="margin-bottom:8px">
            <button type="button" class="btn btn-soft btn-sm" data-action="copy-code-gs">📋 Salin Code.gs</button>
            <a class="btn btn-ghost btn-sm" href="https://sheets.new" target="_blank" rel="noopener noreferrer">🌐 Sheets Baru</a>
          </div>
          <label class="field"><span class="field-label">URL Web App Khusus Resepsi</span>
            <input type="url" id="recUrl" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(state.envCfg ? state.envCfg.url : "")}" /></label>
          <label class="field"><span class="field-label">Secret Resepsi (min. 8 karakter)</span>
            <div class="setup-secret-wrap">
              <input type="text" id="recSecret" placeholder="secret resepsi" value="${esc(state.envCfg ? state.envCfg.secret : "")}" />
              <button type="button" class="setup-eye-btn" data-action="gen-rec-secret" title="Acak secret">🎲</button>
            </div>
          </label>
          <div class="form-error" id="recCfgErr" role="alert"></div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary btn-block">Hubungkan &amp; Simpan</button>
          </div>
        </form>` : ""}`;
    body.querySelectorAll('input[name="envPopupMode"]').forEach((r) => {
      r.addEventListener("change", () => {
        useSep = r.value === "diff";
        state.envLinkChoiceCustom = useSep;
        if (!useSep && state.envCfg) {
          state.envCfg = null;
          localStorage.removeItem(LS_ENVELOPE_CFG);
          toast("Kembali memakai link keuangan utama");
          loadAll();
        }
        draw(body);
      });
    });
  };
  openSheet("Link Spreadsheet Amplop Resepsi", "<div></div>", draw);
}

function fmtCompactDate(iso) {
  const p = parseIso(iso);
  if (!p) return iso || "";
  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${pad2(p.d)} ${shortMonths[p.m - 1] || p.m} ${String(p.y).slice(-2)}`;
}

function sortAndGroupReception(list, sort, nameOf, addrOf, dateOf, amtOf) {
  if (!list.length) return [];
  if (sort === "newest") {
    return [{ header: null, items: list.slice().sort((a, b) => dateOf(b).localeCompare(dateOf(a))) }];
  }
  if (sort === "amount") {
    return [{ header: null, items: list.slice().sort((a, b) => amtOf(b) - amtOf(a)) }];
  }
  if (sort === "name") {
    const sorted = list.slice().sort((a, b) => nameOf(a).localeCompare(nameOf(b), "id"));
    const map = new Map();
    sorted.forEach((x) => {
      const ch = nameOf(x).trim().charAt(0).toUpperCase();
      const key = /^[A-Z]$/.test(ch) ? ch : "#";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(x);
    });
    return [...map.entries()].map(([header, items]) => ({
      header,
      count: items.length,
      total: items.reduce((a, x) => a + amtOf(x), 0),
      items,
    }));
  }
  // Per Alamat
  const map = new Map();
  list.forEach((x) => {
    const raw = (addrOf(x) || "").trim();
    const key = raw ? raw.toLowerCase() : "__empty__";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(x);
  });
  return [...map.entries()]
    .sort((a, b) => {
      if (a[0] === "__empty__") return 1;
      if (b[0] === "__empty__") return -1;
      return a[0].localeCompare(b[0], "id");
    })
    .map(([k, items]) => ({
      header: k === "__empty__" ? "📍 Tanpa Alamat" : "📍 " + addrOf(items[0]).trim(),
      count: items.length,
      total: items.reduce((a, x) => a + amtOf(x), 0),
      items: items.slice().sort((a, b) => nameOf(a).localeCompare(nameOf(b), "id")),
    }));
}

function renderMoneyEnvelopeSummary() {
  const el = document.getElementById("moneyEnvelopeSummary");
  if (!el) return;
  const total = state.envelopes.reduce((a, x) => a + x.amount, 0);
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div>
        <div style="font-size:12px;color:var(--muted);font-weight:700">Amplop Masuk · Kasih Kado</div>
        <div style="font-size:20px;font-weight:900;color:var(--income)">${esc(fmtRp(total))}</div>
      </div>
      <span class="badge badge-ok">👥 ${state.envelopes.length} masuk · 🎁 ${state.gifts.length} kado</span>
    </div>`;
}

function renderEnvelopes() {
  const isGiftTab = state.envTab === "out";
  const allList = isGiftTab ? state.gifts : state.envelopes;
  const total = allList.reduce((a, x) => a + x.amount, 0);
  const repliedCount = allList.filter((x) => (isGiftTab ? x.isReply : x.replied)).length;
  const custom = !!(state.envCfg && state.envCfg.url && state.envCfg.secret);

  const titleEl = document.getElementById("envModeTitle");
  if (titleEl) titleEl.textContent = "💌 Amplop & Kado";
  const totalLabelEl = document.getElementById("envTotalLabel");
  if (totalLabelEl) totalLabelEl.textContent = isGiftTab ? "Total Diberikan" : "Total Diterima";
  const totalEl = document.getElementById("envTotal");
  if (totalEl) totalEl.textContent = fmtRp(total);
  const countEl = document.getElementById("envCountBadge");
  if (countEl) countEl.textContent = isGiftTab ? `🎁 ${allList.length} acara · ${repliedCount} balas` : `👥 ${allList.length} tamu · ${repliedCount} sudah`;
  const srcEl = document.getElementById("envSourceBadge");
  if (srcEl) srcEl.textContent = custom ? "Sheet Khusus Resepsi" : (isGiftTab ? "Tab KadoDiberikan" : "Tab AmplopResepsi");

  document.querySelectorAll("[data-env-tab]").forEach((b) => b.classList.toggle("active", b.dataset.envTab === state.envTab));
  const searchEl = document.getElementById("envSearch");
  if (searchEl) searchEl.placeholder = isGiftTab ? "Cari nama manten / alamat..." : "Cari nama tamu / alamat...";

  const pendingDot = document.getElementById("envPendingDot");
  if (pendingDot) {
    pendingDot.className = "sdot " + (isGiftTab ? "sdot-amber" : "sdot-purple");
  }
  const sortBtn = document.getElementById("envSortBtn");
  const sortDot = document.getElementById("envSortDot");
  const hasActiveOpt = state.envSort !== "newest" || state.envReplyFilter !== "all";
  if (sortBtn) sortBtn.classList.toggle("filtered", hasActiveOpt);
  if (sortDot) {
    sortDot.classList.toggle("hidden", state.envReplyFilter === "all");
    sortDot.style.background = state.envReplyFilter === "replied" ? "#10B981" : (isGiftTab ? "#F59E0B" : "#C026D3");
  }
  document.querySelectorAll("[data-env-sort]").forEach((b) => {
    const active = b.dataset.envSort === state.envSort;
    b.classList.toggle("active", active);
    const chk = b.querySelector(".chk");
    if (chk) chk.textContent = active ? "✓" : "";
  });
  document.querySelectorAll("[data-env-reply]").forEach((b) => {
    const active = b.dataset.envReply === state.envReplyFilter;
    b.classList.toggle("active", active);
    const chk = b.querySelector(".chk");
    if (chk) chk.textContent = active ? "✓" : "";
  });

  const hideBtn = document.getElementById("envHideBtn");
  if (hideBtn) hideBtn.innerHTML = `<svg class="ico"><use href="#${state.hide ? "i-eye-off" : "i-eye"}"/></svg>`;

  const q = (state.envSearch || "").trim().toLowerCase();
  const filtered = allList.filter((item) => {
    const hay = isGiftTab
      ? [item.recipientName, item.address, item.eventName, item.giftDetail, item.catatan].join(" ").toLowerCase()
      : [item.personName, item.address, item.catatan].join(" ").toLowerCase();
    if (q && !hay.includes(q)) return false;
    const rep = isGiftTab ? item.isReply : item.replied;
    if (state.envReplyFilter === "replied" && !rep) return false;
    if (state.envReplyFilter === "unreplied" && rep) return false;
    return true;
  });

  const metaEl = document.getElementById("envSearchMeta");
  if (metaEl) {
    if (q || state.envReplyFilter !== "all" || state.envSort !== "newest") {
      const fSum = filtered.reduce((a, x) => a + x.amount, 0);
      const tags = [
        `${filtered.length} data`,
        state.envReplyFilter === "replied" ? "Sudah" : (state.envReplyFilter === "unreplied" ? "Belum" : null),
        state.envSort === "address" ? "Per Alamat" : state.envSort === "name" ? "Nama A–Z" : state.envSort === "amount" ? "Nominal" : null,
        fmtRp(fSum),
      ].filter(Boolean);
      metaEl.classList.remove("hidden");
      metaEl.textContent = tags.join(" · ");
    } else {
      metaEl.classList.add("hidden");
    }
  }

  const listEl = document.getElementById("envList");
  if (!listEl) return;
  if (filtered.length === 0) {
    const noFilter = !q && state.envReplyFilter === "all";
    listEl.innerHTML = emptyState(
      noFilter ? (isGiftTab ? "🎁" : "💌") : "🔍",
      noFilter ? (isGiftTab ? "Belum ada catatan kado / kondangan." : "Belum ada catatan amplop resepsi.") : "Tidak ada catatan yang cocok.",
      noFilter
        ? `<div style="display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap">
             <button class="btn btn-soft btn-sm" type="button" data-action="scan-book">📷 Scan Buku</button>
             <button class="btn btn-primary btn-sm" type="button" data-action="add-reception-entry">+ Catat Baru</button>
           </div>`
        : `<br><button class="btn btn-soft btn-sm" type="button" data-action="clear-env-filter">Reset Pencarian &amp; Filter</button>`
    );
    return;
  }

  const groups = isGiftTab
    ? sortAndGroupReception(filtered, state.envSort, (g) => g.recipientName, (g) => g.address, (g) => g.tanggal + (g.jam || ""), (g) => g.amount)
    : sortAndGroupReception(filtered, state.envSort, (e) => e.personName, (e) => e.address, (e) => e.tanggal + (e.jam || ""), (e) => e.amount);

  listEl.innerHTML = groups.map((gr) => {
    const hdrHtml = gr.header
      ? `<div class="env-group-hdr"><b>${esc(gr.header)}</b><span>${gr.count} · ${esc(fmtRp(gr.total))}</span></div>`
      : "";
    const rowsHtml = gr.items.map((item) => {
      if (isGiftTab) {
        const cls = item.isReply ? "is-green" : "is-amber";
        const amt = item.amount > 0 ? fmtRp(item.amount) : (item.giftDetail || "Kado");
        const addrLine = [item.address, item.amount > 0 && item.giftDetail ? item.giftDetail : "", !item.address ? item.eventName : ""]
          .filter(Boolean).join(" · ") || item.eventName || "-";
        return `
          <button type="button" class="env-row ${cls}" data-gift-id="${esc(item.id)}">
            <span class="env-row-bar" aria-hidden="true"></span>
            <span class="env-row-body">
              <span class="env-row-top">
                <span class="env-row-name">${esc(item.recipientName)}${item.isReply ? " ✓" : ""}</span>
                <span class="env-row-amt">${esc(amt)}</span>
              </span>
              <span class="env-row-sub">
                <span class="env-row-addr">${esc(addrLine)}</span>
                <span class="env-row-date">${esc(fmtCompactDate(item.tanggal))}</span>
              </span>
            </span>
          </button>`;
      }
      const cls = item.replied ? "is-green" : "";
      const addrLine = item.address || item.catatan || "-";
      return `
        <button type="button" class="env-row ${cls}" data-env-id="${esc(item.id)}">
          <span class="env-row-bar" aria-hidden="true"></span>
          <span class="env-row-body">
            <span class="env-row-top">
              <span class="env-row-name">${esc(item.personName)}${item.replied ? " ✓" : ""}</span>
              <span class="env-row-amt">${esc(fmtRp(item.amount))}</span>
            </span>
            <span class="env-row-sub">
              <span class="env-row-addr">${esc(addrLine)}</span>
              <span class="env-row-date">${esc(fmtCompactDate(item.tanggal))}</span>
            </span>
          </span>
        </button>`;
    }).join("");
    return hdrHtml + rowsHtml;
  }).join("");
}

async function toggleEnvelopeReplyStatus(item) {
  ensureOnline();
  const next = !item.replied;
  const payload = {
    ...item,
    replied: next,
    repliedAt: next ? (item.repliedAt || todayIso()) : "",
    linkedGiftId: next ? item.linkedGiftId : "",
  };
  await api.envelopeUpsert(payload);
  upsertById(state.envelopes, normalizeEnvelope(payload));
  commitLocal();
  toast(next ? "Ditandai sudah dibalas ✓" : "Status kembali belum dibalas");
}

function openEnvelopeDetail(item) {
  if (!item) return;
  const rows = [
    ["Status Balas", item.replied ? `<span class="badge badge-ok">✓ Sudah Dibalas</span>` : `<span>Belum Dibalas</span>`],
    ["Nama", esc(item.personName)],
    ["Alamat", esc(item.address || "-")],
    ["Waktu Catat", esc(dateLabel(item.tanggal, true) + (item.jam ? " · " + item.jam.slice(0, 5) : ""))],
    item.replied && item.repliedAt ? ["Tgl Dibalas", esc(dateLabel(item.repliedAt, true))] : null,
    item.catatan ? ["Catatan", esc(item.catatan)] : null,
  ].filter(Boolean);
  const html = `
    <div class="tx-detail-hero">
      <div class="tx-detail-ico" style="--c:${item.replied ? "#10B981" : "#C026D3"};--cbg:${item.replied ? "#D1FAE5" : "#FAE8FF"}" aria-hidden="true">💌</div>
      <div class="tx-detail-amt" style="color:${item.replied ? "#10B981" : "inherit"}">${esc(fmtRp(item.amount))}</div>
      <div class="tx-detail-title">${esc(item.personName)}</div>
    </div>
    <div class="form-actions" style="margin-bottom:10px">
      <button type="button" class="btn btn-soft" id="envDetToggleReply">${item.replied ? "Tandai Belum" : "✓ Tandai Sudah"}</button>
      ${!item.replied ? `<button type="button" class="btn btn-primary" id="envDetReplyGift">🎁 Catat Balasan</button>` : ""}
    </div>
    <div class="tx-detail-list">
      ${rows.map(([k, v]) => `<div class="tx-detail-row"><span>${k}</span><b>${v}</b></div>`).join("")}
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-danger-soft" id="envDetDel"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>
      <button type="button" class="btn btn-ghost" data-sheet-close>Tutup</button>
      <button type="button" class="btn btn-primary" id="envDetEdit"><svg class="ico"><use href="#i-edit"/></svg>Edit</button>
    </div>`;
  openSheet("Detail Amplop Masuk 💌", html, (body) => {
    body.querySelector("#envDetEdit").addEventListener("click", () => openEnvelopeForm(item));
    body.querySelector("#envDetToggleReply").addEventListener("click", async () => {
      try {
        await withBusy(body.querySelector("#envDetToggleReply"), "...", () => toggleEnvelopeReplyStatus(item));
        closeSheet();
      } catch (err) { toast(err.message, "error"); }
    });
    const rgBtn = body.querySelector("#envDetReplyGift");
    if (rgBtn) {
      rgBtn.addEventListener("click", () => {
        state.envTab = "out";
        openGiftForm({
          recipientName: item.personName,
          address: item.address,
          eventName: "Pernikahan",
          giftType: "UANG",
          amount: item.amount,
          giftDetail: "",
          tanggal: todayIso(),
          catatan: `Balas amplop tgl ${item.tanggal}`,
          isReply: true,
          linkedEnvelopeId: item.id,
        }, true);
      });
    }
    body.querySelector("#envDetDel").addEventListener("click", async () => {
      const ok = await askConfirm(`Hapus catatan amplop "${item.personName}" (${fmtRpRaw(item.amount)})?`);
      if (!ok) return;
      try {
        await withBusy(body.querySelector("#envDetDel"), "...", async () => {
          ensureOnline();
          await api.envelopeDelete(item.id);
        });
        removeById(state.envelopes, item.id);
        closeSheet();
        toast("Catatan amplop dihapus 🗑️");
        commitLocal();
      } catch (err) { toast(err.message, "error"); }
    });
  });
}

function openEnvelopeForm(item = null) {
  const isEdit = !!item;
  const html = `
    <form class="form" id="envForm" novalidate>
      ${!isEdit ? `<button type="button" class="btn btn-soft btn-block" id="eScanBookBtn" style="margin-bottom:8px">📷 Scan Banyak Baris dari Buku Lama (AI)</button>` : ""}
      <label class="field"><span class="field-label">Nama Pemberi / Tamu</span>
        <input id="eName" maxlength="100" placeholder="mis. Bpk. Ahmad &amp; Ibu Sari" value="${esc(item ? item.personName : "")}" required autofocus /></label>
      <label class="field"><span class="field-label">Alamat / Daerah</span>
        <input id="eAddr" maxlength="140" placeholder="mis. Jl. Melati No. 12 / Pasuruan" value="${esc(item ? item.address : "")}" /></label>
      ${amountFieldHtml("eAmount", item ? item.amount : 0, "Nominal Amplop")}
      <div class="row-2">
        <label class="field"><span class="field-label">Tanggal</span><input type="date" id="eDate" value="${esc(item ? item.tanggal : todayIso())}" required /></label>
        <label class="field"><span class="field-label">Catatan (opsional)</span><input id="eNote" maxlength="140" placeholder="mis. Teman kantor" value="${esc(item ? item.catatan : "")}" /></label>
      </div>
      <div class="switch-row" style="margin-top:4px">
        <div class="switch-text">
          <div class="switch-title">Sudah Pernah Dibalas ✓</div>
          <div class="switch-sub">Beri warna hijau jika sudah kita balas.</div>
        </div>
        <label class="switch"><input type="checkbox" id="eReplied" ${item && item.replied ? "checked" : ""} /><span class="track"></span></label>
      </div>
      <div class="form-error" role="alert"></div>
      ${!isEdit ? `<button type="button" class="btn btn-soft btn-block" id="eSaveAnother" style="margin-bottom:8px">Simpan &amp; Tambah Lagi ✨</button>` : ""}
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="eDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="eSave">${isEdit ? "Simpan perubahan" : "Simpan 💌"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Edit Amplop Masuk 💌" : "Catat Amplop Masuk 💌", html, (body) => {
    const form = body.querySelector("#envForm");
    const amtEl = body.querySelector("#eAmount");
    setupAmountInput(amtEl);
    const scanBtn = body.querySelector("#eScanBookBtn");
    if (scanBtn) scanBtn.addEventListener("click", () => openScanBookModal("in"));

    const doSave = async (keepAdding) => {
      setFormError(form, "");
      const personName = body.querySelector("#eName").value.trim();
      const address = body.querySelector("#eAddr").value.trim();
      const amount = parseAmount(amtEl);
      const tanggal = body.querySelector("#eDate").value || todayIso();
      const catatan = body.querySelector("#eNote").value.trim();
      const replied = body.querySelector("#eReplied").checked;
      if (!personName) return setFormError(form, "Nama pemberi wajib diisi.");
      if (amount <= 0) return setFormError(form, "Nominal harus lebih dari 0.");

      const payload = {
        id: item ? item.id : uuid(),
        personName,
        address,
        amount,
        tanggal,
        jam: item ? (item.jam || nowHms()) : nowHms(),
        catatan,
        replied,
        repliedAt: replied ? (item && item.repliedAt ? item.repliedAt : todayIso()) : "",
        linkedGiftId: replied && item ? (item.linkedGiftId || "") : "",
      };
      const btn = keepAdding ? body.querySelector("#eSaveAnother") : body.querySelector("#eSave");
      try {
        await withBusy(btn, "Menyimpan...", async () => {
          ensureOnline();
          await api.envelopeUpsert(payload);
        });
        upsertById(state.envelopes, normalizeEnvelope(payload));
        commitLocal();
        toast(`Amplop ${personName} tersimpan 💌`);
        if (keepAdding && !isEdit) {
          body.querySelector("#eName").value = "";
          body.querySelector("#eAddr").value = "";
          amtEl.value = "";
          body.querySelector("#eNote").value = "";
          body.querySelector("#eReplied").checked = false;
          body.querySelector("#eName").focus();
        } else {
          closeSheet();
        }
      } catch (err) { setFormError(form, err.message); }
    };

    form.addEventListener("submit", (e) => { e.preventDefault(); doSave(false); });
    const anotherBtn = body.querySelector("#eSaveAnother");
    if (anotherBtn) anotherBtn.addEventListener("click", () => doSave(true));

    if (isEdit) {
      body.querySelector("#eDelete").addEventListener("click", async () => {
        const ok = await askConfirm(`Hapus catatan amplop "${item.personName}"?`);
        if (!ok) return;
        try {
          await withBusy(body.querySelector("#eDelete"), "...", async () => {
            ensureOnline();
            await api.envelopeDelete(item.id);
          });
          removeById(state.envelopes, item.id);
          closeSheet();
          toast("Catatan amplop dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }
  });
}

function openGiftDetail(item) {
  if (!item) return;
  const amtText = item.amount > 0 ? fmtRp(item.amount) : (item.giftDetail || "Kado");
  const rows = [
    ["Status", item.isReply ? `<span class="badge badge-ok">✓ Sudah (Membalas Amplop Dulu)</span>` : `<span>🎁 Pemberian Baru</span>`],
    ["Manten / Teman", esc(item.recipientName)],
    ["Acara & Bentuk", esc(`${item.eventName} · ${item.giftType === "KADO" ? "Kado Barang" : item.giftType === "KEDUANYA" ? "Uang + Kado" : "Amplop Uang"}`)],
    item.giftDetail ? ["Detail Kado", esc(item.giftDetail)] : null,
    ["Alamat", esc(item.address || "-")],
    ["Tanggal", esc(dateLabel(item.tanggal, true))],
    item.catatan ? ["Catatan", esc(item.catatan)] : null,
  ].filter(Boolean);
  const html = `
    <div class="tx-detail-hero">
      <div class="tx-detail-ico" style="--c:${item.isReply ? "#10B981" : "#F59E0B"};--cbg:${item.isReply ? "#D1FAE5" : "#FEF3C7"}" aria-hidden="true">🎁</div>
      <div class="tx-detail-amt" style="color:${item.isReply ? "#10B981" : "#F59E0B"}">${esc(amtText)}</div>
      <div class="tx-detail-title">${esc(item.recipientName)}</div>
    </div>
    <div class="tx-detail-list">
      ${rows.map(([k, v]) => `<div class="tx-detail-row"><span>${k}</span><b>${v}</b></div>`).join("")}
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-danger-soft" id="gDetDel"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>
      <button type="button" class="btn btn-ghost" data-sheet-close>Tutup</button>
      <button type="button" class="btn btn-primary" id="gDetEdit"><svg class="ico"><use href="#i-edit"/></svg>Edit</button>
    </div>`;
  openSheet("Detail Kasih Kado 🎁", html, (body) => {
    body.querySelector("#gDetEdit").addEventListener("click", () => openGiftForm(item, false));
    body.querySelector("#gDetDel").addEventListener("click", async () => {
      const ok = await askConfirm(`Hapus catatan kado untuk "${item.recipientName}"?`);
      if (!ok) return;
      try {
        await withBusy(body.querySelector("#gDetDel"), "...", async () => {
          ensureOnline();
          await api.giftDelete(item.id);
        });
        removeById(state.gifts, item.id);
        closeSheet();
        toast("Catatan kado dihapus 🗑️");
        commitLocal();
      } catch (err) { toast(err.message, "error"); }
    });
  });
}

function findMatchingEnvelopes(name) {
  const clean = (name || "").trim().toLowerCase();
  if (clean.length < 2) return [];
  return state.envelopes.filter((e) => {
    const en = e.personName.toLowerCase();
    return !e.replied && (en.includes(clean) || clean.includes(en));
  }).slice(0, 3);
}

function openGiftForm(item = null, isNewPrefill = false) {
  const isEdit = !!item && !isNewPrefill;
  const gtInit = item ? (item.giftType || "UANG") : "UANG";
  let linkedEnvelopeId = item ? (item.linkedEnvelopeId || "") : "";
  const html = `
    <form class="form" id="giftForm" novalidate>
      ${!isEdit ? `<button type="button" class="btn btn-soft btn-block" id="gScanBookBtn" style="margin-bottom:8px">📷 Scan Banyak Baris dari Buku Lama (AI)</button>` : ""}
      <label class="field"><span class="field-label">Nama Manten / Teman</span>
        <input id="gName" maxlength="100" placeholder="mis. Pernikahan Budi &amp; Ani" value="${esc(item ? item.recipientName : "")}" required autofocus /></label>
      <div id="gMatches"></div>
      <label class="field"><span class="field-label">Alamat / Lokasi</span>
        <input id="gAddr" maxlength="140" placeholder="mis. Pasuruan / Malang" value="${esc(item ? item.address : "")}" /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Bentuk</span>
          <select id="gType">
            <option value="UANG" ${gtInit === "UANG" ? "selected" : ""}>Amplop Uang</option>
            <option value="KADO" ${gtInit === "KADO" ? "selected" : ""}>Kado Barang</option>
            <option value="KEDUANYA" ${gtInit === "KEDUANYA" ? "selected" : ""}>Uang + Kado</option>
          </select>
        </label>
        <label class="field"><span class="field-label">Acara</span>
          <input id="gEvent" maxlength="60" placeholder="Pernikahan / Khitanan" value="${esc(item ? item.eventName : "Pernikahan")}" /></label>
      </div>
      ${amountFieldHtml("gAmount", item ? item.amount : 0, "Nominal Uang (Rp)")}
      <label class="field"><span class="field-label">Detail Kado / Barang (jika ada)</span>
        <input id="gDetail" maxlength="140" placeholder="mis. Set piring / blender" value="${esc(item ? item.giftDetail : "")}" /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Tanggal</span><input type="date" id="gDate" value="${esc(item ? (item.tanggal || todayIso()) : todayIso())}" required /></label>
        <label class="field"><span class="field-label">Catatan (opsional)</span><input id="gNote" maxlength="140" placeholder="mis. Teman kerja" value="${esc(item ? item.catatan : "")}" /></label>
      </div>
      <div class="switch-row" style="margin-top:4px">
        <div class="switch-text">
          <div class="switch-title">Membalas Amplop Dulu ✓</div>
          <div class="switch-sub">Hijau = Sudah balas · Mati = Pemberian baru (Amber).</div>
        </div>
        <label class="switch"><input type="checkbox" id="gIsReply" ${item && item.isReply ? "checked" : ""} /><span class="track"></span></label>
      </div>
      <div class="form-error" role="alert"></div>
      ${!isEdit ? `<button type="button" class="btn btn-soft btn-block" id="gSaveAnother" style="margin-bottom:8px">Simpan &amp; Tambah Lagi ✨</button>` : ""}
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="gDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="gSave">${isEdit ? "Simpan perubahan" : "Simpan 🎁"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Edit Catatan Kado 🎁" : "Catat Kasih Kado / Kondangan 🎁", html, (body) => {
    const form = body.querySelector("#giftForm");
    const amtEl = body.querySelector("#gAmount");
    setupAmountInput(amtEl);
    const nameEl = body.querySelector("#gName");
    const matchesEl = body.querySelector("#gMatches");
    const scanBtn = body.querySelector("#gScanBookBtn");
    if (scanBtn) scanBtn.addEventListener("click", () => openScanBookModal("out"));

    const renderMatches = () => {
      if (linkedEnvelopeId) { matchesEl.innerHTML = ""; return; }
      const list = findMatchingEnvelopes(nameEl.value);
      matchesEl.innerHTML = list.map((m) => `
        <button type="button" class="match-chip" data-match-env="${esc(m.id)}">
          💡 Dulu ${esc(m.personName)} memberi ${esc(fmtRpRaw(m.amount))} — Ketuk untuk kaitkan sebagai Balasan ✓
        </button>`).join("");
      matchesEl.querySelectorAll("[data-match-env]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const hit = state.envelopes.find((x) => x.id === btn.dataset.matchEnv);
          if (!hit) return;
          linkedEnvelopeId = hit.id;
          body.querySelector("#gIsReply").checked = true;
          if (!body.querySelector("#gAddr").value) body.querySelector("#gAddr").value = hit.address;
          if (!body.querySelector("#gNote").value) body.querySelector("#gNote").value = `Balas amplop ${hit.tanggal}`;
          matchesEl.innerHTML = "";
        });
      });
    };
    nameEl.addEventListener("input", renderMatches);
    renderMatches();

    const doSave = async (keepAdding) => {
      setFormError(form, "");
      const recipientName = nameEl.value.trim();
      const address = body.querySelector("#gAddr").value.trim();
      const giftType = body.querySelector("#gType").value;
      const eventName = body.querySelector("#gEvent").value.trim() || "Pernikahan";
      const amount = parseAmount(amtEl);
      const giftDetail = body.querySelector("#gDetail").value.trim();
      const tanggal = body.querySelector("#gDate").value || todayIso();
      const catatan = body.querySelector("#gNote").value.trim();
      const isReply = body.querySelector("#gIsReply").checked;
      if (!recipientName) return setFormError(form, "Nama manten / teman wajib diisi.");
      if (amount <= 0 && !giftDetail) return setFormError(form, "Isi nominal uang atau detail kado.");

      const payload = {
        id: isEdit ? item.id : uuid(),
        recipientName, address, eventName, giftType, amount, giftDetail,
        tanggal, jam: isEdit ? (item.jam || nowHms()) : nowHms(), catatan,
        isReply,
        linkedEnvelopeId: isReply ? linkedEnvelopeId : "",
      };
      const btn = keepAdding ? body.querySelector("#gSaveAnother") : body.querySelector("#gSave");
      try {
        await withBusy(btn, "Menyimpan...", async () => {
          ensureOnline();
          await api.giftUpsert(payload);
          if (payload.isReply && payload.linkedEnvelopeId) {
            const matchedEnv = state.envelopes.find((x) => x.id === payload.linkedEnvelopeId);
            if (matchedEnv && !matchedEnv.replied) {
              const updatedEnv = { ...matchedEnv, replied: true, repliedAt: todayIso(), linkedGiftId: payload.id };
              await api.envelopeUpsert(updatedEnv);
              upsertById(state.envelopes, normalizeEnvelope(updatedEnv));
            }
          }
        });
        upsertById(state.gifts, normalizeGift(payload));
        commitLocal();
        toast(payload.isReply ? "Kado tersimpan & ditandai balas ✓" : "Catatan kado tersimpan 🎁");
        if (keepAdding && !isEdit) {
          nameEl.value = "";
          body.querySelector("#gAddr").value = "";
          amtEl.value = "";
          body.querySelector("#gDetail").value = "";
          body.querySelector("#gNote").value = "";
          body.querySelector("#gIsReply").checked = false;
          linkedEnvelopeId = "";
          nameEl.focus();
        } else {
          closeSheet();
        }
      } catch (err) { setFormError(form, err.message); }
    };

    form.addEventListener("submit", (e) => { e.preventDefault(); doSave(false); });
    const anotherBtn = body.querySelector("#gSaveAnother");
    if (anotherBtn) anotherBtn.addEventListener("click", () => doSave(true));

    if (isEdit) {
      body.querySelector("#gDelete").addEventListener("click", async () => {
        const ok = await askConfirm(`Hapus catatan kado "${item.recipientName}"?`);
        if (!ok) return;
        try {
          await withBusy(body.querySelector("#gDelete"), "...", async () => {
            ensureOnline();
            await api.giftDelete(item.id);
          });
          removeById(state.gifts, item.id);
          closeSheet();
          toast("Catatan kado dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }
  });
}

function parseBookLinesFromText(raw) {
  return String(raw || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const clean = line.replace(/^\d+[.)]\s*/, "");
    const amtMatch = clean.match(/(\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)?)\s*$/i);
    let amount = 0;
    let body = clean;
    if (amtMatch) {
      const tok = amtMatch[1].toLowerCase().replace(/\s+/g, "");
      const num = Number(tok.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".")) || 0;
      amount = /jt|juta/.test(tok) ? num * 1000000 : (/rb|ribu|k/.test(tok) ? num * 1000 : num);
      body = clean.slice(0, amtMatch.index).replace(/[-–|:]+$/, "").trim();
    }
    const parts = body.split(/\s*[-–|/;]\s*/).map((s) => s.trim()).filter(Boolean);
    return {
      id: uuid(),
      selected: true,
      name: parts[0] || body,
      address: parts.slice(1).join(", "),
      amount,
      detailKado: "",
    };
  }).filter((r) => r.name);
}

async function scanBookWithGemini(file, targetMode) {
  const key = state.geminiKey || loadGeminiKey();
  if (!key) throw new Error("Isi Gemini API Key di Pengaturan (atau tempel daftar teks manual).");
  const base64 = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || "").split(",")[1] || "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const prompt = targetMode === "out"
    ? `Ekstrak SEMUA baris catatan kado/amplop kondangan pada foto ini. Balas JSON Array: [{"name":"...","address":"...","amount":angka,"detailKado":"..."}]`
    : `Ekstrak SEMUA baris buku tamu amplop resepsi Indonesia pada foto ini. Balas JSON Array: [{"name":"...","address":"...","amount":angka,"detailKado":""}]`;
  const resp = await fetchGeminiGenerateContentWeb(key, {
    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: file.type || "image/jpeg", data: base64 } }] }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } },
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(friendlyGeminiError(resp.status, (data && data.error && data.error.message) || ""));
  const txt = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text || "[]";
  const arr = JSON.parse(txt.replace(/^```json|```$/g, "").trim());
  return (Array.isArray(arr) ? arr : []).filter((x) => x && x.name).map((x) => ({
    id: uuid(),
    selected: true,
    name: String(x.name || "").trim(),
    address: String(x.address || "").trim(),
    amount: Number(x.amount) || 0,
    detailKado: String(x.detailKado || "").trim(),
  }));
}

function openScanBookModal(initialTab = null) {
  let target = initialTab || state.envTab || "in";
  let rows = [];
  const html = `
    <div class="form">
      <div class="row-2" style="margin-bottom:8px">
        <label class="field"><span class="field-label">Masuk ke Tab</span>
          <select id="sbTarget">
            <option value="in" ${target === "in" ? "selected" : ""}>📥 Amplop Masuk</option>
            <option value="out" ${target === "out" ? "selected" : ""}>🎁 Kasih Kado</option>
          </select>
        </label>
        <label class="field"><span class="field-label">Tanggal Default</span>
          <input type="date" id="sbDate" value="${todayIso()}" />
        </label>
      </div>
      <div class="form-note">📷 <span>Unggah/foto halaman buku lama (${state.geminiKey ? "Gemini AI aktif ✓" : "perlu Gemini Key di Pengaturan"}) atau tempel daftar teks per baris di bawah.</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <label class="btn btn-primary btn-sm" style="cursor:pointer">📷 Pilih / Foto Halaman<input type="file" id="sbFile" accept="image/*" capture="environment" class="hidden" /></label>
        <button type="button" class="btn btn-soft btn-sm" id="sbParseTextBtn">📋 Baca Teks</button>
      </div>
      <textarea id="sbTextArea" rows="3" placeholder="Atau tempel teks per baris:&#10;H. Ahmad Fauzi - Jl. Melati 12 - 300000&#10;Siti Aminah - Griya Indah - 150000"></textarea>
      <div class="form-error" id="sbErr" role="alert"></div>
      <div id="sbPreview"></div>
      <div class="form-actions" id="sbFooter">
        <button type="button" class="btn btn-ghost" data-sheet-close>Tutup</button>
        <button type="button" class="btn btn-primary hidden" id="sbSaveBtn">Simpan Terpilih</button>
      </div>
    </div>`;

  openSheet("Scan Buku Lama (Multi-Baris) 📷", html, (body) => {
    const errEl = body.querySelector("#sbErr");
    const prevEl = body.querySelector("#sbPreview");
    const saveBtn = body.querySelector("#sbSaveBtn");

    const drawPreview = () => {
      const selCount = rows.filter((r) => r.selected && r.name).length;
      saveBtn.classList.toggle("hidden", rows.length === 0);
      saveBtn.disabled = selCount === 0;
      saveBtn.textContent = `Simpan ${selCount} Data ✨`;
      if (!rows.length) { prevEl.innerHTML = ""; return; }
      prevEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;margin-top:6px">
          <span>Terbaca ${rows.length} baris</span>
          <label><input type="checkbox" id="sbReplied" /> Tandai Sudah Dibalas ✓</label>
        </div>
        <div class="scan-batch-list">
          ${rows.map((r, i) => `
            <div class="scan-batch-row" data-sb-idx="${i}">
              <input type="checkbox" class="sb-chk" ${r.selected ? "checked" : ""} />
              <input type="text" class="sb-name" value="${esc(r.name)}" placeholder="Nama" style="flex:1.2" />
              <input type="text" class="sb-addr" value="${esc(r.address)}" placeholder="Alamat" style="flex:1" />
              <input type="number" class="sb-amt" value="${r.amount}" placeholder="Nominal" style="width:88px" />
            </div>`).join("")}
        </div>`;
      prevEl.querySelectorAll(".scan-batch-row").forEach((rowEl) => {
        const idx = Number(rowEl.dataset.sbIdx);
        rowEl.querySelector(".sb-chk").addEventListener("change", (e) => { rows[idx].selected = e.target.checked; drawPreview(); });
        rowEl.querySelector(".sb-name").addEventListener("input", (e) => { rows[idx].name = e.target.value; });
        rowEl.querySelector(".sb-addr").addEventListener("input", (e) => { rows[idx].address = e.target.value; });
        rowEl.querySelector(".sb-amt").addEventListener("input", (e) => { rows[idx].amount = Number(e.target.value) || 0; });
      });
    };

    body.querySelector("#sbFile").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      errEl.textContent = "";
      target = body.querySelector("#sbTarget").value;
      prevEl.innerHTML = `<div class="hint" style="padding:12px">⏳ AI sedang membaca tulisan buku...</div>`;
      try {
        const scanned = await scanBookWithGemini(file, target);
        rows = rows.concat(scanned);
        if (!scanned.length) errEl.textContent = "Tidak ada baris nama terbaca di foto.";
      } catch (err) { errEl.textContent = err.message; }
      drawPreview();
    });

    body.querySelector("#sbParseTextBtn").addEventListener("click", () => {
      errEl.textContent = "";
      const parsed = parseBookLinesFromText(body.querySelector("#sbTextArea").value);
      if (!parsed.length) { errEl.textContent = "Tulis/tempel minimal 1 baris (contoh: Ahmad - Jl Melati - 200000)."; return; }
      rows = rows.concat(parsed);
      body.querySelector("#sbTextArea").value = "";
      drawPreview();
    });

    saveBtn.addEventListener("click", async () => {
      errEl.textContent = "";
      target = body.querySelector("#sbTarget").value;
      const defDate = body.querySelector("#sbDate").value || todayIso();
      const repEl = body.querySelector("#sbReplied");
      const markReplied = !!(repEl && repEl.checked);
      const chosen = rows.filter((r) => r.selected && r.name.trim());
      if (!chosen.length) return;
      try {
        await withBusy(saveBtn, "Menyimpan...", async () => {
          ensureOnline();
          if (target === "out") {
            const payload = chosen.map((r) => ({
              id: uuid(), recipientName: r.name.trim(), address: r.address.trim(),
              eventName: "Pernikahan", giftType: r.detailKado && r.amount <= 0 ? "KADO" : (r.detailKado ? "KEDUANYA" : "UANG"),
              amount: Number(r.amount) || 0, giftDetail: r.detailKado || "", tanggal: defDate, jam: nowHms(),
              catatan: "", isReply: markReplied, linkedEnvelopeId: "",
            }));
            await api.giftBatchUpsert(payload);
            payload.forEach((p) => upsertById(state.gifts, normalizeGift(p)));
          } else {
            const payload = chosen.map((r) => ({
              id: uuid(), personName: r.name.trim(), address: r.address.trim(),
              amount: Number(r.amount) || 0, tanggal: defDate, jam: nowHms(),
              catatan: r.detailKado ? `Kado: ${r.detailKado}` : "", replied: markReplied,
              repliedAt: markReplied ? defDate : "", linkedGiftId: "",
            }));
            await api.envelopeBatchUpsert(payload);
            payload.forEach((p) => upsertById(state.envelopes, normalizeEnvelope(p)));
          }
        });
        state.envTab = target;
        closeSheet();
        commitLocal();
        toast(`${chosen.length} catatan dari hasil scan tersimpan ✨`);
      } catch (err) { errEl.textContent = err.message; }
    });
  }, { wide: true });
}

function downloadEnvelopesCsv() {
  const isGift = state.envTab === "out";
  const rows = (isGift ? state.gifts : state.envelopes).slice().sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
  const total = rows.reduce((a, x) => a + x.amount, 0);
  const lines = isGift ? [
    ["Rekap Kasih Kado & Kondangan - Catalyst"],
    ["Total Acara", rows.length],
    ["Sudah Balas Amplop", rows.filter((x) => x.isReply).length],
    ["Total Nominal", fmtRpRaw(total)],
    [],
    ["No", "Nama", "Alamat", "Acara", "Nominal", "DetailKado", "StatusBalas", "Tanggal", "Catatan"],
    ...rows.map((g, i) => [i + 1, g.recipientName, g.address, g.eventName, Math.round(g.amount), g.giftDetail, g.isReply ? "Sudah" : "Baru", g.tanggal, g.catatan]),
  ] : [
    ["Rekap Amplop Masuk - Catalyst"],
    ["Total Pemberi", rows.length],
    ["Sudah Dibalas", rows.filter((x) => x.replied).length],
    ["Total Nominal", fmtRpRaw(total)],
    [],
    ["No", "Nama", "Alamat", "Nominal", "StatusBalas", "Tanggal", "Jam", "Catatan"],
    ...rows.map((e, i) => [i + 1, e.personName, e.address, Math.round(e.amount), e.replied ? "Sudah" : "Belum", e.tanggal, (e.jam || "").slice(0, 5), e.catatan]),
  ];
  const csv = lines.map((row) => row.map(csvCell).join(";")).join("\n");
  downloadBlob(isGift ? "catalyst-kasih-kado.csv" : "catalyst-amplop-resepsi.csv", "\ufeff" + csv, "text/csv;charset=utf-8");
  toast("CSV Resepsi diunduh 📊");
}

function downloadEnvelopesXlsx() {
  const isGift = state.envTab === "out";
  const rows = (isGift ? state.gifts : state.envelopes).slice().sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
  const total = rows.reduce((a, x) => a + Number(x.amount || 0), 0);
  if (!window.CatalystExport) return downloadEnvelopesCsv();
  const ok = window.CatalystExport.downloadMultiSheetXlsx(
    isGift ? "catalyst-kasih-kado.xlsx" : "catalyst-amplop-resepsi.xlsx",
    [
      {
        name: "Ringkasan",
        rows: [
          [isGift ? "CATALYST · REKAP KASIH KADO & KONDANGAN" : "CATALYST · REKAP AMPLOP MASUK RESEPSI"],
          [],
          [isGift ? "Total Acara" : "Total Pemberi", rows.length],
          [isGift ? "Membalas Amplop" : "Sudah Dibalas", rows.filter((x) => (isGift ? x.isReply : x.replied)).length],
          ["Total Nominal (Rp)", Math.round(total)],
        ],
      },
      {
        name: isGift ? "Kasih Kado" : "Amplop Masuk",
        rows: isGift
          ? [
              ["No", "Nama Penerima", "Alamat", "Acara", "Nominal (Rp)", "Detail Kado", "Status", "Tanggal", "Catatan"],
              ...rows.map((g, i) => [i + 1, g.recipientName, g.address, g.eventName, Math.round(g.amount || 0), g.giftDetail, g.isReply ? "Balas" : "Baru", g.tanggal, g.catatan]),
            ]
          : [
              ["No", "Nama Tamu", "Alamat", "Nominal (Rp)", "Status Balas", "Tanggal", "Jam", "Catatan"],
              ...rows.map((e, i) => [i + 1, e.personName, e.address, Math.round(e.amount || 0), e.replied ? "Sudah" : "Belum", e.tanggal, (e.jam || "").slice(0, 5), e.catatan]),
            ],
      },
    ]
  );
  if (!ok) {
    toast("Library Excel belum termuat, mengunduh CSV sebagai alternatif.", "info");
    return downloadEnvelopesCsv();
  }
  toast("Rekap Resepsi Excel (.xlsx) diunduh 📗");
}

function downloadEnvelopesPdf(opts) {
  if (!window.CatalystExport || !window.jspdf || !window.jspdf.jsPDF) {
    return toast("Library PDF belum termuat. Coba lagi saat online.", "error");
  }
  const isGift = state.envTab === "out";
  const rows = (isGift ? state.gifts : state.envelopes).slice().sort((a, b) => (b.tanggal + (b.jam || "")).localeCompare(a.tanggal + (a.jam || "")));
  const resolved = { ...loadExportOpts(), ...(opts || {}), paletteId: state.palette };
  window.CatalystExport.downloadReceptionPdf({ isGift, rows }, resolved);
  toast("PDF Resepsi diunduh 📄");
}

// ---------------- Pengaturan ----------------
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}
function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function maskUrl(url) {
  const m = /\/macros\/s\/([^/]+)\//.exec(url || "");
  if (!m) return url || "-";
  const id = m[1];
  return url.replace(id, id.slice(0, 6) + "…" + id.slice(-4));
}

function renderSettings() {
  applyReceptionModeUi();
  const el = document.getElementById("settingsBody");
  const customEnv = !!(state.envCfg && state.envCfg.url && state.envCfg.secret);
  const local = isLocalMode();
  const geminiBadge = `<span class="set-pill-badge ${state.geminiKey ? "active" : ""}">${state.geminiKey ? "Aktif ✓" : "Opsional"}</span>`;
  const activePal = resolvedPaletteMeta();
  const modeTxt = state.theme === "dark" ? "Mode Gelap" : state.theme === "light" ? "Mode Terang" : "Ikuti Sistem";
  const themeSegHtml = `
    <div class="set-row">
      <span class="set-ico" style="background:${activePal.grad};color:#fff;font-size:17px">${activePal.animated ? activePal.emoji : "🎨"}</span>
      <div class="set-text">
        <div class="set-title">Tema &amp; Animasi ${activePal.animated ? `<span class="set-pill-badge active" style="margin-left:4px">Animasi</span>` : ""}</div>
        <div class="set-sub">${esc(activePal.label)} · ${esc(modeTxt)} · ${WEB_THEME_PALETTES.length} tema tersedia</div>
      </div>
      <button class="btn btn-soft btn-sm" type="button" data-action="open-theme-gallery">Pilih Tema</button>
    </div>`;

  const appsSectionHtml = `
    <section class="card set-group">
      <h3>📱 Aplikasi &amp; Perangkat</h3>
      ${isAndroidDevice() ? `
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-download"/></svg></span>
        <div class="set-text">
          <div class="set-title">Aplikasi Android (APK v${APP_VERSION})</div>
          <div class="set-sub">Versi aplikasi HP asli (scan struk kamera, MacroDroid otomatis, widget, biometrik · ${APK_SIZE_LABEL}).</div>
        </div>
        <button class="btn btn-primary btn-sm" type="button" data-action="download-apk">Unduh APK</button>
      </div>` : ""}
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-phone"/></svg></span>
        <div class="set-text">
          <div class="set-title">Aplikasi Web (PWA)</div>
          <div class="set-sub">${isStandalone() ? "Versi web sudah terpasang di perangkat ini." : "Pasang versi web ini langsung ke layar utama seperti aplikasi."}</div>
        </div>
        ${isStandalone()
          ? `<span class="set-pill-badge active">Terpasang ✓</span>`
          : `<button class="btn btn-soft btn-sm" type="button" data-action="install">Pasang PWA</button>`}
      </div>
      ${document.fullscreenEnabled ? `
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#${document.fullscreenElement ? "i-shrink" : "i-expand"}"/></svg></span>
        <div class="set-text"><div class="set-title">Layar penuh</div><div class="set-sub">Tekan <kbd>F</kbd> atau <kbd>Esc</kbd> untuk keluar.</div></div>
        <button class="btn btn-soft btn-sm" type="button" data-action="fullscreen">${document.fullscreenElement ? "Keluar" : "Aktifkan"}</button>
      </div>` : ""}
    </section>`;

  if (state.businessMode) {
    const customBiz = !!(state.bizCfg && state.bizCfg.url && state.bizCfg.secret);
    const useSep = state.bizLinkChoiceCustom !== undefined ? state.bizLinkChoiceCustom : customBiz;
    el.innerHTML = `
      <section class="card set-group">
        <h3>💼 Link Spreadsheet Bisnis</h3>
        <label class="switch-row" style="cursor:pointer;gap:10px">
          <input type="radio" name="bizLinkMode" value="same" ${!useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
          <div class="switch-text">
            <div class="switch-title">${local ? "Simpan Lokal (Browser Ini)" : "Gabungkan (Pakai Link Keuangan Utama)"}</div>
            <div class="switch-sub">${local ? "Data bisnis tersimpan di browser ini." : "Satu Google Sheet dengan tab khusus Bisnis (terpisah otomatis)."}</div>
          </div>
        </label>
        <label class="switch-row" style="cursor:pointer;gap:10px">
          <input type="radio" name="bizLinkMode" value="diff" ${useSep ? "checked" : ""} style="width:18px;height:18px;flex:none" />
          <div class="switch-text">
            <div class="switch-title">Custom (Spreadsheet Khusus Bisnis)</div>
            <div class="switch-sub">Gunakan Apps Script &amp; Google Sheet terpisah khusus Bisnis.</div>
          </div>
        </label>
        ${useSep ? `
          <form class="form" id="bizInlineCfg" style="margin-top:10px" novalidate>
            <div class="setup-quick-row" style="margin-bottom:8px">
              <button type="button" class="btn btn-soft btn-sm" data-action="copy-code-gs">📋 Salin Code.gs</button>
              <a class="btn btn-ghost btn-sm" href="https://sheets.new" target="_blank" rel="noopener noreferrer">🌐 Sheets Baru</a>
            </div>
            <label class="field"><span class="field-label">URL Web App Khusus Bisnis</span>
              <input type="url" id="bizUrl" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(state.bizCfg ? state.bizCfg.url : "")}" /></label>
            <label class="field"><span class="field-label">Secret Bisnis (min. 8 karakter)</span>
              <div class="setup-secret-wrap">
                <input type="text" id="bizSecret" placeholder="secret bisnis" value="${esc(state.bizCfg ? state.bizCfg.secret : "")}" />
                <button type="button" class="setup-eye-btn" data-action="gen-biz-secret" title="Acak secret" aria-label="Acak secret">🎲</button>
              </div>
            </label>
            <div class="form-error" id="bizCfgErr" role="alert"></div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary btn-sm">Hubungkan &amp; Simpan</button>
            </div>
          </form>` : ""}
        <div class="set-row" style="margin-top:6px">
          <span class="set-ico"><svg class="ico"><use href="#i-wallet"/></svg></span>
          <div class="set-text"><div class="set-title">Buka Workspace Bisnis</div><div class="set-sub">Kas, transaksi usaha &amp; laporan laba rugi</div></div>
          <button class="btn btn-soft btn-sm" type="button" data-goto="business">Buka</button>
        </div>
      </section>

      <section class="card set-group">
        <h3>🎨 Tampilan &amp; AI</h3>
        ${themeSegHtml}
        <div class="switch-row">
          <div class="switch-text"><div class="switch-title">Sembunyikan nominal</div><div class="switch-sub">Ganti angka rupiah menjadi •••</div></div>
          <label class="switch"><input type="checkbox" data-setting="hide" ${state.hide ? "checked" : ""} /><span class="track"></span></label>
        </div>
        <details class="set-acc">
          <summary>
            <span class="set-ico"><svg class="ico"><use href="#i-camera"/></svg></span>
            <span class="set-text"><span class="set-title" style="display:block">Gemini AI (Scan Nota &amp; Faktur)</span><span class="set-sub">${state.geminiKey ? "Siap membaca nota &amp; faktur usaha" : "Isi API Key gratis dari aistudio.google.com"}</span></span>
            ${geminiBadge}
          </summary>
          <div class="set-acc-body">
            <form class="form" id="recGeminiForm" novalidate>
              <label class="field"><span class="field-label">Gemini API Key</span>
                <input type="password" id="recGeminiKey" placeholder="AIza... atau AQ...." value="${esc(state.geminiKey || "")}" /></label>
              <div class="form-error" id="recGeminiErr" role="alert"></div>
              <div class="form-actions">
                <button type="submit" class="btn btn-soft btn-sm" id="recGeminiSaveBtn">Verifikasi &amp; Simpan</button>
              </div>
            </form>
          </div>
        </details>
      </section>

      ${appsSectionHtml}

      <section class="card set-group">
        <h3>🔐 Keamanan Web</h3>
        <div class="set-row">
          <span class="set-ico" style="background:rgba(160,79,214,0.12);color:#A04FD6"><svg class="ico"><use href="#i-lock"/></svg></span>
          <div class="set-text">
            <div class="set-title">Kunci Masuk Web <span class="set-pill-badge ${isWebLockEffectivelyEnabled() ? "active" : ""}" style="margin-left:4px">${esc(webLockStatusBadge())}</span></div>
            <div class="set-sub">Minta PIN 6 digit atau Secret setiap kali web ditutup dan dibuka ulang.</div>
          </div>
          <div class="set-actions">
            ${isWebLockEffectivelyEnabled() ? `<button class="btn btn-ghost btn-sm" type="button" data-action="lock-web-now">Kunci</button>` : ""}
            <button class="btn btn-soft btn-sm" type="button" data-action="open-web-lock">Atur</button>
          </div>
        </div>
      </section>

      <section class="card set-group">
        <h3>🔗 Sinkronisasi &amp; Data</h3>
        ${!local || customBiz ? `
        <div class="set-row">
          <span class="set-ico"><svg class="ico"><use href="#i-refresh"/></svg></span>
          <div class="set-text"><div class="set-title">Sinkronkan sekarang</div><div class="set-sub">${state.loadedAt ? "Terakhir: " + esc(new Date(state.loadedAt).toLocaleString("id-ID")) : "Belum tersinkron"}</div></div>
          <button class="btn btn-soft btn-sm" type="button" data-action="refresh">Sync</button>
        </div>` : ""}
        <div class="set-row">
          <span class="set-ico"><svg class="ico"><use href="#i-logout"/></svg></span>
          <div class="set-text"><div class="set-title">${local ? "Keluar & Reset" : "Putuskan koneksi"}</div><div class="set-sub">Hapus konfigurasi &amp; data di browser ini.</div></div>
          <button class="btn btn-danger-soft btn-sm" type="button" data-action="disconnect">${local ? "Reset" : "Putuskan"}</button>
        </div>
      </section>`;
    return;
  }

  // Mode Keuangan: Ringkas, bersih, dukung Mode Lokal + Cloud + Unduh APK & PWA
  el.innerHTML = `
    <section class="card set-group">
      <h3>🎨 Umum</h3>
      ${themeSegHtml}
      <div class="switch-row">
        <div class="switch-text"><div class="switch-title">Sembunyikan nominal</div><div class="switch-sub">Nominal diganti ••• di semua halaman.</div></div>
        <label class="switch"><input type="checkbox" data-setting="hide" ${state.hide ? "checked" : ""} aria-label="Sembunyikan saldo" /><span class="track"></span></label>
      </div>
      ${!local ? `
      <div class="switch-row">
        <div class="switch-text"><div class="switch-title">Notifikasi Telegram</div><div class="switch-sub">Kirim notifikasi saat catat transaksi dari web.</div></div>
        <label class="switch"><input type="checkbox" data-setting="notify" ${state.notify ? "checked" : ""} aria-label="Kirim notifikasi Telegram" /><span class="track"></span></label>
      </div>` : ""}
      <div class="set-row">
        <span class="set-ico" style="background:rgba(160,79,214,0.12);color:#A04FD6"><svg class="ico"><use href="#i-lock"/></svg></span>
        <div class="set-text">
          <div class="set-title">Kunci Masuk Web <span class="set-pill-badge ${isWebLockEffectivelyEnabled() ? "active" : ""}" style="margin-left:4px">${esc(webLockStatusBadge())}</span></div>
          <div class="set-sub">Minta PIN 6 digit atau Secret saat web ditutup dan dibuka ulang.</div>
        </div>
        <div class="set-actions">
          ${isWebLockEffectivelyEnabled() ? `<button class="btn btn-ghost btn-sm" type="button" data-action="lock-web-now">Kunci</button>` : ""}
          <button class="btn btn-soft btn-sm" type="button" data-action="open-web-lock">Atur</button>
        </div>
      </div>
    </section>

    <section class="card set-group">
      <h3>☁️ Koneksi &amp; AI</h3>
      ${local ? `
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-phone"/></svg></span>
        <div class="set-text">
          <div class="set-title">Mode Database Lokal <span class="set-pill-badge active" style="margin-left:4px">Offline</span></div>
          <div class="set-sub">Data tersimpan di browser ini. Hubungkan Google Sheet kapan saja untuk sinkron ke HP.</div>
        </div>
        <button class="btn btn-primary btn-sm" type="button" data-action="open-connect-cloud">Hubungkan</button>
      </div>` : `
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-refresh"/></svg></span>
        <div class="set-text"><div class="set-title">Google Sheet</div><div class="set-sub">${esc(maskUrl(state.url || (customEnv ? state.envCfg.url : "")))}${state.loadedAt ? " · " + esc(new Date(state.loadedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })) : ""}</div></div>
        <div class="set-actions">
          <button class="btn btn-soft btn-sm" type="button" data-action="refresh">Sync</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="switch-local" title="Simpan lokal tanpa putus data">Lokal</button>
        </div>
      </div>`}
      <details class="set-acc">
        <summary>
          <span class="set-ico"><svg class="ico"><use href="#i-sparkle"/></svg></span>
          <span class="set-text"><span class="set-title" style="display:block">Gemini AI</span><span class="set-sub">${state.geminiKey ? "AI Finance Coach, scan struk & suara aktif" : "Opsional untuk AI Finance Coach, scan struk & suara"}</span></span>
          ${geminiBadge}
        </summary>
        <div class="set-acc-body">
          <form class="form" id="recGeminiForm" novalidate>
            <label class="field"><span class="field-label">Gemini API Key (gratis di aistudio.google.com)</span>
              <input type="password" id="recGeminiKey" placeholder="AIza... atau AQ...." value="${esc(state.geminiKey || "")}" /></label>
            <div class="form-error" id="recGeminiErr" role="alert"></div>
            <div class="form-actions">
              <button type="submit" class="btn btn-soft btn-sm" id="recGeminiSaveBtn">Verifikasi &amp; Simpan</button>
            </div>
          </form>
        </div>
      </details>
      <div class="set-row">
        <span class="set-ico" style="background:var(--expense-soft);color:var(--expense)">🚫</span>
        <div class="set-text">
          <div class="set-title">Filter Blokir Mandiri <span class="set-pill-badge ${loadCustomBlockRules().length ? "active" : ""}" style="margin-left:4px">${loadCustomBlockRules().length} aturan</span></div>
          <div class="set-sub">Blokir iklan/promo notifikasi bank &amp; e-wallet (tersinkron dengan HP).</div>
        </div>
        <button class="btn btn-soft btn-sm" type="button" data-action="open-block-rules">Atur</button>
      </div>
    </section>

    ${appsSectionHtml}

    <section class="card set-group">
      <h3>📂 Data &amp; Backup</h3>
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-download"/></svg></span>
        <div class="set-text"><div class="set-title">Laporan ${esc(monthLabel(state.month))}</div><div class="set-sub">Ekspor ringkasan transaksi bulan ini.</div></div>
        <div class="set-actions">
          <button class="btn btn-soft btn-sm" type="button" data-download="pdf">PDF</button>
          <button class="btn btn-soft btn-sm" type="button" data-download="xlsx">Excel</button>
          <button class="btn btn-soft btn-sm" type="button" data-download="csv">CSV</button>
        </div>
      </div>
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-copy"/></svg></span>
        <div class="set-text"><div class="set-title">Backup &amp; Pulihkan (.json)</div><div class="set-sub">Kompatibel dengan file backup aplikasi Catalyst Android.</div></div>
        <div class="set-actions">
          <button class="btn btn-soft btn-sm" type="button" data-action="export-backup">Ekspor</button>
          <button class="btn btn-ghost btn-sm" type="button" data-action="import-backup">Impor</button>
        </div>
      </div>
      <div class="set-row">
        <span class="set-ico" style="background:var(--expense-soft);color:var(--expense)">🔄</span>
        <div class="set-text">
          <div class="set-title">Reset Data &amp; Mulai dari 0</div>
          <div class="set-sub">Kosongkan semua data &amp; atur saldo awal tanpa ganti link${local ? " (Mode Lokal)" : " Google Sheet"}.</div>
        </div>
        <button class="btn btn-danger-soft btn-sm" type="button" data-action="reset-all-data">Reset ke 0</button>
      </div>
      <div class="set-row">
        <span class="set-ico"><svg class="ico"><use href="#i-logout"/></svg></span>
        <div class="set-text"><div class="set-title">${local ? "Keluar & Reset Lokal" : "Putuskan koneksi"}</div><div class="set-sub">Hapus konfigurasi &amp; data di browser ini lalu kembali ke halaman awal.</div></div>
        <button class="btn btn-danger-soft btn-sm" type="button" data-action="disconnect">${local ? "Reset" : "Putuskan"}</button>
      </div>
    </section>

    <p class="foot">Catalyst Web v${APP_VERSION} · ${local ? "Mode Database Lokal (Offline)" : "Sinkron penuh dengan aplikasi Android"}.</p>`;
}

const POST_RESET_QUICK_WALLETS = [
  "Tunai", "DANA", "GoPay", "OVO", "ShopeePay",
  "BCA", "Mandiri", "BRI", "BNI",
  "Krom Bank", "Bank Jago", "SeaBank",
];

function parseResetBalDigits(raw) {
  const d = String(raw || "").replace(/\D+/g, "");
  return d ? (Number(d) || 0) : 0;
}

function formatResetBalDigits(raw) {
  const d = String(raw || "").replace(/\D+/g, "").replace(/^0+(?=\d)/, "");
  if (!d) return "";
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function openResetAllDataSheet() {
  const local = isLocalMode();
  const html = `
    <div class="form" id="resetDataForm">
      <p style="font-size:13px;line-height:1.5;color:var(--muted);margin-bottom:12px">
        ${local
          ? "Semua <b>Transaksi, Budget, Goal, Berulang, Hutang/Piutang, Crypto, Kantong &amp; Deposito</b>, serta <b>Api Streak</b> di browser ini akan dikosongkan ke 0."
          : "Semua <b>Transaksi, Budget, Goal, Berulang, Hutang/Piutang, Crypto, Kantong &amp; Deposito</b>, serta <b>Api Streak</b> di Google Sheet dan browser ini akan dikosongkan ke 0."}
      </p>
      <div class="setup-bal-note">
        ${local
          ? "Pengaturan &amp; Gemini API Key tetap tersimpan. Setelah kosong, Anda langsung bisa mengatur <b>Saldo Awal</b>."
          : "<b>Link Apps Script, Secret, Gemini API Key, dan pengaturan tetap sama</b> (tidak perlu deploy ulang). Setelah kosong, Anda langsung bisa mengatur <b>Saldo Awal</b>."}
      </div>
      <label class="switch-row" style="cursor:pointer;margin-bottom:10px">
        <div class="switch-text">
          <div class="switch-title" style="font-size:13.5px">Ikut hapus data Buku Resepsi</div>
          <div class="switch-sub">Hapus juga daftar Amplop &amp; Kado Resepsi (default tidak dihapus).</div>
        </div>
        <span class="switch">
          <input type="checkbox" id="resetIncludeRec" />
          <span class="track"></span>
        </span>
      </label>
      <div id="resetErrBox" class="hidden" style="margin-bottom:12px;padding:10px 12px;border-radius:14px;background:var(--expense-soft);color:var(--expense);font-size:12.5px;font-weight:700;line-height:1.45">
        <div id="resetErrMsg"></div>
        <button type="button" class="btn btn-soft btn-sm hidden" id="resetCopyCodeBtn" style="margin-top:8px;width:100%">📋 Salin Code.gs v10 Terbaru</button>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="resetCancelBtn">Batal</button>
        <button type="button" class="btn btn-danger" id="resetConfirmBtn" style="flex:1">Ya, Reset ke 0</button>
      </div>
    </div>`;

  openSheet("Reset Data & Mulai dari 0", html, (body) => {
    const cancelBtn = body.querySelector("#resetCancelBtn");
    const confirmBtn = body.querySelector("#resetConfirmBtn");
    const includeRecEl = body.querySelector("#resetIncludeRec");
    const errBox = body.querySelector("#resetErrBox");
    const errMsg = body.querySelector("#resetErrMsg");
    const copyCodeBtn = body.querySelector("#resetCopyCodeBtn");

    cancelBtn.addEventListener("click", () => closeSheet());
    copyCodeBtn.addEventListener("click", () => copyCodeGs(copyCodeBtn));

    confirmBtn.addEventListener("click", async () => {
      const includeReception = !!(includeRecEl && includeRecEl.checked);
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = local ? "Mereset data lokal..." : "Mengosongkan Google Sheet...";
      errBox.classList.add("hidden");
      copyCodeBtn.classList.add("hidden");

      try {
        if (!local) {
          const ep = envelopeEndpoint();
          const usesCustomEnv = !!(ep.url && (ep.url !== state.url || ep.secret !== state.secret));
          let res;
          try {
            res = await api.resetAllData({
              includeReception: includeReception && !usesCustomEnv,
              resetAccountPrefs: false,
            });
          } catch (apiErr) {
            const msg = String((apiErr && apiErr.message) || "");
            if (/missing transaction/i.test(msg)) {
              const outdated = new Error("Apps Script Anda masih versi lama (< v10). Salin Code.gs v10 terbaru, tempel di Apps Script lalu Deploy → Manage deployments → Edit → New version, kemudian coba reset lagi.");
              outdated.isOutdated = true;
              throw outdated;
            }
            throw apiErr;
          }
          if (!res || res.ok === false || (Number(res.apiVersion) > 0 && Number(res.apiVersion) < 10)) {
            const outdated = new Error("Apps Script Anda masih versi lama (< v10). Salin Code.gs v10 terbaru, tempel di Apps Script lalu Deploy → Manage deployments → Edit → New version, kemudian coba reset lagi.");
            outdated.isOutdated = true;
            throw outdated;
          }
          if (includeReception && usesCustomEnv) {
            await callApiAt(ep, "resetAllData", { includeReception: true, resetAccountPrefs: false });
          }
        }

        // Bersihkan state lokal & cache browser tanpa mengubah URL/Secret/Gemini/pengaturan
        state.transactions = [];
        state.budgets = [];
        state.goals = [];
        state.recurring = [];
        state.debts = [];
        state.debtPayments = [];
        state.crypto = [];
        state.bankPockets = [];
        state.bankDeposits = [];
        if (includeReception) {
          state.envelopes = [];
          state.gifts = [];
        }
        saveNoSpendDates([]);
        saveNoSpendPending({});
        localRev++;
        saveCache();
        render();
        toast(local ? "Semua data lokal berhasil direset ke 0 ✓" : "Data Google Sheet & web berhasil direset ke 0 ✓");
        openPostResetInitialBalanceSheet();
      } catch (err) {
        errMsg.textContent = (err && err.message) || "Gagal mereset data.";
        errBox.classList.remove("hidden");
        if (err && err.isOutdated) copyCodeBtn.classList.remove("hidden");
        confirmBtn.disabled = false;
        cancelBtn.disabled = false;
        confirmBtn.textContent = "Ya, Reset ke 0";
      }
    });
  });
}

function openPostResetInitialBalanceSheet() {
  const local = isLocalMode();
  const rows = [
    { wallet: "Tunai", amountRaw: "" },
    { wallet: "BCA", amountRaw: "" },
    { wallet: "DANA", amountRaw: "" },
  ];

  const html = `
    <div class="form" id="postResetBalForm">
      <p class="setup-bal-note">
        ${local
          ? "Semua data sudah bersih ke 0 ✓ Isi saldo dompet/bank saat ini agar <b>Total Aset</b> langsung akurat (tidak menambah pemasukan bulan ini)."
          : "Semua data sudah bersih ke 0 ✓ Isi saldo dompet/bank saat ini agar <b>Total Aset</b> langsung akurat (tidak menambah pemasukan bulan ini) dan tersinkron ke Google Sheet yang sama."}
      </p>
      <div class="field-label">Pilih Dompet / Bank</div>
      <div class="setup-bal-chips" id="prBalChips"></div>
      <div class="setup-bal-custom-row">
        <input type="text" id="prBalCustomInput" placeholder="Dompet/Bank lain (mis. Jenius)" autocomplete="off" />
        <button type="button" class="btn btn-soft btn-sm" id="prBalCustomAddBtn">+ Tambah</button>
      </div>
      <div class="setup-bal-rows" id="prBalRows"></div>
      <div class="setup-bal-total-bar">
        <span>Total Aset Awal</span>
        <b id="prBalTotal">Rp 0</b>
      </div>
      <button type="button" class="btn btn-primary btn-block" id="prBalSaveBtn">Simpan Saldo Awal</button>
      <button type="button" class="btn btn-ghost btn-block setup-bal-skip-btn" id="prBalSkipBtn">Lewati (Mulai dari Rp 0)</button>
    </div>`;

  openSheet("Atur Saldo Awal 💰", html, (body) => {
    const chipsEl = body.querySelector("#prBalChips");
    const rowsEl = body.querySelector("#prBalRows");
    const totalEl = body.querySelector("#prBalTotal");
    const customInp = body.querySelector("#prBalCustomInput");
    const customAddBtn = body.querySelector("#prBalCustomAddBtn");
    const saveBtn = body.querySelector("#prBalSaveBtn");
    const skipBtn = body.querySelector("#prBalSkipBtn");

    function updateTotal() {
      const sum = rows.reduce((acc, r) => acc + parseResetBalDigits(r.amountRaw), 0);
      totalEl.textContent = fmtRpRaw(sum);
      saveBtn.textContent = sum > 0 ? "Simpan Saldo Awal" : "Mulai dari Rp 0";
    }

    function renderRows() {
      const selectedSet = new Set(rows.map((r) => r.wallet.toLowerCase()));
      chipsEl.innerHTML = POST_RESET_QUICK_WALLETS.map((w) => {
        const active = selectedSet.has(w.toLowerCase());
        return `<button type="button" class="setup-bal-chip ${active ? "active" : ""}" data-pr-chip="${esc(w)}">${active ? "✓" : "+"} ${esc(w)}</button>`;
      }).join("");
      chipsEl.querySelectorAll("[data-pr-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const w = btn.dataset.prChip;
          const idx = rows.findIndex((r) => sameText(r.wallet, w));
          if (idx >= 0) rows.splice(idx, 1);
          else rows.push({ wallet: w, amountRaw: "" });
          renderRows();
        });
      });

      rowsEl.innerHTML = rows.map((row, idx) => `
        <div class="setup-bal-row">
          <div class="setup-bal-row-top">
            <b>${esc(row.wallet)}</b>
            <button type="button" class="setup-bal-del" data-pr-del="${idx}" aria-label="Hapus ${esc(row.wallet)}">✕</button>
          </div>
          <div class="setup-bal-input-wrap">
            <span>Rp</span>
            <input type="text" inputmode="numeric" data-pr-amt="${idx}" value="${esc(row.amountRaw)}" placeholder="0" autocomplete="off" />
          </div>
        </div>`).join("");

      rowsEl.querySelectorAll("[data-pr-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          rows.splice(Number(btn.dataset.prDel), 1);
          renderRows();
        });
      });
      rowsEl.querySelectorAll("[data-pr-amt]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const idx = Number(inp.dataset.prAmt);
          const formatted = formatResetBalDigits(inp.value);
          inp.value = formatted;
          if (rows[idx]) rows[idx].amountRaw = formatted;
          updateTotal();
        });
      });
      updateTotal();
    }

    const addCustom = () => {
      const clean = String(customInp.value || "").trim();
      if (!clean) return;
      const st = accountStyle(clean);
      const canon = st && st.logoKey !== "custom" && !/^tabungan\b/i.test(clean) ? st.name : clean;
      if (!rows.some((r) => sameText(r.wallet, canon))) {
        rows.push({ wallet: canon, amountRaw: "" });
      }
      customInp.value = "";
      renderRows();
    };
    customAddBtn.addEventListener("click", addCustom);
    customInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); addCustom(); }
    });

    skipBtn.addEventListener("click", () => {
      closeSheet();
      toast("Siap mulai mencatat dari Rp 0 ✓");
    });

    saveBtn.addEventListener("click", async () => {
      const entries = rows
        .map((r) => ({ wallet: String(r.wallet || "").trim(), amount: parseResetBalDigits(r.amountRaw) }))
        .filter((r) => r.wallet);
      const today = todayIso();
      const nowDt = new Date();
      const jam = `${pad2(nowDt.getHours())}:${pad2(nowDt.getMinutes())}`;
      const initialTxs = entries
        .filter((e) => e.amount > 0)
        .map((e) => ({
          id: uuid(),
          tanggal: today,
          jam,
          tipe: "Pemasukan",
          kategori: "Saldo Awal",
          merchant: `Saldo Awal ${e.wallet}`,
          deskripsi: "Penyesuaian saldo awal setelah reset data",
          jumlah: e.amount,
          sumber: "saldo-awal",
          akun: e.wallet,
        }));

      saveBtn.disabled = true;
      skipBtn.disabled = true;
      saveBtn.textContent = "Menyimpan saldo awal...";
      try {
        entries.forEach((e) => addAddedAccount(e.wallet));
        if (!local) {
          for (const tx of initialTxs) {
            await callApi("save", { transaction: tx, notify: false });
          }
          if (entries.length > 0) markAccountPrefsDirtyAndPush();
        }
        initialTxs.forEach((tx) => state.transactions.unshift(tx));
        localRev++;
        saveCache();
        render();
        closeSheet();
        toast(initialTxs.length > 0
          ? `Saldo awal ${initialTxs.length} dompet berhasil disimpan ✓`
          : "Siap mulai mencatat dari Rp 0 ✓");
      } catch (err) {
        toast((err && err.message) || "Gagal menyimpan saldo awal.", "error");
        saveBtn.disabled = false;
        skipBtn.disabled = false;
        updateTotal();
      }
    });

    renderRows();
  });
}

// ---------------- UI: sheet, toast, konfirmasi ----------------
let sheetOpen = false;
let lastFocus = null;
let sheetCleanup = null;

function setSheetCleanup(fn) {
  if (typeof sheetCleanup === "function") {
    try { sheetCleanup(); } catch (e) { /* abaikan */ }
  }
  sheetCleanup = typeof fn === "function" ? fn : null;
}

function openSheet(title, html, onMount, { wide = false } = {}) {
  setSheetCleanup(null);
  const root = document.getElementById("sheet");
  root.querySelector(".sheet").classList.toggle("sheet-wide", wide);
  document.getElementById("sheetTitle").textContent = title;
  const body = document.getElementById("sheetBody");
  body.innerHTML = html;
  if (!sheetOpen) {
    lastFocus = document.activeElement;
    history.pushState({ ckSheet: true }, "");
  }
  sheetOpen = true;
  root.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  root.querySelector(".sheet").scrollTop = 0;
  if (onMount) onMount(body);
  const first = body.querySelector("[autofocus]") || body.querySelector("input, select, textarea, button");
  if (first && window.matchMedia("(pointer: fine)").matches) setTimeout(() => first.focus(), 30);
}

function hideSheet() {
  setSheetCleanup(null);
  sheetOpen = false;
  document.getElementById("sheet").classList.add("hidden");
  document.getElementById("sheetBody").innerHTML = "";
  document.body.style.overflow = "";
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

function closeSheet() {
  if (!sheetOpen) return;
  if (history.state && history.state.ckSheet) history.back(); // popstate → hideSheet
  else hideSheet();
}

let toastTimer = null;
function toast(msg, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "toast" + (type === "error" ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), type === "error" ? 5200 : 2600);
}

function askConfirm(message, { yes = "Ya, hapus", emoji = "🗑️" } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById("confirm");
    document.getElementById("confirmText").textContent = message;
    document.getElementById("confirmEmoji").textContent = emoji;
    const yesBtn = document.getElementById("confirmYes");
    const noBtn = document.getElementById("confirmNo");
    yesBtn.textContent = yes;
    root.classList.remove("hidden");
    const done = (val) => {
      root.classList.add("hidden");
      yesBtn.onclick = null;
      noBtn.onclick = null;
      root.onclick = null;
      document.removeEventListener("keydown", onKey, true);
      resolve(val);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
    yesBtn.onclick = () => done(true);
    noBtn.onclick = () => done(false);
    root.onclick = (e) => { if (e.target === root) done(false); };
    document.addEventListener("keydown", onKey, true);
    noBtn.focus();
  });
}

async function withBusy(btn, label, fn) {
  if (!btn) return fn();
  const original = btn.innerHTML;
  const form = btn.closest("form") || btn.closest(".sheet-body");
  const buttons = form ? [...form.querySelectorAll("button")] : [btn];
  buttons.forEach((b) => { b.disabled = true; });
  btn.innerHTML = `<span class="spinner" style="width:16px;height:16px;border-width:3px"></span> ${esc(label)}`;
  try {
    return await fn();
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
    btn.innerHTML = original;
  }
}

function setFormError(root, msg) {
  const el = root.querySelector(".form-error");
  if (el) el.textContent = msg || "";
}

// ---------------- Input nominal ----------------
function formatAmountText(n) { return n > 0 ? Math.round(n).toLocaleString("id-ID") : ""; }
function bindAmountInput(input) {
  input.addEventListener("input", () => {
    const digits = input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13);
    input.value = digits ? Number(digits).toLocaleString("id-ID") : "";
  });
}
function readAmount(input) {
  const d = input.value.replace(/\D/g, "");
  return d ? Number(d) : 0;
}
function amountFieldHtml(id, value, label = "Jumlah", extraClass = "") {
  return `
    <label class="field ${extraClass}">
      <span class="field-label">${esc(label)}</span>
      <span class="amount-wrap"><span>Rp</span><input id="${id}" inputmode="numeric" autocomplete="off" placeholder="0" value="${esc(formatAmountText(value))}" aria-label="${esc(label)} dalam rupiah" /></span>
    </label>`;
}

function pickGroup(id, items, selected) {
  return `<div class="chip-grid" id="${id}" role="radiogroup">${items.map((it) => `
    <button type="button" class="pick ${it.isAccount ? "pick-acct " : ""}${sameText(it.value, selected) ? "active" : ""}" data-value="${esc(it.value)}" role="radio" aria-checked="${sameText(it.value, selected)}">
      ${it.logoHtml ? it.logoHtml : (it.emoji ? `<span class="emo" aria-hidden="true">${it.emoji}</span>` : (it.dot ? `<span class="dot" style="background:${it.dot}"></span>` : ""))}${esc(it.label || it.value)}
    </button>`).join("")}</div>`;
}
function bindPickGroup(root, id, onChange) {
  const group = root.querySelector("#" + id);
  group.addEventListener("click", (e) => {
    const btn = e.target.closest(".pick");
    if (!btn || btn.disabled) return;
    group.querySelectorAll(".pick").forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-checked", String(b === btn)); });
    onChange(btn.dataset.value);
  });
}
function categoryItems() {
  return allCategoryNamesWeb().map((c) => {
    const st = categoryStyle(c);
    return st.svgPath
      ? { value: c, logoHtml: `<span class="emo" style="display:inline-flex;align-items:center" aria-hidden="true">${categoryIconHtml(c, 15)}</span>` }
      : { value: c, emoji: st.emoji };
  });
}
function accountItems(names = allAccountNames()) {
  return names.map((a) => ({ value: a, isAccount: true, logoHtml: accountLogoHtml(a, 18) }));
}

function merchantDatalist() {
  const seen = new Map();
  sortTxDesc(state.transactions.filter((t) => !isTransfer(t) && t.merchant.trim())).forEach((t) => {
    const k = t.merchant.trim().toLowerCase();
    if (!seen.has(k)) seen.set(k, t);
  });
  return seen;
}

// ---------------- Menu tambah (FAB), Scan Struk AI & Suara AI ----------------
function openAddMenu() {
  if (state.businessMode) return openBusinessTxForm();
  if (state.page === "envelopes") return state.envTab === "out" ? openGiftForm() : openEnvelopeForm();
  openSheet("Tambah apa hari ini? ✨", `
    <div class="action-list">
      <button class="action-row" type="button" data-add="scan"><span class="emo" style="--cbg:#E0F2FE" aria-hidden="true">📷</span><div><b>Scan Struk / Bukti Transfer AI</b><span>Kamera langsung, unggah gambar, tempel foto, atau teks</span></div></button>
      <button class="action-row" type="button" data-add="voice"><span class="emo" style="--cbg:#D1FAE5" aria-hidden="true">🎙️</span><div><b>Catat Suara AI / Cepat</b><span>Bicara atau ketik kalimat transaksi otomatis</span></div></button>
      <button class="action-row" type="button" data-add="Pengeluaran"><span class="emo" style="--cbg:#FFE4E6" aria-hidden="true">🛍️</span><div><b>Catat Pengeluaran</b><span>Belanja, makan, tagihan, dll.</span></div></button>
      <button class="action-row" type="button" data-add="Pemasukan"><span class="emo" style="--cbg:#D1FAE5" aria-hidden="true">💰</span><div><b>Catat Pemasukan</b><span>Gaji, bonus, uang masuk lainnya</span></div></button>
      <button class="action-row" type="button" data-add="transfer"><span class="emo" style="--cbg:#EFE4FF" aria-hidden="true">🔁</span><div><b>Pindah Saldo</b><span>Transfer antar akun / dompet</span></div></button>
      <button class="action-row" type="button" data-add="envelope"><span class="emo" style="--cbg:#FCE7F3" aria-hidden="true">💌</span><div><b>Catat Amplop Resepsi</b><span>Buku tamu, nama, alamat &amp; nominal amplop</span></div></button>
    </div>`);
}

function matchWalletWeb(text) {
  if (window.CatalystCatalog) return window.CatalystCatalog.matchWallet(text);
  const clean = String(text || "").trim();
  if (!clean) return null;
  return null;
}

function normalizeAiParsedTx(rawObj, fallbackText = "", sumber = "scan-ai") {
  const obj = rawObj && typeof rawObj === "object" ? rawObj : {};
  const matchedWallet = matchWalletWeb(obj.akun) || matchWalletWeb(fallbackText) || (obj.akun ? String(obj.akun).trim() : "");
  const rawTotal = Number(String(obj.total || 0).replace(/[^\d.]/g, "")) || 0;
  const tipe = sameText(obj.tipe, "Pemasukan") ? "Pemasukan" : "Pengeluaran";
  const kat = allCategoryNamesWeb().find((c) => sameText(c, obj.kategori)) || (tipe === "Pemasukan" ? "Gaji" : "Lainnya");
  const tgl = parseIso(obj.tanggal) ? String(obj.tanggal).trim() : todayIso();
  return {
    id: uuid(),
    tipe,
    kategori: kat,
    akun: matchedWallet || "Tunai",
    merchant: String(obj.merchant || "").trim().slice(0, 80) || kat,
    deskripsi: String(obj.deskripsi || fallbackText || "").trim().slice(0, 140),
    jumlah: Math.round(rawTotal),
    tanggal: tgl,
    jam: nowHms(),
    sumber,
  };
}

async function compressImageFileToJpeg(fileOrBlob, maxDim = 1600, quality = 0.85) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca gambar."));
    reader.readAsDataURL(fileOrBlob);
  });
  const img = await new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error("Format gambar tidak dikenali browser."));
    im.src = dataUrl;
  });
  let w = img.naturalWidth || img.width || 800;
  let h = img.naturalHeight || img.height || 600;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const jpegUrl = canvas.toDataURL("image/jpeg", quality);
  return {
    dataUrl: jpegUrl,
    base64: jpegUrl.split(",")[1] || "",
    mimeType: "image/jpeg",
  };
}

function friendlyGeminiError(status, rawMsg) {
  const msg = String(rawMsg || "");
  const lower = msg.toLowerCase();
  if (lower.includes("reported as leaked") || lower.includes("leaked")) {
    return "API Key Gemini ini sudah diblokir Google karena terdeteksi bocor. Buat API Key baru gratis di aistudio.google.com/apikey lalu ganti di Pengaturan → Gemini AI Key.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || (status === 400 && lower.includes("api key"))) {
    return "API Key Gemini tidak valid. Periksa atau buat kunci baru di aistudio.google.com/apikey lalu simpan di Pengaturan.";
  }
  if (status === 429 || lower.includes("quota") || lower.includes("resource_exhausted")) {
    return "Kuota Gemini AI sedang penuh sementara. Coba lagi sebentar lagi.";
  }
  if (status === 403) {
    return "Akses Gemini AI ditolak (403). Periksa atau ganti API Key Gemini di Pengaturan.";
  }
  return msg || `Gemini HTTP ${status}`;
}

async function callGeminiJson(parts, temperature = 0.1) {
  const key = state.geminiKey || loadGeminiKey();
  if (!key) throw new Error("Isi Gemini API Key di Pengaturan untuk memakai AI Gemini.");
  const resp = await fetchGeminiGenerateContentWeb(key, {
    contents: [{ parts }],
    generationConfig: { temperature, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } },
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(friendlyGeminiError(resp.status, (data && data.error && data.error.message) || ""));
  const txt = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text || "{}";
  return JSON.parse(txt.replace(/^```json|^```|```$/gm, "").trim());
}

async function parseReceiptImageWithGemini(base64, mimeType = "image/jpeg") {
  const prompt = [
    "Kamu adalah asisten keuangan yang mengekstrak data dari foto struk belanja ATAU gambar bukti transfer M-Banking / E-Wallet Indonesia (seperti DANA, GoPay, OVO, ShopeePay, BCA, BRImo/BRI, Livin Mandiri, BNI/Wondr, SeaBank, Bank Jago, Krom Bank, Blu, BSI, CIMB OCTO, Flip, Jenius, Permata, BTN, NeoBank, QRIS, BI-FAST).",
    "Perhatikan logo, header, warna khas, atau teks aplikasi pengirim untuk mendeteksi dompet/bank sumber dana.",
    `Tanggal default jika tidak terbaca: ${todayIso()}.`,
    "Balas HANYA dengan JSON valid dengan skema:",
    `{"merchant": string, "tanggal": "yyyy-MM-dd", "total": number, "kategori": "Makanan|Belanja|Transportasi|Kesehatan|Hiburan|Tagihan|Gaji|Bonus|Lainnya", "deskripsi": string, "tipe": "Pengeluaran|Pemasukan", "akun": string}`,
  ].join("\n");
  const raw = await callGeminiJson([{ text: prompt }, { inlineData: { mimeType, data: base64 } }], 0.1);
  return normalizeAiParsedTx(raw, "", "scan-ai");
}

async function parseReceiptTextWeb(rawText) {
  const clean = String(rawText || "").trim();
  if (!clean) throw new Error("Teks bukti transfer masih kosong.");
  const key = state.geminiKey || loadGeminiKey();
  if (key) {
    try {
      const prompt = [
        "Ekstrak data transaksi dari teks bukti transfer M-Banking / E-Wallet / struk belanja Indonesia berikut:",
        `"""${clean}"""`,
        `Tanggal default jika tidak terbaca: ${todayIso()}.`,
        `Balas JSON: {"merchant": string, "tanggal": "yyyy-MM-dd", "total": number, "kategori": "Makanan|Belanja|Transportasi|Kesehatan|Hiburan|Tagihan|Gaji|Bonus|Lainnya", "deskripsi": string, "tipe": "Pengeluaran|Pemasukan", "akun": string}`,
      ].join("\n");
      const raw = await callGeminiJson([{ text: prompt }], 0.1);
      const parsed = normalizeAiParsedTx(raw, clean, "scan-ai");
      if (parsed.jumlah > 0) return { tx: parsed, usedAi: true };
    } catch (e) { /* fallback ke parser lokal */ }
  }
  const local = parseVoiceCommandWeb(clean);
  local.sumber = "scan-text";
  return { tx: local, usedAi: false };
}

function openScanReceiptModal() {
  let mode = "photo"; // "photo" | "camera" | "text"
  let activeStream = null;
  let parsed = null;
  let lastImgUrl = "";
  let lastImgBase64 = "";

  const stopCamera = () => {
    if (activeStream) {
      try { activeStream.getTracks().forEach((tr) => tr.stop()); } catch (e) {}
      activeStream = null;
    }
  };

  const hasKey = !!(state.geminiKey || loadGeminiKey());
  const html = `
    <div class="form">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <span class="ai-status-pill ${hasKey ? "" : "local"}">${hasKey ? "✨ Gemini Vision AI Aktif" : "⚠️ Gemini Key Belum Diisi"}</span>
        ${!hasKey ? `<button type="button" class="link-btn-plain" id="scanOpenCfgBtn">Atur di Pengaturan ›</button>` : ""}
      </div>
      <div class="seg seg-full" id="scanModeTabs" style="margin-bottom:10px">
        <button type="button" class="seg-btn active" data-scan-tab="photo">🖼️ Foto / Tempel</button>
        <button type="button" class="seg-btn" data-scan-tab="camera">📷 Kamera Live</button>
        <button type="button" class="seg-btn" data-scan-tab="text">📋 Teks Transfer</button>
      </div>

      <div id="scanPanePhoto">
        <label class="scan-drop" id="scanDropZone">
          <input type="file" id="scanFileInput" accept="image/*" capture="environment" class="hidden" />
          <span style="font-size:28px" aria-hidden="true">🧾</span>
          <b>Pilih Foto Struk / Bukti Transfer</b>
          <span style="font-size:12px;color:var(--muted)">Ketuk untuk kamera/galeri, seret gambar, atau tekan <kbd>Ctrl+V</kbd></span>
        </label>
        <div id="scanImgPreviewWrap" class="hidden" style="text-align:center;margin-bottom:10px"></div>
      </div>

      <div id="scanPaneCamera" class="hidden">
        <div class="scan-cam-box">
          <video id="scanVideo" class="scan-video" autoplay playsinline muted></video>
          <div class="scan-frame-guide" id="scanFrameGuide" aria-hidden="true"></div>
          <div class="scan-frame-hint" aria-hidden="true">Hanya area di dalam bingkai yang difoto</div>
        </div>
        <div class="scan-ctrls">
          <button type="button" class="btn btn-primary" id="scanSnapBtn">📸 Ambil Foto &amp; Scan</button>
        </div>
      </div>

      <div id="scanPaneText" class="hidden">
        <label class="field">
          <span class="field-label">Tempel Teks Bukti Transfer / Struk</span>
          <textarea id="scanTextArea" rows="4" placeholder="Contoh: Transfer berhasil Rp 150.000 dari SeaBank ke Budi..."></textarea>
        </label>
        <button type="button" class="btn btn-primary btn-block" id="scanTextAnalyzeBtn">✨ Analisis Teks</button>
      </div>

      <div class="form-error" id="scanErr" role="alert"></div>
      <div id="scanResultWrap"></div>
    </div>`;

  openSheet("Scan Struk & Bukti Transfer AI 📷", html, (body) => {
    const errEl = body.querySelector("#scanErr");
    const resWrap = body.querySelector("#scanResultWrap");
    const dropZone = body.querySelector("#scanDropZone");
    const fileInput = body.querySelector("#scanFileInput");
    const imgWrap = body.querySelector("#scanImgPreviewWrap");
    const videoEl = body.querySelector("#scanVideo");

    const openCfg = body.querySelector("#scanOpenCfgBtn");
    if (openCfg) openCfg.addEventListener("click", () => { closeSheet(); goTo("settings"); });

    const renderScanResult = (tx, note) => {
      parsed = tx;
      const cs = categoryStyle(tx.kategori);
      const inc = tx.tipe === "Pemasukan";
      resWrap.innerHTML = `
        <div class="voice-preview">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span class="badge badge-info">${esc(note)}</span>
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800">
              ${accountLogoHtml(tx.akun, 20)} ${esc(tx.akun)}
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="tx-ico" style="--c:${cs.c};--cbg:${cs.bg}">${cs.emoji}</span>
            <div style="flex:1;min-width:0">
              <div style="font-weight:900;font-size:15px">${esc(tx.merchant)}</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700">${esc(tx.kategori)} · ${esc(dateLabel(tx.tanggal, true))}</div>
              ${tx.deskripsi ? `<div style="font-size:11.5px;color:var(--muted);margin-top:2px">${esc(tx.deskripsi)}</div>` : ""}
            </div>
            <div class="tx-amt ${inc ? "amt-in" : "amt-out"}" style="font-size:17px">${inc ? "+" : "−"} ${esc(fmtRpRaw(tx.jumlah))}</div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" id="scanEditBtn">Edit Lengkap</button>
            <button type="button" class="btn btn-primary" id="scanSaveBtn" ${tx.jumlah > 0 ? "" : "disabled"}>Simpan Langsung ✓</button>
          </div>
        </div>`;

      resWrap.querySelector("#scanEditBtn").addEventListener("click", () => {
        if (parsed.akun) addAddedAccount(parsed.akun);
        openTxForm({ prefill: { ...parsed, _photoDataUrl: lastImgUrl, _photoBase64: lastImgBase64 } });
      });
      resWrap.querySelector("#scanSaveBtn").addEventListener("click", async (e) => {
        errEl.textContent = "";
        if (!(parsed.jumlah > 0)) return (errEl.textContent = "Nominal tidak terbaca, klik Edit Lengkap.");
        const isCreditAcct = sameText(parsed.akun, "Kartu Kredit") ||
          /kredivo|paylater/i.test(parsed.akun || "") ||
          (state.creditCards || []).some((c) => c.active !== false && sameText(c.linkedAccount || c.name, parsed.akun));
        if (parsed.tipe === "Pengeluaran" && !isCreditAcct) {
          const avail = balanceOf(parsed.akun);
          if (avail <= 0) return (errEl.textContent = `Saldo ${parsed.akun} kosong. Pilih dompet lain lewat Edit Lengkap.`);
          if (parsed.jumlah > avail) return (errEl.textContent = `Saldo ${parsed.akun} tidak cukup (sisa ${fmtRpRaw(avail)}).`);
        }
        try {
          addAddedAccount(parsed.akun);
          await withBusy(e.currentTarget, "Menyimpan...", async () => {
            ensureOnline();
            if (lastImgUrl && parsed.id) {
              await receiptPhotoDb.put(parsed.id, lastImgUrl).catch(() => {});
              if (!isLocalMode() && lastImgBase64) {
                try {
                  const up = await api.uploadReceiptPhoto(parsed.id, lastImgBase64, `struk_${parsed.id}.jpg`);
                  if (up && up.ok && up.fileId) parsed.receiptCloudId = up.fileId;
                } catch (upErr) { /* fallback tetap tersimpan lokal */ }
              }
            }
            await api.saveTx(parsed);
          });
          upsertById(state.transactions, normalizeTx(parsed));
          closeSheet();
          toast(lastImgUrl ? "Hasil scan & foto struk tersimpan ✨" : "Hasil scan tersimpan ✨");
          commitLocal();
        } catch (err) { errEl.textContent = err.message; }
      });
    };

    const analyzeBlob = async (blob) => {
      errEl.textContent = "";
      resWrap.innerHTML = `<div class="hint" style="padding:12px;text-align:center">⏳ Gemini AI sedang membaca struk / bukti transfer...</div>`;
      try {
        const comp = await compressImageFileToJpeg(blob);
        lastImgUrl = comp.dataUrl;
        lastImgBase64 = comp.base64;
        imgWrap.classList.remove("hidden");
        imgWrap.innerHTML = `<img src="${comp.dataUrl}" alt="Preview struk" class="scan-preview-img" />`;
        const tx = await parseReceiptImageWithGemini(comp.base64, comp.mimeType);
        renderScanResult(tx, "✨ Hasil Scan AI Gemini");
      } catch (err) {
        resWrap.innerHTML = "";
        errEl.textContent = err.message;
      }
    };

    const startCamera = async () => {
      errEl.textContent = "";
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        errEl.textContent = "Kamera live tidak tersedia di browser ini; gunakan tab Foto / Tempel.";
        return;
      }
      try {
        stopCamera();
        activeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        videoEl.srcObject = activeStream;
      } catch (err) {
        errEl.textContent = "Izin kamera ditolak atau tidak ditemukan (" + err.message + ").";
      }
    };

    const onPaste = (ev) => {
      if (mode !== "photo") return;
      const items = ev.clipboardData && ev.clipboardData.items ? [...ev.clipboardData.items] : [];
      const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
      if (imgItem) {
        ev.preventDefault();
        analyzeBlob(imgItem.getAsFile());
      }
    };
    document.addEventListener("paste", onPaste);
    setSheetCleanup(() => {
      stopCamera();
      document.removeEventListener("paste", onPaste);
    });

    body.querySelectorAll("[data-scan-tab]").forEach((btn) => btn.addEventListener("click", () => {
      mode = btn.dataset.scanTab;
      body.querySelectorAll("[data-scan-tab]").forEach((b) => b.classList.toggle("active", b === btn));
      body.querySelector("#scanPanePhoto").classList.toggle("hidden", mode !== "photo");
      body.querySelector("#scanPaneCamera").classList.toggle("hidden", mode !== "camera");
      body.querySelector("#scanPaneText").classList.toggle("hidden", mode !== "text");
      errEl.textContent = "";
      if (mode === "camera") startCamera(); else stopCamera();
    }));

    fileInput.addEventListener("change", (e) => {
      if (e.target.files[0]) analyzeBlob(e.target.files[0]);
    });
    dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag");
      if (e.dataTransfer.files[0]) analyzeBlob(e.dataTransfer.files[0]);
    });

    body.querySelector("#scanSnapBtn").addEventListener("click", () => {
      if (!videoEl || !videoEl.videoWidth) return (errEl.textContent = "Kamera belum siap.");
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const vidRect = videoEl.getBoundingClientRect();
      const guideEl = body.querySelector("#scanFrameGuide");
      const guideRect = guideEl ? guideEl.getBoundingClientRect() : null;

      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (guideRect && vidRect.width > 0 && vidRect.height > 0) {
        // Pemetaan balik persis dari object-fit: cover pada <video> ke koordinat asli frame video
        const scale = Math.max(vidRect.width / vw, vidRect.height / vh);
        const dispW = vw * scale;
        const dispH = vh * scale;
        const offX = (dispW - vidRect.width) / 2;
        const offY = (dispH - vidRect.height) / 2;

        const relLeft = Math.max(0, guideRect.left - vidRect.left);
        const relTop = Math.max(0, guideRect.top - vidRect.top);
        const relRight = Math.min(vidRect.width, guideRect.right - vidRect.left);
        const relBottom = Math.min(vidRect.height, guideRect.bottom - vidRect.top);

        sx = Math.max(0, Math.min(vw - 1, Math.round((relLeft + offX) / scale)));
        sy = Math.max(0, Math.min(vh - 1, Math.round((relTop + offY) / scale)));
        const ex = Math.max(sx + 1, Math.min(vw, Math.round((relRight + offX) / scale)));
        const ey = Math.max(sy + 1, Math.min(vh, Math.round((relBottom + offY) / scale)));
        sw = Math.max(1, ex - sx);
        sh = Math.max(1, ey - sy);
      }

      const c = document.createElement("canvas");
      c.width = sw;
      c.height = sh;
      c.getContext("2d").drawImage(videoEl, sx, sy, sw, sh, 0, 0, sw, sh);
      c.toBlob((blob) => {
        if (blob) {
          stopCamera();
          mode = "photo";
          body.querySelectorAll("[data-scan-tab]").forEach((b) => b.classList.toggle("active", b.dataset.scanTab === "photo"));
          body.querySelector("#scanPanePhoto").classList.remove("hidden");
          body.querySelector("#scanPaneCamera").classList.add("hidden");
          analyzeBlob(blob);
        }
      }, "image/jpeg", 0.9);
    });

    body.querySelector("#scanTextAnalyzeBtn").addEventListener("click", async () => {
      errEl.textContent = "";
      const txt = body.querySelector("#scanTextArea").value.trim();
      if (!txt) return (errEl.textContent = "Tempel teks bukti transfer terlebih dahulu.");
      resWrap.innerHTML = `<div class="hint" style="padding:10px">⏳ Menganalisis teks...</div>`;
      try {
        const { tx, usedAi } = await parseReceiptTextWeb(txt);
        renderScanResult(tx, usedAi ? "✨ Analisis Teks Gemini AI" : "⚡ Analisis Teks Lokal");
      } catch (err) {
        resWrap.innerHTML = "";
        errEl.textContent = err.message;
      }
    });

    if (lastImgUrl) imgWrap.classList.remove("hidden");
  }, { wide: true });
}

function parseSpokenAmountWeb(lower) {
  if (lower.includes("setengah juta")) return 500000;
  let m = /(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/.exec(lower);
  if (m) return Math.round(Number(m[1].replace(",", ".")) * 1000000);
  m = /(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k)\b/.exec(lower);
  if (m) return Math.round(Number(m[1].replace(",", ".")) * 1000);
  const words = { satu: 1, se: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
  let total = 0, cur = 0, hit = false;
  for (const tok of lower.replace(/-/g, " ").split(/\s+/)) {
    if (tok === "seribu") { cur += 1000; hit = true; }
    else if (tok === "seratus") { cur += 100; hit = true; }
    else if (tok === "sepuluh") { cur += 10; hit = true; }
    else if (tok === "sebelas") { cur += 11; hit = true; }
    else if (tok === "belas") { cur += 10; hit = true; }
    else if (tok === "puluh") { cur = (cur || 1) * 10; hit = true; }
    else if (tok === "ratus") { cur = (cur || 1) * 100; hit = true; }
    else if (tok === "ribu" || tok === "rb") { total += (cur || 1) * 1000; cur = 0; hit = true; }
    else if (tok === "juta" || tok === "jt") { total += (cur || 1) * 1000000; cur = 0; hit = true; }
    else if (tok in words) { cur += words[tok]; hit = true; }
  }
  if (hit && total + cur >= 100) return Math.round(total + cur);
  if (lower.includes("gocap") || lower.includes("goban")) return 50000;
  if (lower.includes("ceban")) return 10000;
  if (lower.includes("goceng")) return 5000;
  if (lower.includes("seceng")) return 1000;
  m = /(?:rp\.?\s*)?(\d[\d.,]*)/i.exec(lower);
  if (m) {
    const n = Number(m[1].replace(/[.,]/g, ""));
    if (n > 0) return n;
  }
  return 0;
}

const VOICE_SEMANTIC_CLUSTERS_WEB = [
  { hints: ["kopi", "ngopi", "coffee", "kafe", "cafe", "minuman", "boba", "teh"], kw: ["kopi", "ngopi", "coffee", "latte", "americano", "espresso", "cappuccino", "matcha", "kenangan", "janji jiwa", "fore", "starbucks", "tuku", "mixue", "chatime", "boba", "es teh", "kafe", "cafe", "warkop"] },
  { hints: ["kucing", "anabul", "pet", "hewan", "anjing", "peliharaan"], kw: ["kucing", "anabul", "whiskas", "royal canin", "pasir kucing", "petshop", "pet shop", "grooming", "dokter hewan", "vet", "pakan", "wet food", "dry food", "anjing"] },
  { hints: ["skincare", "kosmetik", "kecantikan", "beauty", "perawatan", "salon", "barber"], kw: ["skincare", "skinker", "sunscreen", "serum", "toner", "moisturizer", "facial wash", "sabun muka", "kosmetik", "makeup", "make up", "lipstik", "bedak", "salon", "potong rambut", "barber", "parfum", "sociolla"] },
  { hints: ["sedekah", "infak", "infaq", "zakat", "donasi", "amal", "sosial"], kw: ["sedekah", "shodaqoh", "infak", "infaq", "zakat", "donasi", "amal", "kotak amal", "masjid", "jumat berkah", "yatim", "sumbangan", "kitabisa"] },
  { hints: ["rokok", "vape", "tembakau", "udud"], kw: ["rokok", "udud", "sampoerna", "surya", "gudang garam", "marlboro", "djarum", "vape", "liquid", "coil", "cartridge", "pod", "foom"] },
  { hints: ["olahraga", "gym", "fitness", "sport", "lari", "futsal", "badminton", "padel"], kw: ["gym", "fitness", "olahraga", "futsal", "badminton", "bulutangkis", "padel", "tenis", "renang", "lari", "sepeda", "sewa lapangan", "whey", "protein"] },
  { hints: ["anak", "bayi", "balita", "susu", "sekolah", "pendidikan", "kuliah", "kursus"], kw: ["popok", "pampers", "diapers", "susu formula", "susu anak", "mainan", "uang saku", "jajan anak", "spp", "uang sekolah", "les", "kursus", "bimbel", "ukt", "kuliah"] },
  { hints: ["motor", "mobil", "kendaraan", "servis", "bengkel", "bensin", "bbm", "parkir"], kw: ["oli", "ganti oli", "servis", "service", "bengkel", "cuci motor", "cuci mobil", "tambal ban", "pertamax", "pertalite", "pertamina", "shell", "bensin", "bbm", "spbu", "tol", "parkir"] },
  { hints: ["orang tua", "ortu", "keluarga", "mama", "ibu", "ayah", "bapak", "istri", "suami", "pasangan", "pacar", "kencan", "dating"], kw: ["orang tua", "ortu", "mama", "ibu", "bapak", "ayah", "keluarga", "kiriman rumah", "istri", "suami", "pasangan", "pacar", "ngedate", "kencan", "anniversary"] },
  { hints: ["laundry", "londri", "cuci", "rumah", "kos", "kost", "kontrakan", "sewa"], kw: ["laundry", "londri", "cuci baju", "setrika", "bayar kos", "bayar kost", "uang kos", "kontrakan", "sewa kamar", "galon", "aqua", "gas elpiji", "lpg", "token listrik"] },
  { hints: ["hobi", "game", "gaming", "topup", "top up", "buku", "koleksi", "musik"], kw: ["top up", "topup", "diamond", "mobile legends", "mlbb", "valorant", "steam", "genshin", "komik", "novel", "gramedia", "konser", "gitar"] },
  { hints: ["nikah", "wedding", "resepsi", "kondangan", "kado", "hadiah"], kw: ["kondangan", "amplop", "kado", "hadiah", "nikah", "wedding", "seserahan", "resepsi", "ulang tahun", "ultah"] },
  { hints: ["bisnis", "usaha", "jualan", "modal", "stok", "bahan", "kerja", "kantor"], kw: ["modal usaha", "stok barang", "bahan baku", "packing", "lakban", "kardus", "ongkir", "iklan", "ads", "kantor", "print", "fotokopi", "atk"] },
  { hints: ["jajan", "cemilan", "camilan", "snack", "martabak", "eskrim", "es krim"], kw: ["jajan", "cemilan", "camilan", "snack", "martabak", "seblak", "cilok", "batagor", "gorengan", "eskrim", "es krim", "donat", "kue", "roti", "bakery"] },
];
const VOICE_STOP_WORDS_WEB = new Set(["dan", "atau", "yang", "untuk", "buat", "dari", "ke", "di", "pakai", "pake", "lewat", "via", "beli", "bayar", "uang", "biaya", "dana", "masuk", "keluar", "transaksi", "kategori", "tadi", "kemarin", "hari", "ini", "barusan", "ribu", "juta", "rupiah", "rp"]);

function normVoiceTxtWeb(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function escapeReWeb(s) {
  return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function levAtMost1Web(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; }
    else {
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}
function matchVoiceByNameListWeb(cueNorm, names) {
  if (!cueNorm) return null;
  const cueTokens = cueNorm.split(" ").filter(Boolean);
  const sorted = names.map((n) => String(n || "").trim()).filter(Boolean).sort((a, b) => b.length - a.length);
  for (const cand of sorted) {
    const nc = normVoiceTxtWeb(cand);
    if (cueNorm === nc || cueNorm.startsWith(nc + " ") || cueNorm.includes(" " + nc + " ") || cueNorm.endsWith(" " + nc)) return cand;
  }
  for (const cand of sorted) {
    const nc = normVoiceTxtWeb(cand);
    const cToks = nc.split(" ").filter((t) => t.length >= 3 && !VOICE_STOP_WORDS_WEB.has(t));
    if (cToks.length && cToks.some((ct) => cueTokens.some((t) => t === ct || (ct.length >= 5 && levAtMost1Web(t, ct))))) return cand;
  }
  return null;
}
function scoreCustomCategoryWeb(normSpeech, customCats, minScore = 45) {
  if (!normSpeech || !customCats.length) return null;
  const speechTokens = normSpeech.split(" ").filter(Boolean);
  let bestName = null, bestScore = 0;
  for (const c of customCats) {
    const cleanName = String(c.name || "").trim();
    const normName = normVoiceTxtWeb(cleanName);
    if (!normName) continue;
    let score = 0;
    if (new RegExp(`(?:^|\\s)${escapeReWeb(normName)}(?:\\s|$)`).test(normSpeech)) score = Math.max(score, 100 + normName.length);
    const nameTokens = normName.split(" ").filter((t) => t.length >= 2 && !VOICE_STOP_WORDS_WEB.has(t));
    if (nameTokens.length) {
      let matched = 0, fuzzy = 0;
      for (const nt of nameTokens) {
        if (speechTokens.some((t) => t === nt || (nt.length >= 4 && (t.startsWith(nt) || nt.startsWith(t))))) matched++;
        else if (nt.length >= 5 && speechTokens.some((t) => levAtMost1Web(t, nt))) fuzzy++;
      }
      if (matched === nameTokens.length) score = Math.max(score, 90 + nameTokens.length * 5);
      else if (matched > 0) score = Math.max(score, Math.round(60 * (matched / nameTokens.length)) + matched * 8);
      else if (fuzzy > 0) score = Math.max(score, 52 + fuzzy * 6);
    }
    for (const cl of VOICE_SEMANTIC_CLUSTERS_WEB) {
      if (cl.hints.some((h) => normName === h || normName.includes(h) || nameTokens.includes(h))) {
        const hits = cl.kw.filter((kw) => new RegExp(`(?:^|\\s)${escapeReWeb(kw)}(?:\\s|$)`).test(normSpeech)).length;
        if (hits > 0) score = Math.max(score, 68 + hits * 10);
      }
    }
    if (score > bestScore) { bestScore = score; bestName = cleanName; }
  }
  return bestScore >= minScore ? bestName : null;
}
function matchVoiceCategoryWeb(rawText, isIncome) {
  const customCats = loadCustomCategories();
  const allNames = allCategoryNamesWeb();
  const norm = normVoiceTxtWeb(rawText);
  const cueMatch = /(?:masuk\s+kategori|kategori|pos\s+anggaran|pos)\s+([a-z0-9][a-z0-9\s&-]{1,28})/i.exec(norm);
  if (cueMatch) {
    const byCustom = matchVoiceByNameListWeb(cueMatch[1].trim(), customCats.map((c) => c.name));
    if (byCustom) return byCustom;
    const byAll = matchVoiceByNameListWeb(cueMatch[1].trim(), allNames);
    if (byAll) return byAll;
  }
  const customHit = scoreCustomCategoryWeb(norm, customCats, 45);
  if (customHit) return customHit;
  const catRules = [
    ["Gaji", /\b(gaji|payroll|honor|upah)\b/],
    ["Bonus", /\b(bonus|thr|insentif|cashback|hadiah|dividen|komisi)\b/],
    ["Investasi", /\b(saham|reksadana|reksa dana|bibit|pluang|emas|crypto|bitcoin|deposito|investasi|nabung)\b/],
    ["Transfer", /\b(transfer|tf|kirim uang|top up|topup)\b/],
    ["Transportasi", /\b(bensin|bbm|pertamax|pertalite|pertamina|shell|spbu|parkir|tol|ojek|gojek|grab|maxim|kereta|krl|mrt|bus|transport|bengkel|servis|oli)\b/],
    ["Tagihan", /\b(listrik|pln|token|air|pdam|wifi|indihome|biznet|internet|pulsa|paket data|kuota|bpjs|tagihan|cicilan|kredivo|paylater|kos|kost|kontrakan)\b/],
    ["Kesehatan", /\b(obat|apotek|dokter|klinik|rumah sakit|rs|halodoc|vitamin|sehat)\b/],
    ["Hiburan", /\b(nonton|bioskop|xxi|cgv|netflix|spotify|game|hiburan|tiket|konser|hotel|liburan)\b/],
    ["Belanja", /\b(belanja|indomaret|alfamart|supermarket|tokopedia|shopee|lazada|baju|sepatu|toko)\b/],
    ["Makanan", /\b(makan|sarapan|kopi|ngopi|resto|cafe|kafe|warung|warteg|nasi|mie|ayam|bakso|minum|jajan|snack|kfc|mcd|mixue|gofood|grabfood|shopeefood)\b/],
  ];
  const matchedCat = catRules.find(([, re]) => re.test(norm));
  return matchedCat ? matchedCat[0] : (isIncome ? "Gaji" : "Lainnya");
}
function reconcileAiVoiceCategoryWeb(aiCategory, spokenText, isIncome) {
  const customCats = loadCustomCategories();
  const allNames = allCategoryNamesWeb();
  const rawAi = String(aiCategory || "").trim();
  const exactAll = allNames.find((c) => sameText(c, rawAi));
  const norm = normVoiceTxtWeb(spokenText);
  const cueMatch = /(?:masuk\s+kategori|kategori|pos\s+anggaran|pos)\s+([a-z0-9][a-z0-9\s&-]{1,28})/i.exec(norm);
  if (cueMatch) {
    const byCustom = matchVoiceByNameListWeb(cueMatch[1].trim(), customCats.map((c) => c.name));
    if (byCustom) return byCustom;
    const byAll = matchVoiceByNameListWeb(cueMatch[1].trim(), allNames);
    if (byAll) return byAll;
  }
  if (exactAll && customCats.some((c) => sameText(c.name, exactAll))) return exactAll;
  const strongCustom = scoreCustomCategoryWeb(norm, customCats, 60);
  if (strongCustom && (!exactAll || /^(lainnya|makanan|belanja)$/i.test(exactAll))) return strongCustom;
  if (rawAi && !exactAll) {
    const nearCustom = matchVoiceByNameListWeb(normVoiceTxtWeb(rawAi), customCats.map((c) => c.name));
    if (nearCustom) return nearCustom;
  }
  if (exactAll && !sameText(exactAll, "Lainnya")) return exactAll;
  return matchVoiceCategoryWeb(spokenText, isIncome);
}
function buildGeminiVoiceCategoryRuleWeb() {
  const allNames = allCategoryNamesWeb();
  const customNames = loadCustomCategories().map((c) => c.name).filter(Boolean);
  if (!customNames.length) return `- Kategori WAJIB salah satu dari: ${allNames.join(", ")}.`;
  return [
    `- Kategori WAJIB persis salah satu dari daftar ini: ${allNames.join(", ")}.`,
    `- PRIORITAS KATEGORI KUSTOM PENGGUNA: Pengguna memiliki kategori kustom: ${customNames.join(", ")}. Jika ucapan menyebut nama kategori kustom tersebut ATAU barang/aktivitas/merchant yang erat kaitannya dengannya, WAJIB pilih kategori kustom tersebut dibanding kategori umum (Makanan/Belanja/Lainnya).`,
  ].join("\n");
}

const CASH_WITHDRAWAL_VOICE_RE = /\b(?:tarik\s+tunai|penarikan\s+tunai|ambil\s+tunai|ambil\s+uang(?:\s+tunai|\s+di\s+atm)?|narik\s+tunai|tarik\s+(?:uang\s+)?(?:di\s+)?atm|narik\s+(?:uang\s+)?(?:di\s+)?atm|penarikan\s+(?:uang\s+|dana\s+)?(?:di\s+)?atm|cash\s+withdrawal|atm\s+withdrawal)\b/i;

function isCashWithdrawalSpeechWeb(text) {
  return CASH_WITHDRAWAL_VOICE_RE.test(String(text || "").trim());
}

function parseVoiceCommandWeb(raw) {
  const text = String(raw || "").trim();
  const lower = text.toLowerCase();
  const amount = parseSpokenAmountWeb(lower);
  const isCashWd = isCashWithdrawalSpeechWeb(text);
  const isInc = !isCashWd && /(gaji|terima|dapat|pemasukan|bonus|masuk|refund|jual)/.test(lower);
  const tipe = isCashWd ? "Pengeluaran" : (isInc ? "Pemasukan" : "Pengeluaran");
  const tanggal = lower.includes("kemarin") ? addDaysIso(todayIso(), -1) : todayIso();
  const walletHintText = isCashWd ? text.replace(/\b(?:tarik|penarikan|ambil|narik)\s+tunai\b/gi, " ") : text;
  const akun = matchWalletWeb(walletHintText) || "Tunai";
  const isCashTransfer = isCashWd && !sameText(akun, "Tunai");
  const kategori = isCashTransfer ? "Transfer" : matchVoiceCategoryWeb(text, isInc);
  const cueStripped = text
    .replace(new RegExp(`\\b(?:masuk\\s+kategori|kategori|pos\\s+anggaran|pos)\\s+${escapeReWeb(kategori)}\\b`, "gi"), " ")
    .replace(/\b(?:masuk\s+kategori|kategori|pos\s+anggaran)\b/gi, " ");
  const cleanMerchant = cueStripped
    .replace(/\b(tadi|kemarin|hari ini|barusan|beli|bayar|jajan|terima|dapat|masuk|pakai|pake|via|lewat|menggunakan|dari|ke|uang|saldo|rp)\b/gi, " ")
    .replace(/\d+(?:[.,]\d+)?\s*(?:rb|ribu|k|jt|juta)?/gi, " ")
    .replace(/\b(dana|gopay|ovo|shopeepay|bca|mandiri|bri|bni|seabank|bank jago|jago|krom bank|krom|blu|bsi|cimb|jenius|tunai|cash|kartu kredit)\b/gi, " ")
    .replace(/\s+/g, " ").trim().slice(0, 40);
  const merchant = isCashTransfer
    ? "Transfer ke Tunai"
    : (cleanMerchant
      ? cleanMerchant.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
      : kategori);
  return { id: uuid(), tipe, kategori, akun, merchant, deskripsi: text.slice(0, 140), jumlah: amount, tanggal, jam: nowHms(), sumber: "voice-ai", isCashWithdrawal: isCashTransfer };
}

async function parseVoiceWithGemini(spokenText) {
  const clean = String(spokenText || "").trim();
  const today = todayIso();
  const yesterday = addDaysIso(today, -1);
  const prompt = [
    "Kamu adalah asisten pencatatan keuangan pribadi di Indonesia yang mengubah perintah suara menjadi data transaksi JSON.",
    `Tanggal hari ini: ${today}. Tanggal kemarin: ${yesterday}.`,
    `Kalimat pengguna: "${clean}"`,
    "Aturan:",
    `- Pahami angka lisan/singkatan ("dua puluh lima ribu"=25000, "25rb"=25000, "50k"=50000, "1,5 juta"=1500000, "setengah juta"=500000, "gocap"=50000, "ceban"=10000).`,
    `- Jika menyebut "kemarin", pakai ${yesterday}; selain itu default ${today}.`,
    `- Tipe ("Pemasukan" bila terima/gaji/dapat/bonus/pemasukan/refund/masuk, selain itu "Pengeluaran").`,
    `- Jika pengguna menyebut tarik tunai / penarikan tunai / ambil uang ATM dari suatu bank/e-wallet (mis. "tarik tunai 200rb dari Krom Bank"), set "tipe": "Pengeluaran", "kategori": "Transfer", "merchant": "Transfer ke Tunai", dan "akun" = nama bank/e-wallet sumbernya.`,
    buildGeminiVoiceCategoryRuleWeb(),
    "- Akun/dompet jika disebut: DANA, GoPay, OVO, ShopeePay, BCA, Mandiri, BRI, BNI, SeaBank, Bank Jago, Krom Bank, Blu, BSI, CIMB Niaga, Tunai, Kartu Kredit, dll. Jika tidak disebut isi \"\".",
    "- Untuk merchant, tulis nama toko/keperluan bersih tanpa kata 'kategori ...' atau nama dompet.",
    `Balas HANYA JSON: {"merchant": string, "tanggal": "yyyy-MM-dd", "total": number, "kategori": string, "deskripsi": string, "tipe": "Pengeluaran|Pemasukan", "akun": string}`,
  ].join("\n");
  const raw = await callGeminiJson([{ text: prompt }], 0.1);
  const isCashWd = isCashWithdrawalSpeechWeb(clean);
  const fallbackWalletText = isCashWd ? clean.replace(/\b(?:tarik|penarikan|ambil|narik)\s+tunai\b/gi, " ") : clean;
  const tx = normalizeAiParsedTx(raw, fallbackWalletText, "voice-ai");
  const isCashTransfer = isCashWd && !sameText(tx.akun, "Tunai");
  if (isCashTransfer) {
    tx.tipe = "Pengeluaran";
    tx.kategori = "Transfer";
    tx.merchant = "Transfer ke Tunai";
    tx.isCashWithdrawal = true;
  } else {
    tx.kategori = reconcileAiVoiceCategoryWeb(raw.kategori, clean, tx.tipe === "Pemasukan");
  }
  return tx;
}

async function parseVoiceAudioWithGemini(base64Audio, mimeType) {
  const today = todayIso();
  const yesterday = addDaysIso(today, -1);
  const prompt = [
    "Dengarkan rekaman suara perintah transaksi keuangan bahasa Indonesia ini lalu ekstrak menjadi JSON.",
    `Tanggal hari ini: ${today}. Tanggal kemarin: ${yesterday}.`,
    `- Jika pengguna menyebut tarik tunai / ambil uang ATM dari suatu bank/e-wallet, set "tipe": "Pengeluaran", "kategori": "Transfer", "merchant": "Transfer ke Tunai", dan "akun" = nama bank/e-wallet sumbernya.`,
    buildGeminiVoiceCategoryRuleWeb(),
    `Balas HANYA JSON: {"transcript": string, "merchant": string, "tanggal": "yyyy-MM-dd", "total": number, "kategori": string, "deskripsi": string, "tipe": "Pengeluaran|Pemasukan", "akun": string}`,
  ].join("\n");
  const raw = await callGeminiJson([{ text: prompt }, { inlineData: { mimeType, data: base64Audio } }], 0.1);
  const transcript = String(raw.transcript || "").trim();
  const combinedVoice = transcript || `${raw.merchant || ""} ${raw.deskripsi || ""}`;
  const isCashWd = isCashWithdrawalSpeechWeb(combinedVoice);
  const fallbackWalletText = isCashWd ? combinedVoice.replace(/\b(?:tarik|penarikan|ambil|narik)\s+tunai\b/gi, " ") : transcript;
  const tx = normalizeAiParsedTx(raw, fallbackWalletText, "voice-ai");
  const isCashTransfer = isCashWd && !sameText(tx.akun, "Tunai");
  if (isCashTransfer) {
    tx.tipe = "Pengeluaran";
    tx.kategori = "Transfer";
    tx.merchant = "Transfer ke Tunai";
    tx.isCashWithdrawal = true;
  } else {
    tx.kategori = reconcileAiVoiceCategoryWeb(raw.kategori, combinedVoice, tx.tipe === "Pemasukan");
  }
  return { transcript, tx };
}

function openVoiceForm() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasKey = !!(state.geminiKey || loadGeminiKey());
  const canMediaRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== "undefined");
  let rec = null;
  let mediaRec = null;
  let mediaStream = null;
  let listening = false;
  let parsed = null;
  let lastBadge = "⚡ Analisis Otomatis";

  const customCats = loadCustomCategories();
  const dynamicSamples = [];
  customCats.slice(0, 2).forEach((c, idx) => {
    dynamicSamples.push(idx === 0 ? `Bayar ${c.name} 35rb pakai DANA` : `Beli keperluan ${c.name} 50 ribu tunai`);
  });
  const defaultSamples = [
    "Beli kopi kenangan 28rb pakai DANA",
    "Makan siang 35 ribu tunai",
    "Transfer 250rb lewat Krom Bank",
    "Terima gaji 8 juta masuk Mandiri",
  ];
  const samples = [...dynamicSamples, ...defaultSamples].slice(0, 4);
  const customStripHtml = customCats.length ? `
    <div style="margin:6px 0 10px">
      <div style="font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:6px">Kategori kustom aktif (sebutkan langsung saat bicara):</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${customCats.map((c) => {
          const cs = categoryStyle(c.name);
          return `<button type="button" class="voice-sample" data-vcustom="${esc(c.name)}" style="background:${cs.bg};color:${cs.c};border-color:${cs.c}33;display:inline-flex;align-items:center;gap:5px">${categoryIconHtml(c.name, 13)} ${esc(c.name)}</button>`;
        }).join("")}
      </div>
    </div>` : "";

  const html = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
      <span class="ai-status-pill ${hasKey ? "" : "local"}">${hasKey ? "✨ Gemini AI + Parser Lokal" : "⚡ Parser Lokal Aktif"}</span>
      ${!hasKey ? `<button type="button" class="link-btn-plain" id="vOpenCfgBtn">Aktifkan Gemini AI ›</button>` : ""}
    </div>
    <div class="voice-stage">
      <button type="button" class="voice-mic-btn" id="vMicBtn" aria-label="Rekam suara">🎙️</button>
      <div id="vHint" style="font-size:13px;color:var(--muted);font-weight:700">
        ${SpeechRec
          ? 'Tap mikrofon lalu ucapkan transaksi kamu (Bahasa Indonesia)'
          : (canMediaRec && hasKey
            ? 'Tap mikrofon untuk merekam audio lalu dianalisis oleh Gemini AI'
            : 'Ketik kalimat transaksi atau pilih contoh di bawah')}
      </div>
    </div>
    <label class="field">
      <span class="field-label">Kalimat Transaksi</span>
      <textarea id="vText" rows="2" placeholder="Mis. Beli kopi 28rb pakai DANA" style="min-height:66px;margin-bottom:8px"></textarea>
    </label>
    ${customStripHtml}
    <div class="voice-samples">
      ${samples.map((s) => `<button type="button" class="voice-sample" data-vsample="${esc(s)}">“${esc(s)}”</button>`).join("")}
    </div>
    ${hasKey ? `<div style="margin-top:8px"><button type="button" class="btn btn-soft btn-sm btn-block" id="vAnalyzeAiBtn">✨ Analisis Pintar Gemini AI</button></div>` : ""}
    <div id="vPreviewWrap"></div>`;

  openSheet("Catat Suara AI / Cepat 🎙️", html, (body) => {
    const micBtn = body.querySelector("#vMicBtn");
    const hintEl = body.querySelector("#vHint");
    const textEl = body.querySelector("#vText");
    const previewWrap = body.querySelector("#vPreviewWrap");
    const cfgBtn = body.querySelector("#vOpenCfgBtn");
    if (cfgBtn) cfgBtn.addEventListener("click", () => { closeSheet(); goTo("settings"); });

    setSheetCleanup(() => {
      if (rec && listening) { try { rec.stop(); } catch (e) {} }
      if (mediaRec && mediaRec.state !== "inactive") { try { mediaRec.stop(); } catch (e) {} }
      if (mediaStream) { try { mediaStream.getTracks().forEach((tr) => tr.stop()); } catch (e) {} mediaStream = null; }
    });

    const drawPreviewCard = () => {
      if (!parsed) { previewWrap.innerHTML = ""; return; }
      const isCashTransfer = !!(parsed.isCashWithdrawal || (sameText(parsed.kategori, "Transfer") && sameText(parsed.merchant, "Transfer ke Tunai"))) && !sameText(parsed.akun, "Tunai");
      const cs = categoryStyle(isCashTransfer ? "Transfer" : parsed.kategori);
      const inc = !isCashTransfer && parsed.tipe === "Pemasukan";
      const allCats = allCategoryNamesWeb();
      const customSet = new Set(loadCustomCategories().map((c) => c.name.toLowerCase()));
      const orderedCats = [
        parsed.kategori,
        ...allCats.filter((n) => customSet.has(n.toLowerCase()) && !sameText(n, parsed.kategori)),
        ...allCats.filter((n) => !customSet.has(n.toLowerCase()) && !sameText(n, parsed.kategori)),
      ];
      previewWrap.innerHTML = `
        <div class="voice-preview">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span class="badge badge-info">${esc(lastBadge)}</span>
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800">
              ${accountLogoHtml(parsed.akun, 20)} ${esc(parsed.akun)}${isCashTransfer ? " → Tunai" : ""}
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="tx-ico" style="--c:${cs.c};--cbg:${cs.bg}">${categoryIconHtml(isCashTransfer ? "Transfer" : parsed.kategori, 18)}</span>
            <div style="flex:1;min-width:0">
              <div style="font-weight:900;font-size:15px">${esc(parsed.merchant)}</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700">${isCashTransfer ? `Perpindahan saldo: ${esc(parsed.akun)} → Tunai · ${esc(dateLabel(parsed.tanggal, true))}` : `${esc(parsed.kategori)} · ${esc(dateLabel(parsed.tanggal, true))}`}</div>
            </div>
            <div class="tx-amt ${isCashTransfer ? "" : (inc ? "amt-in" : "amt-out")}" style="font-size:17px;${isCashTransfer ? "color:var(--primary)" : ""}">${isCashTransfer ? "🔁 " : (inc ? "+" : "− ")}${esc(fmtRpRaw(parsed.jumlah))}</div>
          </div>
          <div style="display:flex;gap:6px;overflow-x:auto;padding:2px 0 4px;-webkit-overflow-scrolling:touch">
            ${orderedCats.map((catName) => {
              const active = sameText(catName, parsed.kategori);
              const cst = categoryStyle(catName);
              return `<button type="button" data-vpickcat="${esc(catName)}" style="flex:none;display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;font-size:11.5px;font-weight:${active ? "800" : "700"};cursor:pointer;border:1.5px solid ${active ? cst.c : "var(--line)"};background:${active ? cst.bg : "var(--surface-2)"};color:${active ? cst.c : "var(--text)"}">${categoryIconHtml(catName, 13)} ${esc(catName)}</button>`;
            }).join("")}
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" id="vEditBtn">Edit Lengkap</button>
            <button type="button" class="btn btn-primary" id="vSaveBtn" ${parsed.jumlah > 0 ? "" : "disabled"}>Simpan Langsung ✓</button>
          </div>
        </div>`;
      previewWrap.querySelectorAll("[data-vpickcat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          parsed.kategori = btn.dataset.vpickcat;
          if (!sameText(parsed.kategori, "Transfer")) parsed.isCashWithdrawal = false;
          drawPreviewCard();
        });
      });
      previewWrap.querySelector("#vEditBtn").addEventListener("click", () => {
        if (parsed.akun) addAddedAccount(parsed.akun);
        openTxForm({ prefill: parsed });
      });
      previewWrap.querySelector("#vSaveBtn").addEventListener("click", async (e) => {
        if (!(parsed.jumlah > 0)) return toast("Nominal belum terbaca.", "error");
        if (isCashTransfer || parsed.tipe === "Pengeluaran") {
          const avail = balanceOf(parsed.akun);
          if (avail <= 0) return toast(`Saldo ${parsed.akun} kosong. Pilih dompet lain lewat Edit Lengkap.`, "error");
          if (parsed.jumlah > avail) return toast(`Saldo ${parsed.akun} tidak cukup (sisa ${fmtRpRaw(avail)}).`, "error");
        }
        try {
          addAddedAccount(parsed.akun);
          if (isCashTransfer) {
            addAddedAccount("Tunai");
            const t = {
              fromAkun: parsed.akun,
              toAkun: "Tunai",
              jumlah: parsed.jumlah,
              tanggal: parsed.tanggal || todayIso(),
              jam: parsed.jam || nowHms(),
              deskripsi: parsed.deskripsi || `Tarik tunai dari ${parsed.akun}`,
              outId: uuid(),
              inId: uuid(),
            };
            await withBusy(e.currentTarget, "Memindahkan...", async () => { ensureOnline(); await api.transfer(t); });
            transferLegs(t).forEach((leg) => upsertById(state.transactions, leg));
            closeSheet();
            toast(`Tarik tunai tersimpan: ${parsed.akun} → Tunai 🔁`);
            commitLocal();
          } else {
            await withBusy(e.currentTarget, "Menyimpan...", async () => { ensureOnline(); await api.saveTx(parsed); });
            upsertById(state.transactions, normalizeTx(parsed));
            closeSheet();
            toast("Catat suara tersimpan ✨");
            commitLocal();
          }
        } catch (err) { toast(err.message, "error"); }
      });
    };

    const renderPreview = () => {
      const val = textEl.value.trim();
      if (!val) { previewWrap.innerHTML = ""; parsed = null; return; }
      parsed = parseVoiceCommandWeb(val);
      lastBadge = "⚡ Analisis Lokal Otomatis";
      drawPreviewCard();
    };

    const runGeminiRefinement = async (val) => {
      if (!val || !(state.geminiKey || loadGeminiKey())) return;
      hintEl.textContent = "✨ Menyempurnakan hasil dengan Gemini AI...";
      try {
        const aiTx = await parseVoiceWithGemini(val);
        if (aiTx && (aiTx.jumlah > 0 || aiTx.merchant)) {
          parsed = aiTx;
          lastBadge = "✨ Analisis Pintar Gemini AI";
          drawPreviewCard();
          hintEl.textContent = "Selesai dianalisis AI. Cek hasil di bawah atau ketuk Simpan.";
        }
      } catch (err) {
        hintEl.textContent = "Pakai hasil lokal (" + err.message + ").";
      }
    };

    textEl.addEventListener("input", renderPreview);
    body.querySelectorAll("[data-vsample]").forEach((b) => b.addEventListener("click", () => {
      textEl.value = b.dataset.vsample;
      renderPreview();
    }));
    body.querySelectorAll("[data-vcustom]").forEach((b) => b.addEventListener("click", () => {
      const cat = b.dataset.vcustom;
      const cur = textEl.value.trim();
      textEl.value = !cur ? `Bayar ${cat} ` : (cur.toLowerCase().includes(cat.toLowerCase()) ? cur : `${cur} kategori ${cat}`);
      textEl.focus();
      renderPreview();
    }));

    const aiBtn = body.querySelector("#vAnalyzeAiBtn");
    if (aiBtn) {
      aiBtn.addEventListener("click", async () => {
        const val = textEl.value.trim();
        if (!val) return toast("Tulis atau ucapkan kalimat transaksi dulu.", "error");
        await withBusy(aiBtn, "Menganalisis...", () => runGeminiRefinement(val));
      });
    }

    if (SpeechRec) {
      micBtn.addEventListener("click", () => {
        if (listening && rec) { rec.stop(); return; }
        rec = new SpeechRec();
        rec.lang = "id-ID";
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        listening = true;
        micBtn.classList.add("listening");
        micBtn.textContent = "⏹";
        hintEl.textContent = "Mendengarkan… ucapkan transaksi & nama dompetnya";
        rec.onresult = (ev) => {
          const spoken = Array.from(ev.results).map((r) => r[0].transcript).join(" ").trim();
          textEl.value = spoken;
          renderPreview();
        };
        rec.onerror = (ev) => {
          hintEl.textContent = "Gagal menangkap suara (" + ev.error + "). Coba lagi atau ketik di bawah.";
        };
        rec.onend = () => {
          listening = false;
          micBtn.classList.remove("listening");
          micBtn.textContent = "🎙️";
          const val = textEl.value.trim();
          if (val) {
            hintEl.textContent = "Selesai mendengarkan. Cek hasil di bawah atau ketuk Simpan.";
            if (state.geminiKey || loadGeminiKey()) runGeminiRefinement(val);
          }
        };
        try { rec.start(); } catch (err) { hintEl.textContent = "Tidak bisa mengakses mikrofon."; }
      });
    } else if (canMediaRec && hasKey) {
      micBtn.addEventListener("click", async () => {
        if (listening && mediaRec) { mediaRec.stop(); return; }
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const chunks = [];
          mediaRec = new MediaRecorder(mediaStream);
          listening = true;
          micBtn.classList.add("listening");
          micBtn.textContent = "⏹";
          hintEl.textContent = "Merekam audio… ketuk lagi untuk berhenti & analisis AI";
          mediaRec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
          mediaRec.onstop = async () => {
            listening = false;
            micBtn.classList.remove("listening");
            micBtn.textContent = "🎙️";
            if (mediaStream) { mediaStream.getTracks().forEach((tr) => tr.stop()); mediaStream = null; }
            const blob = new Blob(chunks, { type: mediaRec.mimeType || "audio/webm" });
            hintEl.textContent = "⏳ Gemini AI mendengarkan rekaman...";
            try {
              const base64 = await new Promise((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result || "").split(",")[1] || "");
                r.onerror = reject;
                r.readAsDataURL(blob);
              });
              const res = await parseVoiceAudioWithGemini(base64, blob.type || "audio/webm");
              if (res.transcript) textEl.value = res.transcript;
              parsed = res.tx;
              lastBadge = "✨ Suara Gemini AI";
              drawPreviewCard();
              hintEl.textContent = "Selesai dianalisis AI.";
            } catch (err) {
              hintEl.textContent = "Gagal analisis audio: " + err.message;
            }
          };
          mediaRec.start();
        } catch (err) {
          hintEl.textContent = "Izin mikrofon ditolak atau tidak tersedia.";
        }
      });
    } else {
      micBtn.addEventListener("click", () => textEl.focus());
    }
  });
}

// ---------------- Form transaksi ----------------
function openTxForm({ tx = null, tipe = "Pengeluaran", prefill = null, akun = null } = {}) {
  const isEdit = !!tx;
  const orig = tx ? { ...tx } : null;
  const seed = tx || prefill;
  const f = {
    id: tx ? tx.id : (prefill && prefill.id ? prefill.id : uuid()), // id dibuat sekali → simpan ulang setelah gagal tetap idempoten
    tipe: seed ? (sameText(seed.tipe, "Pemasukan") ? "Pemasukan" : "Pengeluaran") : tipe,
    kategori: seed ? categoryKey(seed.kategori) : (tipe === "Pemasukan" ? "Gaji" : "Makanan"),
    akun: seed ? seed.akun : (akun || sortAccounts(Object.keys(accountBalances()).filter((a) => balanceOf(a) > 0))[0] || "Tunai"),
    kategoriTouched: !!seed,
  };
  const openedAt = nowHms();
  const initialDate = seed ? seed.tanggal : todayIso();
  const initialTime = seed ? (seed.jam || "").slice(0, 5) : openedAt.slice(0, 5);
  const merchants = merchantDatalist();

  const html = `
    <form class="form" id="txForm" novalidate>
      <div class="type-toggle f-type" role="radiogroup" aria-label="Tipe transaksi">
        <button type="button" class="type-btn out ${f.tipe === "Pengeluaran" ? "active" : ""}" data-tipe="Pengeluaran">🔻 Pengeluaran</button>
        <button type="button" class="type-btn in ${f.tipe === "Pemasukan" ? "active" : ""}" data-tipe="Pemasukan">🔺 Pemasukan</button>
      </div>
      ${amountFieldHtml("fAmount", seed ? seed.jumlah : 0, "Jumlah", "f-amount")}
      <div class="field f-cat">
        <div class="acct-picker-head">
          <span class="field-label" style="margin:0">Kategori</span>
          <button type="button" class="btn-plus-mini" id="fAddCatBtn" title="Tambah kategori custom (Logo AI)" aria-label="Tambah kategori custom">+</button>
        </div>
        ${pickGroup("fCat", categoryItems(), f.kategori)}
      </div>
      <div class="field f-acct">
        <div class="acct-picker-head">
          <span class="field-label" style="margin:0">Akun</span>
          <button type="button" class="btn-plus-mini" id="fAddAcctBtn" title="Tambah dompet / bank" aria-label="Tambah dompet atau bank">+</button>
        </div>
        ${pickGroup("fAkun", accountItems(), f.akun)}
        <div class="hint" id="fSaldo"></div>
      </div>
      <label class="field f-merchant"><span class="field-label">Nama / Merchant</span>
        <input id="fMerchant" list="fMerchantList" maxlength="80" placeholder="mis. Warung Bu Siti" value="${esc(seed ? (seed.merchant || "") : "")}" autocomplete="off" /></label>
      <datalist id="fMerchantList">${[...merchants.values()].slice(0, 60).map((t) => `<option value="${esc(t.merchant.trim())}"></option>`).join("")}</datalist>
      <label class="field f-desc"><span class="field-label">Catatan</span>
        <input id="fDesc" maxlength="200" placeholder="opsional, bisa pakai #tag" value="${esc(seed ? (seed.deskripsi || "") : "")}" autocomplete="off" /></label>
      <div class="row-2 f-dt">
        <label class="field"><span class="field-label">Tanggal</span><input type="date" id="fDate" value="${esc(initialDate)}" required /></label>
        <label class="field"><span class="field-label">Jam</span><input type="time" id="fTime" value="${esc(initialTime)}" /></label>
      </div>
      <div class="field">
        <span class="field-label">Foto Struk / Bukti (${isLocalMode() ? "Lokal Browser" : "Google Drive"})</span>
        <div class="receipt-attach-box" id="fReceiptBox">
          <img id="fReceiptPreview" class="receipt-preview-img hidden" alt="Pratinjau foto struk" />
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <label class="btn btn-soft btn-sm" style="cursor:pointer;margin:0">
              📷 Pilih / Ganti Foto
              <input type="file" id="fReceiptFile" accept="image/*" style="display:none" />
            </label>
            <button type="button" class="btn btn-ghost btn-sm hidden" id="fReceiptRemove">Hapus Foto</button>
            <span id="fReceiptStatus" style="font-size:11.5px;color:var(--muted);font-weight:600"></span>
          </div>
        </div>
      </div>
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="fDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="fSave">${isEdit ? "Simpan perubahan" : "Simpan ✨"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Ubah transaksi ✏️" : (f.tipe === "Pemasukan" ? "Catat pemasukan 💰" : "Catat pengeluaran 🛍️"), html, (body) => {
    const form = body.querySelector("#txForm");
    const amount = body.querySelector("#fAmount");
    const merchantInput = body.querySelector("#fMerchant");
    const initialAmountText = amount.value;
    bindAmountInput(amount);
    if (!isEdit) amount.setAttribute("autofocus", "");

    // Lampiran foto struk (Hybrid Google Drive / IndexedDB Lokal)
    let pendingPhotoDataUrl = (prefill && prefill._photoDataUrl) ? prefill._photoDataUrl : "";
    let pendingPhotoBase64 = (prefill && prefill._photoBase64) ? prefill._photoBase64 : "";
    let currentReceiptCloudId = tx ? (tx.receiptCloudId || "") : "";
    let photoRemoved = false;
    const rcPreview = body.querySelector("#fReceiptPreview");
    const rcRemoveBtn = body.querySelector("#fReceiptRemove");
    const rcStatus = body.querySelector("#fReceiptStatus");
    const rcFileInp = body.querySelector("#fReceiptFile");
    const renderPhotoPreview = (dataUrl, label = "") => {
      if (dataUrl) {
        rcPreview.src = dataUrl;
        rcPreview.classList.remove("hidden");
        rcRemoveBtn.classList.remove("hidden");
        rcStatus.textContent = label || (isLocalMode() ? "Tersimpan lokal di browser" : "Akan diunggah ke Google Drive");
      } else {
        rcPreview.src = "";
        rcPreview.classList.add("hidden");
        rcRemoveBtn.classList.add("hidden");
        rcStatus.textContent = label || "";
      }
    };
    rcPreview.addEventListener("click", () => { if (rcPreview.src) openReceiptLightbox(rcPreview.src); });
    if (pendingPhotoDataUrl) {
      renderPhotoPreview(pendingPhotoDataUrl);
    } else if (isEdit) {
      loadReceiptPhotoDataUrl(tx).then((url) => {
        if (url) renderPhotoPreview(url, currentReceiptCloudId ? "Tersimpan di Google Drive ✓" : "Tersimpan lokal ✓");
      }).catch(() => {});
    }
    rcFileInp.addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        rcStatus.textContent = "Mengompres foto...";
        const comp = await compressImageFileToJpeg(file, 1280, 0.76);
        pendingPhotoDataUrl = comp.dataUrl;
        pendingPhotoBase64 = comp.base64;
        currentReceiptCloudId = "";
        photoRemoved = false;
        renderPhotoPreview(comp.dataUrl);
      } catch (err) {
        rcStatus.textContent = "Gagal membaca foto.";
      }
    });
    rcRemoveBtn.addEventListener("click", () => {
      pendingPhotoDataUrl = "";
      pendingPhotoBase64 = "";
      currentReceiptCloudId = "";
      photoRemoved = true;
      rcFileInp.value = "";
      renderPhotoPreview("", "Foto dihapus");
    });

    const updateSaldo = () => {
      const saldo = balanceOf(f.akun);
      body.querySelector("#fSaldo").innerHTML = `Saldo ${esc(f.akun)}: <b>${esc(fmtRp(saldo))}</b>`;
    };
    updateSaldo();

    body.querySelectorAll(".type-btn").forEach((b) => b.addEventListener("click", () => {
      f.tipe = b.dataset.tipe;
      body.querySelectorAll(".type-btn").forEach((x) => x.classList.toggle("active", x === b));
      if (!f.kategoriTouched) {
        f.kategori = f.tipe === "Pemasukan" ? "Gaji" : "Makanan";
        body.querySelectorAll("#fCat .pick").forEach((x) => x.classList.toggle("active", x.dataset.value === f.kategori));
      }
      document.getElementById("sheetTitle").textContent = isEdit ? "Ubah transaksi ✏️" : (f.tipe === "Pemasukan" ? "Catat pemasukan 💰" : "Catat pengeluaran 🛍️");
    }));
    bindPickGroup(body, "fCat", (v) => { f.kategori = v; f.kategoriTouched = true; });
    const addCatBtn = body.querySelector("#fAddCatBtn");
    if (addCatBtn) {
      addCatBtn.addEventListener("click", () => {
        openCustomCategorySheet({
          onSelect: (chosenCat) => {
            openTxForm({
              tx,
              tipe: f.tipe,
              prefill: {
                id: f.id,
                tipe: f.tipe,
                kategori: chosenCat,
                akun: f.akun,
                merchant: merchantInput.value,
                deskripsi: body.querySelector("#fDesc").value,
                jumlah: readAmount(amount),
                tanggal: body.querySelector("#fDate").value,
                jam: body.querySelector("#fTime").value,
                sumber: seed && seed.sumber ? seed.sumber : undefined,
              },
            });
          },
        });
      });
    }
    bindPickGroup(body, "fAkun", (v) => { f.akun = v; updateSaldo(); });
    const addAcctBtn = body.querySelector("#fAddAcctBtn");
    if (addAcctBtn) {
      addAcctBtn.addEventListener("click", () => {
        openAddAccountCatalogSheet({
          onSelect: (chosen) => {
            openTxForm({
              tx,
              tipe: f.tipe,
              prefill: {
                id: f.id,
                tipe: f.tipe,
                kategori: f.kategori,
                akun: chosen,
                merchant: merchantInput.value,
                deskripsi: body.querySelector("#fDesc").value,
                jumlah: readAmount(amount),
                tanggal: body.querySelector("#fDate").value,
                jam: body.querySelector("#fTime").value,
                sumber: seed && seed.sumber ? seed.sumber : undefined,
              },
            });
          },
        });
      });
    }

    // Saran otomatis seperti app: merchant yang pernah dipakai → isi kategori & akun terakhirnya
    merchantInput.addEventListener("change", () => {
      const hit = merchants.get(merchantInput.value.trim().toLowerCase());
      if (!hit || f.kategoriTouched) return;
      f.kategori = categoryKey(hit.kategori);
      body.querySelectorAll("#fCat .pick").forEach((x) => x.classList.toggle("active", sameText(x.dataset.value, f.kategori)));
    });

    if (isEdit) {
      body.querySelector("#fDelete").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await askConfirm(`Hapus transaksi "${orig.merchant || orig.kategori || "ini"}" (${fmtRpRaw(orig.jumlah)})?`);
        if (!ok) return;
        try {
          await withBusy(btn, "Menghapus...", async () => { ensureOnline(); await api.deleteTx(orig.id); });
          removeById(state.transactions, orig.id);
          closeSheet();
          toast("Transaksi dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const amountChanged = amount.value !== initialAmountText;
      const jumlah = isEdit && !amountChanged ? orig.jumlah : readAmount(amount);
      const tanggal = body.querySelector("#fDate").value;
      const timeVal = body.querySelector("#fTime").value;
      if (!(jumlah > 0)) return setFormError(form, "Jumlah harus lebih dari 0");
      if (!parseIso(tanggal)) return setFormError(form, "Tanggal wajib diisi");

      // Validasi saldo: izinkan Kartu Kredit / PayLater bersaldo minus sesuai limit
      const isCreditAcct = sameText(f.akun, "Kartu Kredit") ||
        /kredivo|paylater/i.test(f.akun || "") ||
        (state.creditCards || []).some((c) => c.active !== false && sameText(c.linkedAccount || c.name, f.akun));
      if (f.tipe === "Pengeluaran" && !isCreditAcct) {
        const current = balanceOf(f.akun);
        const giveBack = isEdit && isExpense(orig) && sameText(orig.akun, f.akun) ? orig.jumlah : 0;
        const available = current + giveBack;
        if (available <= 0) return setFormError(form, `Saldo ${f.akun} kosong, tidak bisa menambah pengeluaran.`);
        if (jumlah > available) return setFormError(form, `Saldo ${f.akun} tidak cukup. Sisa: ${fmtRpRaw(available)}`);
      }

      let jam;
      if (timeVal === initialTime) jam = isEdit ? orig.jam : openedAt;
      else jam = timeVal ? timeVal + ":00" : "";

      const record = {
        id: f.id,
        tanggal,
        jam,
        tipe: f.tipe,
        kategori: f.kategori || "Lainnya",
        merchant: merchantInput.value.trim(),
        deskripsi: body.querySelector("#fDesc").value.trim(),
        jumlah,
        sumber: isEdit ? (orig.sumber || "manual") : (prefill && prefill.sumber ? prefill.sumber : "web"),
        akun: f.akun || "Tunai",
        receiptCloudId: currentReceiptCloudId,
      };
      try {
        await withBusy(body.querySelector("#fSave"), "Menyimpan...", async () => {
          ensureOnline();
          if (photoRemoved) {
            await receiptPhotoDb.del(f.id).catch(() => {});
            if (isEdit && orig.receiptCloudId && !isLocalMode()) {
              await api.deleteReceiptPhoto(orig.receiptCloudId).catch(() => {});
            }
          } else if (pendingPhotoDataUrl) {
            await receiptPhotoDb.put(f.id, pendingPhotoDataUrl).catch(() => {});
            if (!isLocalMode() && pendingPhotoBase64) {
              try {
                const up = await api.uploadReceiptPhoto(f.id, pendingPhotoBase64, `struk_${f.id}.jpg`);
                if (up && up.ok && up.fileId) record.receiptCloudId = up.fileId;
              } catch (upErr) {
                toast("Foto tersimpan lokal browser (upload Drive butuh update/izin Code.gs v14).", "warn");
              }
            }
          }
          if (isEdit) await api.updateTx(record); else await api.saveTx(record);
        });
        upsertById(state.transactions, normalizeTx(record));
        closeSheet();
        toast(isEdit ? "Perubahan tersimpan ✅" : (f.tipe === "Pemasukan" ? "Pemasukan tercatat 💰" : "Pengeluaran tercatat ✨"));
        commitLocal();
      } catch (err) {
        setFormError(form, err.message);
      }
    });
  }, { wide: true });
}

// ---------------- Form transfer ----------------
function openTransferForm(pair = null, initialFromAkun = null) {
  const isEdit = !!pair;
  const accounts = allAccountNames();
  const positive = sortAccounts(Object.keys(accountBalances()).filter((a) => balanceOf(a) > 0));
  const defaultFrom = initialFromAkun || positive[0] || "Tunai";
  const f = {
    from: isEdit ? pair.out.akun : defaultFrom,
    to: isEdit ? pair.inn.akun : (accounts.find((a) => !sameText(a, defaultFrom)) || "DANA"),
  };
  const base = isEdit ? pair.out : null;
  const openedAt = nowHms();
  const initialTime = base ? (base.jam || "").slice(0, 5) : openedAt.slice(0, 5);

  const html = `
    <form class="form" id="trForm" novalidate>
      ${amountFieldHtml("tAmount", base ? base.jumlah : 0)}
      <div class="field"><span class="field-label">Dari akun</span>${pickGroup("tFrom", accountItems(accounts), f.from)}<div class="hint" id="tFromSaldo"></div></div>
      <div class="field"><span class="field-label">Ke akun</span>${pickGroup("tTo", accountItems(accounts), f.to)}</div>
      <label class="field"><span class="field-label">Catatan</span><input id="tDesc" maxlength="200" placeholder="opsional" value="${esc(base ? base.deskripsi : "")}" autocomplete="off" /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Tanggal</span><input type="date" id="tDate" value="${esc(base ? base.tanggal : todayIso())}" required /></label>
        <label class="field"><span class="field-label">Jam</span><input type="time" id="tTime" value="${esc(initialTime)}" /></label>
      </div>
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="tDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="tSave">${isEdit ? "Simpan perubahan" : "Pindahkan 🔁"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Ubah pindah saldo 🔁" : "Pindah saldo 🔁", html, (body) => {
    const form = body.querySelector("#trForm");
    const amount = body.querySelector("#tAmount");
    const initialAmountText = amount.value;
    bindAmountInput(amount);
    if (!isEdit) amount.setAttribute("autofocus", "");
    const updateSaldo = () => {
      body.querySelector("#tFromSaldo").innerHTML = `Saldo ${esc(f.from)}: <b>${esc(fmtRp(balanceOf(f.from)))}</b>`;
    };
    updateSaldo();
    bindPickGroup(body, "tFrom", (v) => { f.from = v; updateSaldo(); });
    bindPickGroup(body, "tTo", (v) => { f.to = v; });

    if (isEdit) {
      body.querySelector("#tDelete").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await askConfirm(`Hapus pindah saldo ${pair.out.akun} → ${pair.inn.akun} (${fmtRpRaw(pair.out.jumlah)})? Kedua catatannya ikut terhapus.`);
        if (!ok) return;
        try {
          await withBusy(btn, "Menghapus...", async () => {
            ensureOnline();
            await api.deleteTx(pair.out.id);
            removeById(state.transactions, pair.out.id);
            await api.deleteTx(pair.inn.id);
            removeById(state.transactions, pair.inn.id);
          });
          closeSheet();
          toast("Pindah saldo dihapus 🗑️");
          commitLocal();
        } catch (err) {
          setFormError(form, err.message);
          commitLocal();
        }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const amountChanged = amount.value !== initialAmountText;
      const jumlah = isEdit && !amountChanged ? base.jumlah : readAmount(amount);
      const tanggal = body.querySelector("#tDate").value;
      const timeVal = body.querySelector("#tTime").value;
      const deskripsi = body.querySelector("#tDesc").value.trim();
      if (sameText(f.from, f.to)) return setFormError(form, "Akun asal dan tujuan harus berbeda");
      if (!(jumlah > 0)) return setFormError(form, "Jumlah harus lebih dari 0");
      if (!parseIso(tanggal)) return setFormError(form, "Tanggal wajib diisi");
      const giveBack = isEdit && sameText(base.akun, f.from) ? base.jumlah : 0;
      const available = balanceOf(f.from) + giveBack;
      if (available <= 0) return setFormError(form, `Saldo ${f.from} kosong, tidak bisa dipindahkan.`);
      if (jumlah > available) return setFormError(form, `Saldo ${f.from} tidak cukup. Sisa: ${fmtRpRaw(available)}`);

      let jam;
      if (timeVal === initialTime) jam = isEdit ? (base.jam || openedAt) : openedAt;
      else jam = timeVal ? timeVal + ":00" : openedAt;

      try {
        if (!isEdit) {
          const t = { fromAkun: f.from, toAkun: f.to, jumlah, tanggal, jam, deskripsi, outId: f.outId || uuid(), inId: f.inId || uuid() };
          f.outId = t.outId; f.inId = t.inId; // tetap sama kalau user menekan simpan lagi setelah gagal
          await withBusy(body.querySelector("#tSave"), "Memindahkan...", async () => { ensureOnline(); await api.transfer(t); });
          transferLegs(t).forEach((leg) => upsertById(state.transactions, leg));
          toast("Saldo berhasil dipindah 🔁");
        } else {
          const t = { fromAkun: f.from, toAkun: f.to, jumlah, tanggal, jam, deskripsi, outId: pair.out.id, inId: pair.inn.id };
          const [outLeg, inLeg] = transferLegs(t, pair.out.sumber || "transfer", pair.inn.sumber || "transfer");
          await withBusy(body.querySelector("#tSave"), "Menyimpan...", async () => {
            ensureOnline();
            await api.updateTx(outLeg);
            upsertById(state.transactions, outLeg);
            await api.updateTx(inLeg);
            upsertById(state.transactions, inLeg);
          });
          toast("Perubahan tersimpan ✅");
        }
        closeSheet();
        commitLocal();
      } catch (err) {
        setFormError(form, err.message);
        if (isEdit) commitLocal();
      }
    });
  });
}

/** Bentuk dua baris transaksi transfer persis seperti yang ditulis Apps Script & aplikasi. */
function transferLegs(t, outSumber = "transfer", inSumber = "transfer") {
  return [
    normalizeTx({ id: t.outId, tanggal: t.tanggal, jam: t.jam, tipe: "Pengeluaran", kategori: "Transfer", merchant: "Transfer ke " + t.toAkun, deskripsi: t.deskripsi, jumlah: t.jumlah, sumber: outSumber, akun: t.fromAkun }),
    normalizeTx({ id: t.inId, tanggal: t.tanggal, jam: t.jam, tipe: "Pemasukan", kategori: "Transfer", merchant: "Transfer dari " + t.fromAkun, deskripsi: t.deskripsi, jumlah: t.jumlah, sumber: inSumber, akun: t.toAkun }),
  ];
}

function openTxDetail(tx) {
  const isTrf = isTransfer(tx);
  const isInc = isIncome(tx);
  const pair = isTrf ? findTransferPair(tx) : null;
  const cs = categoryStyle(isTrf ? "Transfer" : tx.kategori);
  const badgeCls = isTrf ? "badge-info" : isInc ? "badge-ok" : "badge-bad";
  const badgeText = isTrf ? "Transfer Saldo" : isInc ? "Pemasukan" : "Pengeluaran";
  const amtCls = isTrf ? "amt-neutral" : isInc ? "amt-in" : "amt-out";
  const amtText = isTrf ? fmtRp(tx.jumlah) : `${isInc ? "+" : "−"} ${fmtRp(tx.jumlah)}`;
  const title = tx.merchant || tx.kategori || tx.deskripsi || "(tanpa nama)";
  const akunHtml = pair && pair.out && pair.inn
    ? `<span class="acct-tag" style="${acctVars(pair.out.akun)}">${esc(pair.out.akun)}</span> → <span class="acct-tag" style="${acctVars(pair.inn.akun)}">${esc(pair.inn.akun)}</span>`
    : `<span class="acct-tag" style="${acctVars(tx.akun)}">${esc(tx.akun || "Tunai")}</span>`;
  const rows = [
    ["Tanggal", esc(dateLabel(tx.tanggal, true))],
    tx.jam ? ["Jam", esc(String(tx.jam).slice(0, 5))] : null,
    ["Akun / Dompet", akunHtml, true],
    ["Kategori", esc(isTrf ? "Transfer" : categoryKey(tx.kategori))],
    tx.merchant ? ["Nama / Merchant", esc(tx.merchant)] : null,
    tx.deskripsi ? ["Catatan", esc(tx.deskripsi)] : null,
    tx.sumber ? ["Sumber", esc(tx.sumber)] : null,
  ].filter(Boolean);

  const html = `
    <div class="tx-detail-hero">
      <div class="tx-detail-ico" style="--c:${cs.c};--cbg:${cs.bg}" aria-hidden="true">${categoryIconHtml(isTrf ? "Transfer" : tx.kategori, 28)}</div>
      <div><span class="badge ${badgeCls}">${badgeText}</span></div>
      <div class="tx-detail-amt ${amtCls}">${esc(amtText)}</div>
      <div class="tx-detail-title">${esc(title)}</div>
    </div>
    <div class="tx-detail-list">
      ${rows.map(([k, v, raw]) => `<div class="tx-detail-row"><span>${k}</span><b>${raw ? v : v}</b></div>`).join("")}
    </div>
    <div id="txDetailPhotoSlot" class="hidden" style="margin-top:12px"></div>
    <div class="form-actions">
      <button type="button" class="btn btn-ghost" data-sheet-close>Tutup</button>
      <button type="button" class="btn btn-primary" id="txDetailEditBtn"><svg class="ico"><use href="#i-edit"/></svg>Edit</button>
    </div>`;

  openSheet("Detail Transaksi 🧾", html, (body) => {
    body.querySelector("#txDetailEditBtn").addEventListener("click", () => {
      if (pair && pair.out && pair.inn) openTransferForm(pair);
      else openTxForm({ tx });
    });
    const photoSlot = body.querySelector("#txDetailPhotoSlot");
    loadReceiptPhotoDataUrl(tx).then((url) => {
      if (!url || !photoSlot) return;
      photoSlot.classList.remove("hidden");
      photoSlot.innerHTML = `
        <div class="receipt-attach-box">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800">
            <span>${tx.receiptCloudId ? "☁️ Foto Struk · Google Drive" : "📱 Foto Struk · Lokal Browser"}</span>
            <span style="color:var(--primary)">Ketuk perbesar</span>
          </div>
          <img src="${url}" class="receipt-preview-img" id="txDetailPhotoImg" alt="Foto struk" />
        </div>`;
      photoSlot.querySelector("#txDetailPhotoImg").addEventListener("click", () => openReceiptLightbox(url));
    }).catch(() => {});
  });
}

function openTxById(id) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  openTxDetail(tx);
}

// ---------------- Form budget ----------------
function openBudgetForm(budget = null) {
  const isEdit = !!budget;
  const bulanDefault = isEdit ? budget.bulan : state.budgetMonth;
  const used = (ym) => state.budgets.filter((b) => b.bulan === ym && (!isEdit || b.id !== budget.id));
  const allCats = allCategoryNamesWeb();
  const free = allCats.filter((c) => !used(bulanDefault).some((b) => sameText(b.kategori, c)));
  const f = { kategori: isEdit ? budget.kategori : (free[0] || allCats[0]) };
  const html = `
    <form class="form" id="bForm" novalidate>
      ${isEdit
        ? `<div class="form-note">🧮 <span>Budget <b>${esc(budget.kategori)}</b> untuk <b>${esc(monthLabel(budget.bulan))}</b>. Kategori &amp; bulan tidak bisa diubah (sama seperti di aplikasi).</span></div>`
        : `<div class="field">
             <div class="acct-picker-head">
               <span class="field-label" style="margin:0">Kategori</span>
               <button type="button" class="btn-plus-mini" id="bAddCatBtn" title="Tambah kategori custom (Logo AI)" aria-label="Tambah kategori custom">+</button>
             </div>
             ${pickGroup("bCat", categoryItems(), f.kategori)}
           </div>
           <label class="field"><span class="field-label">Bulan</span><input type="month" id="bMonth" value="${esc(bulanDefault)}" required /></label>`}
      ${amountFieldHtml("bLimit", isEdit ? budget.limitAmount : 0, "Batas pengeluaran per bulan")}
      ${isEdit ? `<div class="hint">Terpakai: <b>${esc(fmtRp(budgetView(budget).spent))}</b></div>` : ""}
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="bDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="bSave">${isEdit ? "Simpan perubahan" : "Simpan budget ✨"}</button>
      </div>
    </form>`;
  openSheet(isEdit ? "Ubah budget ✏️" : "Budget baru 🧮", html, (body) => {
    const form = body.querySelector("#bForm");
    const limitInput = body.querySelector("#bLimit");
    bindAmountInput(limitInput);
    if (!isEdit) {
      bindPickGroup(body, "bCat", (v) => { f.kategori = v; });
      const bAddCat = body.querySelector("#bAddCatBtn");
      if (bAddCat) bAddCat.addEventListener("click", () => openCustomCategorySheet({ onSelect: () => openBudgetForm(null) }));
    }

    if (isEdit) {
      body.querySelector("#bDelete").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await askConfirm(`Hapus budget ${budget.kategori} ${monthLabel(budget.bulan)}? Transaksinya tidak ikut terhapus.`);
        if (!ok) return;
        try {
          await withBusy(btn, "Menghapus...", async () => { ensureOnline(); await api.budgetDelete(budget.id); });
          removeById(state.budgets, budget.id);
          closeSheet();
          toast("Budget dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const limitAmount = readAmount(limitInput);
      const bulan = isEdit ? budget.bulan : body.querySelector("#bMonth").value;
      if (!/^\d{4}-\d{2}$/.test(bulan || "")) return setFormError(form, "Bulan wajib diisi");
      if (!(limitAmount > 0)) return setFormError(form, "Limit harus lebih dari 0");
      if (!isEdit && used(bulan).some((b) => sameText(b.kategori, f.kategori)))
        return setFormError(form, "Budget untuk kategori ini di bulan tersebut sudah ada");
      const record = isEdit
        ? { ...budget, limitAmount, enabled: budget.enabled !== false }
        : { id: f.id || (f.id = uuid()), kategori: f.kategori, bulan, limitAmount, enabled: true };
      try {
        await withBusy(body.querySelector("#bSave"), "Menyimpan...", async () => { ensureOnline(); await api.budgetUpsert(record); });
        upsertById(state.budgets, record);
        state.budgetMonth = bulan;
        closeSheet();
        toast(isEdit ? "Budget diperbarui ✅" : "Budget tersimpan ✨");
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

async function copyBudgetsFromPrevMonth() {
  const target = state.budgetMonth;
  const source = addMonths(target, -1);
  const list = copyableBudgets(source, target);
  if (list.length === 0) return;
  const ok = await askConfirm(`Salin ${list.length} budget dari ${monthLabel(source)} ke ${monthLabel(target)}?`, { yes: "Ya, salin", emoji: "📋" });
  if (!ok) return;
  let done = 0;
  try {
    ensureOnline();
    showLoader(true);
    for (const b of list) {
      const record = { id: uuid(), kategori: b.kategori, bulan: target, limitAmount: Number(b.limitAmount) || 0, enabled: true };
      await api.budgetUpsert(record);
      state.budgets.push(record);
      done++;
    }
    toast(`${done} budget tersalin 📋`);
  } catch (err) {
    toast(`${done} tersalin, sisanya gagal: ${err.message}`, "error");
  } finally {
    showLoader(false);
    commitLocal();
  }
}

// ---------------- Form goal ----------------
function openGoalForm(goal = null) {
  const isEdit = !!goal;
  const f = { sourceAkun: isEdit ? (goal.sourceAkun || "Tunai") : "Tunai", autoDebit: isEdit ? !!goal.autoDebit : false };
  const sources = allAccountNames().filter((a) => !/^tabungan\b/i.test(a));
  const html = `
    <form class="form" id="gForm" novalidate>
      <label class="field"><span class="field-label">Nama goal</span><input id="gName" maxlength="60" placeholder="mis. Liburan ke Bali 🏝️" value="${esc(isEdit ? goal.name : "")}" autocomplete="off" required /></label>
      ${amountFieldHtml("gTarget", isEdit ? goal.targetAmount : 0, "Target")}
      <label class="field"><span class="field-label">Deadline</span><input type="date" id="gDeadline" value="${esc(isEdit ? goal.deadline : "")}" min="${esc(todayIso())}" required /></label>
      <div class="field"><span class="field-label">Akun sumber tabungan</span>${pickGroup("gSource", accountItems(sources), f.sourceAkun)}</div>
      ${amountFieldHtml("gAlloc", isEdit ? goal.monthlyAllocation : 0, "Alokasi per bulan (opsional)")}
      <div class="switch-row">
        <div class="switch-text"><div class="switch-title">Auto-debit tiap bulan</div><div class="switch-sub">Aplikasi HP otomatis memindahkan alokasi dari akun sumber tiap tanggal 1.</div></div>
        <label class="switch"><input type="checkbox" id="gAuto" ${f.autoDebit ? "checked" : ""} aria-label="Auto-debit tiap bulan" /><span class="track"></span></label>
      </div>
      ${isEdit ? `<div class="hint">Akun tabungan: <b>${esc(goal.goalAkun || "-")}</b> (tidak berubah walau nama goal diganti)</div>` : `<div class="hint">Saldo goal disimpan di akun <b>Tabungan &lt;nama goal&gt;</b>.</div>`}
      <div class="form-error" role="alert"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="gDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="gSave">${isEdit ? "Simpan perubahan" : "Buat goal 🎯"}</button>
      </div>
    </form>`;
  openSheet(isEdit ? "Ubah goal ✏️" : "Goal tabungan baru 🎯", html, (body) => {
    const form = body.querySelector("#gForm");
    const target = body.querySelector("#gTarget");
    const alloc = body.querySelector("#gAlloc");
    bindAmountInput(target);
    bindAmountInput(alloc);
    bindPickGroup(body, "gSource", (v) => { f.sourceAkun = v; });

    if (isEdit) {
      body.querySelector("#gDelete").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await askConfirm(`Hapus goal "${goal.name}"? Riwayat transfer tabungannya tetap ada.`);
        if (!ok) return;
        try {
          await withBusy(btn, "Menghapus...", async () => { ensureOnline(); await api.goalDelete(goal.id); });
          removeById(state.goals, goal.id);
          closeSheet();
          toast("Goal dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const name = body.querySelector("#gName").value.trim();
      const targetAmount = readAmount(target);
      const deadline = body.querySelector("#gDeadline").value;
      const monthlyAllocation = readAmount(alloc);
      const autoDebit = body.querySelector("#gAuto").checked;
      if (!name) return setFormError(form, "Nama goal wajib diisi");
      if (!(targetAmount > 0)) return setFormError(form, "Target harus lebih dari 0");
      if (!parseIso(deadline)) return setFormError(form, "Deadline wajib diisi");
      if (deadline < todayIso()) return setFormError(form, "Deadline tidak boleh sebelum hari ini");
      if (autoDebit && !(monthlyAllocation > 0)) return setFormError(form, "Isi alokasi per bulan untuk auto-debit");
      const record = {
        id: isEdit ? goal.id : (f.id || (f.id = uuid())),
        name,
        targetAmount,
        deadline,
        monthlyAllocation,
        autoDebit,
        currentAmount: isEdit ? (Number(goal.currentAmount) || 0) : 0,
        sourceAkun: f.sourceAkun || "Tunai",
        goalAkun: isEdit && goal.goalAkun ? goal.goalAkun : ("Tabungan " + name).slice(0, 40),
        enabled: isEdit ? goal.enabled !== false : true,
      };
      if (sameText(record.sourceAkun, record.goalAkun)) return setFormError(form, "Akun sumber dan akun goal tidak boleh sama");
      try {
        await withBusy(body.querySelector("#gSave"), "Menyimpan...", async () => { ensureOnline(); await api.goalUpsert(record); });
        upsertById(state.goals, record);
        closeSheet();
        toast(isEdit ? "Goal diperbarui ✅" : "Goal dibuat 🎯 Semangat nabung!");
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

function openTabungForm(goal) {
  const v = goalView(goal);
  const html = `
    <form class="form" id="tbForm" novalidate>
      <div class="form-note">🎯 <span><b>${esc(goal.name)}</b> — terkumpul ${esc(fmtRp(v.saldo))} dari ${esc(fmtRp(v.target))}${v.remaining > 0 ? ` (kurang ${esc(fmtRp(v.remaining))})` : " 🎉"}</span></div>
      ${amountFieldHtml("tbAmount", 0, "Jumlah yang ditabung")}
      <div class="hint">Dipindahkan dari <b>${esc(goal.sourceAkun || "Tunai")}</b> (saldo ${esc(fmtRp(balanceOf(goal.sourceAkun || "Tunai")))}) ke <b>${esc(goal.goalAkun || "-")}</b>.</div>
      <div class="form-error" role="alert" style="margin-top:10px"></div>
      <div class="form-actions"><button type="submit" class="btn btn-primary" id="tbSave">${JAR_ICON}Tabung sekarang</button></div>
    </form>`;
  openSheet("Tabung ke goal 💰", html, (body) => {
    const form = body.querySelector("#tbForm");
    const amount = body.querySelector("#tbAmount");
    bindAmountInput(amount);
    amount.setAttribute("autofocus", "");
    const ids = { outId: uuid(), inId: uuid() };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const jumlah = readAmount(amount);
      const src = goal.sourceAkun || "Tunai";
      if (!(jumlah > 0)) return setFormError(form, "Jumlah harus lebih dari 0");
      if (!goal.goalAkun) return setFormError(form, "Akun goal belum diset");
      if (sameText(src, goal.goalAkun)) return setFormError(form, "Akun sumber dan akun goal tidak boleh sama");
      const saldo = balanceOf(src);
      if (saldo <= 0) return setFormError(form, `Saldo ${src} kosong, tidak bisa menabung.`);
      if (jumlah > saldo) return setFormError(form, `Saldo ${src} tidak cukup. Sisa: ${fmtRpRaw(saldo)}`);
      const t = { fromAkun: src, toAkun: goal.goalAkun, jumlah, tanggal: todayIso(), jam: nowHms(), deskripsi: `Tabung untuk: ${goal.name} #goal`, ...ids };
      try {
        await withBusy(body.querySelector("#tbSave"), "Menabung...", async () => { ensureOnline(); await api.transfer(t); });
        transferLegs(t).forEach((leg) => upsertById(state.transactions, leg));
        closeSheet();
        const after = goalView(goal);
        toast(after.saldo >= after.target ? "Goal tercapai! 🎉🏆" : `Tersimpan! ${after.pct.toFixed(0)}% menuju target 🎯`);
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

// ---------------- Form transaksi berulang ----------------
function openRecurringForm(rule = null) {
  const isEdit = !!rule;
  const f = {
    tipe: isEdit ? (sameText(rule.tipe, "Pemasukan") ? "Pemasukan" : "Pengeluaran") : "Pengeluaran",
    kategori: isEdit ? categoryKey(rule.kategori) : "Tagihan",
    akun: isEdit ? (rule.akun || "Tunai") : "Tunai",
    freq: isEdit ? String(rule.frequency || "MONTHLY").toUpperCase() : "MONTHLY",
    dayOfMonth: isEdit ? Number(rule.dayOfMonth) || 1 : new Date().getDate(),
    dayOfWeek: isEdit ? weekdayOf(rule.startDate) : weekdayOf(todayIso()),
    monthOfYear: isEdit ? Number(rule.monthOfYear) || 1 : new Date().getMonth() + 1,
    startTouched: isEdit,
  };
  const startInit = isEdit ? rule.startDate : suggestStartDate(f.freq, f.dayOfMonth, f.dayOfWeek, f.monthOfYear);
  const freqSeg = Object.entries(FREQ_LABEL).map(([k, label]) =>
    `<button type="button" class="seg-btn ${f.freq === k ? "active" : ""}" data-freq="${k}">${label}</button>`).join("");
  const html = `
    <form class="form" id="rForm" novalidate>
      <div class="form-note">🔁 <span>Transaksi dibuat otomatis oleh <b>aplikasi HP</b> sesuai jadwal (jam 09:00), lalu tersinkron ke sini.</span></div>
      <div class="type-toggle" role="radiogroup" aria-label="Tipe transaksi">
        <button type="button" class="type-btn out ${f.tipe === "Pengeluaran" ? "active" : ""}" data-tipe="Pengeluaran">🔻 Pengeluaran</button>
        <button type="button" class="type-btn in ${f.tipe === "Pemasukan" ? "active" : ""}" data-tipe="Pemasukan">🔺 Pemasukan</button>
      </div>
      ${amountFieldHtml("rAmount", isEdit ? rule.jumlah : 0)}
      <label class="field"><span class="field-label">Nama</span><input id="rMerchant" maxlength="80" placeholder="mis. Gaji, Netflix, Listrik PLN" value="${esc(isEdit ? rule.merchant : "")}" autocomplete="off" /></label>
      <div class="field">
        <div class="acct-picker-head">
          <span class="field-label" style="margin:0">Kategori</span>
          <button type="button" class="btn-plus-mini" id="rAddCatBtn" title="Tambah kategori custom (Logo AI)" aria-label="Tambah kategori custom">+</button>
        </div>
        ${pickGroup("rCat", categoryItems(), f.kategori)}
      </div>
      <div class="field"><span class="field-label">Akun</span>${pickGroup("rAkun", accountItems(), f.akun)}</div>
      ${isEdit ? `<div class="form-note">📅 <span>Jadwal: <b>${esc(describeSchedule(rule))}</b>${upcomingRun(rule) ? ` · berikutnya <b>${esc(dateLabel(upcomingRun(rule), true))}</b>` : ""}.
        Untuk mengganti jadwal, hapus lalu buat jadwal baru (HP menyimpan urutan jadwalnya sendiri).</span></div>` : ""}
      <div id="rSchedule" class="${isEdit ? "hidden" : ""}">
        <div class="field"><span class="field-label">Frekuensi</span><div class="seg seg-full" id="rFreq">${freqSeg}</div></div>
        <div class="field" id="rWeekly"><span class="field-label">Hari</span>${pickGroup("rDow", WEEKDAYS.map((d, i) => ({ value: String(i + 1), label: d.slice(0, 3) })), String(f.dayOfWeek))}</div>
        <div class="row-2" id="rDayRow">
          <label class="field" id="rMonthOfYearField"><span class="field-label">Bulan</span>
            <select id="rMonthOfYear">${MONTHS.map((m, i) => `<option value="${i + 1}" ${f.monthOfYear === i + 1 ? "selected" : ""}>${m}</option>`).join("")}</select></label>
          <label class="field"><span class="field-label">Tanggal (1–31)</span><input type="number" id="rDom" min="1" max="31" inputmode="numeric" value="${f.dayOfMonth}" /></label>
        </div>
        <label class="field"><span class="field-label">Mulai</span><input type="date" id="rStart" value="${esc(startInit)}" min="${esc(todayIso())}" required /></label>
        <div class="hint" id="rPreview" style="margin:-4px 0 14px"></div>
      </div>
      <label class="field"><span class="field-label">Catatan</span><input id="rDesc" maxlength="200" placeholder="opsional" value="${esc(isEdit ? rule.deskripsi : "")}" autocomplete="off" /></label>
      <div class="form-error" role="alert" style="margin-top:10px"></div>
      <div class="form-actions">
        ${isEdit ? `<button type="button" class="btn btn-danger-soft" id="rDelete"><svg class="ico"><use href="#i-trash"/></svg>Hapus</button>` : ""}
        <button type="submit" class="btn btn-primary" id="rSave">${isEdit ? "Simpan perubahan" : "Simpan jadwal 🔁"}</button>
      </div>
    </form>`;

  openSheet(isEdit ? "Ubah transaksi berulang ✏️" : "Transaksi berulang baru 🔁", html, (body) => {
    const form = body.querySelector("#rForm");
    const amount = body.querySelector("#rAmount");
    const startInput = body.querySelector("#rStart");
    const domInput = body.querySelector("#rDom");
    const moySelect = body.querySelector("#rMonthOfYear");
    bindAmountInput(amount);

    const rAddCat = body.querySelector("#rAddCatBtn");
    if (rAddCat) rAddCat.addEventListener("click", () => openCustomCategorySheet({ onSelect: () => openRecurringForm(rule) }));
    const sync = () => {
      body.querySelector("#rWeekly").classList.toggle("hidden", f.freq !== "WEEKLY");
      body.querySelector("#rDayRow").classList.toggle("hidden", !(f.freq === "MONTHLY" || f.freq === "YEARLY"));
      body.querySelector("#rMonthOfYearField").classList.toggle("hidden", f.freq !== "YEARLY");
      if (!f.startTouched) startInput.value = suggestStartDate(f.freq, f.dayOfMonth, f.dayOfWeek, f.monthOfYear);
      const start = startInput.value;
      if (parseIso(start)) {
        const preview = { frequency: f.freq, dayOfMonth: f.dayOfMonth, monthOfYear: f.monthOfYear };
        const dates = [start];
        for (let i = 0; i < 2; i++) dates.push(nextRunAfter(dates[dates.length - 1], preview));
        body.querySelector("#rPreview").innerHTML = `📅 Jadwal: <b>${dates.map((d) => esc(dateLabel(d, true))).join(" → ")}</b> …`;
      } else body.querySelector("#rPreview").textContent = "";
    };
    sync();

    body.querySelectorAll(".type-btn").forEach((b) => b.addEventListener("click", () => {
      f.tipe = b.dataset.tipe;
      body.querySelectorAll(".type-btn").forEach((x) => x.classList.toggle("active", x === b));
    }));
    bindPickGroup(body, "rCat", (v) => { f.kategori = v; });
    bindPickGroup(body, "rAkun", (v) => { f.akun = v; });
    bindPickGroup(body, "rDow", (v) => {
      // Mingguan dijadwalkan dari hari tanggal mulai, jadi pilih hari = geser tanggal mulai
      f.dayOfWeek = Number(v);
      startInput.value = suggestStartDate("WEEKLY", f.dayOfMonth, f.dayOfWeek, f.monthOfYear);
      sync();
    });
    body.querySelector("#rFreq").addEventListener("click", (e) => {
      const b = e.target.closest("[data-freq]");
      if (!b) return;
      f.freq = b.dataset.freq;
      body.querySelectorAll("#rFreq .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      sync();
    });
    domInput.addEventListener("input", () => { f.dayOfMonth = clamp(Number(domInput.value) || 1, 1, 31); sync(); });
    moySelect.addEventListener("change", () => { f.monthOfYear = Number(moySelect.value) || 1; sync(); });
    startInput.addEventListener("change", () => {
      f.startTouched = true;
      if (f.freq === "WEEKLY" && parseIso(startInput.value)) {
        // Aplikasi menjadwalkan mingguan berdasarkan hari dari tanggal mulai
        f.dayOfWeek = weekdayOf(startInput.value);
        body.querySelectorAll("#rDow .pick").forEach((x) => x.classList.toggle("active", Number(x.dataset.value) === f.dayOfWeek));
      }
      sync();
    });

    if (isEdit) {
      body.querySelector("#rDelete").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await askConfirm(`Hapus jadwal "${rule.merchant || rule.kategori}"? Transaksi yang sudah tercatat tidak ikut terhapus.`);
        if (!ok) return;
        try {
          await withBusy(btn, "Menghapus...", async () => { ensureOnline(); await api.recurringDelete(rule.id); });
          removeById(state.recurring, rule.id);
          closeSheet();
          toast("Jadwal dihapus 🗑️");
          commitLocal();
        } catch (err) { setFormError(form, err.message); }
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setFormError(form, "");
      const jumlah = readAmount(amount);
      if (!(jumlah > 0)) return setFormError(form, "Jumlah harus lebih dari 0");
      const common = {
        tipe: f.tipe,
        kategori: f.kategori || "Lainnya",
        merchant: body.querySelector("#rMerchant").value.trim(),
        deskripsi: body.querySelector("#rDesc").value.trim(),
        jumlah,
        akun: f.akun || "Tunai",
      };
      let record;
      if (isEdit) {
        // Jadwal (frekuensi, tanggal, mulai, nextRunDate) dipertahankan apa adanya
        record = { ...rule, ...common, endDate: rule.endDate || null, enabled: rule.enabled !== false };
      } else {
        const startDate = startInput.value;
        const dom = Number(domInput.value);
        if (!parseIso(startDate)) return setFormError(form, "Tanggal mulai wajib diisi");
        if (startDate < todayIso()) return setFormError(form, "Tanggal mulai tidak boleh sebelum hari ini");
        if ((f.freq === "MONTHLY" || f.freq === "YEARLY") && !(dom >= 1 && dom <= 31)) return setFormError(form, "Tanggal harus 1–31");
        record = {
          id: f.id || (f.id = uuid()),
          ...common,
          frequency: f.freq,
          dayOfMonth: f.freq === "MONTHLY" || f.freq === "YEARLY" ? dom : 1,
          dayOfWeek: f.freq === "WEEKLY" ? weekdayOf(startDate) : 1,
          monthOfYear: f.freq === "YEARLY" ? f.monthOfYear : 1,
          startDate,
          endDate: null,
          enabled: true,
          nextRunDate: startDate,
        };
      }
      try {
        await withBusy(body.querySelector("#rSave"), "Menyimpan...", async () => { ensureOnline(); await api.recurringUpsert(record); });
        upsertById(state.recurring, record);
        closeSheet();
        toast(isEdit ? "Jadwal diperbarui ✅" : "Jadwal tersimpan 🔁");
        commitLocal();
      } catch (err) { setFormError(form, err.message); }
    });
  });
}

async function toggleRecurring(id, enabled, input) {
  const rule = state.recurring.find((r) => r.id === id);
  if (!rule) return;
  const record = { ...rule, enabled };
  input.disabled = true;
  try {
    ensureOnline();
    await api.recurringUpsert(record);
    upsertById(state.recurring, record);
    toast(enabled ? "Jadwal diaktifkan ▶️" : "Jadwal dijeda ⏸️");
    commitLocal();
  } catch (err) {
    input.checked = !enabled;
    toast(err.message, "error");
  } finally {
    input.disabled = false;
  }
}

// ---------------- Laporan bulanan (PDF/CSV) ----------------
function settlementRows() {
  return monthTx(state.month).slice().sort((a, b) => (a.tanggal + (a.jam || "")).localeCompare(b.tanggal + (b.jam || "")));
}

function settlementSummary() {
  const rows = settlementRows();
  const totals = monthTotals(state.month);
  const balances = accountBalances();
  const accountDelta = {};
  rows.forEach((t) => {
    const delta = isIncome(t) ? t.jumlah : isExpense(t) ? -t.jumlah : 0;
    accountDelta[t.akun] = (accountDelta[t.akun] || 0) + delta;
  });
  return {
    rows,
    income: totals.income,
    expense: totals.expense,
    net: totals.net,
    balance: totalBalance(),
    accountBalances: sortAccounts(Object.keys(balances)).filter((n) => Math.round(balances[n]) !== 0).map((n) => [n, balances[n]]),
    accountDelta: Object.entries(accountDelta).sort((a, b) => b[1] - a[1]),
    categoryExpense: Object.entries(expenseByCategory(state.month)).sort((a, b) => b[1] - a[1]),
  };
}

function csvCell(value) {
  let text = String(value ?? "");
  // Cegah formula injection saat CSV dibuka di Excel/Sheets
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadBlob(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadExportOpts() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_EXPORT_OPTS) || "{}");
    return { inkSaver: !!raw.inkSaver, summaryOnly: !!raw.summaryOnly };
  } catch {
    return { inkSaver: false, summaryOnly: false };
  }
}

function saveExportOpts(opts) {
  try {
    localStorage.setItem(LS_EXPORT_OPTS, JSON.stringify({ inkSaver: !!opts.inkSaver, summaryOnly: !!opts.summaryOnly }));
  } catch { /* abaikan */ }
}

function openExportOptionsSheet(mode) {
  const opts = loadExportOpts();
  const meta = mode === "business"
    ? { title: `Ekspor Laporan Bisnis ${monthLabel(state.bizMonth)}`, sub: "PDF Private Banking (Laba Rugi), Excel Multi-Sheet (.xlsx), atau CSV Standar" }
    : mode === "reception"
      ? { title: state.envTab === "out" ? "Ekspor Rekap Kasih Kado" : "Ekspor Rekap Amplop Masuk", sub: "PDF Buku Tamu siap cetak, Excel (.xlsx), atau CSV" }
      : { title: `Ekspor Laporan ${monthLabel(state.month)}`, sub: "PDF Private Banking (A4), Excel Multi-Sheet (.xlsx), atau CSV Standar" };

  const html = `
    <p style="margin:0 0 12px;font-size:13px;color:var(--muted)">${esc(meta.sub)}</p>
    <div style="border:1px solid var(--border);border-radius:14px;padding:10px 14px;background:var(--surface-soft,var(--card));margin-bottom:14px;display:flex;flex-direction:column;gap:10px">
      <label class="switch-row" style="cursor:pointer;margin:0;padding:0;border:none;background:none">
        <div class="switch-text">
          <div class="switch-title">Mode Hemat Tinta (Hitam Putih)</div>
          <div class="switch-sub">Matikan untuk mengikuti tema warna aktif (${esc(resolvedPaletteMeta().label)}).</div>
        </div>
        <input type="checkbox" id="expInkSaver" ${opts.inkSaver ? "checked" : ""} style="width:18px;height:18px" />
      </label>
      <label class="switch-row" style="cursor:pointer;margin:0;padding:8px 0 0;border-top:1px solid var(--border);background:none">
        <div class="switch-text">
          <div class="switch-title">Ringkasan 1 Halaman Saja</div>
          <div class="switch-sub">Hanya KPI &amp; ringkasan tanpa daftar rincian transaksi.</div>
        </div>
        <input type="checkbox" id="expSummaryOnly" ${opts.summaryOnly ? "checked" : ""} style="width:18px;height:18px" />
      </label>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <button type="button" class="btn btn-primary btn-block" id="expBtnPdf">📄 Unduh Laporan PDF Resmi (A4)</button>
      <button type="button" class="btn btn-soft btn-block" id="expBtnXlsx">📗 Unduh Excel Multi-Sheet (.xlsx)</button>
      <button type="button" class="btn btn-ghost btn-block" id="expBtnCsv">📊 Unduh CSV Standar (UTF-8)</button>
    </div>`;

  openSheet(meta.title, html, (body) => {
    const readOpts = () => {
      const next = {
        inkSaver: !!body.querySelector("#expInkSaver")?.checked,
        summaryOnly: !!body.querySelector("#expSummaryOnly")?.checked,
      };
      saveExportOpts(next);
      return next;
    };
    body.querySelector("#expBtnPdf").addEventListener("click", () => {
      const chosen = readOpts();
      closeSheet();
      if (mode === "business") downloadBusinessPdf(chosen);
      else if (mode === "reception") downloadEnvelopesPdf(chosen);
      else downloadSettlementPdf(chosen);
    });
    body.querySelector("#expBtnXlsx").addEventListener("click", () => {
      closeSheet();
      if (mode === "business") downloadBusinessXlsx();
      else if (mode === "reception") downloadEnvelopesXlsx();
      else downloadSettlementXlsx();
    });
    body.querySelector("#expBtnCsv").addEventListener("click", () => {
      closeSheet();
      if (mode === "business") downloadBusinessCsv();
      else if (mode === "reception") downloadEnvelopesCsv();
      else downloadSettlementCsv();
    });
  });
}

function downloadSettlementCsv() {
  const sum = settlementSummary();
  const savingsPct = sum.income > 0 ? ((sum.net / sum.income) * 100).toFixed(1) : "0.0";
  const lines = [
    ["CATALYST · LAPORAN KEUANGAN BULANAN", monthLabel(state.month)],
    ["Total Aset", Math.round(sum.balance)],
    ["Total Pemasukan", Math.round(sum.income)],
    ["Total Pengeluaran", Math.round(sum.expense)],
    ["Surplus / Selisih", Math.round(sum.net)],
    ["Rasio Tabungan (%)", `${savingsPct}%`],
    ["Total Transaksi", sum.rows.length],
    [],
    ["RINGKASAN SALDO DOMPET"],
    ["Dompet", "Saldo"],
    ...sum.accountBalances.map(([name, val]) => [name, Math.round(val)]),
    [],
    ["KOMPOSISI KATEGORI PENGELUARAN"],
    ["Kategori", "Jumlah"],
    ...sum.categoryExpense.map(([name, val]) => [name, Math.round(val)]),
    [],
    ["DAFTAR TRANSAKSI"],
    ["Tanggal", "Jam", "Tipe", "Kategori", "Dompet", "Merchant", "Catatan", "Pemasukan", "Pengeluaran"],
    ...sum.rows.map((t) => [
      t.tanggal,
      (t.jam || "").slice(0, 5),
      t.tipe,
      t.kategori,
      t.akun,
      t.merchant,
      t.deskripsi,
      isIncome(t) ? Math.round(t.jumlah || 0) : "",
      isExpense(t) ? Math.round(t.jumlah || 0) : "",
    ]),
  ];
  const csv = lines.map((row) => row.map(csvCell).join(";")).join("\n");
  downloadBlob(`catalyst-laporan-${state.month}.csv`, "\ufeff" + csv, "text/csv;charset=utf-8");
  toast("CSV diunduh 📊");
}

function downloadSettlementXlsx() {
  const sum = settlementSummary();
  const savingsPct = sum.income > 0 ? ((sum.net / sum.income) * 100).toFixed(1) : "0.0";
  if (!window.CatalystExport) return downloadSettlementCsv();
  const totalExp = Math.max(1, sum.expense || 0);
  const deltaMap = Object.fromEntries(sum.accountDelta || []);
  const ok = window.CatalystExport.downloadMultiSheetXlsx(`catalyst-laporan-${state.month}.xlsx`, [
    {
      name: "Ringkasan",
      rows: [
        ["CATALYST · LAPORAN KEUANGAN BULANAN", monthLabel(state.month)],
        [],
        ["Metrik Utama", "Nilai (Rp)", "Keterangan"],
        ["Total Aset", Math.round(sum.balance), "Akumulasi semua dompet"],
        ["Total Pemasukan", Math.round(sum.income), "Pemasukan tercatat"],
        ["Total Pengeluaran", Math.round(sum.expense), "Pengeluaran tercatat"],
        ["Surplus / Selisih", Math.round(sum.net), "Pemasukan - Pengeluaran"],
        ["Rasio Tabungan", `${savingsPct}%`, Number(savingsPct) >= 20 ? "Sehat (>= 20%)" : "Di bawah 20%"],
        ["Total Transaksi", sum.rows.length, `Periode ${monthLabel(state.month)}`],
      ],
    },
    {
      name: "Transaksi",
      rows: [
        ["Tanggal", "Jam", "Tipe", "Kategori", "Dompet", "Merchant", "Catatan", "Pemasukan", "Pengeluaran"],
        ...sum.rows.map((t) => [
          t.tanggal,
          (t.jam || "").slice(0, 5),
          t.tipe,
          t.kategori,
          t.akun,
          t.merchant,
          t.deskripsi,
          isIncome(t) ? Math.round(t.jumlah || 0) : "",
          isExpense(t) ? Math.round(t.jumlah || 0) : "",
        ]),
      ],
    },
    {
      name: "Kategori",
      rows: [
        ["Kategori Pengeluaran", "Total (Rp)", "Porsi (%)"],
        ...sum.categoryExpense.map(([name, val]) => [name, Math.round(val), `${Math.round((val / totalExp) * 100)}%`]),
      ],
    },
    {
      name: "Dompet",
      rows: [
        ["Dompet / Akun", "Saldo Akhir (Rp)", "Mutasi Bulan Ini (Rp)"],
        ...sum.accountBalances.map(([name, bal]) => [name, Math.round(bal), Math.round(deltaMap[name] || 0)]),
      ],
    },
  ]);
  if (!ok) {
    toast("Library Excel belum termuat, mengunduh CSV sebagai alternatif.", "info");
    return downloadSettlementCsv();
  }
  toast("Laporan Excel (.xlsx) diunduh 📗");
}

function downloadSettlementPdf(opts) {
  if (!window.CatalystExport || !window.jspdf || !window.jspdf.jsPDF) {
    toast("Library PDF belum termuat. Coba lagi saat online.", "error");
    return;
  }
  const sum = settlementSummary();
  const days = Math.max(1, new Date(Number(state.month.slice(0, 4)), Number(state.month.slice(5, 7)), 0).getDate());
  const resolved = { ...loadExportOpts(), ...(opts || {}), paletteId: state.palette };
  window.CatalystExport.downloadPersonalPdf(
    {
      ym: state.month,
      monthLabel: monthLabel(state.month),
      balance: sum.balance,
      income: sum.income,
      expense: sum.expense,
      net: sum.net,
      avgDaily: sum.expense / days,
      accountBalances: sum.accountBalances,
      accountDelta: sum.accountDelta,
      categoryExpense: sum.categoryExpense,
      rows: sum.rows,
    },
    resolved
  );
  toast("Laporan PDF Private Banking diunduh 📄");
}

// ---------------- Tema ----------------
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
function resolvedTheme() {
  return state.theme === "dark" || (state.theme === "system" && darkQuery.matches) ? "dark" : "light";
}
const WEB_THEME_PALETTES = [
  { id: "neko", label: "Kucing Neko", emoji: "🐱", animated: true, subtitle: "Animasi kucing mengintip, berkedip & jejak kaki", grad: "linear-gradient(135deg,#F472B6,#FB923C 55%,#FBBF24)", metaLight: "#DB2777", metaDark: "#9D174D" },
  { id: "shiba", label: "Shiba Ceria", emoji: "🐶", animated: true, subtitle: "Animasi shiba goyang telinga & hati melayang", grad: "linear-gradient(135deg,#F59E0B,#FB923C 55%,#F43F5E)", metaLight: "#D97706", metaDark: "#B45309" },
  { id: "sakura", label: "Sakura & Kelinci", emoji: "🌸", animated: true, subtitle: "Kelopak sakura jatuh & kelinci menggemaskan", grad: "linear-gradient(135deg,#EC4899,#F472B6 55%,#C084FC)", metaLight: "#DB2777", metaDark: "#9D174D" },
  { id: "astronaut", label: "Kucing Astronot", emoji: "🚀", animated: true, subtitle: "Kucing luar angkasa, bintang & meteor lucu", grad: "linear-gradient(135deg,#312E81,#4F46E5 55%,#06B6D4)", metaLight: "#4338CA", metaDark: "#1E1B4B" },
  { id: "aquarium", label: "Paus & Ubur-ubur", emoji: "🐳", animated: true, subtitle: "Paus mungil berenang, ubur-ubur & gelembung", grad: "linear-gradient(135deg,#0284C7,#0EA5E9 55%,#14B8A6)", metaLight: "#0284C7", metaDark: "#075985" },
  { id: "berry", label: "Candy Berry", emoji: "🎨", animated: false, subtitle: "Pink & Lavender khas Catalyst", grad: "linear-gradient(135deg,#D63F86,#A04FD6 55%,#6F5BEA)", metaLight: "#D63F86", metaDark: "#B8336F" },
  { id: "ocean", label: "Ocean Cobalt", emoji: "🎨", animated: false, subtitle: "Biru segar fintech modern", grad: "linear-gradient(135deg,#0284C7,#2563EB 55%,#4F46E5)", metaLight: "#1D4ED8", metaDark: "#0369A1" },
  { id: "emerald", label: "Matcha Emerald", emoji: "🎨", animated: false, subtitle: "Hijau tenang & fokus tumbuh", grad: "linear-gradient(135deg,#059669,#0D9488 55%,#0891B2)", metaLight: "#047857", metaDark: "#047857" },
  { id: "sunset", label: "Sunset Amber", emoji: "🎨", animated: false, subtitle: "Hangat karamel & koral cerah", grad: "linear-gradient(135deg,#EA580C,#F97316 55%,#E11D48)", metaLight: "#C2410C", metaDark: "#C2410C" },
  { id: "royal", label: "Royal Violet", emoji: "🎨", animated: false, subtitle: "Indigo & ungu elegan", grad: "linear-gradient(135deg,#4F46E5,#7C3AED 55%,#A855F7)", metaLight: "#6D28D9", metaDark: "#4338CA" },
  { id: "obsidian", label: "Graphite Gold", emoji: "🎨", animated: false, subtitle: "Minimalis gelap & aksen emas", grad: "linear-gradient(135deg,#1E293B,#334155 55%,#92400E)", metaLight: "#1E293B", metaDark: "#0F172A" },
];
function resolvedPaletteMeta() {
  return WEB_THEME_PALETTES.find((p) => p.id === state.palette) || WEB_THEME_PALETTES.find((p) => p.id === "berry") || WEB_THEME_PALETTES[0];
}
function renderThemeAnimMarkup(paletteId) {
  if (paletteId === "neko") {
    return `<div class="hero-theme-anim" aria-hidden="true"><svg class="hta-svg" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
      <g class="hta-float-1" fill="rgba(255,255,255,0.28)"><ellipse cx="64" cy="92" rx="7" ry="5"/><circle cx="57" cy="84" r="2.6"/><circle cx="62" cy="81" r="2.6"/><circle cx="67" cy="81" r="2.6"/><circle cx="71" cy="84" r="2.6"/></g>
      <g class="hta-float-2" fill="rgba(255,255,255,0.24)"><ellipse cx="194" cy="96" rx="6" ry="4.5"/><circle cx="188" cy="89" r="2.2"/><circle cx="192" cy="86" r="2.2"/><circle cx="196" cy="86" r="2.2"/><circle cx="200" cy="89" r="2.2"/></g>
      <g class="hta-bob" transform="translate(298,96)">
        <path class="hta-wag" d="M-24 14 Q-44 0 -36 -18" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="6" stroke-linecap="round"/>
        <polygon points="-22,-6 -18,-34 -2,-18" fill="rgba(255,255,255,0.34)"/>
        <polygon points="22,-6 18,-34 2,-18" fill="rgba(255,255,255,0.34)"/>
        <polygon points="-18,-10 -16,-27 -6,-17" fill="rgba(255,209,232,0.52)"/>
        <polygon points="18,-10 16,-27 6,-17" fill="rgba(255,209,232,0.52)"/>
        <ellipse cx="0" cy="4" rx="26" ry="21" fill="rgba(255,255,255,0.34)"/>
        <g class="hta-blink"><circle cx="-10" cy="2" r="3.4" fill="rgba(255,255,255,0.88)"/><circle cx="10" cy="2" r="3.4" fill="rgba(255,255,255,0.88)"/></g>
        <circle cx="-15" cy="9" r="4" fill="rgba(255,209,232,0.52)"/><circle cx="15" cy="9" r="4" fill="rgba(255,209,232,0.52)"/>
        <circle cx="0" cy="7" r="2.3" fill="rgba(255,255,255,0.86)"/>
        <path d="M-14 7 L-30 5 M-14 11 L-29 13 M14 7 L30 5 M14 11 L29 13" stroke="rgba(255,255,255,0.62)" stroke-width="1.5" stroke-linecap="round"/>
      </g>
    </svg></div>`;
  }
  if (paletteId === "shiba") {
    return `<div class="hero-theme-anim" aria-hidden="true"><svg class="hta-svg" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
      <path class="hta-float-1" d="M74 92 C66 84 68 74 74 80 C80 74 82 84 74 92Z" fill="rgba(255,255,255,0.34)"/>
      <path class="hta-float-2" d="M210 96 C203 89 205 80 210 85 C215 80 217 89 210 96Z" fill="rgba(255,255,255,0.30)"/>
      <g class="hta-bob" transform="translate(298,96)">
        <polygon class="hta-wag" points="-24,-4 -20,-32 -4,-18" fill="rgba(255,255,255,0.34)"/>
        <polygon class="hta-wag" points="24,-4 20,-32 4,-18" fill="rgba(255,255,255,0.34)"/>
        <ellipse cx="0" cy="4" rx="28" ry="21" fill="rgba(255,255,255,0.34)"/>
        <ellipse cx="0" cy="11" rx="19" ry="11" fill="rgba(255,243,196,0.48)"/>
        <circle cx="-9" cy="-7" r="2.4" fill="rgba(255,255,255,0.8)"/><circle cx="9" cy="-7" r="2.4" fill="rgba(255,255,255,0.8)"/>
        <g class="hta-blink"><circle cx="-10" cy="1" r="3.3" fill="rgba(255,255,255,0.9)"/><circle cx="10" cy="1" r="3.3" fill="rgba(255,255,255,0.9)"/></g>
        <ellipse cx="0" cy="8" rx="4.2" ry="2.8" fill="rgba(255,255,255,0.9)"/>
      </g>
    </svg></div>`;
  }
  if (paletteId === "sakura") {
    return `<div class="hero-theme-anim" aria-hidden="true"><svg class="hta-svg" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
      <ellipse class="hta-petal-1" cx="46" cy="10" rx="7" ry="4" fill="rgba(255,228,242,0.65)"/>
      <ellipse class="hta-petal-2" cx="128" cy="6" rx="6.5" ry="3.6" fill="rgba(255,228,242,0.58)"/>
      <ellipse class="hta-petal-3" cx="206" cy="12" rx="7" ry="3.8" fill="rgba(255,228,242,0.62)"/>
      <ellipse class="hta-petal-4" cx="274" cy="8" rx="6" ry="3.5" fill="rgba(255,228,242,0.55)"/>
      <g class="hta-bob" transform="translate(302,102)">
        <g class="hta-wag"><rect x="-15" y="-44" width="11" height="34" rx="5.5" fill="rgba(255,255,255,0.36)"/><rect x="-12" y="-39" width="5" height="24" rx="2.5" fill="rgba(255,214,236,0.56)"/></g>
        <g class="hta-wag"><rect x="4" y="-44" width="11" height="34" rx="5.5" fill="rgba(255,255,255,0.36)"/><rect x="7" y="-39" width="5" height="24" rx="2.5" fill="rgba(255,214,236,0.56)"/></g>
        <ellipse cx="0" cy="4" rx="23" ry="19" fill="rgba(255,255,255,0.36)"/>
        <g class="hta-blink"><circle cx="-8" cy="2" r="3.1" fill="rgba(255,255,255,0.9)"/><circle cx="8" cy="2" r="3.1" fill="rgba(255,255,255,0.9)"/></g>
        <circle cx="-14" cy="9" r="3.8" fill="rgba(255,214,236,0.55)"/><circle cx="14" cy="9" r="3.8" fill="rgba(255,214,236,0.55)"/>
        <circle cx="0" cy="7" r="2.2" fill="rgba(255,255,255,0.9)"/>
      </g>
    </svg></div>`;
  }
  if (paletteId === "astronaut") {
    return `<div class="hero-theme-anim" aria-hidden="true"><svg class="hta-svg" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
      <circle class="hta-twinkle-1" cx="52" cy="30" r="2.5" fill="#fff"/><circle class="hta-twinkle-2" cx="122" cy="84" r="2.2" fill="#fff"/>
      <circle class="hta-twinkle-1" cx="182" cy="26" r="2.8" fill="#fff"/><circle class="hta-twinkle-2" cx="242" cy="70" r="2.1" fill="#fff"/>
      <g transform="translate(224,36)"><circle cx="0" cy="0" r="9" fill="rgba(103,232,249,0.32)"/><ellipse cx="0" cy="0" rx="16" ry="3.8" transform="rotate(-16)" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="1.6"/></g>
      <g class="hta-zero-g" transform="translate(298,78)">
        <circle cx="0" cy="0" r="25" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.54)" stroke-width="2"/>
        <polygon points="-13,-2 -10,-18 -2,-9" fill="rgba(255,255,255,0.40)"/>
        <polygon points="13,-2 10,-18 2,-9" fill="rgba(255,255,255,0.40)"/>
        <circle cx="0" cy="3" r="14" fill="rgba(255,255,255,0.40)"/>
        <circle cx="-5.5" cy="2" r="2.6" fill="#fff"/><circle cx="5.5" cy="2" r="2.6" fill="#fff"/>
        <circle cx="-11" cy="-11" r="3" fill="rgba(255,255,255,0.58)"/>
      </g>
    </svg></div>`;
  }
  if (paletteId === "aquarium") {
    return `<div class="hero-theme-anim" aria-hidden="true"><svg class="hta-svg" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
      <circle class="hta-float-1" cx="62" cy="100" r="5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
      <circle class="hta-float-2" cx="148" cy="108" r="4" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="1.4"/>
      <circle class="hta-float-3" cx="256" cy="96" r="5.5" fill="none" stroke="rgba(255,255,255,0.40)" stroke-width="1.5"/>
      <g class="hta-bob" transform="translate(226,46)">
        <path d="M-12 0 A12 10 0 0 1 12 0 Z" fill="rgba(255,255,255,0.28)"/>
        <path d="M-6 0 Q-9 8 -5 14 M0 0 Q3 8 -1 15 M6 0 Q9 8 5 14" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.6" stroke-linecap="round"/>
      </g>
      <g class="hta-swim" transform="translate(294,94)">
        <ellipse cx="0" cy="0" rx="26" ry="17" fill="rgba(255,255,255,0.34)"/>
        <polygon class="hta-wag" points="22,0 38,-13 33,0 38,11" fill="rgba(255,255,255,0.34)"/>
        <circle cx="-13" cy="-2" r="3" fill="rgba(255,255,255,0.92)"/>
        <path d="M-4 -17 Q-7 -30 -16 -27 M-4 -17 Q0 -30 8 -27" fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="1.8" stroke-linecap="round"/>
      </g>
    </svg></div>`;
  }
  return "";
}
function syncHeroThemeAnimation() {
  const pal = resolvedPaletteMeta();
  const markup = pal.animated ? renderThemeAnimMarkup(pal.id) : "";
  document.querySelectorAll(".hero").forEach((heroEl) => {
    const existing = heroEl.querySelector(":scope > .hero-theme-anim");
    if (existing) existing.remove();
    if (markup) heroEl.insertAdjacentHTML("afterbegin", markup);
  });
}
function applyTheme() {
  const theme = resolvedTheme();
  const pal = resolvedPaletteMeta();
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.setAttribute("data-palette", pal.id);
  const metaEl = document.getElementById("metaThemeColor");
  if (metaEl) metaEl.setAttribute("content", theme === "dark" ? pal.metaDark : pal.metaLight);
  syncHeroThemeAnimation();
}
function setTheme(pref) {
  state.theme = pref;
  localStorage.setItem(LS_THEME, pref);
  applyTheme();
  renderSettings();
  if (state.page === "stats") renderStats();
}
function setPalette(id) {
  const pal = WEB_THEME_PALETTES.find((p) => p.id === id) || WEB_THEME_PALETTES[0];
  state.palette = pal.id;
  localStorage.setItem(LS_PALETTE, pal.id);
  applyTheme();
  renderSettings();
  if (state.page === "stats") renderStats();
  toast(`Tema "${pal.label}" diterapkan ${pal.emoji || "✨"}`);
}
function openThemeGallerySheet() {
  let filter = "all";
  const renderBody = (body) => {
    const activePal = resolvedPaletteMeta();
    const animList = WEB_THEME_PALETTES.filter((p) => p.animated);
    const classicList = WEB_THEME_PALETTES.filter((p) => !p.animated);
    const modeTxt = state.theme === "dark" ? "Mode Gelap" : state.theme === "light" ? "Mode Terang" : "Ikuti Sistem";

    const cardHtml = (p) => {
      const active = activePal.id === p.id;
      return `
        <button type="button" class="palette-card ${active ? "active" : ""}" data-gallery-palette="${p.id}">
          <span class="palette-swatch ${p.animated ? "animated-swatch" : ""}" style="background:${p.grad}">
            ${p.animated ? renderThemeAnimMarkup(p.id) : ""}
            ${p.animated ? `<span class="palette-live-tag">${p.emoji} LIVE</span>` : ""}
            ${active ? `<span class="palette-check" aria-hidden="true">✓</span>` : ""}
          </span>
          <span class="palette-name">${p.animated ? `${p.emoji} ` : ""}${esc(p.label)}</span>
          <span class="palette-sub">${esc(p.subtitle)}</span>
        </button>`;
    };

    body.innerHTML = `
      <div class="theme-preview-hero" style="background:${activePal.grad}">
        ${activePal.animated ? renderThemeAnimMarkup(activePal.id) : ""}
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-size:19px">${activePal.emoji}</span>
          <strong style="font-size:16px">${esc(activePal.label)}</strong>
          ${activePal.animated ? `<span class="theme-live-badge">ANIMASI</span>` : ""}
        </div>
        <div style="font-size:12.5px;opacity:0.92">${esc(activePal.subtitle)}</div>
        <div style="font-size:11px;opacity:0.75">Pratinjau langsung · ${esc(modeTxt)}</div>
      </div>

      <div class="seg seg-full" style="margin-bottom:4px">
        <button class="seg-btn ${state.theme === "system" ? "active" : ""}" type="button" data-gallery-mode="system">🌗 Sistem</button>
        <button class="seg-btn ${state.theme === "light" ? "active" : ""}" type="button" data-gallery-mode="light">☀️ Terang</button>
        <button class="seg-btn ${state.theme === "dark" ? "active" : ""}" type="button" data-gallery-mode="dark">🌙 Gelap</button>
      </div>

      <div class="theme-filter-row">
        <button type="button" class="theme-filter-btn ${filter === "all" ? "active" : ""}" data-gallery-filter="all">Semua (${WEB_THEME_PALETTES.length})</button>
        <button type="button" class="theme-filter-btn ${filter === "anim" ? "active" : ""}" data-gallery-filter="anim">✨ Animasi Lucu (${animList.length})</button>
        <button type="button" class="theme-filter-btn ${filter === "classic" ? "active" : ""}" data-gallery-filter="classic">🎨 Klasik (${classicList.length})</button>
      </div>

      ${filter === "all" || filter === "anim" ? `
        <div class="palette-picker-label" style="margin:6px 0 8px">✨ Tema Animasi Lucu</div>
        <div class="palette-grid" style="margin-bottom:14px">${animList.map(cardHtml).join("")}</div>
      ` : ""}
      ${filter === "all" || filter === "classic" ? `
        <div class="palette-picker-label" style="margin:6px 0 8px">🎨 Tema Klasik &amp; Elegan</div>
        <div class="palette-grid">${classicList.map(cardHtml).join("")}</div>
      ` : ""}`;

    body.querySelectorAll("[data-gallery-mode]").forEach((btn) => {
      btn.addEventListener("click", () => { setTheme(btn.dataset.galleryMode); renderBody(body); });
    });
    body.querySelectorAll("[data-gallery-filter]").forEach((btn) => {
      btn.addEventListener("click", () => { filter = btn.dataset.galleryFilter; renderBody(body); });
    });
    body.querySelectorAll("[data-gallery-palette]").forEach((btn) => {
      btn.addEventListener("click", () => { setPalette(btn.dataset.galleryPalette); renderBody(body); });
    });
  };
  openSheet("Tema & Animasi 🎨", "", renderBody, { wide: true });
}

// ---------------- Install (PWA) ----------------
function updateInstallBanner() {
  const banner = document.getElementById("installBanner");
  const dismissed = localStorage.getItem(LS_INSTALL_DISMISS) === "1";
  banner.classList.toggle("hidden", !deferredInstallPrompt || dismissed || isStandalone());
  const setupDl = document.getElementById("setupDownloadBar");
  if (setupDl) {
    // Di Windows/iOS jika sudah terpasang sebagai PWA standalone, sembunyikan kotak pasang di setup
    setupDl.classList.toggle("hidden", !isAndroidDevice() && isStandalone());
  }
}
async function promptInstall() {
  if (!deferredInstallPrompt) {
    toast(isIos() ? "Di Safari: Bagikan → Tambahkan ke Layar Utama 📲" : "Pakai menu browser → Instal aplikasi 📲");
    return;
  }
  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice.catch(() => null);
  deferredInstallPrompt = null;
  updateInstallBanner();
  renderSettings();
  if (choice && choice.outcome === "accepted") toast("Yay, Catalyst terpasang! 🎉");
}

// ---------------- Status & loader ----------------
function showLoader(b) { document.getElementById("loader").classList.toggle("hidden", !b); }
function setStatus(s) {
  document.getElementById("status").textContent = s;
  const side = document.getElementById("sideStatus");
  if (side) side.textContent = s;
}
function setSyncing(b) {
  document.getElementById("refreshBtn").classList.toggle("spin", b);
  const side = document.getElementById("sideRefreshBtn");
  if (side) side.classList.toggle("spin", b);
}

function toggleHide() {
  state.hide = !state.hide;
  localStorage.setItem(LS_HIDE, state.hide ? "1" : "0");
  render();
}

// ---------------- Layar penuh (PC) ----------------
function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => toast("Browser menolak layar penuh. Coba tekan F11.", "error"));
  } else {
    toast("Tekan F11 untuk layar penuh.");
  }
}
function updateFullscreenBtn() {
  const on = !!document.fullscreenElement;
  const btn = document.getElementById("fullscreenBtn");
  if (btn) {
    btn.innerHTML = `<svg class="ico"><use href="#${on ? "i-shrink" : "i-expand"}"/></svg>`;
    btn.title = on ? "Keluar layar penuh (F)" : "Layar penuh (F)";
    btn.setAttribute("aria-label", btn.title);
  }
  if (state.page === "settings") renderSettings();
}

// ---------------- Pintasan keyboard (PC) ----------------
function handleKeyboardShortcut(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  if (sheetOpen || !document.getElementById("confirm").classList.contains("hidden")) return;
  if ((!state.url && !state.localMode && !(state.envCfg && state.envCfg.url)) || document.getElementById("app").classList.contains("hidden")) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const k = e.key.toLowerCase();
  const pages = state.businessMode ? ["business", "settings"] : ["home", "history", "stats", "money", "crypto", "envelopes", "settings"];
  if (k === "n") { e.preventDefault(); openAddMenu(); }
  else if (k === "r") { e.preventDefault(); loadAll(); }
  else if (k === "f") { e.preventDefault(); toggleFullscreen(); }
  else if (k === "/") {
    e.preventDefault();
    if (state.page === "envelopes") {
      if (state.page !== "envelopes") goTo("envelopes");
      setTimeout(() => {
        const input = document.getElementById("envSearch");
        if (input) input.focus();
      }, 60);
    } else if (state.page === "crypto") {
      setTimeout(() => {
        const input = document.getElementById("cryptoSearch");
        if (input) input.focus();
      }, 60);
    } else {
      if (state.page !== "home" && state.page !== "history") goTo("history");
      setTimeout(() => {
        const input = document.getElementById(state.page === "home" ? "homeSearch" : "histSearch");
        if (input) input.focus();
      }, 60);
    }
  } else if (/^[1-7]$/.test(k) && pages[Number(k) - 1]) { e.preventDefault(); goTo(pages[Number(k) - 1]); }
}
function updateOnline() {
  document.getElementById("offlineBar").classList.toggle("hidden", isLocalMode() || navigator.onLine !== false);
}

// ---------------- Download APK Android & Backup Lokal ----------------
function openDownloadApkSheet() {
  const url = apkDownloadUrl();
  const isAndroidBrowser = /android/i.test(navigator.userAgent || "");
  const html = `
    <div class="apk-sheet-card">
      <b>📲 Aplikasi Catalyst untuk Android (v${APP_VERSION})</b>
      <p style="font-size:12.5px;color:var(--muted);margin:4px 0 0;line-height:1.45">
        File instalasi asli (<code>.apk</code>, bukan PWA) dengan fitur lengkap khusus perangkat Android:
      </p>
      <ul class="apk-sheet-list">
        <li>📷 Scan struk &amp; bukti transfer langsung dari kamera / share M-Banking</li>
        <li>⚡ Catat otomatis dari notifikasi via MacroDroid (+ auto-route Cashback QRIS)</li>
        <li>🏦 Auto-debit kantong bulanan, bunga tgl 28 &amp; jatuh tempo deposito di latar belakang</li>
        <li>🔒 Kunci PIN/Sidik Jari, Widget layar utama &amp; 100% bisa jalan offline</li>
      </ul>
    </div>

    <a href="${esc(url)}" download="${esc(APK_FILENAME)}" class="btn btn-primary btn-block apk-dl-btn" id="apkDirectDownloadLink">
      📲 Unduh ${esc(APK_FILENAME)} (${APK_SIZE_LABEL})
    </a>

    <div class="apk-sheet-card" style="margin-top:12px">
      <b>Cara Install di HP Android</b>
      <ol class="apk-sheet-list">
        <li>Tekan tombol <b>Unduh</b> di atas${isAndroidBrowser ? "" : " lalu pindahkan file APK ke HP Android"}.</li>
        <li>Buka file <code>${esc(APK_FILENAME)}</code> dari Notifikasi atau File Manager.</li>
        <li>Jika diminta, aktifkan izin <b>Instal dari sumber ini / Sumber tidak dikenal</b> lalu tekan <b>Instal</b>.</li>
      </ol>
    </div>

    <div class="form-actions" style="margin-top:8px">
      ${!isStandalone() ? `<button type="button" class="btn btn-soft" id="apkAltPwaBtn">🌐 Pasang Web (PWA)</button>` : ""}
      ${(state.url || state.localMode) ? `<button type="button" class="btn btn-ghost" id="apkExportBackupBtn">💾 Ekspor Backup Data</button>` : ""}
    </div>`;

  openSheet("Unduh Aplikasi Catalyst 📱", html, (body) => {
    const dl = body.querySelector("#apkDirectDownloadLink");
    if (dl) dl.addEventListener("click", () => {
      toast("Mengunduh Catalyst Android (.apk) 📲");
    });
    const pwaBtn = body.querySelector("#apkAltPwaBtn");
    if (pwaBtn) pwaBtn.addEventListener("click", () => {
      closeSheet();
      promptInstall();
    });
    const bkBtn = body.querySelector("#apkExportBackupBtn");
    if (bkBtn) bkBtn.addEventListener("click", () => {
      exportBackupJson();
    });
  });
}

function hasAnyLocalDataWeb() {
  return (state.transactions && state.transactions.length > 0) ||
    (state.budgets && state.budgets.length > 0) ||
    (state.goals && state.goals.length > 0) ||
    (state.recurring && state.recurring.length > 0) ||
    (state.debts && state.debts.length > 0) ||
    (state.envelopes && state.envelopes.length > 0) ||
    (state.gifts && state.gifts.length > 0) ||
    (state.crypto && state.crypto.length > 0) ||
    (state.bankPockets && state.bankPockets.length > 0) ||
    (state.bankDeposits && state.bankDeposits.length > 0) ||
    (state.businessTransactions && state.businessTransactions.length > 0);
}

function startLocalMode({ keepCurrentData = false, message = "Mode Database Lokal aktif 📱" } = {}) {
  state.localMode = true;
  state.url = "";
  state.secret = "";
  state.telegram = null;
  localStorage.setItem(LS_KEY, JSON.stringify({ mode: "local" }));
  if (!keepCurrentData) {
    const cache = loadCache();
    if (cache) applyData(cache);
  }
  saveCache();
  markWebSessionUnlocked();
  showApp();
  render();
  updateOnline();
  updateInstallBanner();
  syncWebLockQuickButtons();
  setStatus("Mode Lokal · Tersimpan di browser");
  if (message) toast(message);
}

function exportBackupJson() {
  const now = new Date();
  const ts = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const payload = {
    app: "Catalyst",
    formatVersion: 1,
    createdAt: Date.now(),
    settings: {
      geminiKey: state.geminiKey || "",
      webhookUrl: state.url || "",
      webhookSecret: state.secret || "",
      telegramToken: state.telegram ? state.telegram.token : "",
      telegramChatId: state.telegram ? state.telegram.chatId : "",
      themeMode: state.theme || "system",
      themePalette: state.palette || "berry",
      hideBalance: !!state.hide,
      addedAccounts: loadAddedAccounts(),
      accountOrder: normalizedAccountOrder(),
      moneyOrder: effectiveMoneyOrder(),
      hiddenMoneySections: savedMoneyHidden(),
      useLocalDatabase: isLocalMode(),
      receptionModeEnabled: false,
      businessModeEnabled: !!state.businessMode,
      businessWebhookUrl: state.bizCfg ? state.bizCfg.url : "",
      businessWebhookSecret: state.bizCfg ? state.bizCfg.secret : "",
      envelopeWebhookUrl: state.envCfg ? state.envCfg.url : "",
      envelopeWebhookSecret: state.envCfg ? state.envCfg.secret : "",
      noSpendCheckIns: loadNoSpendDates(),
      customBlockRules: loadCustomBlockRules(),
    },
    transactions: state.transactions || [],
    budgets: state.budgets || [],
    goals: state.goals || [],
    recurringRules: state.recurring || [],
    debts: state.debts || [],
    debtPayments: state.debtPayments || [],
    envelopes: state.envelopes || [],
    gifts: state.gifts || [],
    cryptoAssets: state.crypto || [],
    bankPockets: state.bankPockets || [],
    bankDeposits: state.bankDeposits || [],
    creditCards: state.creditCards || [],
    creditInstallments: state.creditInstallments || [],
    businessTransactions: state.businessTransactions || [],
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `catalyst-backup-${ts}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("Backup JSON berhasil diunduh 💾");
}

function restoreBackupPayloadWeb(obj) {
  const s = obj.settings && typeof obj.settings === "object" ? obj.settings : {};
  const data = {
    transactions: obj.transactions || [],
    budgets: obj.budgets || [],
    goals: obj.goals || [],
    recurring: obj.recurringRules || obj.recurring || [],
    debts: obj.debts || [],
    debtPayments: obj.debtPayments || [],
    envelopes: obj.envelopes || [],
    gifts: obj.gifts || [],
    crypto: obj.cryptoAssets || obj.crypto || [],
    bankPockets: obj.bankPockets || [],
    bankDeposits: obj.bankDeposits || [],
    creditCards: obj.creditCards || [],
    creditInstallments: obj.creditInstallments || [],
    businessTransactions: obj.businessTransactions || [],
  };
  applyData(data);
  if (Array.isArray(s.customBlockRules)) {
    saveCustomBlockRules(s.customBlockRules, { sync: false });
  }
  if (Array.isArray(s.addedAccounts)) {
    s.addedAccounts.forEach((a) => addAddedAccount(a));
  }
  if (Array.isArray(s.accountOrder) && s.accountOrder.length > 0) {
    saveAccountOrder(s.accountOrder, { sync: false });
  }
  if (Array.isArray(s.moneyOrder) && s.moneyOrder.length > 0) {
    saveMoneyOrder(s.moneyOrder, { sync: false });
  }
  if (Array.isArray(s.hiddenMoneySections)) {
    saveMoneyHidden(s.hiddenMoneySections, { sync: false });
  }
  applyMoneyOrderToDom();
  if (s.themePalette) {
    setPalette(String(s.themePalette).trim().toLowerCase());
  }
  if (s.businessModeEnabled !== undefined) {
    state.businessMode = !!s.businessModeEnabled;
    localStorage.setItem(LS_BUSINESS_MODE, state.businessMode ? "1" : "0");
  }
  if (s.businessWebhookUrl && s.businessWebhookSecret) {
    state.bizCfg = { url: normalizeScriptUrl(s.businessWebhookUrl), secret: String(s.businessWebhookSecret).trim() };
    localStorage.setItem(LS_BUSINESS_CFG, JSON.stringify(state.bizCfg));
  }
  if (Array.isArray(s.noSpendCheckIns)) {
    saveNoSpendDates(s.noSpendCheckIns);
  }
  if (s.geminiKey) {
    state.geminiKey = String(s.geminiKey).trim();
    localStorage.setItem(LS_GEMINI_KEY, state.geminiKey);
  }
  if (s.receptionModeEnabled !== undefined) {
    state.receptionMode = !!s.receptionModeEnabled;
    localStorage.setItem(LS_RECEPTION_MODE, state.receptionMode ? "1" : "0");
  }
  if (s.envelopeWebhookUrl && s.envelopeWebhookSecret) {
    state.envCfg = { url: normalizeScriptUrl(s.envelopeWebhookUrl), secret: String(s.envelopeWebhookSecret).trim() };
    localStorage.setItem(LS_ENVELOPE_CFG, JSON.stringify(state.envCfg));
  }
  const hasCloud = !!(s.webhookUrl && s.webhookSecret);
  if (hasCloud) {
    state.localMode = false;
    state.url = normalizeScriptUrl(s.webhookUrl);
    state.secret = String(s.webhookSecret).trim();
    state.telegram = s.telegramToken && s.telegramChatId ? { token: s.telegramToken, chatId: s.telegramChatId } : null;
    localStorage.setItem(LS_KEY, JSON.stringify({ url: state.url, secret: state.secret, telegram: state.telegram }));
    saveCache();
    showApp();
    render();
    updateOnline();
    toast("Backup dipulihkan & tersambung ke Cloud ✓");
    loadAll({ silent: true });
  } else {
    startLocalMode({ keepCurrentData: true, message: `Backup dipulihkan ke Mode Lokal (${state.transactions.length} transaksi) ✓` });
  }
}

function openImportBackupPicker() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "application/json,.json,text/plain";
  inp.addEventListener("change", () => {
    const file = inp.files && inp.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result || ""));
        if (obj && ["Catalyst", "NusaCash", "Catat Keuangan"].includes(obj.app) && obj.transactions) {
          restoreBackupPayloadWeb(obj);
          return;
        }
        const cfg = parseConfig(String(reader.result || ""));
        if (cfg) {
          connect(cfg.url, cfg.secret, cfg.telegram, cfg.envCfg, cfg.receptionMode, cfg.geminiKey);
          return;
        }
        toast("Format file JSON tidak dikenali.", "error");
      } catch (e) {
        toast("Gagal membaca file backup: " + e.message, "error");
      }
    };
    reader.readAsText(file);
  });
  inp.click();
}

function openConnectCloudSheet() {
  const defSec = generateSimpleSecret();
  const html = `
    <form class="form" id="upgradeCloudForm">
      <div class="setup-choice-card" style="margin-bottom:10px">
        <div class="setup-choice-top">
          <span class="setup-choice-ico">☁️</span>
          <div class="setup-choice-head"><b>1. Siapkan Google Sheet</b><span class="setup-badge">1 Menit</span></div>
        </div>
        <p class="setup-choice-desc" style="margin-bottom:8px">
          Buka Google Sheets → <b>Extensions → Apps Script</b> → tempel <code>Code.gs</code> → <b>Deploy → Web app</b> (akses: <i>Anyone</i>).
        </p>
        <div class="setup-quick-row">
          <button type="button" class="btn btn-soft btn-sm" id="upgCopyCodeBtn">📋 Salin Code.gs</button>
          <a class="btn btn-ghost btn-sm" href="https://sheets.new" target="_blank" rel="noopener noreferrer">🌐 Buka Sheets</a>
        </div>
      </div>
      <label class="field"><span class="field-label">URL Web App (/exec)</span>
        <input id="upgUrl" type="url" required placeholder="https://script.google.com/macros/s/.../exec" /></label>
      <label class="field"><span class="field-label">Secret (min. 8 karakter)</span>
        <div class="setup-secret-wrap">
          <input id="upgSecret" type="text" required value="${esc(defSec)}" />
          <button type="button" class="setup-eye-btn" id="upgGenBtn" title="Acak secret">🎲</button>
        </div>
        <span class="setup-field-hint">Jika Google Sheet baru masih kosong, semua data lokalmu di browser otomatis diunggah!</span>
      </label>
      <div class="form-error" id="upgErr" role="alert"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" data-sheet-close>Batal</button>
        <button type="submit" class="btn btn-primary" id="upgSaveBtn">Hubungkan &amp; Sinkronkan</button>
      </div>
    </form>`;

  openSheet("☁️ Hubungkan ke Google Sheet", html, (body) => {
    body.querySelector("#upgCopyCodeBtn").addEventListener("click", (e) => copyCodeGs(e.currentTarget));
    body.querySelector("#upgGenBtn").addEventListener("click", () => {
      body.querySelector("#upgSecret").value = generateSimpleSecret();
    });
    body.querySelector("#upgradeCloudForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = body.querySelector("#upgErr");
      const btn = body.querySelector("#upgSaveBtn");
      errEl.textContent = "";
      const url = normalizeScriptUrl(body.querySelector("#upgUrl").value);
      const secret = (body.querySelector("#upgSecret").value || "").trim();
      btn.disabled = true;
      btn.textContent = "Menghubungkan...";
      try {
        await bootstrapAndVerifyScript(url, secret);
        const probe = await safe(() => callApiAt({ url, secret }, "dashboardData"), null);
        const remoteEmpty = probe &&
          (!probe.transactions || probe.transactions.length === 0) &&
          (!probe.budgets || probe.budgets.length === 0) &&
          (!probe.goals || probe.goals.length === 0) &&
          (!probe.debts || probe.debts.length === 0) &&
          (!probe.bankPockets || probe.bankPockets.length === 0) &&
          (!probe.bankDeposits || probe.bankDeposits.length === 0);
        const shouldUploadLocal = remoteEmpty && hasAnyLocalDataWeb();

        state.localMode = false;
        state.url = url;
        state.secret = secret;
        localStorage.setItem(LS_KEY, JSON.stringify({ url: state.url, secret: state.secret, telegram: state.telegram }));

        if (shouldUploadLocal) {
          btn.textContent = "Mengunggah data lokal...";
          await api.pushAllData({
            transactions: state.transactions,
            budgets: state.budgets,
            goals: state.goals,
            recurring: state.recurring,
            debts: state.debts,
            debtPayments: state.debtPayments,
            envelopes: state.envelopes,
            gifts: state.gifts,
            crypto: state.crypto,
            bankPockets: state.bankPockets,
            bankDeposits: state.bankDeposits,
            creditCards: state.creditCards,
            creditInstallments: state.creditInstallments,
            businessTransactions: (state.bizCfg && state.bizCfg.url) ? [] : state.businessTransactions,
            noSpendCheckIns: loadNoSpendDates(),
            accountPrefs: currentAccountPrefsPayload(),
          });
          saveCache();
          closeSheet();
          render();
          updateOnline();
          toast("☁️ Terhubung! Semua data lokal berhasil diunggah ke Google Sheet.");
        } else {
          closeSheet();
          localStorage.removeItem(LS_CACHE);
          updateOnline();
          await loadAll();
          toast("☁️ Terhubung & tersinkron dengan Google Sheet.");
        }
      } catch (err) {
        errEl.textContent = (err && err.message) || "Gagal menghubungkan Google Sheet.";
        btn.disabled = false;
        btn.textContent = "Hubungkan & Sinkronkan";
      }
    });
  });
}

// ---------------- Koneksi / setup ----------------
function normalizeScriptUrl(url) {
  return String(url || "").trim().replace(/\s/g, "").replace(/\/macros\/u\/\d+\/s\//, "/macros/s/");
}

function generateSimpleSecret(len = 20) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(len);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * chars.length);
  }
  let out = "";
  for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
  return out;
}

async function copyCodeGs(btn) {
  const orig = btn ? btn.textContent : "";
  try {
    const resp = await fetch("./code.gs", { cache: "no-store" });
    if (!resp.ok) throw new Error("Code.gs tidak ditemukan di server.");
    const text = await resp.text();
    if (!text || text.length < 100) throw new Error("Isi Code.gs kosong.");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    if (btn) {
      btn.textContent = "✓ Code.gs Disalin";
      setTimeout(() => { btn.textContent = orig; }, 2200);
    }
    toast("Kode Code.gs disalin ke clipboard ✓");
  } catch (e) {
    setupMsg(e.message || "Gagal menyalin Code.gs.", true);
    toast(e.message || "Gagal menyalin Code.gs.", "error");
  }
}

async function bootstrapAndVerifyScript(cleanUrl, cleanSecret) {
  if (!cleanUrl.startsWith("https://") || !cleanUrl.includes("script.google.com")) {
    throw new Error("URL harus Web App Apps Script (diawali https://script.google.com).");
  }
  if (/\/dev$/i.test(cleanUrl)) {
    throw new Error("URL berakhiran /dev. Gunakan URL Deployment Web App yang berakhiran /exec.");
  }
  if (cleanSecret.length < 8) {
    throw new Error("Secret baru minimal 8 karakter.");
  }
  const countExisting = (dash) => {
    const txN = Array.isArray(dash && dash.transactions) ? dash.transactions.length : 0;
    const debtN = Array.isArray(dash && dash.debts) ? dash.debts.length : 0;
    return txN + debtN;
  };
  try {
    const dash = await callApiAt({ url: cleanUrl, secret: cleanSecret }, "dashboardData");
    return { existingCount: countExisting(dash) };
  } catch (err) {
    const msg = String((err && err.message) || "");
    if (!msg.toLowerCase().includes("secret salah")) throw err;
  }
  try {
    await callApiAt({ url: cleanUrl, secret: "" }, "setSecret", { oldSecret: "", newSecret: cleanSecret });
  } catch (bootErr) {
    const bmsg = String((bootErr && bootErr.message) || "");
    if (bmsg.toLowerCase().includes("secret salah")) {
      throw new Error("Apps Script ini sudah memakai Secret lain. Masukkan secret lamanya di tab Masuk, atau reset WEBHOOK_SECRET di Script Properties.");
    }
    throw bootErr;
  }
  const dashAfter = await callApiAt({ url: cleanUrl, secret: cleanSecret }, "dashboardData");
  return { existingCount: countExisting(dashAfter) };
}

function connect(url, secret, telegram = null, envCfg = undefined, receptionMode = undefined, geminiKey = undefined) {
  const cleanUrl = normalizeScriptUrl(url);
  const cleanSecret = (secret || "").trim();
  if (!cleanUrl.startsWith("https://") || !cleanUrl.includes("script.google.com")) {
    return setupMsg("URL harus URL Web App Apps Script (diawali https://script.google.com dan diakhiri /exec).", true);
  }
  if (/\/dev$/i.test(cleanUrl)) {
    return setupMsg("Gunakan URL Deployment Web App yang berakhiran /exec (bukan /dev).", true);
  }
  if (!cleanSecret) return setupMsg("Secret tidak boleh kosong.", true);
  state.localMode = false;
  state.url = cleanUrl;
  state.secret = cleanSecret;
  state.telegram = telegram;
  localStorage.setItem(LS_KEY, JSON.stringify({ url: state.url, secret: state.secret, telegram: state.telegram }));
  if (envCfg !== undefined) {
    if (envCfg && envCfg.url && envCfg.secret) {
      state.envCfg = envCfg;
      localStorage.setItem(LS_ENVELOPE_CFG, JSON.stringify(envCfg));
    } else if (envCfg === null) {
      state.envCfg = null;
      localStorage.removeItem(LS_ENVELOPE_CFG);
    }
  }
  if (receptionMode !== undefined) {
    state.receptionMode = !!receptionMode;
    localStorage.setItem(LS_RECEPTION_MODE, state.receptionMode ? "1" : "0");
  }
  if (geminiKey !== undefined && String(geminiKey || "").trim()) {
    state.geminiKey = String(geminiKey).trim();
    localStorage.setItem(LS_GEMINI_KEY, state.geminiKey);
  }
  localStorage.removeItem(LS_CACHE);
  Object.assign(state, {
    transactions: [], budgets: [], goals: [], recurring: [],
    debts: [], debtPayments: [], envelopes: [], gifts: [], crypto: [],
    bankPockets: [], bankDeposits: [], businessTransactions: [], loadedAt: 0,
  });
  markWebSessionUnlocked();
  showApp();
  updateOnline();
  syncWebLockQuickButtons();
  loadAll();
}

function disconnect() {
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(LS_CACHE);
  localStorage.removeItem(LS_ENVELOPE_CFG);
  localStorage.removeItem(LS_RECEPTION_MODE);
  localStorage.removeItem(LS_BUSINESS_MODE);
  localStorage.removeItem(LS_BUSINESS_CFG);
  localStorage.removeItem(LS_MONEY_HIDDEN);
  clearWebLockAll();
  Object.assign(state, {
    url: "", secret: "", localMode: false, telegram: null, envCfg: null, receptionMode: false,
    businessMode: false, bizCfg: null,
    transactions: [], envelopes: [], gifts: [], crypto: [], bankPockets: [], bankDeposits: [],
    businessTransactions: [], bizTab: "tx", bizFilterType: "ALL", bizSearch: "",
    envTab: "in", envSort: "newest", envReplyFilter: "all", envSearch: "",
    budgets: [], goals: [], recurring: [], debts: [], debtPayments: [], loadedAt: 0,
  });
  showSetup();
  setupMsg("Data & koneksi di browser ini telah dihapus.", false);
}

function setupMsg(msg, err) {
  const el = document.getElementById("setupMsg");
  el.textContent = msg;
  el.className = "setup-msg " + (err ? "err" : "ok");
}

function showApp() {
  document.getElementById("setup").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  applyReceptionModeUi();
  goTo(pageFromHash(), { replace: true });
}
function showSetup() {
  document.getElementById("app").classList.add("hidden");
  document.getElementById("setup").classList.remove("hidden");
  state.regStep = "choose";
  state.regPendingCloud = null;
  state.regInitialRows = [{ wallet: "Tunai", amountRaw: "" }];
  const stepChoose = document.getElementById("regStepChoose");
  const stepCloud = document.getElementById("regStepCloud");
  const stepBal = document.getElementById("regStepBalance");
  if (stepChoose) stepChoose.classList.remove("hidden");
  if (stepCloud) stepCloud.classList.add("hidden");
  if (stepBal) stepBal.classList.add("hidden");
  const regSec = document.getElementById("regSecret");
  if (regSec && !regSec.value.trim()) regSec.value = generateSimpleSecret();
}

function parseConfig(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return null; }
  if (!obj || typeof obj !== "object") return null;
  const url = obj.webhookUrl || obj.url || "";
  const secret = obj.webhookSecret || obj.secret || "";
  if (!url) return null;
  const token = String(obj.telegramToken || "").trim();
  const chatId = String(obj.telegramChatId || "").trim();
  const hasEnvKeys = obj.envelopeWebhookUrl !== undefined || obj.envelopeUrl !== undefined;
  const envUrl = String(obj.envelopeWebhookUrl || obj.envelopeUrl || "").trim();
  const envSecret = String(obj.envelopeWebhookSecret || obj.envelopeSecret || "").trim();
  const hasReception = obj.receptionModeEnabled !== undefined || obj.receptionMode !== undefined;
  const receptionMode = hasReception ? !!(obj.receptionModeEnabled ?? obj.receptionMode) : undefined;
  const geminiKey = String(obj.geminiKey || obj.geminiApiKey || "").trim();
  return {
    url,
    secret,
    telegram: token && chatId ? { token, chatId } : null,
    envCfg: envUrl && envSecret ? { url: envUrl, secret: envSecret } : (hasEnvKeys ? null : undefined),
    receptionMode,
    geminiKey: geminiKey || undefined,
  };
}

function handleFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const raw = String(reader.result || "");
    try {
      const obj = JSON.parse(raw);
      if (obj && ["Catalyst", "NusaCash", "Catat Keuangan"].includes(obj.app) && Array.isArray(obj.transactions)) {
        restoreBackupPayloadWeb(obj);
        return;
      }
    } catch (e) { /* lanjut cek sebagai config */ }
    const cfg = parseConfig(raw);
    if (!cfg) return setupMsg("File config/backup tidak valid.", true);
    const recEl = document.getElementById("setupReceptionMode");
    const rec = cfg.receptionMode !== undefined ? cfg.receptionMode : (recEl ? recEl.checked : undefined);
    connect(cfg.url, cfg.secret, cfg.telegram, cfg.envCfg, rec, cfg.geminiKey);
  };
  reader.readAsText(file);
}

// ---------------- Navigasi ----------------
const PAGES = ["home", "history", "stats", "money", "crypto", "envelopes", "business", "settings"];
function defaultPage() {
  return state.businessMode ? "business" : "home";
}
function isPageAllowed(page) {
  return state.businessMode ? (page === "business" || page === "settings") : (PAGES.includes(page) && page !== "business");
}
function pageFromHash() {
  const h = (location.hash || "").replace("#", "");
  return isPageAllowed(h) ? h : defaultPage();
}
function goTo(page, { replace = false } = {}) {
  if (!isPageAllowed(page)) page = defaultPage();
  if (location.hash.replace("#", "") !== page) {
    if (!replace) {
      location.hash = page; // → hashchange → showPage (tombol Back HP/browser ikut berfungsi)
      return;
    }
    history.replaceState(history.state, "", "#" + page);
  }
  showPage(page);
}
function showPage(page) {
  state.page = page;
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("hidden", p.dataset.page !== page));
  const tab = page === "history" ? "home" : (page === "envelopes" ? "money" : page);
  document.querySelectorAll(".nav-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
    if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  // Sidebar PC punya menu Riwayat & Resepsi sendiri, jadi cocokkan persis dengan halaman
  document.querySelectorAll(".side-link").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === page);
    if (b.dataset.tab === page) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  document.getElementById("downloadMenu").classList.add("hidden");
  syncFloatingAiBubbleVisibility();
  window.scrollTo(0, 0);
  renderPage(page);
}

function changeMonth(delta) {
  state.month = addMonths(state.month, delta);
  renderPage(state.page);
}

function handleShortcut() {
  const params = new URLSearchParams(location.search);
  const aksi = params.get("aksi");
  if (!aksi && !params.has("sumber")) return;
  history.replaceState(history.state, "", location.pathname + location.hash);
  if (aksi === "suara") openVoiceForm();
  else if (aksi === "keluar") openTxForm({ tipe: "Pengeluaran" });
  else if (aksi === "masuk") openTxForm({ tipe: "Pemasukan" });
  else if (aksi === "transfer") openTransferForm();
  else if (aksi === "amplop") openEnvelopeForm();
}

// ---------------- Event (delegasi) ----------------
function bindEvents() {
  // Setup (Opsi 1: Masuk / Impor Config / Daftar)
  function switchSetupTab(tabName) {
    document.querySelectorAll("[data-setup-tab]").forEach((x) => x.classList.toggle("active", x.dataset.setupTab === tabName));
    document.querySelectorAll(".setup-tab").forEach((b) => b.classList.add("hidden"));
    const pane = document.getElementById("setup-" + tabName);
    if (pane) pane.classList.remove("hidden");
    setupMsg("", false);
  }
  document.querySelectorAll("[data-setup-tab]").forEach((t) => {
    t.addEventListener("click", () => switchSetupTab(t.dataset.setupTab));
  });
  document.querySelectorAll("[data-goto-setup-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchSetupTab(btn.dataset.gotoSetupTab));
  });
  const secretEyeBtn = document.getElementById("setupSecretEye");
  const manualSecretEl = document.getElementById("manualSecret");
  if (secretEyeBtn && manualSecretEl) {
    secretEyeBtn.addEventListener("click", () => {
      const hidden = manualSecretEl.type === "password";
      manualSecretEl.type = hidden ? "text" : "password";
      secretEyeBtn.textContent = hidden ? "🙈" : "👁️";
    });
  }
  const quickPickFileBtn = document.getElementById("quickPickFileBtn");
  if (quickPickFileBtn) {
    quickPickFileBtn.addEventListener("click", () => document.getElementById("fileInput").click());
  }
  const quickToImportBtn = document.getElementById("quickToImportBtn");
  if (quickToImportBtn) {
    quickToImportBtn.addEventListener("click", () => switchSetupTab("import"));
  }
  const dz = document.getElementById("dropzone");
  document.getElementById("fileInput").addEventListener("change", (e) => handleFile(e.target.files[0]));
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("drag"));
  dz.addEventListener("drop", (e) => {
    e.preventDefault();
    dz.classList.remove("drag");
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
  document.getElementById("pasteBtn").addEventListener("click", () => {
    const raw = document.getElementById("pasteArea").value;
    try {
      const obj = JSON.parse(raw);
      if (obj && ["Catalyst", "NusaCash", "Catat Keuangan"].includes(obj.app) && Array.isArray(obj.transactions)) {
        restoreBackupPayloadWeb(obj);
        return;
      }
    } catch (e) { /* lanjut cek sebagai config */ }
    const cfg = parseConfig(raw);
    if (!cfg) return setupMsg("JSON tidak valid / tidak ada webhookUrl.", true);
    const recEl = document.getElementById("setupReceptionMode");
    const rec = cfg.receptionMode !== undefined ? cfg.receptionMode : (recEl ? recEl.checked : undefined);
    connect(cfg.url, cfg.secret, cfg.telegram, cfg.envCfg, rec, cfg.geminiKey);
  });

  // Tab 3: Daftar (Mode Database Lokal vs Setup Cloud Google Sheet + Atur Saldo Awal)
  const INITIAL_QUICK_WALLETS = [
    "Tunai", "DANA", "GoPay", "OVO", "ShopeePay",
    "BCA", "Mandiri", "BRI", "BNI",
    "Krom Bank", "Bank Jago", "SeaBank",
  ];
  function parseInitialDigits(raw) {
    const d = String(raw || "").replace(/\D+/g, "");
    return d ? (Number(d) || 0) : 0;
  }
  function formatInitialDigits(raw) {
    const d = String(raw || "").replace(/\D+/g, "").replace(/^0+(?=\d)/, "");
    if (!d) return "";
    return d.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function renderInitialBalanceUi() {
    const chipsEl = document.getElementById("regBalChips");
    const rowsEl = document.getElementById("regBalRows");
    const totalEl = document.getElementById("regBalTotal");
    const saveBtn = document.getElementById("regBalSaveBtn");
    const noteEl = document.getElementById("regBalNote");
    if (!chipsEl || !rowsEl) return;

    if (noteEl) {
      noteEl.textContent = state.regPendingCloud
        ? "Google Sheet berhasil terhubung ✓ Isi saldo dompet/bank yang kamu punya saat ini agar total saldo langsung akurat (tidak menambah pemasukan bulan ini)."
        : "Isi saldo dompet/bank yang kamu punya saat ini agar total saldo langsung akurat. Opsional & tidak menambah pemasukan bulan ini.";
    }
    const selectedSet = new Set((state.regInitialRows || []).map((r) => r.wallet.toLowerCase()));
    chipsEl.innerHTML = INITIAL_QUICK_WALLETS.map((w) => {
      const active = selectedSet.has(w.toLowerCase());
      return `<button type="button" class="setup-bal-chip ${active ? "active" : ""}" data-bal-chip="${esc(w)}">${active ? "✓" : "+"} ${esc(w)}</button>`;
    }).join("");
    chipsEl.querySelectorAll("[data-bal-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = btn.dataset.balChip;
        const idx = state.regInitialRows.findIndex((r) => sameText(r.wallet, w));
        if (idx >= 0) state.regInitialRows.splice(idx, 1);
        else state.regInitialRows.push({ wallet: w, amountRaw: "" });
        renderInitialBalanceUi();
      });
    });

    rowsEl.innerHTML = (state.regInitialRows || []).map((row, idx) => `
      <div class="setup-bal-row">
        <div class="setup-bal-row-top">
          <b>${esc(row.wallet)}</b>
          <button type="button" class="setup-bal-del" data-bal-del="${idx}" aria-label="Hapus ${esc(row.wallet)}">✕</button>
        </div>
        <div class="setup-bal-input-wrap">
          <span>Rp</span>
          <input type="text" inputmode="numeric" data-bal-amt="${idx}" value="${esc(row.amountRaw)}" placeholder="0" autocomplete="off" />
        </div>
      </div>`).join("");

    const updateTotal = () => {
      const sum = (state.regInitialRows || []).reduce((a, r) => a + parseInitialDigits(r.amountRaw), 0);
      if (totalEl) totalEl.textContent = fmtRp(sum);
      if (saveBtn) saveBtn.textContent = sum > 0 ? "Simpan Saldo & Mulai" : "Mulai Sekarang";
    };
    rowsEl.querySelectorAll("[data-bal-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.regInitialRows.splice(Number(btn.dataset.balDel), 1);
        renderInitialBalanceUi();
      });
    });
    rowsEl.querySelectorAll("[data-bal-amt]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const idx = Number(inp.dataset.balAmt);
        const formatted = formatInitialDigits(inp.value);
        inp.value = formatted;
        if (state.regInitialRows[idx]) state.regInitialRows[idx].amountRaw = formatted;
        updateTotal();
      });
    });
    updateTotal();
  }

  function syncRegisterUi() {
    const stepChoose = document.getElementById("regStepChoose");
    const stepCloud = document.getElementById("regStepCloud");
    const stepBal = document.getElementById("regStepBalance");
    const startBtn = document.getElementById("regStartBtn");
    document.querySelectorAll("[data-reg-mode]").forEach((c) => {
      c.classList.toggle("selected", c.dataset.regMode === state.regMode);
    });
    if (startBtn) {
      startBtn.textContent = state.regMode === "local" ? "Lanjut Atur Saldo Awal →" : "Setup Google Sheet →";
    }
    if (stepChoose) stepChoose.classList.toggle("hidden", state.regStep !== "choose");
    if (stepCloud) stepCloud.classList.toggle("hidden", state.regStep !== "cloud");
    if (stepBal) stepBal.classList.toggle("hidden", state.regStep !== "balance");
    if (state.regStep === "balance") renderInitialBalanceUi();
  }
  document.querySelectorAll("[data-reg-mode]").forEach((card) => {
    card.addEventListener("click", () => {
      state.regMode = card.dataset.regMode === "cloud" ? "cloud" : "local";
      setupMsg("", false);
      syncRegisterUi();
    });
  });
  const regStartBtn = document.getElementById("regStartBtn");
  if (regStartBtn) {
    regStartBtn.addEventListener("click", () => {
      setupMsg("", false);
      if (state.regMode === "local") {
        state.regPendingCloud = null;
        state.regStep = "balance";
        syncRegisterUi();
      } else {
        state.regStep = "cloud";
        syncRegisterUi();
      }
    });
  }
  const regBackBtn = document.getElementById("regBackBtn");
  if (regBackBtn) {
    regBackBtn.addEventListener("click", () => {
      state.regStep = "choose";
      setupMsg("", false);
      syncRegisterUi();
    });
  }
  const regBalBackBtn = document.getElementById("regBalBackBtn");
  if (regBalBackBtn) {
    regBalBackBtn.addEventListener("click", () => {
      state.regStep = state.regPendingCloud ? "cloud" : "choose";
      setupMsg("", false);
      syncRegisterUi();
    });
  }
  const regBalCustomAddBtn = document.getElementById("regBalCustomAddBtn");
  const regBalCustomInput = document.getElementById("regBalCustomInput");
  if (regBalCustomAddBtn && regBalCustomInput) {
    const addCustomBalWallet = () => {
      const clean = String(regBalCustomInput.value || "").trim();
      if (!clean) return;
      const st = accountStyle(clean);
      const canon = st && st.logoKey !== "custom" && !/^tabungan\b/i.test(clean) ? st.name : clean;
      if (!state.regInitialRows.some((r) => sameText(r.wallet, canon))) {
        state.regInitialRows.push({ wallet: canon, amountRaw: "" });
      }
      regBalCustomInput.value = "";
      renderInitialBalanceUi();
    };
    regBalCustomAddBtn.addEventListener("click", addCustomBalWallet);
    regBalCustomInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); addCustomBalWallet(); }
    });
  }
  async function completeRegistrationWithBalances(skipAll) {
    const saveBtn = document.getElementById("regBalSaveBtn");
    const skipBtn = document.getElementById("regBalSkipBtn");
    const entries = skipAll
      ? []
      : (state.regInitialRows || [])
          .map((r) => ({ wallet: String(r.wallet || "").trim(), amount: parseInitialDigits(r.amountRaw) }))
          .filter((r) => r.wallet);
    const today = todayIso();
    const nowDt = new Date();
    const jam = `${pad2(nowDt.getHours())}:${pad2(nowDt.getMinutes())}`;
    const initialTxs = entries
      .filter((e) => e.amount > 0)
      .map((e) => ({
        id: uuid(),
        tanggal: today,
        jam,
        tipe: "Pemasukan",
        kategori: "Saldo Awal",
        merchant: `Saldo Awal ${e.wallet}`,
        deskripsi: "Penyesuaian saldo awal saat pendaftaran",
        jumlah: e.amount,
        sumber: "saldo-awal",
        akun: e.wallet,
      }));

    if (saveBtn) saveBtn.disabled = true;
    if (skipBtn) skipBtn.disabled = true;
    try {
      const cloud = state.regPendingCloud;
      if (cloud) {
        if (initialTxs.length > 0) setupMsg("Menyimpan saldo awal ke Google Sheet...", false);
        entries.forEach((e) => addAddedAccount(e.wallet));
        for (const tx of initialTxs) {
          await callApiAt({ url: cloud.url, secret: cloud.secret }, "save", { transaction: tx, notify: false });
        }
        setupMsg("", false);
        state.regPendingCloud = null;
        connect(cloud.url, cloud.secret, null, undefined, false, cloud.geminiKey || undefined);
        if (entries.length > 0) pushAccountPrefsToCloud(true);
        if (initialTxs.length > 0) toast(`Saldo awal disimpan (${initialTxs.length} dompet) ✓`);
      } else {
        const cache = loadCache();
        if (cache) applyData(cache);
        entries.forEach((e) => addAddedAccount(e.wallet));
        initialTxs.forEach((tx) => state.transactions.unshift(tx));
        startLocalMode({
          keepCurrentData: true,
          message: initialTxs.length > 0
            ? `Mode Lokal aktif · Saldo awal ${initialTxs.length} dompet disimpan ✓`
            : "Mode Database Lokal aktif 📱",
        });
      }
    } catch (err) {
      setupMsg((err && err.message) || "Gagal menyimpan saldo awal.", true);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
      if (skipBtn) skipBtn.disabled = false;
    }
  }
  const regBalSaveBtn = document.getElementById("regBalSaveBtn");
  if (regBalSaveBtn) regBalSaveBtn.addEventListener("click", () => completeRegistrationWithBalances(false));
  const regBalSkipBtn = document.getElementById("regBalSkipBtn");
  if (regBalSkipBtn) regBalSkipBtn.addEventListener("click", () => completeRegistrationWithBalances(true));
  syncRegisterUi();
  const manualBtn = document.getElementById("manualBtn");
  manualBtn.addEventListener("click", async () => {
    const url = normalizeScriptUrl(document.getElementById("manualUrl").value);
    const secret = (document.getElementById("manualSecret").value || "").trim();
    if (!url.startsWith("https://") || !url.includes("script.google.com")) {
      return setupMsg("URL harus URL Web App Apps Script (diawali https://script.google.com dan diakhiri /exec).", true);
    }
    if (/\/dev$/i.test(url)) {
      return setupMsg("Gunakan URL Deployment Web App yang berakhiran /exec (bukan /dev).", true);
    }
    if (!secret) return setupMsg("Secret tidak boleh kosong.", true);
    manualBtn.disabled = true;
    const origTxt = manualBtn.textContent;
    manualBtn.textContent = "Memeriksa...";
    setupMsg("Menghubungkan ke Google Sheet...", false);
    try {
      await callApiAt({ url, secret }, "dashboardData");
      setupMsg("", false);
      connect(url, secret, null);
    } catch (err) {
      const m = String((err && err.message) || "Gagal menghubungkan.");
      if (m.toLowerCase().includes("secret salah")) {
        setupMsg("Secret tidak cocok. Jika ini Google Sheet baru, gunakan tab Daftar.", true);
      } else {
        setupMsg(m, true);
      }
    } finally {
      manualBtn.disabled = false;
      manualBtn.textContent = origTxt;
    }
  });
  const regCopyCodeBtn = document.getElementById("regCopyCodeBtn");
  if (regCopyCodeBtn) regCopyCodeBtn.addEventListener("click", () => copyCodeGs(regCopyCodeBtn));
  const regGenSecretBtn = document.getElementById("regGenSecretBtn");
  const regSecretEl = document.getElementById("regSecret");
  if (regGenSecretBtn && regSecretEl) {
    regGenSecretBtn.addEventListener("click", () => {
      regSecretEl.value = generateSimpleSecret();
      setupMsg("", false);
    });
  }
  const regCopySecretBtn = document.getElementById("regCopySecretBtn");
  if (regCopySecretBtn && regSecretEl) {
    regCopySecretBtn.addEventListener("click", async () => {
      const val = (regSecretEl.value || "").trim();
      if (!val) return;
      try {
        if (navigator.clipboard) await navigator.clipboard.writeText(val);
        regCopySecretBtn.textContent = "✓";
        setTimeout(() => { regCopySecretBtn.textContent = "📋"; }, 1600);
      } catch (e) { /* abaikan */ }
    });
  }
  const regConnectBtn = document.getElementById("regConnectBtn");
  if (regConnectBtn) {
    regConnectBtn.addEventListener("click", async () => {
      const url = normalizeScriptUrl(document.getElementById("regUrl").value);
      const secret = (document.getElementById("regSecret").value || "").trim();
      const geminiKey = (document.getElementById("regGeminiKey")?.value || "").trim();
      if (geminiKey) {
        setupMsg("Memverifikasi Gemini API Key...", false);
        regConnectBtn.disabled = true;
        const origTxtPre = regConnectBtn.textContent;
        regConnectBtn.textContent = "Memverifikasi AI...";
        const gCheck = await validateGeminiApiKeyLiveWeb(geminiKey);
        if (!gCheck.ok) {
          regConnectBtn.disabled = false;
          regConnectBtn.textContent = origTxtPre;
          return setupMsg(gCheck.message, true);
        }
        regConnectBtn.textContent = origTxtPre;
      }
      setupMsg("Menghubungkan & menyetel secret...", false);
      regConnectBtn.disabled = true;
      const origTxt = regConnectBtn.textContent;
      regConnectBtn.textContent = "Menghubungkan...";
      try {
        const probe = await bootstrapAndVerifyScript(url, secret);
        setupMsg("", false);
        if (probe && probe.existingCount > 0) {
          connect(url, secret, null, undefined, false, geminiKey || undefined);
        } else {
          state.regPendingCloud = { url, secret, geminiKey };
          state.regStep = "balance";
          syncRegisterUi();
        }
      } catch (err) {
        setupMsg((err && err.message) || "Gagal menghubungkan Google Sheet.", true);
      } finally {
        regConnectBtn.disabled = false;
        regConnectBtn.textContent = origTxt;
      }
    });
  }

  // Header & navigasi
  document.getElementById("refreshBtn").addEventListener("click", () => loadAll());
  document.getElementById("hideBtn").addEventListener("click", toggleHide);
  const openWalletsBtn = document.getElementById("openWalletsBtn");
  if (openWalletsBtn) openWalletsBtn.addEventListener("click", () => openWalletSheet());
  const statsConfigBtn = document.getElementById("statsConfigBtn");
  if (statsConfigBtn) statsConfigBtn.addEventListener("click", () => openStatsConfigSheet());
  const heatmapClearBtn = document.getElementById("heatmapClearBtn");
  if (heatmapClearBtn) heatmapClearBtn.addEventListener("click", () => { state.statsSelectedDay = null; renderStatsHeatmap(); });
  document.getElementById("fabAdd").addEventListener("click", openAddMenu);
  document.getElementById("downloadBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("downloadMenu").classList.toggle("hidden");
  });
  document.getElementById("homeSearch").addEventListener("input", (e) => { state.home.q = e.target.value; renderHome(); });
  document.getElementById("histSearch").addEventListener("input", (e) => { state.hist.q = e.target.value; renderHistory(); });
  const envSearchEl = document.getElementById("envSearch");
  if (envSearchEl) envSearchEl.addEventListener("input", (e) => { state.envSearch = e.target.value; renderEnvelopes(); });
  const cryptoSearchEl = document.getElementById("cryptoSearch");
  if (cryptoSearchEl) cryptoSearchEl.addEventListener("input", (e) => { state.cryptoSearch = e.target.value; renderCrypto(); });
  const heroTickerEl = document.getElementById("heroTicker");
  if (heroTickerEl) heroTickerEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo("crypto"); } });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!target.closest("#downloadMenu") && !target.closest("#downloadBtn")) {
      document.getElementById("downloadMenu").classList.add("hidden");
    }
    const sortMenuEl = document.getElementById("envSortMenu");
    const homeFilterMenuEl = document.getElementById("homeFilterMenu");
    const histFilterMenuEl = document.getElementById("histFilterMenu");
    if (!target.closest(".env-sort-wrap")) {
      if (sortMenuEl) sortMenuEl.classList.add("hidden");
      if (homeFilterMenuEl) homeFilterMenuEl.classList.add("hidden");
      if (histFilterMenuEl) histFilterMenuEl.classList.add("hidden");
    }
    if (target.closest("#envSortBtn")) {
      if (homeFilterMenuEl) homeFilterMenuEl.classList.add("hidden");
      if (histFilterMenuEl) histFilterMenuEl.classList.add("hidden");
      if (sortMenuEl) sortMenuEl.classList.toggle("hidden");
      return;
    }
    if (target.closest("#homeFilterBtn")) {
      if (sortMenuEl) sortMenuEl.classList.add("hidden");
      if (histFilterMenuEl) histFilterMenuEl.classList.add("hidden");
      if (homeFilterMenuEl) homeFilterMenuEl.classList.toggle("hidden");
      return;
    }
    if (target.closest("#histFilterBtn")) {
      if (sortMenuEl) sortMenuEl.classList.add("hidden");
      if (homeFilterMenuEl) homeFilterMenuEl.classList.add("hidden");
      if (histFilterMenuEl) histFilterMenuEl.classList.toggle("hidden");
      return;
    }
    const txFilterEl = target.closest("[data-tx-filter-scope]");
    if (txFilterEl) {
      const scName = txFilterEl.dataset.txFilterScope;
      const scope = scName === "hist" ? state.hist : state.home;
      const kind = txFilterEl.dataset.txFilterKind;
      const val = txFilterEl.dataset.txFilterValue || "";
      if (kind === "sort") scope.sort = val || "newest";
      else if (kind === "tipe") scope.tipe = val ? (sameText(scope.tipe, val) ? null : val) : null;
      else if (kind === "akun") scope.akun = val ? (sameText(scope.akun, val) ? null : val) : null;
      if (homeFilterMenuEl) homeFilterMenuEl.classList.add("hidden");
      if (histFilterMenuEl) histFilterMenuEl.classList.add("hidden");
      return scName === "hist" ? renderHistory() : renderHome();
    }
    const txResetEl = target.closest("[data-tx-filter-reset]");
    if (txResetEl) {
      const scName = txResetEl.dataset.txFilterReset;
      if (scName === "hist") {
        state.hist = { tipe: null, akun: null, q: "", sort: "newest" };
        const inp = document.getElementById("histSearch");
        if (inp) inp.value = "";
        if (histFilterMenuEl) histFilterMenuEl.classList.add("hidden");
        return renderHistory();
      }
      state.home = { tipe: null, akun: null, q: "", sort: "newest" };
      const inp = document.getElementById("homeSearch");
      if (inp) inp.value = "";
      if (homeFilterMenuEl) homeFilterMenuEl.classList.add("hidden");
      return renderHome();
    }
    const el = target.closest("[data-tab],[data-goto],[data-tx],[data-env-id],[data-gift-id],[data-env-tab],[data-env-sort],[data-env-reply],[data-env-export],[data-biz-tab],[data-biz-month],[data-biz-filter],[data-biz-tx],[data-biz-export],[data-mode-pill],[data-open-wallet],[data-debt-tab],[data-debt-filter],[data-debt-pay],[data-debt-history],[data-debt-edit],[data-debt-del],[data-filter-kind],[data-month],[data-budget-month],[data-budget],[data-goal-edit],[data-goal-tabung],[data-recurring],[data-download],[data-theme-pick],[data-palette-pick],[data-action],[data-sheet-close],[data-gran],[data-stats-tab],[data-chart-type],[data-cat-kind],[data-heat-day],[data-add],[data-crypto-open],[data-crypto-edit],[data-crypto-add-coin]");
    if (!el) return;
    const d = el.dataset;
    if (d.sheetClose !== undefined) return closeSheet();
    if (d.bizTab) { state.bizTab = d.bizTab; return renderBusiness(); }
    if (d.bizMonth) { state.bizMonth = addMonths(state.bizMonth, Number(d.bizMonth)); return renderBusiness(); }
    if (d.bizFilter) { state.bizFilterType = d.bizFilter; return renderBusiness(); }
    if (d.bizTx) return openBusinessTxDetail(d.bizTx);
    if (d.bizExport) {
      if (d.bizExport === "pdf") return openExportOptionsSheet("business");
      if (d.bizExport === "xlsx") return downloadBusinessXlsx();
      return downloadBusinessCsv();
    }
    if (d.modePill) {
      const next = d.modePill === "business";
      if (state.businessMode !== next) {
        state.businessMode = next;
        localStorage.setItem(LS_BUSINESS_MODE, next ? "1" : "0");
        renderSettings();
        toast(next ? "Mode Bisnis diaktifkan 💼" : "Kembali ke Mode Keuangan");
      }
      return;
    }
    if (d.envTab) { state.envTab = d.envTab; return renderEnvelopes(); }
    if (d.envSort) {
      state.envSort = d.envSort;
      if (sortMenuEl) sortMenuEl.classList.add("hidden");
      return renderEnvelopes();
    }
    if (d.envReply) {
      state.envReplyFilter = d.envReply;
      if (sortMenuEl) sortMenuEl.classList.add("hidden");
      return renderEnvelopes();
    }
    if (d.add) {
      if (d.add === "scan") return openScanReceiptModal();
      if (d.add === "voice") return openVoiceForm();
      if (d.add === "transfer") return openTransferForm();
      if (d.add === "envelope") return state.envTab === "out" ? openGiftForm() : openEnvelopeForm();
      return openTxForm({ tipe: d.add });
    }
    if (d.investMode) {
      state.investMode = d.investMode === "non_crypto" ? "non_crypto" : "crypto";
      state.cryptoSearch = "";
      const s = document.getElementById("cryptoSearch");
      if (s) s.value = "";
      return renderCrypto();
    }
    if (d.openInvest) {
      state.investMode = d.openInvest === "non_crypto" ? "non_crypto" : "crypto";
      return goTo("crypto");
    }
    if (d.homeTicker) {
      saveHomeTickerMode(d.homeTicker);
      renderHeroTicker();
      if (state.page === "crypto") renderCrypto();
      toast(`Ticker Beranda: ${state.homeTickerMode === "non_crypto" ? "Non-Crypto 📈" : "Crypto ₿"}`);
      return;
    }
    if (d.ncCat) {
      state.nonCryptoCat = d.ncCat;
      return renderCrypto();
    }
    if (d.cryptoOpen) return openCryptoDetailSheet(d.cryptoOpen);
    if (d.cryptoEdit) { const item = state.crypto.find((x) => x.id === d.cryptoEdit); return item && openCryptoForm(item); }
    if (d.cryptoAddCoin) return openCryptoForm(null, d.cryptoAddCoin);
    if (d.envId) { const env = state.envelopes.find((x) => x.id === d.envId); return env && openEnvelopeDetail(env); }
    if (d.giftId) { const g = state.gifts.find((x) => x.id === d.giftId); return g && openGiftDetail(g); }
    if (d.envExport) {
      if (d.envExport === "pdf") return openExportOptionsSheet("reception");
      if (d.envExport === "xlsx") return downloadEnvelopesXlsx();
      return downloadEnvelopesCsv();
    }
    if (d.openWallet !== undefined) {
      const vMap = vaultMetaByBank();
      if (d.openWallet && vMap[String(d.openWallet).toLowerCase()]) {
        return openBankVaultSheet(d.openWallet);
      }
      return openWalletSheet(d.openWallet);
    }
    if (d.debtTab) { state.debtTab = d.debtTab; return renderDebts(); }
    if (d.debtFilter) { state.debtFilter = d.debtFilter; return renderDebts(); }
    if (d.debtPay) { const item = state.debts.find((x) => x.id === d.debtPay); return item && openPayDebtForm(item); }
    if (d.debtHistory) return openDebtHistorySheet(d.debtHistory);
    if (d.debtEdit) { const item = state.debts.find((x) => x.id === d.debtEdit); return item && openDebtForm(item); }
    if (d.debtDel) { const item = state.debts.find((x) => String(x.id ?? "").trim() === String(d.debtDel).trim()); return item && deleteDebtWithConfirm(item, el); }
    if (d.tab) return goTo(d.tab);
    if (d.goto) return goTo(d.goto);
    if (d.tx) return openTxById(d.tx);
    if (d.filterKind) {
      const scope = el.closest("#histFilters") ? state.hist : state.home;
      if (d.filterKind === "tipe") scope.tipe = scope.tipe === d.filterValue ? null : d.filterValue;
      else scope.akun = sameText(scope.akun, d.filterValue) ? null : d.filterValue;
      return el.closest("#histFilters") ? renderHistory() : renderHome();
    }
    if (d.month) return changeMonth(Number(d.month));
    if (d.budgetMonth) { state.budgetMonth = addMonths(state.budgetMonth, Number(d.budgetMonth)); return renderBudgets(); }
    if (d.budget) { const b = state.budgets.find((x) => x.id === d.budget); return b && openBudgetForm(b); }
    if (d.goalEdit) { const g = state.goals.find((x) => x.id === d.goalEdit); return g && openGoalForm(g); }
    if (d.goalTabung) { const g = state.goals.find((x) => x.id === d.goalTabung); return g && openTabungForm(g); }
    if (d.recurring) { const r = state.recurring.find((x) => x.id === d.recurring); return r && openRecurringForm(r); }
    if (d.download) {
      document.getElementById("downloadMenu").classList.add("hidden");
      if (d.download === "pdf") return openExportOptionsSheet("personal");
      if (d.download === "xlsx") return downloadSettlementXlsx();
      return downloadSettlementCsv();
    }
    if (d.themePick) return setTheme(d.themePick);
    if (d.palettePick) return setPalette(d.palettePick);
    if (d.gran) { state.gran = d.gran; return renderStats(); }
    if (d.statsTab) { state.statsTab = d.statsTab; return renderStats(); }
    if (d.chartType) { state.statsPrefs.useBarChart = d.chartType === "bar"; saveStatsPrefs(); return renderStats(); }
    if (d.catKind) { state.statsCatType = d.catKind; return renderStats(); }
    if (d.heatDay) { state.statsSelectedDay = state.statsSelectedDay === d.heatDay ? null : d.heatDay; return renderStatsHeatmap(); }
    switch (d.action) {
      case "open-streak": return openStreakSheet();
      case "toggle-no-spend": return toggleNoSpendToday();
      case "open-ai-finance": return openAiFinanceSheet();
      case "open-credit-cards": return openCreditCardSheet();
      case "open-block-rules": return openBlockRulesSheet();
      case "open-theme-gallery": return openThemeGallerySheet();
      case "open-web-lock": return openWebLockSettingsSheet();
      case "lock-web-now": return lockWebNow();
      case "open-vault": return openBankVaultSheet(state.vaultBank || "Krom Bank");
      case "money-order": return openMoneyOrderSheet();
      case "add": return openAddMenu();
      case "add-account": return openAddAccountCatalogSheet();
      case "toggle-home-ticker": {
        const next = state.homeTickerMode === "non_crypto" ? "crypto" : "non_crypto";
        saveHomeTickerMode(next);
        renderHeroTicker();
        if (state.page === "crypto") renderCrypto();
        return;
      }
      case "open-home-ticker": {
        state.investMode = state.homeTickerMode === "non_crypto" ? "non_crypto" : "crypto";
        return goTo("crypto");
      }
      case "add-crypto": return openCryptoForm();
      case "refresh-crypto": {
        const btn = document.getElementById("cryptoRefreshBtn");
        if (btn) btn.classList.add("spin");
        return fetchCryptoMarketQuotes({ force: true }).finally(() => { if (btn) btn.classList.remove("spin"); });
      }
      case "add-envelope": return openEnvelopeForm();
      case "add-reception-entry": return state.envTab === "out" ? openGiftForm() : openEnvelopeForm();
      case "scan-book": return openScanBookModal();
      case "clear-env-filter": {
        state.envSearch = "";
        state.envReplyFilter = "all";
        const s = document.getElementById("envSearch");
        if (s) s.value = "";
        return renderEnvelopes();
      }
      case "add-debt": return openDebtForm(null, state.debtTab);
      case "add-budget": return openBudgetForm();
      case "add-goal": return openGoalForm();
      case "add-recurring": return openRecurringForm();
      case "copy-budgets": return copyBudgetsFromPrevMonth();
      case "install": return promptInstall();
      case "download-apk": return openDownloadApkSheet();
      case "open-connect-cloud": return openConnectCloudSheet();
      case "switch-local":
        return askConfirm("Beralih ke Mode Database Lokal? Data saat ini tetap disimpan di browser tanpa menghapus Google Sheet.", { yes: "Pindah ke Lokal", emoji: "📱" })
          .then((ok) => { if (ok) startLocalMode({ keepCurrentData: true, message: "Beralih ke Mode Database Lokal 📱" }); });
      case "export-backup": return exportBackupJson();
      case "import-backup": return openImportBackupPicker();
      case "reset-all-data": return openResetAllDataSheet();
      case "dismiss-install":
        localStorage.setItem(LS_INSTALL_DISMISS, "1");
        return updateInstallBanner();
      case "refresh": return loadAll();
      case "toggle-hide": return toggleHide();
      case "fullscreen": return toggleFullscreen();
      case "home-see-all-history": {
        if (state.home.akun) return openHistoryForAccount(state.home.akun);
        return goTo("history");
      }
      case "history-latest": {
        const last = latestTx();
        if (last) state.month = ymOf(last.tanggal);
        return goTo("history");
      }
      case "copy-code-gs": return copyCodeGs(el);
      case "open-env-link-cfg": return openReceptionLinkConfigSheet();
      case "open-biz-link-cfg": return openBusinessLinkConfigSheet();
      case "add-biz-tx": return openBusinessTxForm();
      case "gen-biz-secret": {
        const inp = document.getElementById("bizSecret");
        if (inp) inp.value = generateSimpleSecret();
        return;
      }
      case "gen-rec-secret": {
        const inp = document.getElementById("recSecret");
        if (inp) inp.value = generateSimpleSecret();
        return;
      }
      case "disconnect":
        return askConfirm(
          isLocalMode()
            ? "Hapus semua data lokal di browser ini dan kembali ke halaman awal? (Ekspor Backup dulu jika perlu.)"
            : "Putuskan koneksi & hapus konfigurasi dari browser ini?",
          { yes: isLocalMode() ? "Ya, reset" : "Ya, putuskan", emoji: "🔌" }
        ).then((ok) => { if (ok) disconnect(); });
      default: return undefined;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (isWebLockActive()) return;
    if (e.key === "Escape" && sheetOpen && document.getElementById("confirm").classList.contains("hidden")) closeSheet();
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-recurring][role=button], tr[data-tx]")) {
      e.preventDefault();
      e.target.click();
      return;
    }
    handleKeyboardShortcut(e);
  });
  document.addEventListener("fullscreenchange", updateFullscreenBtn);
  // Pindah antara tampilan HP ↔ PC (mis. jendela diperbesar) → gambar ulang tata letak
  const onLayoutChange = () => { if (state.url || state.localMode || (state.envCfg && state.envCfg.url)) render(); };
  if (desktopQuery.addEventListener) desktopQuery.addEventListener("change", onLayoutChange);
  else if (desktopQuery.addListener) desktopQuery.addListener(onLayoutChange);

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "bizLinkMode") {
      const diff = t.value === "diff";
      state.bizLinkChoiceCustom = diff;
      if (!diff && state.bizCfg) {
        state.bizCfg = null;
        localStorage.removeItem(LS_BUSINESS_CFG);
        toast("Digabungkan dengan link keuangan utama");
        loadAll({ silent: true });
      }
      return renderSettings();
    }
    if (t.name === "recLinkMode") {
      const diff = t.value === "diff";
      state.envLinkChoiceCustom = diff;
      if (!diff && state.envCfg) {
        state.envCfg = null;
        localStorage.removeItem(LS_ENVELOPE_CFG);
        toast("Kembali memakai link keuangan utama");
        loadAll();
      }
      return renderSettings();
    }
    if (t.dataset && t.dataset.recurringToggle) return toggleRecurring(t.dataset.recurringToggle, t.checked, t);
    if (t.dataset && t.dataset.setting === "hide") {
      state.hide = t.checked;
      localStorage.setItem(LS_HIDE, state.hide ? "1" : "0");
      return render();
    }
    if (t.dataset && t.dataset.setting === "notify") {
      state.notify = t.checked;
      localStorage.setItem(LS_NOTIFY, state.notify ? "1" : "0");
      return toast(state.notify ? "Notifikasi Telegram aktif 🔔" : "Notifikasi Telegram dimatikan 🔕");
    }
    if (t.dataset && t.dataset.setting === "reception-mode") {
      state.receptionMode = t.checked;
      localStorage.setItem(LS_RECEPTION_MODE, state.receptionMode ? "1" : "0");
      applyReceptionModeUi();
      renderSettings();
      return toast(state.receptionMode ? "Mode Resepsi diaktifkan 💌" : "Mode Resepsi dimatikan");
    }
    return undefined;
  });

  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (form.id === "bizInlineCfg") {
      e.preventDefault();
      const url = normalizeScriptUrl(document.getElementById("bizUrl").value);
      const secret = (document.getElementById("bizSecret").value || "").trim();
      const errEl = document.getElementById("bizCfgErr");
      const btn = form.querySelector("button[type=submit]");
      if (errEl) errEl.textContent = "";
      try {
        await withBusy(btn, "Menghubungkan...", async () => {
          await bootstrapAndVerifyScript(url, secret);
        });
        state.bizCfg = { url, secret };
        state.bizLinkChoiceCustom = true;
        localStorage.setItem(LS_BUSINESS_CFG, JSON.stringify(state.bizCfg));
        toast("Link khusus Bisnis tersimpan & terhubung ✓");
        if (sheetOpen) closeSheet();
        if (state.page === "settings") renderSettings();
        renderBusiness();
        loadAll({ silent: true });
      } catch (err) {
        if (errEl) errEl.textContent = (err && err.message) || "Gagal menghubungkan link bisnis.";
      }
    } else if (form.id === "recInlineCfg") {
      e.preventDefault();
      const url = normalizeScriptUrl(document.getElementById("recUrl").value);
      const secret = (document.getElementById("recSecret").value || "").trim();
      const errEl = document.getElementById("recCfgErr");
      const btn = form.querySelector("button[type=submit]");
      if (errEl) errEl.textContent = "";
      try {
        await withBusy(btn, "Menghubungkan...", async () => {
          await bootstrapAndVerifyScript(url, secret);
        });
        state.envCfg = { url, secret };
        state.envLinkChoiceCustom = true;
        localStorage.setItem(LS_ENVELOPE_CFG, JSON.stringify(state.envCfg));
        toast("Link khusus resepsi tersimpan & terhubung 🔗");
        if (sheetOpen) closeSheet();
        if (state.page === "settings") renderSettings();
        loadAll();
      } catch (err) {
        if (errEl) errEl.textContent = (err && err.message) || "Gagal menghubungkan link resepsi.";
      }
    } else if (form.id === "recGeminiForm") {
      e.preventDefault();
      const errEl = form.querySelector("#recGeminiErr");
      const btn = form.querySelector("#recGeminiSaveBtn") || form.querySelector("button[type=submit]");
      if (errEl) errEl.textContent = "";
      const key = (document.getElementById("recGeminiKey").value || "").trim();
      if (!key) {
        state.geminiKey = "";
        localStorage.removeItem(LS_GEMINI_KEY);
        renderSettings();
        toast("Gemini API Key dihapus");
        return;
      }
      const res = await withBusy(btn, "Memverifikasi...", () => validateGeminiApiKeyLiveWeb(key));
      if (!res.ok) {
        if (errEl) errEl.textContent = res.message;
        toast(res.message, "error");
        return;
      }
      state.geminiKey = res.key;
      localStorage.setItem(LS_GEMINI_KEY, res.key);
      renderSettings();
      toast(res.message || "API Key Gemini valid & tersimpan ✨");
    }
  });

  window.addEventListener("hashchange", () => showPage(pageFromHash()));
  window.addEventListener("popstate", () => { if (sheetOpen) hideSheet(); });
  window.addEventListener("online", () => { updateOnline(); if (state.url) loadAll({ silent: true }); });
  window.addEventListener("offline", updateOnline);
  document.addEventListener("visibilitychange", () => {
    // Seperti aplikasi: saat kembali dibuka, sinkron ulang diam-diam (maks tiap 15 detik agar transaksi/Api Streak dari HP cepat muncul)
    if (document.visibilityState === "visible" && state.url && !isLocalMode() && Date.now() - state.loadedAt > 15000) {
      loadAll({ silent: true });
    }
  });
  if (darkQuery.addEventListener) darkQuery.addEventListener("change", () => { if (state.theme === "system") { applyTheme(); if (state.page === "stats") renderStats(); } });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallBanner();
    if (state.page === "settings") renderSettings();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallBanner();
    toast("Catalyst terpasang 🎉");
  });
}

// ---------------- Init ----------------
function init() {
  applyTheme();
  bindEvents();
  updateOnline();

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            toast("✨ Versi Web Catalyst terbaru tersedia! Muat ulang halaman untuk memperbarui.");
          }
        });
      });
    }).catch(() => { /* tanpa SW aplikasi tetap jalan */ });
  }

  const saved = localStorage.getItem(LS_KEY);
  if (!saved) { showSetup(); return; }
  try {
    const cfg = JSON.parse(saved);
    if (cfg && cfg.mode === "local" && !cfg.url) {
      state.localMode = true;
      state.url = "";
      state.secret = "";
      state.telegram = null;
    } else if (cfg && cfg.url) {
      state.localMode = false;
      state.url = cfg.url;
      state.secret = cfg.secret || "";
      state.telegram = cfg.telegram && cfg.telegram.token && cfg.telegram.chatId ? cfg.telegram : null;
    } else {
      throw new Error("config kosong");
    }
  } catch (e) {
    showSetup();
    return;
  }

  const finishBoot = () => {
    const cache = loadCache();
    if (cache) {
      applyData(cache);
      state.loadedAt = cache.at || 0;
      setStatus(isLocalMode()
        ? "Mode Lokal · Tersimpan di browser"
        : "Data tersimpan • " + new Date(cache.at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
    } else if (isLocalMode()) {
      setStatus("Mode Lokal · Tersimpan di browser");
    }
    showApp();
    render();
    updateOnline();
    updateInstallBanner();
    syncWebLockQuickButtons();
    initWebLockAutoTimer();
    initFloatingAiWidget();
    if (isLocalMode() && !(state.envCfg && state.envCfg.url)) {
      handleShortcut();
    } else {
      const loading = loadAll({ silent: !!cache });
      // Shortcut ikon (Catat Pengeluaran, dll): tunggu data kalau belum ada cache, supaya saldo akurat
      if (cache) handleShortcut(); else loading.then(handleShortcut);
    }
    // Auto-sync berkala ringan setiap 45 detik saat tab aktif & tidak sedang isi form agar transaksi/Api Streak dari HP otomatis masuk
    setInterval(() => {
      if (isWebLockActive() || document.hidden || !navigator.onLine || !state.url || isLocalMode() || state.loading || sheetOpen) return;
      if (Date.now() - state.loadedAt >= 40000) {
        loadAll({ silent: true });
      }
    }, 45000);
    // Perbarui harga crypto berkala (in-place di ticker tanpa memutus animasi scroll)
    setInterval(() => {
      if (isWebLockActive() || document.hidden || state.businessMode) return;
      if (state.page === "home" || state.page === "crypto" || state.page === "money") {
        fetchCryptoMarketQuotes().catch(() => {});
      }
    }, 120000);
  };

  if (isWebLockEffectivelyEnabled() && (!isWebSessionUnlocked() || isWebSessionExpiredByTimeout())) {
    clearWebSessionUnlocked();
    showWebLockScreen({ onUnlocked: finishBoot });
  } else {
    finishBoot();
  }
}

document.addEventListener("DOMContentLoaded", init);


// =========================================================================
//  BIG UPDATE v3.9.0 — FOTO STRUK (DRIVE/LOKAL), KARTU KREDIT, AI FINANCE, FILTER BLOKIR
// =========================================================================

const receiptPhotoDb = (() => {
  const DB_NAME = "catalyst_receipts_v1";
  const STORE = "photos";
  let dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB tidak tersedia"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  return {
    async get(txId) {
      if (!txId) return null;
      const db = await openDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(String(txId));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    },
    async put(txId, dataUrl) {
      if (!txId || !dataUrl) return;
      const db = await openDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(String(dataUrl), String(txId));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
    async del(txId) {
      if (!txId) return;
      const db = await openDb();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(String(txId));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    },
  };
})();

async function loadReceiptPhotoDataUrl(tx) {
  if (!tx || !tx.id) return null;
  const cached = await receiptPhotoDb.get(tx.id).catch(() => null);
  if (cached) return cached;
  if (tx.receiptCloudId && !isLocalMode() && state.url) {
    try {
      const resp = await api.getReceiptPhoto(tx.receiptCloudId);
      if (resp && resp.ok && resp.base64) {
        const mime = resp.mimeType || "image/jpeg";
        const dataUrl = `data:${mime};base64,${resp.base64}`;
        await receiptPhotoDb.put(tx.id, dataUrl).catch(() => {});
        return dataUrl;
      }
    } catch (e) { /* abaikan bila offline */ }
  }
  return null;
}

function openReceiptLightbox(src) {
  const el = document.createElement("div");
  el.className = "receipt-lightbox";
  el.innerHTML = `<img src="${src}" alt="Foto struk penuh" />`;
  el.addEventListener("click", () => el.remove());
  document.body.appendChild(el);
}

// ---------------- Kartu Kredit & PayLater ----------------
function normalizeCreditCardWeb(c) {
  return {
    id: String(c.id || uuid()).trim(),
    name: String(c.name || "").trim().slice(0, 60),
    issuer: String(c.issuer || "").trim().slice(0, 40),
    cardType: String(c.cardType || "CREDIT_CARD").toUpperCase() === "PAYLATER" ? "PAYLATER" : "CREDIT_CARD",
    lastFour: String(c.lastFour || "").replace(/\D/g, "").slice(-4),
    creditLimit: Math.max(0, Number(c.creditLimit) || 0),
    billingDay: clamp(Number(c.billingDay) || 15, 1, 28),
    dueDay: clamp(Number(c.dueDay) || 5, 1, 28),
    linkedAccount: String(c.linkedAccount || c.name || "Kartu Kredit").trim().slice(0, 60),
    accentHex: /^#[0-9A-Fa-f]{6}$/.test(String(c.accentHex || "")) ? String(c.accentHex) : "#1E3A8A",
    active: c.active !== false,
  };
}

function normalizeCreditInstallmentWeb(it) {
  const tenor = clamp(Number(it.tenorMonths) || 3, 1, 120);
  const paid = clamp(Number(it.paidMonths) || 0, 0, tenor);
  const total = Math.max(0, Number(it.totalAmount) || 0);
  const monthly = Number(it.monthlyAmount) > 0 ? Number(it.monthlyAmount) : Math.round(total / tenor);
  return {
    id: String(it.id || uuid()).trim(),
    cardId: String(it.cardId || "").trim(),
    title: String(it.title || "").trim().slice(0, 80),
    totalAmount: total,
    tenorMonths: tenor,
    paidMonths: paid,
    monthlyAmount: monthly,
    interestRateMonthly: Math.max(0, Number(it.interestRateMonthly) || 0),
    startDate: parseIso(it.startDate) ? String(it.startDate) : todayIso(),
    catatan: String(it.catatan || "").trim().slice(0, 160),
    active: it.active !== false && paid < tenor,
  };
}

function nextOccurrenceDayWeb(dayOfMonth) {
  const now = new Date();
  const safeDay = clamp(Number(dayOfMonth) || 1, 1, 28);
  let y = now.getFullYear();
  let m = now.getMonth();
  if (safeDay < now.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } }
  const target = new Date(y, m, safeDay);
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.max(0, Math.round((target - todayMid) / 86400000));
  return { iso: `${y}-${pad2(m + 1)}-${pad2(safeDay)}`, days };
}

function summarizeCreditCardWeb(card) {
  const acc = card.linkedAccount || card.name;
  const rawBal = accountBalances();
  const key = Object.keys(rawBal).find((k) => sameText(k, acc));
  const accBal = key ? Number(rawBal[key]) || 0 : 0;
  const revolvingUsed = Math.max(0, -accBal);
  const activeInst = (state.creditInstallments || []).filter((it) => it.cardId === card.id && it.active !== false && it.paidMonths < it.tenorMonths);
  const instRemaining = activeInst.reduce((s, it) => s + Math.max(0, (it.tenorMonths - it.paidMonths) * it.monthlyAmount), 0);
  const monthlyInstDue = activeInst.reduce((s, it) => s + (it.monthlyAmount || 0), 0);
  const totalUsed = revolvingUsed + instRemaining;
  const available = Math.max(0, card.creditLimit - totalUsed);
  const utilPct = card.creditLimit > 0 ? (totalUsed / card.creditLimit) * 100 : 0;
  const due = nextOccurrenceDayWeb(card.dueDay);
  return {
    card,
    revolvingUsed,
    instRemaining,
    monthlyInstDue,
    estimatedBill: revolvingUsed + monthlyInstDue,
    totalUsed,
    available,
    utilPct,
    dueIso: due.iso,
    daysUntilDue: due.days,
    activeInst,
  };
}

function renderMoneyCreditSummary() {
  const el = document.getElementById("moneyCreditSummary");
  if (!el) return;
  const cards = (state.creditCards || []).filter((c) => c.active !== false).map(summarizeCreditCardWeb);
  if (cards.length === 0) {
    el.innerHTML = `<div class="hint" style="margin:0">Belum ada Kartu Kredit / PayLater. Ketuk <b>Kelola ›</b> untuk menambah limit, jadwal jatuh tempo &amp; cicilan.</div>`;
    return;
  }
  const totalLimit = cards.reduce((s, x) => s + x.card.creditLimit, 0);
  const totalUsed = cards.reduce((s, x) => s + x.totalUsed, 0);
  const totalAvail = Math.max(0, totalLimit - totalUsed);
  const pct = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;
  cards.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  const nearest = cards[0];
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--surface-2);cursor:pointer" data-action="open-credit-cards">
      <div>
        <div style="font-size:11.5px;color:var(--muted);font-weight:700">${cards.length} Kartu · Terpakai ${pct}%</div>
        <div style="font-size:17px;font-weight:900;font-variant-numeric:tabular-nums">${esc(fmtRp(totalUsed))}</div>
        <div style="font-size:11.5px;color:var(--muted);font-weight:600">Tempo terdekat: ${esc(nearest.card.name)} (${nearest.daysUntilDue} hr lagi)</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:11px;color:var(--muted);font-weight:700">Sisa Limit</div>
        <div style="font-size:14px;font-weight:800;color:#059669;font-variant-numeric:tabular-nums">${esc(fmtRp(totalAvail))}</div>
      </div>
    </div>`;
}

function openCreditCardSheet() {
  const draw = (body) => {
    const sums = (state.creditCards || []).filter((c) => c.active !== false).map(summarizeCreditCardWeb).sort((a, b) => a.daysUntilDue - b.daysUntilDue);
    const totalLimit = sums.reduce((s, x) => s + x.card.creditLimit, 0);
    const totalUsed = sums.reduce((s, x) => s + x.totalUsed, 0);
    const pct = totalLimit > 0 ? Math.round((totalUsed / totalLimit) * 100) : 0;
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
        <div>
          <div style="font-size:11.5px;color:var(--muted);font-weight:700">Total Limit Terpakai (${pct}%)</div>
          <div style="font-size:22px;font-weight:900;font-variant-numeric:tabular-nums">${esc(fmtRp(totalUsed))} <small style="font-size:12px;color:var(--muted)">/ ${esc(fmtRp(totalLimit))}</small></div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="ccAddCardBtn">+ Kartu</button>
      </div>
      ${sums.length === 0
        ? emptyState("💳", "Belum ada Kartu Kredit / PayLater terdaftar.")
        : `<div class="vault-list">${sums.map((s) => {
            const c = s.card;
            return `
              <div class="cc-card">
                <div class="cc-card-top" style="background:${esc(c.accentHex)}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <div>
                      <b style="font-size:15px">${esc(c.name)}</b>
                      <div style="font-size:11.5px;opacity:0.85">${c.cardType === "PAYLATER" ? "PayLater" : "Kartu Kredit"}${c.issuer ? ` · ${esc(c.issuer)}` : ""}${c.lastFour ? ` •••• ${esc(c.lastFour)}` : ""}</div>
                    </div>
                    <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.2);color:#fff" data-cc-edit="${esc(c.id)}">Edit</button>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px">
                    <div>
                      <div style="font-size:11px;opacity:0.8">Estimasi Tagihan</div>
                      <b style="font-size:18px;font-variant-numeric:tabular-nums">${esc(fmtRp(s.estimatedBill))}</b>
                    </div>
                    <span style="font-size:11px;font-weight:800;background:${s.daysUntilDue <= 5 ? "#E11D48" : "rgba(255,255,255,0.2)"};padding:3px 9px;border-radius:999px">
                      ${s.daysUntilDue === 0 ? "Jatuh tempo hari ini" : `Tempo ${s.daysUntilDue} hr lagi`}
                    </span>
                  </div>
                </div>
                <div class="cc-card-body">
                  <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700">
                    <span>Terpakai ${esc(fmtRp(s.totalUsed))} (${Math.round(s.utilPct)}%)</span>
                    <span style="color:#059669">Sisa ${esc(fmtRp(s.available))}</span>
                  </div>
                  <div class="acct-bar"><span style="width:${clamp(Math.round(s.utilPct), 0, 100)}%"></span></div>
                  <div style="font-size:11.5px;color:var(--muted);font-weight:600">Cetak tgl ${c.billingDay} · Jatuh tempo ${esc(dateLabel(s.dueIso, true))} · Akun: ${esc(c.linkedAccount)}</div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="btn btn-primary btn-sm" style="flex:1" data-cc-pay="${esc(c.id)}">Bayar Tagihan</button>
                    <button type="button" class="btn btn-soft btn-sm" style="flex:1" data-cc-add-inst="${esc(c.id)}">+ Cicilan</button>
                  </div>
                  ${s.activeInst.length > 0 ? `
                    <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
                      ${s.activeInst.map((it) => `
                        <div class="cc-inst-row">
                          <div>
                            <b>${esc(it.title)}</b>
                            <div style="font-size:11px;color:var(--muted)">${it.paidMonths}/${it.tenorMonths} bln · ${esc(fmtRp(it.monthlyAmount))}/bln</div>
                          </div>
                          <div style="display:flex;gap:4px">
                            <button type="button" class="btn btn-soft btn-sm" data-cc-adv-inst="${esc(it.id)}">+1 Bln</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-cc-del-inst="${esc(it.id)}">✕</button>
                          </div>
                        </div>`).join("")}
                    </div>` : ""}
                </div>
              </div>`;
          }).join("")}</div>`}
    `;

    body.querySelector("#ccAddCardBtn").addEventListener("click", () => openCreditCardFormWeb(null));
    body.querySelectorAll("[data-cc-edit]").forEach((b) => b.addEventListener("click", () => {
      const c = (state.creditCards || []).find((x) => x.id === b.dataset.ccEdit);
      if (c) openCreditCardFormWeb(c);
    }));
    body.querySelectorAll("[data-cc-pay]").forEach((b) => b.addEventListener("click", () => {
      const c = (state.creditCards || []).find((x) => x.id === b.dataset.ccPay);
      if (c) openPayCreditCardFormWeb(summarizeCreditCardWeb(c));
    }));
    body.querySelectorAll("[data-cc-add-inst]").forEach((b) => b.addEventListener("click", () => {
      const c = (state.creditCards || []).find((x) => x.id === b.dataset.ccAddInst);
      if (c) openCreditInstallmentFormWeb(c);
    }));
    body.querySelectorAll("[data-cc-adv-inst]").forEach((b) => b.addEventListener("click", async () => {
      const it = (state.creditInstallments || []).find((x) => x.id === b.dataset.ccAdvInst);
      if (!it) return;
      const next = normalizeCreditInstallmentWeb({ ...it, paidMonths: Math.min(it.tenorMonths, it.paidMonths + 1) });
      upsertById(state.creditInstallments, next);
      if (!isLocalMode() && state.url) await safe(() => api.creditInstallmentUpsert(next));
      commitLocal();
      toast(next.paidMonths >= next.tenorMonths ? `Cicilan "${next.title}" LUNAS! 🎉` : `Cicilan "${next.title}" (${next.paidMonths}/${next.tenorMonths} bln)`);
      draw(body);
    }));
    body.querySelectorAll("[data-cc-del-inst]").forEach((b) => b.addEventListener("click", async () => {
      const id = b.dataset.ccDelInst;
      if (!(await askConfirm("Hapus cicilan ini?", { yes: "Hapus" }))) return;
      removeById(state.creditInstallments, id);
      if (!isLocalMode() && state.url) await safe(() => api.creditInstallmentDelete(id));
      commitLocal();
      draw(body);
    }));
  };
  openSheet("💳 Kartu Kredit & PayLater", "<div></div>", draw, { wide: true });
}

function openCreditCardFormWeb(existing = null) {
  const isNew = !existing;
  const c = existing ? { ...existing } : {
    id: uuid(), name: "", issuer: "", cardType: "CREDIT_CARD", lastFour: "",
    creditLimit: 0, billingDay: 15, dueDay: 5, linkedAccount: "", accentHex: "#1E3A8A", active: true,
  };
  const html = `
    <form class="form" id="ccForm">
      <div class="seg seg-full" style="margin-bottom:8px">
        <button type="button" class="seg-btn ${c.cardType === "CREDIT_CARD" ? "active" : ""}" data-cctype="CREDIT_CARD">Kartu Kredit</button>
        <button type="button" class="seg-btn ${c.cardType === "PAYLATER" ? "active" : ""}" data-cctype="PAYLATER">PayLater</button>
      </div>
      <label class="field"><span class="field-label">Nama Kartu / PayLater</span><input id="ccName" required placeholder="Mis. BCA Everyday, Kredivo" value="${esc(c.name)}" /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Penerbit</span><input id="ccIssuer" placeholder="BCA / Kredivo" value="${esc(c.issuer)}" /></label>
        <label class="field"><span class="field-label">4 Digit Akhir</span><input id="ccLast4" maxlength="4" value="${esc(c.lastFour)}" /></label>
      </div>
      <label class="field"><span class="field-label">Total Limit (Rp)</span><input id="ccLimit" type="number" min="1" required value="${c.creditLimit || ""}" /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Tgl Cetak (1-28)</span><input id="ccBill" type="number" min="1" max="28" value="${c.billingDay}" /></label>
        <label class="field"><span class="field-label">Jatuh Tempo (1-28)</span><input id="ccDue" type="number" min="1" max="28" value="${c.dueDay}" /></label>
      </div>
      <label class="field"><span class="field-label">Akun Transaksi (opsional)</span><input id="ccAcct" placeholder="Kosong = sama dgn nama kartu" value="${esc(c.linkedAccount)}" /></label>
      <div class="form-actions">
        ${!isNew ? `<button type="button" class="btn btn-danger-soft" id="ccDelBtn">Hapus</button>` : ""}
        <button type="button" class="btn btn-ghost" id="ccBackBtn">Kembali</button>
        <button type="submit" class="btn btn-primary" id="ccSaveBtn">Simpan</button>
      </div>
    </form>`;
  openSheet(isNew ? "Tambah Kartu / PayLater" : `Edit ${c.name}`, html, (body) => {
    let type = c.cardType;
    body.querySelectorAll("[data-cctype]").forEach((b) => b.addEventListener("click", () => {
      type = b.dataset.cctype;
      body.querySelectorAll("[data-cctype]").forEach((x) => x.classList.toggle("active", x.dataset.cctype === type));
    }));
    body.querySelector("#ccBackBtn").addEventListener("click", openCreditCardSheet);
    const delBtn = body.querySelector("#ccDelBtn");
    if (delBtn) delBtn.addEventListener("click", async () => {
      if (!(await askConfirm(`Hapus kartu "${c.name}"?`, { yes: "Hapus" }))) return;
      removeById(state.creditCards, c.id);
      if (!isLocalMode() && state.url) await safe(() => api.creditCardDelete(c.id));
      commitLocal();
      openCreditCardSheet();
    });
    body.querySelector("#ccForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = body.querySelector("#ccName").value.trim();
      const limit = Number(body.querySelector("#ccLimit").value) || 0;
      if (!name || !(limit > 0)) return toast("Isi nama kartu dan limit > 0.", "error");
      const next = normalizeCreditCardWeb({
        ...c,
        name,
        issuer: body.querySelector("#ccIssuer").value.trim(),
        cardType: type,
        lastFour: body.querySelector("#ccLast4").value.trim(),
        creditLimit: limit,
        billingDay: Number(body.querySelector("#ccBill").value) || 15,
        dueDay: Number(body.querySelector("#ccDue").value) || 5,
        linkedAccount: body.querySelector("#ccAcct").value.trim() || name,
      });
      upsertById(state.creditCards, next);
      addAddedAccount(next.linkedAccount);
      if (!isLocalMode() && state.url) await safe(() => api.creditCardUpsert(next));
      commitLocal();
      toast(`Kartu ${next.name} tersimpan ✓`);
      openCreditCardSheet();
    });
  });
}

function openCreditInstallmentFormWeb(card) {
  const html = `
    <form class="form" id="ccInstForm">
      <label class="field"><span class="field-label">Nama Barang / Cicilan</span><input id="ciTitle" required placeholder="Mis. Laptop, HP, Tiket" /></label>
      <label class="field"><span class="field-label">Total Harga Pokok (Rp)</span><input id="ciTotal" type="number" min="1" required /></label>
      <div class="row-2">
        <label class="field"><span class="field-label">Tenor (bulan)</span><input id="ciTenor" type="number" min="1" max="120" value="6" /></label>
        <label class="field"><span class="field-label">Sudah Bayar (bln)</span><input id="ciPaid" type="number" min="0" value="0" /></label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="ciBack">Kembali</button>
        <button type="submit" class="btn btn-primary">Simpan Cicilan</button>
      </div>
    </form>`;
  openSheet(`+ Cicilan · ${card.name}`, html, (body) => {
    body.querySelector("#ciBack").addEventListener("click", openCreditCardSheet);
    body.querySelector("#ccInstForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = body.querySelector("#ciTitle").value.trim();
      const total = Number(body.querySelector("#ciTotal").value) || 0;
      const tenor = clamp(Number(body.querySelector("#ciTenor").value) || 6, 1, 120);
      const paid = clamp(Number(body.querySelector("#ciPaid").value) || 0, 0, tenor);
      if (!title || !(total > 0)) return toast("Isi nama cicilan & nominal > 0.", "error");
      const item = normalizeCreditInstallmentWeb({
        id: uuid(), cardId: card.id, title, totalAmount: total, tenorMonths: tenor, paidMonths: paid,
        monthlyAmount: Math.round(total / tenor), startDate: todayIso(), active: paid < tenor,
      });
      upsertById(state.creditInstallments, item);
      if (!isLocalMode() && state.url) await safe(() => api.creditInstallmentUpsert(item));
      commitLocal();
      toast(`Cicilan "${title}" tersimpan ✓`);
      openCreditCardSheet();
    });
  });
}

function openPayCreditCardFormWeb(sum) {
  const sources = allAccountNames().filter((a) => !sameText(a, sum.card.linkedAccount));
  const html = `
    <form class="form" id="ccPayForm">
      <label class="field"><span class="field-label">Bayar dari Dompet / Bank</span>
        <select id="cpSource">${sources.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join("")}</select>
      </label>
      <label class="field"><span class="field-label">Nominal Pembayaran (Rp)</span>
        <input id="cpAmount" type="number" min="1" required value="${Math.round(sum.estimatedBill) || ""}" />
      </label>
      <div class="form-actions">
        <button type="button" class="btn btn-ghost" id="cpBack">Kembali</button>
        <button type="submit" class="btn btn-primary">Bayar Sekarang</button>
      </div>
    </form>`;
  openSheet(`Bayar Tagihan · ${sum.card.name}`, html, (body) => {
    body.querySelector("#cpBack").addEventListener("click", openCreditCardSheet);
    body.querySelector("#ccPayForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fromAkun = body.querySelector("#cpSource").value;
      const jumlah = Number(body.querySelector("#cpAmount").value) || 0;
      if (!fromAkun || !(jumlah > 0)) return toast("Nominal harus > 0.", "error");
      const payload = {
        fromAkun, toAkun: sum.card.linkedAccount, jumlah,
        tanggal: todayIso(), jam: nowHms(),
        deskripsi: `Bayar tagihan ${sum.card.name}`,
        outId: uuid(), inId: uuid(),
      };
      await api.transfer(payload);
      transferLegs(payload).forEach((leg) => upsertById(state.transactions, leg));
      commitLocal();
      toast(`Tagihan ${sum.card.name} (${fmtRpRaw(jumlah)}) dibayar ✓`);
      openCreditCardSheet();
    });
  });
}

// ---------------- AI Finance Coach (Web) ----------------
function buildAiFinanceSnapshotWeb() {
  const ym = currentYM();
  const t = monthTotals(ym);
  const byCat = expenseByCategory(ym);
  const topCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const savingsRate = t.income > 0 ? ((t.income - t.expense) / t.income) * 100 : 0;
  const totalCash = Object.values(accountBalances()).reduce((a, b) => a + b, 0);
  const locked = (state.bankDeposits || []).filter((d) => d.status === "ACTIVE").reduce((s, d) => s + d.principal, 0);
  const cryptoVal = cryptoPortfolioTotals().totalValue;
  const netWorth = totalCash + locked + cryptoVal;
  const warnings = (state.budgets || [])
    .filter((b) => b.bulan === ym && b.enabled !== false)
    .map(budgetView)
    .filter((v) => v.pct >= 80)
    .map((v) => `${v.b.kategori} (${Math.round(v.pct)}%)`);
  let score = 60 + (savingsRate >= 30 ? 25 : savingsRate >= 20 ? 18 : savingsRate >= 10 ? 10 : savingsRate >= 0 ? 4 : -15) - Math.min(18, warnings.length * 6);
  score = clamp(score, 10, 100);
  const label = score >= 80 ? "Sangat Sehat" : score >= 65 ? "Sehat" : score >= 45 ? "Perlu Perhatian" : "Rawan Defisit";
  const promptContext = [
    `Tanggal: ${todayIso()} (${monthLabel(ym)})`,
    `Total Aset Bersih: ${fmtRpRaw(netWorth)} (Kas ${fmtRpRaw(totalCash)}, Deposito ${fmtRpRaw(locked)}, Crypto ${fmtRpRaw(cryptoVal)})`,
    `Pemasukan: ${fmtRpRaw(t.income)} | Pengeluaran: ${fmtRpRaw(t.expense)} | Rasio Tabungan: ${savingsRate.toFixed(1)}%`,
    topCats.length ? `Top Pengeluaran: ${topCats.map(([k, v]) => `${k} ${fmtRpRaw(v)}`).join(", ")}` : "Belum ada pengeluaran bulan ini.",
    warnings.length ? `Budget >= 80%: ${warnings.join(", ")}` : "Semua budget aman.",
    `Skor Kesehatan Keuangan: ${score}/100 (${label})`,
  ].join("\n");
  return { ym, t, topCats, savingsRate, netWorth, warnings, score, label, promptContext };
}

function openAiFinanceSheet() {
  const snap = buildAiFinanceSnapshotWeb();
  const quickPrompts = [
    "Evaluasi keuanganku bulan ini",
    "Di mana pengeluaranku paling boros?",
    "Cek budget yang rawan jebol",
    "Berapa idealnya nabung bulan ini?",
  ];
  const messages = [{
    role: "bot",
    text: `Halo! Skor kesehatan keuanganmu bulan ${monthLabel(snap.ym)} adalah ${snap.score}/100 (${snap.label}). Pilih pertanyaan cepat atau ketik pertanyaanmu di bawah.`,
  }];
  let sending = false;

  const draw = (body) => {
    const scoreBg = snap.score >= 80 ? "#D1FAE5" : snap.score >= 60 ? "#EDE9FE" : "#FFE4E6";
    const scoreFg = snap.score >= 80 ? "#047857" : snap.score >= 60 ? "#6D28D9" : "#BE123C";
    body.innerHTML = `
      <div class="ai-health-strip">
        <div class="ai-score-box" style="background:${scoreBg};color:${scoreFg}">${snap.score}</div>
        <div style="flex:1;min-width:0">
          <b style="display:block;font-size:14px">Skor Keuangan · ${esc(snap.label)}</b>
          <small style="color:var(--muted);font-weight:700">Tabungan ${Math.round(snap.savingsRate)}% · Aset ${esc(fmtRp(snap.netWorth))}</small>
        </div>
      </div>
      <div class="ai-chat-box" id="aiChatBox">
        ${messages.map((m) => `<div class="ai-msg ${m.role}">${esc(m.text)}</div>`).join("")}
        ${sending ? `<div class="ai-msg bot">Menganalisis data keuanganmu...</div>` : ""}
      </div>
      <div class="ai-prompts-row">
        ${quickPrompts.map((p) => `<button type="button" class="ai-prompt-chip" data-ai-q="${esc(p)}">${esc(p)}</button>`).join("")}
      </div>
      <form class="ai-input-row" id="aiAskForm">
        <input type="text" id="aiAskInput" placeholder="Tanya soal pengeluaran, budget, tabungan..." autocomplete="off" ${sending ? "disabled" : ""} />
        <button type="submit" class="btn btn-primary btn-sm" ${sending ? "disabled" : ""}>Kirim</button>
      </form>
    `;
    const box = body.querySelector("#aiChatBox");
    if (box) box.scrollTop = box.scrollHeight;

    const askQuestion = async (q) => {
      if (!q || sending) return;
      messages.push({ role: "user", text: q });
      sending = true;
      draw(body);
      const key = state.geminiKey || loadGeminiKey();
      let reply = "";
      if (key) {
        try {
          const resp = await fetchGeminiGenerateContentWeb(key, {
            contents: [{ parts: [{ text: `Kamu adalah Catalyst AI Finance (bahasa Indonesia, ringkas, praktis, gunakan HANYA data di bawah):\n${snap.promptContext}\n\nPertanyaan: ${q}` }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 600, thinkingConfig: { thinkingBudget: 0 } },
          });
          const data = await resp.json();
          if (resp.ok) {
            reply = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text?.trim() || "";
          }
        } catch (e) { /* lanjut fallback lokal */ }
      }
      if (!reply) {
        reply = `Ringkasan lokal ${monthLabel(snap.ym)}:\n• Total Aset: ${fmtRpRaw(snap.netWorth)}\n• Pemasukan: ${fmtRpRaw(snap.t.income)} | Pengeluaran: ${fmtRpRaw(snap.t.expense)} (Tabungan ${snap.savingsRate.toFixed(1)}%)\n${snap.topCats.length ? `• Pos terbesar: ${snap.topCats.slice(0, 3).map(([k, v]) => `${k} (${fmtRpRaw(v)})`).join(", ")}\n` : ""}${snap.warnings.length ? `• Budget ≥80%: ${snap.warnings.join(", ")}\n` : "• Semua budget aman.\n"}\n💡 Isi Gemini API Key di Pengaturan untuk diskusi bebas dengan AI.`;
      }
      sending = false;
      messages.push({ role: "bot", text: reply });
      draw(body);
    };

    body.querySelectorAll("[data-ai-q]").forEach((b) => b.addEventListener("click", () => askQuestion(b.dataset.aiQ)));
    body.querySelector("#aiAskForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = body.querySelector("#aiAskInput");
      askQuestion((inp.value || "").trim());
    });
  };
  openSheet("✨ AI Finance Coach", "<div></div>", draw, { wide: true });
}

// ---------------- Filter Blokir Mandiri (Sync Cloud dengan Android) ----------------
function openBlockRulesSheet() {
  const draw = (body) => {
    const rules = loadCustomBlockRules();
    body.innerHTML = `
      <p style="font-size:12.5px;color:var(--muted);margin:0 0 10px">Kata atau frasa iklan yang diblokir di sini otomatis tersinkron ke aplikasi Android (MacroDroid) lewat Cloud.</p>
      <form class="form" id="blkForm" style="margin-bottom:14px">
        <label class="field"><span class="field-label">Kata / Frasa Diblokir</span><input id="blkPat" required placeholder="Mis. limit buat kamu, cicilan 0%, dana kaget" /></label>
        <label class="field"><span class="field-label">Khusus App (opsional)</span><input id="blkApp" placeholder="Kosong = semua app (mis. GoPay / DANA)" /></label>
        <button type="submit" class="btn btn-primary btn-sm">+ Tambah Aturan Blokir</button>
      </form>
      <div class="vault-list">
        ${rules.length === 0 ? emptyState("🚫", "Belum ada aturan blokir mandiri.") : rules.map((r) => `
          <div class="cc-inst-row">
            <div>
              <b>"${esc(r.pattern)}"</b>
              <div style="font-size:11px;color:var(--muted)">${r.appFilter ? `Khusus: ${esc(r.appFilter)}` : "Semua aplikasi"}</div>
            </div>
            <button type="button" class="btn btn-danger-soft btn-sm" data-blk-del="${esc(r.id)}">Hapus</button>
          </div>`).join("")}
      </div>
    `;
    body.querySelector("#blkForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const pat = body.querySelector("#blkPat").value.trim();
      const app = body.querySelector("#blkApp").value.trim();
      if (pat.length < 2) return toast("Pola minimal 2 karakter.", "error");
      saveCustomBlockRules([{ id: uuid(), pattern: pat, appFilter: app, createdAt: Date.now() }, ...loadCustomBlockRules()]);
      toast(`Aturan blokir "${pat}" disimpan & disinkronkan ✓`);
      draw(body);
    });
    body.querySelectorAll("[data-blk-del]").forEach((b) => b.addEventListener("click", () => {
      saveCustomBlockRules(loadCustomBlockRules().filter((r) => r.id !== b.dataset.blkDel));
      draw(body);
    }));
  };
  openSheet("🚫 Filter Blokir Mandiri", "<div></div>", draw);
}

// =========================================================================
//  KEAMANAN LOGIN WEB — KUNCI PIN 6 DIGIT / SECRET SAAT DITUTUP & DIBUKA ULANG
// =========================================================================

const WEB_LOCK_MAX_FAILS = 5;
const WEB_LOCK_COOLDOWN_MS = 30000;
const WEB_LOCK_TIMEOUT_OPTIONS = [
  { sec: 60, short: "1 mnt", label: "1 menit" },
  { sec: 180, short: "3 mnt", label: "3 menit" },
  { sec: 300, short: "5 mnt", label: "5 menit" },
  { sec: 900, short: "15 mnt", label: "15 menit" },
  { sec: 1800, short: "30 mnt", label: "30 menit" },
  { sec: 0, short: "Tutup web", label: "Saat tutup saja" },
];

function webLockTimeoutLabel(sec, shortForm = false) {
  const n = Number(sec) || 0;
  const hit = WEB_LOCK_TIMEOUT_OPTIONS.find((o) => o.sec === n);
  if (hit) return shortForm ? hit.short : hit.label;
  if (n <= 0) return shortForm ? "Tutup web" : "Saat tutup saja";
  const m = Math.max(1, Math.round(n / 60));
  return shortForm ? `${m} mnt` : `${m} menit`;
}

function generateLockSalt() {
  const bytes = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqualStr(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

// Pure-JS SHA-256 fallback jika dibuka di non-HTTPS (mis. http://192.168.x.x)
function sha256FallbackHex(ascii) {
  const rrot = (v, a) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  let result = "";
  const words = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const bitLen = utf8.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  const msg = utf8 + "\x80" + "\x00".repeat((64 - ((utf8.length + 9) % 64)) % 64);
  for (let i = 0; i < msg.length; i++) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (bitLen / maxWord) | 0;
  words[words.length] = bitLen;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const t1 = hash[7]
        + (rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25))
        + ((e & hash[5]) ^ (~e & hash[6]))
        + k[i]
        + (w[i] = i < 16 ? w[i] : (
          w[i - 16]
          + (rrot(w15, 7) ^ rrot(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rrot(w2, 17) ^ rrot(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const t2 = (rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((t1 + t2) | 0);
      hash[4] = (hash[4] + t1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

async function hashWebLockPin(pin, salt) {
  const input = `catalyst-weblock:${salt}:${pin}`;
  if (window.crypto && crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (e) { /* lanjut fallback */ }
  }
  return sha256FallbackHex(input);
}

function loadWebLockConfig() {
  const def = { enabled: false, mode: "pin", pinHash: "", pinSalt: "", timeoutSec: 60, failCount: 0, lockUntil: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(LS_WEB_LOCK_CFG) || "null");
    if (!raw || typeof raw !== "object") return def;
    const mode = ["pin", "secret", "both"].includes(raw.mode) ? raw.mode : "pin";
    const timeoutSec = raw.timeoutSec !== undefined && Number.isFinite(Number(raw.timeoutSec))
      ? Math.max(0, Math.round(Number(raw.timeoutSec)))
      : 60;
    return {
      enabled: !!raw.enabled,
      mode,
      pinHash: String(raw.pinHash || ""),
      pinSalt: String(raw.pinSalt || ""),
      timeoutSec,
      failCount: Number(raw.failCount) || 0,
      lockUntil: Number(raw.lockUntil) || 0,
    };
  } catch (e) { return def; }
}

function saveWebLockConfig(cfg) {
  try { localStorage.setItem(LS_WEB_LOCK_CFG, JSON.stringify(cfg)); } catch (e) {}
  syncWebLockQuickButtons();
}

function hasCloudSecretForLock() {
  return !isLocalMode() && !!(state.secret && String(state.secret).trim());
}

function isWebLockEffectivelyEnabled() {
  const cfg = loadWebLockConfig();
  if (!cfg.enabled) return false;
  if (cfg.mode === "pin") return !!(cfg.pinHash && cfg.pinSalt);
  if (cfg.mode === "secret") return hasCloudSecretForLock();
  if (cfg.mode === "both") return !!(cfg.pinHash && cfg.pinSalt) || hasCloudSecretForLock();
  return false;
}

function webLockStatusBadge() {
  const cfg = loadWebLockConfig();
  if (!isWebLockEffectivelyEnabled()) return "Nonaktif";
  const modeLbl = cfg.mode === "secret" ? "Secret" : (cfg.mode === "both" ? "PIN + Secret" : "PIN 6 Digit");
  return `${modeLbl} · ${webLockTimeoutLabel(cfg.timeoutSec, true)}`;
}

let lastWebLockActivityMem = 0;

function touchWebLockActivity(force = false) {
  const now = Date.now();
  if (!force && now - lastWebLockActivityMem < 2000) return;
  lastWebLockActivityMem = now;
  try { sessionStorage.setItem(SS_WEB_LOCK_LAST_ACT, String(now)); } catch (e) {}
}

function getLastWebLockActivityAt() {
  let stored = 0;
  try { stored = Number(sessionStorage.getItem(SS_WEB_LOCK_LAST_ACT) || 0); } catch (e) {}
  return Math.max(lastWebLockActivityMem, stored);
}

function isWebSessionExpiredByTimeout() {
  const cfg = loadWebLockConfig();
  if (!isWebLockEffectivelyEnabled() || !cfg.timeoutSec || cfg.timeoutSec <= 0) return false;
  const last = getLastWebLockActivityAt();
  if (!last) return false;
  return (Date.now() - last) >= cfg.timeoutSec * 1000;
}

function isWebSessionUnlocked() {
  try { return sessionStorage.getItem(SS_WEB_LOCK_UNLOCKED) === "1"; } catch (e) { return false; }
}
function markWebSessionUnlocked() {
  try { sessionStorage.setItem(SS_WEB_LOCK_UNLOCKED, "1"); } catch (e) {}
  touchWebLockActivity(true);
}
function clearWebSessionUnlocked() {
  try {
    sessionStorage.removeItem(SS_WEB_LOCK_UNLOCKED);
    sessionStorage.removeItem(SS_WEB_LOCK_LAST_ACT);
  } catch (e) {}
  lastWebLockActivityMem = 0;
}
function clearWebLockAll() {
  localStorage.removeItem(LS_WEB_LOCK_CFG);
  clearWebSessionUnlocked();
  const overlay = document.getElementById("webLockScreen");
  if (overlay) { overlay.classList.add("hidden"); overlay.innerHTML = ""; }
  syncWebLockQuickButtons();
  closeFloatingAiPopup();
  syncFloatingAiBubbleVisibility();
}

let webLockAutoTimerBound = false;

function checkWebLockTimeout() {
  if (!isWebLockEffectivelyEnabled() || isWebLockActive()) return;
  const setupEl = document.getElementById("setup");
  if (setupEl && !setupEl.classList.contains("hidden")) return;
  if (isWebSessionExpiredByTimeout()) {
    lockWebNow();
  }
}

function initWebLockAutoTimer() {
  if (webLockAutoTimerBound) return;
  webLockAutoTimerBound = true;
  touchWebLockActivity(true);
  const onActivity = () => {
    if (!isWebLockActive() && isWebSessionUnlocked()) {
      touchWebLockActivity(false);
    }
  };
  ["pointerdown", "keydown", "touchstart", "scroll", "click"].forEach((ev) => {
    document.addEventListener(ev, onActivity, { passive: true, capture: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      checkWebLockTimeout();
    }
  });
  window.addEventListener("focus", checkWebLockTimeout);
  window.addEventListener("pageshow", checkWebLockTimeout);
  setInterval(checkWebLockTimeout, 5000);
}
function isWebLockActive() {
  const el = document.getElementById("webLockScreen");
  return !!(el && !el.classList.contains("hidden"));
}
function syncWebLockQuickButtons() {
  const on = isWebLockEffectivelyEnabled();
  const sideBtn = document.getElementById("sideLockBtn");
  const heroBtn = document.getElementById("heroLockBtn");
  if (sideBtn) sideBtn.classList.toggle("hidden", !on);
  if (heroBtn) heroBtn.classList.toggle("hidden", !on);
}

async function verifyWebLockCredential({ pin = "", secret = "" }) {
  const cfg = loadWebLockConfig();
  if (pin && cfg.pinHash && cfg.pinSalt) {
    const h = await hashWebLockPin(pin, cfg.pinSalt);
    if (safeEqualStr(h, cfg.pinHash)) return true;
  }
  if (secret && hasCloudSecretForLock()) {
    if (safeEqualStr(secret.trim(), String(state.secret).trim())) return true;
  }
  return false;
}

let webLockCleanup = null;

function showWebLockScreen({ onUnlocked }) {
  if (typeof webLockCleanup === "function") {
    try { webLockCleanup(); } catch (e) {}
    webLockCleanup = null;
  }
  if (sheetOpen) closeSheet();
  const appEl = document.getElementById("app");
  const setupEl = document.getElementById("setup");
  const overlay = document.getElementById("webLockScreen");
  if (appEl) appEl.classList.add("hidden");
  if (setupEl) setupEl.classList.add("hidden");
  if (!overlay) {
    markWebSessionUnlocked();
    if (onUnlocked) onUnlocked();
    return;
  }

  const cfg = loadWebLockConfig();
  const canPin = !!(cfg.pinHash && cfg.pinSalt) && (cfg.mode === "pin" || cfg.mode === "both");
  const canSecret = hasCloudSecretForLock() && (cfg.mode === "secret" || cfg.mode === "both" || cfg.mode === "pin");
  let activeMethod = canPin ? "pin" : "secret";
  let pinBuf = "";
  let errText = "";
  let busy = false;
  let cooldownTimer = null;

  const remainingCooldownSec = () => {
    const cur = loadWebLockConfig();
    return Math.max(0, Math.ceil((cur.lockUntil - Date.now()) / 1000));
  };

  const cleanup = () => {
    if (cooldownTimer) { clearInterval(cooldownTimer); cooldownTimer = null; }
    document.removeEventListener("keydown", onKeyDown, true);
    webLockCleanup = null;
  };

  const unlockSuccess = () => {
    const cur = loadWebLockConfig();
    if (cur.failCount || cur.lockUntil) {
      saveWebLockConfig({ ...cur, failCount: 0, lockUntil: 0 });
    }
    cleanup();
    markWebSessionUnlocked();
    overlay.classList.add("hidden");
    overlay.innerHTML = "";
    if (onUnlocked) onUnlocked();
  };

  const registerFailure = (msg) => {
    const cur = loadWebLockConfig();
    const nextFails = (cur.failCount || 0) + 1;
    let lockUntil = cur.lockUntil || 0;
    if (nextFails >= WEB_LOCK_MAX_FAILS) {
      lockUntil = Date.now() + WEB_LOCK_COOLDOWN_MS;
      saveWebLockConfig({ ...cur, failCount: 0, lockUntil });
      errText = `Terlalu banyak percobaan salah. Tunggu ${Math.ceil(WEB_LOCK_COOLDOWN_MS / 1000)} detik.`;
    } else {
      saveWebLockConfig({ ...cur, failCount: nextFails });
      errText = `${msg} (${WEB_LOCK_MAX_FAILS - nextFails} percobaan tersisa)`;
    }
    pinBuf = "";
    renderLock(true);
    startCooldownTickerIfNeeded();
  };

  const startCooldownTickerIfNeeded = () => {
    if (cooldownTimer) clearInterval(cooldownTimer);
    if (remainingCooldownSec() > 0) {
      cooldownTimer = setInterval(() => {
        const rem = remainingCooldownSec();
        if (rem <= 0) {
          clearInterval(cooldownTimer);
          cooldownTimer = null;
          errText = "";
          renderLock(false);
        } else {
          const errEl = overlay.querySelector("#webLockErr");
          if (errEl) errEl.textContent = `Tunggu ${rem} detik sebelum mencoba lagi.`;
        }
      }, 1000);
    }
  };

  const submitPin = async () => {
    if (busy || pinBuf.length < 6) return;
    const rem = remainingCooldownSec();
    if (rem > 0) { errText = `Tunggu ${rem} detik sebelum mencoba lagi.`; renderLock(true); return; }
    busy = true;
    const ok = await verifyWebLockCredential({ pin: pinBuf });
    busy = false;
    if (ok) unlockSuccess();
    else registerFailure("PIN salah");
  };

  const submitSecret = async (val) => {
    if (busy) return;
    const rem = remainingCooldownSec();
    if (rem > 0) { errText = `Tunggu ${rem} detik sebelum mencoba lagi.`; renderLock(false); return; }
    const s = String(val || "").trim();
    if (!s) { errText = "Masukkan Secret terlebih dahulu."; renderLock(false); return; }
    busy = true;
    const ok = await verifyWebLockCredential({ secret: s });
    busy = false;
    if (ok) unlockSuccess();
    else registerFailure("Secret tidak cocok");
  };

  const pushDigit = (d) => {
    if (busy || activeMethod !== "pin" || remainingCooldownSec() > 0) return;
    if (pinBuf.length >= 6) return;
    pinBuf += String(d);
    errText = "";
    renderLock(false);
    if (pinBuf.length === 6) {
      setTimeout(() => submitPin(), 90);
    }
  };

  const backspaceDigit = () => {
    if (busy || activeMethod !== "pin" || !pinBuf) return;
    pinBuf = pinBuf.slice(0, -1);
    errText = "";
    renderLock(false);
  };

  const onKeyDown = (e) => {
    if (!isWebLockActive()) return;
    if (activeMethod === "pin") {
      if (e.key >= "0" && e.key <= "9") { e.preventDefault(); pushDigit(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); backspaceDigit(); }
      else if (e.key === "Escape") { e.preventDefault(); pinBuf = ""; renderLock(false); }
    }
  };

  const renderLock = (shakeDots) => {
    const rem = remainingCooldownSec();
    const lockedOut = rem > 0;
    const displayErr = lockedOut ? `Tunggu ${rem} detik sebelum mencoba lagi.` : errText;
    const showModeSwitch = canPin && canSecret && cfg.mode === "both";

    overlay.innerHTML = `
      <div class="weblock-card">
        <div class="weblock-badge" aria-hidden="true">
          <svg class="ico"><use href="#i-lock"/></svg>
        </div>
        <h2 class="weblock-title" id="webLockTitle">Catalyst Terkunci</h2>
        <p class="weblock-sub">
          ${activeMethod === "pin"
            ? "Masukkan PIN 6 digit untuk membuka dashboard keuanganmu."
            : "Masukkan Secret Apps Script kamu untuk membuka dashboard."}
        </p>

        ${showModeSwitch ? `
          <div class="seg seg-full weblock-mode-seg">
            <button type="button" class="seg-btn ${activeMethod === "pin" ? "active" : ""}" data-wl-mode="pin">🔢 PIN 6 Digit</button>
            <button type="button" class="seg-btn ${activeMethod === "secret" ? "active" : ""}" data-wl-mode="secret">🔑 Secret</button>
          </div>` : ""}

        ${activeMethod === "pin" ? `
          <div class="weblock-dots ${shakeDots ? "shake" : ""}" aria-label="PIN ${pinBuf.length} dari 6 digit">
            ${[0, 1, 2, 3, 4, 5].map((i) => {
              const filled = i < pinBuf.length;
              const isCur = i === pinBuf.length && !lockedOut;
              return `<span class="weblock-dot ${filled ? "filled" : ""} ${isCur ? "active" : ""} ${shakeDots ? "error" : ""}"></span>`;
            }).join("")}
          </div>
          <div class="weblock-err" id="webLockErr" role="alert">${esc(displayErr)}</div>
          <div class="weblock-keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `
              <button type="button" class="weblock-key" data-wl-digit="${n}" ${lockedOut ? "disabled" : ""}>${n}</button>
            `).join("")}
            <button type="button" class="weblock-key key-fn" data-wl-clear ${lockedOut ? "disabled" : ""}>Reset</button>
            <button type="button" class="weblock-key" data-wl-digit="0" ${lockedOut ? "disabled" : ""}>0</button>
            <button type="button" class="weblock-key key-fn" data-wl-back ${lockedOut ? "disabled" : ""} aria-label="Hapus digit">⌫</button>
          </div>
        ` : `
          <form class="form weblock-secret-form" id="webLockSecretForm" novalidate>
            <label class="field">
              <span class="field-label">Secret Apps Script</span>
              <div class="setup-secret-wrap">
                <input type="password" id="webLockSecretInp" placeholder="Masukkan secret kamu" autocomplete="off" ${lockedOut ? "disabled" : ""} />
                <button type="button" class="setup-eye-btn" id="webLockSecretEye" aria-label="Tampilkan secret">👁️</button>
              </div>
            </label>
            <div class="weblock-err" id="webLockErr" role="alert">${esc(displayErr)}</div>
            <button type="submit" class="btn btn-primary btn-block" ${lockedOut ? "disabled" : ""}>🔓 Buka Kunci</button>
          </form>
        `}

        <div class="weblock-foot">
          ${activeMethod === "pin" && canSecret && cfg.mode === "pin" ? `
            <button type="button" class="link-btn-plain" id="webLockSwitchSecretBtn">Lupa PIN? Buka pakai Secret →</button>
          ` : ""}
          ${activeMethod === "secret" && canPin && cfg.mode === "pin" ? `
            <button type="button" class="link-btn-plain" id="webLockSwitchPinBtn">← Kembali ke PIN 6 Digit</button>
          ` : ""}
          ${!canSecret ? `
            <button type="button" class="link-btn-plain" id="webLockResetLocalBtn" style="color:var(--expense)">Lupa PIN? Keluar &amp; Reset Browser</button>
          ` : ""}
          <span class="weblock-foot-note">
            ${cfg.timeoutSec > 0
              ? `Otomatis terkunci setelah ${esc(webLockTimeoutLabel(cfg.timeoutSec))} tidak aktif atau saat web ditutup`
              : "Otomatis terkunci setiap kali web ditutup &amp; dibuka ulang"}
          </span>
        </div>
      </div>
    `;

    overlay.querySelectorAll("[data-wl-mode]").forEach((b) => b.addEventListener("click", () => {
      activeMethod = b.dataset.wlMode;
      pinBuf = "";
      errText = "";
      renderLock(false);
    }));
    overlay.querySelectorAll("[data-wl-digit]").forEach((b) => b.addEventListener("click", () => {
      pushDigit(b.dataset.wlDigit);
    }));
    const clrBtn = overlay.querySelector("[data-wl-clear]");
    if (clrBtn) clrBtn.addEventListener("click", () => { pinBuf = ""; errText = ""; renderLock(false); });
    const bkBtn = overlay.querySelector("[data-wl-back]");
    if (bkBtn) bkBtn.addEventListener("click", backspaceDigit);

    const secForm = overlay.querySelector("#webLockSecretForm");
    if (secForm) {
      const inp = overlay.querySelector("#webLockSecretInp");
      const eye = overlay.querySelector("#webLockSecretEye");
      if (eye && inp) {
        eye.addEventListener("click", () => {
          const show = inp.type === "password";
          inp.type = show ? "text" : "password";
          eye.textContent = show ? "🙈" : "👁️";
        });
      }
      secForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        submitSecret(inp ? inp.value : "");
      });
      if (inp && !lockedOut) setTimeout(() => inp.focus(), 40);
    }

    const swSec = overlay.querySelector("#webLockSwitchSecretBtn");
    if (swSec) swSec.addEventListener("click", () => { activeMethod = "secret"; pinBuf = ""; errText = ""; renderLock(false); });
    const swPin = overlay.querySelector("#webLockSwitchPinBtn");
    if (swPin) swPin.addEventListener("click", () => { activeMethod = "pin"; pinBuf = ""; errText = ""; renderLock(false); });
    const rstLocal = overlay.querySelector("#webLockResetLocalBtn");
    if (rstLocal) {
      rstLocal.addEventListener("click", async () => {
        const ok = await askConfirm("Reset & hapus semua data lokal di browser ini karena lupa PIN? Pastikan kamu sudah punya backup JSON.");
        if (!ok) return;
        cleanup();
        disconnect();
      });
    }
  };

  overlay.classList.remove("hidden");
  renderLock(false);
  startCooldownTickerIfNeeded();
  document.addEventListener("keydown", onKeyDown, true);
  webLockCleanup = cleanup;
}

function lockWebNow() {
  if (!isWebLockEffectivelyEnabled()) {
    toast("Aktifkan Kunci Masuk Web dulu di Pengaturan.");
    return openWebLockSettingsSheet();
  }
  clearWebSessionUnlocked();
  showWebLockScreen({
    onUnlocked: () => {
      showApp();
      render();
      syncWebLockQuickButtons();
    },
  });
}

function openWebLockSettingsSheet() {
  const hasSecret = hasCloudSecretForLock();
  let cfg = loadWebLockConfig();
  let view = isWebLockEffectivelyEnabled() ? "verify" : "main"; // "verify" | "main" | "set-pin"
  let selectedMode = cfg.mode || "pin";
  if (!hasSecret && selectedMode !== "pin") selectedMode = "pin";
  let selectedTimeout = cfg.timeoutSec !== undefined ? cfg.timeoutSec : 60;

  // State input PIN 2 tahap ("create" -> "confirm") atau "verify"
  let pinStep = "create"; // "create" | "confirm"
  let firstPin = "";
  let pinBuf = "";
  let pinErr = "";
  let verifyUseSecret = cfg.mode === "secret" || !(cfg.pinHash && cfg.pinSalt);

  const draw = (body) => {
    const effectivelyOn = isWebLockEffectivelyEnabled();
    const hasPin = !!(cfg.pinHash && cfg.pinSalt);

    if (view === "verify") {
      body.innerHTML = `
        <div class="form">
          <p style="font-size:13px;color:var(--muted);margin:0 0 10px">
            Verifikasi identitas dulu sebelum mengubah atau menonaktifkan Kunci Masuk Web.
          </p>
          ${hasPin && hasSecret ? `
            <div class="seg seg-full" style="margin-bottom:10px">
              <button type="button" class="seg-btn ${!verifyUseSecret ? "active" : ""}" data-vl-tab="pin">🔢 PIN 6 Digit</button>
              <button type="button" class="seg-btn ${verifyUseSecret ? "active" : ""}" data-vl-tab="secret">🔑 Secret</button>
            </div>` : ""}
          ${!verifyUseSecret ? `
            <div class="weblock-sheet-pin">
              <div style="font-size:12.5px;font-weight:700;color:var(--muted)">Masukkan PIN saat ini</div>
              <div class="weblock-dots">
                ${[0, 1, 2, 3, 4, 5].map((i) => `<span class="weblock-dot ${i < pinBuf.length ? "filled" : ""} ${i === pinBuf.length ? "active" : ""}"></span>`).join("")}
              </div>
              <div class="weblock-err">${esc(pinErr)}</div>
              <div class="weblock-keypad">
                ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="weblock-key" data-sp-digit="${n}">${n}</button>`).join("")}
                <button type="button" class="weblock-key key-fn" data-sp-clear>Reset</button>
                <button type="button" class="weblock-key" data-sp-digit="0">0</button>
                <button type="button" class="weblock-key key-fn" data-sp-back>⌫</button>
              </div>
            </div>
          ` : `
            <form class="form" id="vlSecretForm" novalidate>
              <label class="field">
                <span class="field-label">Secret Apps Script</span>
                <input type="password" id="vlSecretInp" placeholder="Masukkan secret kamu" autocomplete="off" />
              </label>
              <div class="form-error">${esc(pinErr)}</div>
              <button type="submit" class="btn btn-primary btn-block">Verifikasi &amp; Lanjutkan</button>
            </form>
          `}
        </div>`;

      body.querySelectorAll("[data-vl-tab]").forEach((b) => b.addEventListener("click", () => {
        verifyUseSecret = b.dataset.vlTab === "secret";
        pinBuf = ""; pinErr = "";
        draw(body);
      }));
      body.querySelectorAll("[data-sp-digit]").forEach((b) => b.addEventListener("click", async () => {
        if (pinBuf.length >= 6) return;
        pinBuf += b.dataset.spDigit;
        pinErr = "";
        draw(body);
        if (pinBuf.length === 6) {
          const ok = await verifyWebLockCredential({ pin: pinBuf });
          if (ok) { pinBuf = ""; pinErr = ""; view = "main"; draw(body); }
          else { pinBuf = ""; pinErr = "PIN salah. Coba lagi."; draw(body); }
        }
      }));
      const clr = body.querySelector("[data-sp-clear]");
      if (clr) clr.addEventListener("click", () => { pinBuf = ""; pinErr = ""; draw(body); });
      const bk = body.querySelector("[data-sp-back]");
      if (bk) bk.addEventListener("click", () => { pinBuf = pinBuf.slice(0, -1); pinErr = ""; draw(body); });
      const sf = body.querySelector("#vlSecretForm");
      if (sf) {
        sf.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const val = (body.querySelector("#vlSecretInp")?.value || "").trim();
          const ok = await verifyWebLockCredential({ secret: val });
          if (ok) { pinErr = ""; view = "main"; draw(body); }
          else { pinErr = "Secret tidak cocok."; draw(body); }
        });
      }
      return;
    }

    if (view === "set-pin") {
      body.innerHTML = `
        <div class="form">
          <div class="weblock-sheet-pin">
            <div style="font-size:13.5px;font-weight:800;margin-bottom:2px">
              ${pinStep === "create" ? "Buat PIN 6 Digit Baru" : "Konfirmasi PIN 6 Digit"}
            </div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:8px">
              ${pinStep === "create" ? "Ketik angka di keypad atau keyboard PC" : "Masukkan ulang 6 digit yang sama untuk konfirmasi"}
            </div>
            <div class="weblock-dots">
              ${[0, 1, 2, 3, 4, 5].map((i) => `<span class="weblock-dot ${i < pinBuf.length ? "filled" : ""} ${i === pinBuf.length ? "active" : ""}"></span>`).join("")}
            </div>
            <div class="weblock-err">${esc(pinErr)}</div>
            <div class="weblock-keypad">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="weblock-key" data-sp-digit="${n}">${n}</button>`).join("")}
              <button type="button" class="weblock-key key-fn" data-sp-clear>Reset</button>
              <button type="button" class="weblock-key" data-sp-digit="0">0</button>
              <button type="button" class="weblock-key key-fn" data-sp-back>⌫</button>
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" id="spBackMain">← Kembali</button>
          </div>
        </div>`;

      const handleDigit = async (d) => {
        if (pinBuf.length >= 6) return;
        pinBuf += String(d);
        pinErr = "";
        draw(body);
        if (pinBuf.length === 6) {
          if (pinStep === "create") {
            firstPin = pinBuf;
            pinBuf = "";
            pinStep = "confirm";
            setTimeout(() => draw(body), 120);
          } else {
            if (pinBuf !== firstPin) {
              pinErr = "Konfirmasi PIN tidak sama. Ulangi dari awal.";
              firstPin = "";
              pinBuf = "";
              pinStep = "create";
              setTimeout(() => draw(body), 120);
            } else {
              const salt = generateLockSalt();
              const hash = await hashWebLockPin(pinBuf, salt);
              cfg = {
                ...cfg,
                enabled: true,
                mode: selectedMode === "secret" ? "pin" : selectedMode,
                timeoutSec: selectedTimeout,
                pinSalt: salt,
                pinHash: hash,
                failCount: 0,
                lockUntil: 0,
              };
              saveWebLockConfig(cfg);
              markWebSessionUnlocked();
              initWebLockAutoTimer();
              firstPin = "";
              pinBuf = "";
              pinStep = "create";
              view = "main";
              toast("🔐 PIN 6 digit tersimpan & Kunci Web aktif!");
              renderSettings();
              draw(body);
            }
          }
        }
      };

      body.querySelectorAll("[data-sp-digit]").forEach((b) => b.addEventListener("click", () => handleDigit(b.dataset.spDigit)));
      const clr = body.querySelector("[data-sp-clear]");
      if (clr) clr.addEventListener("click", () => { pinBuf = ""; pinErr = ""; draw(body); });
      const bk = body.querySelector("[data-sp-back]");
      if (bk) bk.addEventListener("click", () => { pinBuf = pinBuf.slice(0, -1); pinErr = ""; draw(body); });
      body.querySelector("#spBackMain").addEventListener("click", () => {
        firstPin = ""; pinBuf = ""; pinErr = ""; pinStep = "create"; view = "main"; draw(body);
      });
      return;
    }

    // Main settings view
    body.innerHTML = `
      <div class="form">
        <div class="setup-bal-note" style="margin-bottom:12px">
          Saat aktif, setiap kali tab/browser/PWA <b>ditutup lalu dibuka ulang</b>, Catalyst meminta verifikasi <b>PIN 6 Digit</b> atau <b>Secret</b> sebelum saldo ditampilkan.
        </div>

        <label class="field">
          <span class="field-label">Metode Buka Kunci</span>
          <div class="seg seg-full">
            <button type="button" class="seg-btn ${selectedMode === "pin" ? "active" : ""}" data-wl-pick="pin">🔢 PIN 6 Digit</button>
            <button type="button" class="seg-btn ${selectedMode === "secret" ? "active" : ""}" data-wl-pick="secret" ${!hasSecret ? "disabled title='Khusus Mode Cloud (Google Sheet)'" : ""}>🔑 Secret</button>
            <button type="button" class="seg-btn ${selectedMode === "both" ? "active" : ""}" data-wl-pick="both" ${!hasSecret ? "disabled title='Khusus Mode Cloud (Google Sheet)'" : ""}>🛡️ Keduanya</button>
          </div>
          <small style="color:var(--muted);margin-top:4px;display:block">
            ${selectedMode === "pin"
              ? (hasSecret ? "Masuk cepat dengan PIN 6 digit (Secret tetap bisa dipakai jika lupa PIN)." : "Masuk cepat dengan PIN 6 digit (tersimpan terenkripsi SHA-256 di browser ini).")
              : selectedMode === "secret"
                ? "Menggunakan Secret Webhook Apps Script milikmu sebagai kata sandi masuk."
                : "PIN 6 digit sebagai kunci utama + pilihan Secret langsung di layar kunci."}
          </small>
        </label>

        <label class="field">
          <span class="field-label">Kunci Otomatis Setelah Tidak Aktif</span>
          <div class="weblock-timeout-grid">
            ${WEB_LOCK_TIMEOUT_OPTIONS.map((opt) => `
              <button type="button" class="weblock-timeout-pill ${selectedTimeout === opt.sec ? "active" : ""}" data-wl-timeout="${opt.sec}">
                ${esc(opt.label)}
              </button>
            `).join("")}
          </div>
          <small style="color:var(--muted);margin-top:4px;display:block">
            ${selectedTimeout > 0
              ? `Terkunci otomatis bila tidak ada aktivitas / tab ditinggal selama <b>${esc(webLockTimeoutLabel(selectedTimeout))}</b>, serta saat web ditutup.`
              : "Hanya terkunci saat tab/browser ditutup dan dibuka ulang (tanpa batas waktu diam)."}
          </small>
        </label>

        ${selectedMode !== "secret" ? `
          <div class="set-row" style="padding:10px 12px;border:1px solid var(--line);border-radius:14px;margin-bottom:10px">
            <div class="set-text">
              <div class="set-title">PIN 6 Digit</div>
              <div class="set-sub">${hasPin ? "PIN sudah diatur (terenkripsi SHA-256) ✓" : "Belum diatur — buat PIN 6 digit dulu"}</div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="wlSetPinBtn">${hasPin ? "Ubah PIN" : "Buat PIN"}</button>
          </div>
        ` : ""}

        <div class="form-actions" style="flex-wrap:wrap;gap:8px;margin-top:8px">
          ${effectivelyOn ? `
            <button type="button" class="btn btn-danger-soft" id="wlDisableBtn">Nonaktifkan</button>
            <button type="button" class="btn btn-soft" id="wlLockNowBtn">🔒 Kunci Sekarang</button>
          ` : ""}
          <button type="button" class="btn btn-primary" id="wlSaveModeBtn" style="flex:1">
            ${effectivelyOn ? "Simpan Pengaturan" : "Aktifkan Kunci Web"}
          </button>
        </div>
      </div>`;

    body.querySelectorAll("[data-wl-pick]").forEach((b) => b.addEventListener("click", () => {
      if (b.disabled) return;
      selectedMode = b.dataset.wlPick;
      draw(body);
    }));
    body.querySelectorAll("[data-wl-timeout]").forEach((b) => b.addEventListener("click", () => {
      selectedTimeout = Number(b.dataset.wlTimeout) || 0;
      draw(body);
    }));
    const setPinBtn = body.querySelector("#wlSetPinBtn");
    if (setPinBtn) {
      setPinBtn.addEventListener("click", () => {
        pinStep = "create"; firstPin = ""; pinBuf = ""; pinErr = "";
        view = "set-pin";
        draw(body);
      });
    }
    const saveModeBtn = body.querySelector("#wlSaveModeBtn");
    if (saveModeBtn) {
      saveModeBtn.addEventListener("click", () => {
        if ((selectedMode === "pin" || selectedMode === "both") && !(cfg.pinHash && cfg.pinSalt)) {
          pinStep = "create"; firstPin = ""; pinBuf = ""; pinErr = "";
          view = "set-pin";
          draw(body);
          return;
        }
        if (selectedMode === "secret" && !hasSecret) {
          return toast("Mode Secret hanya tersedia jika terhubung ke Google Sheet.", "error");
        }
        cfg = { ...cfg, enabled: true, mode: selectedMode, timeoutSec: selectedTimeout, failCount: 0, lockUntil: 0 };
        saveWebLockConfig(cfg);
        markWebSessionUnlocked();
        initWebLockAutoTimer();
        renderSettings();
        closeSheet();
        toast(`🔐 Kunci Web aktif (${webLockStatusBadge()}) ✓`);
      });
    }
    const disBtn = body.querySelector("#wlDisableBtn");
    if (disBtn) {
      disBtn.addEventListener("click", () => {
        cfg = { ...cfg, enabled: false, failCount: 0, lockUntil: 0 };
        saveWebLockConfig(cfg);
        markWebSessionUnlocked();
        renderSettings();
        closeSheet();
        toast("Kunci Masuk Web dinonaktifkan.");
      });
    }
    const lockBtn = body.querySelector("#wlLockNowBtn");
    if (lockBtn) {
      lockBtn.addEventListener("click", () => {
        closeSheet();
        lockWebNow();
      });
    }
  };

  // Keyboard support untuk keypad PIN di dalam modal pengaturan
  const onSheetKey = (e) => {
    if (!sheetOpen) return;
    if (view !== "set-pin" && !(view === "verify" && !verifyUseSecret)) return;
    const body = document.getElementById("sheetBody");
    if (!body) return;
    if (e.key >= "0" && e.key <= "9") {
      e.preventDefault();
      const btn = body.querySelector(`[data-sp-digit="${e.key}"]`);
      if (btn) btn.click();
    } else if (e.key === "Backspace") {
      e.preventDefault();
      const bk = body.querySelector("[data-sp-back]");
      if (bk) bk.click();
    }
  };
  document.addEventListener("keydown", onSheetKey);
  openSheet("🔐 Kunci Keamanan Web", "<div></div>", (body) => {
    setSheetCleanup(() => document.removeEventListener("keydown", onSheetKey));
    draw(body);
  });
}

// =========================================================================
//  FLOATING AI CHAT BUBBLE (EDGE-SNAP KIRI/KANAN) + FLOATING CHAT DI HOME
// =========================================================================

let floatingAiInited = false;
let floatingAiOpen = false;
let floatingAiSending = false;
let floatingAiMessages = [];
let floatingAiDock = { onRight: true, yFrac: 0.76 };

function loadFloatingAiDock() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_FLOATING_AI_POS) || "null");
    if (raw && typeof raw === "object") {
      floatingAiDock = {
        onRight: raw.onRight !== false,
        yFrac: Math.min(1, Math.max(0, Number(raw.yFrac) || 0.76)),
      };
    }
  } catch (e) {}
  return floatingAiDock;
}

function saveFloatingAiDock(dock) {
  floatingAiDock = dock;
  try { localStorage.setItem(LS_FLOATING_AI_POS, JSON.stringify(dock)); } catch (e) {}
}

function floatingAiBounds() {
  const bubbleSize = 52;
  const edgeMargin = 12;
  const isDesk = window.innerWidth >= 1024;
  const minX = isDesk ? 252 : edgeMargin;
  const maxX = Math.max(minX, window.innerWidth - bubbleSize - edgeMargin);
  const minY = isDesk ? 24 : 78;
  const maxY = Math.max(minY, window.innerHeight - bubbleSize - (isDesk ? 28 : 102));
  return { bubbleSize, minX, maxX, minY, maxY };
}

function applyFloatingAiBubblePos(x, y) {
  const b = document.getElementById("floatingAiBubble");
  if (!b) return;
  b.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
}

function positionFloatingAiBubbleFromDock() {
  const { minX, maxX, minY, maxY } = floatingAiBounds();
  const x = floatingAiDock.onRight ? maxX : minX;
  const y = minY + (maxY - minY) * Math.min(1, Math.max(0, floatingAiDock.yFrac));
  applyFloatingAiBubblePos(x, y);
}

function syncFloatingAiBubbleVisibility() {
  const root = document.getElementById("floatingAiRoot");
  const appEl = document.getElementById("app");
  if (!root) return;
  const show = !!(appEl && !appEl.classList.contains("hidden") && state.page === "home" && !state.businessMode && !isWebLockActive());
  root.classList.toggle("hidden", !show);
  if (!show && floatingAiOpen) closeFloatingAiPopup();
  if (show) positionFloatingAiBubbleFromDock();
}

function closeFloatingAiPopup() {
  floatingAiOpen = false;
  const scrim = document.getElementById("floatingAiScrim");
  const popup = document.getElementById("floatingAiPopup");
  const bubble = document.getElementById("floatingAiBubble");
  if (scrim) scrim.classList.add("hidden");
  if (popup) popup.classList.add("hidden");
  if (bubble) bubble.classList.remove("hidden");
}

function renderFloatingAiPopup() {
  const popup = document.getElementById("floatingAiPopup");
  if (!popup) return;
  const snap = buildAiFinanceSnapshotWeb();
  if (floatingAiMessages.length === 0) {
    floatingAiMessages.push({
      role: "bot",
      text: `Halo! Skor keuanganmu bulan ${monthLabel(snap.ym)} adalah ${snap.score}/100 (${snap.label}). Ada yang ingin dicek?`,
    });
  }
  const quickPrompts = [
    "Pos paling boros?",
    "Budget aman?",
    "Tips hemat bulan ini",
    "Cek kartu & hutang",
  ];
  popup.classList.toggle("dock-right", !!floatingAiDock.onRight);
  popup.classList.toggle("dock-left", !floatingAiDock.onRight);
  popup.innerHTML = `
    <div class="fai-head">
      <div class="fai-head-ico" aria-hidden="true"><svg class="ico"><use href="#i-sparkle"/></svg></div>
      <div class="fai-head-text">
        <div class="fai-head-title">AI Finance Coach</div>
        <span class="fai-head-score">Skor ${snap.score}/100 · ${esc(snap.label)}</span>
      </div>
      <button type="button" class="fai-head-btn" id="faiExpandBtn" title="Buka layar penuh" aria-label="Buka layar penuh">⛶</button>
      <button type="button" class="fai-head-btn" id="faiCloseBtn" title="Tutup" aria-label="Tutup">✕</button>
    </div>
    <div class="fai-prompts">
      ${quickPrompts.map((p) => `<button type="button" class="ai-prompt-chip" data-fai-q="${esc(p)}">${esc(p)}</button>`).join("")}
    </div>
    <div class="fai-msgs" id="faiMsgs">
      ${floatingAiMessages.map((m) => `<div class="ai-msg ${m.role}">${esc(m.text)}</div>`).join("")}
      ${floatingAiSending ? `<div class="ai-msg bot">Menganalisis data keuanganmu...</div>` : ""}
    </div>
    <form class="fai-input" id="faiForm">
      <input type="text" id="faiInp" placeholder="Tanya keuanganmu..." autocomplete="off" ${floatingAiSending ? "disabled" : ""} />
      <button type="submit" class="btn btn-primary btn-sm" ${floatingAiSending ? "disabled" : ""}>Kirim</button>
    </form>
  `;
  const box = popup.querySelector("#faiMsgs");
  if (box) box.scrollTop = box.scrollHeight;

  const ask = async (q) => {
    if (!q || floatingAiSending) return;
    floatingAiMessages.push({ role: "user", text: q });
    floatingAiSending = true;
    renderFloatingAiPopup();
    const freshSnap = buildAiFinanceSnapshotWeb();
    const key = state.geminiKey || loadGeminiKey();
    let reply = "";
    if (key) {
      try {
        const resp = await fetchGeminiGenerateContentWeb(key, {
          contents: [{ parts: [{ text: `Kamu adalah Catalyst AI Finance (bahasa Indonesia, ringkas, praktis, gunakan HANYA data di bawah):\n${freshSnap.promptContext}\n\nPertanyaan: ${q}` }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 600, thinkingConfig: { thinkingBudget: 0 } },
        });
        const data = await resp.json();
        if (resp.ok) reply = (((data.candidates || [])[0] || {}).content || {}).parts?.[0]?.text?.trim() || "";
      } catch (e) { /* lanjut fallback lokal */ }
    }
    if (!reply) {
      reply = `Ringkasan lokal ${monthLabel(freshSnap.ym)}:\n• Total Aset: ${fmtRpRaw(freshSnap.netWorth)}\n• Pemasukan: ${fmtRpRaw(freshSnap.t.income)} | Pengeluaran: ${fmtRpRaw(freshSnap.t.expense)} (Tabungan ${freshSnap.savingsRate.toFixed(1)}%)\n${freshSnap.topCats.length ? `• Pos terbesar: ${freshSnap.topCats.slice(0, 3).map(([k, v]) => `${k} (${fmtRpRaw(v)})`).join(", ")}\n` : ""}${freshSnap.warnings.length ? `• Budget ≥80%: ${freshSnap.warnings.join(", ")}\n` : "• Semua budget aman.\n"}\n💡 Isi Gemini API Key di Pengaturan untuk diskusi bebas dengan AI.`;
    }
    floatingAiSending = false;
    floatingAiMessages.push({ role: "bot", text: reply });
    if (floatingAiOpen) renderFloatingAiPopup();
  };

  popup.querySelector("#faiCloseBtn").addEventListener("click", closeFloatingAiPopup);
  popup.querySelector("#faiExpandBtn").addEventListener("click", () => {
    closeFloatingAiPopup();
    openAiFinanceSheet();
  });
  popup.querySelectorAll("[data-fai-q]").forEach((b) => b.addEventListener("click", () => ask(b.dataset.faiQ)));
  popup.querySelector("#faiForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = popup.querySelector("#faiInp");
    ask((inp.value || "").trim());
  });
}

function openFloatingAiPopup() {
  floatingAiOpen = true;
  const scrim = document.getElementById("floatingAiScrim");
  const popup = document.getElementById("floatingAiPopup");
  const bubble = document.getElementById("floatingAiBubble");
  if (bubble) bubble.classList.add("hidden");
  if (scrim) scrim.classList.remove("hidden");
  if (popup) popup.classList.remove("hidden");
  renderFloatingAiPopup();
}

function initFloatingAiWidget() {
  if (floatingAiInited) {
    syncFloatingAiBubbleVisibility();
    return;
  }
  const bubble = document.getElementById("floatingAiBubble");
  const scrim = document.getElementById("floatingAiScrim");
  if (!bubble) return;
  floatingAiInited = true;
  loadFloatingAiDock();
  positionFloatingAiBubbleFromDock();

  let dragging = false;
  let moved = false;
  let startPtrX = 0, startPtrY = 0;
  let curX = 0, curY = 0;

  bubble.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragging = true;
    moved = false;
    startPtrX = e.clientX;
    startPtrY = e.clientY;
    const { minX, maxX, minY, maxY } = floatingAiBounds();
    curX = floatingAiDock.onRight ? maxX : minX;
    curY = minY + (maxY - minY) * floatingAiDock.yFrac;
    bubble.classList.add("dragging");
    if (bubble.setPointerCapture) bubble.setPointerCapture(e.pointerId);
  });

  bubble.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startPtrX;
    const dy = e.clientY - startPtrY;
    if (!moved && Math.hypot(dx, dy) > 6) moved = true;
    if (!moved) return;
    const { minX, maxX, minY, maxY } = floatingAiBounds();
    const nx = Math.min(maxX, Math.max(minX, curX + dx));
    const ny = Math.min(maxY, Math.max(minY, curY + dy));
    applyFloatingAiBubblePos(nx, ny);
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    bubble.classList.remove("dragging");
    if (bubble.releasePointerCapture) {
      try { bubble.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    if (!moved) {
      openFloatingAiPopup();
      return;
    }
    const { bubbleSize, minX, maxX, minY, maxY } = floatingAiBounds();
    const finalX = Math.min(maxX, Math.max(minX, curX + (e.clientX - startPtrX)));
    const finalY = Math.min(maxY, Math.max(minY, curY + (e.clientY - startPtrY)));
    const midX = (minX + maxX + bubbleSize) / 2;
    const onRight = (finalX + bubbleSize / 2) >= midX;
    const yFrac = maxY > minY ? (finalY - minY) / (maxY - minY) : 0.76;
    saveFloatingAiDock({ onRight, yFrac: Math.min(1, Math.max(0, yFrac)) });
    positionFloatingAiBubbleFromDock();
  };

  bubble.addEventListener("pointerup", endDrag);
  bubble.addEventListener("pointercancel", endDrag);
  if (scrim) scrim.addEventListener("click", closeFloatingAiPopup);
  window.addEventListener("resize", () => {
    if (!dragging) positionFloatingAiBubbleFromDock();
  });
  syncFloatingAiBubbleVisibility();
}
