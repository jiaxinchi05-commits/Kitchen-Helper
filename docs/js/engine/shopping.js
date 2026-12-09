// Shopping list: aggregate the missing essential ingredients needed to make
// a set of dishes (defaults to the current "ready + missing" recommendation).
// Display layer only — never mutates the database.

import { st, ingDisplay, recipeDisplay } from './bilingual.js';
import { UNIT_GRAMS } from './recipes-builtin.js';
import { canonicalName, nameInInventory, recipeMissing, recommend } from './fallback.js';

// grams per stored unit (fallback table when a recipe gives no gram hint)
const UNIT_G = {
  克: 1, g: 1, 千克: 1000, kg: 1000, 公斤: 1000, 斤: 500, 两: 50,
  毫升: 1, ml: 1, 升: 1000, 个: 50, 片: 30, 根: 100, 只: 100, 条: 500,
  颗: 150, 朵: 8, 瓣: 5, 把: 150, 节: 150, 块: 100, 碗: 150, 杯: 200,
  袋: 200, 包: 100, 盒: 250, 瓶: 500, 捆: 300, 头: 200, 串: 150, 张: 10,
  份: 100, 罐: 300,
  // english units (kept as stored)
  grams: 1, gram: 1, 'gram(s)': 1, lbs: 454, lb: 454, piece: 50, pcs: 50,
  bunch: 150, clove: 5, stalk: 100, head: 200, cup: 200, bag: 200,
  can: 300, slice: 30, plate: 150, jar: 200, box: 250, bottle: 500, pack: 100,
};

function amountGrams(amountText, canon) {
  const s = String(amountText || '');
  const m = s.match(/(\d+(?:\.\d+)?)\s*(克|g|千克|kg|公斤|斤|两|毫升|ml|升|个|片|根|只|条|颗|朵|瓣|把|节|块|碗|杯|袋|包|盒|瓶|捆|头|串|张|份|罐|grams?|kilograms?|kg|pounds?|lbs?|pieces?|pcs|bunches?|cloves?|stalks?|heads?|cups?|bags?|cans?|slices?|plates?|jars?|boxes?|bottles?|packs?)/i);
  if (!m) return null;
  const g = parseFloat(m[1]);
  const u = m[2].toLowerCase();
  const per = UNIT_G[u] ?? UNIT_GRAMS[canon] ?? null;
  return per ? g * per : null;
}

function fmtGrams(g, lang) {
  if (g >= 1000) {
    const kg = Math.round((g / 1000) * 10) / 10;
    return lang === 'en' ? `${kg} kg` : `${kg} 千克`;
  }
  return lang === 'en' ? `${Math.round(g)} g` : `${Math.round(g)} 克`;
}

/**
 * buildShopping({ recipes, inventory, targetIds, lang })
 * targetIds: recipe ids to plan for (from the recommendation UI); null = auto.
 */
export function buildShopping({ recipes, inventory, targetIds = null, lang = 'zh-CN' }) {
  if (!inventory.length) {
    return { ok: true, empty: true, items: [], title: st(lang, 'shopping.title'), message: st(lang, 'shopping.none') };
  }

  let targets = recipes;
  if (Array.isArray(targetIds) && targetIds.length) {
    const ids = new Set(targetIds.map(Number));
    targets = recipes.filter(r => ids.has(r.id));
  } else {
    const rec = recommend({ inventory, recipes, preferences: [], disliked: [], lang });
    // recommend's formatted entries carry only a recipe summary (no ingredients),
    // so resolve ids back to the full recipe objects for accurate missing checks.
    const full = new Map(recipes.map(r => [r.id, r]));
    targets = [...rec.ready.slice(0, 4), ...rec.missing.slice(0, 4)]
      .map(x => (x.recipe && x.recipe.id != null ? full.get(x.recipe.id) : x.recipe))
      .filter(Boolean);
  }

  const agg = new Map(); // canon -> {canon, grams: n|null, known: n, total: n, dishes: [storedName]}
  let targetCount = 0;
  for (const r of targets) {
    const missing = recipeMissing(r, inventory);
    if (!missing.length) continue;
    targetCount += 1;
    const ess = (r.ingredients || []).filter(i => i.essential !== false);
    for (const i of ess) {
      const canon = canonicalName(i.name);
      if (nameInInventory(i.name, inventory)) continue;
      const e = agg.get(canon) || { canon, grams: 0, known: 0, total: 0, dishes: [] };
      e.dishes.push(r.name);
      const g = i.grams ? i.grams : amountGrams(i.amount, canon);
      if (g != null) { e.grams += g; e.known += 1; }
      e.total += 1;
      agg.set(canon, e);
    }
  }

  const items = [...agg.values()].sort((a, b) => b.dishes.length - a.dishes.length).map(e => ({
    name: ingDisplay(e.canon, lang),
    canon: e.canon,
    amount: e.known === e.total ? st(lang, 'shopping.amount', { amount: fmtGrams(e.grams, lang) }) : null,
    used_in: [...new Set(e.dishes)].map(n => recipeDisplay(n, lang)),
    dishes: [...new Set(e.dishes)].length,
  }));

  return {
    ok: true,
    empty: items.length === 0,
    title: st(lang, 'shopping.title'),
    message: items.length ? st(lang, 'shopping.intro') : st(lang, 'shopping.empty'),
    items,
  };
}
