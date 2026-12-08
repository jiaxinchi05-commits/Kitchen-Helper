# 架构文档 (ARCHITECTURE)

> 本文档描述**当前代码库的真实结构**（截至 2026-12-08 检查点，双语 Phase 0 完成后）。
> 运行环境：Node.js v26.14.0（要求 ≥ 22.5，使用内置 `node:sqlite`），**零 npm 依赖**。

---

## 1. 技术总览

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (mobile-first SPA, vanilla ES module, no framework) │
│  public/index.html + public/css/style.css + public/js/app.js │
│   · hash 路由 #/today #/fridge #/recipes #/taste             │
│   · i18n 层：i18n/en.js + zh-CN.js（字典）+ i18n.js（核心）   │
│     t()/setLang()/getLang()，localStorage 持久化，默认 en      │
│     显示层映射：ingName/recipeName/recipeDesc/storageLabel…   │
│   · Web Speech API 语音（识别语言独立可配 auto/zh-CN/en-US）  │
│   · 统一 api() 封装 fetch：GET 不带 body；自动附              │
│     X-App-Language: en|zh-CN 头（服务端按此本地化文案）        │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST (JSON, same-origin)
┌──────────────────────────▼──────────────────────────────────┐
│  Node http server  (server/index.js, 647 行)                 │
│   · 静态文件服务（public/，SPA fallback 到 index.html）        │
│   · 25 条 REST 路由（exact-key 优先，其次 :param 匹配）        │
│   · langOf(req)：X-App-Language 归一化 en|zh-CN，缺省 en      │
│   · body 上限 2MB；JSON 校验                                  │
│   · .env 手工解析（loadDotEnv），无 dotenv 依赖               │
├─────────────────────────────────────────────────────────────┤
│  AI 门面 (server/ai/provider.js) — 唯一 AI 集成点             │
│   每个任务: LLM 优先 → 失败/未配置 → 确定性规则引擎            │
│   任务: parseIngredients / recommend / extractRecipe /       │
│         parsePreference / classifyAction / translateRecipe   │
│   所有任务透传 lang；LLM 输出过 sanitizer（白名单+长度上限）    │
├─────────────────────────────────────────────────────────────┤
│  LLM 客户端 (server/ai/llm.js)                               │
│   OpenAI 兼容 /chat/completions；response_format=json_object；│
│   45s AbortSignal 超时；stripJsonFence；key 只在服务端         │
│   5 个 prompt 构造器全部带 lang 参数（目标语言输出文本字段）     │
├─────────────────────────────────────────────────────────────┤
│  双语词库 (server/ai/bilingual.js) — 单一事实源               │
│   · 食材 正名(中)→{en,zh} + EN 别名表（ING_EN_EXTRA）          │
│   · 39 内置菜 EN 名/描述（RECIPE_DESC_EN）                     │
│   · 单位/分类/存放/难度/标签映射 + 服务端文案表 st(lang,key)    │
│   · detectLang() 中英混合分流；recipeDisplay/ingDisp 显示映射  │
│   ※ 只做显示与解析映射，绝不改写 DB 存储值                      │
├─────────────────────────────────────────────────────────────┤
│  确定性报告模块（只读，离线可跑，输出按 lang 本地化）            │
│   · freshness.js — 新鲜度（保质启发 + expiry_text 解析）        │
│   · shopping.js  — 购物清单（聚合推荐缺失食材）                │
│   · audit.js     — 冰箱体检（分区/优先/闲置/建议）             │
├─────────────────────────────────────────────────────────────┤
│  规则引擎 (server/ai/fallback.js, 1060 行)                    │
│   · 中文+英文+混合 食材词典（别名→正名+分类）                   │
│   · CN 数字/量词/约数 + EN 数字词/重量单位解析                  │
│   · 推荐排序（三档/数量充足度/偏好计分/多样性）、一桌搭配、       │
│     偏好解析、意图分类、食谱文本抽取                            │
├─────────────────────────────────────────────────────────────┤
│  网页抓取 (server/ai/urlfetch.js) — "诚实失败" 抓取器          │
│  ⚠ 公网部署前需加 SSRF/私有 IP 黑名单（TODO N-3）              │
├─────────────────────────────────────────────────────────────┤
│  数据层 (server/db.js) — SQLite via node:sqlite (WAL)         │
│  data/kitchen.db：5 张表（见 §3）；KITCHEN_DATA_DIR 可覆盖     │
└─────────────────────────────────────────────────────────────┘
```

## 2. 文件结构（实际行数，2026-12-08）

```
Project/
├── package.json            # type: module; scripts start/dev; engines node>=22.5
├── .gitignore              # node_modules/ data/ .env *.log .DS_Store
├── .env.example            # OPENAI_API_KEY / OPENAI_BASE_URL / LLM_MODEL / PORT
├── README.md               # 启动与使用说明（英文为主 + 中文）
├── PROJECT.md              # 产品需求（含双语要求 §1.5）
├── ARCHITECTURE.md         # 本文件
├── PROGRESS.md             # 实施进度
├── TODO.md                 # 优先级任务
├── data/                   # ★ 本地用户数据（git 忽略，勿删；含备份）
│   └── kitchen.db          # SQLite（WAL；-shm/-wal 运行时文件）
├── server/
│   ├── index.js            # 647 行 — HTTP 服务 + 25 条 API 路由 + 静态服务
│   ├── db.js               # 292 行 — 建表（含 translations 幂等迁移）+ 全部 CRUD
│   ├── names.js            # re-export canonicalName（供 merge 去重）
│   └── ai/
│       ├── provider.js     # 287 行 — AI 门面 + 输出 sanitizer + translateRecipe
│       ├── llm.js          # 196 行 — LLM 客户端 + 5 个双语 prompt 构造器
│       ├── fallback.js     # 1060 行 — 中英混合规则引擎（词典/解析/推荐/抽取）
│       ├── bilingual.js    # 500 行 — 双语词库 + st() 服务端文案（单一事实源）
│       ├── freshness.js    # 152 行 — 新鲜度评估
│       ├── shopping.js     # 97 行 — 购物清单聚合
│       ├── audit.js        # 85 行 — 冰箱体检报告
│       ├── recipes-builtin.js  # 779 行 — 39 道内置家常菜 + UNIT_GRAMS + 调料表
│       └── urlfetch.js     # 149 行 — 服务端 URL 抓取（JSON-LD → og → 正文）
└── public/
    ├── index.html          # 58 行 — 壳：topbar(语言切换器+设置) / 4 view / bottomnav
    ├── css/style.css       # 567 行 — 暖色移动端设计系统 + i18n 组件样式
    └── js/
        ├── app.js          # 1340 行 — 全部前端逻辑（视图/语音/弹窗/路由）
        └── i18n/
            ├── i18n.js     # 216 行 — 语言核心 + 显示层映射助手 + locale 化日期/数量
            ├── en.js       # 245 行 — 英文字典（249 键）
            └── zh-CN.js    # 246 行 — 中文字典（249 键，与 en 对齐）
```

## 3. 数据库 Schema（server/db.js，SQLite, WAL, foreign_keys ON）

```sql
CREATE TABLE ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,              -- 正名（解析后规范化；存储值恒为中文正名）
  aliases TEXT NOT NULL DEFAULT '[]',   -- JSON 数组
  category TEXT,                   -- 蔬菜/肉类/蛋类/水产/菌菇/主食/豆制品/调味/水果/干货…
  quantity REAL,                   -- 数字数量（可为 null）
  unit TEXT,                       -- 个/块/节/克…（可为 null）
  approx_text TEXT,                -- "约300克"/"一小把" 等模糊量（用户原文）
  storage TEXT NOT NULL DEFAULT 'fridge',  -- fridge | freezer | pantry
  expiry_text TEXT,                -- 到期备注（自由文本）
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,       -- 内置/导入/AI 生成食谱按名去重
  description TEXT,
  image_emoji TEXT NOT NULL DEFAULT '🍽️',
  image_url TEXT,
  source_url TEXT,                 -- 导入来源
  origin TEXT NOT NULL DEFAULT 'user',   -- builtin | user | imported | ai
  ingredients TEXT NOT NULL DEFAULT '[]', -- JSON: [{name,amount,essential,grams?}]
  steps TEXT NOT NULL DEFAULT '[]',       -- JSON: [string]
  prep_time INTEGER NOT NULL DEFAULT 0,
  cook_time INTEGER NOT NULL DEFAULT 0,
  difficulty TEXT NOT NULL DEFAULT '简单', -- 简单 | 中等 | 较难
  tags TEXT NOT NULL DEFAULT '[]',        -- JSON: [string]
  tips TEXT,
  substitutions TEXT,
  translations TEXT,               -- ★ JSON：{"en":{name,description,ingredients,
                                   --   steps,tips,partial,source}}；AI 翻译结果，
                                   --   原始字段永不覆盖（幂等 ALTER TABLE 迁移）
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE collection (          -- 每食谱一条（用户收藏状态）
  recipe_id INTEGER PRIMARY KEY REFERENCES recipes(id) ON DELETE CASCADE,
  status TEXT NOT NULL,            -- favorite | want_to_try | often  ('none' → 删行)
  times_cooked INTEGER NOT NULL DEFAULT 0,
  last_cooked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
  recipe_name TEXT,                -- 冗余存名（recipe 删了也能追溯）
  type TEXT NOT NULL,              -- like | dislike | star | cooked
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE preferences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,              -- like_ingredient | dislike_ingredient |
                                   -- like_style | dislike_style | like_dish | dislike_dish | note
  content TEXT NOT NULL,           -- 一句话（用户输入语言原文，EN 界面下快捷标签存英文句）
  tags TEXT NOT NULL DEFAULT '[]', -- JSON: [清淡, 汤, 快手, …]（存储值恒为中文标签）
  source TEXT NOT NULL DEFAULT 'explicit',  -- explicit | inferred
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

要点：
- JSON 字段以 TEXT 存储，读写用 `rowToJson()` 解析；`translations` 恒为对象（非数组）。
- `dislikedRecipeNames()` 用 `COALESCE(f.recipe_name, r.name)`（LEFT JOIN）保证只存了 recipe_id 的 dislike 也能排除。
- 种子：启动时 `seed()` 用 `upsertRecipe` 幂等写入 39 道内置食谱（`origin='builtin'`）。
- **i18n 迁移**：`ALTER TABLE recipes ADD COLUMN translations TEXT` 在 try/catch 中幂等执行（列已存在则跳过）。
- 数据目录可用 `KITCHEN_DATA_DIR` 环境变量覆盖（部署时挂载持久卷）。
- **显示层原则**：所有存储值（食材正名、食谱名、偏好句、标签）保持录入原文（正名为中文）；语言切换只改渲染层，不改 DB。

## 4. REST API（server/index.js — 25 条路由，exact-key 优先匹配）

> **所有路由都接受 `X-App-Language: en|zh-CN` 请求头**（前端 `api()` 自动附带）；
> 面向用户的文案字段（message/reason/note/title/summary…）按该头本地化，结构化字段不变。

### 状态与元信息
| 路由 | 说明 |
|---|---|
| `GET /api/health` | `{ok, ai_source: 'llm'\|'fallback', model}` |
| `GET /api/state` | 一次取回全部：`{meta{ai_source,llm_model,time}, inventory[], recipes[](含 _collection), preferences[], inferred[], feedback[≤30]}` |
| `GET /api/i18n/names` | ★ 下发显示映射：`{recipe:{id→{name,desc}}, ingredient:{正名→{en,zh}}, unit, category, storage, difficulty, tag}`（前端 `loadNames()` 一次拉取缓存） |

### 确定性报告（★ 双语 Phase 0 新增）
| 路由 | 说明 |
|---|---|
| `GET /api/freshness` | 新鲜度报告：`{title, summary, items[{id,name,status,days,shelf,storage,note,expiry_text}]}`，status ∈ fresh/ok/use-soon/check/expired；按 lang 本地化 note/summary |
| `POST /api/shopping` | 购物清单：body 可带 `{recipe_ids[]}` 覆盖默认（否则用当前推荐 ready+missing）；`{title,message,items[{name,canon,amount,used_in,dishes}]}`；amount 全知才给数 |
| `POST /api/audit` | 冰箱体检：`{title,total,zones{fridge,freezer,pantry},priority,makeable[{recipe_id,emoji…}],unused,suggestions}`；只读、离线可跑 |

### 食材
| 路由 | 说明 |
|---|---|
| `POST /api/ingredients/parse` | `{text}` → `{items[], source}` 只解析不入库（供确认弹窗）；**中英混合均可** |
| `POST /api/ingredients` | `{items[≤50]}` → 入库；`mergeItems()` 按正名/别名去重，同单位数量相加 |
| `PUT /api/ingredients/:id` | patch 任意字段 |
| `DELETE /api/ingredients/:id` | 删除 |

### 推荐
| 路由 | 说明 |
|---|---|
| `POST /api/recommend` | `{mood[], note, count≤6}` → `{source, ready[], missing[], ideas[], combo}`；文案按 lang；空库存返回 `{empty:true, message}` |

### 食谱
| 路由 | 说明 |
|---|---|
| `GET /api/recipes/:id` | 详情 + `_collection` + `_feedback[]`（含 translations） |
| `POST /api/recipes` | 手工/程序建食谱（按名 upsert） |
| `POST /api/recipes/:id/translate` | ★ `{target:'en'}` → LLM 翻译存入 `translations.en`（无 key → 词典映射 + `partial:true` 如实标注）；原始字段永不覆盖 |
| `PUT /api/recipes/:id` | 修改（`origin='builtin'` 拒绝 400） |
| `DELETE /api/recipes/:id` | 删除（builtin 拒绝） |
| `POST /api/recipes/import-url` | `{url}` → 服务端抓取（urlfetch）→ 结构化 → 入库；失败返回 `{ok:false, reason}`（诚实）。⚠ 上线前需 SSRF 防护 |
| `POST /api/recipes/import-text` | `{text, url?}` → 规则/LLM 抽取 → 入库 |

### 收藏 / 反馈 / 偏好
| 路由 | 说明 |
|---|---|
| `POST /api/collection` | `{recipe_id, status: favorite\|want_to_try\|often\|none}`（none=移除） |
| `DELETE /api/collection/:id` | 删除收藏行 |
| `POST /api/feedback` | `{recipe_id?, recipe_name?, type: like\|dislike\|star\|cooked, note?}`；cooked 会 +1 次数并记 last_cooked_at |
| `POST /api/preferences` | `{kind,content,tags}` 直存，或 `{text}` 走 AI 解析（按 lang） |
| `PUT /api/preferences/:id` / `DELETE` | 改/删 |

### 自然语言指令
| 路由 | 说明 |
|---|---|
| `POST /api/nl/action` | `{text}` → 意图分类：ingredients / want_to_try / like / dislike / cooked / preference / unknown，直接执行并返回本地化确认消息；**中英混合均可** |

路由机制：`routes` 是 `METHOD path` → handler 的字典；先查 exact key，再按 pattern 做 `:param` 分段匹配（`matchPath`）。所有 API 错误以 `{error}` JSON 返回。

## 5. AI 子系统

### 5.1 Provider 门面（provider.js）
6 个任务，每个都是 **LLM-first + 规则兜底**，单任务失败只影响该任务，且都透传 `lang`：

| 任务 | LLM 输出 schema（要点） | 兜底实现 |
|---|---|---|
| `parseIngredients(text, lang)` | `items[{name,quantity,unit,approx_text,storage,category,aliases}]` | `fb.parseIngredients` 中英混合词典+正则 |
| `recommend(ctx)` | `ready/missing/ideas[{ref,name,reason,have,missing,new?,steps?…}] + combo{title,dishes,note}` | `fb.recommend` 打分三档 + `fb.buildComboPublic`（按 lang） |
| `extractRecipe(text,url,lang)` | 完整 recipe 结构（文本字段按 lang） | `fb.extractRecipeFromText`（食材：/步骤： 头、内联"食材：a、b"、"名 量"行） |
| `parsePreference(text, lang)` | `{kind(白名单),content,tags,dish}` | `fb.parsePreference` 规则（无信号返回 null，不编造） |
| `classifyAction(text, names, lang)` | `{action, items?, dish?, pref?}` | `fb.classifyAction` 6 意图正则（中英） |
| `translateRecipe(r, target)` | 完整翻译对象 | 词典映射（`RECIPE_DESC_EN` + `ING_NAMES`），缺 LLM 时步骤/贴士 → `partial:true` |

Sanitizer（不信任模型）：items ≤30、storage 白名单、recipe ingredients ≤40、difficulty 白名单（简单/中等/较难）、tags ≤10、字段长度截断。
LLM 自创新菜（`new:true`）经 `_onNewRecipe` 钩子以 `origin='ai'` 入库。
LLM 与兜底的文本字段缺失时回退 `st(lang, key)` 服务端文案表。

### 5.2 LLM 客户端（llm.js）
- 任意 OpenAI 兼容 endpoint（`.env`: `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `LLM_MODEL`）。
- `response_format: {type:'json_object'}` + `stripJsonFence` 容错。
- 45s 超时（AbortController）。
- 5 个 prompt 构造器**全部带 `lang` 参数**：指令要求模型以目标语言（English / 简体中文）输出面向用户的文本字段；结构化枚举（kind/storage/difficulty/essential）固定不变。

### 5.3 规则引擎（fallback.js）— 双语
- `DICT`：~90 个中文正名 → {aliases, category}（含地区别名：淮山/铁棍山药→山药，上海青→油菜…）；`bilingual.js` 的 `ING_NAMES`/`ING_EN_EXTRA` 经 `addEnAlias()` 自动注入英文别名（大小写不敏感、词边界匹配）。
- **中文**：数字 `parseCnNum`（零~百）、量词表、约数短语（大概/约…克）、模糊量（一小把/几根/半根/少许/适量/两把…）。
- **英文**：`EN_NUM`（a/two/half…）、`EN_WEIGHT_RE`（grams/kg/lbs/oz/ml…）、`enToGrams`、"about 500 grams of spinach" / "two bunches" 结构。
- **混合**：`detectLang()` 按 CJK/拉丁字符占比分流，一句里中英并存也各自解析。
- `estimateGrams`：approx_text 优先，否则 quantity × (GENERIC_UNIT_GRAMS[unit] ?? UNIT_GRAMS[正名] ?? 100)。
- 推荐：必备食材（seasoning `essential=false`，`UNIVERSAL_SEASONINGS` + `PANTRY_SEASONINGS` 自动降级）→ missing 数定档（0=ready / ≤2=missing / 其余按 likeHit 或有料率≥0.5 进 ideas）→ 数量不足降级 + shortageNote → 偏好/收藏/心情计分 → 每核心食材最多 2 道（多样性）。
- 搭配：优先不需要额外食材的汤/粥 + 2 个不同核心的主菜 + 主食（有大米→米饭；有面条→汤面；粥已算主食）；角色（汤/主菜/主食/菜）经 `COMBO_ROLE_KEY + st()` 本地化。

### 5.4 确定性报告模块（双语 Phase 0 新增）
- **freshness.js**：每食材 `shelfDays(正名, category, storage)`（先查正名覆盖表，再查 类别×存放区 兜底表，如 叶菜冷藏 3 天 / 冷冻肉 60 天 / 水产冷藏 1 天）+ `expiry_text` 解析（已过期/明天/N 天…）→ 状态 fresh/ok/use-soon/check/expired + 本地化 note。
- **shopping.js**：从目标食谱（默认 = 当前推荐 ready+missing）聚合必备且缺的食材，按正名去重、合并出现菜品（`used_in`），数量全知才给 `amount`。
- **audit.js**：只读巡检 — 分区统计、优先处理（use-soon/check/expired）、现在能做（ready 档）、闲置食材（不出现在任何食谱食材里）、建议文案（先吃 X / Y 建议冷冻 / 补 Z）。

### 5.5 URL 抓取（urlfetch.js）— 诚实性规则
顺序：JSON-LD `Recipe`（最佳，组装"食材：… 步骤：1. …"回灌抽取器）→ og:/meta/<title> → 可见正文。
失败闸门：登录墙文案检测（"扫码登录/请登录/APP 内查看"…）、正文 <40 字、无食谱结构特征 → 返回 `{ok:false, reason}`，**绝不把垃圾当成功**。
⚠ **安全缺口（上线前必修）**：未校验目标地址（SSRF）— 需加私有/内网 IP 段与重定向回环黑名单。

## 6. 前端（public/）

- 单文件 SPA `app.js`（1340 行）：`state = {data, recs, invTab, recTab}`；`loadState()` 拉 `/api/state`；4 个 render 函数对应 4 个 section；底部 tab 切换。
- **i18n 层**（`js/i18n/`）：
  - `en.js`/`zh-CN.js`：纯字典，249 键对齐（键缺失会被检查脚本 `/tmp/check-keys.mjs` 发现）。
  - `i18n.js`：`t(key, params)`（嵌套键 + `{param}` 插值）、`getLang()`/`setLang()`（localStorage `kitchen.lang`，默认 `en`）、`applyChrome()` 刷 title/brand/nav/切换器后触发 `onLangChange` 重渲染当前视图；`loadNames()` 一次拉 `/api/i18n/names` 缓存；显示助手 `ingName/recipeName/recipeDesc/storageLabel/diffLabel/moodLabel/tagLabel/unitLabel`（映射缺失时**优雅回退存储原文**）；`fmtDate/fmtQty/locApprox` 用 `Intl`（en-US / zh-CN）。
  - **显示层原则**：所有渲染名/描述/状态经映射助手；编辑表单用 `data-stored` vs `data-display` 区分，未改动字段回写存储原文 → 切换语言永不改 DB。用户自述内容（偏好句、反馈、导入菜名）按录入语言显示（EN 界面下新增的快捷偏好存英文句）。
- `api(path, body, method)` 统一 fetch 封装：GET/HEAD 绝不带 body；**每个请求自动附 `X-App-Language`**。
- `EMPTY_STATE` 常量：任何加载失败 → 渲染空状态 + toast，**永不白屏**（init 与 nav 双重防御）。
- `Voice` 对象封装 Web Speech：识别语言 = `localStorage 'kitchen.voiceLang'`（`'auto'|'zh-CN'|'en-US'`，设置弹窗可改；`srLang()` 映射，auto→zh-CN 基座对中英混合更稳）；`attachVoice(btn,{input,status,onText})` 复用。
- 组件：新鲜度徽章/提醒条、体检弹窗、购物清单卡（勾选+复制）、食谱详情 🌐 翻译按钮 + `tr-note`（partial 琥珀色标注）、设置弹窗（界面语言 + 语音语言）。

## 7. 关键实现决策 (Key Decisions)

1. **GET 绝不带 body**：浏览器 Fetch 规范禁止 GET/HEAD 携带 body；前端 `api()` 曾因把 `JSON.stringify(null)="null"` 当 body 发出导致白屏。修复：仅 `method ∉ {GET, HEAD}` 且 `body != null` 时附加 body；`init()`/`nav()` 失败回退 `EMPTY_STATE`。
2. **零依赖**：不用 Express/ORM/前端框架 — `node:http` + `node:sqlite` + 原生 DOM。部署 = 一个 Node 进程；换 AI 只改 `.env`。
3. **AI 门面单一集成点**：换模型/厂商/加多模态只动 `provider.js`；每个任务独立降级。
4. **不信任 LLM 输出**：所有字段过白名单/长度 sanitizer；枚举字段语言无关。
5. **正名去重（双语核心机制）**：`canonicalName()` 把别名归一（西红柿→番茄；spinach→菠菜），`mergeItems()` 入库合并同食材 → **同一食材在任何语言下都只有一个条目**；双语映射全部挂在这个正名上。
6. **i18n 只做显示层，不改存储**：DB 值 = 录入原文（正名恒为中文）；语言切换 = 前端映射 + 服务端按 `X-App-Language` 出文案。这是"切换语言不得修改已存数据"需求的直接实现。
7. **诚实的 URL 导入**：抓取失败必须给出真实 reason；文字导入一等公民。
8. **dislike 硬排除**：`dislikedRecipeNames()` 推荐前剔除；`COALESCE(name)` 防漏网。
9. **内置食谱保护**：builtin 不可改/删（400），可收藏/反馈；AI 新菜 `origin='ai'`。
10. **静态资源 no-cache**：前端改动刷新即生效。

## 8. 双语（Bilingual）架构 — ✅ 已实施

> 状态（2026-12-08）：**已实现并测试**（36/36 无头浏览器检查 + REST 双语 API 测试）。

- **默认 en**；顶栏 EN|中文 切换器；`kitchen.lang` 持久化；切换即时重渲染当前视图（不刷新页面）。
- **词典**：前端 249 键 ×2（`i18n/en.js`、`zh-CN.js`）；服务端 `bilingual.js` 是词汇单一事实源（食材/菜名/单位/分类/难度/标签 + `st()` 文案表），经 `GET /api/i18n/names` 下发显示映射。
- **语言传递**：前端 `api()` 附 `X-App-Language`；服务端 `langOf(req)` 归一化（缺省 en）；所有面向用户文案按 lang 输出；LLM prompt 5 构造器带 lang。
- **输入解析**：`fallback.js` 中英混合（EN 别名注入 DICT + EN 数字/重量 + `detectLang` 分流）；"500 grams of spinach" 与 "两把青菜" 入同一正名。
- **食谱翻译**：39 内置菜静态 EN 映射；导入/用户菜 `translations` 列 + `POST /api/recipes/:id/translate`（LLM 全译；无 key 词典部分译 + `partial` 如实标注）；原始字段永不覆盖。
- **语音独立**：`kitchen.voiceLang`（auto/zh-CN/en-US）与界面语言解耦，设置弹窗可配。
- **日期/数量**：`Intl.DateTimeFormat`（en-US/zh-CN）；`fmtQty`/`locApprox`（`CN_PHRASES` 把"约几块/两把"显示为 "a few pieces / two handfuls"）。
- **验收**：两语言 × 4 视图 + 切换器 + 设置 + 新鲜度条 + 体检 + 翻译 + 无 console 错误（`/tmp/cdp-test.mjs` CDP 脚本，可复跑）；切换语言前后 DB 不变。
