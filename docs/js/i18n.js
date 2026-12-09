// ============================================================
//  i18n core — EN / 简体中文
//  UI strings: ./i18n/en.js, ./i18n/zh-CN.js (separate locale files)
//  Stored-data display mapping: /api/i18n/names (server vocabulary).
//  Switching language NEVER mutates stored data — display layer only.
// ============================================================

import en from './i18n/en.js';
import zhCN from './i18n/zh-CN.js';

const LOCALES = { en, 'zh-CN': zhCN };
const LS_LANG = 'kitchen.lang';
const LS_VOICE = 'kitchen.voiceLang';
const LOCALE_ID = { en: 'en-US', 'zh-CN': 'zh-CN' };

let lang = 'en'; // default language: English
let names = null;          // response of GET /api/i18n/names
let ingLookup = null;      // lowercase surface form -> canonical CN
const listeners = [];

function safeLSGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeLSSet(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }

export function normLang(l) { return l === 'zh-CN' || l === 'zh' ? 'zh-CN' : 'en'; }
export const getLang = () => lang;

// ---------- t() ----------
function lookup(dict, parts) {
  let cur = dict;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return typeof cur === 'string' ? cur : undefined;
}

/** Translate a UI key. t('today.generate', {n: 3}). Falls back to en, then the key itself. */
export function t(key, params = {}) {
  const parts = String(key).split('.');
  let s = lookup(LOCALES[lang], parts);
  if (s === undefined) s = lookup(en, parts);
  if (s === undefined) return key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
}

// ---------- language switching ----------
function applyChrome() {
  document.documentElement.lang = lang;
  document.title = t('app.title');
  const brand = document.querySelector('#brand-home');
  if (brand) brand.innerHTML = `🍳 <span>${t('app.brand')}</span>`;
  for (const a of document.querySelectorAll('.bottomnav a[data-route]')) {
    const label = a.querySelector('.nav-label');
    if (label) label.textContent = t(`app.nav.${a.dataset.route}`);
  }
  for (const b of document.querySelectorAll('#lang-switch button[data-lang]')) {
    b.classList.toggle('on', b.dataset.lang === lang);
  }
}

/**
 * Switch the UI language instantly (no reload): persists, updates
 * <html lang>, title, brand, nav, switcher state, then re-renders views.
 */
export function setLang(l) {
  const nl = normLang(l);
  const changed = nl !== lang;
  lang = nl;
  safeLSSet(LS_LANG, nl);
  applyChrome();
  if (changed) {
    for (const fn of listeners) { try { fn(); } catch (e) { console.error('[i18n]', e); } }
  }
}

export function onLangChange(fn) { listeners.push(fn); }

/** Initialize: restore persisted preference (default en) and apply chrome. */
export function initLang() {
  lang = normLang(safeLSGet(LS_LANG) || 'en');
  applyChrome();
  return lang;
}

// ---------- voice language (independent of UI language) ----------
// 'auto' (mixed 中/EN) | 'zh-CN' | 'en-US'. Maps to the Web Speech API locale.
export function getVoiceLang() { return safeLSGet(LS_VOICE) || 'auto'; }
export function setVoiceLang(v) { safeLSSet(LS_VOICE, v); }
export function srLang() {
  const v = getVoiceLang();
  if (v === 'en-US') return 'en-US';
  if (v === 'zh-CN') return 'zh-CN';
  return 'zh-CN'; // 'auto': Mandarin base handles mixed 中/EN speech well on Chrome
}

// ---------- stored-value display mapping ----------
/** Fetch /api/i18n/names once. All display mapping goes through this table. */
export function loadNames() {
  if (names) return Promise.resolve(names);
  return fetch('/api/i18n/names')
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((n) => {
      names = n;
      ingLookup = {};
      for (const [cn, v] of Object.entries(n.ing || {})) {
        ingLookup[cn] = cn;
        if (v && v.en) ingLookup[String(v.en).toLowerCase()] = cn;
      }
      for (const [alias, cn] of Object.entries(n.ingAlias || {})) ingLookup[alias] = cn;
      return names;
    });
}

function stripParens(s) { return String(s || '').replace(/（[^）]*）|\([^)]*\)/g, '').trim(); }

function canonicalOf(name) {
  if (!ingLookup) return null;
  const s = stripParens(name);
  if (!s) return null;
  return ingLookup[s.toLowerCase()] || ingLookup[s] || null;
}

/** Display an ingredient name in the current UI language.
 *  Known ingredients map to their localized canonical name; unknown
 *  (user-typed) names are shown as stored. Aliases preserved in the DB. */
export function ingName(name) {
  if (!name) return name;
  const canon = canonicalOf(name);
  if (!canon) return name;
  if (lang === 'en') {
    const v = names?.ing?.[canon];
    return v && v.en ? v.en : name;
  }
  return canon;
}

/** Display a recipe name in the current UI language (dictionary mapping). */
export function recipeName(name) {
  if (!name) return name;
  if (lang === 'en' && names?.recipe?.[name]) return names.recipe[name];
  return name;
}

/** English one-liner for builtin recipe descriptions (display layer only). */
export function recipeDesc(desc, name) {
  if (lang === 'en' && names?.recipeDesc?.[name]) return names.recipeDesc[name];
  return desc;
}

/** Generic vocabulary map (storages / difficulties / moods / tags / units / categories). */
export function vocab(mapName, value) {
  if (value == null || value === '') return value;
  const v = (names && names[mapName]) || null;
  const e = v && v[value];
  if (!e) return value;
  return lang === 'en' ? (e.en || value) : value;
}
export const storageLabel = (v) => vocab('storages', v);
export const diffLabel = (v) => vocab('difficulties', v);
export const moodLabel = (v) => vocab('moods', v);
export const tagLabel = (v) => vocab('tags', v);
export const catLabel = (v) => vocab('categories', v);
export const unitLabel = (v) => vocab('units', v);

// ---------- quantity / unit localization ----------
// approx_text is stored as Chinese ("约500克", "一小把", "半根"). For the EN
// UI we localize the display only; the stored string is never rewritten.
const CN_PHRASES = {
  '一小把': 'a small handful', '一大把': 'a large handful',
  '一小撮': 'a small pinch', '一大撮': 'a large pinch',
  '一小勺': 'a small spoon', '一大勺': 'a large spoon',
  '少许': 'a little', '适量': 'to taste', '一点': 'a bit', '一些': 'some',
  '几块': 'a few pieces', '几根': 'a few stalks', '几片': 'a few slices',
  '几颗': 'a few', '几瓣': 'a few cloves', '两把': 'two handfuls', '三把': 'three handfuls',
  '半根': 'half a stalk', '半颗': 'half a piece', '半只': 'half a piece',
  '半节': 'half a piece', '半个': 'half a piece',
  '几个': 'a few',
};

export function locApprox(text) {
  if (lang !== 'en') return text;
  let s = String(text || '');
  for (const [cn, en2] of Object.entries(CN_PHRASES)) s = s.split(cn).join(en2);
  s = s.replace(/^约/, 'about ');
  const units = Object.keys((names && names.units) || {}).sort((a, b) => b.length - a.length);
  for (const u of units) s = s.split(u).join(` ${names.units[u].en}`);
  return s.replace(/\s+/g, ' ').trim();
}

/** Localized display of a stored inventory item's quantity. */
export function fmtQty(i) {
  if (i.approx_text) return locApprox(i.approx_text);
  if (i.quantity != null) {
    const u = i.unit ? unitLabel(i.unit) : '';
    return `${i.quantity}${u ? ' ' + u : ''}`;
  }
  return t('fridge.qtyNa');
}

// ---------- locale-aware dates (Intl) ----------
export function fmtDate(s) {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const loc = LOCALE_ID[lang];
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `${t('date.today')} ${new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit' }).format(d)}`;
  }
  if (d.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat(loc, { month: 'short', day: 'numeric' }).format(d);
  }
  return new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'short', day: 'numeric' }).format(d);
}

export { LOCALE_ID };
