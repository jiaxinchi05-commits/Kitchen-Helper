// ============================================================
//  My Kitchen · 我的厨房 — frontend app (vanilla ES module, zero deps)
//  四个视图 / four views: Tonight / Fridge / Recipes / My Taste
//
//  Bilingual EN / 中文:
//   • All UI text goes through t() — locale files: js/i18n/en.js, js/i18n/zh-CN.js
//   • Every API request carries X-App-Language so the server localizes its
//     responses (recommendations, freshness, audit, shopping, NL messages).
//   • Stored data (names, notes, quantities) is NEVER rewritten — display
//     mapping only, via /api/i18n/names + helpers below.
// ============================================================
import {
  t, getLang, setLang, initLang, onLangChange, loadNames,
  ingName, recipeName, recipeDesc, storageLabel, diffLabel, moodLabel,
  tagLabel, catLabel, unitLabel, locApprox, fmtQty, fmtDate,
  srLang, getVoiceLang, setVoiceLang,
} from './i18n.js';

const isEn = () => getLang() === 'en';
const joinList = (arr) => arr.join(isEn() ? ', ' : '、');

// ---------- 小工具 ----------
const $  = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Storage keys are stable enums (never translated) — labels via storageLabel()
const STORAGE_KEYS = ['fridge', 'freezer', 'pantry'];
const STORAGE_EMOJI = { fridge: '🧊', freezer: '❄️', pantry: '🌾' };
// Category emoji keyed by the STORED (Chinese) category value
const CAT_EMOJI = { '蔬菜': '🥬', '肉类': '🍖', '蛋类': '🥚', '水产': '🐟', '菌菇': '🍄', '主食': '🍚', '豆制品': '🧆', '豆腐': '🧆', '调料': '🧂', '调味': '🧂', '水果': '🍎', '饮品': '🥛' };
// Mood keys are stored enums — display via moodLabel()
const MOODS = ['汤', '粥', '清淡', '快手', '辣', '家常'];

// Safe empty state so a failed load never blanks the whole app
const EMPTY_STATE = {
  meta: { ai_source: 'fallback', llm_model: '', time: '' },
  inventory: [], recipes: [], preferences: [], inferred: [], feedback: [],
};

async function api(path, body, method = 'POST') {
  const m = String(method || 'POST').toUpperCase();
  const opts = { method: m, headers: { 'X-App-Language': getLang() } };
  // The Fetch spec forbids any body on GET/HEAD requests — browsers throw
  // "Request with GET/HEAD method cannot have body". So: only attach a body
  // for methods that allow one, and only when a body was actually provided.
  if (m !== 'GET' && m !== 'HEAD' && body != null) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON response */ }
  if (!res.ok) throw new Error((data && data.error) || t('app.errHttp', { code: res.status }));
  return data;
}

function toast(msg, ms = 3000) {
  const tEl = document.createElement('div');
  tEl.className = 'toast';
  tEl.textContent = msg;
  $('#toast-root').appendChild(tEl);
  setTimeout(() => { tEl.style.transition = 'opacity .4s'; tEl.style.opacity = '0'; setTimeout(() => tEl.remove(), 400); }, ms);
}

// ---------- 弹窗 ----------
function openModal(title, bodyHtml, footHtml = '') {
  closeModal();
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal">
        <div class="modal-head">
          <h3>${title}</h3>
          <button class="icon-btn" data-mclose aria-label="${t('app.close')}">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
      </div>
    </div>`;
  root.querySelector('[data-mclose]').onclick = closeModal;
  root.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target.classList.contains('modal-backdrop')) closeModal(); });
  return root.querySelector('.modal');
}
function closeModal() { $('#modal-root').innerHTML = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

// ---------- 全局状态 ----------
const state = {
  data: null,          // GET /api/state
  recs: null,          // 最近一次推荐结果（服务端按当时语言本地化，切换语言后作废）
  fresh: null,         // GET /api/freshness
  invTab: 'all',       // 冰箱分类 tab
  recTab: 'favorite',  // 食谱 tab
};
let renderSeq = 0;     // guard against interleaved async renders
let freshPromise = null;

function applyAiBadge() {
  const badge = $('#ai-badge');
  if (!badge || !state.data) return;
  if (state.data.meta.ai_source === 'llm') {
    badge.textContent = t('ai.badgeLlm', { model: state.data.meta.llm_model });
    badge.classList.remove('fallback');
    badge.title = t('ai.llmTitle');
  } else {
    badge.textContent = t('ai.offline');
    badge.classList.add('fallback');
    badge.title = t('ai.offlineTitle');
  }
}

async function loadState() {
  state.data = await api('/api/state', null, 'GET');
  applyAiBadge();
}

// 新鲜度：按当前语言拉取（服务端本地化），带去重
function loadFreshness() {
  if (!freshPromise) {
    freshPromise = api('/api/freshness', null, 'GET')
      .catch(() => ({ items: [], summary: '' }))
      .then((rep) => { state.fresh = rep; return rep; });
  }
  return freshPromise;
}
function freshBadgeHtml(id) {
  const f = (state.fresh?.items || []).find((x) => x.id === id);
  if (!f) return '';
  const key = f.status === 'use-soon' ? 'useSoon' : f.status;
  const tip = `${t('freshness.days', { d: f.days })} · ${t('freshness.shelf', { s: f.shelf })}`;
  return `<span class="fresh-badge fs-${esc(f.status)}" title="${esc(tip)}">${esc(t(`freshness.status.${key}`))}</span>`;
}

// ---------- 语言切换 ----------
function bindLangSwitcher() {
  $$('#lang-switch button[data-lang]').forEach((b) => {
    b.onclick = () => setLang(b.dataset.lang);
  });
  const gear = $('#settings-btn');
  if (gear) gear.onclick = openSettings;
}

// 设置弹窗：界面语言 + 语音识别语言（相互独立）
function openSettings() {
  const vl = getVoiceLang();
  const body = `
    <div class="field"><label>${t('lang.ui')}</label>
      <div class="lang-opts">
        <button type="button" class="lang-opt ${getLang() === 'en' ? 'on' : ''}" data-uilang="en">EN · English</button>
        <button type="button" class="lang-opt ${getLang() === 'zh-CN' ? 'on' : ''}" data-uilang="zh-CN">中文 · 简体中文</button>
      </div>
    </div>
    <div class="field"><label>${t('lang.voice')}</label>
      <div class="muted small" style="margin:-4px 0 8px">${t('lang.voiceHint')}</div>
      <div class="lang-opts">
        <button type="button" class="lang-opt ${vl === 'auto' ? 'on' : ''}" data-vlang="auto">${t('lang.voiceAuto')}</button>
        <button type="button" class="lang-opt ${vl === 'zh-CN' ? 'on' : ''}" data-vlang="zh-CN">${t('lang.voiceZh')}</button>
        <button type="button" class="lang-opt ${vl === 'en-US' ? 'on' : ''}" data-vlang="en-US">${t('lang.voiceEn')}</button>
      </div>
    </div>`;
  const m = openModal(t('lang.settings'), body);
  m.querySelectorAll('[data-uilang]').forEach((b) => {
    b.onclick = () => { setLang(b.dataset.uilang); toast(t('lang.saved')); }; // setLang closes modal via onLangChange
  });
  m.querySelectorAll('[data-vlang]').forEach((b) => {
    b.onclick = () => {
      setVoiceLang(b.dataset.vlang);
      m.querySelectorAll('[data-vlang]').forEach((x) => x.classList.toggle('on', x === b));
      toast(t('lang.saved'));
    };
  });
}

// ---------- 路由 ----------
const ROUTES = ['today', 'fridge', 'recipes', 'taste'];
const RENDER = { today: renderToday, fridge: renderFridge, recipes: renderRecipes, taste: renderTaste };
function currentRoute() {
  const m = location.hash.match(/^#\/(\w+)/);
  return m && ROUTES.includes(m[1]) ? m[1] : 'today';
}
function nav() {
  state.data = state.data || { ...EMPTY_STATE }; // defensive: never render null state
  const r = currentRoute();
  $$('.view-page').forEach((s) => s.classList.toggle('active', s.id === `view-${r}`));
  $$('.bottomnav a').forEach((a) => a.classList.toggle('on', a.dataset.route === r));
  window.scrollTo(0, 0);
  RENDER[r]();
}
window.addEventListener('hashchange', nav);

// 切换语言：立刻整站重绘（不刷新页面）。服务端本地化的缓存内容作废重取。
onLangChange(() => {
  closeModal();
  state.recs = null;
  state.fresh = null;
  freshPromise = null;
  nav();
  applyAiBadge();
});

// ---------- 语音（Web Speech API，识别语言独立于界面语言） ----------
const Voice = {
  sr: null,
  listening: false,
  _btn: null,
  supported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  start(onResult, onEnd) {
    this.stop();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const sr = new SR();
    this.sr = sr;
    this.listening = true;
    sr.lang = srLang(); // auto(混合) / zh-CN / en-US — from settings, independent of UI lang
    sr.continuous = true;
    sr.interimResults = true;
    sr.maxAlternatives = 1;
    let finalText = '';
    let finished = false;
    const finish = (text, err) => {
      if (finished) return;
      finished = true;
      this.listening = false;
      if (this.sr === sr) this.sr = null;
      onEnd(text, err);
    };
    sr.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      onResult(finalText, interim);
    };
    sr.onerror = (e) => {
      if (e.error === 'aborted') return finish(finalText || null, null);
      if (e.error === 'no-speech') return; // 继续听
      finish(finalText || null, e.error);
    };
    sr.onend = () => finish(finalText || null, null);
    try { sr.start(); } catch { finish(null, 'start-failed'); }
  },
  stop() { if (this.sr) { try { this.sr.stop(); } catch { /* ignore */ } } },
};

function attachVoice(btn, { input = null, status = null, onText = null }) {
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (!Voice.supported) {
      toast(t('voice.unsupported'));
      return;
    }
    if (Voice.listening && Voice._btn === btn) {
      Voice.stop();
      if (status) status.textContent = t('voice.stopped');
      return;
    }
    Voice._btn = btn;
    btn.classList.add('listening');
    if (status) status.textContent = t('voice.listeningSay');
    Voice.start(
      (final, interim) => {
        if (input) input.value = final + (interim ? interim : '');
        if (status) status.textContent = final ? t('voice.heard', { text: final, interim }) : t('voice.listening');
      },
      (text, err) => {
        btn.classList.remove('listening');
        Voice._btn = null;
        const v = (text || '').trim();
        if (err && err !== 'no-speech') {
          if (status) status.textContent = '';
          if (err !== 'start-failed') toast(t('voice.error'));
          return;
        }
        if (!v) {
          if (status) status.textContent = t('voice.nothing');
          return;
        }
        if (status) status.textContent = t('voice.done');
        if (input) input.value = v;
        if (onText) onText(v);
      },
    );
  });
}

// ---------- 通用格式 ----------
function ingInInventory(name) {
  const base = String(name || '').replace(/（.*?）|\(.*?\)/g, '').trim();
  if (!base) return false;
  return (state.data?.inventory || []).some((i) => {
    const names = [i.name, ...(i.aliases || [])]
      .map((n) => String(n || '').replace(/（.*?）|\(.*?\)/g, '').trim())
      .filter(Boolean);
    return names.some((n) => n === base || n.includes(base) || base.includes(n));
  });
}

// 把「2节 / 约300克 / 一小把」拆成结构化数量
function splitQty(text) {
  const t0 = (text || '').trim();
  if (!t0) return { quantity: null, unit: null, approx_text: null };
  const m = t0.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (m) return { quantity: parseFloat(m[1]), unit: m[2].trim() || null, approx_text: null };
  return { quantity: null, unit: null, approx_text: t0 };
}

// 数量展示（本地化）：approx → 本地化；quantity+unit → 本地化单位
function qtyDisplay(i) {
  if (i.approx_text) return locApprox(i.approx_text);
  if (i.quantity != null) return `${i.quantity}${i.unit ? ' ' + unitLabel(i.unit) : ''}`;
  return '';
}

// ============================================================
//  视图 1：今日吃什么 / Tonight
// ============================================================
const GREETINGS = [
  { until: 5, emoji: '🌙', key: 'today.greetLate' },
  { until: 9, emoji: '🌅', key: 'today.greetMorning' },
  { until: 11, emoji: '☀️', key: 'today.greetMid' },
  { until: 13, emoji: '🍚', key: 'today.greetNoon' },
  { until: 17, emoji: '🌤️', key: 'today.greetAfter' },
  { until: 24, emoji: '🌆', key: 'today.greetEvening' },
];

async function renderToday() {
  const seq = ++renderSeq;
  const d = state.data;
  const inv = d.inventory;
  await loadFreshness();
  if (seq !== renderSeq) return; // user navigated away meanwhile

  const h = new Date().getHours();
  const g = GREETINGS.find((x) => h < x.until);
  const chip = (i) => `<span class="inv-chip">${CAT_EMOJI[i.category] || '🧺'} ${esc(ingName(i.name))}<small>${esc(fmtQty(i))}</small></span>`;
  const summary = inv.length
    ? inv.slice(0, 8).map(chip).join('') + (inv.length > 8 ? `<span class="inv-chip">+${inv.length - 8}</span>` : '')
    : `<span class="muted small">${t('today.emptyFridge')}</span>`;

  // 新鲜度提醒条（服务端按当前语言生成 summary）
  let freshBar = '';
  if (inv.length && state.fresh) {
    const urgent = state.fresh.items.filter((x) => x.status === 'check' || x.status === 'expired').length;
    const soon = state.fresh.items.filter((x) => x.status === 'use-soon').length;
    if (urgent || soon) {
      freshBar = `<div class="fresh-bar" id="fresh-bar" role="button" tabindex="0">
        <span>${esc(state.fresh.summary || '')}</span><span class="go">${t('freshness.viewAll')} →</span>
      </div>`;
    } else {
      freshBar = `<div class="fresh-bar good"><span>${t('freshness.allGood')}</span></div>`;
    }
  }

  $('#view-today').innerHTML = `
    <div class="greet">
      <h1>${g.emoji} ${t(g.key)}</h1>
      <p>${inv.length ? t('today.subInv', { n: inv.length }) : t('today.subEmpty')}</p>
    </div>

    ${freshBar}

    <div class="card hero-voice">
      <button class="mic-orb" id="hero-mic" aria-label="${t('voice.mic')}">🎤</button>
      <div class="mic-hint">${t('today.voiceHint')}</div>
      <div class="mic-status" id="hero-status"></div>
    </div>

    <div class="card">
      <div class="field">
        <label>${t('today.orType')}</label>
        <div class="voice-row">
          <button class="mic-btn" id="hero-mic2" title="${t('voice.mic')}">🎤</button>
          <input class="input" id="hero-input" placeholder="${t('today.phToday')}" enterkeyhint="done">
        </div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="hero-parse" style="flex:1">${t('today.parse')}</button>
      </div>
    </div>

    <div class="card">
      <h3>${t('today.want')}</h3>
      <div class="muted small" style="margin:4px 0 8px">${t('today.glance')}</div>
      <div class="inv-summary" style="margin-bottom:14px">${summary}</div>
      <div class="muted small" style="margin-bottom:8px">${t('today.moodLabel')}</div>
      <div class="rec-chips" id="mood-chips" style="margin-bottom:14px">
        ${MOODS.map((m) => `<span class="chip mood" data-mood="${m}">${esc(moodLabel(m))}</span>`).join('')}
      </div>
      <button class="btn btn-primary btn-block" id="gen-btn">${t('today.generate')}</button>
    </div>

    <div id="rec-results"></div>`;
  bindToday();
}

function bindToday() {
  const input = $('#hero-input');
  const status = $('#hero-status');
  attachVoice($('#hero-mic'), { input, status, onText: (v) => parseHero(v) });
  attachVoice($('#hero-mic2'), { input, status });
  $('#hero-parse').onclick = () => {
    const v = input.value.trim();
    if (v) parseHero(v);
    else toast(t('today.typeFirst'));
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#hero-parse').click(); } });
  $$('#mood-chips .chip').forEach((c) => (c.onclick = () => c.classList.toggle('on')));
  $('#gen-btn').onclick = generateRecs;
  const fb = $('#fresh-bar');
  if (fb) { fb.onclick = () => { location.hash = '#/fridge'; }; fb.onkeydown = (e) => { if (e.key === 'Enter') location.hash = '#/fridge'; }; }

  const box = $('#rec-results');
  if (state.recs) renderRecs(box, state.recs);
  else if (state.data.inventory.length) {
    box.innerHTML = `<div class="empty" style="padding:26px 0"><div class="big">🍲</div><p>${t('today.recsHint1')}<br><span class="small muted">${t('today.recsHint2')}</span></p></div>`;
  }
}

async function parseHero(text) {
  const btn = $('#hero-parse');
  if (btn) btn.disabled = true;
  try {
    const { items, source } = await api('/api/ingredients/parse', { text });
    if (!items.length) {
      toast(t('today.notFound'));
      return;
    }
    openReview(items, t('today.reviewTitle', { n: items.length, src: source === 'llm' ? t('today.srcLlm') : t('today.srcRule') }));
  } catch (e) {
    toast(e.message);
  } finally {
    const b = $('#hero-parse');
    if (b) b.disabled = false;
  }
}

async function generateRecs() {
  const btn = $('#gen-btn');
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin">⏳</span> ${t('today.thinking')}`;
  try {
    const mood = $$('#mood-chips .chip.on').map((c) => c.dataset.mood);
    const res = await api('/api/recommend', { mood, count: 4 });
    if (res.empty) {
      toast(res.message);
      return;
    }
    state.recs = res;
    const box = $('#rec-results');
    renderRecs(box, res);
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  } catch (e) {
    toast(e.message);
  } finally {
    const b = $('#gen-btn');
    if (b) { b.disabled = false; b.textContent = t('today.generate'); }
  }
}

function renderRecs(box, res) {
  let html = '';
  if (res.combo) html += comboHtml(res.combo);
  const sections = [
    ['ready', 'ready', t('today.tierReady'), res.ready],
    ['missing', 'missing', t('today.tierMissing'), res.missing],
    ['ideas', 'ideas', t('today.tierIdeas'), res.ideas],
  ];
  for (const [key, cls, title, list] of sections) {
    if (!list || !list.length) continue;
    html += `<div class="tier-banner ${cls}" style="margin-top:16px">${title}${t('today.count', { n: list.length })}</div>
      <div class="rec-grid" style="margin-top:10px">${list.map(recCard).join('')}</div>`;
  }
  if (!html) html = `<div class="empty" style="padding:26px 0"><div class="big">🤔</div><p>${t('today.noRec')}<br><span class="small muted">${t('today.noRecHint')}</span></p></div>`;

  // 购物清单入口（针对 ready + missing 的菜）
  const targetIds = [...(res.ready || []), ...(res.missing || [])].map((e) => e.recipe.id);
  if (targetIds.length) {
    html += `<div class="card shop-card" style="margin-top:16px">
      <div class="shop-head"><h3>${t('shopping.title')}</h3>
      <button class="btn btn-soft btn-sm" id="shop-plan">${t('shopping.plan')}</button></div>
      <div id="shop-body"></div>
    </div>`;
  }
  box.innerHTML = html;

  $$('#rec-results .rec-card').forEach((card) => {
    card.onclick = (e) => {
      if (e.target.closest('.fb-btn')) return;
      openRecipeDetail(Number(card.dataset.id));
    };
  });
  $$('#rec-results .fb-btn').forEach((b) => {
    b.onclick = async (e) => {
      e.stopPropagation();
      const card = b.closest('.rec-card');
      await giveFeedback(Number(card.dataset.id), card.dataset.name, b.dataset.fb, b);
    };
  });
  const plan = $('#shop-plan');
  if (plan) plan.onclick = () => doShopping(targetIds);
}

function comboHtml(c) {
  return `<div class="combo-card">
    <h3>🍱 ${esc(c.title || t('today.comboDefault'))}</h3>
    <div class="combo-dishes">
      ${(c.dishes || []).map((d) => `
        <span class="combo-dish"><span class="role">${esc(d.role || t('today.comboDish'))}</span>
        ${d.emoji ? esc(d.emoji) + ' ' : ''}${esc(d.name)}
        ${d.missing && d.missing.length ? `<span class="cm">${esc(t('today.missingChip', { name: d.missing.slice(0, 2).join(isEn() ? ', ' : '、') }))}</span>` : ''}</span>`).join('')}
    </div>
    ${c.uses && c.uses.length ? `<div class="combo-uses"><span class="muted small">${t('today.comboUses')}</span>
      <span class="combo-uses-chips">${c.uses.map((u) => `<span class="chip have">${esc(u)}</span>`).join('')}</span></div>` : ''}
    ${c.note ? `<div class="combo-note">💬 ${esc(c.note)}</div>` : ''}
  </div>`;
}

function recCard(e) {
  const r = e.recipe;
  const mins = (r.prep_time || 0) + (r.cook_time || 0);
  const chips = [];
  (e.have || []).slice(0, 3).forEach((n) => chips.push(`<span class="chip have">✓ ${esc(n)}</span>`));
  (e.missing || []).slice(0, 2).forEach((n) => chips.push(`<span class="chip miss">${esc(t('today.missingChip', { name: n }))}</span>`));
  const name = isEn() ? recipeName(r.name) : r.name;
  return `<div class="rec-card" data-id="${r.id}" data-name="${esc(r.name)}">
    <div class="rec-media">
      ${r.image_url ? `<img src="${esc(r.image_url)}" alt="" loading="lazy">` : esc(r.image_emoji || '🍽️')}
      <span class="diff">${esc(diffLabel(r.difficulty || '简单'))}</span>
    </div>
    <div class="rec-body">
      <div class="rec-name"><span>${esc(name)}</span>${mins ? `<span class="time">${t('today.min', { n: mins })}</span>` : ''}</div>
      ${r.description ? `<div class="rec-desc">${esc(recipeDesc(r.description, r.name))}</div>` : ''}
      ${e.reason ? `<div class="rec-reason">${esc(e.reason)}</div>` : ''}
      <div class="rec-chips">${chips.join('')}</div>
      <div class="rec-fb">
        <button class="fb-btn" data-fb="like" title="${t('today.fb.like')}">${t('today.fb.like')}</button>
        <button class="fb-btn" data-fb="dislike" title="${t('today.fb.dislike')}">${t('today.fb.dislike')}</button>
        <button class="fb-btn" data-fb="star" title="${t('today.fb.star')}">${t('today.fb.star')}</button>
        <button class="fb-btn" data-fb="cooked" title="${t('today.fb.cooked')}">${t('today.fb.cooked')}</button>
      </div>
    </div>
  </div>`;
}

async function giveFeedback(id, name, type, btn) {
  if (btn) btn.disabled = true;
  try {
    const res = await api('/api/feedback', { recipe_id: id, recipe_name: name, type });
    toast(res.message || t('today.fbReceived'));
    await loadState();
    if (btn) { btn.classList.add('on-' + type); btn.disabled = false; }
  } catch (e) {
    toast(e.message);
    if (btn) btn.disabled = false;
  }
}

// ---------- 购物清单 ----------
async function doShopping(targetIds) {
  const body = $('#shop-body');
  const plan = $('#shop-plan');
  if (plan) { plan.disabled = true; }
  if (body) body.innerHTML = `<p class="muted small">${t('today.thinking')}</p>`;
  try {
    const res = await api('/api/shopping', { target_ids: targetIds });
    if (body) body.innerHTML = shopResultHtml(res);
    const copy = $('#shop-copy');
    if (copy) copy.onclick = () => copyShopping(res);
  } catch (e) {
    if (body) body.innerHTML = `<p class="muted small">${esc(e.message)}</p>`;
  } finally {
    if (plan) plan.disabled = false;
  }
}

function shopResultHtml(res) {
  if (res.empty || !res.items || !res.items.length) {
    return `<p class="muted small">${esc(res.message || '')}</p>`;
  }
  const rows = res.items.map((it, i) => `
    <label class="shop-item">
      <input type="checkbox" checked>
      <span class="shop-name">${esc(it.name)}</span>
      ${it.amount ? `<span class="shop-amt">${esc(it.amount)}</span>` : ''}
      <span class="shop-use">${t('shopping.forDishes', { n: it.dishes })}${it.used_in && it.used_in.length ? ' · ' + esc(joinList(it.used_in)) : ''}</span>
    </label>`).join('');
  return `<p class="muted small" style="margin-bottom:8px">${esc(res.message || '')}</p>
    <div class="shop-list">${rows}</div>
    <div class="btn-row" style="margin-top:10px"><button class="btn btn-soft btn-sm" id="shop-copy">${t('shopping.copy')}</button></div>`;
}

function copyShopping(res) {
  const lines = (res.items || []).map((it) => {
    const amt = it.amount ? (isEn() ? ` (${it.amount})` : `（${it.amount}）`) : '';
    return `☐ ${it.name}${amt}`;
  });
  const text = lines.join('\n');
  const done = () => toast(t('shopping.copied'));
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch { /* ignore */ }
  ta.remove();
}

// ============================================================
//  视图 2：我的冰箱 / My Fridge
// ============================================================
async function renderFridge() {
  const seq = ++renderSeq;
  const inv = state.data.inventory;
  await loadFreshness();
  if (seq !== renderSeq) return;

  const tabs = [['all', t('fridge.tabAll')],
    ...STORAGE_KEYS.map((k) => [k, `${STORAGE_EMOJI[k]} ${storageLabel(k)}`])];
  const cnt = (tb) => (tb === 'all' ? inv.length : inv.filter((i) => i.storage === tb).length);
  const list = state.invTab === 'all' ? inv : inv.filter((i) => i.storage === state.invTab);

  $('#view-fridge').innerHTML = `
    <div class="greet">
      <h1>${t('fridge.title')}</h1>
      <p>${t('fridge.sub', { n: inv.length })}</p>
    </div>

    <div class="btn-row" style="margin-bottom:12px">
      <button class="btn btn-soft" id="audit-btn" style="flex:1">${t('audit.button')}</button>
    </div>

    <div class="card">
      <h3>${t('fridge.say')}</h3>
      <div class="voice-row">
        <button class="mic-btn" id="fr-mic" title="${t('voice.mic')}">🎤</button>
        <input class="input" id="fr-input" placeholder="${t('fridge.ph')}" enterkeyhint="done">
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-primary" id="fr-parse" style="flex:1">${t('fridge.parseAdd')}</button>
        <button class="btn btn-soft" id="fr-add">${t('fridge.manual')}</button>
      </div>
    </div>

    <div class="inv-tabs" id="fr-tabs">
      ${tabs.map(([k, l]) => `<span class="inv-tab ${state.invTab === k ? 'on' : ''}" data-tab="${k}">${esc(l)}<span class="cnt">${cnt(k)}</span></span>`).join('')}
    </div>

    <div class="inv-list" id="fr-list">
      ${list.length ? list.map(invItem).join('') : `<div class="empty"><div class="big">🫙</div><p>${t('fridge.emptyTab')}</p></div>`}
    </div>`;
  bindFridge();
}

function invItem(i) {
  const qty = i.approx_text
    ? esc(locApprox(i.approx_text))
    : (i.quantity != null ? `<b>${esc(String(i.quantity))}${i.unit ? esc(' ' + unitLabel(i.unit)) : ''}</b>` : `<span class="muted">${t('fridge.qtyNa')}</span>`);
  const extra = [i.category ? esc(catLabel(i.category)) : '', i.expiry_text ? `⏳ ${esc(i.expiry_text)}` : ''].filter(Boolean);
  return `<div class="inv-item" data-id="${i.id}">
    <div class="inv-emoji">${CAT_EMOJI[i.category] || '🧺'}</div>
    <div class="inv-main">
      <div class="inv-name">${esc(ingName(i.name))}${freshBadgeHtml(i.id)}<span class="storage-badge ${esc(i.storage || 'fridge')}">${esc(storageLabel(i.storage) || storageLabel('fridge'))}</span></div>
      <div class="inv-qty">${qty}${extra.length ? ' · ' + extra.join(' · ') : ''}</div>
    </div>
    <div class="inv-actions">
      <button class="icon-btn" data-act="edit" title="${t('fridge.editHint') || '✏️'}">✏️</button>
      <button class="icon-btn danger" data-act="del" title="${t('app.delete')}">🗑</button>
    </div>
  </div>`;
}

function bindFridge() {
  const input = $('#fr-input');
  attachVoice($('#fr-mic'), { input });
  $('#fr-parse').onclick = async () => {
    const v = input.value.trim();
    if (!v) { toast(t('fridge.needInput')); return; }
    try {
      const { items } = await api('/api/ingredients/parse', { text: v });
      if (!items.length) { toast(t('fridge.notFoundManual')); return; }
      input.value = '';
      openReview(items, t('fridge.reviewTitle', { n: items.length }));
    } catch (e) { toast(e.message); }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#fr-parse').click(); } });
  $('#fr-add').onclick = () => openInvForm(null);
  const ab = $('#audit-btn');
  if (ab) ab.onclick = runAudit;
  $$('#fr-tabs .inv-tab').forEach((tb) => (tb.onclick = () => { state.invTab = tb.dataset.tab; renderFridge(); }));
  $$('#fr-list .inv-item').forEach((it) => {
    const id = Number(it.dataset.id);
    it.querySelector('[data-act="edit"]').onclick = () => openInvForm(state.data.inventory.find((x) => x.id === id));
    it.querySelector('[data-act="del"]').onclick = async () => {
      const i = state.data.inventory.find((x) => x.id === id);
      if (!confirm(t('fridge.confirmDel', { name: ingName(i.name) }))) return;
      try {
        await api('/api/ingredients/' + id, null, 'DELETE');
        toast(t('fridge.removed'));
        freshPromise = null; state.fresh = null;
        await loadState();
        renderFridge();
      } catch (e) { toast(e.message); }
    };
  });
}

// 冰箱体检（只读报告，服务端按当前语言生成）
async function runAudit() {
  const btn = $('#audit-btn');
  if (btn) { btn.disabled = true; btn.textContent = t('audit.running'); }
  try {
    const rep = await api('/api/audit', {});
    openAuditReport(rep);
  } catch (e) { toast(e.message); }
  finally { const b = $('#audit-btn'); if (b) { b.disabled = false; b.textContent = t('audit.button'); } }
}

function openAuditReport(rep) {
  if (rep.empty) {
    openModal(esc(rep.title), `<p class="muted">${esc(rep.message || '')}</p>`);
    return;
  }
  const zoneBox = (k) => {
    const z = rep.zones?.[k];
    if (!z) return '';
    return `<div class="stat-box"><div class="v">${z.count}</div><div class="k">${STORAGE_EMOJI[k]} ${esc(z.label)}</div></div>`;
  };
  const priority = (rep.priority?.items || []).length
    ? rep.priority.items.map((p) => `<div class="audit-prio"><span class="fresh-badge fs-${esc(p.status)}">${esc(p.status_label)}</span><span class="audit-name">${esc(p.name)}</span><span class="muted small">${esc(p.note || '')}</span></div>`).join('')
    : `<p class="muted small">${esc(rep.priority?.none || '')}</p>`;
  const makeable = (rep.makeable?.dishes || []).length
    ? rep.makeable.dishes.map((m) => `<span class="chip mood audit-dish" data-rid="${m.recipe_id}">${esc(m.emoji || '')} ${esc(m.name)}</span>`).join('')
    : `<p class="muted small">${esc(rep.makeable?.none || '')}</p>`;
  const unused = (rep.unused?.items || []).length
    ? rep.unused.items.map((u) => `<span class="chip">${esc(u)}</span>`).join('')
    : `<p class="muted small">${esc(rep.unused?.none || '')}</p>`;
  const sugs = (rep.suggestions?.items || []).map((s) => `<li>${esc(s)}</li>`).join('');
  const body = `
    <p class="muted small" style="margin-bottom:12px">${esc(rep.total || '')}</p>
    <div class="detail-stats">${zoneBox('fridge')}${zoneBox('freezer')}${zoneBox('pantry')}</div>
    <div class="section-head" style="margin-top:16px"><h2>${esc(rep.priority?.label || '')}</h2></div>
    <div class="audit-list">${priority}</div>
    <div class="section-head" style="margin-top:16px"><h2>${esc(rep.makeable?.label || '')}</h2></div>
    <div class="rec-chips" style="margin-bottom:4px">${makeable}</div>
    <div class="section-head" style="margin-top:16px"><h2>${esc(rep.unused?.label || '')}</h2></div>
    <div class="rec-chips" style="margin-bottom:4px">${unused}</div>
    <div class="section-head" style="margin-top:16px"><h2>${esc(rep.suggestions?.label || '')}</h2></div>
    ${sugs ? `<ul class="audit-sugs">${sugs}</ul>` : ''}`;
  const m = openModal(esc(rep.title), body);
  m.querySelectorAll('.audit-dish').forEach((c) => (c.onclick = () => {
    closeModal();
    openRecipeDetail(Number(c.dataset.rid));
  }));
}

function openInvForm(item) {
  const title = item ? t('fridge.formEdit', { name: ingName(item.name) }) : t('fridge.formAdd');
  const hint = item ? t('fridge.formEditHint') : t('fridge.formAddHint');
  const display0 = item ? ingName(item.name) : '';
  const qty0 = item ? qtyDisplay(item) : '';
  const body = `
    <div class="muted small" style="margin-bottom:10px">${esc(hint)}</div>
    <div class="field"><label>${t('fridge.fName')}</label><input class="input" id="iv-name" value="${esc(display0)}" placeholder="${t('fridge.fNamePh')}" data-stored="${item ? esc(item.name) : ''}" data-display="${esc(display0)}"></div>
    <div class="field-row">
      <div class="field"><label>${t('fridge.fQty')}</label><input class="input" id="iv-qty" value="${esc(qty0)}" placeholder="${t('fridge.fQtyPh')}"></div>
      <div class="field"><label>${t('fridge.fStorage')}</label><select class="select" id="iv-storage">
        ${STORAGE_KEYS.map((k) => `<option value="${k}" ${(item?.storage || 'fridge') === k ? 'selected' : ''}>${STORAGE_EMOJI[k]} ${esc(storageLabel(k))}</option>`).join('')}
      </select></div>
    </div>
    <div class="field"><label>${t('fridge.fNote')}</label><input class="input" id="iv-exp" value="${item ? esc(item.expiry_text || '') : ''}" placeholder="${t('fridge.fNotePh')}"></div>`;
  const foot = `<button class="btn btn-ghost" data-cancel>${t('fridge.cancel')}</button><button class="btn btn-primary" data-save>${item ? t('fridge.saveEdit') : t('fridge.saveAdd')}</button>`;
  const m = openModal(title, body, foot);
  m.querySelector('[data-cancel]').onclick = closeModal;
  m.querySelector('[data-save]').onclick = async () => {
    const nameEl = m.querySelector('#iv-name');
    const typed = nameEl.value.trim();
    if (!typed) { toast(t('fridge.needName')); return; }
    // 未改动 → 回传存储原名（保证切换语言不改变数据）；改动 → 保存用户新输入
    const storedName = typed === nameEl.dataset.display ? (nameEl.dataset.stored || typed) : typed;
    const { quantity, unit, approx_text } = splitQty(m.querySelector('#iv-qty').value);
    const payload = {
      name: storedName, quantity, unit, approx_text,
      storage: m.querySelector('#iv-storage').value,
      expiry_text: m.querySelector('#iv-exp').value.trim() || null,
      category: item?.category || null,
      aliases: item?.aliases || [],
    };
    try {
      if (item) {
        await api('/api/ingredients/' + item.id, payload, 'PUT');
        toast(t('fridge.updated'));
      } else {
        await api('/api/ingredients', { items: [payload] });
        toast(t('fridge.added'));
      }
      freshPromise = null; state.fresh = null;
      await loadState();
      closeModal();
      nav();
    } catch (e) { toast(e.message); }
  };
}

// 解析结果 → 可编辑的确认弹窗 → 保存（服务端自动合并同名）
function openReview(items, sub) {
  const body = `
    <div class="muted small" style="margin-bottom:6px">${esc(sub)}</div>
    <div class="review-row"><span class="col-head">${t('fridge.rHeadIng')}</span><span class="col-head">${t('fridge.rHeadQty')}</span><span class="col-head">${t('fridge.rHeadSt')}</span><span></span></div>
    ${items.map((it, i) => {
      const display = ingName(it.name);
      return `
      <div class="review-row" data-orig="${i}">
        <input class="input rv-name" value="${esc(display)}" data-stored="${esc(it.name)}" data-display="${esc(display)}" placeholder="${t('fridge.fNamePh')}">
        <input class="input rv-qty" value="${esc(qtyDisplay(it))}" placeholder="${t('fridge.rQtyPh')}">
        <select class="select rv-st">
          ${STORAGE_KEYS.map((k) => `<option value="${k}" ${(it.storage || 'fridge') === k ? 'selected' : ''}>${esc(storageLabel(k))}</option>`).join('')}
        </select>
        <button class="review-del rv-del" title="${t('app.close')}">✕</button>
      </div>`; }).join('')}`;
  const foot = `<button class="btn btn-ghost" data-cancel>${t('fridge.cancel')}</button><button class="btn btn-primary" data-save>${t('fridge.rSave')}</button>`;
  const m = openModal(t('fridge.reviewConfirm'), body, foot);
  m.querySelector('[data-cancel]').onclick = closeModal;
  m.querySelectorAll('.rv-del').forEach((b) => (b.onclick = () => b.closest('.review-row').remove()));
  m.querySelector('[data-save]').onclick = async () => {
    const rows = $$('.review-row', m).filter((r) => r.querySelector('.rv-name'));
    const list = rows.map((r) => {
      const nameEl = r.querySelector('.rv-name');
      const typed = nameEl.value.trim();
      if (!typed) return null;
      const orig = items[Number(r.dataset.orig)] || {};
      const storedName = typed === nameEl.dataset.display ? (nameEl.dataset.stored || typed) : typed;
      const { quantity, unit, approx_text } = splitQty(r.querySelector('.rv-qty').value);
      return {
        name: storedName, quantity, unit, approx_text,
        storage: r.querySelector('.rv-st').value,
        category: orig.category || null,
        aliases: orig.aliases || [],
        expiry_text: orig.expiry_text || null,
      };
    }).filter(Boolean);
    if (!list.length) { toast(t('fridge.rMinOne')); return; }
    try {
      const res = await api('/api/ingredients', { items: list });
      const mergedCount = (res.merged || []).filter((x) => x.action === 'merged').length;
      toast(t('fridge.rSaved', { a: list.length - mergedCount, b: mergedCount }));
      freshPromise = null; state.fresh = null;
      await loadState();
      closeModal();
      nav();
    } catch (e) { toast(e.message); }
  };
}

// ============================================================
//  视图 3：我的食谱 / My Recipes
// ============================================================
const REC_TABS = [
  ['favorite', 'recipes.tabFav'], ['want', 'recipes.tabWant'], ['cooked', 'recipes.tabCooked'],
  ['often', 'recipes.tabOften'], ['recent', 'recipes.tabRecent'],
];

function renderRecipes() {
  renderSeq++;
  const recs = state.data.recipes;
  const list = recTabList(state.recTab, recs);
  $('#view-recipes').innerHTML = `
    <div class="greet">
      <h1>${t('recipes.title')}</h1>
      <p>${t('recipes.sub', { n: recs.length })}</p>
    </div>

    <div class="card">
      <h3>${t('recipes.say')}</h3>
      <p class="muted small" style="margin-bottom:10px">${t('recipes.sayHint')}</p>
      <div class="voice-row">
        <button class="mic-btn" id="rc-mic" title="${t('voice.mic')}">🎤</button>
        <input class="input" id="rc-input" placeholder="${t('recipes.sayPh')}" enterkeyhint="done">
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-primary" id="rc-nl" style="flex:1">${t('recipes.sayBtn')}</button>
      </div>
    </div>

    <div class="card">
      <h3>${t('recipes.import')}</h3>
      <p class="muted small" style="margin-bottom:10px">${t('recipes.importHint')}</p>
      <div class="field"><input class="input" id="imp-url" placeholder="${t('recipes.importPh')}" enterkeyhint="go"></div>
      <button class="btn btn-primary btn-block" id="imp-btn">${t('recipes.importBtn')}</button>
      <div class="import-box" id="imp-fail" style="display:none">
        <div class="reason" id="imp-reason"></div>
        <div class="field">
          <label>${t('recipes.importFailLabel')}</label>
          <textarea class="textarea" id="imp-text" placeholder="${esc(t('recipes.importTextPh'))}"></textarea>
        </div>
        <div class="btn-row"><button class="btn btn-soft" id="imp-text-btn">${t('recipes.importTextBtn')}</button></div>
      </div>
    </div>

    <div class="inv-tabs" id="rc-tabs">
      ${REC_TABS.map(([k, l]) => `<span class="inv-tab ${state.recTab === k ? 'on' : ''}" data-tab="${k}">${t(l)}</span>`).join('')}
    </div>

    <div class="rec-list-simple" id="rc-list">
      ${list.length ? list.map(recRow).join('') : `<div class="empty"><div class="big">📭</div><p>${t('recipes.empty')}<br><span class="small muted">${t('recipes.emptyHint')}</span></p></div>`}
    </div>`;
  bindRecipes();
}

function recTabList(tab, recs) {
  if (tab === 'recent') {
    return recs
      .filter((r) => r.origin !== 'builtin')
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, 30);
  }
  if (tab === 'cooked') return recs.filter((r) => r._collection && (r._collection.times_cooked || 0) > 0);
  return recs.filter((r) => r._collection?.status === tab);
}

function recRow(r) {
  const c = r._collection;
  const pill = c
    ? ({
        favorite: `<span class="status-pill sp-favorite">${t('recipes.pillFav')}</span>`,
        want_to_try: `<span class="status-pill sp-want">${t('recipes.pillWant')}</span>`,
        often: `<span class="status-pill sp-often">${t('recipes.pillOften')}</span>`,
      }[c.status] || (c.times_cooked ? `<span class="status-pill sp-often">${t('recipes.pillCooked', { n: c.times_cooked })}</span>` : ''))
    : '';
  const mins = (r.prep_time || 0) + (r.cook_time || 0);
  const name = isEn() ? recipeName(r.name) : r.name;
  const desc = recipeDesc(r.description, r.name)
    || (r.tags && r.tags.length ? r.tags.map(tagLabel).join(' · ') : '')
    || (r.origin === 'builtin' ? t('recipes.builtin') : t('recipes.custom'));
  return `<div class="rec-card" data-id="${r.id}">
    <div class="rec-media">${r.image_url ? `<img src="${esc(r.image_url)}" alt="" loading="lazy">` : esc(r.image_emoji || '🍽️')}</div>
    <div class="rec-body">
      <div class="rec-name"><span>${esc(name)}</span>${mins ? `<span class="time">${t('today.min', { n: mins })}</span>` : ''}</div>
      <div class="rec-desc">${esc(desc)}</div>
      ${pill ? `<div class="rec-chips">${pill}</div>` : ''}
    </div>
  </div>`;
}

function bindRecipes() {
  const input = $('#rc-input');
  attachVoice($('#rc-mic'), { input, onText: (v) => nlAction(v) });
  $('#rc-nl').onclick = () => {
    const v = input.value.trim();
    if (v) { input.value = ''; nlAction(v); }
    else toast(t('recipes.needSay'));
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#rc-nl').click(); } });
  $$('#rc-tabs .inv-tab').forEach((tb) => (tb.onclick = () => { state.recTab = tb.dataset.tab; renderRecipes(); }));
  $$('#rc-list .rec-card').forEach((card) => (card.onclick = () => openRecipeDetail(Number(card.dataset.id))));

  const impBtn = $('#imp-btn');
  impBtn.onclick = doImportUrl;
  $('#imp-url').addEventListener('keydown', (e) => { if (e.key === 'Enter') doImportUrl(); });
  $('#imp-text-btn').onclick = doImportText;
}

async function nlAction(text) {
  try {
    const res = await api('/api/nl/action', { text });
    toast(res.message || t('app.done'));
    await loadState();
    nav();
  } catch (e) { toast(e.message); }
}

async function doImportUrl() {
  const url = $('#imp-url').value.trim();
  if (!url) { toast(t('recipes.needUrl')); return; }
  const btn = $('#imp-btn');
  btn.disabled = true;
  btn.innerHTML = `<span class="spin">⏳</span> ${t('recipes.fetching')}`;
  try {
    const res = await api('/api/recipes/import-url', { url });
    if (res.ok) {
      toast(t('recipes.importedOk', { name: recipeName(res.recipe.name) }));
      await loadState();
      nav();
      openRecipeDetail(res.recipe.id);
    } else {
      const box = $('#imp-fail');
      box.style.display = 'block';
      $('#imp-reason').textContent = '⚠️ ' + (res.reason || t('recipes.noPage'));
      if (res.text && !$('#imp-text').value) $('#imp-text').value = res.text;
      box.scrollIntoView({ behavior: 'smooth' });
    }
  } catch (e) { toast(e.message); }
  finally {
    btn.disabled = false;
    btn.textContent = t('recipes.importBtn');
  }
}

async function doImportText() {
  const text = $('#imp-text').value.trim();
  if (!text) { toast(t('recipes.needText')); return; }
  const url = $('#imp-url').value.trim() || null;
  const btn = $('#imp-text-btn');
  btn.disabled = true;
  btn.innerHTML = `<span class="spin">⏳</span> ${t('recipes.recognizing')}`;
  try {
    const res = await api('/api/recipes/import-text', { text, url });
    toast(t('recipes.imported', { name: recipeName(res.recipe.name) }));
    await loadState();
    nav();
    openRecipeDetail(res.recipe.id);
  } catch (e) { toast(e.message); }
  finally {
    btn.disabled = false;
    btn.textContent = t('recipes.importTextBtn');
  }
}

// ---------- 食谱详情（含翻译视图） ----------
async function openRecipeDetail(id, mode = null) {
  try {
    const { recipe: r } = await api('/api/recipes/' + id, null, 'GET');
    const en = isEn();
    const tr = (r.translations && r.translations.en) || null;
    const builtin = r.origin === 'builtin';
    // 视图模式：'orig'（原文）或 'en'（已保存的英文翻译）
    let m = mode || (en && tr ? 'en' : 'orig');
    if (m === 'en' && !tr) m = 'orig';
    const useTr = m === 'en' && tr;

    const name = useTr && tr.name ? tr.name : (en ? recipeName(r.name) : r.name);
    const desc = useTr && tr.description ? tr.description : recipeDesc(r.description, r.name);
    const origIngs = r.ingredients || [];
    const ings = useTr && (tr.ingredients || []).length
      ? tr.ingredients.map((ti, idx) => ({ ...ti, _orig: origIngs[idx] || ti }))
      : origIngs;
    const steps = useTr && (tr.steps || []).length ? tr.steps : (r.steps || []);
    const tips = useTr && tr.tips ? tr.tips : (r.tips || '');
    const invEmpty = !state.data.inventory.length;
    const canTranslate = !tr; // 尚无已存译文 → 提供翻译按钮

    const modeChips = tr ? `
      <div class="detail-modes">
        <button type="button" class="chip ${m === 'orig' ? 'on' : ''}" data-mmode="orig">${en ? t('recipes.showOriginal') : t('recipes.showZh')}</button>
        <button type="button" class="chip ${m === 'en' ? 'on' : ''}" data-mmode="en">${t('recipes.showEnglish')}</button>
      </div>` : '';

    const body = `
      <div class="detail-hero">${r.image_url ? `<img src="${esc(r.image_url)}" alt="">` : esc(r.image_emoji || '🍽️')}</div>
      ${r.tags && r.tags.length ? `<div class="detail-meta">${r.tags.map((tg) => `<span class="chip">${esc(tagLabel(tg))}</span>`).join('')}</div>` : ''}
      ${desc ? `<p class="muted" style="font-size:14px;line-height:1.6;margin-bottom:12px">${esc(desc)}</p>` : ''}
      ${useTr && tr.partial ? `<div class="tr-note partial">${t('recipes.trPartialNote')}</div>` : ''}
      ${!useTr && en && builtin ? `<div class="tr-note">${t('recipes.builtinOrig')}</div>` : ''}
      <div class="detail-stats">
        <div class="stat-box"><div class="v">${r.prep_time || 0}</div><div class="k">${t('recipes.dPrep')}</div></div>
        <div class="stat-box"><div class="v">${r.cook_time || 0}</div><div class="k">${t('recipes.dCook')}</div></div>
        <div class="stat-box"><div class="v">${esc(diffLabel(r.difficulty || '简单'))}</div><div class="k">${t('recipes.dDiff')}</div></div>
      </div>
      <div class="section-head" style="margin-top:4px"><h2>${t('recipes.dIng')}</h2><span class="hint">${invEmpty ? t('recipes.dHintEmpty') : t('recipes.dHintLegend')}</span></div>
      <div class="ing-table">
        ${ings.map((i) => {
          const haveName = i._orig ? i._orig.name : i.name;
          const have = ingInInventory(haveName);
          const stt = i.essential === false ? ['opt', t('recipes.dOpt')] : have ? ['have', t('recipes.dHave')] : ['miss', t('recipes.dMiss')];
          return `<div class="ing-row"><span>${esc(ingName(i.name))}</span><span class="amt">${esc(locApprox(i.amount || ''))}</span><span class="st ${stt[0]}">${stt[1]}</span></div>`;
        }).join('') || `<div class="muted small">${t('recipes.dNoIng')}</div>`}
      </div>
      ${steps.length ? `
        <div class="section-head" style="margin-top:16px"><h2>${t('recipes.dSteps')}</h2></div>
        <div class="steps">${steps.map((s) => `<div class="step"><span class="n"></span><span>${esc(s)}</span></div>`).join('')}</div>` : ''}
      ${tips ? `<div class="tip-box"><b>${t('recipes.dTips')}</b>${esc(tips)}</div>` : ''}
      ${r.substitutions ? `<div class="tip-box"><b>${t('recipes.dSubs')}</b>${esc(r.substitutions)}</div>` : ''}
      ${r.source_url ? `<div class="src-note">${t('recipes.dSource')}<a class="link" href="${esc(r.source_url)}" target="_blank" rel="noopener">${esc(r.source_url.slice(0, 60))}</a></div>` : ''}
      <div class="divider"></div>
      <div class="btn-row">
        <button class="btn ${r._collection?.status === 'favorite' ? 'btn-primary' : 'btn-soft'}" data-act="favorite">⭐ ${r._collection?.status === 'favorite' ? t('recipes.dFaved') : t('recipes.dFav')}</button>
        <button class="btn ${r._collection?.status === 'want_to_try' ? 'btn-primary' : 'btn-soft'}" data-act="want">${t('recipes.dWant')}</button>
        <button class="btn ${r._collection?.status === 'often' ? 'btn-primary' : 'btn-soft'}" data-act="often">${t('recipes.dOften')}</button>
      </div>
      ${canTranslate && en ? `<div class="btn-row" style="margin-top:10px"><button class="btn btn-soft" id="tr-btn" data-act="translate">${t('recipes.translate')} · ${t('recipes.translateTo')}</button></div>` : ''}
      ${modeChips}
      ${r.origin !== 'builtin' ? `
        <div class="btn-row" style="margin-top:10px">
          <button class="btn btn-ghost btn-sm" data-act="edit">${t('recipes.dEdit')}</button>
          <button class="btn btn-danger btn-sm" data-act="delete">${t('recipes.dDelete')}</button>
        </div>` : `<div class="src-note" style="margin-top:10px">${t('recipes.dBuiltin')}</div>`}
      <div class="section-head" style="margin-top:16px"><h2>${t('recipes.dFbTitle')}</h2></div>
      <div class="rec-fb" style="border-top:none;padding-top:0;gap:10px">
        <button class="fb-btn ${(r._feedback || []).includes('like') ? 'on-like' : ''}" data-fb="like">${t('today.fb.like')}</button>
        <button class="fb-btn ${(r._feedback || []).includes('dislike') ? 'on-dislike' : ''}" data-fb="dislike">${t('today.fb.dislike')}</button>
        <button class="fb-btn ${(r._feedback || []).includes('star') ? 'on-star' : ''}" data-fb="star">${t('today.fb.star')}</button>
        <button class="fb-btn ${(r._feedback || []).includes('cooked') ? 'on-cooked' : ''}" data-fb="cooked">${t('recipes.dFbCooked')}</button>
      </div>`;
    const mm = openModal(esc(name), body);
    mm.querySelectorAll('[data-mmode]').forEach((b) => (b.onclick = () => openRecipeDetail(r.id, b.dataset.mmode)));
    mm.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => (b.dataset.act === 'translate' ? doTranslate(r) : recipeAct(r, b.dataset.act))));
    mm.querySelectorAll('[data-fb]').forEach((b) => {
      b.onclick = async () => {
        try {
          const res = await api('/api/feedback', { recipe_id: r.id, recipe_name: r.name, type: b.dataset.fb });
          toast(res.message || t('recipes.dFbReceived'));
          await loadState();
          openRecipeDetail(r.id, m); // 刷新弹窗里的状态，保持当前视图模式
        } catch (e) { toast(e.message); }
      };
    });
  } catch (e) {
    toast(e.message);
  }
}

// 请求服务端翻译（存入 recipes.translations，原文永不改动）
async function doTranslate(r) {
  const btn = $('#tr-btn');
  if (btn) { btn.disabled = true; btn.textContent = t('recipes.processing'); }
  try {
    const res = await api('/api/recipes/' + r.id + '/translate', { lang: 'en' });
    toast(res.message, 5000);
    await loadState();
    openRecipeDetail(r.id, 'en');
  } catch (e) {
    toast(e.message);
    if (btn) { btn.disabled = false; btn.innerHTML = `${t('recipes.translate')} · ${t('recipes.translateTo')}`; }
  }
}

async function recipeAct(r, act) {
  try {
    if (act === 'favorite' || act === 'want' || act === 'often') {
      const map = { favorite: 'favorite', want: 'want_to_try', often: 'often' };
      const status = r._collection?.status === map[act] ? 'none' : map[act];
      await api('/api/collection', { recipe_id: r.id, status });
      toast(status === 'none' ? t('recipes.actUnmarked') : { favorite: t('recipes.actFav'), want: t('recipes.actWant'), often: t('recipes.actOften') }[act]);
      await loadState();
      openRecipeDetail(r.id);
      nav();
    } else if (act === 'edit') {
      openEditRecipe(r);
    } else if (act === 'delete') {
      if (!confirm(t('recipes.confirmDel', { name: recipeName(r.name) }))) return;
      await api('/api/recipes/' + r.id, null, 'DELETE');
      toast(t('recipes.deleted'));
      closeModal();
      await loadState();
      nav();
    }
  } catch (e) { toast(e.message); }
}

function openEditRecipe(r) {
  // 编辑表单操作的是“存储值”（原文），不做显示映射
  const body = `
    <div class="field"><label>${t('recipes.eName')}</label><input class="input ed-name" value="${esc(r.name)}"></div>
    <div class="field"><label>${t('recipes.eDesc')}</label><input class="input ed-desc" value="${esc(r.description || '')}"></div>
    <div class="field-row">
      <div class="field"><label>${t('recipes.eDiff')}</label><select class="select ed-diff">${['简单', '中等', '较难'].map((dd) => `<option value="${dd}" ${r.difficulty === dd ? 'selected' : ''}>${esc(diffLabel(dd))}</option>`).join('')}</select></div>
      <div class="field"><label>${t('recipes.ePrep')}</label><input class="input ed-prep" type="number" min="0" value="${r.prep_time || 10}"></div>
      <div class="field"><label>${t('recipes.eCook')}</label><input class="input ed-cook" type="number" min="0" value="${r.cook_time || 20}"></div>
    </div>
    <div class="field"><label>${t('recipes.eTags')}</label><input class="input ed-tags" value="${esc((r.tags || []).join('/'))}"></div>
    <div class="field"><label>${t('recipes.eTips')}</label><textarea class="textarea ed-tips">${esc(r.tips || '')}</textarea></div>
    <div class="field"><label>${t('recipes.eSubs')}</label><textarea class="textarea ed-sub">${esc(r.substitutions || '')}</textarea></div>`;
  const foot = `<button class="btn btn-ghost" data-cancel>${t('recipes.eCancel')}</button><button class="btn btn-primary" data-save>${t('recipes.eSave')}</button>`;
  const m = openModal(t('recipes.editTitle'), body, foot);
  m.querySelector('[data-cancel]').onclick = closeModal;
  m.querySelector('[data-save]').onclick = async () => {
    const q = (s) => m.querySelector(s).value.trim();
    const patch = {
      name: q('.ed-name'),
      description: q('.ed-desc') || null,
      difficulty: q('.ed-diff'),
      prep_time: Math.max(0, Number(q('.ed-prep')) || 0),
      cook_time: Math.max(0, Number(q('.ed-cook')) || 0),
      tags: q('.ed-tags') ? q('.ed-tags').split(/[/\s,，]+/).filter(Boolean).slice(0, 10) : [],
      tips: q('.ed-tips') || null,
      substitutions: q('.ed-sub') || null,
    };
    if (!patch.name) { toast(t('recipes.eNeedName')); return; }
    try {
      await api('/api/recipes/' + r.id, patch, 'PUT');
      toast(t('recipes.eSaved'));
      await loadState();
      openRecipeDetail(r.id);
      nav();
    } catch (e) { toast(e.message); }
  };
}

// ============================================================
//  视图 4：我的口味 / My Taste
// ============================================================
const KIND_ICON = {
  like_ingredient: '❤️', dislike_ingredient: '🙅', like_style: '😋',
  dislike_style: '🚫', like_dish: '⭐', dislike_dish: '💔', note: '📝',
};
const KIND_CLASS = {
  like_ingredient: 'kb-like', dislike_ingredient: 'kb-dislike', like_style: 'kb-like',
  dislike_style: 'kb-dislike', like_dish: 'kb-like', dislike_dish: 'kb-dislike', note: 'kb-note',
};
// 快捷偏好：按「当前界面语言」插入对应文案（存储值 = 用户看到的原文，切换语言不重写）
const QUICK_PREFS = [
  { k: 'qingdan', kind: 'like_style', content: '口味偏清淡，少油少盐', en: 'I prefer light food — less oil and salt', tags: ['清淡'] },
  { k: 'tang', kind: 'like_style', content: '喜欢有汤的菜', en: 'I like dishes with soup', tags: ['汤'] },
  { k: 'sweet', kind: 'dislike_style', content: '不太喜欢太甜的口味', en: 'I don’t like things too sweet', tags: ['甜'] },
  { k: 'simple', kind: 'dislike_style', content: '不喜欢太复杂的烹饪步骤', en: 'I prefer recipes without complicated steps', tags: ['简单'] },
  { k: 'multi', kind: 'note', content: '更喜欢能一次利用多种食材的菜', en: 'I like dishes that use up several ingredients at once', tags: ['家常'] },
];

function renderTaste() {
  renderSeq++;
  const d = state.data;
  const fbIco = { like: '❤️', dislike: '👎', star: '⭐', cooked: '👨‍🍳' };
  $('#view-taste').innerHTML = `
    <div class="greet">
      <h1>${t('taste.title')}</h1>
      <p>${t('taste.sub')}</p>
    </div>

    <div class="card">
      <h3>${t('taste.say')}</h3>
      <p class="muted small" style="margin-bottom:10px">${t('taste.sayHint')}</p>
      <div class="voice-row">
        <button class="mic-btn" id="ts-mic" title="${t('voice.mic')}">🎤</button>
        <input class="input" id="ts-input" placeholder="${t('taste.sayPh')}" enterkeyhint="done">
      </div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn btn-primary" id="ts-save" style="flex:1">${t('taste.save')}</button>
      </div>
      <div class="divider"></div>
      <div class="rec-chips">${QUICK_PREFS.map((q) => `<span class="chip mood" data-q="${q.k}">${t(`taste.quick.${q.k}`)}</span>`).join('')}</div>
    </div>

    <div class="section-head" style="margin-top:18px"><h2>${t('taste.prefsTitle')}</h2><span class="hint">${t('taste.prefsHint')}</span></div>
    <div id="ts-prefs">
      ${d.preferences.length ? d.preferences.map(prefRow).join('') : `<div class="empty" style="padding:14px 0"><p>${t('taste.prefsEmpty')}</p></div>`}
    </div>

    ${d.inferred.length ? `
      <div class="section-head" style="margin-top:18px"><h2>${t('taste.inferredTitle')}</h2><span class="hint">${t('taste.inferredHint')}</span></div>
      <div>${d.inferred.map((p) => prefRow({ ...p, inferred: true })).join('')}</div>` : ''}

    <div class="section-head" style="margin-top:18px"><h2>${t('taste.fbTitle')}</h2></div>
    <div class="card">
      ${d.feedback.length
        ? d.feedback.map((f) => `<div class="fb-history-row"><span>${fbIco[f.type] || '💬'}</span><span>${esc(recipeName(f.recipe_name) || t('taste.fbUnlinked'))}${f.note ? ' · ' + esc(f.note) : ''}</span><span class="t">${esc(fmtDate(f.created_at))}</span></div>`).join('')
        : `<p class="muted small">${t('taste.fbEmpty')}</p>`}
    </div>`;
  bindTaste();
}

function prefRow(p) {
  const kind = KIND_META_KEY(p.kind);
  const ico = KIND_ICON[p.kind] || '📝';
  const cls = KIND_CLASS[p.kind] || 'kb-note';
  const label = t(`taste.kinds.${kind}`);
  if (p.inferred || p.source === 'inferred') {
    return `<div class="pref-row"><span class="ico">${ico}</span><div class="txt">${esc(p.content)}<div class="sub">${esc(label)}</div></div><span class="kind-badge kb-inferred">${t('taste.inferredBadge')}</span></div>`;
  }
  return `<div class="pref-row">
    <span class="ico">${ico}</span>
    <div class="txt">${esc(p.content)}<div class="sub">${esc(label)}${(p.tags || []).length ? ' · ' + p.tags.map((tg) => esc(tagLabel(tg))).join('/') : ''}</div></div>
    <span class="kind-badge ${cls}">${esc(label)}</span>
    <button class="icon-btn danger ts-del" data-id="${p.id}" title="${t('app.delete')}">✕</button>
  </div>`;
}
function KIND_META_KEY(kind) {
  return ['like_ingredient', 'dislike_ingredient', 'like_style', 'dislike_style', 'like_dish', 'dislike_dish', 'note'].includes(kind) ? kind : 'note';
}

function bindTaste() {
  const input = $('#ts-input');
  attachVoice($('#ts-mic'), { input });
  $('#ts-save').onclick = () => savePrefText(input.value.trim());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#ts-save').click(); } });
  $$('#view-taste .chip.mood').forEach((c) => {
    c.onclick = async () => {
      const q = QUICK_PREFS.find((x) => x.k === c.dataset.q);
      c.classList.add('on');
      try {
        const res = await api('/api/preferences', { kind: q.kind, content: isEn() ? (q.en || q.content) : q.content, tags: q.tags });
        toast(res.message || t('taste.saved'));
        await loadState();
        renderTaste();
      } catch (e) {
        toast(e.message);
        c.classList.remove('on');
      }
    };
  });
  $$('.ts-del').forEach((b) => {
    b.onclick = async () => {
      try {
        await api('/api/preferences/' + b.dataset.id, null, 'DELETE');
        toast(t('taste.deleted'));
        await loadState();
        renderTaste();
      } catch (e) { toast(e.message); }
    };
  });
}

async function savePrefText(text) {
  if (!text) { toast(t('taste.needSay')); return; }
  try {
    const res = await api('/api/preferences', { text });
    toast(res.message || t('taste.saved'));
    const i = $('#ts-input');
    if (i) i.value = '';
    await loadState();
    renderTaste();
  } catch (e) { toast(e.message); }
}

// ============================================================
//  启动 / boot
// ============================================================
$('#brand-home').addEventListener('click', () => { location.hash = '#/today'; });

(async function init() {
  initLang(); // restore persisted language (default en) + apply chrome
  bindLangSwitcher();
  try { await loadNames(); } catch (e) { console.warn('[i18n] vocabulary load failed — display falls back to stored names', e); }
  try {
    await loadState();
  } catch (e) {
    // Never leave the app blank: fall back to an empty state and tell the user
    state.data = { ...EMPTY_STATE };
    applyAiBadge();
    toast(t('app.errLoad', { msg: e.message }));
  }
  if (!location.hash) history.replaceState(null, '', '#/today');
  nav();
})();
