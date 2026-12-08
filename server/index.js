// AI Kitchen Assistant — zero-dependency Node server.
// Serves the static frontend + REST API, backed by SQLite (node:sqlite).

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  listIngredients, insertIngredient, updateIngredient, deleteIngredient,
  listRecipes, getRecipe, findRecipeByName, insertRecipe, updateRecipe, deleteRecipe,
  listCollection, setCollection, getCollectionStatus, deleteCollectionByRecipeId,
  listFeedback, addFeedback, dislikedRecipeNames,
  listPreferences, insertPreference, updatePreference, deletePreference,
} from './db.js';
import { BUILTIN_RECIPES } from './ai/recipes-builtin.js';
import { Provider } from './ai/provider.js';
import { fetchRecipePage } from './ai/urlfetch.js';
import { canonicalName } from './names.js';
import { normLang, st, LANGS, ING_NAMES, ING_EN_EXTRA, RECIPE_EN, RECIPE_DESC_EN, UNITS, TAGS, MOODS, CATEGORIES, STORAGES, DIFFICULTIES, recipeDisplay, ingDisplay } from './ai/bilingual.js';
import { assessFreshness } from './ai/freshness.js';
import { buildShopping } from './ai/shopping.js';
import { runAudit } from './ai/audit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// ---------- config (load .env manually, no deps) ----------
loadDotEnv(path.join(__dirname, '..', '.env'));
const CONFIG = {
  port: Number(process.env.PORT || 3000),
  llm: {
    key: process.env.OPENAI_API_KEY || '',
    baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.LLM_MODEL || 'gpt-4o-mini',
  },
};
const provider = new Provider(CONFIG.llm);
provider._onNewRecipe = (recipe) => upsertRecipe(recipe);

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

// ---------- seed builtin recipes ----------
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

function seed() {
  for (const r of BUILTIN_RECIPES) upsertRecipe({ ...r, origin: 'builtin' });
  console.log(`[db] seeded ${listRecipes().length} recipes total`);
}
seed();

// ---------- helpers ----------
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => {
      data += c;
      if (data.length > 2e6) { reject(new Error('body too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(new Error('invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

// UI language of the current request (default: English)
const langOf = (req) => normLang(req.headers['x-app-language']) || 'en';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function serveStatic(req, res, urlPath) {
  let p = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('forbidden'); }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    // SPA fallback
    return serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
  }
  serveFile(res, file);
}

function serveFile(res, file) {
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

// ---------- inventory merge (intelligent dedupe) ----------
function mergeItems(items) {
  const existing = listIngredients();
  const merged = [];
  for (const it of items) {
    if (!it || !it.name) continue;
    const canon = canonicalName(it.name);
    const dup = existing.find(e => canonicalName(e.name) === canon || (e.aliases || []).some(a => canonicalName(a) === canon));
    if (dup) {
      const patch = { approx_text: it.approx_text || dup.approx_text, storage: it.storage || dup.storage, expiry_text: it.expiry_text || dup.expiry_text, category: it.category || dup.category };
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

// ---------- state assembly ----------
function assembleState(lang) {
  const inventory = listIngredients();
  const recipes = listRecipes();
  const collection = new Map(listCollection().map(c => [c.recipe_id, c]));
  for (const r of recipes) r._collection = collection.get(r.id) || null;

  const preferences = listPreferences();
  const inferred = computeInferred(recipes, collection, listFeedback(), lang);

  return {
    meta: {
      lang,
      langs: LANGS,
      ai_source: provider.source,
      llm_model: provider.source === 'llm' ? CONFIG.llm.model : null,
      time: new Date().toISOString(),
    },
    inventory,
    recipes: recipes.map(r => ({ ...r, _collection: collection.get(r.id) || null })),
    preferences,
    inferred,
    feedback: listFeedback(30),
  };
}

// compute inferred (non-explicit) preference signals from history
function computeInferred(recipes, collection, feedback, lang) {
  const tagCount = new Map();   // tag -> {likes: n, cooked: n}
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
  for (const [rid, c] of collection) {
    const r = recipes.find(x => x.id === rid);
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

// ---------- API routes ----------
const routes = {
  'GET /api/health': (req, res) => sendJson(res, 200, { ok: true, ai_source: provider.source, model: CONFIG.llm.model }),

  'GET /api/state': (req, res) => sendJson(res, 200, assembleState(langOf(req))),

  // bilingual display vocabulary — display layer only, never mutates stored data
  'GET /api/i18n/names': (req, res) => {
    // reverse alias index: lowercase English alias -> canonical CN name,
    // so names the user typed in English also display correctly in both languages
    const ingAlias = {};
    for (const [cn, m] of Object.entries(ING_NAMES)) ingAlias[String(m.en).toLowerCase()] = cn;
    for (const [cn, aliases] of Object.entries(ING_EN_EXTRA)) for (const a of aliases) ingAlias[a.toLowerCase()] = cn;
    sendJson(res, 200, {
      ing: ING_NAMES,
      ingAlias,
      recipe: RECIPE_EN,
      recipeDesc: RECIPE_DESC_EN,
      units: UNITS,
      tags: TAGS,
      moods: MOODS,
      categories: CATEGORIES,
      storages: STORAGES,
      difficulties: DIFFICULTIES,
    });
  },

  // read-only freshness report for current inventory
  'GET /api/freshness': (req, res) => {
    const lang = langOf(req);
    const report = assessFreshness(listIngredients(), lang);
    sendJson(res, 200, report);
  },

  // read-only shopping list: what to buy for target (or all recommended) recipes
  'POST /api/shopping': async (req, res) => {
    const lang = langOf(req);
    const body = await readBody(req);
    const targetIds = Array.isArray(body.target_ids) ? body.target_ids.map(Number) : null;
    const result = buildShopping({
      recipes: listRecipes(),
      inventory: listIngredients(),
      targetIds,
      lang,
    });
    sendJson(res, 200, result);
  },

  // read-only refrigerator audit report
  'POST /api/audit': async (req, res) => {
    const lang = langOf(req);
    await readBody(req).catch(() => ({}));
    const result = runAudit({ inventory: listIngredients(), recipes: listRecipes(), lang });
    sendJson(res, 200, result);
  },

  'POST /api/ingredients/parse': async (req, res) => {
    const lang = langOf(req);
    const { text } = await readBody(req);
    if (!text || !String(text).trim()) return sendJson(res, 400, { error: st(lang, 'err.text') });
    const { items, source } = await provider.parseIngredients(String(text), lang);
    sendJson(res, 200, { items, source });
  },

  'POST /api/ingredients': async (req, res) => {
    const lang = langOf(req);
    const { items } = await readBody(req);
    if (!Array.isArray(items) || !items.length) return sendJson(res, 400, { error: st(lang, 'err.items') });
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
    sendJson(res, 200, { merged, inventory: listIngredients() });
  },

  'PUT /api/ingredients/:id': async (req, res, params) => {
    const lang = langOf(req);
    const patch = await readBody(req);
    const item = updateIngredient(Number(params.id), patch);
    if (!item) return sendJson(res, 404, { error: st(lang, 'err.ing404') });
    sendJson(res, 200, { item, inventory: listIngredients() });
  },

  'DELETE /api/ingredients/:id': (req, res, params) => {
    deleteIngredient(Number(params.id));
    sendJson(res, 200, { ok: true, inventory: listIngredients() });
  },

  'POST /api/recommend': async (req, res) => {
    const lang = langOf(req);
    const { mood, note, count } = await readBody(req);
    const inventory = listIngredients();
    if (!inventory.length) return sendJson(res, 200, { source: 'empty', empty: true, message: st(lang, 'rec.empty') });
    const recipes = listRecipes();
    const collection = new Map(listCollection().map(c => [c.recipe_id, c]));
    for (const r of recipes) r._collection = collection.get(r.id) || null;
    const result = await provider.recommend({
      inventory,
      recipes,
      preferences: listPreferences(),
      disliked: [...dislikedRecipeNames()],
      mood: Array.isArray(mood) ? mood.map(String).slice(0, 8) : [],
      note: String(note || ''),
      count: Math.min(6, Math.max(1, Number(count) || 4)),
      lang,
    });
    // Display layer: localize the have/missing name lists (both LLM and fallback
    // paths). Stored identity fields (recipe.id / recipe.name) stay untouched so
    // the frontend can keep round-tripping original names to the API.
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
    sendJson(res, 200, result);
  },

  'GET /api/recipes/:id': (req, res, params) => {
    const lang = langOf(req);
    const r = getRecipe(Number(params.id));
    if (!r) return sendJson(res, 404, { error: st(lang, 'err.rec404') });
    const collection = listCollection();
    r._collection = collection.find(c => c.recipe_id === r.id) || null;
    const fbTypes = listFeedback(100).filter(f => f.recipe_id === r.id || f.recipe_name === r.name).map(f => f.type);
    r._feedback = fbTypes;
    sendJson(res, 200, { recipe: r });
  },

  'POST /api/recipes': async (req, res) => {
    const lang = langOf(req);
    const body = await readBody(req);
    if (!body.name || !String(body.name).trim()) return sendJson(res, 400, { error: st(lang, 'err.recName') });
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
    sendJson(res, 200, { recipe: created });
  },

  // translate a stored recipe into another display language.
  // Original name/steps stay untouched; translation is stored in the
  // `translations` JSON column (e.g. {"en": {...}}).
  'POST /api/recipes/:id/translate': async (req, res, params) => {
    const lang = langOf(req);
    const body = await readBody(req).catch(() => ({}));
    const target = normLang(body.lang) || 'en';
    const r = getRecipe(Number(params.id));
    if (!r) return sendJson(res, 404, { error: st(lang, 'err.rec404') });
    const tr = await provider.translateRecipe(r, target);
    let translations = {};
    try {
      translations = typeof r.translations === 'string' ? JSON.parse(r.translations) : (r.translations || {});
    } catch { translations = {}; }
    translations[target] = tr;
    const updated = updateRecipe(r.id, { translations: JSON.stringify(translations) });
    sendJson(res, 200, {
      ok: true,
      recipe: updated,
      translation: tr,
      message: tr.partial ? st(lang, 'translate.partial') : st(lang, 'translate.done'),
    });
  },

  'PUT /api/recipes/:id': async (req, res, params) => {
    const lang = langOf(req);
    const cur = getRecipe(Number(params.id));
    if (!cur) return sendJson(res, 404, { error: st(lang, 'err.rec404') });
    if (cur.origin === 'builtin') return sendJson(res, 400, { error: st(lang, 'err.builtinEdit') });
    const patch = await readBody(req);
    const updated = updateRecipe(Number(params.id), { ...cur, ...patch });
    sendJson(res, 200, { recipe: updated });
  },

  'DELETE /api/recipes/:id': (req, res, params) => {
    const lang = langOf(req);
    const cur = getRecipe(Number(params.id));
    if (!cur) return sendJson(res, 404, { error: st(lang, 'err.rec404') });
    if (cur.origin === 'builtin') return sendJson(res, 400, { error: st(lang, 'err.builtinDel') });
    deleteRecipe(Number(params.id));
    sendJson(res, 200, { ok: true });
  },

  // URL import (honest failures)
  'POST /api/recipes/import-url': async (req, res) => {
    const lang = langOf(req);
    const { url } = await readBody(req);
    if (!url || !/^https?:\/\//i.test(String(url))) return sendJson(res, 400, { error: st(lang, 'err.url') });
    const page = await fetchRecipePage(String(url), { lang });
    if (!page.ok) return sendJson(res, 200, { ok: false, reason: page.reason });
    const { recipe, source } = await provider.extractRecipe(page.text || '', page.title ? `${url}\n${st(lang, 'url.title')}：${page.title}` : url, lang);
    if (!recipe || !recipe.name) return sendJson(res, 200, { ok: false, reason: st(lang, 'err.importNoExtract'), text: page.text?.slice(0, 500) || '' });
    recipe.image_url = page.image || recipe.image_url || null;
    recipe.source_url = url;
    recipe.origin = 'imported';
    const saved = upsertRecipe(recipe);
    sendJson(res, 200, { ok: true, reason: page.reason, recipe: saved, source });
  },

  // text import
  'POST /api/recipes/import-text': async (req, res) => {
    const lang = langOf(req);
    const { text, url } = await readBody(req);
    if (!text || !String(text).trim()) return sendJson(res, 400, { error: st(lang, 'err.importText') });
    const { recipe, source } = await provider.extractRecipe(String(text), url || null, lang);
    if (!recipe || !recipe.name) return sendJson(res, 400, { error: st(lang, 'err.importNoExtract2') });
    recipe.source_url = url || null;
    recipe.origin = 'imported';
    const saved = upsertRecipe(recipe);
    sendJson(res, 200, { ok: true, recipe: saved, source });
  },

  // preferences
  'POST /api/preferences': async (req, res) => {
    const lang = langOf(req);
    const { text, kind, content, tags } = await readBody(req);
    if (kind && content) {
      const p = insertPreference({ kind, content: String(content).slice(0, 100), tags: Array.isArray(tags) ? tags.filter(String).slice(0, 10) : [], source: 'explicit' });
      return sendJson(res, 200, { preference: p, message: st(lang, 'pref.saved') });
    }
    if (!text || !String(text).trim()) return sendJson(res, 400, { error: st(lang, 'err.say') });
    const { pref, source } = await provider.parsePreference(String(text), lang);
    if (!pref) return sendJson(res, 400, { error: st(lang, 'err.noPref') });
    const p = insertPreference({ ...pref, source: 'explicit' });
    const message = pref.kind.startsWith('dislike')
      ? st(lang, 'pref.remembered.dislike', { content: p.content })
      : st(lang, 'pref.remembered', { content: p.content });
    sendJson(res, 200, { preference: p, message, source });
  },

  'PUT /api/preferences/:id': async (req, res, params) => {
    const lang = langOf(req);
    const patch = await readBody(req);
    const p = updatePreference(Number(params.id), patch);
    if (!p) return sendJson(res, 404, { error: st(lang, 'err.pref404') });
    sendJson(res, 200, { preference: p });
  },

  'DELETE /api/preferences/:id': (req, res, params) => {
    deletePreference(Number(params.id));
    sendJson(res, 200, { ok: true });
  },

  // feedback
  'POST /api/feedback': async (req, res) => {
    const lang = langOf(req);
    const { recipe_id, recipe_name, type, note } = await readBody(req);
    if (!['like', 'dislike', 'star', 'cooked'].includes(type)) return sendJson(res, 400, { error: st(lang, 'err.fbType') });
    const rid = recipe_id || (recipe_name ? findRecipeByName(String(recipe_name))?.id : null);
    addFeedback({ recipeId: rid || null, recipeName: recipe_name ? String(recipe_name).slice(0, 40) : null, type, note: note ? String(note).slice(0, 100) : null });

    let message = st(lang, 'fb.received');
    if (rid) {
      if (type === 'cooked') {
        const cur = getCollectionStatus(rid) || { times_cooked: 0 };
        setCollection(rid, { status: cur.status || 'favorite', times_cooked: (cur.times_cooked || 0) + 1, last_cooked_at: new Date().toISOString() });
        message = st(lang, 'fb.cooked');
      } else if (type === 'star') {
        setCollection(rid, { status: 'favorite' });
        message = st(lang, 'fb.star');
      } else if (type === 'dislike') {
        message = st(lang, 'fb.dislike');
      }
    }
    sendJson(res, 200, { ok: true, message, recipe_id: rid || null });
  },

  // collection (status management)
  'POST /api/collection': async (req, res) => {
    const lang = langOf(req);
    const { recipe_id, status, times_cooked } = await readBody(req);
    if (!recipe_id) return sendJson(res, 400, { error: st(lang, 'err.collId') });
    if (status !== 'none' && !['favorite', 'want_to_try', 'often'].includes(status)) return sendJson(res, 400, { error: st(lang, 'err.collStatus') });
    const row = setCollection(Number(recipe_id), {
      status,
      times_cooked: times_cooked != null ? Number(times_cooked) : undefined,
    });
    sendJson(res, 200, { ok: true, collection: row });
  },

  // natural-language action: "把粉蒸排骨加到想做清单" / "冰箱里还有两个番茄" ...
  'POST /api/nl/action': async (req, res) => {
    const lang = langOf(req);
    const { text } = await readBody(req);
    if (!text || !String(text).trim()) return sendJson(res, 400, { error: st(lang, 'err.say') });
    const recipeNames = listRecipes().map(r => r.name);
    const act = await provider.classifyAction(String(text), recipeNames, lang);
    // stored preference content follows the user's spoken language when detectable
    const contentLang = act.lang && LANGS.includes(act.lang) ? act.lang : lang;

    if (act.action === 'ingredients' && act.items?.length) {
      mergeItems(act.items);
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.ingredients', { n: act.items.length }), data: { items: act.items }, source: act.source });
    }
    if (act.action === 'want_to_try' && act.dish) {
      let r = findRecipeByName(act.dish);
      if (!r) r = upsertRecipe({ name: act.dish, origin: 'user', image_emoji: '🎯', tags: ['想做'], ingredients: [], steps: ['（做法待补充）'] });
      setCollection(r.id, { status: 'want_to_try' });
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.want', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id, dish: r.name }, source: act.source });
    }
    if (act.action === 'like' && act.dish) {
      const isRecipe = recipeNames.includes(act.dish);
      if (isRecipe) {
        const r = findRecipeByName(act.dish);
        setCollection(r.id, { status: 'favorite' });
        addFeedback({ recipeId: r.id, recipeName: r.name, type: 'like' });
        const more = act.strong ? st(contentLang, 'act.more') : '';
        insertPreference({ kind: 'like_dish', content: st(contentLang, 'act.likeDish.content', { dish: act.dish, more }), tags: dishTagsFromName(act.dish), source: 'explicit' });
        return sendJson(res, 200, { ok: true, message: st(lang, 'act.like.recipe', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id }, source: act.source });
      }
      const p = insertPreference({ kind: 'like_ingredient', content: st(contentLang, 'act.likeIng.content', { dish: act.dish }), tags: [act.dish], dish: act.dish, source: 'explicit' });
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.like.ing', { name: ingDisplay(canonicalName(act.dish), lang) }), data: { preference_id: p.id }, source: act.source });
    }
    if (act.action === 'dislike' && act.dish) {
      const r = findRecipeByName(act.dish);
      if (r) addFeedback({ recipeId: r.id, recipeName: r.name, type: 'dislike' });
      insertPreference({ kind: r ? 'dislike_dish' : 'dislike_ingredient', content: st(contentLang, 'act.dislikeDish.content', { dish: act.dish }), tags: dishTagsFromName(act.dish), dish: act.dish, source: 'explicit' });
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.dislike', { name: r ? recipeDisplay(r.name, lang) : ingDisplay(canonicalName(act.dish), lang) }), source: act.source });
    }
    if (act.action === 'cooked' && act.dish) {
      let r = findRecipeByName(act.dish);
      if (!r) r = upsertRecipe({ name: act.dish, origin: 'user', image_emoji: '🍳', tags: ['做过'], ingredients: [], steps: ['（做法待补充）'] });
      const cur = getCollectionStatus(r.id) || { times_cooked: 0 };
      setCollection(r.id, { status: cur.status || 'favorite', times_cooked: (cur.times_cooked || 0) + 1, last_cooked_at: new Date().toISOString() });
      addFeedback({ recipeId: r.id, recipeName: r.name, type: 'cooked' });
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.cooked', { name: recipeDisplay(r.name, lang) }), data: { recipe_id: r.id }, source: act.source });
    }
    if (act.action === 'preference' && act.pref) {
      const p = insertPreference({ ...act.pref, source: 'explicit' });
      return sendJson(res, 200, { ok: true, message: st(lang, 'act.pref', { content: p.content }), data: { preference_id: p.id }, source: act.source });
    }
    sendJson(res, 200, { ok: false, message: st(lang, 'act.unknown'), source: act.source });
  },

  // remove collection entry (param is recipe_id)
  'DELETE /api/collection/:id': (req, res, params) => {
    deleteCollectionByRecipeId(Number(params.id));
    sendJson(res, 200, { ok: true });
  },
};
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

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (pathname.startsWith('/api/')) {
      const exactKey = `${req.method} ${pathname}`;
      if (routes[exactKey]) return await routes[exactKey](req, res);
      // param routes
      let matched = null;
      for (const key of Object.keys(routes)) {
        const [method, pattern] = key.split(' ');
        if (method !== req.method) continue;
        if (!pattern.includes(':')) continue;
        const params = matchPath(pattern, pathname);
        if (params) { matched = { fn: routes[key], params }; break; }
      }
      if (matched) return await matched.fn(req, res, matched.params);
      return sendJson(res, 404, { error: `API not found: ${req.method} ${pathname}` });
    }
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, pathname);
    res.writeHead(405); res.end();
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) {
      const lang = langOf(req);
      const code = e.message === 'invalid JSON body' ? 400 : 500;
      sendJson(res, code, { error: e.message === 'invalid JSON body' ? st(lang, 'err.json') : (e.message === 'body too large' ? st(lang, 'err.server') : (st(lang, 'err.server'))) });
    }
  }
});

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

server.listen(CONFIG.port, () => {
  console.log('');
  console.log('  🍳 AI Kitchen Assistant started / AI 厨房助手已启动');
  console.log(`  ➜  Local:    http://localhost:${CONFIG.port}`);
  console.log(`  ➜  Phone:    http://${lanIP()}:${CONFIG.port}`);
  console.log(`  ➜  AI mode:  ${provider.source === 'llm' ? `LLM (${CONFIG.llm.model} @ ${CONFIG.llm.baseUrl})` : 'offline (builtin recipes + rule parsing) / 离线模式'}`);
  console.log('');
});

function lanIP() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const i of ifaces || []) {
      if (i.family === 'IPv4' && !i.internal) return i.address;
    }
  }
  return 'localhost';
}
