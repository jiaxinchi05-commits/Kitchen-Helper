// ============================================================
//  static-api.mjs — GitHub Pages adapter (no server needed)
//
//  The regular app (public/) talks to the Node server at /api/*.
//  This file runs instead of that server:
//
//   • All data lives in localStorage under one key — per browser,
//     per site. No two visitors share anything; nothing leaves
//     this device.
//   • window.fetch is patched: any request whose path starts with
//     /api/ is answered locally. Everything else is passed to the
//     real fetch untouched (there is nothing else to fetch).
//   • The "AI" is the same rule engine the Node server uses in
//     offline mode (js/engine/*, copied from server/ai/). There is
//     no LLM and no API key in client code — by design.
//   • URL import is disabled (no server to fetch pages). Text
//     import, recommendations, freshness, shopping, audit, My
//     Taste and voice input all work as in offline mode.
//
//  On first visit this seeds the 39 built-in recipes plus 8
//  harmless sample ingredients (same list as the shared demo).
//  Seeding only happens when no saved data exists yet.
// ============================================================

import { BUILTIN_RECIPES } from './engine/recipes-builtin.js';
import {
  LANGS, normLang, st,
  ING_NAMES, ING_EN_EXTRA, RECIPE_EN, RECIPE_DESC_EN,
  UNITS, TAGS, MOODS, CATEGORIES, STORAGES, DIFFICULTIES,
  ingDisplay, recipeDisplay,
} from './engine/bilingual.js';
import {
  canonicalName, parseIngredients, recommend,
  extractRecipeFromText, parsePreference, classifyAction,
} from './engine/fallback.js';
import { assessFreshness } from './engine/freshness.js';
import { runAudit } from './engine/audit.js';
import { buildShopping } from './engine/shopping.js';

// ---------- tiny helpers ----------
const now = () => new Date().toISOString();
const clone = (x) => JSON.parse(JSON.stringify(x));

class ApiError extends Error {
  constructor(code, body) { super(); this.code = code; this.body = body; }
}
const httpError = (code, obj) => { throw new ApiError(code, obj); };

// ---------- localStorage-backed store (mirrors server/db.js) ----------
const LS_KEY = 'kitchen.static.v1';

// 8 sample ingredients — identical to the shared demo's list.
const SAMPLE_INGREDIENTS = [
  { name: '鸡蛋', category: '蛋类', quantity: 6, unit: '个', storage: 'fridge' },
  { name: '番茄', category: '蔬菜', quantity: 3, unit: '个', storage: 'fridge' },
  { name: '葱', category: '蔬菜', approx_text: '一小把', storage: 'fridge' },
  { name: '油菜', aliases: ['上海青'], category: '蔬菜', approx_text: '两把', storage: 'fridge' },
  { name: '香菇', category: '菌菇', quantity: 500, unit: '克', storage: 'fridge' },
  { name: '山药', category: '蔬菜', quantity: 2, unit: '节', storage: 'fridge' },
  { name: '排骨', category: '肉类', quantity: 1, unit: '根', storage: 'freezer' },
  { name: '大米', category: '主食', quantity: 1, unit: '袋', storage: 'pantry' },
];

let store = null;

function seedStore() {
  const s = {
    ingredients: [], recipes: [], collection: [], feedback: [], preferences: [],
    seq: { ingredient: 0, recipe: 0, feedback: 0, preference: 0 },
  };
  const t = now(); // one timestamp for all seeded rows → stable sort by id
  for (const r of BUILTIN_RECIPES) {
    s.seq.recipe += 1;
    s.recipes.push({
      id: s.seq.recipe,
      name: r.name,
      description: r.description || null,
      image_emoji: r.image_emoji || '🍽️',
      image_url: null,
      source_url: null,
      origin: 'builtin',
      ingredients: r.ingredients || [],
      steps: r.steps || [],
      prep_time: r.prep_time || 0,
      cook_time: r.cook_time || 0,
      difficulty: r.difficulty || '简单',
      tags: r.tags || [],
      tips: r.tips || null,
      substitutions: r.substitutions || null,
      translations: {},
      created_at: t,
    });
  }
  for (const it of SAMPLE_INGREDIENTS) {
    s.seq.ingredient += 1;
    s.ingredients.push({
      id: s.seq.ingredient,
      name: it.name,
      aliases: it.aliases || [],
      category: it.category || null,
      quantity: it.quantity ?? null,
      unit: it.unit || null,
      approx_text: it.approx_text || null,
      storage: it.storage || 'fridge',
      expiry_text: it.expiry_text || null,
      created_at: t,
    });
  }
  return s;
}

function loadStore() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.recipes) && Array.isArray(s.ingredients) && s.seq) {
        store = s;
        return;
      }
    }
  } catch (e) {
    console.warn('[static-api] saved data unreadable, reseeding', e);
  }
  store = seedStore();
  persist();
}

function persist() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(store));
  } catch (e) {
    console.warn('[static-api] could not save to localStorage', e);
  }
}

// sorted helpers (same order as the SQL: created_at DESC, id DESC)
const byCreatedDesc = (rows) => rows.sort((a, b) =>
  b.created_at > a.created_at ? 1 : b.created_at < a.created_at ? -1 : b.id - a.id);

// ---------- ingredients ----------
function listIngredients() { return byCreatedDesc(store.ingredients.map(clone)); }
function getIngredientRow(id) { return store.ingredients.find(x => x.id === Number(id)) || null; }
function insertIngredient(item) {
  store.seq.ingredient += 1;
  const row = {
    id: store.seq.ingredient,
    name: item.name,
    aliases: item.aliases || [],
    category: item.category || null,
    quantity: item.quantity ?? null,
    unit: item.unit || null,
    approx_text: item.approx_text || null,
    storage: item.storage || 'fridge',
    expiry_text: item.expiry_text || null,
    created_at: now(),
  };
  store.ingredients.push(row);
  persist();
  return clone(row);
}
function updateIngredient(id, patch) {
  const row = getIngredientRow(id);
  if (!row) return null;
  Object.assign(row, patch, { id: row.id });
  persist();
  return clone(row);
}
function deleteIngredient(id) {
  store.ingredients = store.ingredients.filter(x => x.id !== Number(id));
  persist();
}

// ---------- recipes ----------
function listRecipes() { return byCreatedDesc(store.recipes.map(clone)); }
function getRecipeRow(id) { return store.recipes.find(x => x.id === Number(id)) || null; }
function findRecipeByName(name) {
  const row = store.recipes.find(x => x.name === name) || null;
  return row ? clone(row) : null;
}
function insertRecipe(recipe) {
  store.seq.recipe += 1;
  const row = {
    id: store.seq.recipe,
    name: recipe.name,
    description: recipe.description || null,
    image_emoji: recipe.image_emoji || '🍽️',
    image_url: recipe.image_url || null,
    source_url: recipe.source_url || null,
    origin: recipe.origin || 'user',
    ingredients: recipe.ingredients || [],
    steps: recipe.steps || [],
    prep_time: recipe.prep_time || 0,
    cook_time: recipe.cook_time || 0,
    difficulty: recipe.difficulty || '简单',
    tags: recipe.tags || [],
    tips: recipe.tips || null,
    substitutions: recipe.substitutions || null,
    translations: recipe.translations || {},
    created_at: now(),
  };
  store.recipes.push(row);
  persist();
  return clone(row);
}
function updateRecipe(id, patch) {
  const row = getRecipeRow(id);
  if (!row) return null;
  Object.assign(row, patch, { id: row.id });
  row.translations = row.translations || {};
  persist();
  return clone(row);
}
function deleteRecipe(id) {
  const nid = Number(id);
  store.recipes = store.recipes.filter(x => x.id !== nid);
  store.collection = store.collection.filter(c => c.recipe_id !== nid); // ON DELETE CASCADE
  for (const f of store.feedback) if (f.recipe_id === nid) f.recipe_id = null; // ON DELETE SET NULL
  persist();
}
function upsertRecipe(recipe) {
  const existing = findRecipeByName(recipe.name);
  if (existing) {
    if (recipe.origin === 'ai' && existing.origin !== 'builtin') {
      return updateRecipe(existing.id, { ...recipe, origin: existing.origin === 'ai' ? 'ai' : existing.origin });
    }
    return existing;
  }
  return insertRecipe(recipe);
}

// ---------- collection ----------
function listCollection() {
  return store.collection.map(clone).sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
}
function getCollectionRow(recipeId) {
  return store.collection.find(c => c.recipe_id === Number(recipeId)) || null;
}
function getCollectionStatus(recipeId) {
  const row = getCollectionRow(recipeId);
  return row ? clone(row) : null;
}
function setCollection(recipeId, patch) {
  const id = Number(recipeId);
  const cur = getCollectionRow(id);
  const status = patch.status !== undefined ? patch.status : (cur ? cur.status : 'favorite');
  const times_cooked = patch.times_cooked ?? (cur ? cur.times_cooked : 0);
  const last_cooked_at = patch.last_cooked_at ?? (cur ? cur.last_cooked_at : null);
  if (status === 'none') {
    store.collection = store.collection.filter(c => c.recipe_id !== id);
    persist();
    return null;
  }
  const ts = now();
  if (cur) {
    cur.status = status; cur.times_cooked = times_cooked;
    cur.last_cooked_at = last_cooked_at; cur.updated_at = ts;
  } else {
    store.collection.push({ recipe_id: id, status, times_cooked, last_cooked_at, created_at: ts, updated_at: ts });
  }
  persist();
  return clone(getCollectionRow(id));
}
function deleteCollectionByRecipeId(recipeId) {
  store.collection = store.collection.filter(c => c.recipe_id !== Number(recipeId));
  persist();
}

// ---------- feedback ----------
function listFeedback(limit = 50) {
  return byCreatedDesc(store.feedback.map(clone)).slice(0, limit);
}
function addFeedback({ recipeId, recipeName, type, note }) {
  store.seq.feedback += 1;
  const row = {
    id: store.seq.feedback,
    recipe_id: recipeId ?? null,
    recipe_name: recipeName || null,
    type,
    note: note || null,
    created_at: now(),
  };
  store.feedback.push(row);
  persist();
  return clone(row);
}
function dislikedRecipeNames() {
  const out = new Set();
  for (const f of store.feedback) {
    if (f.type !== 'dislike') continue;
    const name = f.recipe_name
      || (f.recipe_id != null ? store.recipes.find(r => r.id === f.recipe_id)?.name : null);
    if (name) out.add(name);
  }
  return out;
}

// ---------- preferences ----------
function listPreferences() { return byCreatedDesc(store.preferences.map(clone)); }
function insertPreference(p) {
  store.seq.preference += 1;
  const row = {
    id: store.seq.preference,
    kind: p.kind,
    content: p.content,
    tags: p.tags || [],
    source: p.source || 'explicit',
    created_at: now(),
  };
  store.preferences.push(row);
  persist();
  return clone(row);
}
function updatePreference(id, patch) {
  const row = store.preferences.find(x => x.id === Number(id)) || null;
  if (!row) return null;
  Object.assign(row, patch, { id: row.id });
  row.tags = row.tags || [];
  persist();
  return clone(row);
}
function deletePreference(id) {
  store.preferences = store.preferences.filter(p => p.id !== Number(id));
  persist();
}

// ---------- shared logic (mirrors server/index.js) ----------
function mergeItems(items) {
  const existing = listIngredients();
  const merged = [];
  for (const it of items) {
    if (!it || !it.name) continue;
    const canon = canonicalName(it.name);
    const dup = existing.find(e => canonicalName(e.name) === canon || (e.aliases || []).some(a => canonicalName(a) === canon));
    if (dup) {
      const patch = {
        approx_text: it.approx_text || dup.approx_text,
        storage: it.storage || dup.storage,
        expiry_text: it.expiry_text || dup.expiry_text,
        category: it.category || dup.category,
      };
      if (it.quantity != null && dup.quantity != null && it.unit && dup.unit && it.unit === dup.unit) {
        patch.quantity = it.quantity + dup.quantity;
        patch.unit = it.unit;
      } else if (it.quantity != null) {
        patch.quantity = it.quantity;
        patch.unit = it.unit || dup.unit;
      }
      updateIngredient(dup.id, patch);
      merged.push({ action: 'merged', item: { ...dup, ...patch } });
    } else {
      const created = insertIngredient(it);
      existing.push(created);
      merged.push({ action: 'added', item: created });
    }
  }
  return merged;
}

function computeInferred(recipes, collection, feedback, lang) {
  const tagCount = new Map();
  const bump = (tag, key) => {
    if (!tag) return;
    const e = tagCount.get(tag) || { likes: 0, cooked: 0 };
    e[key] += 1;
    tagCount.set(tag, e);
  };
  for (const f of feedback) {
    if (f.type !== 'like' && f.type !== 'cooked') continue;
    const r = recipes.find(x => x.id === f.recipe_id || x.name === f.recipe_name);
    if (!r) continue;
    for (const t of r.tags || []) bump(t, f.type === 'like' ? 'likes' : 'cooked');
  }
  for (const c of collection) {
    const r = recipes.find(x => x.id === c.recipe_id);
    if (!r) continue;
    for (let i = 0; i < (c.times_cooked || 0); i++) for (const t of r.tags || []) bump(t, 'cooked');
    if (c.status === 'favorite') for (const t of r.tags || []) bump(t, 'likes');
  }
  const out = [];
  for (const [tag, { likes, cooked }] of tagCount) {
    if (likes >= 2) out.push({ kind: 'inferred_style', content: st(lang, 'infer.like', { tag, n: likes }), tags: [tag], source: 'inferred', evidence: st(lang, 'infer.evidence.likes', { n: likes }) });
    if (cooked >= 2) out.push({ kind: 'inferred_style', content: st(lang, 'infer.cooked', { tag, n: cooked }), tags: [tag], source: 'inferred', evidence: st(lang, 'infer.evidence.cooked', { n: cooked }) });
  }
  return out;
}

function assembleState(lang) {
  const inventory = listIngredients();
  const recipes = listRecipes();
  const collection = new Map(listCollection().map(c => [c.recipe_id, c]));
  const preferences = listPreferences();
  const inferred = computeInferred(recipes, listCollection(), listFeedback(), lang);
  return {
    meta: {
      lang,
      langs: LANGS,
      demo: true, // static demo notice (banner) is always on here
      ai_source: 'fallback',
      llm_model: null,
      time: now(),
    },
    inventory,
    recipes: recipes.map(r => ({ ...r, _collection: collection.get(r.id) || null })),
    preferences,
    inferred,
    feedback: listFeedback(30),
  };
}

// offline (dict-only) translation — same as the server without an LLM key
function translateRecipeOffline(r, target) {
  const dictName = RECIPE_EN[r.name] || null;
  const dictIngs = (r.ingredients || []).map(i => {
    const canon = canonicalName(i.name);
    const en = ingDisplay(canon, target);
    return { ...i, name: en || i.name };
  });
  return {
    target,
    name: dictName,
    description: null,
    ingredients: dictIngs,
    steps: null,
    tips: null,
    partial: true,
    source: 'fallback',
  };
}

function dishTagsFromName(name) {
  const tags = [];
  if (/汤/.test(name)) tags.push('汤');
  if (/粥/.test(name)) tags.push('粥');
  if (/辣/.test(name)) tags.push('辣');
  if (/蒸/.test(name)) tags.push('蒸');
  if (/炒/.test(name)) tags.push('炒');
  if (/面|饭/.test(name)) tags.push('主食');
  return tags;
}

function sanitizeRecipeInput(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 40).map(i => ({
    name: String(i?.name || '').slice(0, 20),
    amount: String(i?.amount || '').slice(0, 30),
    essential: i?.essential !== false,
  })).filter(i => i.name);
}

// ---------- routes (same shapes as server/index.js) ----------
const routes = {
  'GET /api/health': (lang) => ({ ok: true, ai_source: 'fallback', model: null }),

  'GET /api/state': (lang) => assembleState(lang),

  'GET /api/i18n/names': (lang) => {
    const ingAlias = {};
    for (const [cn, m] of Object.entries(ING_NAMES)) ingAlias[String(m.en).toLowerCase()] = cn;
    for (const [cn, aliases] of Object.entries(ING_EN_EXTRA)) for (const a of aliases) ingAlias[a.toLowerCase()] = cn;
    return {
      ing: ING_NAMES, ingAlias, recipe: RECIPE_EN, recipeDesc: RECIPE_DESC_EN,
      units: UNITS, tags: TAGS, moods: MOODS, categories: CATEGORIES,
      storages: STORAGES, difficulties: DIFFICULTIES,
    };
  },

  'GET /api/freshness': (lang) => assessFreshness(listIngredients(), lang),

  'POST /api/shopping': (lang, body) => buildShopping({
    recipes: listRecipes(),
    inventory: listIngredients(),
    targetIds: Array.isArray(body.target_ids) ? body.target_ids.map(Number) : null,
    lang,
  }),

  'POST /api/audit': (lang) => runAudit({ inventory: listIngredients(), recipes: listRecipes(), lang }),

  'POST /api/ingredients/parse': (lang, body) => {
    const { text } = body;
    if (!text || !String(text).trim()) httpError(400, { error: st(lang, 'err.text') });
    const items = parseIngredients(String(text));
    return { items, source: 'fallback' };
  },

  'POST /api/ingredients': (lang, body) => {
    const { items } = body;
    if (!Array.isArray(items) || !items.length) httpError(400, { error: st(lang, 'err.items') });
    const clean = items.slice(0, 50).map(it => ({
      name: String(it.name || '').trim().slice(0, 20),
      aliases: Array.isArray(it.aliases) ? it.aliases.filter(String).slice(0, 5) : [],
      category: it.category ? String(it.category).slice(0, 10) : null,
      quantity: Number.isFinite(Number(it.quantity)) ? Number(it.quantity) : null,
      unit: it.unit ? String(it.unit).slice(0, 6) : null,
      approx_text: it.approx_text ? String(it.approx_text).slice(0, 30) : null,
      storage: ['fridge', 'freezer', 'pantry'].includes(it.storage) ? it.storage : 'fridge',
      expiry_text: it.expiry_text ? String(it.expiry_text).slice(0, 30) : null,
    })).filter(it => it.name);
    const merged = mergeItems(clean);
    return { merged, inventory: listIngredients() };
  },

  'PUT /api/ingredients/:id': (lang, body, params) => {
    const item = updateIngredient(Number(params.id), body);
    if (!item) httpError(404, { error: st(lang, 'err.ing404') });
    return { item, inventory: listIngredients() };
  },

  'DELETE /api/ingredients/:id': (lang, _body, params) => {
    deleteIngredient(Number(params.id));
    return { ok: true, inventory: listIngredients() };
  },

  'POST /api/recommend': (lang, body) => {
    const { mood, note, count } = body;
    const inventory = listIngredients();
    if (!inventory.length) return { source: 'empty', empty: true, message: st(lang, 'rec.empty') };
    const recipes = listRecipes();
    const collection = new Map(listCollection().map(c => [c.recipe_id, c]));
    for (const r of recipes) r._collection = collection.get(r.id) || null;
    const result = recommend({
      inventory,
      recipes,
      preferences: listPreferences(),
      disliked: [...dislikedRecipeNames()],
      mood: Array.isArray(mood) ? mood.map(String).slice(0, 8) : [],
      note: String(note || ''),
      count: Math.min(6, Math.max(1, Number(count) || 4)),
      lang,
    });
    if (!result.empty) {
      const locList = (arr) => (arr || []).map(e => ({
        ...e,
        have: (e.have || []).map(n => ingDisplay(canonicalName(String(n)), lang)),
        missing: (e.missing || []).map(n => ingDisplay(canonicalName(String(n)), lang)),
      }));
      result.ready = locList(result.ready);
      result.missing = locList(result.missing);
      result.ideas = locList(result.ideas);
    }
    return result;
  },

  'GET /api/recipes/:id': (lang, _body, params) => {
    const row = getRecipeRow(Number(params.id));
    const r = row ? clone(row) : null;
    if (!r) httpError(404, { error: st(lang, 'err.rec404') });
    r._collection = (getCollectionRow(r.id) ? clone(getCollectionRow(r.id)) : null);
    r._feedback = listFeedback(100).filter(f => f.recipe_id === r.id || f.recipe_name === r.name).map(f => f.type);
    return { recipe: r };
  },

  'POST /api/recipes': (lang, body) => {
    if (!body.name || !String(body.name).trim()) httpError(400, { error: st(lang, 'err.recName') });
    const recipe = {
      name: String(body.name).trim().slice(0, 30),
      description: body.description ? String(body.description).slice(0, 200) : null,
      image_emoji: body.image_emoji || '🍽️',
      image_url: body.image_url || null,
      source_url: body.source_url || null,
      origin: ['builtin', 'ai', 'imported', 'user'].includes(body.origin) ? body.origin : 'user',
      ingredients: sanitizeRecipeInput(body.ingredients),
      steps: Array.isArray(body.steps) ? body.steps.map(s => String(s).slice(0, 400)).filter(Boolean).slice(0, 30) : [],
      prep_time: Math.max(0, Number(body.prep_time) || 0),
      cook_time: Math.max(0, Number(body.cook_time) || 0),
      difficulty: ['简单', '中等', '较难'].includes(body.difficulty) ? body.difficulty : '简单',
      tags: Array.isArray(body.tags) ? body.tags.filter(String).slice(0, 10) : [],
      tips: body.tips ? String(body.tips).slice(0, 400) : null,
      substitutions: body.substitutions ? String(body.substitutions).slice(0, 400) : null,
    };
    const created = upsertRecipe(recipe);
    return { recipe: created };
  },

  'POST /api/recipes/:id/translate': (lang, body, params) => {
    const target = normLang(body.lang) || 'en';
    const r = getRecipeRow(Number(params.id));
    if (!r) httpError(404, { error: st(lang, 'err.rec404') });
    const tr = translateRecipeOffline(clone(r), target);
    let translations = {};
    try {
      translations = typeof r.translations === 'string' ? JSON.parse(r.translations) : (r.translations || {});
    } catch { translations = {}; }
    translations[target] = tr;
    const updated = updateRecipe(r.id, { translations });
    return {
      ok: true,
      recipe: updated,
      translation: tr,
      message: tr.partial ? st(lang, 'translate.partial') : st(lang, 'translate.done'),
    };
  },

  'PUT /api/recipes/:id': (lang, body, params) => {
    const cur = getRecipeRow(Number(params.id));
    if (!cur) httpError(404, { error: st(lang, 'err.rec404') });
    if (cur.origin === 'builtin') httpError(400, { error: st(lang, 'err.builtinEdit') });
    const updated = updateRecipe(Number(params.id), { ...cur, ...body });
    return { recipe: updated };
  },

  'DELETE /api/recipes/:id': (lang, _body, params) => {
    const cur = getRecipeRow(Number(params.id));
    if (!cur) httpError(404, { error: st(lang, 'err.rec404') });
    if (cur.origin === 'builtin') httpError(400, { error: st(lang, 'err.builtinDel') });
    deleteRecipe(Number(params.id));
    return { ok: true };
  },

  // URL import: DISABLED — this static demo has no server to fetch pages.
  'POST /api/recipes/import-url': (lang) => ({ ok: false, reason: st(lang, 'url.staticDisabled') }),

  'POST /api/recipes/import-text': (lang, body) => {
    const { text, url } = body;
    if (!text || !String(text).trim()) httpError(400, { error: st(lang, 'err.importText') });
    const recipe = extractRecipeFromText(String(text), url || null);
    if (!recipe || !recipe.name) httpError(400, { error: st(lang, 'err.importNoExtract2') });
    recipe.source_url = url || null;
    recipe.origin = 'imported';
    const saved = upsertRecipe(recipe);
    return { ok: true, recipe: saved, source: 'fallback' };
  },

  'POST /api/preferences': (lang, body) => {
    const { text, kind, content, tags } = body;
    if (kind && content) {
      const p = insertPreference({
        kind,
        content: String(content).slice(0, 100),
        tags: Array.isArray(tags) ? tags.filter(String).slice(0, 10) : [],
        source: 'explicit',
      });
      return { preference: p, message: st(lang, 'pref.saved') };
    }
    if (!text || !String(text).trim()) httpError(400, { error: st(lang, 'err.say') });
    const pref = parsePreference(String(text));
    if (!pref) httpError(400, { error: st(lang, 'err.noPref') });
    const p = insertPreference({ ...pref, source: 'explicit' });
    const message = pref.kind.startsWith('dislike')
      ? st(lang, 'pref.remembered.dislike', { content: p.content })
      : st(lang, 'pref.remembered', { content: p.content });
    return { preference: p, message, source: 'fallback' };
  },

  'PUT /api/preferences/:id': (lang, body, params) => {
    const p = updatePreference(Number(params.id), body);
    if (!p) httpError(404, { error: st(lang, 'err.pref404') });
    return { preference: p };
  },

  'DELETE /api/preferences/:id': (lang, _body, params) => {
    deletePreference(Number(params.id));
    return { ok: true };
  },

  'POST /api/feedback': (lang, body) => {
    const { recipe_id, recipe_name, type, note } = body;
    if (!['like', 'dislike', 'star', 'cooked'].includes(type)) httpError(400, { error: st(lang, 'err.fbType') });
    const rid = recipe_id || (recipe_name ? findRecipeByName(String(recipe_name))?.id : null);
    addFeedback({
      recipeId: rid || null,
      recipeName: recipe_name ? String(recipe_name).slice(0, 40) : null,
      type,
      note: note ? String(note).slice(0, 100) : null,
    });
    let message = st(lang, 'fb.received');
    if (rid) {
      if (type === 'cooked') {
        const cur = getCollectionStatus(rid) || { times_cooked: 0 };
        setCollection(rid, { status: cur.status || 'favorite', times_cooked: (cur.times_cooked || 0) + 1, last_cooked_at: now() });
        message = st(lang, 'fb.cooked');
      } else if (type === 'star') {
        setCollection(rid, { status: 'favorite' });
        message = st(lang, 'fb.star');
      } else if (type === 'dislike') {
        message = st(lang, 'fb.dislike');
      }
    }
    return { ok: true, message, recipe_id: rid || null };
  },

  'POST /api/collection': (lang, body) => {
    const { recipe_id, status, times_cooked } = body;
    if (!recipe_id) httpError(400, { error: st(lang, 'err.collId') });
    if (status !== 'none' && !['favorite', 'want_to_try', 'often'].includes(status)) httpError(400, { error: st(lang, 'err.collStatus') });
    const row = setCollection(Number(recipe_id), {
      status,
      times_cooked: times_cooked != null ? Number(times_cooked) : undefined,
    });
    return { ok: true, collection: row };
  },

  'POST /api/nl/action': (lang, body) => {
    const { text } = body;
    if (!text || !String(text).trim()) httpError(400, { error: st(lang, 'err.say') });
    const recipeNames = listRecipes().map(r => r.name);
    const act = { ...classifyAction(String(text), recipeNames), source: 'fallback' };
    const contentLang = act.lang && LANGS.includes(act.lang) ? act.lang : lang;

    if (act.action === 'ingredients' && act.items?.length) {
      mergeItems(act.items);
      return { ok: true, message: st(lang, 'act.ingredients', { n: act.items.length }), data: { items: act.items }, source: act.source };
    }
    if (act.action === 'want_to_try' && act.dish) {
      let r = findRecipeByName(act.dish);
      if (!r) r = upsertRecipe({ name: act.dish, origin: 'user', image_emoji: '🎯', tags: ['想做'], ingredients: [], steps: ['（做法待补充）'] });
      setCollection(r.id, { status: 'want_to_try' });
      return { ok: true, message: st(lang, 'act.want', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id, dish: r.name }, source: act.source };
    }
    if (act.action === 'like' && act.dish) {
      const isRecipe = recipeNames.includes(act.dish);
      if (isRecipe) {
        const r = findRecipeByName(act.dish);
        setCollection(r.id, { status: 'favorite' });
        addFeedback({ recipeId: r.id, recipeName: r.name, type: 'like' });
        const more = act.strong ? st(contentLang, 'act.more') : '';
        insertPreference({ kind: 'like_dish', content: st(contentLang, 'act.likeDish.content', { dish: act.dish, more }), tags: dishTagsFromName(act.dish), source: 'explicit' });
        return { ok: true, message: st(lang, 'act.like.recipe', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id }, source: act.source };
      }
      const p = insertPreference({ kind: 'like_ingredient', content: st(contentLang, 'act.likeIng.content', { dish: act.dish }), tags: [act.dish], dish: act.dish, source: 'explicit' });
      return { ok: true, message: st(lang, 'act.like.ing', { name: ingDisplay(canonicalName(act.dish), lang) }), data: { preference_id: p.id }, source: act.source };
    }
    if (act.action === 'dislike' && act.dish) {
      const r = findRecipeByName(act.dish);
      if (r) addFeedback({ recipeId: r.id, recipeName: r.name, type: 'dislike' });
      insertPreference({ kind: r ? 'dislike_dish' : 'dislike_ingredient', content: st(contentLang, 'act.dislikeDish.content', { dish: act.dish }), tags: dishTagsFromName(act.dish), dish: act.dish, source: 'explicit' });
      return { ok: true, message: st(lang, 'act.dislike', { name: r ? recipeDisplay(r.name, lang) : ingDisplay(canonicalName(act.dish), lang) }), source: act.source };
    }
    if (act.action === 'cooked' && act.dish) {
      let r = findRecipeByName(act.dish);
      if (!r) r = upsertRecipe({ name: act.dish, origin: 'user', image_emoji: '🍳', tags: ['做过'], ingredients: [], steps: ['（做法待补充）'] });
      const cur = getCollectionStatus(r.id) || { times_cooked: 0 };
      setCollection(r.id, { status: cur.status || 'favorite', times_cooked: (cur.times_cooked || 0) + 1, last_cooked_at: now() });
      addFeedback({ recipeId: r.id, recipeName: r.name, type: 'cooked' });
      return { ok: true, message: st(lang, 'act.cooked', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id }, source: act.source };
    }
    if (act.action === 'preference' && act.pref) {
      const p = insertPreference({ ...act.pref, source: 'explicit' });
      return { ok: true, message: st(lang, 'act.pref', { content: p.content }), data: { preference_id: p.id }, source: act.source };
    }
    return { ok: false, message: st(lang, 'act.unknown'), source: act.source };
  },

  'DELETE /api/collection/:id': (lang, _body, params) => {
    deleteCollectionByRecipeId(Number(params.id));
    return { ok: true };
  },
};

function matchPath(pattern, pathname) {
  const pp = pattern.split('/');
  const ap = pathname.split('/');
  if (pp.length !== ap.length) return null;
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = ap[i];
    else if (pp[i] !== ap[i]) return null;
  }
  return params;
}

// ---------- patch window.fetch ----------
function handleApi(method, pathname, headers, rawBody) {
  const lang = normLang(headers?.get?.('x-app-language')) || 'en';
  let body = {};
  if (rawBody != null && typeof rawBody === 'string' && rawBody.trim()) {
    try { body = JSON.parse(rawBody); }
    catch { httpError(400, { error: st(lang, 'err.json') }); }
  }
  const exactKey = `${method} ${pathname}`;
  if (routes[exactKey]) return routes[exactKey](lang, body);
  for (const key of Object.keys(routes)) {
    const [m, pattern] = key.split(' ');
    if (m !== method || !pattern.includes(':')) continue;
    const params = matchPath(pattern, pathname);
    if (params) return routes[key](lang, body, params);
  }
  httpError(404, { error: `API not found: ${method} ${pathname}` });
}

function jsonResponse(obj, code = 200) {
  return new Response(JSON.stringify(obj), {
    status: code,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const realFetch = window.fetch.bind(window);
window.fetch = async function (input, init) {
  let u;
  try {
    const raw = typeof input === 'string' ? input : (input instanceof URL ? input.href : input?.url);
    u = new URL(raw, location.href);
  } catch {
    return realFetch(input, init);
  }
  if (!u.pathname.startsWith('/api/')) return realFetch(input, init);

  try {
    const method = String(init?.method || input?.method || 'GET').toUpperCase();
    // app.js passes plain-object headers; normalize to Headers for .get().
    // (Never pass null/undefined straight to the constructor — some Chrome
    //  versions reject new Headers(null).)
    let h = init?.headers ?? input?.headers;
    const headers = new Headers();
    if (h instanceof Headers) h.forEach((v, k) => headers.set(k, v));
    else if (Array.isArray(h)) for (const [k, v] of h) { if (v != null) headers.set(k, String(v)); }
    else if (h) for (const [k, v] of Object.entries(h)) { if (v != null) headers.set(k, String(v)); }
    let rawBody = init?.body;
    if (rawBody == null && typeof input?.text === 'function') rawBody = await input.text();
    const out = handleApi(method, decodeURIComponent(u.pathname), headers, rawBody);
    return jsonResponse(out);
  } catch (e) {
    if (e instanceof ApiError) return jsonResponse(e.body, e.code);
    console.error('[static-api]', e);
    return jsonResponse({ error: 'Demo error — please reload the page.' }, 500);
  }
};

// ---------- boot ----------
loadStore();
console.info(`[static-api] ready — ${store.recipes.length} recipes, ${store.ingredients.length} ingredients in localStorage (per-browser demo)`);
