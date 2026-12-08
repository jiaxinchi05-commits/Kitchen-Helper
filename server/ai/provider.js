// AI provider facade: routes each task to the LLM when configured,
// otherwise (or on failure) to the deterministic fallback.
// This is the single integration point — swap providers here later.

import * as fb from './fallback.js';
import { LLM, parseIngredientsPrompt, recommendPrompt, extractRecipePrompt, preferencePrompt, actionPrompt, translatePrompt } from './llm.js';
import { st, RECIPE_EN, ingDisplay } from './bilingual.js';

function logFallback(e, task) {
  console.error(`[ai] ${task} LLM failed, using fallback:`, e.message);
}

const KINDS = ['like_ingredient', 'dislike_ingredient', 'like_style', 'dislike_style', 'like_dish', 'dislike_dish', 'note'];

export class Provider {
  constructor(cfg) {
    this.llm = new LLM(cfg);
    this._onNewRecipe = null; // server injects: async (recipe) => recipe
  }

  get source() { return this.llm.available ? 'llm' : 'fallback'; }

  // ---------- 1. parse spoken/written ingredient list ----------
  async parseIngredients(text, lang = 'en') {
    if (this.llm.available) {
      try {
        const p = parseIngredientsPrompt([], lang);
        const data = await this.llm.chatJSON(p.system, p.user(text));
        const items = sanitizeItems(data.items);
        if (items.length) return { items, source: 'llm' };
      } catch (e) { logFallback(e, 'parseIngredients'); }
    }
    return { items: fb.parseIngredients(text), source: 'fallback' };
  }

  // ---------- 2. recommend recipes from inventory ----------
  async recommend(ctx) {
    // ctx: { inventory, recipes, preferences, disliked, mood, note, lang }
    const lang = ctx.lang || 'en';
    if (this.llm.available) {
      try {
        const menu = ctx.recipes.map((r, i) =>
          `${i + 1}|${r.name}|${(r.tags || []).join('/')}|${(r.ingredients || []).filter(x => x.essential !== false).map(x => x.name).join('+')}|${r.difficulty}|${(r.prep_time || 0) + (r.cook_time || 0)}min`).join('\n');
        const p = recommendPrompt({
          inventoryText: ctx.inventory.map(i => `${i.name} ${fmtQty(i)}`).join('、') || '（空）',
          prefsText: (ctx.preferences || []).filter(x => x.source === 'explicit').map(x => `${x.kind}:${x.content}`).join('；') || '无',
          dislikedText: (ctx.disliked || []).join('、'),
          moodText: [...(ctx.mood || []), ctx.note].filter(Boolean).join('，'),
          menu,
          count: ctx.count,
        }, lang);
        const data = await this.llm.chatJSON(p.system, p.user, { temperature: 0.4, maxTokens: 3000 });
        return { ...(await this.mapLlmRecommendations(data, ctx, lang)), source: 'llm' };
      } catch (e) { logFallback(e, 'recommend'); }
    }
    const res = fb.recommend({ ...ctx, lang });
    return res;
  }

  async mapLlmRecommendations(data, ctx, lang = 'en') {
    const byRef = new Map();
    ctx.recipes.forEach((r, i) => {
      byRef.set(String(i + 1), r);
      byRef.set(r.name, r);
    });

    const resolve = (entry) => {
      const ref = String(entry.ref || entry.name || '').trim();
      return byRef.get(ref) || ctx.recipes.find(r => r.name === entry.name) || null;
    };

    const buckets = { ready: [], missing: [], ideas: [] };
    for (const tier of ['ready', 'missing', 'ideas']) {
      for (const entry of data[tier] || []) {
        const r = resolve(entry);
        if (r && !r.__taken) {
          r.__taken = true;
          buckets[tier === 'ideas' ? 'ideas' : tier].push({
            recipe: publicRecipe(r), tier: tier === 'ideas' ? 'idea' : tier,
            have: entry.have || [], missing: entry.missing || [],
            note: entry.note || null, reason: entry.reason || null,
          });
        } else if (entry.new || !r) {
          // new dish invented by the LLM
          const recipe = await this.registerNewRecipe(entry);
          if (recipe) {
            buckets[tier === 'ideas' ? 'ideas' : tier].push({
              recipe: publicRecipe(recipe), tier: tier === 'ideas' ? 'idea' : tier,
              have: entry.have || [], missing: entry.missing || [],
              note: entry.note || null, reason: entry.reason || null,
            });
          }
        }
      }
    }

    let combo = null;
    if (data.combo && Array.isArray(data.combo.dishes) && data.combo.dishes.length >= 2) {
      combo = {
        title: data.combo.title || st(lang, 'combo.title'),
        note: data.combo.note || null,
        dishes: data.combo.dishes.map(d => {
          const r = resolve(d);
          return { name: d.name, role: d.role || '菜', emoji: r?.image_emoji || '🍽️', recipe_id: r?.id || null };
        }),
      };
    }
    if (!combo) combo = fb.buildComboPublic(buckets.ready, buckets.missing, ctx.inventory, ctx.recipes, lang);

    return { ready: buckets.ready, missing: buckets.missing, ideas: buckets.ideas, combo };
  }

  async registerNewRecipe(entry) {
    if (!this._onNewRecipe) return null;
    const recipe = {
      name: entry.name,
      description: entry.description || null,
      image_emoji: '✨',
      ingredients: sanitizeRecipeIngredients(entry.ingredients),
      steps: Array.isArray(entry.steps) ? entry.steps.map(String).slice(0, 15) : [],
      tags: Array.isArray(entry.tags) ? entry.tags.map(String).slice(0, 8) : ['家常菜'],
      prep_time: Number(entry.prep_time) || 10,
      cook_time: Number(entry.cook_time) || 20,
      difficulty: entry.difficulty || '简单',
      origin: 'ai',
    };
    if (!recipe.name || !recipe.steps.length) return null;
    return this._onNewRecipe(recipe);
  }

  // ---------- 3. extract recipe from pasted text ----------
  async extractRecipe(text, url = null, lang = 'en') {
    if (this.llm.available) {
      try {
        const p = extractRecipePrompt(lang);
        const data = await this.llm.chatJSON(p.system, p.user(text, url), { temperature: 0.2, maxTokens: 2500 });
        const r = sanitizeRecipe(data);
        if (r && r.name && (r.ingredients.length || r.steps.length)) {
          r.source_url = url || null;
          r.origin = 'imported';
          return { recipe: r, source: 'llm' };
        }
      } catch (e) { logFallback(e, 'extractRecipe'); }
    }
    const r = fb.extractRecipeFromText(text, url);
    return { recipe: r, source: 'fallback' };
  }

  // ---------- 4. parse preference statement ----------
  async parsePreference(text, lang = 'en') {
    if (this.llm.available) {
      try {
        const p = preferencePrompt(lang);
        const data = await this.llm.chatJSON(p.system, p.user(text), { temperature: 0.2, maxTokens: 500 });
        const kind = KINDS.includes(data.kind) ? data.kind : 'note';
        return {
          pref: { kind, content: String(data.content || text).slice(0, 100), tags: tagList(data.tags), dish: data.dish || null },
          source: 'llm',
        };
      } catch (e) { logFallback(e, 'parsePreference'); }
    }
    return { pref: fb.parsePreference(text), source: 'fallback' };
  }

  // ---------- 5. classify free-form voice/text action ----------
  async classifyAction(text, recipeNames, lang = 'en') {
    if (this.llm.available) {
      try {
        const p = actionPrompt(recipeNames, lang);
        const data = await this.llm.chatJSON(p.system, p.user(text), { temperature: 0.1, maxTokens: 800 });
        const a = data.action;
        if (a === 'ingredients') return { action: 'ingredients', items: sanitizeItems(data.items), source: 'llm' };
        if (['want_to_try', 'like', 'dislike', 'cooked'].includes(a)) {
          return { action: a, dish: data.dish || null, strong: Boolean(data.strong), source: 'llm' };
        }
        if (a === 'preference' && data.pref) {
          return { action: 'preference', pref: { kind: KINDS.includes(data.pref.kind) ? data.pref.kind : 'note', content: String(data.pref.content || text), tags: tagList(data.pref.tags), dish: data.pref.dish || null }, source: 'llm' };
        }
      } catch (e) { logFallback(e, 'classifyAction'); }
    }
    return { ...fb.classifyAction(text, recipeNames), source: 'fallback' };
  }

  // ---------- 6. translate a stored recipe (dict + optional LLM) ----------
  // Original fields are never touched; the translation is returned separately.
  async translateRecipe(r, target = 'en') {
    const dictName = RECIPE_EN[r.name] || null;
    const dictIngs = (r.ingredients || []).map(i => {
      const canon = fb.canonicalName(i.name);
      const en = ingDisplay(canon, target);
      return { ...i, name: en || i.name };
    });
    let steps = null, tips = null, description = null;
    if (this.llm.available) {
      try {
        const p = translatePrompt(r, target);
        const data = await this.llm.chatJSON(p.system, p.user, { temperature: 0.2, maxTokens: 2500 });
        steps = Array.isArray(data.steps) ? data.steps.map(s => String(s).slice(0, 400)).filter(Boolean).slice(0, 25) : null;
        tips = typeof data.tips === 'string' ? data.tips.slice(0, 400) : null;
        description = typeof data.description === 'string' ? data.description.slice(0, 200) : null;
      } catch (e) { logFallback(e, 'translate'); }
    }
    return {
      target,
      name: dictName,
      description,
      ingredients: dictIngs,
      steps,
      tips,
      partial: !steps,
      source: steps ? 'llm' : 'fallback',
    };
  }
}

// ---------- sanitizers (trust nothing from the model) ----------
function fmtQty(i) {
  if (i.approx_text) return i.approx_text;
  if (i.quantity != null) return `${i.quantity}${i.unit || ''}`;
  return '';
}

function tagList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(x => typeof x === 'string').slice(0, 10);
}

function sanitizeItems(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 30).map(it => {
    if (!it || typeof it.name !== 'string' || !it.name.trim()) return null;
    const q = Number(it.quantity);
    return {
      name: it.name.trim().slice(0, 20),
      aliases: Array.isArray(it.aliases) ? it.aliases.filter(String).slice(0, 5) : [],
      category: typeof it.category === 'string' ? it.category.slice(0, 10) : null,
      quantity: Number.isFinite(q) && q >= 0 ? q : null,
      unit: typeof it.unit === 'string' ? it.unit.slice(0, 6) : null,
      approx_text: typeof it.approx_text === 'string' ? it.approx_text.slice(0, 30) : null,
      storage: ['fridge', 'freezer', 'pantry'].includes(it.storage) ? it.storage : 'fridge',
      expiry_text: typeof it.expiry_text === 'string' ? it.expiry_text.slice(0, 30) : null,
    };
  }).filter(Boolean);
}

function sanitizeRecipeIngredients(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 40).map(i => {
    if (!i || typeof i.name !== 'string') return null;
    return {
      name: i.name.trim().slice(0, 20),
      amount: typeof i.amount === 'string' ? i.amount.slice(0, 30) : '',
      essential: i.essential !== false,
    };
  }).filter(Boolean);
}

function sanitizeRecipe(data) {
  if (!data || typeof data.name !== 'string' || !data.name.trim()) return null;
  return {
    name: data.name.trim().slice(0, 30),
    description: typeof data.description === 'string' ? data.description.slice(0, 200) : null,
    image_emoji: typeof data.image_emoji === 'string' ? data.image_emoji.slice(0, 8) : guessEmoji(data.name),
    ingredients: sanitizeRecipeIngredients(data.ingredients),
    steps: Array.isArray(data.steps) ? data.steps.map(s => String(s).slice(0, 300)).filter(Boolean).slice(0, 25) : [],
    tags: tagList(data.tags),
    difficulty: ['简单', '中等', '较难'].includes(data.difficulty) ? data.difficulty : '简单',
    prep_time: Math.max(0, Math.min(240, Number(data.prep_time) || 0)),
    cook_time: Math.max(0, Math.min(720, Number(data.cook_time) || 0)),
    tips: typeof data.tips === 'string' ? data.tips.slice(0, 300) : null,
    substitutions: typeof data.substitutions === 'string' ? data.substitutions.slice(0, 300) : null,
  };
}

function guessEmoji(name) {
  const map = [[/汤/, '🍲'], [/粥/, '🥣'], [/面/, '🍜'], [/饭/, '🍚'], [/蛋/, '🍳'], [/排骨/, '🍖'], [/鸡/, '🍗'], [/鱼/, '🐟'], [/虾/, '🦐'], [/辣/, '🌶️'], [/炒/, '🥘'], [/蒸/, '🥟']];
  for (const [re, e] of map) if (re.test(name)) return e;
  return '🍽️';
}

function publicRecipe(r) {
  return {
    id: r.id, name: r.name, description: r.description, image_emoji: r.image_emoji,
    image_url: r.image_url, tags: r.tags, prep_time: r.prep_time, cook_time: r.cook_time,
    difficulty: r.difficulty,
  };
}
