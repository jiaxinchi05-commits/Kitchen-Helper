# 进度文档 (PROGRESS)

> 检查点：2026-12-08 · 离线模式（未配置 LLM key）· Node v26.14.0 · 端口 3000
> 历史检查点 2026-12-06（阶段 1–3）见下文，内容保持原样。

## ✅ 已完成

### 阶段 0 — 双语体验 + 新鲜度/购物/体检（2026-12-07 ~ 12-08，已完成并测试）
- [x] **i18n 架构**：`public/js/i18n/en.js` + `zh-CN.js`（各 249 键，对齐校验通过）+ `i18n.js` 核心（`t(key, params)`、`setLang()` 持久化 `kitchen.lang`、默认 `en`、切换即时重渲染不刷新页面、`onLangChange` 监听器）
- [x] **全站双语**：4 个视图（#/today #/fridge #/recipes #/taste）+ 顶栏 EN|中文 切换器 + 设置弹窗（界面语言 + **独立语音识别语言** auto/zh-CN/en-US）+ 所有弹窗/toast/空状态/确认框
- [x] **服务端语言贯通**：`langOf(req)` 读 `X-App-Language` 头（`app.js` 的 `api()` 自动附带）；`/api/state`、`/api/freshness`、`/api/audit`、`/api/shopping`、`/api/recommend`、`/api/ingredients/parse`、`/api/nl/action`、`/api/recipes/:id/translate`、`/api/i18n/names` 全部按语言返回面向用户的文案
- [x] **双语食材/食谱库（显示层映射，DB 不动）**：`server/ai/bilingual.js` 单一事实源 — 正名(中)→`{en,zh}` 食材映射、EN 别名表（`ING_EN_EXTRA`）、39 内置菜 EN 名+描述（`RECIPE_DESC_EN`）、单位/分类/存放/难度/标签映射、服务端文案表 `st(lang, key)`；`/api/i18n/names` 一次性下发给前端
- [x] **中英混合输入**：`fallback.js` 词典加英文别名（大小写不敏感词边界匹配）、EN 数字词/重量单位解析（"about 500 grams of spinach" → 菠菜≈500克）、`detectLang` 混合句分流；**同一食材不因语言不同产生重复条目**
- [x] **新鲜度跟踪**（P0-1）：`server/ai/freshness.js` 类别+存放区保质启发 + 用户 `expiry_text` 解析（明天到期/N 天/已过期…）→ 状态 fresh/ok/use-soon/check/expired；冰箱列表徽章 + 首页提醒条
- [x] **购物清单**（P0-2）：`server/ai/shopping.js` 聚合推荐缺失必备食材、去重合并、`used_in` 关联；UI 可勾选/复制
- [x] **冰箱体检**（P0-3）：`server/ai/audit.js` 只读报告（总数/分区/优先处理/现在能做/闲置食材/建议），确定性离线可跑
- [x] **食谱 AI 翻译**（P1-4）：`recipes.translations` JSON 列（幂等 `ALTER TABLE`）+ `POST /api/recipes/:id/translate`；有 LLM key → 全文翻译；无 key → 词典映射 + `partial` 如实标注；原始字段永不覆盖
- [x] **日期/数量 locale 化**：`Intl.DateTimeFormat`（en→en-US，zh-CN→zh-CN）；`fmtQty`/`locApprox` 跨语言一致（克→g、把→bunch、约→about…，`CN_PHRASES` 显示层映射）
- [x] **移动端布局加固**：长英文标签 `overflow-wrap:anywhere` + ≤380px 断点，390×844 无头浏览器实测不破版
- [x] **全链路测试（两语言）**：零依赖无头 Chrome CDP 脚本 **36 项检查全部通过**（默认 EN、切换 中文、4 视图 ×2 语言、设置弹窗、独立语音语言、新鲜度条、体检报告、食谱详情+翻译按钮、无 console 错误）；REST 双语 API 测试通过；**切换语言不改 DB**（显示层设计保证）
- [x] **数据保全**：改动前已备份 `data/kitchen.db.backup-2026-12-07-08-09-14` 与 `-08-09-22`；用户库存/偏好/反馈无丢失

### 阶段 1 — 核心闭环（MVP，已验收可用）
- [x] 零依赖 Node 服务：`node:http` + `node:sqlite`，WAL 模式，5 张表 + 幂等种子（39 道内置家常菜）
- [x] 移动端优先暖色 UI：4 tab 导航（今晚吃什么 / 我的冰箱 / 我的食谱 / 我的口味），弹窗 + toast
- [x] 语音输入：Web Speech API（continuous+interim），不支持的浏览器文字降级提示
- [x] 自然语言食材解析：中文数字/量词/约数（"两节山药，大概300克" → 结构化），LLM 优先 + 规则兜底
- [x] 确认清单弹窗：可改名/改量/改存放/删行；入库自动按正名去重合并（同单位累加）
- [x] 三档推荐（可以直接做 / 缺少 1-2 样 / 灵感）+ 数量充足度检查（不够会降级并说明）+ 一桌搭配（汤+主菜+主食，核心食材不重复）
- [x] 食谱详情：食材 ✓有/还缺/可选 实时对照库存、步骤、时长、难度、小贴士、替代食材
- [x] 反馈四键（❤️/👎/⭐/👨‍🍳）：dislike 硬排除不再推荐；cooked 累计次数
- [x] 收藏五态（favorite / want_to_try / often / 已做过 / 最近添加）
- [x] 口味偏好：明确偏好（语音/文字/快捷标签）+ 推断偏好（从点赞/收藏/做过归纳）+ 反馈历史
- [x] URL 导入（诚实失败：登录墙/APP 内查看/无正文 → 真实 reason + 文字导入引导）
- [x] 文字导入（菜名 + "食材：…" + "步骤：…" 规则结构化）
- [x] 随口吩咐意图分类（想做/做过/喜欢/不喜欢/报食材/偏好 6 类，直接执行）
- [x] `.env` 配置：任意 OpenAI 兼容接口（OpenAI/DeepSeek/Kimi/Ollama），key 只留服务端
- [x] 离线模式徽章（`离线模式` / `AI · 模型名`）

### 阶段 2 — 本轮 bug 修复（用户报告：白屏）
- [x] **根因**：`api()` 对 GET 请求把 `JSON.stringify(null)="null"` 当作 body 发出 → 浏览器抛 `Request with GET/HEAD method cannot have body` → `/api/state` 加载失败 → 渲染崩溃白屏
- [x] **修复**：`api()` 仅在非 GET/HEAD 且 `body != null` 时附加 body（参数全走 URL/JSON body，未把任何 GET 改成 POST）
- [x] **加固**：`EMPTY_STATE` 回退 + `init()`/`nav()` 防御 — 任何加载失败只出 toast + 空状态，永不白屏
- [x] **全量端点回归测试**（curl，均 200）
- [x] **数据保全**：未删除/重置 `data/kitchen.db`；测试只增删自造临时行

### 阶段 3 — 检查点文档
- [x] PROJECT.md / ARCHITECTURE.md / PROGRESS.md / TODO.md（本套文件，2026-12-08 已同步至双语完成状态）

## 📍 当前状态（2026-12-08）

- 服务器运行中：`http://localhost:3000`（手机可经局域网访问），**离线模式**（未配置 LLM key，全部规则兜底可用）
- DB 状态：39 内置食谱；9 条食材（含冷冻区猪肉末/排骨）；2 条口味偏好；2 条反馈；收藏 2。用户数据完好，未做任何重置
- **双语（en 默认 / zh-CN）已完成并测试**：36/36 无头浏览器检查 + REST 双语 API 测试通过；切换语言仅改显示层，DB 永不被翻译改写
- 新鲜度 / 购物清单 / 冰箱体检：已实现、已本地化、已测试
- 项目定位：**本地单用户应用，无账号体系，未部署到公网**（部署前置项见 TODO N-2/N-3）

## 🐛 未决 Bug

无已知功能 bug（白屏 bug 已修复并回归验证；双语阶段未发现新 bug）。

> 注意：用户验收时若仍见旧界面/旧错误，先**强制刷新**（Cmd+Shift+R）排除浏览器缓存（静态资源本身 no-cache）。

## ⏭️ 下一步（按 TODO.md 新优先级）

1. **N-1 GitHub 提交准备（进行中）** — 安全检查 ✅ → 文档同步 ✅（本轮）→ 首次提交 → 展示清单后等用户批准 → 推送
2. **N-2 账号/安全设计** — "先个人账号、后可共享厨房"方案：users 表 + 密码哈希 + 会话/令牌 + 各表 user_id + 归属校验 + 单用户数据迁移 + 共享厨房扩展（kitchens/membership）+ URL 导入 SSRF 黑名单。**设计说明先于任何实现**
3. **N-4 部署** — N-2/N-3 完成前不部署公网；届时 Render/Railway 单进程 + `KITCHEN_DATA_DIR` 持久卷
