// Bilingual (en / zh-CN) vocabulary + server-side message strings.
// Single source of truth for:
//   · display-name mapping (ingredient / recipe / category / storage / difficulty / tag)
//   · server-side localized messages (st())
// IMPORTANT: display layer only — the database always stores original names.
// Switching UI language must never mutate stored data.

export const LANGS = ['en', 'zh-CN'];

export function normLang(l) {
  l = String(l || '').toLowerCase();
  if (l.startsWith('zh')) return 'zh-CN';
  if (l.startsWith('en')) return 'en';
  return null;
}

// ---------- language detection (mixed text) ----------
export function detectLang(text) {
  const t = String(text || '');
  const latin = (t.match(/[a-zA-Z]+/g) || []).length;
  const cjk = (t.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (latin === 0 && cjk === 0) return 'zh-CN';
  if (cjk >= latin) return 'zh-CN';
  return 'en';
}

// ---------- ingredient names: canonical (stored) -> {en, zh} ----------
export const ING_NAMES = {
  山药: { en: 'Chinese yam', zh: '山药' },
  排骨: { en: 'Pork ribs', zh: '排骨' },
  鸡蛋: { en: 'Eggs', zh: '鸡蛋' },
  香菇: { en: 'Shiitake mushrooms', zh: '香菇' },
  平菇: { en: 'Oyster mushrooms', zh: '平菇' },
  金针菇: { en: 'Enoki mushrooms', zh: '金针菇' },
  杏鲍菇: { en: 'King oyster mushrooms', zh: '杏鲍菇' },
  木耳: { en: 'Wood ear mushrooms', zh: '木耳' },
  大米: { en: 'Rice', zh: '大米' },
  小米: { en: 'Millet', zh: '小米' },
  面条: { en: 'Noodles', zh: '面条' },
  饺子: { en: 'Dumplings', zh: '饺子' },
  馄饨: { en: 'Wontons', zh: '馄饨' },
  粉丝: { en: 'Glass noodles', zh: '粉丝' },
  面粉: { en: 'Flour', zh: '面粉' },
  面包: { en: 'Bread', zh: '面包' },
  土豆: { en: 'Potatoes', zh: '土豆' },
  番茄: { en: 'Tomatoes', zh: '番茄' },
  黄瓜: { en: 'Cucumber', zh: '黄瓜' },
  白菜: { en: 'Chinese cabbage', zh: '白菜' },
  生菜: { en: 'Lettuce', zh: '生菜' },
  油菜: { en: 'Bok choy', zh: '油菜' },
  菠菜: { en: 'Spinach', zh: '菠菜' },
  韭菜: { en: 'Garlic chives', zh: '韭菜' },
  芹菜: { en: 'Celery', zh: '芹菜' },
  西兰花: { en: 'Broccoli', zh: '西兰花' },
  花菜: { en: 'Cauliflower', zh: '花菜' },
  胡萝卜: { en: 'Carrots', zh: '胡萝卜' },
  南瓜: { en: 'Pumpkin', zh: '南瓜' },
  冬瓜: { en: 'Winter melon', zh: '冬瓜' },
  白萝卜: { en: 'Daikon', zh: '白萝卜' },
  豆角: { en: 'Green beans', zh: '豆角' },
  茄子: { en: 'Eggplant', zh: '茄子' },
  青椒: { en: 'Bell peppers', zh: '青椒' },
  洋葱: { en: 'Onion', zh: '洋葱' },
  娃娃菜: { en: 'Baby cabbage', zh: '娃娃菜' },
  红薯: { en: 'Sweet potatoes', zh: '红薯' },
  芋头: { en: 'Taro', zh: '芋头' },
  莲藕: { en: 'Lotus root', zh: '莲藕' },
  玉米: { en: 'Corn', zh: '玉米' },
  豌豆: { en: 'Peas', zh: '豌豆' },
  西葫芦: { en: 'Zucchini', zh: '西葫芦' },
  秋葵: { en: 'Okra', zh: '秋葵' },
  卷心菜: { en: 'Cabbage', zh: '卷心菜' },
  茼蒿: { en: 'Crown daisy greens', zh: '茼蒿' },
  油麦菜: { en: 'Chinese lettuce', zh: '油麦菜' },
  芦笋: { en: 'Asparagus', zh: '芦笋' },
  葱: { en: 'Scallions', zh: '葱' },
  姜: { en: 'Ginger', zh: '姜' },
  蒜: { en: 'Garlic', zh: '蒜' },
  猪肉: { en: 'Pork', zh: '猪肉' },
  猪肉末: { en: 'Minced pork', zh: '猪肉末' },
  牛肉: { en: 'Beef', zh: '牛肉' },
  羊肉: { en: 'Lamb', zh: '羊肉' },
  鸡肉: { en: 'Chicken', zh: '鸡肉' },
  鸡腿: { en: 'Chicken drumsticks', zh: '鸡腿' },
  鸡翅: { en: 'Chicken wings', zh: '鸡翅' },
  鸭肉: { en: 'Duck', zh: '鸭肉' },
  鲈鱼: { en: 'Sea bass', zh: '鲈鱼' },
  虾: { en: 'Shrimp', zh: '虾' },
  虾仁: { en: 'Peeled shrimp', zh: '虾仁' },
  豆腐: { en: 'Tofu', zh: '豆腐' },
  腐竹: { en: 'Dried tofu skin', zh: '腐竹' },
  豆浆: { en: 'Soy milk', zh: '豆浆' },
  牛奶: { en: 'Milk', zh: '牛奶' },
  酸奶: { en: 'Yogurt', zh: '酸奶' },
  奶酪: { en: 'Cheese', zh: '奶酪' },
  黄油: { en: 'Butter', zh: '黄油' },
  培根: { en: 'Bacon', zh: '培根' },
  火腿: { en: 'Ham', zh: '火腿' },
  腊肠: { en: 'Chinese sausage', zh: '腊肠' },
  红枣: { en: 'Red dates', zh: '红枣' },
  枸杞: { en: 'Goji berries', zh: '枸杞' },
  海带: { en: 'Kelp', zh: '海带' },
  紫菜: { en: 'Seaweed (laver)', zh: '紫菜' },
  花生: { en: 'Peanuts', zh: '花生' },
  瓜子: { en: 'Seeds', zh: '瓜子' },
  苹果: { en: 'Apples', zh: '苹果' },
  橙子: { en: 'Oranges', zh: '橙子' },
  香蕉: { en: 'Bananas', zh: '香蕉' },
  草莓: { en: 'Strawberries', zh: '草莓' },
  葡萄: { en: 'Grapes', zh: '葡萄' },
  西瓜: { en: 'Watermelon', zh: '西瓜' },
  柠檬: { en: 'Lemons', zh: '柠檬' },
  牛油果: { en: 'Avocado', zh: '牛油果' },
  桃子: { en: 'Peaches', zh: '桃子' },
  梨: { en: 'Pears', zh: '梨' },
};

// extra English aliases (besides the main EN name) used by the parser
export const ING_EN_EXTRA = {
  山药: ['nagaimo', 'yam'],
  排骨: ['spare ribs', 'ribs'],
  香菇: ['shiitake'],
  大米: ['white rice', 'rice'],
  面条: ['noodle', 'pasta', 'udon'],
  土豆: ['potato'],
  番茄: ['tomato'],
  黄瓜: ['cucumbers'],
  油菜: ['pak choi', 'pakchoi'],
  胡萝卜: ['carrot'],
  玉米: ['corn on the cob', 'maize'],
  西兰花: ['broccolis'],
  白萝卜: ['radish', 'daikon radish'],
  豆角: ['green bean', 'string beans'],
  青椒: ['green pepper', 'bell pepper', 'pepper'],
  洋葱: ['onions'],
  红薯: ['sweet potato', 'yam sweet potato'],
  南瓜: ['pumpkins', 'squash'],
  猪肉: ['pork shoulder', 'pork belly'],
  猪肉末: ['ground pork', 'minced pork'],
  牛肉: ['beef slices', 'brisket'],
  羊肉: ['lamb chops', 'mutton'],
  鸡肉: ['chicken breast', 'chicken thigh', 'whole chicken'],
  鸡腿: ['drumstick', 'thighs'],
  鸡翅: ['wings', 'chicken wing'],
  鲈鱼: ['fish', 'perch'],
  虾: ['prawns', 'shrimps', 'prawn'],
  豆腐: ['tofu block', 'silken tofu'],
  牛奶: ['fresh milk'],
  酸奶: ['yogurt cup'],
  奶酪: ['cheese block', 'cheddar'],
  腊肠: ['lap cheong', 'sausage'],
  白菜: ['napa cabbage', 'cabbage'],
  菠菜: ['baby spinach', 'leaves of spinach'],
  韭菜: ['chives', 'chive'],
  芹菜: ['celery stalks'],
  木耳: ['black fungus', 'wood ear'],
  金针菇: ['enoki', 'enokitake'],
  杏鲍菇: ['king oyster mushroom'],
  平菇: ['oyster mushroom'],
  粉丝: ['vermicelli'],
  面粉: ['wheat flour'],
  鸡蛋: ['egg'],
  葱: ['scallion', 'green onion', 'spring onion'],
  姜: ['ginger root', 'ginger slice'],
  蒜: ['garlic clove', 'garlic cloves'],
  苹果: ['apple'],
  橙子: ['orange'],
  香蕉: ['banana'],
  草莓: ['strawberry'],
  葡萄: ['grape'],
  西瓜: ['watermelon slice'],
  柠檬: ['lemon'],
  牛油果: ['avocados', 'guacamole base'],
  桃子: ['peach'],
  梨: ['pear'],
  花生: ['peanut'],
  红枣: ['jujube', 'dried dates'],
  枸杞: ['goji berry', 'wolfberry'],
  海带: ['seaweed', 'kelp strip'],
  紫菜: ['nori', 'dried seaweed'],
};

// ---------- builtin recipe names: CN (stored) -> EN display ----------
export const RECIPE_EN = {
  '山药排骨汤': 'Chinese Yam & Pork Rib Soup',
  '山药排骨粥': 'Yam, Pork Rib & Rice Porridge',
  '清炒山药': 'Stir-fried Chinese Yam',
  '山药炒木耳': 'Yam with Wood Ear Mushrooms',
  '山药蛋花汤': 'Yam & Egg Drop Soup',
  '山药小米粥': 'Yam & Millet Porridge',
  '粉蒸排骨': 'Steamed Pork Ribs with Rice Flour',
  '土豆炖排骨': 'Braised Pork Ribs with Potatoes',
  '冬瓜排骨汤': 'Winter Melon & Pork Rib Soup',
  '排骨玉米胡萝卜汤': 'Pork Rib, Corn & Carrot Soup',
  '萝卜炖排骨': 'Braised Pork Ribs with Daikon',
  '红烧排骨': 'Red-Braised Pork Ribs',
  '香菇炒蛋': 'Shiitake & Egg Stir-fry',
  '香菇豆腐汤': 'Shiitake & Tofu Soup',
  '香菇炖鸡': 'Braised Chicken with Shiitake',
  '香菇滑鸡饭': 'Steamed Rice with Silky Chicken & Shiitake',
  '香菇肉酱拌面': 'Noodles with Shiitake & Meat Sauce',
  '番茄炒蛋': 'Tomato & Egg Stir-fry',
  '鸡蛋羹': 'Steamed Egg Custard',
  '青椒炒蛋': 'Bell Pepper & Egg Stir-fry',
  '韭菜炒鸡蛋': 'Garlic Chive & Egg Stir-fry',
  '番茄蛋花汤': 'Tomato & Egg Drop Soup',
  '醋溜土豆丝': 'Vinegar-tossed Shredded Potato',
  '蒜蓉西兰花': 'Broccoli with Garlic',
  '蒜蓉生菜': 'Lettuce with Garlic',
  '干煸豆角': 'Dry-fried Green Beans',
  '麻婆豆腐（家常版）': 'Mapo Tofu (homestyle)',
  '回锅肉': 'Twice-Cooked Pork',
  '可乐鸡翅': 'Cola Chicken Wings',
  '清蒸鲈鱼': 'Steamed Sea Bass',
  '白灼虾': 'Blanched Shrimp',
  '手撕鸡（凉拌）': 'Hand-Shredded Chicken (cold salad)',
  '山药炖羊肉': 'Braised Lamb with Chinese Yam',
  '米饭': 'Steamed Rice',
  '番茄鸡蛋面': 'Tomato & Egg Noodles',
  '南瓜焖饭': 'Braised Rice with Pumpkin',
  '蒜蓉粉丝娃娃菜': 'Baby Cabbage & Glass Noodles with Garlic',
  '小米南瓜粥': 'Millet & Pumpkin Porridge',
  '紫菜蛋花汤': 'Seaweed & Egg Drop Soup',
};

// EN display name -> stored (Chinese) name, for resolving spoken English dish names
export const RECIPE_EN_REVERSE = Object.fromEntries(Object.entries(RECIPE_EN).map(([cn, en]) => [en, cn]));

// Display-layer English one-liners for builtin recipe descriptions.
// Used only when the UI language is English; original Chinese text is never modified.
export const RECIPE_DESC_EN = {
  '山药排骨汤': 'A classic home-style soup — soft yam, tender ribs, a sweet clean broth.',
  '山药排骨粥': 'Rib soup turned into porridge — gentler on the stomach, great for breakfast or recovery.',
  '清炒山药': 'A crisp, refreshing stir-fry on the table in five minutes.',
  '山药炒木耳': 'Low-calorie, crunchy veggie stir-fry — a balanced light dish.',
  '山药蛋花汤': 'A 10-minute quick soup: yam slices with delicate egg ribbons.',
  '山药小米粥': 'The classic stomach-friendly pair — smooth, silky, comforting for breakfast.',
  '粉蒸排骨': 'Ribs steamed in seasoned rice flour, soft and savory; even better over sweet potato.',
  '土豆炖排骨': 'Potatoes melt into creaminess, ribs fall off the bone — a rice destroyer.',
  '冬瓜排骨汤': 'The most comforting summer soup — sweet winter melon, light clear broth.',
  '排骨玉米胡萝卜汤': 'Kids\' favorite sweet soup — corn and carrots bring natural sweetness.',
  '萝卜炖排骨': 'Daikon soaks up all the savory flavor — warming, clear broth for cold seasons.',
  '红烧排骨': 'Glossy red-braised ribs, balanced salty-sweet — the star of the table.',
  '香菇炒蛋': 'Egg aroma meets mushroom umami — a 10-minute quick dish.',
  '香菇豆腐汤': 'The ceiling of vegetarian soups — fresh, light, starts in five minutes.',
  '香菇炖鸡': 'Shiitakes soak up the chicken broth\'s flavor — nourishing in one pot.',
  '香菇滑鸡饭': 'One-button rice cooker meal — silky chicken and fragrant shiitake over rice.',
  '香菇肉酱拌面': 'Noodles in a rich, savory shiitake & meat sauce — pure weekend satisfaction.',
  '番茄炒蛋': 'The #1 national home-cooked dish — tangy, sweet, always a win.',
  '鸡蛋羹': 'Steamed egg custard as silky as tofu — loved by all ages.',
  '青椒炒蛋': 'A quick rice companion — fresh bell pepper with perfectly set eggs.',
  '韭菜炒鸡蛋': 'The taste of spring — garlic chives need a fast, hot stir-fry.',
  '番茄蛋花汤': 'The fastest soup there is — appetizing and light, done in 10 minutes.',
  '醋溜土豆丝': 'Crisp, tangy, aromatic shredded potato — a classic stir-fry.',
  '蒜蓉西兰花': 'Blanched then wok-fried with garlic — stays bright green and nutritious.',
  '蒜蓉生菜': 'Lettuce flash-fried over high heat — crisp and fresh on the table in 3 minutes.',
  '干煸豆角': 'Fried until wrinkled and smoky — five stars for how well it goes with rice.',
  '麻婆豆腐（家常版）': 'A milder homestyle mapo tofu — savory, slightly numbing-spicy, built for rice.',
  '回锅肉': 'A Sichuan classic — pork slices with crisp garlic chives; a rice destroyer.',
  '可乐鸡翅': 'Zero-fail cola chicken wings — caramel color, just-right sweetness.',
  '清蒸鲈鱼': 'The simplest preparation, all about timing — tender, non-fishy sea bass.',
  '白灼虾': 'Blanched at peak freshness — the dipping sauce is the soul.',
  '手撕鸡（凉拌）': 'Poached chicken shredded by hand and tossed in dressing — light and easy.',
  '山药炖羊肉': 'A warming, nourishing lamb braise — yam makes the broth mellow.',
  '米饭': 'A perfect pot of rice is the foundation of every Chinese meal.',
  '番茄鸡蛋面': 'A warm bowl of tomato & egg noodles — fixes any bad mood.',
  '南瓜焖饭': 'Pumpkin sweetness soaks into the rice — one pot, one meal.',
  '蒜蓉粉丝娃娃菜': 'Steamed baby cabbage with glass noodles and garlic — sweet, fragrant, beautiful.',
  '小米南瓜粥': 'Golden, silky millet & pumpkin porridge — a warm breakfast bowl.',
  '紫菜蛋花汤': 'A five-minute soup so fresh it makes your eyebrows fly off.',
};

// stored counter/weight unit -> display per language (quantity display only; stored data never changes)
export const UNITS = {
  克: { en: 'g' }, 千克: { en: 'kg' }, 公斤: { en: 'kg' }, 毫升: { en: 'ml' },
  斤: { en: '500g' }, 两: { en: '50g' },
  个: { en: 'pc' }, 只: { en: 'pc' }, 块: { en: 'chunk' }, 节: { en: 'pc' },
  根: { en: 'stalk' }, 条: { en: 'strip' }, 片: { en: 'slice' }, 颗: { en: 'pc' },
  朵: { en: 'bloom' }, 瓣: { en: 'clove' }, 把: { en: 'bunch' }, 碗: { en: 'bowl' },
  杯: { en: 'cup' }, 袋: { en: 'bag' }, 包: { en: 'pack' }, 盒: { en: 'box' },
  瓶: { en: 'bottle' }, 捆: { en: 'bunch' }, 头: { en: 'head' }, 串: { en: 'skewer' },
  张: { en: 'sheet' }, 份: { en: 'serving' }, 罐: { en: 'can' },
};

// ---------- vocabularies (stored value -> display per language) ----------
export const CATEGORIES = {
  '蔬菜': { en: 'Vegetables' }, '肉类': { en: 'Meat' }, '蛋类': { en: 'Eggs' },
  '水产': { en: 'Seafood' }, '菌菇': { en: 'Mushrooms' }, '主食': { en: 'Staples' },
  '豆制品': { en: 'Tofu & beans' }, '豆腐': { en: 'Tofu' }, '调味': { en: 'Seasonings' },
  '调料': { en: 'Seasonings' }, '水果': { en: 'Fruit' }, '饮品': { en: 'Drinks' },
  '蛋奶': { en: 'Dairy & eggs' }, '干货': { en: 'Dried goods' }, '零食': { en: 'Snacks' },
};
export const STORAGES = {
  fridge: { en: 'Refrigerated', zh: '冷藏' },
  freezer: { en: 'Frozen', zh: '冷冻' },
  pantry: { en: 'Pantry', zh: '干货' },
};
export const DIFFICULTIES = {
  '简单': { en: 'Easy' }, '中等': { en: 'Medium' }, '较难': { en: 'Hard' },
};
export const MOODS = {
  '汤': { en: 'Soup' }, '粥': { en: 'Porridge' }, '清淡': { en: 'Light' },
  '快手': { en: 'Quick' }, '辣': { en: 'Spicy' }, '家常': { en: 'Homestyle' },
};
export const TAGS = {
  '汤': { en: 'Soup' }, '粥': { en: 'Porridge' }, '清淡': { en: 'Light' },
  '营养': { en: 'Nourishing' }, '养胃': { en: 'Stomach-friendly' }, '暖身': { en: 'Warming' },
  '暖胃': { en: 'Warming' }, '快手': { en: 'Quick' }, '炒菜': { en: 'Stir-fry' },
  '蒸': { en: 'Steamed' }, '蒸炒': { en: 'Steam-fried' }, '下饭': { en: 'Rice-friendly' },
  '炖': { en: 'Braised' }, '焖': { en: 'Simmered' }, '消暑': { en: 'Heat-clearing' },
  '秋冬': { en: 'Winter' }, '红烧': { en: 'Red-braised' }, '硬菜': { en: 'Heartier' },
  '素食': { en: 'Vegetarian' }, '国民菜': { en: 'Crowd-pleaser' }, '早餐': { en: 'Breakfast' },
  '健康': { en: 'Healthy' }, '香辣': { en: 'Spicy' }, '辣': { en: 'Spicy' },
  '甜口': { en: 'Sweet' }, '宴客': { en: 'Entertaining' }, '凉菜': { en: 'Cold dish' },
  '夏日常备': { en: 'Summer staple' }, '滋补': { en: 'Tonifying' }, '电饭煲': { en: 'Rice cooker' },
  '汤面': { en: 'Noodle soup' }, '主食': { en: 'Staple' }, '家常菜': { en: 'Homestyle' },
  '简单': { en: 'Easy' }, '排骨': { en: 'Pork ribs' }, '山药': { en: 'Chinese yam' },
  '鸡': { en: 'Chicken' }, '鱼': { en: 'Fish' }, '面': { en: 'Noodles' }, '饭': { en: 'Rice' },
  '甜': { en: 'Sweet' }, '炒': { en: 'Stir-fried' }, '想做': { en: 'Want to try' },
  '做过': { en: 'Cooked' }, '家常': { en: 'Homestyle' },
};

// display helpers
export function ingDisplay(canonical, lang) {
  const m = ING_NAMES[canonical];
  if (!m) return canonical;
  return lang === 'en' ? m.en : (m.zh || canonical);
}
export function recipeDisplay(name, lang) {
  const e = RECIPE_EN[name];
  if (!e) return name;
  return lang === 'en' ? e : name;
}
export function vocabDisplay(map, value, lang) {
  if (value == null) return '';
  const m = map[value];
  if (!m) return String(value);
  if (lang === 'en') return m.en != null ? m.en : (m.zh || String(value));
  return m.zh != null ? m.zh : String(value);
}

// ---------- server-side localized strings ----------
// key -> { 'zh-CN': ..., 'en': ... } ; st(lang, key, params)
const S = {
  // freshness
  'fresh.fresh': { 'zh-CN': '新鲜', en: 'Fresh' },
  'fresh.ok': { 'zh-CN': '状态正常', en: 'Good' },
  'fresh.use-soon': { 'zh-CN': '尽快使用', en: 'Use soon' },
  'fresh.check': { 'zh-CN': '建议检查', en: 'Check it' },
  'fresh.expired': { 'zh-CN': '可能已过期', en: 'Likely past best' },
  'fresh.note.fresh': { 'zh-CN': '{name} 状态不错，放心使用', en: 'Looks fresh — good to use ({name})' },
  'fresh.note.ok': { 'zh-CN': '{name} 已存放 {d} 天，尽快安排食用', en: 'Stored {d} day(s) — plan to use it soon ({name})' },
  'fresh.note.use-soon': { 'zh-CN': '{name} 已存放 {d} 天（{where} 建议 {shelf} 天内用完），建议优先使用', en: '{d} day(s) old, best within ~{shelf} days ({where}) — use this one first ({name})' },
  'fresh.note.check': { 'zh-CN': '{name} 接近建议食用期限，使用前请检查状态（气味/颜色/质地）', en: 'Near its best-by window — check smell/color/texture before using ({name})' },
  'fresh.note.expired': { 'zh-CN': '{name} 可能已过最佳期限，请仔细检查，有异味或变色请丢弃', en: 'Likely past its best date — inspect carefully; discard if it smells or looks off ({name})' },
  'fresh.expiry': { 'zh-CN': '备注：{text}', en: 'Note: {text}' },
  'fresh.empty': { 'zh-CN': '冰箱还是空的，没有可以评估的食材', en: 'Fridge is empty — nothing to assess yet' },
  'fresh.summary': { 'zh-CN': '共 {n} 样食材：{expired} 样需检查，{soon} 样建议尽快吃', en: '{n} item(s): {expired} to check, {soon} to use soon' },
  'where.fridge': { 'zh-CN': '冷藏', en: 'refrigerated' },
  'where.freezer': { 'zh-CN': '冷冻', en: 'frozen' },
  'where.pantry': { 'zh-CN': '干货存放', en: 'in the pantry' },

  // audit
  'audit.title': { 'zh-CN': '冰箱体检报告', en: 'Fridge Audit Report' },
  'audit.total': { 'zh-CN': '共 {n} 样食材（冷藏 {a} · 冷冻 {b} · 干货 {c}）', en: '{n} item(s) ({a} refrigerated · {b} frozen · {c} pantry)' },
  'audit.priority': { 'zh-CN': '建议优先处理', en: 'Use these first' },
  'audit.makeable': { 'zh-CN': '现在就能做的菜', en: 'You can cook right now' },
  'audit.unused': { 'zh-CN': '暂无食谱用到的食材', en: 'Not used by any recipe yet' },
  'audit.suggestions': { 'zh-CN': '小建议', en: 'Suggestions' },
  'audit.sug.freeze': { 'zh-CN': '{name} 适合冷冻：可分装后冷冻，延长保存期', en: '{name} freezes well — portion it out to extend freshness' },
  'audit.sug.leafy': { 'zh-CN': '{name} 是叶菜，建议 {d} 天内吃完，或焯水后冷冻', en: '{name} is leafy — eat within ~{d} days, or blanch & freeze' },
  'audit.sug.unused': { 'zh-CN': '{name} 在你的食谱库里还没出场，可以导入一道新菜', en: '{name} isn\u2019t in any of your recipes yet \u2014 try importing a new one' },
  'audit.empty': { 'zh-CN': '冰箱是空的：先告诉我你有哪些食材吧', en: 'Fridge is empty — tell me what you have to start' },
  'audit.makeable.empty': { 'zh-CN': '现有食材暂时还凑不出一整道菜', en: 'Not enough for a full dish yet' },
  'audit.unused.empty': { 'zh-CN': '所有食材都有食谱可用 👍', en: 'Every ingredient has a recipe to use it 👍' },
  'audit.noFresh': { 'zh-CN': '没有需要优先处理的食材，状态都还不错', en: 'Nothing needs attention — all in good shape' },

  // shopping
  'shopping.title': { 'zh-CN': '购物清单', en: 'Shopping list' },
  'shopping.intro': { 'zh-CN': '要做出这些推荐的菜，还需要：', en: 'To make the suggested dishes, you still need:' },
  'shopping.in': { 'zh-CN': '用于 {n} 道菜', en: 'for {n} dish(es)' },
  'shopping.amount': { 'zh-CN': '约 {amount}', en: 'about {amount}' },
  'shopping.empty': { 'zh-CN': '推荐里的菜食材都齐了，直接开火！', en: 'Everything for the suggested dishes is in the fridge — go cook!' },
  'shopping.none': { 'zh-CN': '冰箱是空的，先添加食材再试', en: 'Fridge is empty — add ingredients first' },

  // recommend / combo
  'rec.empty': { 'zh-CN': '冰箱还是空的，先告诉我你有什么食材吧', en: 'Fridge is still empty — tell me what you have!' },
  'rec.reason.ready': { 'zh-CN': '现有食材就够了，可以直接开火', en: 'You have everything — fire it up' },
  'rec.reason.missing': { 'zh-CN': '只差 {n} 样', en: 'Only {n} item(s) short' },
  'rec.reason.idea': { 'zh-CN': '灵感推荐，可以按口味调整', en: 'For inspiration — adjust to taste' },
  'rec.shortage.hard': { 'zh-CN': '「{name}」的量可能不够（需要约 {need} 克，现有约 {have} 克），建议做小份', en: 'You may not have enough {name} (need ~{need} g, have ~{have} g) — try a small batch' },
  'rec.shortage.soft': { 'zh-CN': '「{name}」的量偏少，建议做小份', en: 'A bit low on {name} — try a small batch' },
  'rec.reason.shortage': { 'zh-CN': '食材基本够，注意用量', en: 'Mostly covered — keep portions small' },
  'rec.still.need': { 'zh-CN': '还需要：{items}', en: 'Still need: {items}' },
  'combo.title': { 'zh-CN': '今晚可以这样安排', en: 'Tonight could go like this' },
  'combo.role.soup': { 'zh-CN': '汤/粥', en: 'Soup/Porridge' },
  'combo.role.main': { 'zh-CN': '主菜', en: 'Main' },
  'combo.role.staple': { 'zh-CN': '主食', en: 'Staple' },
  'combo.role.dish': { 'zh-CN': '菜', en: 'Dish' },
  'combo.note.missing': { 'zh-CN': '这桌基本都能做，还差：{items}', en: 'Mostly cookable as-is — still missing: {items}' },
  'combo.note.full': { 'zh-CN': '这一桌能充分利用你现有的 {n} 种食材', en: 'This spread makes good use of {n} ingredients you have' },

  // inferred preferences
  'infer.like': { 'zh-CN': '你好像偏爱「{tag}」类（{n} 次点赞/收藏）', en: 'You seem to love "{tag}"-style dishes ({n} likes/saves)' },
  'infer.cooked': { 'zh-CN': '你经常做「{tag}」类（{n} 次）', en: 'You often cook "{tag}" dishes ({n} times)' },
  'infer.evidence.likes': { 'zh-CN': '{n} 次正反馈', en: '{n} positive signals' },
  'infer.evidence.cooked': { 'zh-CN': '{n} 次烹饪', en: 'cooked {n} times' },

  // natural-language action confirmations
  'act.ingredients': { 'zh-CN': '已把 {n} 种食材加入冰箱清单 🧊', en: 'Added {n} ingredient(s) to your fridge list 🧊' },
  'act.want': { 'zh-CN': '已把「{name}」加入想做清单 🎯', en: 'Added "{name}" to your want-to-try list 🎯' },
  'act.like.recipe': { 'zh-CN': '已把「{name}」标记为特别喜欢 ❤️，以后会多推荐类似的', en: 'Marked "{name}" as a favorite ❤️ — I\'ll recommend more like it' },
  'act.like.ing': { 'zh-CN': '记住啦，你喜欢 {name} ❤️', en: 'Got it — you love {name} ❤️' },
  'act.dislike': { 'zh-CN': '好的，以后少推荐「{name}」🙅', en: 'OK, I\'ll recommend "{name}" less 🙅' },
  'act.cooked': { 'zh-CN': '记下了！「{name}」+1 次烹饪记录 👨‍🍳', en: 'Noted! "{name}" — cooking count +1 👨‍🍳' },
  'act.pref': { 'zh-CN': '已记住：{content}', en: 'Remembered: {content}' },
  'act.unknown': { 'zh-CN': '抱歉，没太听懂这句话，可以换个说法试试', en: 'Sorry, I didn\'t quite catch that — try rephrasing?' },
  'act.likeDish.content': { 'zh-CN': '特别喜欢「{dish}」{more}', en: 'I really love {dish}{more}' },
  'act.dislikeDish.content': { 'zh-CN': '不喜欢「{dish}」，少推荐', en: 'Not a fan of {dish} — recommend less' },
  'act.likeIng.content': { 'zh-CN': '特别喜欢 {dish}', en: 'I really love {dish}' },
  'act.more': { 'zh-CN': '，希望多推荐同类', en: ', and please recommend more like it' },

  // feedback
  'fb.received': { 'zh-CN': '收到反馈，我会记住的', en: 'Feedback received — I\'ll remember it' },
  'fb.cooked': { 'zh-CN': '已记录你做过这道菜 👨‍🍳 下次会多推荐类似的', en: 'Cooking logged 👨‍🍳 I\'ll recommend similar dishes more' },
  'fb.star': { 'zh-CN': '已加入收藏 ⭐', en: 'Saved to favorites ⭐' },
  'fb.dislike': { 'zh-CN': '好的，以后会少推荐这道菜', en: 'OK, less of this dish going forward' },

  // preferences
  'pref.saved': { 'zh-CN': '偏好已保存', en: 'Preference saved' },
  'pref.remembered': { 'zh-CN': '已记住你的口味偏好：{content}', en: 'Preference noted: {content}' },
  'pref.remembered.dislike': { 'zh-CN': '已记住，以后会少推荐：{content}', en: 'Noted — I\'ll steer clear: {content}' },
  // preference contents produced by the EN rule parser (stored in user's language)
  'pref.cn.likeDish': { 'zh-CN': '喜欢「{dish}」{more}', en: 'I like {dish}{more}' },
  'pref.cn.dislikeDish': { 'zh-CN': '不喜欢「{dish}」，以后少推荐', en: 'I don\'t like {dish} — recommend less' },
  'pref.cn.likeIng': { 'zh-CN': '喜欢吃 {ing}', en: 'I like eating {ing}' },
  'pref.cn.dislikeIng': { 'zh-CN': '不喜欢吃 {ing}', en: 'I don\'t like eating {ing}' },
  'pref.en.likeDish': { 'zh-CN': '喜欢「{dish}」{more}', en: 'I like {dish}{more}' },
  'pref.en.dislikeDish': { 'zh-CN': '不喜欢「{dish}」，少推荐', en: 'I don\'t like {dish} — recommend less' },
  'pref.en.likeIng': { 'zh-CN': '喜欢吃 {ing}', en: 'I like eating {ing}' },
  'pref.en.dislikeIng': { 'zh-CN': '不喜欢吃 {ing}', en: 'I don\'t like eating {ing}' },
  'pref.en.qingdan': { 'zh-CN': '口味偏清淡，少油少盐', en: 'I prefer light cooking — less oil & salt' },
  'pref.en.soup': { 'zh-CN': '喜欢有汤的菜', en: 'I like dishes with soup' },
  'pref.en.porridge': { 'zh-CN': '喜欢粥类', en: 'I like porridge / congee' },
  'pref.en.quick': { 'zh-CN': '喜欢简单快手的做法', en: 'I like quick, easy recipes' },
  'pref.en.notComplex': { 'zh-CN': '不喜欢步骤太复杂的菜', en: 'I avoid overly complicated steps' },
  'pref.en.multi': { 'zh-CN': '喜欢一餐能利用多种食材的菜', en: 'I like meals that use up several ingredients' },
  'pref.en.rice': { 'zh-CN': '喜欢下饭菜', en: 'I like rice-friendly dishes' },
  'pref.en.healthy': { 'zh-CN': '偏好健康低负担的吃法', en: 'I prefer healthy, light-on-the-stomach eating' },
  'pref.en.sweet': { 'zh-CN': '不太喜欢太甜的口味', en: 'I don\'t like it too sweet' },
  'pref.en.spicy': { 'zh-CN': '喜欢辣一点的口味', en: 'I like it a bit spicy' },
  'pref.cn.sweet': { 'zh-CN': '不太喜欢太{word}的口味', en: 'I don\'t like it too {word}' },
  'pref.cn.spicy': { 'zh-CN': '喜欢偏{word}一点的口味', en: 'I like it a bit {word}' },

  // API errors
  'err.text': { 'zh-CN': 'text 不能为空', en: '"text" is required' },
  'err.items': { 'zh-CN': 'items 不能为空', en: '"items" must not be empty' },
  'err.ing404': { 'zh-CN': '食材不存在', en: 'Ingredient not found' },
  'err.rec404': { 'zh-CN': '食谱不存在', en: 'Recipe not found' },
  'err.recName': { 'zh-CN': '食谱名称不能为空', en: 'Recipe name is required' },
  'err.builtinEdit': { 'zh-CN': '内置食谱不可修改，可复制一份后编辑', en: 'Built-in recipes can\'t be edited — copy one first' },
  'err.builtinDel': { 'zh-CN': '内置食谱不可删除', en: 'Built-in recipes can\'t be deleted' },
  'err.url': { 'zh-CN': '请粘贴一个有效的 http(s) 链接', en: 'Please paste a valid http(s) link' },
  'err.importText': { 'zh-CN': '请粘贴食谱文字内容', en: 'Please paste the recipe text' },
  'err.importNoExtract': { 'zh-CN': '抓取到页面但没能提取出有效食谱内容，请改用文字导入', en: 'Page fetched but no usable recipe found — please use text import' },
  'err.importNoExtract2': { 'zh-CN': '没能从文字中识别出食谱，请检查格式（可以写"菜名：食材/步骤"）', en: 'Could not recognize a recipe — check the format ("Dish name / Ingredients: … / Steps: …")' },
  'err.pref404': { 'zh-CN': '偏好不存在', en: 'Preference not found' },
  'err.say': { 'zh-CN': '请说点什么', en: 'Please say something' },
  'err.noPref': { 'zh-CN': '没有识别到偏好信息', en: 'No preference detected' },
  'err.fbType': { 'zh-CN': '无效的反馈类型', en: 'Invalid feedback type' },
  'err.collId': { 'zh-CN': '缺少 recipe_id', en: 'recipe_id is required' },
  'err.collStatus': { 'zh-CN': '无效状态', en: 'Invalid status' },
  'err.translate': { 'zh-CN': 'AI 翻译需要配置大模型（.env 设置 OPENAI_API_KEY 后重启）', en: 'AI translation needs an LLM key (set OPENAI_API_KEY in .env, then restart)' },
  'translate.partial': { 'zh-CN': '已用内置词表翻译了菜名和食材；步骤/贴士翻译需要配置大模型（.env 设置 OPENAI_API_KEY 后重启）', en: 'Dish & ingredient names translated from the built-in dictionary; steps/tips need an LLM (set OPENAI_API_KEY in .env, then restart)' },
  'translate.done': { 'zh-CN': '已翻译并保存', en: 'Translated and saved' },
  'err.server': { 'zh-CN': '服务器错误，请稍后再试', en: 'Server error — please try again' },
  'err.json': { 'zh-CN': '请求格式无效（JSON 解析失败）', en: 'Invalid request body (JSON parse failed)' },

  // url import
  'url.unreachable': { 'zh-CN': '无法访问该链接：{e}', en: 'Could not reach the link: {e}' },
  'url.http': { 'zh-CN': '页面返回 HTTP {code}（可能需要登录或被网站限制）', en: 'Page returned HTTP {code} (login required or blocked)' },
  'url.empty': { 'zh-CN': '页面内容为空（反爬限制或需要登录）', en: 'Page content is empty (anti-bot or login required)' },
  'url.structured': { 'zh-CN': '通过页面结构化数据成功提取', en: 'Extracted from the page\'s structured data' },
  'url.wall': { 'zh-CN': '该页面{wall}，没有真正的食谱正文（例如小红书笔记通常需要登录/在 APP 内查看）。请打开链接复制食谱文字，再用「文字导入」保存。', en: 'This page {wall}, so there is no real recipe body (Xiaohongshu notes usually need login / the app). Copy the text from the page and use "Import from text".' },
  'url.wall.login': { 'zh-CN': '提示需要登录', en: 'asks for login' },
  'url.wall.app': { 'zh-CN': '提示内容需在 APP 内查看', en: 'says the content is in-app only' },
  'url.short': { 'zh-CN': '页面需要登录或受反爬限制，无法读取正文（例如小红书通常要登录才能看内容）', en: 'Page needs login or is anti-bot protected (Xiaohongshu usually requires login)' },
  'url.noRecipe': { 'zh-CN': '页面可以访问，但没有识别到食谱内容（可能是登录墙、APP 提示页或无关页面）。请打开链接复制食谱文字，再用「文字导入」保存。', en: 'Page is reachable but no recipe content found (login wall, app notice, or unrelated page). Copy the text and use "Import from text".' },
  'url.partial': { 'zh-CN': '抓取到页面文字（未找到结构化数据，内容可能需要再确认）', en: 'Page text fetched (no structured data — please verify the content)' },
  'url.title': { 'zh-CN': '标题', en: 'Title' },
  'url.demoDisabled': { 'zh-CN': '共享演示环境已暂时关闭链接导入（防止服务器被滥用）。请直接复制食谱文字，用下方「文字导入」保存。', en: 'URL import is disabled in this shared public demo (it would let anyone point the server at any address). Copy the recipe text and use "Import from text" below instead.' },
  'rate.limited': { 'zh-CN': '操作太频繁，请稍等一分钟再试。', en: 'Too many requests — please wait a minute and try again.' },
  'url.staticDisabled': { 'zh-CN': '静态演示版本没有服务器，无法抓取网页链接。请直接复制食谱文字，用下方「文字导入」保存。', en: 'This static demo has no server, so it cannot fetch recipe pages from URLs. Copy the recipe text and use "Import from text" below instead.' },
};

export function st(lang, key, params = {}) {
  const entry = S[key];
  if (!entry) return key;
  const l = normLang(lang) || 'zh-CN';
  let s = entry[l] != null ? entry[l] : (entry['zh-CN'] != null ? entry['zh-CN'] : key);
  for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
