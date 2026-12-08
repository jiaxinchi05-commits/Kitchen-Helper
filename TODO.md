# 待办 (TODO) — 按优先级

> 图例：🔴 P0 必须 · 🟠 P1 核心 · 🟡 P2 打磨
> 完成一项勾一项；完成后同步更新 PROGRESS.md。
> 截至 2026-12-08：**Phase 0 双语 UI + 新鲜度/购物清单/冰箱体检 全部完成并通过测试**（36/36 浏览器检查 + API 双语测试）。

## ✅ 已完成（本轮全部勾销）

### 🔴 P0 — 用户验收点名项

- [x] **P0-1 食物新鲜度跟踪** — `server/ai/freshness.js`（类别+存放区保质启发 + `expiry_text` 解析）；`GET /api/freshness` 按 lang 返回；状态 fresh/ok/use-soon/check/expired；冰箱列表徽章 + 首页"需优先处理"提醒条；文案双语。
- [x] **P0-2 购物清单** — `server/ai/shopping.js` 聚合推荐（ready+missing）缺失必备食材、去重合并；`POST /api/shopping`（body 可带 recipe_ids 覆盖）；UI 卡片可勾选/复制；双语。
- [x] **P0-3 冰箱体检** — `server/ai/audit.js`（只读报告：总数/分区/优先处理/能做的菜/闲置/建议）；`POST /api/audit` 确定性离线可跑；冰箱页"🔍 体检"弹窗报告；双语。
- [x] **P0-4 双语 UI 核心** — `public/js/i18n/en.js` + `zh-CN.js`（各 249 键）+ `i18n.js`（`t()`、`setLang()` 持久化 `kitchen.lang` 默认 en、即时重渲染）；顶栏 EN|中文 切换器；`index.html` 静态标签由 JS 按语言填充；日期 `Intl.DateTimeFormat` locale 化；数量/单位跨语言一致。

### 🟠 P1 — AI 与数据层双语化

- [x] **P1-1 语言贯通服务端** — `api()` 自动带 `X-App-Language` 头；`langOf(req)` 归一化；所有面向用户的消息（推荐/搭配/缺失/确认语/新鲜度/体检/购物/空库存/错误）按 lang 输出（`bilingual.js` `st()` 表）。
- [x] **P1-2 LLM prompt 双语** — `llm.js` 5 个 prompt 构造器全部带 `lang` 参数，要求模型以目标语言输出文本字段；枚举字段固定不变；`provider.js` 各任务透传 lang。
- [x] **P1-3 双语食材库** — `server/ai/bilingual.js`：正名(中) → `{en, zh}` 映射 + EN 别名表（`ING_EN_EXTRA`）；`GET /api/i18n/names` 下发显示映射；`fallback.js` DICT 加英文别名（`addEnAlias`）+ EN 数量解析（`EN_NUM`/`EN_WEIGHT_RE`/"about 500 grams of spinach" 归一到菠菜）+ 中英混合输入（`detectLang`）；用户原始名保留，显示层映射，**不产生重复条目**。
- [x] **P1-4 食谱命名双语** — 39 内置菜静态 EN 映射（`RECIPE_DESC_EN`）；`recipes.translations TEXT`（JSON，幂等 `ALTER TABLE`）；`POST /api/recipes/:id/translate`（有 key 走 LLM 含步骤/贴士，无 key 词典映射 + `partial` 如实标注）；原始字段永不覆盖。
- [x] **P1-5 多语言语音识别** — `kitchen.voiceLang` = auto/zh-CN/en-US，设置弹窗可配；`srLang()` 映射到 Web Speech locale（auto→zh-CN 基座对中英混合更稳）；解析层双语兜底。

### 🟡 P2 — 打磨与验收

- [x] **P2-1 布局校验** — 长标签不撑破手机布局（`overflow-wrap:anywhere` 系列 + ≤380px 断点隐藏 ai-badge）；390×844 无头浏览器实测。
- [x] **P2-2 通知/提醒** — 首页顶部新鲜度提醒条（绿色"都还新鲜"/琥珀"建议尽快处理 N 样"，可点开）；空状态/加载/错误消息双语齐全。
- [x] **P2-3 全链路双语测试** — 无头 Chrome CDP 脚本 36/36 通过（两语言 × 4 视图 + 切换器 + 设置 + 体检 + 翻译 + 无 console 错误）；REST 双语 API 测试通过；切换语言不改 DB（显示层设计保证）。
- [x] **P2-4 文档** — README 重写（英文为主 + 中文使用说明，含双语架构说明与 API 全表）；PROGRESS/ARCHITECTURE/TODO 同步至 2026-12-08 状态。
- [ ] **P2-5 （可选）LLM 润色** — 配置 key 后让 LLM 对体检/购物报告做语言润色（保持确定性结果为准）。**未做，非阻塞。**

## ⏭️ 下一步（新优先级）

- [ ] **N-1 GitHub 提交准备（进行中）** — 安全检查（.gitignore/data/.env）→ 文档同步（本轮）→ 首次提交 → 用户批准后推送。
- [ ] **N-2 账号/安全设计（实现前必须先出方案）** — 当前为**本地单用户、无认证**。若将来上云多用户：需 users 表 + 密码哈希 + 会话/令牌认证 + 各表 user_id 归属 + 请求级归属校验 + 从全局单用户数据迁移；"共享厨房"可后续用 kitchens/membership 表扩展。方案未定前**不做任何认证代码**。
- [ ] **N-3 URL 导入 SSRF 防护（上线前必做）** — `urlfetch.js` 目前不做目标地址校验；公网部署前需加私有 IP/内网段/重定向回环黑名单（127.0.0.0/8、10/8、172.16/12、192.168/16、169.254/16、::1 等）。
- [ ] **N-4 部署（明确暂不做）** — Render/Railway 单进程 + `KITCHEN_DATA_DIR` 持久卷；完成 N-2/N-3 之前**不部署到公网**。

## 依赖与风险

- N-1 是独立的（文档/仓库卫生），不阻塞运行。
- N-2 → N-3 都是 N-4（公网部署）的前置。
- `ALTER TABLE ADD COLUMN` 在 SQLite 安全（不改写既有行）；**任何情况下不删 `data/`**；改动前已有备份（`data/kitchen.db.backup-2026-12-07-*`）。
