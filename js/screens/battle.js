'use strict';
/* ============================================================
 * 月圆传说 · 战斗界面控制器
 * 负责: 渲染盘面 / 玩家交互(选目标) / 播放事件动画 / AI回合驱动
 * ============================================================ */

const BattleScreen = (() => {
  let st = null;        // 引擎状态
  let cfgRef = null;
  let busy = true;      // 动画/AI进行中, 屏蔽输入
  let pending = null;   // 选目标中: {kind:'play'|'attack'|'power', ...}
  let ended = false;

  /* ---------------- DOM ---------------- */
  const $ = id => document.getElementById(id);

  function elByRef(ref){
    if(!ref) return null;
    if(ref.t === 'hero') return $(ref.side === 'p' ? 'player-plate' : 'enemy-plate');
    const board = $(ref.side === 'p' ? 'player-board' : 'enemy-board');
    return board ? board.querySelector(`[data-uid="${ref.uid}"]`) : null;
  }

  function refFromEl(el){
    if(!el) return null;
    if(el.id === 'player-plate') return { t:'hero', side:'p' };
    if(el.id === 'enemy-plate') return { t:'hero', side:'e' };
    if(el.dataset && el.dataset.uid){
      const side = el.closest('#player-board') ? 'p' : 'e';
      return { t:'minion', side, uid:+el.dataset.uid };
    }
    return null;
  }

  /* ---------------- 渲染 ---------------- */
  function renderPlates(){
    const pp = $('player-plate'), ep = $('enemy-plate');
    pp.innerHTML = R.heroPlateHTML(st.p);
    let extra = '';
    if(st.e.heroPower){
      const hp = st.e.heroPower;
      extra = `<div class="hero-power-badge" title="${R.esc(hp.name)}：${R.esc(hp.text)}">${hp.icon}</div>`;
    }
    ep.innerHTML = R.heroPlateHTML(st.e) + extra;
  }

  function renderBoards(){
    for(const [key, id] of [['p','player-board'], ['e','enemy-board']]){
      const wrap = $(id);
      wrap.innerHTML = '';
      st[key].board.forEach(m => {
        const el = R.minionEl(m);
        if(key === 'p' && st.active === 'p' && Battle.canAttack(m)) el.classList.add('can-attack');
        wrap.appendChild(el);
      });
    }
  }

  function renderHand(){
    const wrap = $('player-hand');
    wrap.innerHTML = '';
    st.p.hand.forEach(c => {
      const el = R.cardEl(c.id);
      el.dataset.iid = c.iid;
      const info = Battle.playInfo(st, 'p', c.iid);
      if(info.playable && st.active === 'p') el.classList.add('playable');
      wrap.appendChild(el);
    });
    const n = st.p.hand.length;
    wrap.style.setProperty('--overlap', n > 6 ? '-44px' : n > 4 ? '-30px' : '-14px');
  }

  function renderEnemyHand(){
    const wrap = $('enemy-hand');
    wrap.innerHTML = '';
    st.e.hand.forEach(() => wrap.appendChild(R.cardBackEl()));
  }

  function renderMisc(){
    $('player-deck-count').textContent = st.p.deck.length;
    $('enemy-deck-count').textContent = st.e.deck.length;
    $('player-mana').innerHTML = R.manaHTML(st.p);
    $('enemy-mana').innerHTML = `<span class="mana-num">${st.e.mana}/${st.e.maxMana}</span>`;

    const endBtn = $('end-turn-btn');
    const myTurn = st.active === 'p' && !st.over;
    endBtn.disabled = !myTurn || busy;
    endBtn.textContent = myTurn ? '结束回合' : '敌方回合…';

    const pb = $('power-btn');
    if(st.p.heroPower){
      const hp = st.p.heroPower;
      pb.style.display = '';
      pb.innerHTML = `<span class="power-icon">${hp.icon}</span><span class="power-cost">${hp.cost}</span>`;
      pb.title = `${hp.name}：${hp.text}`;
      pb.disabled = !Battle.powerInfo(st, 'p').usable || busy;
      pb.classList.toggle('used', st.p.heroPowerUsed);
    } else pb.style.display = 'none';
  }

  function renderAll(){
    if(!st) return;
    renderPlates(); renderBoards(); renderHand(); renderEnemyHand(); renderMisc();
  }

  function updateRefStats(ref){
    if(!ref) return;
    if(ref.t === 'hero'){ renderPlates(); return; }
    const m = Battle.getMinion(st, ref);
    const el = elByRef(ref);
    if(!m || !el) return;
    el.querySelector('.minion-atk').textContent = m.atk;
    const hpEl = el.querySelector('.minion-hp');
    hpEl.textContent = m.hp;
    hpEl.classList.toggle('hurt', m.hp < m.maxHp);
    el.classList.toggle('shielded', !!m.shield);
    el.classList.toggle('taunt', !!m.kw.taunt);
  }

  /* ---------------- 动画播放 ---------------- */
  async function animate(events){
    for(const ev of events){
      switch(ev.t){
        case 'turn':
          renderAll();
          FX.banner(ev.side === 'p' ? '🌙 你的回合' : '🐺 敌方回合');
          await FX.sleep(700);
          break;
        case 'draw':
          if(ev.side === 'p') renderHand(); else renderEnemyHand();
          renderMisc();
          await FX.sleep(110);
          break;
        case 'coin':
          FX.toast('后手补偿：获得一枚「月亮硬币」🪙');
          if(ev.side === 'p') renderHand(); else renderEnemyHand();
          break;
        case 'burn':
          FX.toast(`手牌已满，「${CARDS[ev.cardId].name}」被烧掉了！`);
          await FX.sleep(280);
          break;
        case 'fatigue':
          FX.toast(`疲劳！牌库已空，${ev.side === 'p' ? '你' : '敌方'}受到 ${ev.dmg} 点伤害`);
          await FX.sleep(300);
          break;
        case 'play':
          if(ev.side === 'e') await FX.showEnemyCard(ev.cardId);
          else { renderHand(); renderMisc(); await FX.sleep(80); }
          break;
        case 'summon': {
          renderBoards();
          const el = elByRef({ t:'minion', side:ev.side, uid:ev.uid });
          if(el) el.classList.add('pop-in');
          await FX.sleep(210);
          break;
        }
        case 'attack':
          await FX.lunge(elByRef(ev.from), elByRef(ev.to));
          break;
        case 'dmg': {
          const el = elByRef(ev.ref);
          FX.floatText(el, `-${ev.amount}`, 'dmg');
          FX.flash(el, 'flash-hit');
          updateRefStats(ev.ref);
          await FX.sleep(170);
          break;
        }
        case 'shield': {
          const el = elByRef(ev.ref);
          FX.floatText(el, '圣盾！', 'shield-fx');
          FX.flash(el, 'flash-hit');
          updateRefStats(ev.ref);
          await FX.sleep(240);
          break;
        }
        case 'heal': {
          const el = elByRef(ev.ref);
          FX.floatText(el, `+${ev.amount}`, 'heal');
          updateRefStats(ev.ref);
          await FX.sleep(180);
          break;
        }
        case 'die': {
          const el = elByRef(ev.ref);
          if(el) el.classList.add('dying');
          await FX.sleep(330);
          renderBoards();
          break;
        }
        case 'fx':
          FX.flash(elByRef(ev.ref), 'fx-hit', 300);
          await FX.sleep(130);
          break;
        case 'buff': {
          const el = elByRef(ev.ref);
          FX.flash(el, 'buffed', 500);
          updateRefStats(ev.ref);
          await FX.sleep(160);
          break;
        }
        case 'armor': {
          renderPlates();
          const plate = $(ev.side === 'p' ? 'player-plate' : 'enemy-plate');
          FX.floatText(plate, `+${ev.amount} 🛡️`, 'armor-fx');
          await FX.sleep(200);
          break;
        }
        case 'hpower':
          FX.flash($(ev.side === 'p' ? 'player-plate' : 'enemy-plate'), 'buffed', 400);
          renderMisc();
          await FX.sleep(240);
          break;
        case 'transform':
          renderBoards();
          await FX.sleep(260);
          break;
        case 'mana':
          renderMisc();
          break;
        case 'over':
          break;
      }
    }
  }

  /* ---------------- 选目标 ---------------- */
  function enterTargeting(p){
    pending = p;
    document.body.classList.add('targeting');
    $('target-hint').classList.add('show');
    p.targets.forEach(ref => {
      const el = elByRef(ref);
      if(el) el.classList.add('targetable');
    });
    if(p.kind === 'play'){
      const cardEl = document.querySelector(`#player-hand .card[data-iid="${p.iid}"]`);
      if(cardEl) cardEl.classList.add('selected');
    }
    if(p.kind === 'attack'){
      const el = elByRef({ t:'minion', side:'p', uid:p.uid });
      if(el) el.classList.add('selected');
    }
  }

  function clearPending(){
    pending = null;
    document.body.classList.remove('targeting');
    $('target-hint').classList.remove('show');
    document.querySelectorAll('.targetable').forEach(e => e.classList.remove('targetable'));
    document.querySelectorAll('.selected').forEach(e => e.classList.remove('selected'));
  }

  /* ---------------- 玩家动作 ---------------- */
  async function execUserAction(fn){
    if(busy || !st || st.over) return;
    const res = fn();
    if(res.err){
      if(res.err !== 'need_target') FX.toast(res.err);
      return;
    }
    busy = true; renderMisc();
    await animate(res);
    renderAll();
    busy = false; renderMisc();
    checkEnd();
  }

  function handCardClick(iid){
    const info = Battle.playInfo(st, 'p', iid);
    if(!info.playable){ FX.toast(info.reason || '现在不能出这张牌'); return; }
    if(info.mustChoose){
      enterTargeting({ kind:'play', iid, targets:info.targets });
    } else {
      execUserAction(() => Battle.playCard(st, 'p', iid, null));
    }
  }

  function ownMinionClick(uid){
    const m = st.p.board.find(x => x.uid === uid);
    if(!m) return;
    if(st.active !== 'p'){ return; }
    if(!Battle.canAttack(m)){
      if(m.exhausted) FX.toast('这个随从需要休整一回合 💤');
      else if(m.attacksLeft <= 0) FX.toast('这个随从本回合已经攻击过了');
      else FX.toast('攻击力为0，无法攻击');
      return;
    }
    const targets = Battle.attackTargets(st, 'p', uid);
    if(!targets.length){ FX.toast('没有可攻击的目标'); return; }
    enterTargeting({ kind:'attack', uid, targets });
  }

  function confirmTarget(ref){
    const p = pending;
    clearPending();
    if(!p) return;
    if(p.kind === 'play') execUserAction(() => Battle.playCard(st, 'p', p.iid, ref));
    else if(p.kind === 'attack') execUserAction(() => Battle.attack(st, 'p', p.uid, ref));
    else if(p.kind === 'power') execUserAction(() => Battle.heroPower(st, 'p', ref));
  }

  function powerClick(){
    const info = Battle.powerInfo(st, 'p');
    if(!info.usable){ FX.toast(info.reason); return; }
    if(info.mustChoose) enterTargeting({ kind:'power', targets:info.targets });
    else execUserAction(() => Battle.heroPower(st, 'p', null));
  }

  async function endTurnClick(){
    if(busy || st.active !== 'p' || st.over) return;
    clearPending();
    busy = true; renderMisc();
    const ev = Battle.endTurn(st);
    await animate(ev);
    renderAll();
    await aiLoop();
  }

  /* ---------------- AI 回合 ---------------- */
  async function aiLoop(){
    while(st.active === 'e' && !st.over && !ended){
      await FX.sleep(430);
      const a = AI.nextAction(st);
      if(!a) break;
      let ev;
      if(a.type === 'end') ev = Battle.endTurn(st);
      else if(a.type === 'play') ev = Battle.playCard(st, 'e', a.iid, a.target || null);
      else if(a.type === 'attack') ev = Battle.attack(st, 'e', a.uid, a.target);
      else if(a.type === 'power') ev = Battle.heroPower(st, 'e', a.target || null);
      if(!ev || ev.err){ ev = Battle.endTurn(st); }
      await animate(ev);
      renderAll();
      if(a.type === 'end') break;
    }
    busy = false;
    renderAll();
    checkEnd();
  }

  function checkEnd(){
    if(!st || !st.over || ended) return;
    ended = true;
    busy = true;
    const win = st.over.winner === 'p';
    FX.banner(win ? '✨ 胜 利 ✨' : '💀 战 败 …', 1500);
    setTimeout(() => {
      const cb = cfgRef && cfgRef.onEnd;
      if(cb) cb(win);
    }, 1550);
  }

  /* ---------------- 启动与输入绑定 ---------------- */
  function start(cfg){
    cfgRef = cfg;
    ended = false; pending = null; busy = true;
    st = Battle.create(cfg);
    if(cfg.onSetup) cfg.onSetup(st);
    App.show('screen-battle');
    const ev = Battle.startGame(st, { noCoin: !!cfg.noCoin });
    if(cfg.afterStart){
      const extra = cfg.afterStart(st) || [];
      ev.push(...extra);
    }
    renderAll();
    if(cfg.introLine) FX.toast(cfg.introLine, 3400);
    (async () => {
      await FX.sleep(300);
      await animate(ev);
      renderAll();
      busy = false; renderMisc();
      if(st.active === 'e') { busy = true; await aiLoop(); }
      checkEnd();
    })();
  }

  function init(){
    const root = $('screen-battle');

    root.addEventListener('click', e => {
      if(busy || !st || st.over) return;

      const handCard = e.target.closest('#player-hand .card');
      if(handCard){ clearPending(); handCardClick(+handCard.dataset.iid); return; }

      const minion = e.target.closest('.minion');
      if(minion){
        const ref = refFromEl(minion);
        if(pending){
          if(pending.targets.some(r => Battle.sameRef(r, ref))) confirmTarget(ref);
          else { FX.toast('不是合法目标'); clearPending(); }
          return;
        }
        if(ref.side === 'p') ownMinionClick(ref.uid);
        return;
      }

      const plate = e.target.closest('#player-plate, #enemy-plate');
      if(plate){
        const ref = refFromEl(plate);
        if(pending){
          if(pending.targets.some(r => Battle.sameRef(r, ref))) confirmTarget(ref);
          else { FX.toast('不是合法目标'); clearPending(); }
        }
        return;
      }

      if(e.target.closest('#power-btn')){ clearPending(); powerClick(); return; }
      if(e.target.closest('#end-turn-btn')){ clearPending(); endTurnClick(); return; }
      if(e.target.closest('#cancel-target')){ clearPending(); return; }

      clearPending();
    });

    root.addEventListener('contextmenu', e => { e.preventDefault(); clearPending(); });
    document.addEventListener('keydown', e => { if(e.key === 'Escape') clearPending(); });

    $('surrender-btn').addEventListener('click', () => {
      if(!st || st.over || ended) return;
      if(confirm('确定要放弃这场战斗吗？')){
        st.over = { winner:'e' };
        checkEnd();
      }
    });

    /* 悬浮预览场上随从 */
    root.addEventListener('mouseover', e => {
      const minion = e.target.closest('.minion');
      const prev = $('card-preview');
      if(!minion || !st){ prev.classList.remove('show'); return; }
      const ref = refFromEl(minion);
      const m = Battle.getMinion(st, ref);
      if(!m){ prev.classList.remove('show'); return; }
      prev.innerHTML = '';
      const card = R.cardEl(m.id);
      // 显示当前实际身材
      const atkEl = card.querySelector('.card-atk'), hpEl = card.querySelector('.card-hp');
      if(atkEl) atkEl.textContent = m.atk;
      if(hpEl) hpEl.textContent = m.hp;
      prev.appendChild(card);
      const rect = minion.getBoundingClientRect();
      const onLeft = rect.left > window.innerWidth / 2;
      prev.style.left = onLeft ? (rect.left - 210) + 'px' : (rect.right + 14) + 'px';
      prev.style.top = Math.max(10, Math.min(window.innerHeight - 300, rect.top - 60)) + 'px';
      prev.classList.add('show');
    });
    root.addEventListener('mouseout', e => {
      if(e.target.closest('.minion')) $('card-preview').classList.remove('show');
    });
  }

  return { init, start, getState: () => st,
    /* 调试用 */
    debugWin(){ if(st && !st.over){ st.over = { winner:'p' }; checkEnd(); } },
    debugLose(){ if(st && !st.over){ st.over = { winner:'e' }; checkEnd(); } },
  };
})();
