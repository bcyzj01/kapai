'use strict';
/* ============================================================
 * 月圆传说 · 祝福与奇遇事件
 * 事件选项:
 *   require(run) -> true/false 是否可选
 *   resolve(run, H) -> { text, action? }
 *   H(helpers) 由 adventure.js 提供:
 *     heal(n) addMaxHp(n) damage(n) gold(n)
 *     addCard(id) randomCardId({minRarity}) grantRandomBlessing()
 * ============================================================ */

const BLESSINGS = {
  bless_moon:   { icon:'🌙', name:'月之庇护',   desc:'每场战斗开始时，获得3点护甲。' },
  bless_wolf:   { icon:'🐾', name:'狼之血',     desc:'每场战斗开始时，召唤一只1/1的幼狼。' },
  bless_cape:   { icon:'🧣', name:'红斗篷',     desc:'获得时：最大生命值+10，并回复10点生命值。' },
  bless_eye:    { icon:'👁️', name:'猎人的直觉', desc:'每场战斗开始时，多抽一张牌。' },
  bless_coin:   { icon:'💰', name:'银币袋',     desc:'每场战斗的金币奖励+10。' },
  bless_potion: { icon:'⚗️', name:'巫婆的药剂', desc:'战斗胜利后，额外回复6点生命值。' },
};

const EVENTS = [
  {
    id:'candy_house', icon:'🍬', title:'糖果屋',
    desc:'林间空地上立着一座香气扑鼻的小屋，墙是姜饼，窗是糖霜。烟囱里没有烟，门虚掩着。',
    options: [
      { label:'掰下一块糖墙吃掉', hint:'回复12点生命值',
        resolve:(run,H)=>{ H.heal(12); return { text:'甜味顺着喉咙暖到胃里。你感觉好多了。(回复12点生命值)' }; } },
      { label:'拆下糖块带走卖钱', hint:'获得35金币',
        resolve:(run,H)=>{ H.gold(35); return { text:'你装了满满一袋糖砖。远处仿佛传来一声愤怒的尖叫……(获得35金币)' }; } },
      { label:'悄悄离开', hint:'什么都不会发生',
        resolve:()=>({ text:'你想起了外婆讲过的故事，握紧武器，绕开了这座小屋。' }) },
    ],
  },
  {
    id:'wishing_well', icon:'⛲', title:'许愿井',
    desc:'一口古井静静立在月光里，井水映着满月，像一枚银币。井边刻着字：「投币，许愿。」',
    options: [
      { label:'投入20金币许愿', hint:'获得一张随机稀有卡牌',
        require:(run)=>run.gold>=20,
        resolve:(run,H)=>{ H.gold(-20); const id=H.randomCardId({minRarity:'rare'});
          H.addCard(id); return { text:`井水泛起涟漪，一张卡牌浮出水面——「${CARDS[id].name}」！`, cardId:id }; } },
      { label:'对着井底大喊', hint:'回复3点生命值',
        resolve:(run,H)=>{ H.heal(3); return { text:'回声在井底荡了很久。喊完之后，你莫名觉得轻松了一些。(回复3点生命值)' }; } },
      { label:'离开', hint:'',
        resolve:()=>({ text:'愿望还是留给更需要的人吧。你转身离开。' }) },
    ],
  },
  {
    id:'black_market', icon:'🎩', title:'黑市商人',
    desc:'一个戴高礼帽的瘦长身影从树后转出，斗篷里挂满了发光的卡牌。「小姑娘，做笔交易吗？」',
    options: [
      { label:'用8点生命值交换', hint:'获得一张随机史诗卡牌',
        require:(run)=>run.hp>8,
        resolve:(run,H)=>{ H.damage(8); const id=H.randomCardId({minRarity:'epic'});
          H.addCard(id); return { text:`他用针管抽走了一缕鲜红。作为回报，你得到了「${CARDS[id].name}」。`, cardId:id }; } },
      { label:'用30金币购买', hint:'获得一张随机卡牌',
        require:(run)=>run.gold>=30,
        resolve:(run,H)=>{ H.gold(-30); const id=H.randomCardId({});
          H.addCard(id); return { text:`钱货两讫。你得到了「${CARDS[id].name}」。`, cardId:id }; } },
      { label:'拒绝交易', hint:'',
        resolve:()=>({ text:'「真遗憾。」他咧开嘴笑了笑，身影融进夜色里。' }) },
    ],
  },
  {
    id:'church', icon:'⛪', title:'森林教堂',
    desc:'半塌的教堂里烛火未熄，彩窗上的月亮圣像俯视着你。这里安静得能听见自己的心跳。',
    options: [
      { label:'祈祷', hint:'回复15点生命值',
        resolve:(run,H)=>{ H.heal(15); return { text:'烛光摇曳，伤口以肉眼可见的速度愈合。(回复15点生命值)' }; } },
      { label:'忏悔', hint:'移除一张卡牌',
        resolve:()=>({ text:'你在圣像前放下了一段过去。', action:'removeCard' }) },
      { label:'捐献20金币', hint:'获得一个随机祝福',
        require:(run)=>run.gold>=20,
        resolve:(run,H)=>{ H.gold(-20); const b=H.grantRandomBlessing();
          return { text: b ? `圣像的眼睛亮了一瞬。你获得了祝福「${b}」！` : '圣像沉默不语，金币却不翼而飞……你获得了30金币作为补偿。' }; } },
    ],
  },
  {
    id:'wolf_gamble', icon:'🎲', title:'狼人赌局',
    desc:'篝火旁坐着个满身毛发的大个子，面前摆着两枚骨骰。「赌一把？满月夜里，运气会站在勇敢者那边。」',
    options: [
      { label:'掷骰子(押15金币)', hint:'一半概率赢40金币，一半概率输掉赌注',
        require:(run)=>run.gold>=15,
        resolve:(run,H)=>{
          if(Math.random()<0.5){ H.gold(40); return { text:'骰子停在了双六！狼人咂咂嘴，把钱袋推给你。(获得40金币)' }; }
          H.gold(-15); return { text:'骰子背叛了你。狼人笑得露出獠牙。(失去15金币)' }; } },
      { label:'离开', hint:'',
        resolve:()=>({ text:'和狼人赌钱？外婆可没这么教过你。' }) },
    ],
  },
  {
    id:'lost_pig', icon:'🐖', title:'迷路的小猪',
    desc:'一头圆滚滚的小猪被树根绊倒在路边，正用湿漉漉的眼睛看着你。它的项圈上写着「三兄弟农场」。',
    options: [
      { label:'护送它回家', hint:'获得25金币和卡牌「猪大哥」',
        resolve:(run,H)=>{ H.gold(25); H.addCard('pig_bro');
          return { text:'猪大哥感激涕零，塞给你一袋金币，还答应随叫随到。(获得「猪大哥」)', cardId:'pig_bro' }; } },
      { label:'做成烤猪', hint:'回复10点生命值',
        resolve:(run,H)=>{ H.heal(10); return { text:'……你吃得很饱，但总觉得月亮在背后盯着你。(回复10点生命值)' }; } },
      { label:'绕开它', hint:'',
        resolve:()=>({ text:'小猪目送你远去，哼哼了两声，自己爬了起来。' }) },
    ],
  },
  {
    id:'moon_altar', icon:'🌙', title:'月光祭坛',
    desc:'石制祭坛沐浴在一束月光里，坛面刻着狼、女巫与红斗篷的图案。月光温柔，却带着重量。',
    options: [
      { label:'献上10点生命值', hint:'获得一个随机祝福',
        require:(run)=>run.hp>10,
        resolve:(run,H)=>{ H.damage(10); const b=H.grantRandomBlessing();
          return { text: b ? `月光没入你的胸口。你获得了祝福「${b}」！` : '月光没入胸口又缓缓退去——它已无可赐予。你获得了30金币。' }; } },
      { label:'献上30金币', hint:'最大生命值+5',
        require:(run)=>run.gold>=30,
        resolve:(run,H)=>{ H.gold(-30); H.addMaxHp(5); return { text:'金币化作月尘。你的身体变得更坚韧了。(最大生命值+5)' }; } },
      { label:'离开', hint:'',
        resolve:()=>({ text:'你朝祭坛鞠了一躬，继续赶路。' }) },
    ],
  },
];
