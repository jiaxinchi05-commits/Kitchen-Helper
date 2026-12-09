// ============================================================
//  Static-demo banner — GitHub Pages build only.
//
//  Self-contained: creates its own <div> and <style>, carries
//  its own EN / zh-CN wording, and re-renders on language
//  switch via the shared (committed, unmodified) i18n.js
//  hooks. It does not touch app.js, style.css, index.html
//  markup, or the locale files — everything else in docs/ is
//  a byte-identical copy of public/.
//
//  Wording goal: make clear that demo data lives only in each
//  visitor's own browser (localStorage), is not shared with
//  other visitors, and is not synced across devices.
// ============================================================

import { getLang, onLangChange } from './i18n.js';

const TEXT = {
  en: '🌐 Static demo (GitHub Pages) — everything you add is saved only in this browser (localStorage). It is not shared with other visitors and is not synced across devices. Clearing your browser data resets the fridge. URL import is unavailable here; use text import instead.',
  'zh-CN': '🌐 静态演示（GitHub Pages）— 您添加的所有内容仅保存在本浏览器（localStorage）中，不会与其他访客共享，也不会在多台设备间同步。清除浏览器数据会重置冰箱。此版本不可用网址导入，请改用文字导入。',
};

function render() {
  let el = document.getElementById('demo-banner');
  if (!el) {
    const style = document.createElement('style');
    style.textContent =
      '.demo-banner{background:var(--amber-soft,#FBF3DF);color:#8A5A2B;font-size:12px;line-height:1.5;padding:8px 14px;text-align:center;font-weight:600}';
    document.head.appendChild(style);
    el = document.createElement('div');
    el.id = 'demo-banner';
    el.className = 'demo-banner';
    el.setAttribute('role', 'note');
    const header = document.querySelector('#app > header.topbar');
    if (header) header.insertAdjacentElement('afterend', el);
    else document.body.prepend(el);
  }
  el.textContent = TEXT[getLang()] || TEXT.en;
}

render();
onLangChange(render);
