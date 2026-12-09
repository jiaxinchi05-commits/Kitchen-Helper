# 🍳 Personal AI Kitchen Assistant

A personal kitchen companion website: tell it what's in your fridge — by voice or text — and it decides what you can cook tonight, learns your taste over time, and reminds you what's going off first.

**Fully bilingual: English (default) and Simplified Chinese (简体中文)**, with a persistent `EN | 中文` switcher in the top bar.

> 一个属于你自己的厨房助手网站：告诉它冰箱里有什么（语音或文字都行），它帮你决定今晚吃什么、慢慢了解你的口味、提醒哪些食材要尽快吃。**完整支持英文（默认）与简体中文**，右上角 `EN | 中文` 切换即时生效并记住你的选择。

---

## ✨ Features

| Feature | What it does |
|---|---|
| 🎤 Voice / natural-language input | "The fridge has 2 scallions, about 300g of pork, 4 eggs…" → parsed into a structured list you confirm before saving. Works in both languages. |
| 📋 Fridge inventory | Storage zones (refrigerated / frozen / pantry), quantities (exact or "a small handful"), notes, expiry reminders. Duplicate items auto-merge. |
| 🍲 3-tier recommendations | 👍 Ready to cook · 🛒 Missing 1–2 items (with what to buy & roughly how much) · 💡 Inspiration based on your taste. |
| 🍱 Meal combos | Soup + main + staple suggestions that use up as many of your current ingredients as possible. |
| 🥬 Freshness report | Per-ingredient status (fresh / use soon / check / expired) with a reminder bar. |
| 🛒 Shopping list | Generated from a recipe or tonight's suggestions; one-tap copy. |
| 🧊 Fridge audit | One-tap read-only health check: what to eat first, what's unused, what you could cook. |
| 📖 Recipe collection | Import from URL (honest failure when a page can't be scraped — e.g. app-only content — with a text-import fallback), favorites / want-to-try / often / cooked, full ingredient-availability view. |
| 💛 Taste learning | Say "I prefer light food" or tap quick chips; liked recipes rank higher, **disliked recipes are excluded** from recommendations. |
| 🌐 Bilingual, by design | Every screen, toast, modal, and AI-generated message adapts to the selected language — instantly, without reload, and the preference is remembered. Ingredient/recipe names map via a built-in EN↔ZH dictionary; **stored data is never rewritten** (display-layer-only i18n). |
| 🎙️ Independent voice language | Voice recognition language (Auto mixed / 中文 / English) is set separately from the interface language, in ⚙️ Settings. |
| 🧠 Modular AI with offline fallback | Optional LLM (any OpenAI-compatible API). Without a key, a built-in rule engine + 39-recipe bilingual library keeps the whole app functional. |
| 💾 Local persistent storage | Single SQLite file; nothing leaves your machine (except optional LLM calls and URL imports). |

---

## 🧱 Technology Stack

- **Backend:** Node.js ≥ 22.5 — `node:http` + built-in `node:sqlite` (WAL mode). **Zero npm dependencies, no build step.**
- **Frontend:** Vanilla HTML / CSS / JavaScript ES modules (hash-routed SPA), served from `public/`.
- **Voice:** Web Speech API (browser-side; Chrome/Edge recommended).
- **i18n:** Client-side locale files (`public/js/i18n/`) + server-side localization of API responses via the `X-App-Language` request header.
- **Data:** One SQLite database `data/kitchen.db` (auto-created; the 39 built-in recipes re-seed on startup if missing).

---

## 🚀 Getting Started

**Prerequisite:** Node.js **22.5 or newer** (check with `node -v`). No `npm install` needed.

```bash
# 1. Start the server
node server/index.js
#    (equivalently: npm start  ·  npm run dev restarts on file changes)

# 2. Open
http://localhost:3000
```

The startup log also prints a LAN URL so a phone on the same Wi-Fi can open it.

### Optional: enable a real LLM

The app works completely offline without any key. To get smarter parsing/recommendations/translation:

```bash
cp .env.example .env
```

then edit `.env`:

| Variable | Meaning |
|---|---|
| `OPENAI_API_KEY` | Required to enable LLM mode. **Server-side only — never sent to the browser.** |
| `OPENAI_BASE_URL` | Any OpenAI-compatible endpoint. Default `https://api.openai.com/v1`; also works with DeepSeek (`https://api.deepseek.com/v1`), Moonshot/Kimi (`https://api.moonshot.cn/v1`), local Ollama (`http://localhost:11434/v1`). |
| `LLM_MODEL` | Model name, default `gpt-4o-mini` (e.g. `deepseek-chat`, `kimi-k2-0905-preview`, `qwen2.5:7b`). |
| `PORT` | Default `3000`. |

The top-right badge shows the current mode: `Offline mode` (amber) or `AI · <model>` (green).

### Optional: data location

By default the database lives in `data/kitchen.db` (git-ignored). Set `KITCHEN_DATA_DIR=/some/path` to move it. To reset everything, stop the server and delete the `data/` directory — built-in recipes re-seed automatically.

---

## 🌐 Bilingual Support — How It Works

- **Default language: English.** A persistent `EN | 中文` switcher sits in the top bar; ⚙️ Settings also holds the independent **voice recognition language** (Auto mixed 中/EN, 中文, English).
- **Instant, no reload.** Switching re-renders the current view and updates the title, brand, and bottom navigation. The choice is stored in `localStorage` and survives restarts.
- **Display-layer-only.** The database stores canonical values (Chinese ingredient/recipe names, user notes, enum values). Language switching maps *display* through the `/api/i18n/names` dictionary — stored data is never mutated, so your records stay intact across languages.
- **AI-generated content** (recommendation reasons, freshness notes, audit reports, shopping lists, combo suggestions, API messages) is localized server-side based on the `X-App-Language` header the frontend sends.
- **Locale-aware dates & quantities** via `Intl` (e.g. "Dec 8" vs "12月8日"; "about 300 g" vs "约300克").
- **Recipe translation:** built-in recipes have dictionary-mapped EN names/descriptions; a 🌐 Translate button on any recipe saves an AI translation (`translations` column) without touching the original.

### Project status

**Phase 0 (bilingual UI) — complete & tested.** All four pages (Tonight / Fridge / Recipes / My Taste), every modal, toast, and empty state verified in both languages with a headless-browser test (36/36 checks). A **static GitHub Pages demo** of the app is published (see below); the local full-featured app (optional LLM, URL import, personal SQLite data) is unchanged.

---

## 🌍 Live Demo (GitHub Pages, static)

A static demo of this app runs on **GitHub Pages** — open it, no install, no server:

- **URL:** `https://jiaxinchi05-commits.github.io/Kitchen-Helper/`
- **How it works:** the site (in `docs/`) is the same frontend plus a small adapter, `docs/js/static-api.mjs`, which patches `window.fetch` and answers every `/api/*` call from **browser localStorage** using the identical rule engine the Node backend runs in offline mode (`server/ai/`, copied to `docs/js/engine/`). No request ever leaves your browser.
- **Your data stays yours:** the demo starts with the 39 built-in recipes and 8 sample ingredients; anything you add or change is saved **only in this browser's localStorage** — not shared with other visitors, not synced across devices. Clearing your browser data resets the fridge.
- **Offline AI only:** there is deliberately no LLM and no API key in client code. Recommendations, ingredient parsing, freshness, shopping lists, audit and My Taste all run on the built-in rule engine — exactly what the Node server does without `OPENAI_API_KEY`.
- **URL import is disabled** (there is no server to fetch pages); **text import still works** (paste "菜名 / 食材：… / 步骤：…" as usual). Voice input works too (HTTPS is provided by GitHub Pages).

**Published by GitHub Actions:** the workflow in `.github/workflows/deploy-pages.yml` uploads **only `docs/`** as the Pages artifact on every push to `main` (and can be triggered manually). In *Settings → Pages* the source must be **GitHub Actions** (not "Deploy from a branch"). The site uses relative asset paths, so it works at the subdirectory URL above.

**Try it locally:** `python3 -m http.server 8080 -d docs` → http://localhost:8080 (any static file server works; the app uses relative paths, so it also works from a subdirectory).

## 📁 Project Structure

```
Project/
├── server/
│   ├── index.js              # HTTP server + REST API + static files (node:http)
│   ├── db.js                 # SQLite layer (node:sqlite, WAL) + schema + reseed
│   ├── names.js              # ingredient-name canonicalization/aliases
│   └── ai/
│       ├── provider.js       # AI facade: LLM-first, rule-fallback per task
│       ├── llm.js            # OpenAI-compatible chat client
│       ├── fallback.js       # Rule engine: parsing / recommend / combos / prefs
│       ├── bilingual.js      # Single source of truth: EN↔ZH vocabularies & UI strings
│       ├── freshness.js      # Freshness assessment engine
│       ├── audit.js          # Fridge audit report builder
│       ├── shopping.js       # Shopping list builder
│       ├── recipes-builtin.js# 39 built-in homestyle recipes
│       └── urlfetch.js       # Server-side recipe page fetch (honest failures)
├── public/
│   ├── index.html
│   ├── css/style.css         # Warm, mobile-first design system
│   └── js/
│       ├── app.js            # SPA: routing, views, modals, voice, i18n wiring
│       ├── i18n.js           # i18n core: t(), language switching, display mapping
│       └── i18n/
│           ├── en.js         # English UI strings
│           └── zh-CN.js      # Simplified Chinese UI strings
├── docs/                     # GitHub Pages static demo (self-contained, no server)
│   ├── index.html            # public/index.html + relative asset paths + demo scripts
│   ├── css/style.css         # unmodified copy of public/
│   └── js/
│       ├── static-api.mjs    # NEW: fetch interceptor → localStorage "API"
│       ├── demo-banner.mjs   # NEW: self-contained EN/zh-CN static-demo notice
│       ├── engine/           # offline rule engine copied from server/ai/ (browser-safe)
│       └── app.js / i18n.js / i18n/   # byte-identical copies of public/
├── .env.example              # Optional LLM config template (real .env is git-ignored)
├── data/                     # Runtime data (git-ignored): kitchen.db + backups
├── PROJECT.md · ARCHITECTURE.md · PROGRESS.md · TODO.md
└── package.json              # name/scripts/engine only — zero dependencies
```

## 🔌 API (for debugging)

Every endpoint accepts `X-App-Language: en | zh-CN` for localized responses.

| Method & path | Purpose |
|---|---|
| `GET /api/state` | Full app state in one call (inventory / recipes / preferences / feedback / meta) |
| `GET /api/i18n/names` | Bilingual display dictionaries (ingredients, recipes, units, tags, …) |
| `POST /api/ingredients/parse` | Parse a sentence → structured items (no save) |
| `POST /api/ingredients` | Batch save (auto-merges duplicates) |
| `PUT /api/ingredients/:id` · `DELETE` | Edit quantity / remove |
| `GET /api/freshness` | Localized freshness report |
| `POST /api/audit` | Localized fridge audit report |
| `POST /api/shopping` | Localized shopping list (`{target_ids:[…]}` or tonight's suggestions) |
| `POST /api/recommend` | Recommendations (optional `mood`) |
| `GET /api/recipes/:id` · `POST /api/recipes/:id/translate` | Detail / save AI translation |
| `POST /api/recipes/import-url` · `import-text` | URL import (honest failures) / text import |
| `POST /api/preferences` | Save a preference (natural-language `{text}` or direct `{kind,content,tags}`) |
| `POST /api/feedback` | like / dislike / star / cooked |
| `POST /api/collection` | favorite / want_to_try / often / none |
| `POST /api/nl/action` | Voice "pass an order" intent classification |

## 🔒 Privacy & Security Notes

- Single-user, local-first: your fridge inventory, preferences, and history live only in `data/kitchen.db` on your machine (git-ignored; a pre-change backup sits alongside it).
- No account system yet — that's the next phase (see `TODO.md`). Until then, don't expose the port to the public internet.
- `.env` (LLM key) is git-ignored; only the empty `.env.example` is committed.
- Known pre-deployment gap: URL import fetches user-submitted URLs server-side; a private-IP/SSRF blocklist is on the TODO before any public deployment.

---

## 使用说明（中文）

**今日吃什么**：点 🎤 直接说「冰箱里还有两节山药、大概 300 克、四个鸡蛋、一小把香菇」→ 弹出确认清单（可改名/改量/删除）→ 入库（同名自动合并）。勾选心情（汤/粥/清淡/快手/辣/家常）后生成三档推荐 + 🍱 搭配建议；卡片上「👎 不喜欢」的菜以后不再推荐。

**我的冰箱**：全部/冷藏/冷冻/干货 筛选；语音、文字或手动添加；新鲜度提醒条、一键「冰箱体检」、按菜谱生成购物清单。做完菜记得更新数量。

**我的食谱**：粘贴 URL 导入（抓不到会如实说明原因并提供「用文字导入」）；语音/文字随口吩咐（「特别喜欢山药排骨粥，多推荐同类」「番茄炒蛋做过一次了」）；分类 ⭐收藏 / 🎯想试 / 👨‍🍳做过 / 🔁常做 / 🕐最近；详情里点「🌐 翻译」可生成并保存英文译文（原文不动）。

**我的口味**：直接说/打偏好，或点快捷标签；「我记住的偏好」与「我观察到的」分开显示，随时可删。

**语言**：右上角 `EN | 中文` 即时切换（不刷新页面），⚙️ 里可单独设置语音识别语言（自动·混合 / 中文 / English）。切换语言**不会改动任何已存数据**，只改变显示。

> 语音识别在 Chrome / Edge 桌面端体验最好；iPhone Safari 不支持 Web Speech API，会自动提示改用文字输入（功能相同）。
