// Fallback AI: deterministic rule-based implementations.
// Used when no LLM API key is configured, or when the LLM call fails.
//
// Bilingual: understands Simplified Chinese, English, and mixed input
// ("我今天买了两把青菜" / "I bought 500 grams of spinach today").
// All user-facing strings go through bilingual.js st(lang, ...).
// Stable enums (storage/difficulty/kind/tags/category) are NEVER translated —
// the database always stores original/canonical values.

import { BUILTIN_RECIPES, UNIT_GRAMS, UNIVERSAL_SEASONINGS } from './recipes-builtin.js';
import { ING_NAMES, ING_EN_EXTRA, RECIPE_EN_REVERSE, st, detectLang, ingDisplay, recipeDisplay } from './bilingual.js';

// Common pantry seasonings — never treated as "missing essentials".
const PANTRY_SEASONINGS = new Set(['生抽', '老抽', '酱油', '盐', '白糖', '冰糖', '糖', '油', '食用油', '菜籽油', '花生油', '料酒', '蚝油', '醋', '香醋', '米醋', '陈醋', '淀粉', '玉米淀粉', '鸡精', '味精', '五香粉', '十三香', '胡椒粉', '黑胡椒', '芝麻油', '香油', '豆瓣酱', '番茄酱']);
const EN_SEASONINGS = new Set([
  'salt', 'oil', 'cooking oil', 'vegetable oil', 'sesame oil', 'soy sauce', 'light soy sauce', 'dark soy sauce',
  'oyster sauce', 'sugar', 'rock sugar', 'white sugar', 'brown sugar', 'pepper', 'black pepper', 'white pepper',
  'garlic', 'ginger', 'scallion', 'green onion', 'spring onion', 'cornstarch', 'starch', 'potato starch',
  'vinegar', 'rice vinegar', 'black vinegar', 'chili', 'chili pepper', 'dried chili', 'star anise', 'bay leaf',
  'cinnamon', 'five spice', 'sesame seeds', 'honey', 'ketchup', 'tomato sauce', 'tomato paste', 'chili bean paste',
  'msg', 'chicken stock', 'chicken essence', 'bouillon', 'stock', 'water', 'ice', 'lemon juice', 'wine',
  'cooking wine', 'rice wine', 'shaoxing wine', 'mirin', 'baking powder', 'baking soda', 'yeast', 'butter',
  'cream', 'coconut milk', 'fish sauce', 'hoisin sauce', 'chili crisp',
]);
function isSeasoning(name) {
  const base = String(name || '').replace(/（.*?）|\(.*?\)/g, '').trim();
  if (!base) return false;
  return UNIVERSAL_SEASONINGS.has(base) || PANTRY_SEASONINGS.has(base) || EN_SEASONINGS.has(base.toLowerCase());
}

// ---------- ingredient dictionary (canonical stored name is always Chinese) ----------
const DICT = {
  山药: { aliases: ['淮山', '铁棍山药', '山药段', '山药丝'], category: '蔬菜' },
  排骨: { aliases: ['猪排骨', '肋排', '小排', '排骨块'], category: '肉类' },
  鸡蛋: { aliases: ['蛋', '土鸡蛋', '柴鸡蛋'], category: '蛋类' },
  香菇: { aliases: ['鲜香菇', '冬菇', '花菇', '干香菇'], category: '菌菇' },
  平菇: { aliases: [], category: '菌菇' },
  金针菇: { aliases: [], category: '菌菇' },
  杏鲍菇: { aliases: [], category: '菌菇' },
  木耳: { aliases: ['黑木耳', '银耳'], category: '菌菇' },
  大米: { aliases: ['米', '籼米', '糯米', '泰国米'], category: '主食' },
  小米: { aliases: [], category: '主食' },
  面条: { aliases: ['挂面', '手擀面', '意面', '乌冬面'], category: '主食' },
  饺子: { aliases: ['水饺', '蒸饺'], category: '主食' },
  馄饨: { aliases: ['云吞'], category: '主食' },
  粉丝: { aliases: ['粉条', '米粉'], category: '主食' },
  面粉: { aliases: ['高筋面粉', '中筋面粉'], category: '主食' },
  面包: { aliases: ['吐司', '法棍'], category: '主食' },
  土豆: { aliases: ['马铃薯'], category: '蔬菜' },
  番茄: { aliases: ['西红柿', '圣女果', '小番茄'], category: '蔬菜' },
  黄瓜: { aliases: ['青瓜'], category: '蔬菜' },
  白菜: { aliases: ['大白菜', '小白菜', '球白菜', '娃娃菜'], category: '蔬菜' },
  生菜: { aliases: [], category: '蔬菜' },
  油菜: { aliases: ['青菜', '小油菜', '上海青', '油菜心'], category: '蔬菜' },
  菠菜: { aliases: [], category: '蔬菜' },
  韭菜: { aliases: [], category: '蔬菜' },
  芹菜: { aliases: ['西芹', '香芹'], category: '蔬菜' },
  西兰花: { aliases: ['绿花菜', '西蓝花'], category: '蔬菜' },
  花菜: { aliases: ['花椰菜'], category: '蔬菜' },
  胡萝卜: { aliases: ['红萝卜', '胡萝卜片'], category: '蔬菜' },
  南瓜: { aliases: ['贝贝南瓜'], category: '蔬菜' },
  冬瓜: { aliases: [], category: '蔬菜' },
  白萝卜: { aliases: ['萝卜', '青萝卜', '水萝卜'], category: '蔬菜' },
  豆角: { aliases: ['四季豆', '豇豆', '扁豆'], category: '蔬菜' },
  茄子: { aliases: ['紫茄子'], category: '蔬菜' },
  青椒: { aliases: ['尖椒', '甜椒', '绿椒', '红椒'], category: '蔬菜' },
  洋葱: { aliases: ['葱头', '黄洋葱', '红洋葱'], category: '蔬菜' },
  娃娃菜: { aliases: [], category: '蔬菜' },
  红薯: { aliases: ['地瓜', '山芋', '紫薯'], category: '蔬菜' },
  芋头: { aliases: [], category: '蔬菜' },
  莲藕: { aliases: ['藕', '藕片'], category: '蔬菜' },
  玉米: { aliases: ['甜玉米', '糯玉米', '玉米段'], category: '蔬菜' },
  豌豆: { aliases: ['荷兰豆', '毛豆'], category: '蔬菜' },
  西葫芦: { aliases: ['茭瓜'], category: '蔬菜' },
  秋葵: { aliases: [], category: '蔬菜' },
  卷心菜: { aliases: ['包菜', '圆白菜', '高丽菜', '甘蓝'], category: '蔬菜' },
  茼蒿: { aliases: [], category: '蔬菜' },
  油麦菜: { aliases: [], category: '蔬菜' },
  芦笋: { aliases: [], category: '蔬菜' },
  葱: { aliases: ['小葱', '香葱', '大葱', '葱花'], category: '调味' },
  姜: { aliases: ['生姜', '姜片'], category: '调味' },
  蒜: { aliases: ['大蒜', '蒜头', '蒜片', '蒜末'], category: '调味' },
  猪肉: { aliases: ['猪里脊', '瘦肉', '五花肉', '肉片', '肉末', '肉馅', '肉糜'], category: '肉类' },
  牛肉: { aliases: ['牛腱', '肥牛', '牛肉片', '牛肉末'], category: '肉类' },
  羊肉: { aliases: ['羊排', '羊腿'], category: '肉类' },
  鸡肉: { aliases: ['鸡胸肉', '鸡腿肉', '整鸡', '半只鸡', '鸡块'], category: '肉类' },
  鸡腿: { aliases: ['琵琶腿', '小鸡腿', '去骨鸡腿'], category: '肉类' },
  鸡翅: { aliases: ['鸡翅中', '翅中', '鸡翅膀'], category: '肉类' },
  鸭肉: { aliases: ['鸭腿', '鸭胸'], category: '肉类' },
  鲈鱼: { aliases: ['鱼', '草鱼', '鳜鱼', '花鲢'], category: '水产' },
  虾: { aliases: ['基围虾', '明虾', '对虾', '大虾'], category: '水产' },
  虾仁: { aliases: ['虾肉'], category: '水产' },
  豆腐: { aliases: ['嫩豆腐', '老豆腐', '内酯豆腐', '冻豆腐', '板豆腐'], category: '豆制品' },
  腐竹: { aliases: [], category: '豆制品' },
  豆浆: { aliases: [], category: '豆制品' },
  牛奶: { aliases: ['鲜奶', '纯牛奶', '低脂牛奶'], category: '蛋奶' },
  酸奶: { aliases: ['无糖酸奶'], category: '蛋奶' },
  奶酪: { aliases: ['芝士'], category: '蛋奶' },
  黄油: { aliases: ['黄油块'], category: '蛋奶' },
  培根: { aliases: ['培根片'], category: '肉类' },
  火腿: { aliases: ['火腿肠', '火腿片'], category: '肉类' },
  腊肠: { aliases: ['香肠', '腊肉', '广式腊肠'], category: '肉类' },
  红枣: { aliases: ['枣', '大枣', '枣片'], category: '干货' },
  枸杞: { aliases: ['枸杞子'], category: '干货' },
  海带: { aliases: ['海带结', '海带丝'], category: '干货' },
  紫菜: { aliases: ['紫菜蛋花汤用紫菜'], category: '干货' },
  花生: { aliases: ['花生米'], category: '干货' },
  瓜子: { aliases: ['葵花籽', '南瓜子'], category: '零食' },
  苹果: { aliases: [], category: '水果' },
  橙子: { aliases: ['橙', '血橙'], category: '水果' },
  香蕉: { aliases: [], category: '水果' },
  草莓: { aliases: [], category: '水果' },
  葡萄: { aliases: ['提子', '青提'], category: '水果' },
  西瓜: { aliases: [], category: '水果' },
  柠檬: { aliases: ['小青柠'], category: '水果' },
  牛油果: { aliases: ['鳄梨'], category: '水果' },
  桃子: { aliases: ['水蜜桃', '油桃'], category: '水果' },
  梨: { aliases: ['雪梨', '鸭梨', '秋月梨'], category: '水果' },
};

// alias -> canonical name (canonical names included)
const ALIAS_TO_NAME = new Map();
for (const [name, meta] of Object.entries(DICT)) {
  ALIAS_TO_NAME.set(name, name);
  for (const a of meta.aliases) ALIAS_TO_NAME.set(a, name);
}
// English names + aliases (stored lowercase) point at the SAME canonical
// Chinese ingredient — no duplicates created by language.
function addEnAlias(key, canon) {
  key = String(key || '').trim().toLowerCase();
  if (!key) return;
  for (const k of ALIAS_TO_NAME.keys()) if (k.toLowerCase() === key) return;
  ALIAS_TO_NAME.set(key, canon);
}
for (const [cn, meta] of Object.entries(ING_NAMES)) {
  addEnAlias(meta.en, cn);
  for (const a of ING_EN_EXTRA[cn] || []) addEnAlias(a, cn);
}

const CN_NAMES = [...ALIAS_TO_NAME.keys()].filter(k => /[\u4e00-\u9fa5]/.test(k)).sort((a, b) => b.length - a.length);
const EN_ALIASES = [...ALIAS_TO_NAME.entries()]
  .filter(([k]) => /^[a-z]/.test(k))
  .map(([k, cn]) => [k, cn])
  .sort((a, b) => b[0].length - a[0].length);
const KNOWN_NAMES = CN_NAMES;
const CATEGORY_OF = new Map(Object.entries(DICT).map(([n, m]) => [n, m.category]));

function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function wordRe(en, global = false) { return new RegExp(`(?<![a-z0-9])${escapeRe(en)}(?![a-z0-9])`, global ? 'gi' : 'i'); }

function canonical(name) {
  name = String(name || '').trim();
  if (!name) return name;
  return ALIAS_TO_NAME.get(name) ?? ALIAS_TO_NAME.get(name.toLowerCase()) ?? name;
}
export function canonicalName(name) { return canonical(name); }
function categoryOf(name) { return CATEGORY_OF.get(canonical(name)) || null; }
function stripParens(name) { return String(name || '').replace(/（.*?）|\(.*?\)/g, '').trim(); }

// ---------- chinese number parsing ----------
const CN_NUM = { 零: 0, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100 };
function parseCnNum(s) {
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  let total = 0, current = 0;
  for (const ch of s) {
    const v = CN_NUM[ch];
    if (v === undefined) return null;
    if (v >= 10) { total += (current || 1) * v; current = 0; } else { current = v; }
  }
  return total + current;
}

const EN_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5 };
const EN_COUNT = {
  piece: '个', pieces: '个', pc: '个', pcs: '个', egg: '个', eggs: '个',
  bunch: '把', bunches: '把', clove: '瓣', cloves: '瓣', stalk: '根', stalks: '根',
  head: '头', heads: '头', cup: '杯', cups: '杯', bag: '袋', bags: '袋',
  can: '罐', cans: '罐', slice: '片', slices: '片', strip: '条', strips: '条',
  drumstick: '个', drumsticks: '个', wing: '个', wings: '个', tomato: '个', tomatoes: '个',
  carrot: '个', carrots: '个', apple: '个', apples: '个', orange: '个', oranges: '个',
  banana: '根', bananas: '根', pepper: '个', peppers: '个', cabbage: '颗', cabbages: '颗',
};
const EN_WEIGHT_RE = '(grams?|kilograms?|kg|pounds?|lbs?|oz|ounces?|milliliters?|ml|liters?|l)';
const EN_COUNT_RE = '(pieces?|pcs|bunches?|cloves?|stalks?|heads?|cups?|bags?|cans?|slices?|strips?|drumsticks?|wings?|eggs?|tomatoes?|carrots?|apples?|oranges?|bananas?|peppers?|cabbages?)';

function enToGrams(v, u) {
  if (u === 'kg' || u === 'kilograms') return v * 1000;
  if (u === 'pounds' || u === 'lbs') return v * 454;
  if (u === 'oz' || u === 'ounces') return v * 28;
  if (u === 'l' || u === 'liters') return v * 1000;
  if (u === 'ml' || u === 'milliliters') return null; // volume, keep as 毫升
  return v; // grams
}
function gramText(g) {
  if (g == null) return null;
  return g >= 1000 ? `${Math.round(g / 100) / 10}千克` : `${Math.round(g)}克`;
}

// ---------- ingredient parsing (CN + EN + mixed) ----------
export function parseIngredients(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  const low = t.toLowerCase();
  const items = [];
  const seen = new Set();

  // approx-gram annotations: CN "大概300克" + EN "about 500 grams"
  const approxAt = [];
  for (const m of t.matchAll(/(?:大概|大约|约|估计|差不多|应该有?|大概有?)\s*(\d+(?:\.\d+)?)\s*(克|g|公斤|kg|千克|斤|毫升|ml)/gi)) {
    const g = parseFloat(m[1]);
    const u = m[2];
    const grams = u.toLowerCase() === 'kg' || u === '公斤' || u === '千克' ? g * 1000 : u === '斤' ? g * 500 : g;
    approxAt.push({ pos: m.index, raw: u.toLowerCase() === 'ml' ? `${g}毫升` : gramText(grams) });
  }
  for (const m of low.matchAll(new RegExp(`(?:about|approximately|roughly|around|maybe|close to)\\s*(\\d+(?:\\.\\d+)?)\\s*${EN_WEIGHT_RE}\\b`, 'g'))) {
    const v = parseFloat(m[1]);
    const u = m[2].toLowerCase();
    const raw = (u === 'ml' || u === 'milliliters') ? `${v}毫升` : gramText(enToGrams(v, u));
    if (raw) approxAt.push({ pos: m.index, raw });
  }
  approxAt.sort((a, b) => a.pos - b.pos);

  // 1) Chinese names — substring scan, longest first (original behavior)
  for (const name of KNOWN_NAMES) {
    let idx = t.indexOf(name);
    while (idx !== -1) {
      if (!seen.has(canonical(name))) {
        const item = buildItemCn(t, name, idx, approxAt);
        if (item) { items.push(item); seen.add(item.name); }
      }
      idx = t.indexOf(name, idx + name.length);
    }
  }

  // 2) English aliases — word-boundary match, longest first, no overlapping spans
  const consumed = [];
  for (const [en, canon] of EN_ALIASES) {
    if (seen.has(canon)) continue;
    const re = wordRe(en, true); // global flag is REQUIRED: exec() must advance lastIndex or the overlap-skip below loops forever
    let m;
    while ((m = re.exec(low)) !== null) {
      const start = m.index, end = start + en.length;
      if (consumed.some(([a, b]) => start < b && end > a)) { re.lastIndex = end; continue; }
      consumed.push([start, end]);
      const item = buildItemEn(t, low, t.slice(start, end), start, end, approxAt);
      if (item) { items.push(item); seen.add(item.name); }
      break;
    }
  }

  // dedupe by canonical name, keep first occurrence
  const out = [];
  const canonSet = new Set();
  for (const it of items) {
    if (!canonSet.has(it.name)) { canonSet.add(it.name); out.push(it); }
  }
  return out;
}

function buildItemCn(text, name, idx, approxAt) {
  const before = text.slice(Math.max(0, idx - 14), idx);
  const after = text.slice(idx + name.length, idx + name.length + 18);
  let quantity = null, unit = null, approx = null;

  // quantity phrase immediately before the name, e.g. "两节" / "300" / "四个"
  const phRe = /(\d+(?:\.\d+)?|[零一两二三四五六七八九十百]+)\s*(节|块|个|只|根|条|片|颗|枚|朵|瓣|把|碗|杯|袋|包|盒|瓶|捆|头|串|张|份|罐|克|g|公斤|kg|千克|斤|两|毫升|ml)?\s*(?:有|还有|还剩|买了|剩下|大概|约)?\s*$/i;
  const ph = before.match(phRe);
  if (ph) {
    const n = parseCnNum(ph[1]);
    const u = ph[2] ? normalizeUnit(ph[2]) : null;
    if (n !== null && u) { quantity = n; unit = u; }
  }

  // fuzzy quantity: 一小把 / 少许 / 适量 / 几根 ...
  const fuzzyRe = /(一小把|一大把|一小撮|一小勺|一大勺|少许|适量|一点|一些|几根|几颗|几片|几个|几朵|几块|半根|半颗|半节|半只)\s*(?:的)?\s*$/;
  const fz = before.match(fuzzyRe) || after.match(/^(?:大概|约)?(一小把|一大把|少许|适量|一点|一些)(?:的)?/);
  if (fz && !quantity) {
    const f = fz[1];
    if (f.includes('把')) { unit = '把'; quantity = 1; approx = f.includes('小') ? '一小把' : '一大把'; }
    else if (f.startsWith('几')) { unit = f[1] || '个'; quantity = 3; approx = f; }
    else if (f.startsWith('半')) { unit = f[1] === '根' ? '根' : f[1] === '颗' ? '颗' : f[1] === '只' ? '只' : '节'; quantity = 0.5; approx = f; }
    else { unit = ''; approx = f; }
  }

  // approx grams near the name (after within window, or before like "300克的山药")
  const nearApprox = approxAt.find(a => a.pos >= idx - 2 && a.pos <= idx + name.length + 18);
  const beforeApprox = before.match(/(\d+(?:\.\d+)?)\s*(克|g|斤|公斤|kg|千克|毫升)\s*(?:的)?\s*$/i);
  if (nearApprox) approx = nearApprox.raw;
  else if (beforeApprox) {
    const g = parseFloat(beforeApprox[1]);
    const u = beforeApprox[2].toLowerCase();
    approx = (u === 'kg' || beforeApprox[2] === '公斤' || beforeApprox[2] === '千克') ? `${g}千克` : beforeApprox[0];
  } else {
    const am = after.match(/^(?:大概|大约|约|估计|差不多|应该有?|左右)?\s*(\d+(?:\.\d+)?)\s*(克|g|斤|公斤|kg|千克|毫升)/i);
    if (am) approx = `${am[1]}${am[2].toLowerCase() === 'g' ? '克' : am[2]}`;
  }

  const canon = canonical(name);
  return {
    name: canon,
    aliases: canon !== name ? [name] : [],
    category: categoryOf(canon),
    quantity,
    unit: unit || null,
    approx_text: approx ? `约${approx}` : null,
    storage: guessStorage(canon),
    expiry_text: null,
  };
}

function buildItemEn(text, low, surface, start, end, approxAt) {
  const before = low.slice(Math.max(0, start - 32), start);
  const after = low.slice(end, end + 28);
  let quantity = null, unit = null, approx = null;

  // weight right before the name: "500 grams of" / "2 kg of" / "one pound"
  const wm = before.match(new RegExp(`(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\\s*${EN_WEIGHT_RE}\\b\\s*(of)?\\s*$`));
  // counter right before the name: "2 bunches of" / "three eggs"
  const cm = !wm && before.match(new RegExp(`(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\\s*${EN_COUNT_RE}\\b\\s*(of)?\\s*$`));
  if (wm) {
    const word = wm[1];
    const v = /^\d/.test(word) ? parseFloat(word) : (EN_NUM[word] || 1);
    const u = wm[2].toLowerCase();
    if (u === 'ml' || u === 'milliliters') approx = `${v}毫升`;
    else { const g = enToGrams(v, u); if (g != null) approx = gramText(g); }
  } else if (cm) {
    const word = cm[1];
    quantity = /^\d/.test(word) ? parseFloat(word) : (EN_NUM[word] || 1);
    unit = EN_COUNT[cm[2].toLowerCase()] || '个';
  } else {
    const bare = before.match(/(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s*(of)?\s*$/);
    if (bare) { quantity = /^\d/.test(bare[1]) ? parseFloat(bare[1]) : (EN_NUM[bare[1]] || 1); unit = '个'; }
  }

  // fuzzy english: "a bunch of" / "half a yam" / "a few"
  if (!quantity && !approx) {
    const f = before.match(/\b(a|an|one)\s+(bunch|head|cloves|stalk|cup|bag|can|slice|piece|pc|drumstick|wing|egg)\s*(of)?\s*$/)
      || before.match(/\bhalf\s+(a\s+)?[a-z]+\s*(of)?\s*$/)
      || before.match(/\b(a few|several|some)\s+$/);
    if (f) {
      if (/few|several|some/.test(f[0])) { quantity = 3; unit = '个'; approx = '几个'; }
      else if (/half/.test(f[0])) { quantity = 0.5; unit = '个'; approx = '半个'; }
      else { quantity = 1; unit = EN_COUNT[(f[2] || '').toLowerCase()] || '个'; }
    }
  }

  // approx weight nearby: "about 500 grams of spinach" / "spinach, about 200 g"
  if (!approx) {
    const near = approxAt.find(a => a.pos >= start - 34 && a.pos <= end + 14);
    if (near) approx = near.raw;
    else {
      const am = after.match(new RegExp(`^(?:about|approximately|roughly|around|maybe|like)?\\s*(\\d+(?:\\.\\d+)?)\\s*${EN_WEIGHT_RE}\\b`));
      if (am) {
        const v = parseFloat(am[1]);
        const u = am[2].toLowerCase();
        approx = (u === 'ml' || u === 'milliliters') ? `${v}毫升` : gramText(enToGrams(v, u));
      }
    }
  }

  const canon = canonical(surface);
  return {
    name: canon,
    aliases: surface.toLowerCase() !== canon ? [surface] : [],
    category: categoryOf(canon),
    quantity,
    unit: unit || null,
    approx_text: approx ? `约${approx}` : null,
    storage: guessStorage(canon),
    expiry_text: null,
  };
}

function normalizeUnit(u) {
  const s = u.toLowerCase();
  if (s === 'g') return '克';
  if (s === 'kg') return '千克';
  if (s === 'ml') return '毫升';
  return u;
}

const FREEZER_WORDS = ['排骨', '猪肉', '牛肉', '羊肉', '鸡肉', '鸡腿', '鸡翅', '鲈鱼', '虾', '虾仁', '饺子', '馄饨', '培根', '腊肠', '火腿', '鸭肉'];
const PANTRY_WORDS = ['大米', '小米', '面粉', '面条', '饺子', '馄饨', '粉丝', '紫菜', '木耳', '红枣', '枸杞', '花生', '瓜子', '腐竹', '豌豆'];

function guessStorage(name) {
  if (FREEZER_WORDS.includes(name)) return 'freezer';
  if (PANTRY_WORDS.includes(name)) return 'pantry';
  return 'fridge';
}

// ---------- gram estimation ----------
const GENERIC_UNIT_GRAMS = {
  克: 1, 千克: 1000, 斤: 500, 两: 50, 毫升: 1, 升: 1000,
  个: 50, 块: 100, 节: 150, 根: 100, 只: 100, 条: 500, 片: 30,
  颗: 150, 朵: 8, 瓣: 5, 把: 150, 碗: 150, 杯: 200, 袋: 200,
  包: 100, 盒: 250, 瓶: 500, 捆: 300, 头: 200, 串: 150, 张: 10, 份: 100, 罐: 300,
};

export function estimateGrams(item) {
  if (!item) return 0;
  let grams = null;
  const m = (item.approx_text || '').match(/(\d+(?:\.\d+)?)\s*(克|g|千克|kg|公斤|斤|毫升|ml)/i);
  if (m) {
    const g = parseFloat(m[1]);
    const u = m[2].toLowerCase();
    grams = (u === 'kg' || u === '千克' || u === '公斤') ? g * 1000 : u === '斤' ? g * 500 : g;
  }
  if (grams === null && item.quantity) {
    const unit = item.unit || '';
    const per = GENERIC_UNIT_GRAMS[unit] ?? UNIT_GRAMS[canonical(item.name)] ?? 100;
    grams = item.quantity * per;
  }
  return grams || 0;
}

// ---------- matching ----------
export function nameInInventory(name, inventory) {
  const target = canonical(stripParens(name));
  return inventory.some(inv => {
    const invCanon = canonical(inv.name);
    if (invCanon === target || invCanon === stripParens(name)) return true;
    return (inv.aliases || []).some(a => canonical(a) === target || a === name);
  });
}

// essential ingredients of a recipe that are NOT in the inventory
export function recipeMissing(recipe, inventory) {
  const ess = (recipe.ingredients || []).filter(i => i.essential !== false);
  return ess.filter(i => !nameInInventory(i.name, inventory));
}

// ---------- recommendation (fallback) ----------
export function recommend({ inventory, recipes, preferences, disliked, feedbackDisliked, mood = [], note = '', lang = 'zh-CN' }) {
  const sep = lang === 'en' ? ', ' : '、';
  const dislikedSet = new Set([...(disliked || []), ...(feedbackDisliked || [])]);
  const dislikedIngredientPrefs = new Set();

  const explicitLikeTags = new Set();
  const explicitLikeIngredients = new Set();
  const explicitDislikeTags = new Set();
  const explicitDislikeIngredients = new Set();
  const explicitLikeDishes = new Set();
  const explicitDislikeDishes = new Set();

  for (const p of preferences || []) {
    const tags = p.tags || [];
    switch (p.kind) {
      case 'like_ingredient': explicitLikeIngredients.add(canonical(p.content)); break;
      case 'dislike_ingredient': explicitDislikeIngredients.add(canonical(p.content)); break;
      case 'like_style': tags.forEach(t => explicitLikeTags.add(t)); break;
      case 'dislike_style': tags.forEach(t => explicitDislikeTags.add(t)); break;
      case 'like_dish': explicitLikeDishes.add(p.content.replace(/「|」/g, '')); tags.forEach(t => explicitLikeTags.add(t)); break;
      case 'dislike_dish': explicitDislikeDishes.add(p.content.replace(/「|」/g, '')); tags.forEach(t => explicitDislikeTags.add(t)); break;
      default: break;
    }
  }
  explicitDislikeIngredients.forEach(x => dislikedIngredientPrefs.add(x));

  const moodWords = [...mood, ...(String(note || '').match(/[\u4e00-\u9fa5]{1,4}/g) || [])];

  const scored = [];
  for (const r of recipes || []) {
    if (dislikedSet.has(r.name) || explicitDislikeDishes.has(r.name)) continue;

    const ess = (r.ingredients || []).filter(i => i.essential !== false);
    const missing = ess.filter(i => !nameInInventory(i.name, inventory));
    const have = (r.ingredients || []).filter(i => nameInInventory(i.name, inventory)).map(i => stripParens(i.name));

    let tier;
    if (missing.length === 0) tier = 'ready';
    else if (missing.length <= 2) tier = 'missing';
    else tier = null;

    // quantity check
    let shortageNote = null;
    if (tier === 'ready') {
      for (const i of ess) {
        if (!i.grams) continue;
        const inv = inventory.find(x => nameInInventory(i.name, [x]));
        const held = estimateGrams(inv);
        if (held > 0 && held < i.grams * 0.4) {
          tier = 'missing';
          shortageNote = st(lang, 'rec.shortage.hard', { name: ingDisp(i.name, lang), need: i.grams, have: Math.round(held) });
          break;
        }
        if (held > 0 && held < i.grams * 0.7 && !shortageNote) {
          shortageNote = st(lang, 'rec.shortage.soft', { name: ingDisp(i.name, lang) });
        }
      }
    }

    if (!tier) {
      const likeHit = (r.tags || []).some(t => explicitLikeTags.has(t))
        || [...explicitLikeIngredients].some(ing => (r.ingredients || []).some(i => canonical(stripParens(i.name)) === ing))
        || explicitLikeDishes.has(r.name);
      const haveRatio = have.length / Math.max(1, (r.ingredients || []).length);
      if (!likeHit && haveRatio < 0.5) continue;
      tier = 'idea';
    }

    let score = tier === 'ready' ? 100 : tier === 'missing' ? 60 - missing.length * 12 : 20;
    score += have.length * 2;

    for (const t of r.tags || []) {
      if (explicitLikeTags.has(t)) score += 6;
      if (explicitDislikeTags.has(t)) score -= 12;
    }
    for (const i of r.ingredients || []) {
      const base = canonical(stripParens(i.name));
      if (explicitLikeIngredients.has(base)) score += 8;
      if (explicitDislikeIngredients.has(base)) score -= 20;
    }
    if (r._collection) {
      if (r._collection.status === 'often') score += 15;
      else if (r._collection.status === 'favorite') score += 10;
      else if (r._collection.status === 'want_to_try') score += 8;
      if (r._collection.times_cooked > 0) score += 5;
    }
    if (moodWords.length && (r.tags || []).some(t => moodWords.includes(t))) score += 18;

    scored.push({ recipe: r, tier, score, have, missing: missing.map(i => stripParens(i.name)), shortageNote });
  }

  scored.sort((a, b) => b.score - a.score);

  const byCore = new Map();
  const pick = (tierName, limit) => {
    const out = [];
    for (const s of scored) {
      if (out.length >= limit) break;
      if (s.tier !== tierName) continue;
      const first = (s.recipe.ingredients || []).find(i => i.essential !== false);
      const key = first ? canonical(stripParens(first.name)) : s.recipe.name;
      const count = byCore.get(key) || 0;
      if (count >= 2) continue;
      byCore.set(key, count + 1);
      out.push(s);
    }
    return out;
  };

  const ready = pick('ready', 4);
  const missingRecs = pick('missing', 4);
  const ideas = pick('idea', 3);

  return {
    source: 'fallback',
    ready: ready.map(s => formatRec(s, lang)),
    missing: missingRecs.map(s => formatRec(s, lang)),
    ideas: ideas.map(s => formatRec(s, lang)),
    combo: buildCombo([...ready, ...missingRecs], inventory, recipes || [], lang),
  };
}

function ingDisp(name, lang) {
  // display-name for a stored/CN ingredient word in the target language
  const canon = canonical(stripParens(name));
  const m = ING_NAMES[canon];
  if (!m) return stripParens(name);
  return lang === 'en' ? m.en : (m.zh || stripParens(name));
}

function formatRec(s, lang) {
  const r = s.recipe;
  return {
    recipe: {
      id: r.id, name: r.name, description: r.description, image_emoji: r.image_emoji,
      image_url: r.image_url, tags: r.tags, prep_time: r.prep_time, cook_time: r.cook_time,
      difficulty: r.difficulty,
    },
    tier: s.tier,
    have: s.have,
    missing: s.missing,
    note: s.shortageNote || (s.tier === 'missing' ? st(lang, 'rec.still.need', { items: s.missing.map(n => ingDisp(n, lang)).join(lang === 'en' ? ', ' : '、') }) : null),
    reason: s.tier === 'ready' ? st(lang, 'rec.reason.ready')
      : s.tier === 'missing' ? (s.shortageNote ? st(lang, 'rec.reason.shortage') : st(lang, 'rec.reason.missing', { n: s.missing.length }))
      : st(lang, 'rec.reason.idea'),
  };
}

// ---------- meal combo ----------
const COMBO_ROLE_KEY = { '汤/粥': 'combo.role.soup', '主菜': 'combo.role.main', '主食': 'combo.role.staple', '菜': 'combo.role.dish' };

export function buildComboPublic(readyRecs, missingRecs, inventory, allRecipes, lang = 'zh-CN') {
  const cands = [...(readyRecs || []), ...(missingRecs || [])].map(r => ({
    recipe: { ...r.recipe, ingredients: r.recipe.ingredients || [] },
    missing: r.missing || [],
  }));
  return buildCombo(cands, inventory, allRecipes, lang);
}

function buildCombo(candidates, inventory, allRecipes, lang = 'zh-CN') {
  if (!candidates.length) return null;
  const fullOf = (r) => allRecipes.find(x => x.id === r.id) || r;
  const cands = candidates
    .filter(c => (c.missing || []).length <= 1)
    .map(c => ({ ...c, recipe: fullOf(c.recipe) }));
  if (cands.length < 2) return null;

  const isSoup = (r) => (r.tags || []).some(t => t === '汤' || t === '粥');
  const isStaple = (r) => (r.tags || []).includes('主食');

  const readyCands = cands.filter(c => !c.missing.length);
  // prefer a soup/congee that needs nothing extra
  const soup = readyCands.find(c => isSoup(c.recipe)) || cands.find(c => isSoup(c.recipe));

  const mains = [];
  const seenCore = new Set();
  const mainPool = [...readyCands, ...cands.filter(c => c.missing.length)];
  for (const c of mainPool) {
    if (mains.length >= 2) break;
    if (soup && c.recipe.id === soup.recipe.id) continue;
    if (isStaple(c.recipe) || isSoup(c.recipe)) continue;
    const first = (c.recipe.ingredients || []).find(i => i.essential !== false);
    const core = first ? canonical(stripParens(first.name)) : c.recipe.name;
    if (seenCore.has(core)) continue;
    seenCore.add(core);
    mains.push(c);
  }

  // a 粥 already plays the staple role; only add rice/noodles when the soup is a 汤
  let staple = null;
  if (!soup || (soup.recipe.tags || []).includes('汤')) {
    const hasRice = inventory.some(i => canonical(i.name) === '大米');
    const hasNoodle = inventory.some(i => canonical(i.name) === '面条');
    if (hasRice) staple = allRecipes.find(r => r.name === '米饭') || null;
    else if (hasNoodle) staple = allRecipes.find(r => isStaple(r) && (r.tags || []).includes('汤面')) || null;
  }

  const dishes = [];
  if (soup) dishes.push({ recipe: soup.recipe, role: '汤/粥', missing: soup.missing });
  for (const m of mains) dishes.push({ recipe: m.recipe, role: '主菜', missing: m.missing });
  if (staple) dishes.push({ recipe: staple, role: '主食', missing: [] });

  if (dishes.length < 2) return null;

  const usedIngredients = new Set();
  for (const d of dishes) {
    for (const ri of (d.recipe.ingredients || []).filter(i => i.essential !== false)) {
      if (nameInInventory(ri.name, inventory)) usedIngredients.add(stripParens(ri.name));
    }
  }
  const allMissing = [...new Set(dishes.flatMap(d => d.missing || []))];

  return {
    title: st(lang, 'combo.title'),
    dishes: dishes.map(d => ({
      name: recipeDisplay(d.recipe.name, lang), recipe_id: d.recipe.id,
      role: st(lang, COMBO_ROLE_KEY[d.role] || 'combo.role.dish'),
      emoji: d.recipe.image_emoji,
      missing: (d.missing || []).map(n => ingDisp(n, lang)),
    })),
    uses: [...usedIngredients].slice(0, 10).map(n => ingDisp(n, lang)),
    note: allMissing.length
      ? st(lang, 'combo.note.missing', { items: allMissing.map(n => ingDisp(n, lang)).join(lang === 'en' ? ', ' : '、') })
      : st(lang, 'combo.note.full', { n: usedIngredients.size }),
  };
}

// ---------- preference parsing (fallback, bilingual) ----------
const CN_RULES = [
  [/清淡|少油|不油腻|原味|少盐|不咸/, ['清淡'], '口味偏清淡，少油少盐'],
  [/汤|炖汤|喝汤|有汤/, ['汤', '炖'], '喜欢有汤的菜'],
  [/粥/, ['粥', '养胃'], '喜欢粥类'],
  [/快手|省事|不复杂|快一点|简单点|懒人/, ['快手', '简单'], '喜欢简单快手的做法'],
  [/复杂|麻烦|费事|太花时间|步骤多/, ['快手', '简单'], '不喜欢步骤太复杂的菜'],
  [/多种食材|利用.*食材|一次做|一餐/, ['家常', '下饭'], '喜欢一餐能利用多种食材的菜'],
  [/下饭/, ['下饭'], '喜欢下饭菜'],
  [/健康|低卡|减脂|轻食|少糖/, ['清淡', '健康'], '偏好健康低负担的吃法'],
  [/甜/, ['甜'], null],
  [/辣|麻辣|香辣/, ['辣', '香辣'], null],
];
const EN_RULES = [
  [/light flavor|less oil|less salt|not oily|plain/i, ['清淡'], 'pref.en.qingdan'],
  [/soup|broth/i, ['汤', '炖'], 'pref.en.soup'],
  [/porridge|congee/i, ['粥', '养胃'], 'pref.en.porridge'],
  [/quick|easy|simple|no effort|lazy/i, ['快手', '简单'], 'pref.en.quick'],
  [/complicated|too many steps|time consuming|troublesome/i, ['快手', '简单'], 'pref.en.notComplex'],
  [/use up|multiple ingredients|several ingredients|one meal/i, ['家常', '下饭'], 'pref.en.multi'],
  [/goes? well with rice|rice companion|rice-friendly/i, ['下饭'], 'pref.en.rice'],
  [/healthy|low calorie|diet|light meal/i, ['清淡', '健康'], 'pref.en.healthy'],
  [/sweet|sugar/i, ['甜'], null],
  [/spicy|chili|chilli/i, ['辣', '香辣'], null],
];

export function parsePreference(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const lang = detectLang(t);
  const isEn = lang === 'en';
  const neg = isEn
    ? /don'?t like|do not like|not a fan|dislike|hate|less (?:sweet|spicy|oil|salt)|too (?:sweet|spicy|salty|fatty)|not too keen on|don'?t feel like|can'?t stand|bored of|fed up/i.test(t)
    : /不太喜欢|不喜欢|不爱|讨厌|反感|别给我|不要|太腻|吃不下|少来点|不想吃|吃腻|腻了/.test(t);
  const wantMore = isEn
    ? /recommend (?:it |more )?more|more like this|more often/i.test(t)
    : /多推荐|以后多|常给我|经常给我|推荐点|推荐些/.test(t);

  const found = findDish(t);
  if (found) {
    const dish = found.stored;
    const surf = found.surface;
    const key = isEn ? 'pref.en.likeDish' : 'pref.cn.likeDish';
    if (neg) return { kind: 'dislike_dish', content: st(lang, isEn ? 'pref.en.dislikeDish' : 'pref.cn.dislikeDish', { dish: surf }), tags: dishTags(surf), dish, source: 'explicit' };
    return { kind: 'like_dish', content: st(lang, key, { dish: surf, more: wantMore ? st(lang, 'act.more') : '' }), tags: dishTags(surf), dish, source: 'explicit' };
  }

  const ing = findNamedIngredient(t);
  if (ing && !['大米', '面粉', '葱', '姜', '蒜'].includes(ing.canon)) {
    const key = `pref.${isEn ? 'en' : 'cn'}.${neg ? 'dislikeIng' : 'likeIng'}`;
    return { kind: neg ? 'dislike_ingredient' : 'like_ingredient', content: st(lang, key, { ing: ing.surface }), tags: [ing.canon], dish: ing.canon, source: 'explicit' };
  }

  const rules = isEn ? EN_RULES : CN_RULES;
  for (const [re, tags, posContent] of rules) {
    if (re.test(t)) {
      if (posContent === null) {
        const word = isEn
          ? (t.match(/(sweet|spicy|salty|fatty)/i)?.[1] || 'heavy')
          : (t.match(/(甜|辣)/)?.[1] || '重');
        return neg
          ? { kind: 'dislike_style', content: st(lang, 'pref.cn.sweet', { word }), tags, source: 'explicit' }
          : { kind: 'like_style', content: st(lang, 'pref.cn.spicy', { word }), tags, source: 'explicit' };
      }
      if (isEn) {
        // store clean phrasing for positive; for negative keep the user's own words
        return neg
          ? { kind: 'dislike_style', content: t.slice(0, 100), tags, source: 'explicit' }
          : { kind: 'like_style', content: st(lang, posContent), tags, source: 'explicit' };
      }
      return { kind: neg ? 'dislike_style' : 'like_style', content: posContent, tags, source: 'explicit' };
    }
  }
  // 没有识别到任何口味信号时如实返回 null（不编造"备注"）
  return null;
}

function findNamedIngredient(t) {
  const low = t.toLowerCase();
  let best = null; // { surface, canon, len }
  for (const name of CN_NAMES) {
    if (name.length >= 2 && t.includes(name) && (best === null || name.length > best.len)) {
      best = { surface: name, canon: canonical(name), len: name.length };
    }
  }
  for (const [en, canon] of EN_ALIASES) {
    if (en.length < 3) continue;
    const m = wordRe(en).exec(low);
    if (m && (best === null || en.length > best.len)) {
      best = { surface: t.slice(m.index, m.index + en.length), canon, len: en.length };
    }
  }
  return best;
}

function dishTags(dish) {
  const found = [];
  const low = String(dish).toLowerCase();
  const map = [['汤', '汤'], ['粥', '粥'], ['排骨', '排骨'], ['山药', '山药'], ['鸡', '鸡'], ['鱼', '鱼'], ['辣', '辣'], ['蒸', '蒸'], ['红烧', '红烧'], ['炒', '炒'], ['面', '主食'], ['饭', '主食']];
  for (const [w, tag] of map) if (String(dish).includes(w) && !found.includes(tag)) found.push(tag);
  const enMap = [['soup', '汤'], ['porridge', '粥'], ['congee', '粥'], ['ribs', '排骨'], ['yam', '山药'], ['chicken', '鸡'], ['fish', '鱼'], ['spicy', '辣'], ['steamed', '蒸'], ['braised', '红烧'], ['stir-fry', '炒'], ['noodle', '主食'], ['rice', '主食']];
  for (const [w, tag] of enMap) if (low.includes(w) && !found.includes(tag)) found.push(tag);
  return found;
}

// find a known recipe referenced in free text (CN or EN surface form).
// Returns { stored: canonical stored name, surface: what the user said } | null
export function findDish(t, extraNames = []) {
  const low = String(t).toLowerCase();
  const pool = [
    ...(extraNames || []).map(n => ({ stored: n, surface: n })),
    ...BUILTIN_RECIPES.map(r => ({ stored: r.name, surface: r.name })),
    ...Object.entries(RECIPE_EN_REVERSE).map(([en, cn]) => ({ stored: cn, surface: en })),
    ...Object.entries(RECIPE_EN_REVERSE).map(([en, cn]) => ({ stored: cn, surface: en.replace(/&/g, ' and ') })),
    // paren-stripped EN display names: "Mapo Tofu (homestyle)" also matches "Mapo Tofu"
    ...Object.entries(RECIPE_EN_REVERSE)
      .map(([en, cn]) => ({ stored: cn, surface: en.replace(/\s*[(（][^)）]*[)）]/g, '').trim() }))
      .filter(e => e.surface.length >= 4),
  ];
  pool.sort((a, b) => b.surface.length - a.surface.length);
  for (const e of pool) {
    if (!e.surface) continue;
    if (/[\u4e00-\u9fa5]/.test(e.surface)) {
      if (t.includes(e.surface)) return e;
    } else if (wordRe(e.surface).test(low)) {
      return e;
    }
  }
  // fuzzy zh: stored names with parentheticals — match the core part in the text
  // ("我不太想吃麻婆豆腐了" → core "麻婆豆腐" → stored "麻婆豆腐（家常版）")
  const corePool = pool
    .map(e => ({ stored: e.stored, core: e.surface.replace(/[(（].*[)）]/g, '').trim() }))
    .filter(e => /[\u4e00-\u9fa5]/.test(e.core) && e.core.length >= 3);
  corePool.sort((a, b) => b.core.length - a.core.length);
  for (const e of corePool) {
    if (t.includes(e.core)) return { stored: e.stored, surface: e.core };
  }
  const m = t.match(/([「『【]?[\u4e00-\u9fa5]{2,10}(?:汤|粥|面|饭|菜|羹|蛋|肉|排骨|翅|饺|馄饨|鸡|鱼|虾)[」』】]?)(?:的)?(?:做法|食谱|加入|收藏|多推荐)/);
  if (m) { const s = m[1].replace(/[「」『』【】]/g, ''); return { stored: s, surface: s }; }
  const m2 = t.match(/(?:想试试|试试|想做|做|吃)([「『【]?[\u4e00-\u9fa5]{2,10}[」』】]?)/);
  if (m2) {
    // strip trailing sentence particles so "麻婆豆腐了" → "麻婆豆腐"
    const s = m2[1].replace(/[「」『』【】]/g, '').replace(/[了啦吧啊哦呢嘛]+$/, '');
    if (s.length >= 2) return { stored: s, surface: s };
  }
  return null;
}

// extract a dish name from free text using known recipe names + patterns
export function extractDishName(t, extraNames = []) {
  return findDish(t, extraNames)?.stored || null;
}

// ---------- natural language action classification (fallback, bilingual) ----------
export function classifyAction(text, recipeNames = []) {
  const t = String(text || '').trim();
  if (!t) return { action: 'unknown', text: t };
  const lang = detectLang(t);
  const found = findDish(t, recipeNames);
  const dish = found ? found.stored : null;
  const dishText = found ? found.surface : null;

  if (/想做|想尝试|想试|试试|试一下|加入想做|想做的|清单/.test(t) && dish) {
    return { action: 'want_to_try', dish, dishText, lang };
  }
  if (/做过|做了|刚做|昨天做|上周做|已经做|做完了|做了一次/.test(t) && dish) {
    return { action: 'cooked', dish, dishText, lang };
  }
  if (/特别喜欢|很喜欢|最爱|好喜欢|超爱/.test(t) && dish) {
    return { action: 'like', dish, dishText, strong: true, lang };
  }
  if (/不喜欢|不太喜欢|讨厌|别给我|不要.*推|腻了|吃够了|吃腻|不想吃|不太想吃|不想再吃|别推|少推/.test(t) && dish) {
    return { action: 'dislike', dish, dishText, lang };
  }
  if (dish) {
    // English intent verbs (checked in a safe order: dislike before like)
    if (/don'?t like|do not like|not a fan|dislike|hate|less of|no more|stop recommending|not too keen on|don'?t feel like|can'?t stand|bored of|fed up/i.test(t)) {
      return { action: 'dislike', dish, dishText, lang };
    }
    if (/want to try|want to make|want to cook|let me try|add .* to (?:my )?(?:want|list)/i.test(t)) {
      return { action: 'want_to_try', dish, dishText, lang };
    }
    if (/i (?:just |already )?made|i cooked|made (?:it|this)|cooked (?:it|this|some)|finished (?:making|cooking)/i.test(t)) {
      return { action: 'cooked', dish, dishText, lang };
    }
    if (/i (?:really |so |truly |absolutely |just )?love|my (?:favorite|favourite)|i like (?:it|this) a lot|recommend more/i.test(t)) {
      return { action: 'like', dish, dishText, strong: /love|really|absolutely|favorite|favourite/i.test(t), lang };
    }
    if (/i like/i.test(t)) {
      return { action: 'like', dish, dishText, strong: false, lang };
    }
    // zh general like/desire (dislike forms were already checked above)
    if (/喜欢|爱吃|爱喝|想吃|想喝|嘴馋|馋/.test(t)) {
      return { action: 'like', dish, dishText, strong: /特别|很|超|最|真爱|好想吃|嘴馋|馋/.test(t), lang };
    }
    // EN desire
    if (/i want (?:to eat|to have|some)|i feel like|craving/i.test(t)) {
      return { action: 'like', dish, dishText, strong: /craving/i.test(t), lang };
    }
    // bare dish mention without a clear intent verb — don't guess "like"
    return { action: 'unknown', text: t, lang };
  }

  // ingredient statements: "冰箱里还有两个番茄" / "I bought 500 grams of spinach"
  const fridgy = /冰箱|冷藏|冷冻|还剩|还有|里面|买了|剩下|存货/.test(t)
    || /i bought|bought|in (?:my )?(?:fridge|freezer|pantry)|i (?:have|got|just got)|still have|left (?:some|a few|me)/i.test(t);
  if (fridgy) {
    const items = parseIngredients(t);
    if (items.length) return { action: 'ingredients', items, lang };
  }

  const pref = parsePreference(t);
  if (pref) return { action: 'preference', pref, lang };
  return { action: 'unknown', text: t, lang };
}

// ---------- recipe text extraction (fallback) ----------
const ING_UNIT = '(?:克|g|公斤|kg|千克|斤|毫升|ml|个|片|根|把|勺|罐|块|条|只|颗|瓣|段|节|碗|杯|袋|包|支|张|头|朵|粒|grams?|kilograms?|pounds?|lbs?|oz|pieces?|pcs|bunches?|cloves?|stalks?|cups?|bags?|cans?|slices?|strips?|tbsp|tsp)';
const FUZZY_AMT = '(?:适量|少许|少量|一小撮|一小把|几片|一些|一点点|to taste|as needed|a few|some|enough)';
const CN_NUM_AMT = '(?:[一二两三]?\\s*(?:半\\s*)?[根条块片把勺匙个只颗瓣段杯碗袋包头朵])';
const ING_HDR = '^(?:食材|配料|材料|原料|用料|ingredients?)\\s*[:：]?\\s*$';
const STEP_HDR = '^(?:步骤|做法|过程|烹饪步骤|制作方法|instructions?|steps?|method|directions|how to (?:make|cook))\\s*[:：]?\\s*$';

// parse one "ingredient [amount]" fragment, bilingual, in any common order
function parseIngPart(p) {
  p = String(p || '').trim().replace(/^[-•·*]\s*/, '').replace(/[，,、]\s*$/, '');
  if (!p) return null;
  if (p.length > 40) return { name: p.slice(0, 30), amount: '', essential: true };
  // "name：amount"
  let m = p.match(/^([^:：]{1,24})[:：]\s*(.+)$/);
  if (m) return { name: m[1].trim(), amount: m[2].trim(), essential: true };
  // "name amount"  (amount = number+unit or fuzzy word; name must not start with a digit)
  m = p.match(new RegExp(`^([^\\d]{1,24}?)\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?\\s*${ING_UNIT}|${FUZZY_AMT}|${CN_NUM_AMT})\\s*$`, 'i'));
  if (m) return { name: m[1].trim(), amount: m[2].replace(/\s+/g, ' '), essential: true };
  // "500 grams of spinach"
  m = p.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(grams?|kilograms?|kg|g|pounds?|lbs?|oz|cups?|tbsp|tsp)\\s+(?:of\\s+)?(.{1,30})$`, 'i'));
  if (m) return { name: m[3].trim(), amount: `${m[1]} ${m[2]}`, essential: true };
  // "3 eggs" / "2 tomatoes" (count noun)
  m = p.match(/^(\d+(?:\.\d+)?)\s+([A-Za-z][A-Za-z '-]{0,24})$/);
  if (m && !new RegExp(`^(?:${ING_UNIT}|${FUZZY_AMT})$`, 'i').test(m[2].trim())) return { name: m[2].trim(), amount: m[1], essential: true };
  return { name: p, amount: '', essential: true };
}

// split "虾仁 200克 葱姜水 少许" style lines into individual ingredient parts
function splitIngLine(line) {
  const re = new RegExp(`([\\u4e00-\\u9fa5A-Za-z（）()·]{1,12})\\s*(?:\\d+(?:\\.\\d+)?\\s*${ING_UNIT}|${FUZZY_AMT}|${CN_NUM_AMT})`, 'gi');
  const found = [];
  let m;
  while ((m = re.exec(line))) found.push(m);
  if (found.length >= 2) {
    const parts = [];
    for (let i = 0; i < found.length; i++) {
      const start = found[i].index;
      const end = i + 1 < found.length ? found[i + 1].index : line.length;
      parts.push(line.slice(start, end).trim());
    }
    return parts;
  }
  return null;
}

function pushInlineIngredients(ingredients, s) {
  for (const part of String(s || '').split(/[、，,]/)) {
    const ing = parseIngPart(part);
    if (ing) ingredients.push(ing);
  }
}

function addIngLines(ingredients, line) {
  const parts = splitIngLine(line);
  if (parts) {
    for (const part of parts) { const ing = parseIngPart(part); if (ing) ingredients.push(ing); }
  } else {
    const ing = parseIngPart(line);
    if (ing) ingredients.push(ing);
  }
}

export function extractRecipeFromText(text, url = null) {
  const t = String(text || '').trim();
  if (!t) return null;
  const lines = t.split(/\n+/).map(l => l.trim()).filter(Boolean);

  const head = lines[0] || '';
  const name = head.replace(/^(家常菜|食谱|做法|菜名|名称|标题|名字|recipe|dish|name|title)[:：]?\s*/i, '').slice(0, 30) || '未命名食谱';

  let ingStart = -1, stepStart = -1, ingInline = null, stepInline = null;
  lines.forEach((l, i) => {
    if (ingStart < 0) {
      if (new RegExp(ING_HDR, 'i').test(l)) ingStart = i;
      else {
        const m = l.match(new RegExp(`^(?:食材|配料|材料|原料|用料|ingredients?)\\s*[:：]\\s*(.+)$`, 'i'));
        if (m) { ingStart = i; ingInline = m[1]; }
      }
    }
    if (stepStart < 0) {
      if (new RegExp(STEP_HDR, 'i').test(l)) stepStart = i;
      else {
        const m = l.match(new RegExp(`^(?:步骤|做法|过程|烹饪步骤|制作方法|instructions?|steps?|method|directions)\\s*[:：]\\s*(.+)$`, 'i'));
        if (m) { stepStart = i; stepInline = m[1]; }
      }
    }
  });

  const ingredients = [];
  const steps = [];
  if (ingStart >= 0) {
    if (ingInline) pushInlineIngredients(ingredients, ingInline);
    const end = stepStart > ingStart ? stepStart : lines.length;
    for (let i = ingStart + 1; i < end; i++) {
      const clean = lines[i].replace(/^[-•·\d.、)\]]+\s*/, '');
      if (!clean) continue;
      addIngLines(ingredients, clean);
    }
  } else if (stepStart > 0) {
    // no ingredient header: everything between the title and the step header is ingredients
    for (let i = 1; i < stepStart; i++) {
      addIngLines(ingredients, lines[i]);
    }
  }
  if (stepStart >= 0) {
    if (stepInline) {
      for (const seg of stepInline.split(/(?=\d{1,2}\s*[.、)）]\s)/)) {
        const clean = seg.replace(/^\d{1,2}\s*[.、)）]\s*/, '').trim();
        if (clean) steps.push(clean);
      }
    } else {
      for (let i = stepStart + 1; i < lines.length; i++) {
        for (const seg of lines[i].split(/(?=\d{1,2}\s*[.、)）]\s)/)) {
          const clean = seg.replace(/^\d{1,2}\s*[.、)）]\s*/, '').trim();
          if (clean) steps.push(clean);
        }
      }
    }
  }
  if (!ingredients.length && !steps.length) {
    steps.push(...lines.slice(1));
    for (const l of lines) {
      const ing = parseIngPart(l);
      if (ing && ing.amount) ingredients.push(ing);
    }
  }
  if (ingredients.length > 20) {
    // ingredient lists shouldn't be this long; keep the first 20
    ingredients.length = 20;
  }
  if (!ingredients.length && !steps.length) return null;

  for (const ing of ingredients) {
    if (isSeasoning(ing.name)) ing.essential = false;
  }

  return {
    name,
    description: null,
    ingredients,
    steps: steps.length ? steps : [t],
    tags: guessTags(name),
    difficulty: '简单',
    prep_time: 10,
    cook_time: 20,
    source_url: url || null,
    origin: 'imported',
    image_emoji: guessEmoji(name),
  };
}

function guessTags(name) {
  const s = String(name);
  const low = s.toLowerCase();
  const tags = [];
  if (/汤/.test(s)) tags.push('汤');
  else if (/soup/.test(low)) tags.push('汤');
  if (/粥/.test(s)) tags.push('粥');
  else if (/porridge|congee/.test(low)) tags.push('粥');
  if (/面|饭/.test(s)) tags.push('主食');
  else if (/noodle|rice|bread/.test(low)) tags.push('主食');
  if (/炒/.test(s)) tags.push('炒菜');
  else if (/stir-?fry/.test(low)) tags.push('炒菜');
  if (/蒸/.test(s)) tags.push('蒸');
  else if (/steamed|steam/.test(low)) tags.push('蒸');
  if (/炖|焖/.test(s)) tags.push('炖');
  else if (/braised|stewed|simmer/.test(low)) tags.push('炖');
  if (/辣/.test(s)) tags.push('辣');
  else if (/spicy|chili/.test(low)) tags.push('辣');
  if (!tags.length) tags.push('家常菜');
  return tags;
}

function guessEmoji(name) {
  const s = String(name);
  const low = s.toLowerCase();
  const map = [
    [/汤|soup/, '🍲'], [/粥|porridge|congee/, '🥣'], [/面|noodle/, '🍜'], [/饭|rice/, '🍚'],
    [/蛋|egg|custard/, '🍳'], [/排骨|ribs/, '🍖'], [/鸡|chicken/, '🍗'], [/鱼|fish|bass/, '🐟'],
    [/虾|shrimp|prawn/, '🦐'], [/豆腐|tofu/, '🧈'], [/炒|stir/, '🥘'], [/蒸|steamed/, '🥟'],
    [/辣|spicy/, '🌶️'], [/饼|饺|馄饨|dumpling|noodle cake/, '🥟'],
  ];
  for (const [re, e] of map) if (re.test(s) || re.test(low)) return e;
  return '🍽️';
}
