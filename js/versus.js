'use strict';
/* ============================================================
 * 月圆传说 · 快速对战 (炉石式 1v1, 30血 30张构筑卡组)
 * ============================================================ */

const Versus = (() => {

  function start(clsId){
    const oppPool = Object.keys(CLASSES).filter(c => c !== clsId);
    const oppId = oppPool[Math.floor(Math.random() * oppPool.length)];
    const me = CLASSES[clsId], opp = CLASSES[oppId];
    const first = Math.random() < 0.5 ? 'p' : 'e';

    BattleScreen.start({
      player: { name: me.heroName, icon: me.icon, cls: clsId, hp: 30, deck: me.versusDeck.slice(), heroPower: me.power },
      enemy:  { name: '月影·' + opp.name, icon: opp.icon, cls: oppId, hp: 30, deck: opp.versusDeck.slice(), heroPower: opp.power },
      first,
      introLine: `对手是 月影·${opp.name} ${opp.icon}，${first === 'p' ? '你是先手' : '你是后手(获得月亮硬币)'}`,
      onEnd(win){
        App.showFinal({
          icon: win ? '🏆' : '🌑',
          title: win ? '对战胜利！' : '对战失败',
          lines: [
            `${me.heroName} vs 月影·${opp.name}`,
            win ? '月光为你加冕。' : '胜败乃兵家常事，再来一局？',
          ],
        });
      },
    });
  }

  return { start };
})();
