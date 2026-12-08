// Attempt to fetch a recipe page server-side (URL import).
// Honesty rule: if we cannot actually get content, we say so —
// we never fabricate a "successful import".

import { st } from './bilingual.js';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export async function fetchRecipePage(url, { timeoutMs = 15000, lang = 'en' } = {}) {
  let res;
  try {
    res = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': lang === 'en' ? 'en-US,en;q=0.9,zh-CN;q=0.6' : 'zh-CN,zh;q=0.9,en;q=0.6',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    return { ok: false, reason: st(lang, 'url.unreachable', { e: e.message }) };
  }
  if (!res.ok) {
    return { ok: false, reason: st(lang, 'url.http', { code: res.status }) };
  }
  const html = await res.text().catch(() => '');
  if (!html || html.length < 200) {
    return { ok: false, reason: st(lang, 'url.empty') };
  }

  const title = meta(html, 'og:title') || meta(html, 'title') || tagTitle(html) || '';
  const description = meta(html, 'og:description') || meta(html, 'description') || '';
  const image = meta(html, 'og:image') || meta(html, 'twitter:image') || null;
  const ld = jsonLd(html);

  // Structured data (JSON-LD Recipe) is the best case
  if (ld && (ld.name || ld.recipeInstructions)) {
    const ingredients = Array.isArray(ld.recipeIngredient)
      ? ld.recipeIngredient.map(s => {
          const m = String(s).match(/^([\u4e00-\u9fa5A-Za-z0-9（）()·]{1,14})\s*[:：]?\s*(.*)$/);
          return m ? { name: m[1], amount: m[2] || '', essential: true } : { name: String(s), amount: '', essential: true };
        })
      : [];
    const steps = Array.isArray(ld.recipeInstructions)
      ? ld.recipeInstructions.map(s => String(s?.text || s).replace(/<[^>]+>/g, '').trim()).filter(Boolean)
      : [];
    const effectiveTitle = String(ld.name || title).trim();
    const ingHdr = lang === 'en' ? 'Ingredients:' : '食材：';
    const stepHdr = lang === 'en' ? 'Steps:' : '步骤：';
    return {
      ok: true,
      reason: st(lang, 'url.structured'),
      title: effectiveTitle,
      description: ld.description || description || null,
      image: image || ld.image || null,
      ingredients,
      steps,
      text: [
        `${st(lang, 'url.title')}：${effectiveTitle}`,
        ld.description || description,
        ingredients.length ? `${ingHdr}${ingredients.map(i => `${i.name} ${i.amount}`.trim()).join('、')}` : '',
        steps.length ? `${stepHdr}${steps.map((s, idx) => `${idx + 1}. ${s}`).join(' ')}` : '',
      ].filter(Boolean).join('\n'),
    };
  }

  // No structured data — fall back to visible text; only claim success if meaningful
  const text = htmlToText(html);
  const wall = loginWallLabel(text) || loginWallLabel(title);
  if (wall) {
    const wallText = st(lang, wall === 'app' ? 'url.wall.app' : 'url.wall.login');
    return { ok: false, reason: st(lang, 'url.wall', { wall: wallText }) };
  }
  if (text.length < 40) {
    return { ok: false, reason: st(lang, 'url.short') };
  }
  // Without structured data, require recognizable recipe structure before claiming success
  const looksLikeRecipe = /(?:食材|配料|材料|原料|步骤|做法)[:：]/.test(text)
    || /\b(?:ingredients?|directions|instructions|steps?)\b[:：]/i.test(text)
    || /[\u4e00-\u9fa5]{2,8}\s+\d+(?:\.\d+)?\s*(?:克|g|公斤|kg|千克|斤|毫升|ml|个|片|根|把|勺|罐|块|条|只|颗|瓣|段|节|碗|杯|袋|包)/.test(text)
    || /\d+(?:\.\d+)?\s*(?:grams?|kg|kilograms?|g\b|oz|pounds?|lbs?|cups?|tbsp|tsp|ml)\s+(?:of\s+)?[a-z]/i.test(text);
  if (!looksLikeRecipe) {
    return { ok: false, reason: st(lang, 'url.noRecipe') };
  }
  return {
    ok: true,
    reason: st(lang, 'url.partial'),
    title: title.trim(),
    description: description || null,
    image,
    ingredients: [],
    steps: [],
    text,
  };
}

function loginWallLabel(s) {
  const v = String(s || '');
  const checks = [
    [/仅支持在\s*[\w]+\s*APP\s*内查看|打开\s*APP\s*(?:查看|浏览)|view in (?:the\s+)?app|open the app/i, 'app'],
    [/扫码登录|登录后查看|请登录|登录后可|log\s?in|sign\s?in/i, 'login'],
  ];
  for (const [re, code] of checks) if (re.test(v)) return code;
  return null;
}

function tagTitle(html) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).replace(/\s+/g, ' ').trim() : null;
}

function meta(html, prop) {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
  return m ? decodeEntities(m[1]) : null;
}

function jsonLd(html) {
  const m = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    const arr = Array.isArray(data) ? data : [data];
    return arr.find(d => d && d['@type'] === 'Recipe') || arr.find(d => d && d.recipeInstructions) || null;
  } catch { return null; }
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, '\n')
      .replace(/&nbsp;/g, ' ')
  )
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length >= 4)
    .join('\n')
    .slice(0, 6000);
}

function decodeEntities(s) {
  return String(s)
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
