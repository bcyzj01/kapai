'use strict';
/* ============================================================
 * 月圆传说 · DOM 渲染helpers (卡牌 / 随从 / 英雄)
 * ============================================================ */

const R = (() => {

  function el(tag, cls, html){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(html !== undefined) e.innerHTML = html;
    return e;
  }

  function esc(s){
    return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  }

  /* 卡牌描述: 【关键词】加亮 */
  function fmtText(text){
    return esc(text || '').replace(/【(.+?)】/g, '<b class="kw">$1</b>');
  }

  /* 完整卡牌 (手牌/奖励/图鉴/商店) */
  function cardEl(cardId, opts = {}){
    const def = CARDS[cardId];
    const rar = RARITIES[def.rarity] || RARITIES.common;
    const c = el('div', `card cls-${def.cls} rar-${def.rarity}` + (def.type === 'spell' ? ' spell' : '') + (opts.small ? ' small' : ''));
    c.dataset.cardId = cardId;
    c.innerHTML = `
      <div class="card-cost">${def.cost}</div>
      <div class="card-art"><span class="card-icon">${def.icon}</span></div>
      <div class="card-name">${esc(def.name)}</div>
      <div class="card-body">
        <div class="card-rarity" style="color:${rar.color}">◆ ${rar.name} · ${CLASS_NAMES[def.cls] || ''}</div>
        <div class="card-text">${fmtText(def.text)}</div>
      </div>
      ${def.type === 'minion' ? `
        <div class="card-atk">${def.atk}</div>
        <div class="card-hp">${def.hp}</div>` : ''}
    `;
    return c;
  }

  /* 场上随从 */
  function minionEl(m){
    const cls = ['minion'];
    if(m.kw.taunt) cls.push('taunt');
    if(m.shield) cls.push('shielded');
    const d = el('div', cls.join(' '));
    d.dataset.uid = m.uid;
    const marks = [];
    if(m.kw.poison) marks.push('☠️');
    if(m.kw.lifesteal) marks.push('🩸');
    d.innerHTML = `
      <div class="minion-body">
        <span class="minion-icon">${m.icon}</span>
        ${m.exhausted ? '<span class="minion-zzz">💤</span>' : ''}
        ${marks.length ? `<span class="minion-marks">${marks.join('')}</span>` : ''}
      </div>
      <div class="minion-atk">${m.atk}</div>
      <div class="minion-hp ${m.hp < m.maxHp ? 'hurt' : ''}">${m.hp}</div>
      <div class="minion-name">${esc(m.name)}</div>
    `;
    return d;
  }

  /* 卡背 */
  function cardBackEl(){
    return el('div', 'cardback', '<span>🌕</span>');
  }

  /* 英雄面板内容 */
  function heroPlateHTML(side){
    return `
      <div class="hero-portrait">${side.icon}</div>
      <div class="hero-info">
        <div class="hero-name">${esc(side.name)}</div>
        <div class="hero-stats">
          <span class="hero-hp">❤️ ${side.hp}<i>/${side.maxHp}</i></span>
          ${side.armor > 0 ? `<span class="hero-armor">🛡️ ${side.armor}</span>` : ''}
        </div>
      </div>
    `;
  }

  /* 法力水晶 */
  function manaHTML(side){
    let gems = '';
    for(let i = 0; i < Math.max(side.maxMana, Math.min(10, side.mana)); i++){
      gems += `<span class="mana-gem ${i < side.mana ? '' : 'empty'}"></span>`;
    }
    return `<span class="mana-num">${side.mana}/${side.maxMana}</span><span class="mana-gems">${gems}</span>`;
  }

  return { el, esc, fmtText, cardEl, minionEl, cardBackEl, heroPlateHTML, manaHTML };
})();
