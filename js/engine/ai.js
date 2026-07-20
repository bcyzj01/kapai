'use strict';
/* ============================================================
 * 月圆传说 · 敌方 AI
 * 每次 nextAction 返回一个动作, 由界面逐个执行(便于播放动画):
 *   {type:'play', iid, target?} | {type:'attack', uid, target}
 *   | {type:'power', target?} | {type:'end'}
 * ============================================================ */

const AI = (() => {

  function minionOf(st, ref){ return Battle.getMinion(st, ref); }

  function sideRefs(targets, side, minionOnly){
    return targets.filter(r => r.side === side && (!minionOnly || r.t === 'minion'));
  }

  function maxBy(arr, fn){
    let best = null, bv = -Infinity;
    for(const x of arr){ const v = fn(x); if(v > bv){ bv = v; best = x; } }
    return best;
  }
  function minBy(arr, fn){ return maxBy(arr, x => -fn(x)); }

  /* 为"选择目标"型效果挑目标, 返回 {bonus, target} */
  function pickChosenTarget(st, k, ef, targets){
    const foe = Battle.other(k);
    const foeHero = targets.find(r => r.t === 'hero' && r.side === foe);
    const foeMinions = sideRefs(targets, foe, true);
    const myMinions = sideRefs(targets, k, true);

    switch(ef.kind){
      case 'damage': {
        const killable = foeMinions.filter(r => { const m = minionOf(st, r); return m && !m.shield && m.hp <= ef.amount; });
        if(killable.length){ const t = maxBy(killable, r => minionOf(st, r).atk); return { bonus: 22 + minionOf(st, t).atk * 2, target: t }; }
        if(st[foe].hp + st[foe].armor <= ef.amount && foeHero) return { bonus: 200, target: foeHero };
        if(foeMinions.length && ef.amount >= 3){ const t = maxBy(foeMinions, r => minionOf(st, r).atk); return { bonus: 8, target: t }; }
        if(foeHero) return { bonus: ef.amount >= 4 ? 7 : 3, target: foeHero };
        if(foeMinions.length) return { bonus: 4, target: foeMinions[0] };
        break;
      }
      case 'buff': {
        if((ef.atk || 0) < 0){ // 减益: 丢给对面攻击最高的随从
          const t = maxBy(foeMinions.filter(r => minionOf(st, r).atk >= 2), r => minionOf(st, r).atk);
          if(t) return { bonus: 10 + minionOf(st, t).atk, target: t };
          break;
        }
        if(myMinions.length){ const t = maxBy(myMinions, r => minionOf(st, r).atk); return { bonus: 7, target: t }; }
        break;
      }
      case 'addKeyword': {
        if(myMinions.length){ const t = maxBy(myMinions, r => minionOf(st, r).atk); return { bonus: 8, target: t }; }
        break;
      }
      case 'heal': {
        const hurt = myMinions.filter(r => { const m = minionOf(st, r); return m.hp < m.maxHp; });
        if(hurt.length) return { bonus: 6, target: hurt[0] };
        break;
      }
      case 'transform': {
        const big = foeMinions.filter(r => { const m = minionOf(st, r); return m.atk >= 4 || m.hp >= 5; });
        if(big.length){ const t = maxBy(big, r => minionOf(st, r).atk); return { bonus: 24, target: t }; }
        if(foeMinions.length) return { bonus: 5, target: maxBy(foeMinions, r => minionOf(st, r).atk) };
        break;
      }
      case 'setHp': {
        const fat = foeMinions.filter(r => minionOf(st, r).hp >= 4);
        if(fat.length) return { bonus: 18, target: maxBy(fat, r => minionOf(st, r).hp) };
        if(foeMinions.length) return { bonus: 2, target: foeMinions[0] };
        break;
      }
      case 'destroy':
      case 'devour': {
        if(foeMinions.length){ const t = maxBy(foeMinions, r => minionOf(st, r).atk + minionOf(st, r).hp); return { bonus: 20 + minionOf(st, t).atk, target: t }; }
        break;
      }
    }
    // 兜底: 必须选目标时随便选一个(优先敌方)
    const any = foeMinions[0] || foeHero || targets[0];
    return { bonus: 0, target: any || null };
  }

  /* 给一张手牌打分 */
  function scoreCard(st, k, card, info){
    const def = card.def;
    const foe = Battle.other(k);
    const myBoard = st[k].board, foeBoard = st[foe].board;
    let score = 0, target = null;

    if(def.type === 'minion'){
      score = 10 + def.cost * 3;
      if(def.battlecry && info.mustChoose && info.targets.length){
        const efc = def.battlecry.effects.find(e => (e.tgt || 'chosen') === 'chosen');
        if(efc){ const pick = pickChosenTarget(st, k, efc, info.targets); score += pick.bonus; target = pick.target; }
      }
      return { score, target };
    }

    // 法术: 逐个效果累加
    for(const ef of def.effects){
      const tgt = ef.tgt || 'chosen';
      if(tgt === 'chosen'){
        const pick = pickChosenTarget(st, k, ef, info.targets);
        if(pick.target){ score += pick.bonus; if(!target) target = pick.target; }
        else score -= 8;
        continue;
      }
      switch(ef.kind){
        case 'damage':
          if(tgt === 'allEnemyMinions') score += foeBoard.length ? foeBoard.length * 7 - 4 : -12;
          else if(tgt === 'enemyHero') score += 6 + (st[foe].hp + st[foe].armor <= ef.amount ? 200 : (st[foe].hp <= 10 ? 8 : 0));
          else if(tgt === 'randomEnemyChar') score += 5 + (foeBoard.length ? 3 : 2);
          break;
        case 'heal': {
          const hurt = st[k].maxHp - st[k].hp;
          score += hurt >= ef.amount ? 13 : (hurt >= ef.amount / 2 ? 6 : -6);
          break;
        }
        case 'armor': score += 6; break;
        case 'draw': score += st[k].hand.length < 8 ? 9 : -5; break;
        case 'summon': score += (myBoard.length + (ef.count || 1) <= 7) ? 10 + (ef.count || 1) * 4 : -6; break;
        case 'buff':
          if(tgt === 'allFriendlyMinions') score += myBoard.length ? myBoard.length * 5 - 3 : -10;
          break;
        case 'gainMana': score += 1; break;
      }
    }
    return { score, target };
  }

  function nextAction(st){
    const k = st.active;
    if(st.over) return null;
    const s = st[k], foe = Battle.other(k), f = st[foe];

    /* 1. 斩杀检查: 场面直接打脸致死 */
    const ready = s.board.filter(m => Battle.canAttack(m));
    const faceReady = ready.filter(m => !m.rushOnly);
    const foeTaunts = f.board.filter(m => m.kw.taunt);
    if(!foeTaunts.length && faceReady.length){
      const faceDmg = faceReady.reduce((a, m) => a + m.atk, 0);
      if(faceDmg >= f.hp + f.armor){
        return { type:'attack', uid: faceReady[0].uid, target:{ t:'hero', side:foe } };
      }
    }

    /* 2. 出一张性价比最高的牌 */
    let bestPlay = null;
    for(const c of s.hand){
      const info = Battle.playInfo(st, k, c.iid);
      if(!info.playable) continue;
      const { score, target } = scoreCard(st, k, c, info);
      if(info.mustChoose && !target) continue;
      if(score > 0 && (!bestPlay || score > bestPlay.score)){
        bestPlay = { type:'play', iid:c.iid, target, score };
      }
    }
    if(bestPlay) return { type:'play', iid:bestPlay.iid, target:bestPlay.target };

    /* 3. 英雄技能(攻击前, 让增益/清场先生效) */
    const pinfo = Battle.powerInfo(st, k);
    if(pinfo.usable){
      const hp = s.heroPower;
      const kind = hp.effects[0] && hp.effects[0].kind;
      let use = false, target = null;
      if(kind === 'damage'){
        if(hp.targetType){ const pick = pickChosenTarget(st, k, hp.effects[0], pinfo.targets); target = pick.target; use = !!target; }
        else use = true;
      } else if(kind === 'heal') use = (s.maxHp - s.hp) >= 3;
      else if(kind === 'armor') use = true;
      else if(kind === 'summon') use = s.board.length < 7;
      else if(kind === 'buff') use = s.board.length >= 1;
      else use = true;
      if(use) return { type:'power', target };
    }

    /* 4. 随从攻击(逐个) */
    const attackers = s.board.filter(m => Battle.canAttack(m) && !(m.rushOnly && !f.board.length));
    if(attackers.length){
      const m = attackers[0];
      const targets = Battle.attackTargets(st, k, m.uid);
      const minionRefs = targets.filter(r => r.t === 'minion');
      const heroRef = targets.find(r => r.t === 'hero');
      const kills = minionRefs.filter(r => { const d = minionOf(st, r); return !d.shield && d.hp <= m.atk; });
      const killsSafe = kills.filter(r => minionOf(st, r).atk < m.hp || m.shield);
      let target = null;
      if(killsSafe.length) target = maxBy(killsSafe, r => minionOf(st, r).atk);
      else if(!heroRef && minionRefs.length){ // 有嘲讽或突袭限制: 必须打随从
        target = kills.length ? maxBy(kills, r => minionOf(st, r).atk) : minBy(minionRefs, r => minionOf(st, r).hp);
      }
      else if(kills.length && minionOf(st, kills[0]) && maxBy(kills, r => minionOf(st, r).atk) &&
              minionOf(st, maxBy(kills, r => minionOf(st, r).atk)).atk >= 4){
        target = maxBy(kills, r => minionOf(st, r).atk); // 换掉大威胁
      }
      else if(heroRef) target = heroRef;
      else if(minionRefs.length) target = minBy(minionRefs, r => minionOf(st, r).hp);
      if(target) return { type:'attack', uid:m.uid, target };
    }

    return { type:'end' };
  }

  return { nextAction };
})();
