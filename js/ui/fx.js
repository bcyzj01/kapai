'use strict';
/* ============================================================
 * 月圆传说 · 动画与提示 primitives
 * ============================================================ */

const FX = (() => {

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* 元素上方漂浮文字(伤害/治疗数字) */
  function floatText(target, text, cls){
    if(!target) return;
    const rect = target.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float-text ' + (cls || '');
    f.textContent = text;
    f.style.left = (rect.left + rect.width / 2) + 'px';
    f.style.top = (rect.top + rect.height * 0.25) + 'px';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 950);
  }

  function flash(elm, cls, dur = 420){
    if(!elm) return;
    elm.classList.add(cls);
    setTimeout(() => elm.classList.remove(cls), dur);
  }

  /* 攻击冲撞动画: from 元素冲向 to 元素再弹回 */
  async function lunge(fromEl, toEl){
    if(!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    fromEl.style.zIndex = 60;
    fromEl.style.transition = 'transform .18s cubic-bezier(.5,0,1,.6)';
    fromEl.style.transform = `translate(${dx * 0.82}px, ${dy * 0.82}px) scale(1.06)`;
    await sleep(190);
    fromEl.style.transition = 'transform .22s ease-out';
    fromEl.style.transform = '';
    await sleep(230);
    fromEl.style.zIndex = '';
    fromEl.style.transition = '';
  }

  /* 屏幕中央横幅(回合提示等) */
  function banner(text, dur = 900){
    const b = document.getElementById('turn-banner');
    if(!b) return;
    b.textContent = text;
    b.classList.add('show');
    setTimeout(() => b.classList.remove('show'), dur);
  }

  /* 敌方打出的牌: 在屏幕上方短暂展示 */
  async function showEnemyCard(cardId){
    const wrap = document.getElementById('enemy-played');
    if(!wrap) return;
    wrap.innerHTML = '';
    wrap.appendChild(R.cardEl(cardId));
    wrap.classList.add('show');
    await sleep(820);
    wrap.classList.remove('show');
    setTimeout(() => { wrap.innerHTML = ''; }, 200);
  }

  /* 右下角 toast */
  function toast(msg, dur = 1800){
    const wrap = document.getElementById('toast-wrap');
    if(!wrap) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = msg;
    wrap.appendChild(t);
    setTimeout(() => t.classList.add('show'), 16);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 320); }, dur);
  }

  return { sleep, floatText, flash, lunge, banner, showEnemyCard, toast };
})();
