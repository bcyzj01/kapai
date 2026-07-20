'use strict';
/* ============================================================
 * 月圆传说 · 战斗引擎 (纯逻辑, 不依赖 DOM)
 * 双方: state.p (玩家) / state.e (敌方)
 * 所有操作返回事件数组 events, 供 UI 播放动画
 * ref: {t:'hero', side} | {t:'minion', side, uid}
 * ============================================================ */

const Battle = (() => {
  let uidSeq = 1;
  const uid = () => uidSeq++;
  const other = k => (k === 'p' ? 'e' : 'p');

  function shuffle(a){
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
    return a;
  }

  function mkCardInst(cardId){ return { iid: uid(), id: cardId, def: CARDS[cardId] }; }

  function mkSide(cfg, key){
    return {
      key,
      name: cfg.name, icon: cfg.icon, cls: cfg.cls || 'neutral',
      hp: cfg.hp, maxHp: cfg.maxHp || cfg.hp, armor: cfg.armor || 0,
      mana: 0, maxMana: 0,
      deck: shuffle(cfg.deck.map(mkCardInst)),
      hand: [], board: [],
      heroPower: cfg.heroPower || null, heroPowerUsed: false,
      fatigue: 0,
    };
  }

  function create(cfg){
    return {
      p: mkSide(cfg.player, 'p'),
      e: mkSide(cfg.enemy, 'e'),
      active: cfg.first || 'p',
      turn: 0,
      over: null,
    };
  }

  function refOf(k, m){ return m ? { t:'minion', side:k, uid:m.uid } : { t:'hero', side:k }; }
  function sameRef(a, b){
    return a && b && a.t === b.t && a.side === b.side && (a.t === 'hero' || a.uid === b.uid);
  }
  function getMinion(st, ref){
    if(!ref || ref.t !== 'minion') return null;
    return st[ref.side].board.find(m => m.uid === ref.uid) || null;
  }

  /* ---------------- 抽牌 / 疲劳 ---------------- */
  function drawCard(st, k, ev){
    const s = st[k];
    if(s.deck.length === 0){
      s.fatigue++;
      ev.push({ t:'fatigue', side:k, dmg:s.fatigue });
      damageHero(st, k, s.fatigue, ev);
      return;
    }
    const c = s.deck.pop();
    if(s.hand.length >= 10){
      ev.push({ t:'burn', side:k, cardId:c.id });
      return;
    }
    s.hand.push(c);
    ev.push({ t:'draw', side:k, iid:c.iid, cardId:c.id });
  }

  function startGame(st, opts = {}){
    const ev = [];
    const first = st.active, second = other(first);
    for(let i=0;i<3;i++) drawCard(st, first, ev);
    for(let i=0;i<4;i++) drawCard(st, second, ev);
    if(!opts.noCoin){
      const coin = mkCardInst('moon_coin');
      st[second].hand.push(coin);
      ev.push({ t:'coin', side:second, iid:coin.iid });
    }
    beginTurn(st, ev);
    return ev;
  }

  function beginTurn(st, ev){
    const k = st.active, s = st[k];
    st.turn++;
    s.maxMana = Math.min(10, s.maxMana + 1);
    s.mana = s.maxMana;
    s.heroPowerUsed = false;
    s.board.forEach(m => { m.exhausted = false; m.rushOnly = false; m.attacksLeft = 1; });
    ev.push({ t:'turn', side:k, turn:st.turn });
    drawCard(st, k, ev);
    checkOver(st, ev);
  }

  function endTurn(st){
    const ev = [];
    if(st.over) return ev;
    st.active = other(st.active);
    beginTurn(st, ev);
    return ev;
  }

  /* ---------------- 伤害 / 治疗 ---------------- */
  function damageHero(st, k, amount, ev){
    const s = st[k];
    let rem = amount;
    if(s.armor > 0){ const ab = Math.min(s.armor, rem); s.armor -= ab; rem -= ab; }
    s.hp -= rem;
    ev.push({ t:'dmg', ref:{t:'hero', side:k}, amount, hp:s.hp, armor:s.armor });
    return amount;
  }

  // 返回实际造成的伤害(圣盾抵挡为0)
  function damageMinion(st, ref, amount, ev, srcMinion){
    const m = getMinion(st, ref);
    if(!m || m.dead) return 0;
    if(m.shield){
      m.shield = false;
      ev.push({ t:'shield', ref });
      return 0;
    }
    m.hp -= amount;
    ev.push({ t:'dmg', ref, amount, hp:m.hp });
    if(srcMinion && srcMinion.kw.poison && amount > 0) m.poisoned = true;
    return amount;
  }

  function dealDamage(st, srcSide, ref, amount, ev, srcMinion){
    if(amount <= 0) return;
    let dealt;
    if(ref.t === 'hero') dealt = damageHero(st, ref.side, amount, ev);
    else dealt = damageMinion(st, ref, amount, ev, srcMinion);
    if(dealt > 0 && srcMinion && srcMinion.kw.lifesteal){
      healChar(st, { t:'hero', side:srcSide }, dealt, ev);
    }
  }

  function healChar(st, ref, amount, ev){
    if(ref.t === 'hero'){
      const s = st[ref.side], before = s.hp;
      s.hp = Math.min(s.maxHp, s.hp + amount);
      if(s.hp > before) ev.push({ t:'heal', ref, amount:s.hp - before, hp:s.hp });
    } else {
      const m = getMinion(st, ref);
      if(!m) return;
      const before = m.hp;
      m.hp = Math.min(m.maxHp, m.hp + amount);
      if(m.hp > before) ev.push({ t:'heal', ref, amount:m.hp - before, hp:m.hp });
    }
  }

  /* ---------------- 随从 ---------------- */
  function mkMinion(cardId){
    const def = CARDS[cardId];
    const kw = {};
    (def.keywords || []).forEach(x => kw[x] = true);
    return {
      uid: uid(), id: cardId, name: def.name, icon: def.icon,
      atk: def.atk, hp: def.hp, maxHp: def.hp,
      kw, shield: !!kw.shield,
      exhausted: true, rushOnly: false, attacksLeft: 1,
      poisoned: false, dead: false,
    };
  }

  function summon(st, k, cardId, ev){
    const s = st[k];
    if(s.board.length >= 7) return null;
    const m = mkMinion(cardId);
    if(m.kw.charge) m.exhausted = false;
    else if(m.kw.rush){ m.exhausted = false; m.rushOnly = true; }
    s.board.push(m);
    ev.push({ t:'summon', side:k, uid:m.uid, cardId });
    return m;
  }

  /* ---------------- 死亡结算 (含亡语连锁) ---------------- */
  function processDeaths(st, ev){
    let loop = true;
    while(loop){
      loop = false;
      for(const k of ['p','e']){
        const s = st[k];
        const dying = s.board.filter(m => (m.hp <= 0 || m.poisoned) && !m.dead);
        if(!dying.length) continue;
        loop = true;
        dying.forEach(m => { m.dead = true; ev.push({ t:'die', ref:refOf(k, m) }); });
        s.board = s.board.filter(m => !m.dead);
        for(const m of dying){
          const def = CARDS[m.id];
          if(def.deathrattle) applyEffects(st, k, def.deathrattle.effects, null, m, ev);
        }
      }
    }
  }

  function checkOver(st, ev){
    if(st.over) return;
    const pDead = st.p.hp <= 0, eDead = st.e.hp <= 0;
    if(pDead || eDead){
      st.over = { winner: eDead && !pDead ? 'p' : (pDead && !eDead ? 'e' : st.active) };
      ev.push({ t:'over', winner: st.over.winner });
    }
  }

  /* ---------------- 效果解释器 ---------------- */
  function resolveRefs(st, k, tgt, chosenRef, srcMinion){
    const foe = other(k);
    switch(tgt){
      case 'chosen': return chosenRef ? [chosenRef] : [];
      case 'enemyHero': return [{ t:'hero', side:foe }];
      case 'myHero': return [{ t:'hero', side:k }];
      case 'allEnemyMinions': return st[foe].board.filter(m=>!m.dead).map(m => refOf(foe, m));
      case 'allFriendlyMinions': return st[k].board.filter(m=>!m.dead).map(m => refOf(k, m));
      case 'otherFriendlyMinions':
        return st[k].board.filter(m => !m.dead && (!srcMinion || m.uid !== srcMinion.uid)).map(m => refOf(k, m));
      case 'randomEnemyMinion': {
        const b = st[foe].board.filter(m=>!m.dead);
        return b.length ? [refOf(foe, b[Math.floor(Math.random()*b.length)])] : [];
      }
      case 'randomEnemyChar': {
        const refs = st[foe].board.filter(m=>!m.dead).map(m => refOf(foe, m));
        refs.push({ t:'hero', side:foe });
        return [refs[Math.floor(Math.random()*refs.length)]];
      }
      case 'self': return srcMinion && !srcMinion.dead ? [refOf(k, srcMinion)] : [];
    }
    return [];
  }

  function applyEffects(st, k, effects, chosenRef, srcMinion, ev){
    for(const ef of effects){
      switch(ef.kind){
        case 'damage': {
          const times = ef.times || 1;
          for(let i=0;i<times;i++){
            for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
              ev.push({ t:'fx', ref:r });
              dealDamage(st, k, r, ef.amount, ev, null);
            }
          }
          break;
        }
        case 'heal':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion))
            healChar(st, r, ef.amount, ev);
          break;
        case 'armor':
          st[k].armor += ef.amount;
          ev.push({ t:'armor', side:k, amount:ef.amount, total:st[k].armor });
          break;
        case 'draw':
          for(let i=0;i<ef.count;i++) drawCard(st, k, ev);
          break;
        case 'summon':
          for(let i=0;i<(ef.count||1);i++) summon(st, k, ef.card, ev);
          break;
        case 'buff':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
            const m = getMinion(st, r);
            if(!m) continue;
            m.atk = Math.max(0, m.atk + (ef.atk || 0));
            if(ef.hp){ m.hp += ef.hp; m.maxHp += ef.hp; }
            ev.push({ t:'buff', ref:r, atk:m.atk, hp:m.hp });
          }
          break;
        case 'addKeyword':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
            const m = getMinion(st, r);
            if(!m) continue;
            ef.keys.forEach(key => { m.kw[key] = true; if(key === 'shield') m.shield = true; });
            ev.push({ t:'buff', ref:r, atk:m.atk, hp:m.hp });
          }
          break;
        case 'destroy':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
            const m = getMinion(st, r);
            if(m){ ev.push({ t:'fx', ref:r }); m.hp = 0; }
          }
          break;
        case 'devour': {
          const m = getMinion(st, chosenRef);
          if(m && srcMinion){
            ev.push({ t:'fx', ref:chosenRef });
            m.hp = 0; m.shield = false;
            srcMinion.atk += ef.atk; srcMinion.hp += ef.hp; srcMinion.maxHp += ef.hp;
            ev.push({ t:'buff', ref:refOf(k, srcMinion), atk:srcMinion.atk, hp:srcMinion.hp });
          }
          break;
        }
        case 'transform':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
            const m = getMinion(st, r);
            if(!m) continue;
            const def = CARDS[ef.card];
            m.id = ef.card; m.name = def.name; m.icon = def.icon;
            m.atk = def.atk; m.hp = def.hp; m.maxHp = def.hp;
            m.kw = {}; (def.keywords || []).forEach(x => m.kw[x] = true);
            m.shield = !!m.kw.shield; m.poisoned = false;
            ev.push({ t:'transform', ref:r, cardId:ef.card });
          }
          break;
        case 'setHp':
          for(const r of resolveRefs(st, k, ef.tgt || 'chosen', chosenRef, srcMinion)){
            const m = getMinion(st, r);
            if(!m) continue;
            m.hp = ef.amount; m.maxHp = ef.amount;
            ev.push({ t:'buff', ref:r, atk:m.atk, hp:m.hp });
          }
          break;
        case 'gainMana':
          st[k].mana += ef.amount;
          ev.push({ t:'mana', side:k });
          break;
      }
    }
  }

  /* ---------------- 目标合法性 ---------------- */
  function legalTargets(st, k, targetType){
    const foe = other(k), res = [];
    const addM = side => st[side].board.forEach(m => res.push(refOf(side, m)));
    switch(targetType){
      case 'any': addM('p'); addM('e'); res.push({t:'hero',side:'p'}, {t:'hero',side:'e'}); break;
      case 'anyMinion': addM('p'); addM('e'); break;
      case 'enemyMinion': addM(foe); break;
      case 'friendlyMinion': addM(k); break;
      case 'enemyChar': addM(foe); res.push({t:'hero',side:foe}); break;
    }
    return res;
  }

  /* 出牌前置信息: 是否可出/是否需要选目标/合法目标 */
  function playInfo(st, k, iid){
    const s = st[k];
    const c = s.hand.find(x => x.iid === iid);
    if(!c) return { playable:false, reason:'没有这张牌' };
    if(st.over || st.active !== k) return { playable:false, reason:'不是你的回合' };
    const def = c.def;
    if(def.cost > s.mana) return { playable:false, reason:'法力值不足' };
    if(def.type === 'minion' && s.board.length >= 7) return { playable:false, reason:'随从区已满' };
    let targets = [], mustChoose = false;
    if(def.targetType){
      targets = legalTargets(st, k, def.targetType);
      if(def.type === 'spell'){
        if(!targets.length) return { playable:false, reason:'没有可选目标' };
        mustChoose = true;
      } else {
        mustChoose = targets.length > 0; // 战吼: 有目标就必须选, 无目标则跳过
      }
    }
    return { playable:true, targets, mustChoose, def };
  }

  function playCard(st, k, iid, targetRef){
    const info = playInfo(st, k, iid);
    if(!info.playable) return { err: info.reason };
    if(info.mustChoose && !targetRef) return { err:'need_target' };
    if(targetRef && !info.targets.some(r => sameRef(r, targetRef))) return { err:'非法目标' };

    const s = st[k];
    const idx = s.hand.findIndex(x => x.iid === iid);
    const c = s.hand[idx], def = c.def;
    s.mana -= def.cost;
    s.hand.splice(idx, 1);
    const ev = [{ t:'play', side:k, cardId:def.id, spell:def.type === 'spell' }];

    if(def.type === 'minion'){
      const m = summon(st, k, def.id, ev);
      if(m && def.battlecry) applyEffects(st, k, def.battlecry.effects, targetRef || null, m, ev);
    } else {
      if(def.targetType) ev.push({ t:'fx', ref:targetRef });
      applyEffects(st, k, def.effects, targetRef || null, null, ev);
    }
    processDeaths(st, ev);
    checkOver(st, ev);
    return ev;
  }

  /* ---------------- 攻击 ---------------- */
  function canAttack(m){
    return !m.exhausted && m.attacksLeft > 0 && m.atk > 0;
  }

  function attackTargets(st, k, uidV){
    const m = st[k].board.find(x => x.uid === uidV);
    if(!m || !canAttack(m)) return [];
    const foe = other(k);
    const taunts = st[foe].board.filter(x => x.kw.taunt);
    let refs;
    if(taunts.length) refs = taunts.map(x => refOf(foe, x));
    else {
      refs = st[foe].board.map(x => refOf(foe, x));
      if(!m.rushOnly) refs.push({ t:'hero', side:foe });
    }
    return refs;
  }

  function attack(st, k, uidV, targetRef){
    if(st.over) return { err:'战斗已结束' };
    if(st.active !== k) return { err:'不是你的回合' };
    const m = st[k].board.find(x => x.uid === uidV);
    if(!m) return { err:'随从不存在' };
    if(m.exhausted) return { err:'该随从需要休整一回合' };
    if(m.attacksLeft <= 0) return { err:'该随从本回合已攻击过' };
    if(m.atk <= 0) return { err:'攻击力为0，无法攻击' };
    const legal = attackTargets(st, k, uidV);
    if(!legal.some(r => sameRef(r, targetRef))){
      const foe = other(k);
      if(st[foe].board.some(x => x.kw.taunt)) return { err:'必须先攻击具有【嘲讽】的随从' };
      if(m.rushOnly && targetRef.t === 'hero') return { err:'【突袭】随从本回合无法攻击英雄' };
      return { err:'非法目标' };
    }

    m.attacksLeft--;
    const ev = [{ t:'attack', from:refOf(k, m), to:targetRef }];
    if(targetRef.t === 'hero'){
      const dealt = damageHero(st, targetRef.side, m.atk, ev);
      if(dealt > 0 && m.kw.lifesteal) healChar(st, { t:'hero', side:k }, dealt, ev);
    } else {
      const d = getMinion(st, targetRef);
      if(d){
        const dealt = damageMinion(st, targetRef, m.atk, ev, m);
        if(dealt > 0 && m.kw.lifesteal) healChar(st, { t:'hero', side:k }, dealt, ev);
        if(d.atk > 0){
          const back = damageMinion(st, refOf(k, m), d.atk, ev, d);
          if(back > 0 && d.kw.lifesteal) healChar(st, { t:'hero', side:other(k) }, back, ev);
        }
      }
    }
    processDeaths(st, ev);
    checkOver(st, ev);
    return ev;
  }

  /* ---------------- 英雄技能 ---------------- */
  function powerInfo(st, k){
    const s = st[k], hp = s.heroPower;
    if(!hp) return { usable:false, reason:'没有英雄技能' };
    if(st.over || st.active !== k) return { usable:false, reason:'不是你的回合' };
    if(s.heroPowerUsed) return { usable:false, reason:'本回合已使用过' };
    if(s.mana < hp.cost) return { usable:false, reason:'法力值不足' };
    let targets = [], mustChoose = false;
    if(hp.targetType){
      targets = legalTargets(st, k, hp.targetType);
      if(!targets.length) return { usable:false, reason:'没有可选目标' };
      mustChoose = true;
    }
    return { usable:true, targets, mustChoose };
  }

  function heroPower(st, k, targetRef){
    const info = powerInfo(st, k);
    if(!info.usable) return { err: info.reason };
    if(info.mustChoose && !targetRef) return { err:'need_target' };
    if(targetRef && !info.targets.some(r => sameRef(r, targetRef))) return { err:'非法目标' };
    const s = st[k], hp = s.heroPower;
    s.mana -= hp.cost;
    s.heroPowerUsed = true;
    const ev = [{ t:'hpower', side:k }];
    if(targetRef) ev.push({ t:'fx', ref:targetRef });
    applyEffects(st, k, hp.effects, targetRef || null, null, ev);
    processDeaths(st, ev);
    checkOver(st, ev);
    return ev;
  }

  /* 外部辅助: 祝福等场外效果 */
  function forceDraw(st, k){
    const ev = [];
    drawCard(st, k, ev);
    return ev;
  }
  function addToBoard(st, k, cardId){
    const ev = [];
    summon(st, k, cardId, ev);
    return ev;
  }

  return {
    create, startGame, endTurn, playCard, playInfo, attack, attackTargets,
    heroPower, powerInfo, legalTargets, canAttack, sameRef, getMinion, refOf,
    forceDraw, addToBoard, other,
  };
})();
