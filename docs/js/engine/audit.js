// Refrigerator audit: a deterministic, localized health report of the fridge.
// Display layer only — never mutates the database.
// Sections: totals by zone · use-first items · cookable-now dishes ·
// unused ingredients · practical suggestions.

import { st, ingDisplay, recipeDisplay, STORAGES } from './bilingual.js';
import { assessFreshness, LEAFY, FREEZE_CANDIDATES } from './freshness.js';
import { canonicalName, recommend } from './fallback.js';

const RANK = { expired: 3, check: 2, 'use-soon': 1, ok: 0, fresh: 0 };

export function runAudit({ inventory, recipes, lang = 'zh-CN' }) {
  if (!inventory.length) {
    return { ok: true, empty: true, title: st(lang, 'audit.title'), message: st(lang, 'audit.empty') };
  }

  const count = (s) => inventory.filter(i => (i.storage || 'fridge') === s).length;
  const fridgeN = count('fridge');
  const frozenN = count('freezer');
  const pantryN = count('pantry');

  // --- priority items (freshness) ---
  const fresh = assessFreshness(inventory, lang);
  const priority = fresh.items
    .filter(x => RANK[x.status] > 0)
    .sort((a, b) => RANK[b.status] - RANK[a.status] || a.days - b.days)
    .slice(0, 8)
    .map(x => ({ name: x.name, status: x.status, status_label: st(lang, 'fresh.' + x.status), note: x.note }));

  // --- cookable right now (ready tier, deterministic) ---
  const rec = recommend({ inventory, recipes, preferences: [], disliked: [], lang });
  const makeable = rec.ready.slice(0, 5).map(r => ({
    name: recipeDisplay(r.recipe.name, lang),
    recipe_id: r.recipe.id,
    emoji: r.recipe.image_emoji,
  }));

  // --- unused ingredients (no recipe references them) ---
  const usedCanon = new Set();
  for (const r of recipes || []) {
    for (const i of r.ingredients || []) {
      if (i.essential === false) continue;
      usedCanon.add(canonicalName(i.name));
    }
  }
  const unused = inventory
    .filter(i => !usedCanon.has(canonicalName(i.name)))
    .map(i => ingDisplay(canonicalName(i.name), lang));

  // --- suggestions ---
  const suggestions = [];
  const fridgeItems = inventory.filter(i => (i.storage || 'fridge') === 'fridge');
  let leafySaid = false;
  for (const i of fridgeItems) {
    const c = canonicalName(i.name);
    if (!leafySaid && LEAFY.has(c)) {
      suggestions.push(st(lang, 'audit.sug.leafy', { name: ingDisplay(c, lang), d: 3 }));
      leafySaid = true;
    }
    if (FREEZE_CANDIDATES.has(c)) {
      suggestions.push(st(lang, 'audit.sug.freeze', { name: ingDisplay(c, lang) }));
      if (suggestions.length >= 5) break;
    }
  }
  if (unused.length && suggestions.length < 6) {
    suggestions.push(st(lang, 'audit.sug.unused', { name: unused[0] }));
  }
  if (!suggestions.length) suggestions.push(st(lang, 'audit.noFresh'));

  return {
    ok: true,
    empty: false,
    title: st(lang, 'audit.title'),
    total: st(lang, 'audit.total', { n: inventory.length, a: fridgeN, b: frozenN, c: pantryN }),
    zones: {
      fridge: { label: STORAGES.fridge[lang === 'en' ? 'en' : 'zh'] || 'fridge', count: fridgeN },
      freezer: { label: STORAGES.freezer[lang === 'en' ? 'en' : 'zh'] || 'freezer', count: frozenN },
      pantry: { label: STORAGES.pantry[lang === 'en' ? 'en' : 'zh'] || 'pantry', count: pantryN },
    },
    priority: { label: st(lang, 'audit.priority'), items: priority, none: st(lang, 'audit.noFresh') },
    makeable: { label: st(lang, 'audit.makeable'), dishes: makeable, none: st(lang, 'audit.makeable.empty') },
    unused: { label: st(lang, 'audit.unused'), items: unused, none: st(lang, 'audit.unused.empty') },
    suggestions: { label: st(lang, 'audit.suggestions'), items: suggestions },
  };
}
