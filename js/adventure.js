'use strict';
/* ============================================================
 * 月圆传说 · 闯关模式 (月圆之夜式推门冒险)
 * 每章 8 扇门 + 章末BOSS; 战斗/精英/奇遇/商店/篝火
 * 进度自动存档到 localStorage
 * ============================================================ */

const Adventure = (() => {
  const SAVE_KEY = 'yueyuan_run_v1';
  const STEPS = 8;
  let run = null;

  const $ = id => document.getElementById(id);
  const rand = n => Math.floor(Math.random() * n);
  const pickOne = arr => arr[rand(arr.length)];

  /* ---------------- 存档 ---------------- */
  function save(){
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(run)); } catch(e){}
  }
  function clearSave(){
    try { localStorage.removeItem(SAVE_KEY); } catch(e){}
  }
  function hasSave(){
    try { return !!localStorage.getItem(SAVE_KEY); } catch(e){ return false; }
  }
  function load(){
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if(!raw) return null;
      const r = JSON.parse(raw);
      if(!r || !CLASSES[r.cls]) return null;
      return r;
    } catch(e){ return null; }
  }

  /* ---------------- 事件 helpers ---------------- */
  const H = {
    heal: n => { run.hp = Math.min(run.maxHp, run.hp + n); },
    addMaxHp: n => { run.maxHp += n; run.hp = Math.min(run.maxHp, run.hp + n); },
    damage: n => { run.hp = Math.max(1, run.hp - n); },
    gold: n => { run.gold = Math.max(0, run.gold + n); },
    addCard: id => { run.deck.push(id); },
    randomCardId(opts = {}){
      const order = ['common','rare','epic','legendary'];
      const min = order.indexOf(opts.minRarity || 'common');
      const pool = collectibleCards(run.cls).filter(c => order.indexOf(c.rarity) >= min);
      return pickOne(pool).id;
    },
    grantRandomBlessing(){
      const avail = Object.keys(BLESSINGS).filter(id => !run.blessings.includes(id));
      if(!avail.length){ run.gold += 30; return null; }
      const id = pickOne(avail);
      grantBlessing(id);
      return BLESSINGS[id].name;
    },
  };

  function grantBlessing(id){
    if(run.blessings.includes(id)) return;
    run.blessings.push(id);
    if(id === 'bless_cape'){ run.maxHp += 10; run.hp = Math.min(run.maxHp, run.hp + 10); }
  }

  /* ---------------- 开始 / 继续 ---------------- */
  function newRun(clsId){
    const cls = CLASSES[clsId];
    run = {
      cls: clsId, hp: 35, maxHp: 35, gold: 30,
      deck: cls.starterDeck.slice(),
      blessings: [], chapter: 1, step: 0, kills: 0,
      usedEvents: [], seenShop: false, seenRest: false,
      lastEnemy: null, doors: null, pending: null,
    };
    save();
    enter(true);
  }

  function continueRun(){
    run = load();
    if(!run){ FX.toast('没有找到冒险存档'); App.show('screen-menu'); return; }
    enter(false);
  }

  function enter(isNew){
    App.show('screen-adventure');
    renderTopbar();
    if(isNew || (run.step === 0 && !run.doors && !run.pending)){
      const ch = CHAPTERS[run.chapter - 1];
      FX.toast(`${ch.icon} 第${['一','二','三'][run.chapter-1]}章 · ${ch.name} —— ${ch.sub}`, 3000);
    }
    if(run.pending){
      if(run.pending.type === 'shop') renderShop();
      else if(run.pending.type === 'event') renderEvent();
      else if(run.pending.type === 'rest') renderRest();
      else { run.pending = null; renderDoors(); }
    } else {
      renderDoors();
    }
  }

  /* ---------------- 顶栏 ---------------- */
  function renderTopbar(){
    const ch = CHAPTERS[run.chapter - 1];
    const dots = [];
    for(let i = 0; i <= STEPS; i++){
      const cls = i < run.step ? 'done' : (i === run.step ? 'now' : '');
      dots.push(`<span class="prog-dot ${cls} ${i === STEPS ? 'boss' : ''}">${i === STEPS ? '👑' : ''}</span>`);
    }
    const bless = run.blessings.map(id =>
      `<span class="bless-icon" title="${BLESSINGS[id].name}：${BLESSINGS[id].desc}">${BLESSINGS[id].icon}</span>`).join('');
    $('adv-topbar').innerHTML = `
      <div class="topbar-left">
        <span class="topbar-stat hp">❤️ ${run.hp}/${run.maxHp}</span>
        <span class="topbar-stat gold">💰 ${run.gold}</span>
        <button class="btn btn-ghost btn-sm" id="deck-btn">🃏 牌库 ${run.deck.length}</button>
        <span class="topbar-bless">${bless}</span>
      </div>
      <div class="topbar-right">
        <span class="topbar-chapter">${ch.icon} 第${['一','二','三'][run.chapter-1]}章 · ${ch.name}</span>
        <span class="topbar-prog">${dots.join('')}</span>
        <button class="btn btn-ghost btn-sm" id="quit-btn">🚪 主菜单</button>
      </div>
    `;
    $('deck-btn').onclick = () => openDeck({ title:'我的牌库' });
    $('quit-btn').onclick = () => {
      save();
      App.show('screen-menu');
      App.refreshMenu();
    };
  }

  /* ---------------- 推门 ---------------- */
  const DOOR_META = {
    battle: { icon:'⚔️', name:'战斗' },
    elite:  { icon:'💀', name:'精英战' },
    event:  { icon:'❓', name:'奇遇' },
    shop:   { icon:'🛒', name:'集市' },
    rest:   { icon:'🏕️', name:'篝火' },
    boss:   { icon:'👑', name:'首领之门' },
  };

  function genDoors(){
    if(run.step >= STEPS){
      return [{ type:'boss' }];
    }
    const doors = [];
    const usedEnemies = [];
    const pickEnemy = () => {
      const pool = ENEMIES.normal[run.chapter].filter(e => e.id !== run.lastEnemy && !usedEnemies.includes(e.id));
      const e = pool.length ? pickOne(pool) : pickOne(ENEMIES.normal[run.chapter]);
      usedEnemies.push(e.id);
      return e.id;
    };

    if(run.step === 0){
      doors.push({ type:'battle', enemy: pickEnemy() });
      doors.push({ type:'battle', enemy: pickEnemy() });
      return doors;
    }

    const types = [];
    // 保底: 快到章末还没见过商店/篝火, 强制给一扇
    if(run.step >= 5 && !run.seenShop) types.push('shop');
    if(run.step === 7 && !run.seenRest) types.push('rest');

    while(types.length < 3){
      const roll = Math.random();
      let t;
      if(roll < 0.42) t = 'battle';
      else if(roll < 0.62) t = 'event';
      else if(roll < 0.74) t = run.step >= 3 ? 'elite' : 'battle';
      else if(roll < 0.87) t = 'shop';
      else t = 'rest';
      // 非战斗类型每步最多一扇
      if(t !== 'battle' && types.includes(t)) continue;
      if(t === 'elite' && types.includes('elite')) continue;
      types.push(t);
    }
    for(const t of types.slice(0, 3)){
      if(t === 'battle') doors.push({ type:'battle', enemy: pickEnemy() });
      else doors.push({ type:t });
    }
    return doors;
  }

  function renderDoors(){
    if(!run.doors) { run.doors = genDoors(); save(); }
    renderTopbar();
    const wrap = $('adv-content');
    const doorsHtml = run.doors.map((d, i) => {
      const meta = DOOR_META[d.type];
      let detail = '';
      if(d.type === 'battle'){
        const e = ENEMIES.normal[run.chapter].find(x => x.id === d.enemy);
        detail = `<div class="door-detail">${e.icon} ${e.name}<br><span class="door-hp">❤️ ${e.hp}</span></div>`;
      } else if(d.type === 'elite'){
        const e = ENEMIES.elite[run.chapter][0];
        detail = `<div class="door-detail">${e.icon} ${e.name}<br><span class="door-hp">❤️ ${e.hp}</span> <span class="door-tip">奖励祝福</span></div>`;
      } else if(d.type === 'boss'){
        const e = ENEMIES.boss[run.chapter];
        detail = `<div class="door-detail">${e.icon} ${e.name}<br><span class="door-hp">❤️ ${e.hp}</span></div>`;
      } else if(d.type === 'event'){
        detail = `<div class="door-detail">未知的相遇…</div>`;
      } else if(d.type === 'shop'){
        detail = `<div class="door-detail">购买卡牌与补给</div>`;
      } else if(d.type === 'rest'){
        detail = `<div class="door-detail">恢复生命或整理牌库</div>`;
      }
      return `
        <div class="door ${d.type === 'boss' ? 'boss' : ''} ${d.type === 'elite' ? 'elite' : ''}" data-i="${i}">
          <div class="door-arch"></div>
          <div class="door-icon">${meta.icon}</div>
          <div class="door-type">${meta.name}</div>
          ${detail}
        </div>`;
    }).join('');
    wrap.innerHTML = `
      <div class="adv-title">${run.step >= STEPS ? '最后一扇门在月光下低语…' : '月光下浮现出几扇门，选择一扇推开——'}</div>
      <div class="doors">${doorsHtml}</div>
    `;
    wrap.querySelectorAll('.door').forEach(el => {
      el.addEventListener('click', () => chooseDoor(run.doors[+el.dataset.i]));
    });
  }

  function chooseDoor(door){
    if(door.type === 'battle'){
      const e = ENEMIES.normal[run.chapter].find(x => x.id === door.enemy);
      run.lastEnemy = e.id;
      save();
      startBattle(e, 'battle');
    } else if(door.type === 'elite'){
      startBattle(ENEMIES.elite[run.chapter][0], 'elite');
    } else if(door.type === 'boss'){
      startBattle(ENEMIES.boss[run.chapter], 'boss');
    } else if(door.type === 'shop'){
      run.seenShop = true;
      run.pending = {
        type:'shop',
        stock: genShopStock(),
        bought: [false, false, false, false],
        breadUsed: false, removeUsed: false,
      };
      save();
      renderShop();
    } else if(door.type === 'rest'){
      run.seenRest = true;
      run.pending = { type:'rest', done:false };
      save();
      renderRest();
    } else if(door.type === 'event'){
      let pool = EVENTS.filter(e => !run.usedEvents.includes(e.id));
      if(!pool.length){ run.usedEvents = []; pool = EVENTS.slice(); }
      const evd = pickOne(pool);
      run.usedEvents.push(evd.id);
      run.pending = { type:'event', id: evd.id, resolvedText: null };
      save();
      renderEvent();
    }
  }

  function nodeDone(){
    run.pending = null;
    run.doors = null;
    run.step++;
    save();
    renderDoors();
  }

  /* ---------------- 战斗 ---------------- */
  function startBattle(enemyDef, kind){
    const cls = CLASSES[run.cls];
    BattleScreen.start({
      player: {
        name: cls.heroName, icon: cls.icon, cls: run.cls,
        hp: run.hp, maxHp: run.maxHp,
        deck: run.deck.slice(), heroPower: cls.power,
      },
      enemy: {
        name: enemyDef.name, icon: enemyDef.icon, cls:'enemy',
        hp: enemyDef.hp, deck: enemyDef.deck.slice(),
        heroPower: enemyDef.power || null,
      },
      first: 'p', noCoin: true,
      introLine: enemyDef.line || null,
      onSetup(st){
        if(run.blessings.includes('bless_moon')) st.p.armor += 3;
        if(run.blessings.includes('bless_wolf')) Battle.addToBoard(st, 'p', 'wolf_cub');
      },
      afterStart(st){
        return run.blessings.includes('bless_eye') ? Battle.forceDraw(st, 'p') : [];
      },
      onEnd(win){
        if(!win){ gameOver(enemyDef); return; }
        const st = BattleScreen.getState();
        run.hp = Math.max(1, st.p.hp);
        run.kills++;
        let heal = 4;
        if(run.blessings.includes('bless_potion')) heal += 6;
        H.heal(heal);
        let gold;
        if(kind === 'boss') gold = 60;
        else if(kind === 'elite') gold = 35 + rand(11);
        else gold = 15 + rand(11) + (run.chapter - 1) * 4;
        if(run.blessings.includes('bless_coin')) gold += 10;
        H.gold(gold);
        save();
        showReward(kind, gold, heal, enemyDef);
      },
    });
  }

  /* ---------------- 战斗奖励 ---------------- */
  function rollRarity(kind){
    const ch = run.chapter;
    const tables = {
      1: [['common',.68],['rare',.27],['epic',.05]],
      2: [['common',.48],['rare',.36],['epic',.13],['legendary',.03]],
      3: [['common',.32],['rare',.40],['epic',.21],['legendary',.07]],
    };
    let table = tables[ch];
    if(kind === 'elite' || kind === 'boss') table = table.filter(([r]) => r !== 'common');
    const total = table.reduce((a,[,w]) => a + w, 0);
    let roll = Math.random() * total;
    for(const [r, w] of table){ roll -= w; if(roll <= 0) return r; }
    return table[table.length-1][0];
  }

  function rewardCardIds(kind){
    const pool = collectibleCards(run.cls);
    const ids = [];
    let guard = 0;
    while(ids.length < 3 && guard++ < 60){
      const rar = rollRarity(kind);
      const sub = pool.filter(c => c.rarity === rar && !ids.includes(c.id));
      if(!sub.length) continue;
      // 60% 概率偏向职业卡
      const clsSub = sub.filter(c => c.cls === run.cls);
      const c = (clsSub.length && Math.random() < 0.6) ? pickOne(clsSub) : pickOne(sub);
      ids.push(c.id);
    }
    while(ids.length < 3){
      const c = pickOne(pool);
      if(!ids.includes(c.id)) ids.push(c.id);
    }
    return ids;
  }

  function showReward(kind, gold, healed, enemyDef){
    App.show('screen-adventure');
    renderTopbar();
    const wrap = $('adv-content');
    const cardIds = rewardCardIds(kind);
    const isBossWin = kind === 'boss';
    const chapterDone = isBossWin;
    const lastChapter = run.chapter === 3;

    let blessHtml = '';
    let blessOptions = [];
    if(kind === 'elite'){
      blessOptions = Object.keys(BLESSINGS).filter(id => !run.blessings.includes(id));
      blessOptions = blessOptions.sort(() => Math.random() - 0.5).slice(0, 2);
      if(blessOptions.length){
        blessHtml = `
          <div class="reward-sec-title">选择一个祝福</div>
          <div class="bless-choice">
            ${blessOptions.map(id => `
              <div class="bless-opt" data-bless="${id}">
                <div class="bless-opt-icon">${BLESSINGS[id].icon}</div>
                <div class="bless-opt-name">${BLESSINGS[id].name}</div>
                <div class="bless-opt-desc">${BLESSINGS[id].desc}</div>
              </div>`).join('')}
          </div>`;
      }
    }

    wrap.innerHTML = `
      <div class="panel reward-panel">
        <div class="panel-title">${isBossWin ? `👑 击败 ${enemyDef.name}！` : '✨ 战斗胜利'}</div>
        <div class="reward-gold">获得 <b>💰 ${gold}</b> 金币 · 回复 <b>❤️ ${healed}</b> 生命</div>
        ${chapterDone && !lastChapter ? `<div class="reward-chapter">第${['一','二','三'][run.chapter-1]}章完结！短暂休整后(回复15生命)，前往下一章…</div>` : ''}
        ${blessHtml}
        <div class="reward-sec-title">选择一张卡牌加入牌库</div>
        <div class="reward-cards"></div>
        <div class="reward-actions">
          <button class="btn btn-primary" id="reward-continue">继续前进</button>
        </div>
      </div>
    `;

    const cardsWrap = wrap.querySelector('.reward-cards');
    let cardPicked = false;
    cardIds.forEach(id => {
      const el = R.cardEl(id);
      el.addEventListener('click', () => {
        if(cardPicked) return;
        cardPicked = true;
        run.deck.push(id);
        el.classList.add('picked');
        cardsWrap.querySelectorAll('.card').forEach(c => { if(c !== el) c.classList.add('dimmed'); });
        FX.toast(`「${CARDS[id].name}」已加入牌库`);
        save();
        renderTopbar();
      });
      cardsWrap.appendChild(el);
    });

    let blessPicked = false;
    wrap.querySelectorAll('.bless-opt').forEach(el => {
      el.addEventListener('click', () => {
        if(blessPicked) return;
        blessPicked = true;
        grantBlessing(el.dataset.bless);
        el.classList.add('picked');
        wrap.querySelectorAll('.bless-opt').forEach(o => { if(o !== el) o.classList.add('dimmed'); });
        FX.toast(`获得祝福「${BLESSINGS[el.dataset.bless].name}」`);
        save();
        renderTopbar();
      });
    });

    $('reward-continue').addEventListener('click', () => {
      if(isBossWin){
        if(lastChapter){ runVictory(); return; }
        run.chapter++;
        run.step = 0;
        run.doors = null; run.pending = null;
        run.seenShop = false; run.seenRest = false;
        run.lastEnemy = null;
        H.heal(15);
        save();
        enter(true);
        return;
      }
      nodeDone();
    });
  }

  /* ---------------- 商店 ---------------- */
  const PRICE = { common:30, rare:50, epic:80, legendary:120 };

  function genShopStock(){
    const pool = collectibleCards(run.cls);
    const ids = [];
    let guard = 0;
    while(ids.length < 4 && guard++ < 80){
      const c = (Math.random() < 0.55)
        ? pickOne(pool.filter(x => x.cls === run.cls))
        : pickOne(pool);
      if(!ids.includes(c.id)) ids.push(c.id);
    }
    return ids;
  }

  function renderShop(){
    renderTopbar();
    const p = run.pending;
    const wrap = $('adv-content');
    wrap.innerHTML = `
      <div class="panel shop-panel">
        <div class="panel-title">🛒 午夜集市</div>
        <div class="panel-sub">戴兜帽的商人掀开推车上的布：「看看吧，都是好东西。」</div>
        <div class="shop-cards"></div>
        <div class="shop-services">
          <button class="btn service-btn" id="shop-bread" ${p.breadUsed ? 'disabled' : ''}>🍞 黑麦面包<br><small>回复8点生命 · 💰25</small></button>
          <button class="btn service-btn" id="shop-remove" ${p.removeUsed ? 'disabled' : ''}>✂️ 遗忘之术<br><small>移除一张卡牌 · 💰40</small></button>
          <button class="btn btn-primary" id="shop-leave">离开集市</button>
        </div>
      </div>
    `;
    const cw = wrap.querySelector('.shop-cards');
    p.stock.forEach((id, i) => {
      const box = R.el('div', 'shop-item' + (p.bought[i] ? ' sold' : ''));
      const card = R.cardEl(id);
      const price = PRICE[CARDS[id].rarity];
      box.appendChild(card);
      box.appendChild(R.el('div', 'price-tag', p.bought[i] ? '已售出' : `💰 ${price}`));
      if(!p.bought[i]){
        box.addEventListener('click', () => {
          if(p.bought[i]) return;
          if(run.gold < price){ FX.toast('金币不足'); return; }
          run.gold -= price;
          run.deck.push(id);
          p.bought[i] = true;
          save();
          FX.toast(`购入「${CARDS[id].name}」`);
          renderShop();
        });
      }
      cw.appendChild(box);
    });
    $('shop-bread').addEventListener('click', () => {
      if(p.breadUsed) return;
      if(run.gold < 25){ FX.toast('金币不足'); return; }
      run.gold -= 25; p.breadUsed = true;
      H.heal(8);
      save();
      FX.toast('温热的面包下肚，回复8点生命 ❤️');
      renderShop();
    });
    $('shop-remove').addEventListener('click', () => {
      if(p.removeUsed) return;
      if(run.gold < 40){ FX.toast('金币不足'); return; }
      openDeck({
        title:'选择要移除的卡牌', removable:true,
        onRemove(idx){
          run.gold -= 40;
          const [id] = run.deck.splice(idx, 1);
          p.removeUsed = true;
          save();
          FX.toast(`已遗忘「${CARDS[id].name}」`);
          renderShop();
        },
      });
    });
    $('shop-leave').addEventListener('click', nodeDone);
  }

  /* ---------------- 篝火 ---------------- */
  function renderRest(){
    renderTopbar();
    const wrap = $('adv-content');
    wrap.innerHTML = `
      <div class="panel rest-panel">
        <div class="panel-title">🏕️ 篝火</div>
        <div class="panel-sub">火堆噼啪作响，这是黑森林里难得的安全角落。</div>
        <div class="rest-options">
          <div class="rest-opt" id="rest-heal">
            <div class="rest-opt-icon">🔥</div>
            <div class="rest-opt-name">休息</div>
            <div class="rest-opt-desc">回复12点生命值</div>
          </div>
          <div class="rest-opt" id="rest-remove">
            <div class="rest-opt-icon">🎒</div>
            <div class="rest-opt-name">整理背包</div>
            <div class="rest-opt-desc">移除一张卡牌</div>
          </div>
        </div>
      </div>
    `;
    $('rest-heal').addEventListener('click', () => {
      H.heal(12);
      save();
      FX.toast('你在火堆旁打了个盹，回复12点生命 ❤️');
      nodeDone();
    });
    $('rest-remove').addEventListener('click', () => {
      openDeck({
        title:'选择要移除的卡牌', removable:true,
        onRemove(idx){
          const [id] = run.deck.splice(idx, 1);
          save();
          FX.toast(`已丢弃「${CARDS[id].name}」`);
          nodeDone();
        },
      });
    });
  }

  /* ---------------- 奇遇事件 ---------------- */
  function renderEvent(){
    renderTopbar();
    const p = run.pending;
    const evd = EVENTS.find(e => e.id === p.id);
    const wrap = $('adv-content');

    if(p.resolvedText){
      renderEventResult(p.resolvedText, p.resolvedAction);
      return;
    }

    wrap.innerHTML = `
      <div class="panel event-panel">
        <div class="event-icon">${evd.icon}</div>
        <div class="panel-title">${evd.title}</div>
        <div class="event-desc">${evd.desc}</div>
        <div class="event-options"></div>
      </div>
    `;
    const ow = wrap.querySelector('.event-options');
    evd.options.forEach(opt => {
      const ok = !opt.require || opt.require(run);
      const btn = R.el('button', 'btn event-opt' + (ok ? '' : ' disabled'),
        `${R.esc(opt.label)}${opt.hint ? `<small>${R.esc(opt.hint)}</small>` : ''}`);
      if(ok){
        btn.addEventListener('click', () => {
          const res = opt.resolve(run, H);
          p.resolvedText = res.text;
          p.resolvedAction = res.action || null;
          save();
          renderTopbar();
          renderEventResult(res.text, res.action);
        });
      } else {
        btn.disabled = true;
      }
      ow.appendChild(btn);
    });
  }

  function renderEventResult(text, action){
    const wrap = $('adv-content');
    wrap.innerHTML = `
      <div class="panel event-panel">
        <div class="event-desc event-result">${R.esc(text)}</div>
        <div class="reward-actions"><button class="btn btn-primary" id="event-continue">继续前进</button></div>
      </div>
    `;
    $('event-continue').addEventListener('click', () => {
      if(action === 'removeCard'){
        openDeck({
          title:'选择要移除的卡牌', removable:true, mandatory:true,
          onRemove(idx){
            const [id] = run.deck.splice(idx, 1);
            save();
            FX.toast(`已移除「${CARDS[id].name}」`);
            nodeDone();
          },
        });
        return;
      }
      nodeDone();
    });
  }

  /* ---------------- 牌库浏览 / 删卡 ---------------- */
  function openDeck(opts = {}){
    const overlay = $('deck-overlay');
    $('deck-overlay-title').textContent = opts.title || '我的牌库';
    const grid = $('deck-grid');
    grid.innerHTML = '';
    const sorted = run.deck.map((id, idx) => ({ id, idx }))
      .sort((a, b) => CARDS[a.id].cost - CARDS[b.id].cost || a.id.localeCompare(b.id));
    sorted.forEach(({ id, idx }) => {
      const el = R.cardEl(id);
      if(opts.removable){
        el.classList.add('removable');
        el.addEventListener('click', () => {
          overlay.classList.remove('show');
          opts.onRemove(idx);
        });
      }
      grid.appendChild(el);
    });
    const closeBtn = $('deck-close');
    closeBtn.style.display = opts.mandatory ? 'none' : '';
    closeBtn.onclick = () => overlay.classList.remove('show');
    overlay.classList.add('show');
  }

  /* ---------------- 结局 ---------------- */
  function gameOver(enemyDef){
    clearSave();
    App.showFinal({
      icon:'💀', title:'冒险结束',
      lines:[
        `倒在了 <b>${enemyDef.name}</b> 面前`,
        `第${['一','二','三'][run.chapter-1]}章 · ${CHAPTERS[run.chapter-1].name}`,
        `击败敌人 <b>${run.kills}</b> 个 · 牌库 <b>${run.deck.length}</b> 张`,
        '月亮落下去了，但故事还会重新开始。',
      ],
    });
    run = null;
  }

  function runVictory(){
    clearSave();
    App.showFinal({
      icon:'🌕', title:'满月传说 · 通关！',
      lines:[
        `${CLASSES[run.cls].heroName} 战胜了月圆之主！`,
        `击败敌人 <b>${run.kills}</b> 个 · 最终牌库 <b>${run.deck.length}</b> 张`,
        `祝福 <b>${run.blessings.length}</b> 个 · 剩余金币 <b>💰${run.gold}</b>`,
        '黑森林恢复了平静，外婆的小屋亮着灯。',
      ],
    });
    run = null;
  }

  return { newRun, continueRun, hasSave };
})();
