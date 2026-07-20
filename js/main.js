'use strict';
/* ============================================================
 * 月圆传说 · 入口 / 主菜单 / 职业选择 / 图鉴
 * ============================================================ */

const App = (() => {
  let pickMode = null;   // 'adventure' | 'versus'
  let libFilter = 'all';

  const $ = id => document.getElementById(id);

  function show(id){
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $(id).classList.add('active');
    window.scrollTo(0, 0);
  }

  function refreshMenu(){
    $('btn-continue').style.display = Adventure.hasSave() ? '' : 'none';
  }

  function showFinal({ icon, title, lines }){
    $('final-icon').textContent = icon;
    $('final-title').textContent = title;
    $('final-lines').innerHTML = (lines || []).map(l => `<div class="final-line">${l}</div>`).join('');
    show('screen-final');
  }

  /* ---------------- 职业选择 ---------------- */
  function openPick(mode){
    pickMode = mode;
    $('pick-title').textContent = mode === 'adventure' ? '选择你的小红帽 · 冒险开始' : '选择你的职业 · 快速对战';
    const grid = $('class-grid');
    grid.innerHTML = '';
    Object.values(CLASSES).forEach(cls => {
      const el = R.el('div', 'class-card');
      el.style.setProperty('--cls-color', cls.color);
      el.innerHTML = `
        <div class="class-icon">${cls.icon}</div>
        <div class="class-name">${cls.heroName}</div>
        <div class="class-desc">${cls.desc}</div>
        <div class="class-power">
          <span class="class-power-icon">${cls.power.icon}</span>
          <b>${cls.power.name}</b> (${cls.power.cost}费)：${cls.power.text}
        </div>
      `;
      el.addEventListener('click', () => {
        if(pickMode === 'adventure'){
          if(Adventure.hasSave() && !confirm('开始新冒险会覆盖当前的冒险存档，确定吗？')) return;
          Adventure.newRun(cls.id);
        } else {
          Versus.start(cls.id);
        }
      });
      grid.appendChild(el);
    });
    show('screen-pick');
  }

  /* ---------------- 图鉴 ---------------- */
  function openLibrary(){
    const filters = [
      ['all','全部'], ['neutral','中立'], ['knight','🧣 骑士'], ['witch','🧙 女巫'], ['hunter','🏹 猎人'],
    ];
    $('lib-filters').innerHTML = filters.map(([k, n]) =>
      `<button class="chip ${libFilter === k ? 'active' : ''}" data-f="${k}">${n}</button>`).join('');
    $('lib-filters').querySelectorAll('.chip').forEach(c => {
      c.addEventListener('click', () => { libFilter = c.dataset.f; openLibrary(); });
    });

    const order = { neutral:0, knight:1, witch:2, hunter:3 };
    const cards = collectibleCards()
      .filter(c => libFilter === 'all' || c.cls === libFilter)
      .sort((a, b) => (order[a.cls] - order[b.cls]) || (a.cost - b.cost) || a.id.localeCompare(b.id));
    const grid = $('lib-grid');
    grid.innerHTML = '';
    cards.forEach(c => grid.appendChild(R.cardEl(c.id)));
    show('screen-library');
  }

  /* ---------------- 初始化 ---------------- */
  function init(){
    BattleScreen.init();
    $('btn-adventure').addEventListener('click', () => openPick('adventure'));
    $('btn-versus').addEventListener('click', () => openPick('versus'));
    $('btn-continue').addEventListener('click', () => Adventure.continueRun());
    $('btn-library').addEventListener('click', openLibrary);
    $('pick-back').addEventListener('click', () => show('screen-menu'));
    $('lib-back').addEventListener('click', () => show('screen-menu'));
    $('final-back').addEventListener('click', () => { refreshMenu(); show('screen-menu'); });
    refreshMenu();

    /* 调试钩子 */
    window.DBG = {
      win: () => BattleScreen.debugWin(),
      lose: () => BattleScreen.debugLose(),
      state: () => BattleScreen.getState(),
    };
  }

  document.addEventListener('DOMContentLoaded', init);

  return { show, showFinal, refreshMenu };
})();
