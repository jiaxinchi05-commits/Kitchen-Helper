// Deterministic food-freshness assessment.
// Uses category + storage shelf-life heuristics plus user expiry notes
// (expiry_text like "明天到期" / "还有3天" / "已过期").
// All user-facing strings come from bilingual.js st() — display layer only.

import { st, ingDisplay } from './bilingual.js';
import { canonicalName } from './fallback.js';

const DAY = 86400000;

// leafy greens keep much shorter in the fridge
export const LEAFY = new Set(['油菜', '菠菜', '生菜', '韭菜', '茼蒿', '油麦菜', '娃娃菜', '芹菜', '香菜', '空心菜']);
// hardy vegetables that last longer refrigerated
const LONG_FRIDGE_VEG = new Set(['白菜', '卷心菜', '冬瓜', '南瓜', '土豆', '红薯', '白萝卜', '胡萝卜', '莲藕', '山药', '玉米', '西葫芦', '秋葵', '豆角', '茄子', '洋葱', '番茄', '黄瓜', '西兰花', '花菜', '豌豆', '茭白']);
// meats / seafood that should really be frozen
export const FREEZE_CANDIDATES = new Set(['排骨', '猪肉', '牛肉', '羊肉', '鸡肉', '鸡腿', '鸡翅', '鸭肉', '鲈鱼', '虾', '虾仁', '培根']);

// per-ingredient overrides: canonical name -> { storage: days }
const SHELF_OVERRIDES = {
  鸡蛋: { fridge: 14, freezer: 365 },
  香蕉: { fridge: 4 },
  牛油果: { fridge: 6 },
  西瓜: { fridge: 3 },
  草莓: { fridge: 3 },
  大米: { pantry: 365, fridge: 120, freezer: 365 },
  面粉: { pantry: 180 },
  面条: { pantry: 180 },
  粉丝: { pantry: 365 },
  饺子: { pantry: 90, freezer: 180 },
  馄饨: { pantry: 90, freezer: 180 },
  面包: { fridge: 4 },
  米饭: { fridge: 2, freezer: 30 },
  腊肠: { fridge: 20, freezer: 120 },
  培根: { fridge: 5, freezer: 90 },
  火腿: { fridge: 7, freezer: 90 },
  豆腐: { fridge: 3, freezer: 30 },
  腐竹: { pantry: 365 },
  牛奶: { fridge: 5, freezer: 365 },
  酸奶: { fridge: 10 },
  奶酪: { fridge: 14, freezer: 180 },
  黄油: { fridge: 30, freezer: 180 },
  红枣: { pantry: 365 },
  枸杞: { pantry: 365 },
  木耳: { pantry: 365 },
  海带: { pantry: 180 },
  紫菜: { pantry: 365 },
  花生: { pantry: 180 },
  瓜子: { pantry: 180 },
  葱: { fridge: 10 },
  姜: { fridge: 20 },
  蒜: { pantry: 60 },
};

// category fallbacks: category -> { storage: days }
const CAT_SHELF = {
  蔬菜: { fridge: 5, freezer: 180, pantry: 30 },
  肉类: { fridge: 2, freezer: 90 },
  蛋类: { fridge: 14 },
  水产: { fridge: 1, freezer: 60 },
  菌菇: { fridge: 4, freezer: 90 },
  豆制品: { fridge: 3, freezer: 60 },
  豆腐: { fridge: 3 },
  主食: { pantry: 180, fridge: 20, freezer: 365 },
  蛋奶: { fridge: 5, freezer: 180 },
  水果: { fridge: 7, freezer: 180 },
  干货: { pantry: 365, fridge: 120 },
  调味: { pantry: 365 },
  调料: { pantry: 365 },
  饮品: { fridge: 10 },
  零食: { pantry: 90 },
};

export function shelfDays(canon, category, storage) {
  storage = ['fridge', 'freezer', 'pantry'].includes(storage) ? storage : 'fridge';
  const o = SHELF_OVERRIDES[canon];
  if (o && o[storage] != null) return o[storage];
  if (storage === 'fridge' && LEAFY.has(canon)) return 3;
  if (storage === 'fridge' && LONG_FRIDGE_VEG.has(canon)) return 8;
  const c = CAT_SHELF[category] || { fridge: 5, freezer: 90, pantry: 90 };
  return c[storage] != null ? c[storage] : 30;
}

// parse a user note. Distinguishes two kinds of statements:
//  - "days left":  "明天到期" / "还有3天" / "3天内吃完" / "已过期"
//  - "age":        "6天前买的" / "3天前放入"
// Returns { daysLeft: number|null, age: number|null }
export function parseExpiryNote(text) {
  const s = String(text || '').trim();
  if (!s) return { daysLeft: null, age: null };
  if (/已过期|过期了|坏了|变质/.test(s)) return { daysLeft: -1, age: null };
  if (/今天到期|今天就/.test(s)) return { daysLeft: 0, age: null };
  if (/明天到期|明晚/.test(s)) return { daysLeft: 1, age: null };
  if (/后天/.test(s)) return { daysLeft: 2, age: null };
  const ageM = s.match(/(\d+(?:\.\d+)?)\s*天前/);
  if (ageM) return { daysLeft: null, age: Math.floor(parseFloat(ageM[1])) };
  const m = s.match(/(\d+(?:\.\d+)?)\s*天/);
  if (m) return { daysLeft: Math.floor(parseFloat(m[1])), age: null };
  return { daysLeft: null, age: null };
}

// legacy wrapper
export function parseExpiryDays(text) {
  return parseExpiryNote(text).daysLeft;
}

function ageDays(created_at) {
  if (!created_at) return 0;
  let t = String(created_at);
  if (!t.includes('T') && !t.includes('Z') && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t)) t = t.replace(' ', 'T') + 'Z'; // SQLite UTC
  const ts = Date.parse(t);
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / DAY));
}

export function assessItem(item, lang) {
  const canon = canonicalName(item.name);
  const storage = ['fridge', 'freezer', 'pantry'].includes(item.storage) ? item.storage : 'fridge';
  const shelf = shelfDays(canon, item.category, storage);
  let age = ageDays(item.created_at);
  const noteInfo = parseExpiryNote(item.expiry_text);

  // a "N天前买的" note tells us real age — take the larger of DB age vs note age
  if (noteInfo.age != null) age = Math.max(age, noteInfo.age);

  // days left: prefer the user's explicit "还有N天"-style note, else shelf minus age
  let daysLeft;
  if (noteInfo.daysLeft != null) daysLeft = noteInfo.daysLeft;
  else daysLeft = shelf - age;

  let status;
  if (daysLeft < 0) status = 'expired';
  else if (daysLeft <= 1) status = 'check';
  else if (daysLeft <= Math.max(2, Math.round(shelf * 0.3))) status = 'use-soon';
  else if (age >= Math.max(1, Math.round(shelf * 0.5))) status = 'ok';
  else status = 'fresh';

  const name = ingDisplay(canon, lang);
  const noteKey = { fresh: 'fresh.note.fresh', ok: 'fresh.note.ok', 'use-soon': 'fresh.note.use-soon', check: 'fresh.note.check', expired: 'fresh.note.expired' }[status];
  const note = st(lang, noteKey, {
    name, d: age, where: st(lang, 'where.' + storage), shelf,
  });

  return { id: item.id, name, status, days: age, shelf, storage, note, expiry_text: item.expiry_text || null };
}

export function assessFreshness(ingredients, lang) {
  if (!ingredients.length) return { items: [], summary: st(lang, 'fresh.empty') };
  const items = ingredients.map(i => assessItem(i, lang));
  const urgent = items.filter(x => x.status === 'check' || x.status === 'expired').length;
  const soon = items.filter(x => x.status === 'use-soon').length;
  return { items, summary: st(lang, 'fresh.summary', { n: items.length, expired: urgent, soon }) };
}
