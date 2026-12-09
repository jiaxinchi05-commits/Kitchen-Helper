// Built-in Chinese home-cooked recipe library.
// Each recipe: name, emoji, tags, description, ingredients (essential main
// ingredients carry a rough `grams` estimate for quantity checks; seasonings
// are non-essential), steps, prep/cook time, difficulty, tips.
//
// `grams` = rough amount of this ingredient one serving of the dish needs.
// `unitGrams` = rough grams per unit, used when the inventory is counted
// in pieces ("3个鸡蛋" ≈ 150g).

const UNIT_GRAMS = {
  鸡蛋: 50, 排骨: 100, 山药: 150, 土豆: 150, 番茄: 150, 黄瓜: 150,
  玉米: 200, 胡萝卜: 100, 冬瓜: 200, 南瓜: 250, 萝卜: 200, 鸡腿: 150,
  鸡翅: 60, 鲈鱼: 500, 鱼: 500, 虾: 30, 豆腐: 100, 青菜: 150, 油菜: 150,
  西兰花: 200, 生菜: 150, 娃娃菜: 200, 豆角: 30, 韭菜: 30, 菠菜: 150,
  香菇: 8, 平菇: 30, 金针菇: 50, 杏鲍菇: 50, 木耳: 5, 红枣: 8, 枸杞: 5,
  肉末: 50, 猪肉: 50, 牛肉: 50, 羊肉: 50, 鸡肉: 60, 腊肉: 30, 香肠: 40,
  培根: 30, 火腿: 30, 牛奶: 200, 酸奶: 150, 大米: 10, 小米: 10, 面粉: 10,
  面条: 50, 粉丝: 30, 饺子: 50, 馄饨: 50, 面包: 60, 牛油果: 150,
};

export { UNIT_GRAMS };

// Ingredient shorthand: (name, amount, {essential=true, grams, optional note})
const I = (name, amount, o = {}) => ({
  name,
  amount,
  essential: o.essential !== false,
  grams: o.grams ?? null,
});

const R = (r) => ({
  description: '',
  image_emoji: '🍽️',
  origin: 'builtin',
  tags: [],
  tips: '',
  substitutions: '',
  ...r,
});

export const BUILTIN_RECIPES = [
  // ---------- 山药系列 ----------
  R({
    name: '山药排骨汤', image_emoji: '🥣', tags: ['汤', '清淡', '营养', '家常'],
    description: '经典家常汤品，山药软糯、排骨酥烂，汤头清甜不油腻。',
    ingredients: [
      I('排骨', '400克', { grams: 400 }),
      I('山药', '1-2节（约200克）', { grams: 200 }),
      I('姜', '3片'), I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅，加姜片和料酒，煮开焯水2分钟，捞出洗净。',
      '山药去皮切滚刀块（泡水防氧化），姜切片，葱打结。',
      '焯好的排骨放入砂锅，加足量清水，大火煮开后转小火炖40分钟。',
      '加入山药块，继续炖15-20分钟，直到山药软糯。',
      '出锅前加盐调味，撒上葱花即可。',
    ],
    prep_time: 10, cook_time: 60, difficulty: '简单',
    tips: '山药削皮时容易痒，可以戴手套；挑山药选表面有须根、拿起来沉的。',
    substitutions: '山药没有的话，可以用土豆或萝卜代替，汤照样好喝。',
  }),
  R({
    name: '山药排骨粥', image_emoji: '🍚', tags: ['粥', '清淡', '养胃', '暖身'],
    description: '把排骨汤的思路做成粥，更养胃好消化，适合早餐或病后恢复。',
    ingredients: [
      I('排骨', '300克', { grams: 300 }),
      I('山药', '1节（约150克）', { grams: 150 }),
      I('大米', '100克（约半碗）', { grams: 100 }),
      I('姜', '2片'),
      I('盐', '适量', { essential: false }), I('白胡椒粉', '少许', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅焯水，捞出备用。',
      '大米洗净，和排骨、姜片一起放入锅中，加足量水，大火煮开转小火熬40分钟。',
      '山药切小丁加入粥里，再煮15分钟至软烂。',
      '加盐、少许白胡椒粉调味，喜欢稠一点就继续小火收一收。',
    ],
    prep_time: 10, cook_time: 55, difficulty: '简单',
    tips: '想要更香，可以用焯排骨的水直接煮粥。',
    substitutions: '排骨可以换成鸡胸肉；山药换成小米也养胃。',
  }),
  R({
    name: '清炒山药', image_emoji: '🥗', tags: ['炒菜', '清淡', '快手'],
    description: '五分钟上桌的清爽小炒，脆嫩口感，搭配任何一餐都不出错。',
    ingredients: [
      I('山药', '1节（约250克）', { grams: 250 }),
      I('木耳', '5-6朵（提前泡发）'),
      I('胡萝卜', '半根', { essential: false }),
      I('蒜', '3瓣'),
      I('盐', '适量', { essential: false }), I('蚝油', '1勺', { essential: false }), I('淀粉', '少许', { essential: false }),
    ],
    steps: [
      '山药去皮切薄片，泡在淡盐水里防止变黑；木耳泡发撕小朵。',
      '锅烧热下油，爆香蒜片。',
      '下山药片大火快炒1分钟，加木耳、胡萝卜片再炒1分钟。',
      '加盐、一勺蚝油，勾薄芡，出锅。',
    ],
    prep_time: 10, cook_time: 5, difficulty: '简单',
    tips: '全程大火快炒，山药才脆。泡过水的山药下锅前用厨房纸吸一下水。',
  }),
  R({
    name: '山药炒木耳', image_emoji: '🍄', tags: ['炒菜', '清淡', '快手'],
    description: '低卡爽脆的素小炒，有荤有素搭配着吃刚好。',
    ingredients: [
      I('山药', '200克', { grams: 200 }),
      I('木耳', '30克（泡发后）', { grams: 30 }),
      I('胡萝卜', '半根', { essential: false }),
      I('蒜', '3瓣'), I('盐', '适量', { essential: false }), I('蚝油', '1勺', { essential: false }),
    ],
    steps: [
      '山药切薄片泡水，木耳泡发，胡萝卜切片。',
      '热锅冷油，蒜末爆香。',
      '下所有食材大火翻炒2分钟，加盐、蚝油调味出锅。',
    ],
    prep_time: 10, cook_time: 5, difficulty: '简单',
    tips: '这道菜适合"冰箱清道夫"——还有什么菌菇都可以往里加。',
  }),
  R({
    name: '山药蛋花汤', image_emoji: '🍲', tags: ['汤', '清淡', '快手'],
    description: '十分钟的快手汤，山药片配蛋花，鲜而不腻。',
    ingredients: [
      I('山药', '1节（约150克）', { grams: 150 }),
      I('鸡蛋', '2个', { grams: 100 }),
      I('姜', '1片', { essential: false }),
      I('盐', '适量', { essential: false }), I('香油', '几滴', { essential: false }), I('葱花', '少许', { essential: false }),
    ],
    steps: [
      '山药切薄片，锅中烧水加姜片和少许盐。',
      '水开下山药片煮3分钟。',
      '鸡蛋打散，缓缓淋入锅中，用勺子轻推成蛋花。',
      '加盐、滴香油、撒葱花，关火。',
    ],
    prep_time: 5, cook_time: 10, difficulty: '简单',
    tips: '淋蛋花时火要小一点，蛋花更细更嫩。',
  }),
  R({
    name: '山药小米粥', image_emoji: '🥛', tags: ['粥', '养胃', '清淡', '早餐'],
    description: '养胃经典组合，绵密顺滑，早餐一碗很舒服。',
    ingredients: [
      I('山药', '1节（约150克）', { grams: 150 }),
      I('小米', '100克（约半碗）', { grams: 100 }),
      I('大米', '50克', { essential: false, grams: 50 }),
      I('红枣', '3-4颗', { essential: false }),
    ],
    steps: [
      '小米（和大米）淘洗干净，山药切小丁。',
      '水烧开下米，大火煮开转小火熬30分钟。',
      '下山药丁再熬10-15分钟，煮到米油出来。',
      '喜欢甜的加两颗红枣一起熬。',
    ],
    prep_time: 5, cook_time: 45, difficulty: '简单',
    tips: '用烧开的水下锅，粥更不容易糊底，也更容易熬出米油。',
  }),

  // ---------- 排骨系列 ----------
  R({
    name: '粉蒸排骨', image_emoji: '🍖', tags: ['蒸', '下饭', '家常'],
    description: '米粉裹着排骨一起蒸，软烂入味，下面垫红薯更香。',
    ingredients: [
      I('排骨', '400克', { grams: 400 }),
      I('红薯', '1个', { grams: 200 }),
      I('蒸肉粉（或炒熟碾碎的大米）', '4大勺'),
      I('姜', '4片'), I('葱', '2根'),
      I('生抽', '2勺', { essential: false }), I('老抽', '半勺', { essential: false }),
      I('料酒', '1勺', { essential: false }), I('豆豉', '1勺', { essential: false }), I('盐', '少许', { essential: false }),
    ],
    steps: [
      '排骨剁小段，加姜葱、生抽、老抽、料酒、豆豉抓匀腌30分钟。',
      '腌好的排骨均匀裹上蒸肉粉。',
      '红薯去皮切厚片铺在碗底，排骨码在红薯上面。',
      '水开后上锅大火蒸40分钟。',
      '出锅倒扣装盘，撒葱花。',
    ],
    prep_time: 20, cook_time: 40, difficulty: '中等',
    tips: '没有蒸肉粉就用大米炒至微黄、碾成粗粉代替，加水拌到能裹住肉。',
    substitutions: '红薯可以换成土豆或南瓜垫底。',
  }),
  R({
    name: '土豆炖排骨', image_emoji: '🥔', tags: ['炖', '下饭', '家常'],
    description: '土豆炖到面乎乎的，排骨一抿就脱骨，下饭神器。',
    ingredients: [
      I('排骨', '300克', { grams: 300 }),
      I('土豆', '2个（约300克）', { grams: 300 }),
      I('胡萝卜', '1根', { essential: false }),
      I('姜', '3片'), I('葱', '1根'),
      I('生抽', '2勺', { essential: false }), I('老抽', '半勺', { essential: false }), I('料酒', '1勺', { essential: false }), I('盐', '适量', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅焯水，加姜片和料酒，煮开撇去浮沫，捞出。',
      '锅中少许油，下排骨翻炒，加生抽、老抽上色。',
      '加热水没过排骨，大火烧开转小火炖30分钟。',
      '加入土豆块、胡萝卜块，再炖15-20分钟至土豆软糯。',
      '加盐调味，大火收一下汤汁即可。',
    ],
    prep_time: 10, cook_time: 50, difficulty: '简单',
    tips: '一定要加热水炖肉，冷水会让肉发紧。',
  }),
  R({
    name: '冬瓜排骨汤', image_emoji: '🍉', tags: ['汤', '清淡', '消暑'],
    description: '夏天喝最舒服的一锅汤，冬瓜清甜，汤水清爽。',
    ingredients: [
      I('排骨', '300克', { grams: 300 }),
      I('冬瓜', '300克', { grams: 300 }),
      I('姜', '3片'),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅加料酒姜片焯水，捞出。',
      '冬瓜去皮去瓤切厚块。',
      '排骨入砂锅加足量水，小火炖30分钟。',
      '加冬瓜再炖15分钟，加盐调味。',
    ],
    prep_time: 10, cook_time: 45, difficulty: '简单',
    tips: '冬瓜煮到半透明就可以，煮太久会散。',
  }),
  R({
    name: '排骨玉米胡萝卜汤', image_emoji: '🌽', tags: ['汤', '营养', '家常'],
    description: '小朋友最爱的甜汤，玉米和胡萝卜让汤自带清甜。',
    ingredients: [
      I('排骨', '300克', { grams: 300 }),
      I('玉米', '1根', { grams: 200 }),
      I('胡萝卜', '1根', { grams: 100 }),
      I('姜', '3片'),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅焯水，捞出。',
      '玉米切段，胡萝卜滚刀块。',
      '所有材料入锅加足量水，大火煮开转小火炖50分钟。',
      '出锅前加盐。',
    ],
    prep_time: 10, cook_time: 50, difficulty: '简单',
    tips: '炖汤的水一次加足，中途加水会冲淡味道。',
  }),
  R({
    name: '萝卜炖排骨', image_emoji: '🥬', tags: ['汤', '家常', '秋冬'],
    description: '白萝卜吸满肉香，汤清味鲜，秋冬暖身必备。',
    ingredients: [
      I('排骨', '300克', { grams: 300 }),
      I('白萝卜', '300克', { grams: 300 }),
      I('姜', '3片'),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '排骨焯水后入锅，加姜片和足量水，小火炖30分钟。',
      '白萝卜切滚刀块加入，再炖20分钟。',
      '加盐调味，撒葱花。',
    ],
    prep_time: 10, cook_time: 50, difficulty: '简单',
    tips: '萝卜炖到用筷子能轻松扎透，甜度才出来。',
  }),
  R({
    name: '红烧排骨', image_emoji: '🍲', tags: ['红烧', '下饭', '硬菜'],
    description: '色泽红亮、咸甜适中的红烧排骨，餐桌主角。',
    ingredients: [
      I('排骨', '400克', { grams: 400 }),
      I('姜', '4片'), I('葱', '1根'),
      I('冰糖', '15克', { essential: false }),
      I('生抽', '2勺', { essential: false }), I('老抽', '1勺', { essential: false }), I('料酒', '2勺', { essential: false }), I('八角', '1颗', { essential: false }),
    ],
    steps: [
      '排骨冷水下锅焯水，捞出沥干。',
      '锅中少油，下冰糖小火炒出糖色（琥珀色冒小泡）。',
      '下排骨翻炒上色，加姜葱、八角、料酒、生抽、老抽。',
      '加热水没过排骨，大火烧开转小火炖35分钟。',
      '大火收汁到浓稠，出锅。',
    ],
    prep_time: 10, cook_time: 45, difficulty: '中等',
    tips: '不会炒糖色就直接加老抽上色，效果也不错，别把糖炒糊了会苦。',
  }),

  // ---------- 香菇系列 ----------
  R({
    name: '香菇炒蛋', image_emoji: '🍳', tags: ['炒菜', '快手', '下饭'],
    description: '蛋香混合菌香，十分钟搞定的快手菜。',
    ingredients: [
      I('鸡蛋', '3个', { grams: 150 }),
      I('香菇', '5-6朵（约100克）', { grams: 100 }),
      I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('生抽', '1勺', { essential: false }),
    ],
    steps: [
      '香菇切片，鸡蛋打散加一小撮盐。',
      '热锅多放点油，下蛋液凝固后用铲子划散，盛出。',
      '余油下香菇片炒至出水变软。',
      '鸡蛋回锅，加生抽、盐翻匀，撒葱花出锅。',
    ],
    prep_time: 5, cook_time: 10, difficulty: '简单',
    tips: '干香菇泡发后香味更浓，泡香菇的水留着调味更香。',
  }),
  R({
    name: '香菇豆腐汤', image_emoji: '🍜', tags: ['汤', '清淡', '快手', '素食'],
    description: '素汤里的天花板，鲜美不油，五分钟起步。',
    ingredients: [
      I('豆腐', '半块（约200克）', { grams: 200 }),
      I('香菇', '4-5朵（约80克）', { grams: 80 }),
      I('青菜', '几棵', { essential: false }),
      I('姜', '1片', { essential: false }),
      I('盐', '适量', { essential: false }), I('香油', '几滴', { essential: false }),
    ],
    steps: [
      '香菇切薄片，豆腐切小块。',
      '锅中烧水（或高汤），下香菇和姜煮5分钟。',
      '下豆腐煮3分钟，加入青菜烫软。',
      '加盐、滴香油，撒葱花。',
    ],
    prep_time: 5, cook_time: 10, difficulty: '简单',
    tips: '用嫩豆腐口感滑，老豆腐不易碎更扛煮，都行。',
  }),
  R({
    name: '香菇炖鸡', image_emoji: '🐔', tags: ['汤', '炖', '营养', '家常'],
    description: '香菇吸足鸡汤的鲜味，鸡肉酥烂，滋补一锅端。',
    ingredients: [
      I('鸡腿', '2个（或半只鸡）', { grams: 300 }),
      I('香菇', '50克', { grams: 50 }),
      I('姜', '4片'),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '鸡肉剁块冷水下锅，加料酒姜片焯水。',
      '干香菇提前泡发（鲜香菇洗净切片即可）。',
      '鸡肉入砂锅加足量水，大火煮开转小火炖40分钟。',
      '加入香菇再炖15分钟，加盐调味。',
    ],
    prep_time: 15, cook_time: 55, difficulty: '简单',
    tips: '用干香菇炖，香味比鲜香菇浓一个档次。',
  }),
  R({
    name: '香菇滑鸡饭', image_emoji: '🍱', tags: ['主食', '蒸', '家常'],
    description: '电饭煲一键搞定的懒人饭，鸡肉滑嫩，香菇鲜香。',
    ingredients: [
      I('大米', '2碗（约300克）', { grams: 300 }),
      I('鸡腿', '1个（约150克）', { grams: 150 }),
      I('香菇', '4朵（约50克）', { grams: 50 }),
      I('姜', '2片'),
      I('生抽', '2勺', { essential: false }), I('蚝油', '1勺', { essential: false }), I('料酒', '1勺', { essential: false }), I('盐', '少许', { essential: false }),
    ],
    steps: [
      '鸡腿去骨切块，加姜丝、生抽、蚝油、料酒、少许盐腌20分钟。',
      '香菇切片。',
      '大米洗净放入电饭煲，加正常煮饭的水量。',
      '把腌好的鸡肉和香菇平铺在米上，按下煮饭键。',
      '跳闸后焖5分钟，开盖拌匀，撒葱花。',
    ],
    prep_time: 20, cook_time: 35, difficulty: '简单',
    tips: '腌肉时加一小勺淀粉，鸡肉更滑。',
  }),
  R({
    name: '香菇肉酱拌面', image_emoji: '🍜', tags: ['主食', '下饭', '家常'],
    description: '一碗酱香浓郁的肉酱面，周末的满足感。',
    ingredients: [
      I('面条', '1-2人份', { grams: 150 }),
      I('猪肉末', '100克', { grams: 100 }),
      I('香菇', '4朵（切丁）', { grams: 40 }),
      I('葱', '1根'), I('姜', '2片'),
      I('生抽', '2勺', { essential: false }), I('老抽', '半勺', { essential: false }), I('蚝油', '1勺', { essential: false }), I('糖', '半勺', { essential: false }),
    ],
    steps: [
      '香菇切小丁，葱切葱花。',
      '热锅下油，爆香葱姜，下肉末炒散炒至变色。',
      '下香菇丁炒香，加生抽、老抽、蚝油、糖。',
      '加半碗水小火焖10分钟，收浓酱汁。',
      '面条煮熟过凉水（更筋道），捞碗底，浇上肉酱，撒葱花。',
    ],
    prep_time: 10, cook_time: 20, difficulty: '简单',
    tips: '酱汁多炒一会儿更香，剩的酱汁还能配饭。',
  }),

  // ---------- 蛋类 ----------
  R({
    name: '番茄炒蛋', image_emoji: '🍅', tags: ['炒菜', '快手', '下饭', '国民菜'],
    description: '国民第一家常菜，酸甜开胃，永远的神。',
    ingredients: [
      I('番茄', '2个', { grams: 300 }),
      I('鸡蛋', '3个', { grams: 150 }),
      I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('糖', '1勺', { essential: false }), I('生抽', '半勺', { essential: false }),
    ],
    steps: [
      '番茄顶部划十字，烫一下去皮（嫌麻烦可不去皮），切块。',
      '鸡蛋打散加少许盐。',
      '热锅多油，下蛋液快速划炒至八成熟盛出。',
      '余油下番茄块炒出汁，加糖、盐、少许生抽。',
      '鸡蛋回锅翻匀，撒葱花出锅。',
    ],
    prep_time: 5, cook_time: 8, difficulty: '简单',
    tips: '加一勺糖是灵魂，能平衡番茄的酸。',
  }),
  R({
    name: '鸡蛋羹', image_emoji: '🥚', tags: ['蒸', '清淡', '快手', '早餐'],
    description: '嫩滑如豆腐的蒸蛋，老少皆宜。',
    ingredients: [
      I('鸡蛋', '2个', { grams: 100 }),
      I('温水', '约150毫升（蛋液1.5倍）'),
      I('盐', '少许', { essential: false }), I('生抽', '1勺', { essential: false }), I('香油', '几滴', { essential: false }), I('葱花', '少许', { essential: false }),
    ],
    steps: [
      '鸡蛋打散，加入1.5倍温水和少许盐搅匀。',
      '蛋液过筛一遍（关键！去掉气泡和蛋筋），倒入碗中，表面盖保鲜膜。',
      '水开后上锅中火蒸8-10分钟，关火焖2分钟。',
      '淋生抽、滴香油、撒葱花。',
    ],
    prep_time: 5, cook_time: 12, difficulty: '简单',
    tips: '过筛+盖膜=表面平滑无蜂窝的秘密。',
  }),
  R({
    name: '青椒炒蛋', image_emoji: '🫑', tags: ['炒菜', '快手', '下饭'],
    description: '下饭快手菜，青椒的清香配鸡蛋刚刚好。',
    ingredients: [
      I('鸡蛋', '3个', { grams: 150 }),
      I('青椒', '2个', { grams: 150 }),
      I('蒜', '2瓣'),
      I('盐', '适量', { essential: false }), I('生抽', '1勺', { essential: false }),
    ],
    steps: [
      '青椒切丝，鸡蛋打散。',
      '热油先炒蛋至凝固盛出。',
      '蒜片爆香，下青椒丝炒软。',
      '鸡蛋回锅，加盐、生抽翻匀出锅。',
    ],
    prep_time: 5, cook_time: 8, difficulty: '简单',
    tips: '怕辣就选薄皮青椒，籽去掉就不辣了。',
  }),
  R({
    name: '韭菜炒鸡蛋', image_emoji: '🌿', tags: ['炒菜', '快手', '下饭'],
    description: '春天的味道，韭菜要快炒才不烂。',
    ingredients: [
      I('韭菜', '1小把（约150克）', { grams: 150 }),
      I('鸡蛋', '3个', { grams: 150 }),
      I('盐', '适量', { essential: false }),
    ],
    steps: [
      '韭菜洗净切段，鸡蛋打散加盐。',
      '热油大火炒蛋至刚凝固立刻盛出。',
      '余油下韭菜大火快炒30秒。',
      '鸡蛋回锅翻匀，马上出锅（韭菜炒久了会出水变老）。',
    ],
    prep_time: 5, cook_time: 5, difficulty: '简单',
    tips: '全程大火，从下韭菜到出锅不超过2分钟。',
  }),
  R({
    name: '番茄蛋花汤', image_emoji: '🍅', tags: ['汤', '快手', '开胃'],
    description: '最快捷的汤，开胃解腻，10分钟搞定。',
    ingredients: [
      I('番茄', '1-2个', { grams: 150 }),
      I('鸡蛋', '2个', { grams: 100 }),
      I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('糖', '半勺', { essential: false }), I('香油', '几滴', { essential: false }),
    ],
    steps: [
      '番茄切小块，鸡蛋打散。',
      '热锅少油炒番茄至出汁（直接煮也可以，炒过更香）。',
      '加两碗水烧开，加盐、糖调味。',
      '转小火，蛋液画圈淋入，轻轻推成蛋花。',
      '滴香油撒葱花。',
    ],
    prep_time: 5, cook_time: 10, difficulty: '简单',
    tips: '蛋花淋入时火一定要小，才能又细又匀。',
  }),

  // ---------- 素菜 ----------
  R({
    name: '醋溜土豆丝', image_emoji: '🥔', tags: ['炒菜', '快手', '下饭'],
    description: '脆爽酸香的经典小炒，考验刀工但零难度做法。',
    ingredients: [
      I('土豆', '2个', { grams: 300 }),
      I('干辣椒', '3-4个', { essential: false }), I('葱', '1根'), I('蒜', '2瓣'),
      I('白醋（或陈醋）', '2勺', { essential: false }), I('盐', '适量', { essential: false }), I('糖', '半勺', { essential: false }),
    ],
    steps: [
      '土豆切细丝，清水淘洗两遍洗掉淀粉（脆的关键）。',
      '热锅下油，爆香蒜片、干辣椒、葱段。',
      '下土豆丝大火快炒2-3分钟。',
      '沿锅边淋醋，加盐、糖，再炒30秒出锅。',
    ],
    prep_time: 10, cook_time: 5, difficulty: '简单',
    tips: '想要脆的：大火+多淘洗+醋最后放。想要面的：少淘洗、中火。',
  }),
  R({
    name: '蒜蓉西兰花', image_emoji: '🥦', tags: ['蒸炒', '清淡', '快手', '健康'],
    description: '清蒸后快炒，保留翠绿和营养。',
    ingredients: [
      I('西兰花', '1颗（约300克）', { grams: 300 }),
      I('蒜', '4瓣'),
      I('盐', '适量', { essential: false }), I('蚝油', '1勺', { essential: false }),
    ],
    steps: [
      '西兰花切小朵，盐水浸泡10分钟洗净。',
      '水开加几滴油和盐，下西兰花焯水1分钟捞出过凉水。',
      '热锅下油，蒜末爆香。',
      '下西兰花大火翻炒，加盐、蚝油调味出锅。',
    ],
    prep_time: 10, cook_time: 8, difficulty: '简单',
    tips: '焯水时加点油，颜色能保持翠绿。',
  }),
  R({
    name: '蒜蓉生菜', image_emoji: '🥬', tags: ['炒菜', '清淡', '快手'],
    description: '生菜大火快炒，脆嫩爽口，3分钟上桌。',
    ingredients: [
      I('生菜', '1颗（约200克）', { grams: 200 }),
      I('蒜', '3瓣'),
      I('盐', '适量', { essential: false }), I('蚝油', '1勺', { essential: false }),
    ],
    steps: [
      '生菜掰大片洗净沥干，蒜切末。',
      '热锅热油（油要多一点），下蒜末爆香。',
      '下生菜大火翻炒30秒-1分钟，刚断生就加盐、蚝油出锅。',
    ],
    prep_time: 5, cook_time: 3, difficulty: '简单',
    tips: '火要猛、时间要短，炒老了就不脆了。',
  }),
  R({
    name: '干煸豆角', image_emoji: '🫘', tags: ['家常菜', '下饭', '香辣'],
    description: '煸到虎皮皱缩才够味，下饭程度五颗星。',
    ingredients: [
      I('豆角', '300克', { grams: 300 }),
      I('猪肉末', '80克', { essential: false, grams: 80 }),
      I('蒜', '2瓣'), I('干辣椒', '3个', { essential: false }),
      I('生抽', '1勺', { essential: false }), I('蚝油', '1勺', { essential: false }), I('盐', '适量', { essential: false }), I('糖', '半勺', { essential: false }),
    ],
    steps: [
      '豆角摘洗干净，切段（水分要沥干）。',
      '锅中多放油，中小火下豆角慢慢煸至表面起皱、虎皮状（约5分钟），盛出。',
      '余油爆香蒜末、干辣椒，下肉末炒散。',
      '豆角回锅，加生抽、蚝油、糖、盐翻炒均匀。',
    ],
    prep_time: 10, cook_time: 15, difficulty: '中等',
    tips: '豆角一定要彻底煸熟，半生豆角会闹肚子。',
  }),
  R({
    name: '麻婆豆腐（家常版）', image_emoji: '🌶️', tags: ['家常菜', '下饭', '香辣'],
    description: '少麻少辣也能做，咸鲜麻辣的豆腐下饭菜。',
    ingredients: [
      I('豆腐', '1块（约300克）', { grams: 300 }),
      I('猪肉末', '80克', { essential: false, grams: 80 }),
      I('蒜', '2瓣'), I('姜', '1片'),
      I('豆瓣酱', '1勺', { essential: false }), I('生抽', '1勺', { essential: false }), I('花椒粉', '少许', { essential: false }), I('淀粉', '1勺', { essential: false }),
    ],
    steps: [
      '豆腐切块，淡盐水里泡5分钟（不易碎）。',
      '热锅下油，炒散肉末至出油。',
      '下姜蒜末和豆瓣酱炒出红油，加一碗水烧开。',
      '豆腐轻轻滑入，中火煮3分钟入味。',
      '淋水淀粉勾芡，撒花椒粉，出锅。',
    ],
    prep_time: 10, cook_time: 12, difficulty: '中等',
    tips: '下豆腐后用勺子背轻推，不要用铲子翻炒，豆腐才完整。',
  }),

  // ---------- 肉菜 ----------
  R({
    name: '回锅肉', image_emoji: '🥩', tags: ['家常菜', '下饭', '香辣'],
    description: '川菜经典，肉片灯盏窝、蒜苗脆嫩，米饭杀手。',
    ingredients: [
      I('五花肉', '250克', { grams: 250 }),
      I('蒜苗', '2根'),
      I('姜', '2片'), I('干辣椒', '3个', { essential: false }),
      I('豆瓣酱', '1勺', { essential: false }), I('生抽', '1勺', { essential: false }), I('糖', '半勺', { essential: false }),
    ],
    steps: [
      '五花肉整块冷水下锅，加姜煮15分钟至筷子能扎透，捞出晾凉切薄片。',
      '热锅少油，下肉片中火煸炒至卷曲出油（灯盏窝）。',
      '推锅边下豆瓣酱、姜蒜片炒香，加生抽、糖。',
      '下蒜苗段大火翻炒至断生，出锅。',
    ],
    prep_time: 5, cook_time: 25, difficulty: '中等',
    tips: '肉煮透再晾凉才好切薄片；煸出油才不腻。',
  }),
  R({
    name: '可乐鸡翅', image_emoji: '🍗', tags: ['下饭', '家常', '甜口'],
    description: '零失败的下饭菜，可乐的焦糖色和微甜刚刚好。',
    ingredients: [
      I('鸡翅中', '6-8个（约300克）', { grams: 300 }),
      I('可乐', '1罐（330毫升）'),
      I('姜', '3片'), I('葱', '1根'),
      I('生抽', '2勺', { essential: false }), I('老抽', '半勺', { essential: false }),
    ],
    steps: [
      '鸡翅两面各划两刀，冷水下锅加姜片焯水，捞出沥干。',
      '热锅少油，鸡翅煎至两面金黄。',
      '加生抽、老抽翻炒上色，倒入可乐没过鸡翅。',
      '大火烧开转中小火焖15分钟。',
      '大火收汁到浓稠裹住鸡翅即可。',
    ],
    prep_time: 10, cook_time: 25, difficulty: '简单',
    tips: '收汁时人别走开，焦糖化很容易糊。',
  }),
  R({
    name: '清蒸鲈鱼', image_emoji: '🐟', tags: ['蒸', '清淡', '营养', '宴客'],
    description: '最简单的做法，考验的是火候，鱼肉嫩滑无腥。',
    ingredients: [
      I('鲈鱼', '1条（约500克）', { grams: 500 }),
      I('葱', '2根'), I('姜', '4片'),
      I('蒸鱼豉油', '2勺', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '鱼洗净，两面划刀，用姜片和料酒抹匀腌10分钟。',
      '盘底垫葱段姜片，鱼身下也塞些姜，水开后上锅大火蒸8分钟。',
      '关火再焖2分钟，取出倒掉盘中腥水，去掉旧葱姜。',
      '铺上新葱花，淋蒸鱼豉油，浇一勺热油激香。',
    ],
    prep_time: 10, cook_time: 12, difficulty: '中等',
    tips: '蒸的时间从水开算起，500g的鱼8分钟正好；倒腥水是去腥关键。',
  }),
  R({
    name: '白灼虾', image_emoji: '🦐', tags: ['快手', '清淡', '宴客'],
    description: '最鲜的做法，蘸料是灵魂。',
    ingredients: [
      I('虾', '300克（约10-12只）', { grams: 300 }),
      I('姜', '4片'), I('葱', '2根'),
      I('料酒', '1勺', { essential: false }), I('生抽', '2勺', { essential: false }), I('醋', '1勺', { essential: false }),
    ],
    steps: [
      '虾剪须开背去虾线，洗净。',
      '锅中水加姜片、葱段、料酒烧开。',
      '下虾煮1-2分钟，变色卷曲立刻捞出过凉水（更弹）。',
      '蘸料：生抽+醋+少许糖+葱花，淋一点热油。',
    ],
    prep_time: 10, cook_time: 5, difficulty: '简单',
    tips: '煮老了虾会缩硬，变色就捞。',
  }),
  R({
    name: '手撕鸡（凉拌）', image_emoji: '🐓', tags: ['凉菜', '清淡', '夏日常备'],
    description: '白煮鸡腿撕丝，淋上汁水，清爽不费力。',
    ingredients: [
      I('鸡腿', '2个', { grams: 300 }),
      I('葱', '2根'), I('姜', '4片'),
      I('生抽', '2勺', { essential: false }), I('醋', '1勺', { essential: false }), I('糖', '半勺', { essential: false }), I('香油', '1勺', { essential: false }), I('花椒油', '几滴', { essential: false }),
    ],
    steps: [
      '鸡腿冷水下锅，加葱段姜片，水开转小火煮15分钟，关火焖10分钟。',
      '捞出放凉水中过凉（皮更脆）。',
      '顺着纹理撕成条摆盘。',
      '生抽、醋、糖、香油、花椒油调成汁，淋上即可。',
    ],
    prep_time: 5, cook_time: 25, difficulty: '简单',
    tips: '焖出来的鸡腿肉嫩，不要一直大火煮。',
  }),
  R({
    name: '山药炖羊肉', image_emoji: '🐏', tags: ['汤', '滋补', '秋冬'],
    description: '暖身滋补的汤菜，山药让汤变得温润。',
    ingredients: [
      I('羊肉', '300克', { grams: 300 }),
      I('山药', '1节（约200克）', { grams: 200 }),
      I('姜', '5片'), I('葱', '1根'),
      I('枸杞', '一小把', { essential: false }),
      I('盐', '适量', { essential: false }), I('料酒', '1勺', { essential: false }),
    ],
    steps: [
      '羊肉切块冷水下锅，加料酒姜片焯水，撇净浮沫捞出。',
      '羊肉入砂锅加足量热水，小火炖60分钟。',
      '山药切滚刀块加入，再炖20分钟。',
      '加盐、枸杞再煮5分钟，撒葱花。',
    ],
    prep_time: 10, cook_time: 85, difficulty: '中等',
    tips: '羊肉焯水要彻底，汤才清不膻；姜要放够。',
  }),

  // ---------- 主食 ----------
  R({
    name: '米饭', image_emoji: '🍚', tags: ['主食', '快手'],
    description: '一锅好米饭，是所有中餐的底气。',
    ingredients: [
      I('大米', '2碗（约300克）', { grams: 300 }),
      I('水', '约400毫升（米水1:1.2）'),
    ],
    steps: [
      '大米淘洗2-3遍至水略清。',
      '加1.2倍量的水，静置20分钟（米粒吸饱水，饭更软糯）。',
      '电饭煲正常煮饭即可；或中火煮10分钟转小火8分钟，关火焖10分钟。',
    ],
    prep_time: 20, cook_time: 18, difficulty: '简单',
    tips: '新米少放点水，陈米多放点水。',
  }),
  R({
    name: '番茄鸡蛋面', image_emoji: '🍝', tags: ['主食', '汤面', '快手'],
    description: '一碗热乎的番茄鸡蛋面，什么坏心情都能治愈。',
    ingredients: [
      I('面条', '1人份', { grams: 150 }),
      I('番茄', '1-2个', { grams: 150 }),
      I('鸡蛋', '1个', { grams: 50 }),
      I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('糖', '半勺', { essential: false }), I('生抽', '1勺', { essential: false }),
    ],
    steps: [
      '番茄切小块，鸡蛋打散。',
      '热锅少油炒蛋盛出；下番茄炒出汁，回锅鸡蛋，加水煮开做成汤底，加盐、糖、生抽调味。',
      '另起锅煮面条，煮熟捞出放入汤碗。',
      '撒葱花，可再卧一个荷包蛋。',
    ],
    prep_time: 5, cook_time: 12, difficulty: '简单',
    tips: '汤底用炒过的番茄，颜色红亮味道浓。',
  }),
  R({
    name: '南瓜焖饭', image_emoji: '🎃', tags: ['主食', '电饭煲', '家常'],
    description: '南瓜的甜味渗进米饭里，一锅端搞定一餐。',
    ingredients: [
      I('大米', '2碗', { grams: 300 }),
      I('南瓜', '300克', { grams: 300 }),
      I('腊肠（或排骨）', '1根（约80克）', { essential: false, grams: 80 }),
      I('生抽', '1勺', { essential: false }), I('蚝油', '1勺', { essential: false }), I('盐', '少许', { essential: false }),
    ],
    steps: [
      '南瓜去皮切块，腊肠切片。',
      '大米淘洗放入电饭煲，加正常水量。',
      '南瓜、腊肠铺在米上，加生抽、蚝油、少许盐。',
      '正常煮饭键，跳闸后焖5分钟，拌匀出锅。',
    ],
    prep_time: 10, cook_time: 35, difficulty: '简单',
    tips: '南瓜别切太小，焖完还有完整口感最好。',
  }),
  R({
    name: '蒜蓉粉丝娃娃菜', image_emoji: '🥬', tags: ['蒸', '清淡', '宴客'],
    description: '蒸出来的清甜，蒜蓉提香，颜值高味道好。',
    ingredients: [
      I('娃娃菜', '1-2棵', { grams: 200 }),
      I('粉丝', '1小把（泡软）', { grams: 50 }),
      I('蒜', '5瓣（切末）'),
      I('生抽', '1勺', { essential: false }), I('蚝油', '1勺', { essential: false }), I('盐', '少许', { essential: false }), I('葱花', '少许', { essential: false }),
    ],
    steps: [
      '娃娃菜切条铺盘底，粉丝泡软铺在上面。',
      '蒜末用油小火炒至金黄（金蒜），加生抽、蚝油、盐调成蒜蓉酱。',
      '蒜蓉酱浇在粉丝上，水开上锅蒸10分钟。',
      '撒葱花，淋一点热油。',
    ],
    prep_time: 15, cook_time: 12, difficulty: '简单',
    tips: '蒜一定要炒到金黄色才有蒜香，全程小火别炒糊。',
  }),

  // ---------- 粥 & 汤 ----------
  R({
    name: '小米南瓜粥', image_emoji: '🧡', tags: ['粥', '暖胃', '早餐', '清淡'],
    description: '金黄绵密的养胃粥，早餐来一碗暖暖的。',
    ingredients: [
      I('小米', '100克', { grams: 100 }),
      I('南瓜', '200克', { grams: 200 }),
      I('大米', '30克', { essential: false, grams: 30 }),
    ],
    steps: [
      '小米淘洗，南瓜去皮切小块。',
      '水开下小米（可加少量大米更稠），大火烧开转小火熬30分钟。',
      '下南瓜块再熬10-15分钟至南瓜软烂。',
      '喜欢稠的可以把南瓜压成泥拌入。',
    ],
    prep_time: 5, cook_time: 45, difficulty: '简单',
    tips: '南瓜切小一点，更容易煮到自然化开。',
  }),
  R({
    name: '紫菜蛋花汤', image_emoji: '🌊', tags: ['汤', '快手', '清淡'],
    description: '五分钟快手汤，鲜掉眉毛。',
    ingredients: [
      I('鸡蛋', '2个', { grams: 100 }),
      I('紫菜', '1小把', { grams: 10 }),
      I('虾皮', '少许', { essential: false }),
      I('葱', '1根'),
      I('盐', '适量', { essential: false }), I('香油', '几滴', { essential: false }),
    ],
    steps: [
      '鸡蛋打散，紫菜撕小块。',
      '锅中烧水，水开下紫菜和虾皮煮1分钟。',
      '转小火，蛋液画圈淋入，轻推成蛋花。',
      '加盐、香油、葱花，关火。',
    ],
    prep_time: 5, cook_time: 5, difficulty: '简单',
    tips: '紫菜后放，煮久了会烂成渣。',
  }),
];

// Universal seasonings should not block the "ready" tier — they are listed
// in recipes (visible, not assumed) but treated as pantry staples.
export const UNIVERSAL_SEASONINGS = new Set(['葱', '姜', '蒜', '葱花', '姜丝', '姜片', '姜末', '蒜片', '蒜末', '蒜蓉', '干辣椒', '八角', '花椒', '桂皮', '香叶']);
for (const r of BUILTIN_RECIPES) {
  for (const ing of r.ingredients) {
    const base = ing.name.replace(/（.*?）|\(.*?\)/g, '').trim();
    if (UNIVERSAL_SEASONINGS.has(base)) ing.essential = false;
  }
}
