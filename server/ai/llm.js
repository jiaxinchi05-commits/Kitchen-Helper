// OpenAI-compatible LLM client. Works with OpenAI, DeepSeek, Moonshot,
// OpenRouter, local Ollama/LM Studio, etc. — anything speaking /chat/completions.
// The API key never leaves the server.

const TIMEOUT_MS = 45000;

export class LLM {
  constructor({ key, baseUrl, model }) {
    this.key = key;
    this.baseUrl = (baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    this.model = model || 'gpt-4o-mini';
  }

  get available() { return Boolean(this.key); }

  async chatJSON(system, user, { temperature = 0.3, maxTokens = 2400 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.key}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`LLM HTTP ${res.status}: ${body.slice(0, 300)}`);
      }
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error('LLM returned empty content');
      return JSON.parse(stripJsonFence(content));
    } finally {
      clearTimeout(timer);
    }
  }
}

function stripJsonFence(s) {
  let t = String(s).trim();
  if (t.startsWith('```')) {
    t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  }
  return t;
}

// ---------- prompt builders ----------
// Prompts are a machine contract (written in Chinese, which these models
// handle best), but every builder takes `lang` to pin the LANGUAGE of the
// user-facing output fields. Stable enums (storage, difficulty, tags, kind,
// action) never change with language.

const UI_LANG_NOTE = {
  'zh-CN': '所有面向用户的文字字段（reason、note、title、combo.note、approx_text 等）必须使用简体中文。',
  en: 'All user-facing text fields (reason, note, title, combo.note, approx_text, etc.) must be written in English.',
};

export function parseIngredientsPrompt(existingNames = [], lang = 'en') {
  return {
    system: `你是厨房食材识别助手。用户会用中文、英文或中英混合的口语描述冰箱里的食材，你需要解析成结构化 JSON。
规则：
- 输出格式：{"items":[{"name":"山药","quantity":2,"unit":"节","approx_text":"约300克","storage":"fridge","category":"蔬菜"}]}
- name 尽量使用常见食材名（如 番茄 而不是 西红柿）；用户说英文时可直接用英文食材名（如 spinach、pork ribs），后端会归一化
- quantity 为数字（"两节"=2，"半根"=0.5，"一小把"=1 unit=把，"2 eggs"=2 unit=个）；无法判断数量时 quantity 为 null
- unit 使用中文量词：个/块/节/根/只/条/片/把/碗/克/千克/斤 等（英文数量也换算为中文量词）
- approx_text：用户提到的近似重量（如"大概300克"→"约300克"；"about 500 grams"→按当前界面语言书写），没有则为 null
- storage：fridge(冷藏)/freezer(冷冻)/pantry(储物柜)，肉类海鲜默认 freezer，米面干货默认 pantry，蔬菜蛋类默认 fridge
- category：蔬菜/肉类/蛋类/菌菇/主食/豆制品/水产/水果/调味/干货/其他
- 不要编造用户没提到的食材，只输出用户说到的。
- ${UI_LANG_NOTE[lang] || UI_LANG_NOTE.en}
- 只输出 JSON，不要解释。`,
    user: (text) => text,
  };
}

export function recommendPrompt({ inventoryText, prefsText, dislikedText, moodText, menu, count = 4 }, lang = 'en') {
  const outLang = lang === 'zh-CN' ? '简体中文' : 'English';
  return {
    system: `你是私人厨师助手，根据用户的冰箱库存和口味偏好推荐今晚的菜谱。
可用菜单（用户家中食谱库，可从中选择，每项格式：编号|菜名|标签|必需食材|难度|时长）：
${menu}

规则：
1. 优先从菜单中选菜。只有当菜单确实无法利用用户的特色食材时，才可自创最多 2 道常见家常菜（要写全 ingredients 和 steps，步骤要家庭实用、别太专业）。
2. 分三档：
   - ready：用户已有全部必需食材，可以直接做
   - missing：缺 1-2 样必需食材
   - ideas：灵感推荐（部分匹配或符合口味偏好）
3. 不要推荐用户明确不喜欢的菜（${dislikedText || '无'}）。
4. 口味偏好（${prefsText || '暂无'}），心情（${moodText || '未说明'}）。
5. 组合一桌：从 ready/missing 中挑 2-3 道，尽量包含 汤/粥 + 主菜 + 主食，能覆盖尽量多用户现有食材。
6. 所有面向用户的文字（reason、note、combo.title、combo.note、自创菜的 steps/description/tips）必须使用${outLang}；菜名 ref/name 必须与菜单完全一致，不得翻译菜名。
输出 JSON：
{"ready":[{"ref":"菜单编号或菜名","name":"菜名","reason":"一句话理由","have":[],"missing":[]}],
 "missing":[同上],
 "ideas":[同上,可附 "new":true,"ingredients":[{"name":"排骨","amount":"300克","essential":true}],"steps":["..."],"tags":["汤"],"description":"...","prep_time":10,"cook_time":50,"difficulty":"简单"]],
 "combo":{"title":"一句话标题","dishes":[{"name":"菜名","role":"汤/粥|主菜|主食","ref":"编号或菜名"}],"note":"一句话说明如何利用现有食材"}}
每档最多 ${count} 道。只输出 JSON。`,
    user: `冰箱库存：${inventoryText}
请推荐今晚的菜。`,
  };
}

export function extractRecipePrompt(lang = 'en') {
  return {
    system: `你是食谱结构化助手。从用户提供的食谱文本（可能来自网络页面）中提取结构化信息。
输出 JSON：
{"name":"菜名","description":"一句话描述（没有则 null）",
 "ingredients":[{"name":"食材","amount":"用量如 300克/3个/适量","essential":true}],
 "steps":["步骤1","步骤2"],"tags":["汤","快手"],"difficulty":"简单|中等|较难","prep_time":10,"cook_time":20,
 "tips":"小技巧（没有则 null）","substitutions":"替代食材建议（没有则 null）"}
规则：
- 保留原文语言：name、description、steps、tips 必须使用食谱原文的语言（中文食谱保持中文，英文食谱保持英文），不要翻译
- tags 使用中文标签：汤/粥/主食/快手/辣/蒸/炒/炖/家常/健康/素食/秋冬/夏日常备/甜/下饭
- 主食肉类等核心食材 essential=true，盐/油/酱油/葱姜蒜等调味料 essential=false
- steps 要完整、按家庭烹饪实际可操作
- 文本信息不足时如实输出能提取的部分，宁可字段为 null 也不要编造
- 只输出 JSON`,
    user: (text, url) => `来源URL（可能为空）：${url || '无'}\n\n食谱内容：\n${text}`,
  };
}

export function preferencePrompt(lang = 'en') {
  return {
    system: `你是口味偏好分析助手。用户会用中文或英文说出自己的饮食偏好或指令，你要解析成结构化偏好。
输出 JSON：
{"kind":"like_ingredient|dislike_ingredient|like_style|dislike_style|like_dish|dislike_dish|note",
 "content":"一句话总结（必须使用用户原话的语言，中文输入→中文总结，英文输入→英文总结）","tags":["清淡","汤","快手","辣","甜","粥","下饭","健康","蒸","炒"],"dish":"如果明确提到某道菜则填菜名（用食谱库中的原始名字，不翻译），否则 null"}
示例：
- "我喜欢清淡一点的" → kind=like_style, tags=["清淡"]
- "I don't like it too sweet" → kind=dislike_style, content="I don't like it too sweet", tags=["甜"]
- "我喜欢有汤的菜" → kind=like_style, tags=["汤"]
- "我特别喜欢山药排骨粥" → kind=like_dish, dish="山药排骨粥", tags=["山药","排骨","粥"]
- "I want to try 粉蒸排骨" → kind=like_dish, dish="粉蒸排骨", tags=["蒸"]
tags 必须使用上述中文标签。只输出 JSON。`,
    user: (text) => text,
  };
}

export function actionPrompt(recipeNames = [], lang = 'en') {
  return {
    system: `你是厨房助手的意图理解模块。用户会用中文、英文或中英混合说一句话，判断其意图并提取信息。
已知菜谱名列表：${recipeNames.join('、')}
输出 JSON，按意图选一种：
- {"action":"ingredients","items":[{"name":"山药","quantity":2,"unit":"节","approx_text":"约300克","storage":"fridge"}]}（用户在说冰箱里有什么食材；name 可用中文或英文食材名）
- {"action":"want_to_try","dish":"菜名"}（想学做/加入想做清单）
- {"action":"like","dish":"菜名或食材","strong":true}（特别喜欢，希望多推荐）
- {"action":"dislike","dish":"菜名"}（不喜欢，别再推荐）
- {"action":"cooked","dish":"菜名"}（已经做过了）
- {"action":"preference","kind":"...","content":"用户原话语言的一句话总结","tags":["..."]}（口味偏好陈述，kind 同偏好分析）
- {"action":"unknown"}
规则：dish 尽量从已知菜谱列表中原样选取（不翻译）；食材偏好时 dish 填食材名（中文或英文均可）。只输出 JSON。`,
    user: (text) => text,
  };
}

export function translatePrompt(r, target = 'en') {
  const toEn = target !== 'zh-CN';
  const targetLang = toEn ? 'English（英文）' : '简体中文';
  const nameRule = toEn
    ? '菜名译为自然的英文菜名（保留烹饪方式，如 "Braised", "Stir-fried"）'
    : '菜名译为自然的中文菜名（如 "Braised Pork Belly"→"红烧肉"）';
  const ingRule = toEn
    ? '食材名用常见英文食材名（山药→Chinese yam，排骨→pork ribs，香菇→shiitake，鸡蛋→eggs）'
    : '食材名用常见中文食材名（pork ribs→排骨，shiitake→香菇，eggs→鸡蛋，spinach→菠菜）';
  const amtRule = toEn
    ? 'amount 用量按英语习惯表述（如 "500克"→"500g"，"3个"→"3 pcs"，"适量"→"to taste"）'
    : 'amount 用量按中文习惯表述（如 "500g"→"500克"，"3 pcs"→"3个"，"to taste"→"适量"）';
  const stepRule = toEn ? 'steps 译为口语化、可操作的英文步骤' : 'steps 译为口语化、可操作的中文步骤';
  return {
    system: `你是食谱翻译助手。把给定的食谱翻译成${targetLang}。
要求：
- ${nameRule}
- ${ingRule}
- ${amtRule}
- ${stepRule}
- 保持 essential 字段不变
输出 JSON：
{"name":"翻译后的菜名","description":"一句话描述（没有则 null）","ingredients":[{"name":"食材名","amount":"用量","essential":true}],"steps":["步骤1","步骤2"],"tips":"...（没有则 null）"}
只输出 JSON。`,
    user: `菜名：${r.name}\n描述：${r.description || '无'}\n食材：${(r.ingredients || []).map(i => `${i.name} ${i.amount}`.trim()).join('、')}\n步骤：${(r.steps || []).map((s, i) => `${i + 1}. ${s}`).join(' ')}\n小贴士：${r.tips || '无'}`,
  };
}
