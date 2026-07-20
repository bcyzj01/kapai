'use strict';
/* 引擎逻辑测试: node test/engine-test.js
 * 1) 数据完整性  2) 规则单测  3) AI互搏模糊测试 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = [
  'js/data/cards.js', 'js/data/heroes.js', 'js/data/enemies.js', 'js/data/events.js',
  'js/engine/battle.js', 'js/engine/ai.js',
];
const code = FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
const ctx = { console, Math, JSON };
vm.createContext(ctx);
vm.runInContext(code, ctx);
const G = vm.runInContext('({ CARDS, CLASSES, ENEMIES, EVENTS, BLESSINGS, Battle, AI, collectibleCards })', ctx);
const { CARDS, CLASSES, ENEMIES, Battle, AI } = G;

let pass = 0, fail = 0;
function ok(cond, msg){
  if(cond){ pass++; }
  else { fail++; console.error('  ✗ FAIL:', msg); }
}

/* ---------- 1. 数据完整性 ---------- */
console.log('== 数据完整性 ==');
const allDeckIds = [];
Object.values(CLASSES).forEach(c => allDeckIds.push(...c.starterDeck, ...c.versusDeck));
for(const ch of [1,2,3]){
  ENEMIES.normal[ch].forEach(e => allDeckIds.push(...e.deck));
  ENEMIES.elite[ch].forEach(e => allDeckIds.push(...e.deck));
  allDeckIds.push(...ENEMIES.boss[ch].deck);
}
allDeckIds.forEach(id => ok(CARDS[id], `卡组引用了不存在的卡: ${id}`));

Object.values(CARDS).forEach(c => {
  const effs = [
    ...(c.effects || []),
    ...((c.battlecry && c.battlecry.effects) || []),
    ...((c.deathrattle && c.deathrattle.effects) || []),
  ];
  effs.forEach(ef => {
    if(ef.kind === 'summon' || ef.kind === 'transform')
      ok(CARDS[ef.card], `${c.id} 引用了不存在的衍生卡: ${ef.card}`);
  });
  if(c.type === 'minion') ok(Number.isInteger(c.atk) && Number.isInteger(c.hp), `${c.id} 缺少攻击/生命`);
});
Object.values(CLASSES).forEach(c => {
  ok(c.versusDeck.length === 30, `${c.id} 对战卡组应为30张, 实际 ${c.versusDeck.length}`);
  ok(c.starterDeck.length === 12, `${c.id} 初始卡组应为12张, 实际 ${c.starterDeck.length}`);
});

/* ---------- 2. 规则单测 ---------- */
console.log('== 战斗规则 ==');
function mkTest(pDeck, eDeck){
  const st = Battle.create({
    player: { name:'P', icon:'🧣', cls:'knight', hp:30, deck:pDeck, heroPower:CLASSES.knight.power },
    enemy:  { name:'E', icon:'🐺', cls:'enemy', hp:30, deck:eDeck },
    first: 'p',
  });
  return st;
}

// 出牌与法力
{
  const st = mkTest(['squire','squire','squire','squire','squire'], ['squire','squire','squire','squire']);
  Battle.startGame(st, { noCoin:true });
  ok(st.p.mana === 1 && st.p.maxMana === 1, '首回合应有1法力');
  const c = st.p.hand[0];
  const ev = Battle.playCard(st, 'p', c.iid, null);
  ok(!ev.err, '1费随从应可打出: ' + (ev.err || ''));
  ok(st.p.board.length === 1 && st.p.mana === 0, '出牌后随从上场且法力扣除');
  ok(st.p.board[0].exhausted, '普通随从上场时应处于休整状态');
  const atk = Battle.attack(st, 'p', st.p.board[0].uid, { t:'hero', side:'e' });
  ok(atk.err, '休整中的随从不能攻击');
}

// 冲锋 / 攻击 / 斩杀
{
  const st = mkTest(['wolf_pup','wolf_pup','wolf_pup','wolf_pup','wolf_pup'], ['squire','squire','squire','squire']);
  Battle.startGame(st, { noCoin:true });
  const c = st.p.hand[0];
  Battle.playCard(st, 'p', c.iid, null);
  const m = st.p.board[0];
  ok(!m.exhausted, '冲锋随从上场即可攻击');
  st.e.hp = 1;
  const ev = Battle.attack(st, 'p', m.uid, { t:'hero', side:'e' });
  ok(!ev.err, '冲锋随从可直接攻击英雄');
  ok(st.over && st.over.winner === 'p', '敌方血量归零应判定胜利');
}

// 嘲讽拦截
{
  const st = mkTest(['wolf_pup','wolf_pup','wolf_pup','wolf_pup'], ['squire','squire','squire','squire']);
  Battle.startGame(st, { noCoin:true });
  Battle.playCard(st, 'p', st.p.hand[0].iid, null);
  // 手动给敌方上一个嘲讽
  Battle.addToBoard(st, 'e', 'scarecrow');
  const m = st.p.board[0];
  const ev = Battle.attack(st, 'p', m.uid, { t:'hero', side:'e' });
  ok(ev.err, '有嘲讽时不能攻击英雄');
  const taunt = st.e.board[0];
  const ev2 = Battle.attack(st, 'p', m.uid, { t:'minion', side:'e', uid:taunt.uid });
  ok(!ev2.err, '攻击嘲讽随从应合法');
}

// 亡语抽牌 + 圣盾
{
  const st = mkTest(['firefly','squire','squire','squire','squire','squire'], ['squire','squire','squire','squire']);
  Battle.startGame(st, { noCoin:true });
  const fireflyInHand = st.p.hand.find(c => c.id === 'firefly');
  if(fireflyInHand){
    st.p.mana = 10;
    Battle.playCard(st, 'p', fireflyInHand.iid, null);
    const handBefore = st.p.hand.length;
    const fly = st.p.board.find(m => m.id === 'firefly');
    fly.hp = 0;
    // 触发死亡结算: 借用一次攻击流程之外的引擎调用
    const ev = [];
    vm.runInContext('null', ctx); // noop
    // 直接用一个0伤害攻击触发不了, 改用敌方AOE: 手动调用 processDeaths 不可见, 用 addToBoard 后模拟
    // 简化: 通过 Battle.playCard 触发死亡结算 — 打一张牌即可
    st.p.mana = 10;
    const c2 = st.p.hand.find(x => x.id === 'squire');
    if(c2) Battle.playCard(st, 'p', c2.iid, null);
    ok(!st.p.board.find(m => m.id === 'firefly'), '生命归零的随从应被移除');
    ok(st.p.hand.length >= handBefore, '萤火精亡语应抽一张牌');
  } else ok(true, 'skip firefly');
}

// 圣盾吸收一次伤害
{
  const st = mkTest(['squire','squire','squire','squire'], ['squire','squire','squire','squire']);
  Battle.startGame(st, { noCoin:true });
  Battle.addToBoard(st, 'p', 'banshee');   // 2/2 圣盾
  Battle.addToBoard(st, 'e', 'squire');    // 2/1
  st.p.board.forEach(m => { m.exhausted = false; m.attacksLeft = 1; });
  const b = st.p.board.find(m => m.id === 'banshee');
  const sq = st.e.board[0];
  const ev = Battle.attack(st, 'p', b.uid, { t:'minion', side:'e', uid:sq.uid });
  ok(!ev.err, '圣盾随从攻击合法');
  ok(!b.shield, '圣盾应被击破');
  ok(b.hp === 2, '圣盾抵挡后生命不减');
  ok(!st.e.board.find(m => m.uid === sq.uid), '2攻应击杀2/1');
}

// 疲劳
{
  const st = mkTest(['squire'], ['squire']);
  Battle.startGame(st, { noCoin:true }); // 先手抽3: 牌库1张 → 抽1真牌 + 2疲劳? 实际: 抽3时第2,3次疲劳1+2
  ok(st.p.fatigue >= 2, '空牌库抽牌应累积疲劳');
  ok(st.p.hp < 30, '疲劳应造成伤害');
}

/* ---------- 3. AI 互搏模糊测试 ---------- */
console.log('== AI互搏模糊测试 ==');
let illegal = 0, unfinished = 0, errors = 0;
const clsIds = Object.keys(CLASSES);
const N = 240;
for(let i = 0; i < N; i++){
  try {
    let cfgP, cfgE;
    const mode = i % 3;
    if(mode === 0){ // 对战卡组互搏
      const a = clsIds[i % 3], b = clsIds[(i + 1) % 3];
      cfgP = { name:'P', icon:'x', cls:a, hp:30, deck:CLASSES[a].versusDeck.slice(), heroPower:CLASSES[a].power };
      cfgE = { name:'E', icon:'x', cls:b, hp:30, deck:CLASSES[b].versusDeck.slice(), heroPower:CLASSES[b].power };
    } else { // 冒险: 玩家初始卡组 vs 各章敌人
      const a = clsIds[i % 3];
      const ch = (i % 3) + 1;
      const pool = [...ENEMIES.normal[ch], ...ENEMIES.elite[ch], ENEMIES.boss[ch]];
      const e = pool[i % pool.length];
      cfgP = { name:'P', icon:'x', cls:a, hp:35, deck:CLASSES[a].starterDeck.slice(), heroPower:CLASSES[a].power };
      cfgE = { name:e.name, icon:'x', cls:'enemy', hp:e.hp, deck:e.deck.slice(), heroPower:e.power || null };
    }
    const st = Battle.create({ player:cfgP, enemy:cfgE, first: i % 2 ? 'p' : 'e' });
    Battle.startGame(st, { noCoin: mode !== 0 });
    let guard = 0;
    while(!st.over && guard++ < 800){
      const a = AI.nextAction(st);
      if(!a){ break; }
      let ev;
      if(a.type === 'end') ev = Battle.endTurn(st);
      else if(a.type === 'play') ev = Battle.playCard(st, st.active, a.iid, a.target || null);
      else if(a.type === 'attack') ev = Battle.attack(st, st.active, a.uid, a.target);
      else if(a.type === 'power') ev = Battle.heroPower(st, st.active, a.target || null);
      if(ev && ev.err){ illegal++; ev = Battle.endTurn(st); }
    }
    if(!st.over) unfinished++;
  } catch(e){
    errors++;
    if(errors <= 3) console.error('  ✗ 异常:', e.message, e.stack.split('\n')[1]);
  }
}
ok(errors === 0, `AI互搏出现 ${errors} 次异常`);
ok(unfinished === 0, `AI互搏有 ${unfinished} 局未在800步内结束`);
ok(illegal < N * 0.5, `AI非法动作过多: ${illegal}`);
console.log(`  ${N}局互搏: 异常${errors} 未结束${unfinished} 非法动作${illegal}`);

console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
process.exit(fail ? 1 : 0);
