'use strict';
/* ============================================================
 * 月圆传说 · 卡牌数据
 * 关键词: taunt嘲讽 charge冲锋 rush突袭 shield圣盾 lifesteal吸血 poison剧毒
 * 效果 kind:
 *   damage {amount, tgt, times?}   heal {amount, tgt}    armor {amount}
 *   draw {count}                   summon {card, count}  buff {atk, hp, tgt}
 *   addKeyword {keys:[], tgt}      destroy {tgt}         devour {atk, hp}
 *   transform {card, tgt}          setHp {amount, tgt}   gainMana {amount}
 * tgt: chosen | enemyHero | myHero | allEnemyMinions | allFriendlyMinions
 *      | otherFriendlyMinions | randomEnemyMinion | randomEnemyChar | self
 * targetType(需要玩家选目标时): any | anyMinion | enemyMinion | friendlyMinion
 * ============================================================ */

const KW_NAMES = { taunt:'嘲讽', charge:'冲锋', rush:'突袭', shield:'圣盾', lifesteal:'吸血', poison:'剧毒' };

const RARITIES = {
  common:    { name:'普通', color:'#b8b8b8' },
  rare:      { name:'稀有', color:'#5c9ce6' },
  epic:      { name:'史诗', color:'#b45ee6' },
  legendary: { name:'传说', color:'#f0a63c' },
  token:     { name:'衍生', color:'#8a8a8a' },
};

const CARDS = {};
function defCard(c){
  c.rarity = c.rarity || 'common';
  c.keywords = c.keywords || [];
  CARDS[c.id] = c;
}

/* ---------------- 特殊 / 衍生牌 ---------------- */
defCard({ id:'moon_coin', name:'月亮硬币', icon:'🪙', type:'spell', cls:'neutral', cost:0, rarity:'token', token:true,
  text:'本回合获得1点法力值。', effects:[{kind:'gainMana', amount:1}] });
defCard({ id:'pig_small', name:'小猪', icon:'🐖', type:'minion', cls:'neutral', cost:1, atk:1, hp:1, rarity:'token', token:true, text:'哼哼。' });
defCard({ id:'cavalier', name:'红帽骑兵', icon:'🐴', type:'minion', cls:'knight', cost:2, atk:2, hp:2, rarity:'token', token:true, keywords:['charge'], text:'【冲锋】' });
defCard({ id:'toad', name:'蟾蜍', icon:'🐸', type:'minion', cls:'neutral', cost:1, atk:1, hp:1, rarity:'token', token:true, text:'呱。' });
defCard({ id:'night_cat', name:'夜猫', icon:'🐈', type:'minion', cls:'witch', cost:2, atk:2, hp:2, rarity:'token', token:true, text:'月光下的影子。' });
defCard({ id:'hunt_wolf', name:'猎狼', icon:'🐺', type:'minion', cls:'hunter', cost:2, atk:2, hp:2, rarity:'token', token:true, keywords:['charge'], text:'【冲锋】' });
defCard({ id:'wolf_cub', name:'幼狼', icon:'🐾', type:'minion', cls:'neutral', cost:1, atk:1, hp:1, rarity:'token', token:true, text:'嗷呜。' });
defCard({ id:'skeleton', name:'小骷髅', icon:'💀', type:'minion', cls:'neutral', cost:1, atk:1, hp:1, rarity:'token', token:true, text:'咔哒咔哒。' });

/* ---------------- 中立随从 ---------------- */
defCard({ id:'squirrel', name:'森林松鼠', icon:'🐿️', type:'minion', cls:'neutral', cost:1, atk:2, hp:1,
  text:'黑森林里最不起眼的居民。' });
defCard({ id:'wolf_pup', name:'小狼', icon:'🐾', type:'minion', cls:'neutral', cost:1, atk:1, hp:1, keywords:['charge'],
  text:'【冲锋】' });
defCard({ id:'lantern_imp', name:'提灯小鬼', icon:'👺', type:'minion', cls:'neutral', cost:1, atk:1, hp:2,
  text:'【战吼】造成1点伤害。', targetType:'any', battlecry:{ effects:[{kind:'damage', amount:1, tgt:'chosen'}] } });
defCard({ id:'firefly', name:'萤火精', icon:'✨', type:'minion', cls:'neutral', cost:2, atk:2, hp:1,
  text:'【亡语】抽一张牌。', deathrattle:{ effects:[{kind:'draw', count:1}] } });
defCard({ id:'scarecrow', name:'稻草人', icon:'🌾', type:'minion', cls:'neutral', cost:2, atk:1, hp:4, keywords:['taunt'],
  text:'【嘲讽】' });
defCard({ id:'banshee', name:'森林女妖', icon:'🧚', type:'minion', cls:'neutral', cost:2, atk:2, hp:2, keywords:['shield'], rarity:'rare',
  text:'【圣盾】' });
defCard({ id:'toadstool', name:'毒蘑菇', icon:'🍄', type:'minion', cls:'neutral', cost:2, atk:1, hp:2, keywords:['poison'], rarity:'rare',
  text:'【剧毒】' });
defCard({ id:'wolf_warrior', name:'狼人幼崽', icon:'🌒', type:'minion', cls:'neutral', cost:2, atk:3, hp:2,
  text:'月亏之夜出生的孩子。' });
defCard({ id:'pig_bro', name:'猪大哥', icon:'🐷', type:'minion', cls:'neutral', cost:3, atk:2, hp:2,
  text:'【战吼】召唤两头1/1的小猪。', battlecry:{ effects:[{kind:'summon', card:'pig_small', count:2}] } });
defCard({ id:'vampire_bat', name:'吸血蝙蝠', icon:'🦇', type:'minion', cls:'neutral', cost:3, atk:2, hp:3, keywords:['lifesteal'], rarity:'rare',
  text:'【吸血】' });
defCard({ id:'blacksmith', name:'村庄铁匠', icon:'🔨', type:'minion', cls:'neutral', cost:3, atk:3, hp:3,
  text:'【战吼】使另一个友方随从获得+1/+1。', targetType:'friendlyMinion',
  battlecry:{ effects:[{kind:'buff', atk:1, hp:1, tgt:'chosen'}] } });
defCard({ id:'ghost', name:'游荡幽灵', icon:'👻', type:'minion', cls:'neutral', cost:3, atk:3, hp:4,
  text:'它还记得自己活着时的样子。' });
defCard({ id:'owl_sage', name:'猫头鹰贤者', icon:'🦉', type:'minion', cls:'neutral', cost:4, atk:3, hp:3, rarity:'rare',
  text:'【战吼】抽一张牌。', battlecry:{ effects:[{kind:'draw', count:1}] } });
defCard({ id:'gargoyle', name:'石像鬼', icon:'🗿', type:'minion', cls:'neutral', cost:4, atk:3, hp:5, keywords:['taunt'],
  text:'【嘲讽】' });
defCard({ id:'werewolf_warrior', name:'狼人战士', icon:'🌗', type:'minion', cls:'neutral', cost:4, atk:4, hp:5,
  text:'半月已升，利爪渐长。' });
defCard({ id:'pumpkin_golem', name:'南瓜傀儡', icon:'🎃', type:'minion', cls:'neutral', cost:5, atk:5, hp:6,
  text:'万圣节永不结束。' });
defCard({ id:'skeleton_guard', name:'骷髅卫兵', icon:'⚔️', type:'minion', cls:'neutral', cost:5, atk:4, hp:6, keywords:['taunt'],
  text:'【嘲讽】' });
defCard({ id:'treant', name:'黑森林树人', icon:'🌲', type:'minion', cls:'neutral', cost:6, atk:6, hp:7, keywords:['taunt'], rarity:'rare',
  text:'【嘲讽】' });
defCard({ id:'moon_wolf', name:'月光巨狼', icon:'🌖', type:'minion', cls:'neutral', cost:6, atk:7, hp:6, rarity:'rare',
  text:'它在等待满月。' });
defCard({ id:'big_bad_wolf', name:'大灰狼', icon:'🐺', type:'minion', cls:'neutral', cost:7, atk:6, hp:6, rarity:'legendary',
  text:'【战吼】吞噬一个敌方随从，并获得+2/+2。', targetType:'enemyMinion',
  battlecry:{ effects:[{kind:'devour', atk:2, hp:2}] } });
defCard({ id:'moon_lord', name:'月圆之主', icon:'🌕', type:'minion', cls:'neutral', cost:9, atk:8, hp:8, rarity:'legendary',
  text:'【战吼】召唤两只3/2的狼人幼崽，并使你的其他友方随从获得+1/+1。',
  battlecry:{ effects:[{kind:'summon', card:'wolf_warrior', count:2}, {kind:'buff', atk:1, hp:1, tgt:'otherFriendlyMinions'}] } });

/* ---------------- 骑士 (小红帽·骑士) ---------------- */
defCard({ id:'squire', name:'忠诚侍从', icon:'🛡️', type:'minion', cls:'knight', cost:1, atk:2, hp:1,
  text:'为红斗篷骑士团效命。' });
defCard({ id:'sharpen', name:'磨刀石', icon:'🪨', type:'spell', cls:'knight', cost:1,
  text:'使一个友方随从获得+2攻击力。', targetType:'friendlyMinion',
  effects:[{kind:'buff', atk:2, hp:0, tgt:'chosen'}] });
defCard({ id:'shield_bash', name:'盾击', icon:'💢', type:'spell', cls:'knight', cost:2,
  text:'造成2点伤害，并获得2点护甲。', targetType:'any',
  effects:[{kind:'damage', amount:2, tgt:'chosen'}, {kind:'armor', amount:2}] });
defCard({ id:'red_guard', name:'红帽卫兵', icon:'💂', type:'minion', cls:'knight', cost:2, atk:2, hp:3, keywords:['taunt'],
  text:'【嘲讽】' });
defCard({ id:'holy_shield', name:'圣盾术', icon:'🔆', type:'spell', cls:'knight', cost:2, rarity:'rare',
  text:'使一个友方随从获得【圣盾】和【嘲讽】。', targetType:'friendlyMinion',
  effects:[{kind:'addKeyword', keys:['shield','taunt'], tgt:'chosen'}] });
defCard({ id:'silver_slash', name:'银剑挥砍', icon:'🗡️', type:'spell', cls:'knight', cost:3,
  text:'造成3点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:3, tgt:'chosen'}] });
defCard({ id:'iron_wall', name:'铁壁', icon:'🧱', type:'spell', cls:'knight', cost:3, rarity:'rare',
  text:'获得6点护甲，抽一张牌。',
  effects:[{kind:'armor', amount:6}, {kind:'draw', count:1}] });
defCard({ id:'cavalry_charge', name:'骑士冲锋', icon:'🏇', type:'spell', cls:'knight', cost:3,
  text:'召唤一个2/2并具有【冲锋】的红帽骑兵。',
  effects:[{kind:'summon', card:'cavalier', count:1}] });
defCard({ id:'moon_knight', name:'月光骑士', icon:'🌙', type:'minion', cls:'knight', cost:4, atk:3, hp:5, rarity:'rare',
  text:'【战吼】获得3点护甲。', battlecry:{ effects:[{kind:'armor', amount:3}] } });
defCard({ id:'banner_man', name:'王国旗手', icon:'🚩', type:'minion', cls:'knight', cost:5, atk:4, hp:5, rarity:'rare',
  text:'【战吼】使你的其他友方随从获得+1/+1。',
  battlecry:{ effects:[{kind:'buff', atk:1, hp:1, tgt:'otherFriendlyMinions'}] } });
defCard({ id:'knight_order', name:'骑士团突击', icon:'⚜️', type:'spell', cls:'knight', cost:6, rarity:'epic',
  text:'召唤两个2/2并具有【冲锋】的红帽骑兵，并获得4点护甲。',
  effects:[{kind:'summon', card:'cavalier', count:2}, {kind:'armor', amount:4}] });
defCard({ id:'cape_commander', name:'红斗篷骑士长', icon:'🎖️', type:'minion', cls:'knight', cost:7, atk:5, hp:7, keywords:['taunt','shield'], rarity:'legendary',
  text:'【嘲讽】【圣盾】外婆亲手缝制的斗篷，刀枪不入。' });

/* ---------------- 女巫 ---------------- */
defCard({ id:'black_cat', name:'黑猫', icon:'🐈', type:'minion', cls:'witch', cost:1, atk:1, hp:1,
  text:'【战吼】抽一张牌。', battlecry:{ effects:[{kind:'draw', count:1}] } });
defCard({ id:'shadow_sting', name:'暗影之刺', icon:'🖤', type:'spell', cls:'witch', cost:1,
  text:'造成2点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:2, tgt:'chosen'}] });
defCard({ id:'magic_missiles', name:'魔法飞弹', icon:'☄️', type:'spell', cls:'witch', cost:1,
  text:'造成3点伤害，随机分配给所有敌人。',
  effects:[{kind:'damage', amount:1, times:3, tgt:'randomEnemyChar'}] });
defCard({ id:'apprentice', name:'女巫学徒', icon:'🧝', type:'minion', cls:'witch', cost:2, atk:2, hp:3,
  text:'她的扫帚还飞不稳。' });
defCard({ id:'flying_broom', name:'飞天扫帚', icon:'🧹', type:'minion', cls:'witch', cost:3, atk:3, hp:3, keywords:['rush'],
  text:'【突袭】' });
defCard({ id:'toad_curse', name:'蟾蜍诅咒', icon:'🐸', type:'spell', cls:'witch', cost:3, rarity:'rare',
  text:'将一个敌方随从变形成1/1的蟾蜍。', targetType:'enemyMinion',
  effects:[{kind:'transform', card:'toad', tgt:'chosen'}] });
defCard({ id:'life_drain', name:'吸星术', icon:'🩸', type:'spell', cls:'witch', cost:3, rarity:'rare',
  text:'造成3点伤害，并为你的英雄回复3点生命值。', targetType:'any',
  effects:[{kind:'damage', amount:3, tgt:'chosen'}, {kind:'heal', amount:3, tgt:'myHero'}] });
defCard({ id:'crow_storm', name:'群鸦风暴', icon:'🌪️', type:'spell', cls:'witch', cost:3, rarity:'rare',
  text:'对所有敌方随从造成2点伤害。',
  effects:[{kind:'damage', amount:2, tgt:'allEnemyMinions'}] });
defCard({ id:'fire_potion', name:'火焰药剂', icon:'🧪', type:'spell', cls:'witch', cost:4,
  text:'造成6点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:6, tgt:'chosen'}] });
defCard({ id:'cauldron', name:'魔药沸腾', icon:'🍲', type:'spell', cls:'witch', cost:5, rarity:'epic',
  text:'对所有敌方随从造成3点伤害，并为你的英雄回复4点生命值。',
  effects:[{kind:'damage', amount:3, tgt:'allEnemyMinions'}, {kind:'heal', amount:4, tgt:'myHero'}] });
defCard({ id:'midnight_call', name:'午夜召唤', icon:'🌌', type:'spell', cls:'witch', cost:6, rarity:'epic',
  text:'召唤三只2/2的夜猫。',
  effects:[{kind:'summon', card:'night_cat', count:3}] });
defCard({ id:'wild_witch', name:'荒野女巫', icon:'🧙', type:'minion', cls:'witch', cost:7, atk:5, hp:5, rarity:'legendary',
  text:'【战吼】对所有敌方随从造成2点伤害，抽两张牌。',
  battlecry:{ effects:[{kind:'damage', amount:2, tgt:'allEnemyMinions'}, {kind:'draw', count:2}] } });

/* ---------------- 猎人 ---------------- */
defCard({ id:'hunt_mark', name:'猎人印记', icon:'🔻', type:'spell', cls:'hunter', cost:1,
  text:'将一个随从的生命值变为1。', targetType:'anyMinion',
  effects:[{kind:'setHp', amount:1, tgt:'chosen'}] });
defCard({ id:'wolf_hound', name:'猎狼犬', icon:'🐕', type:'minion', cls:'hunter', cost:1, atk:2, hp:1, keywords:['rush'],
  text:'【突袭】' });
defCard({ id:'precise_shot', name:'精准射击', icon:'🏹', type:'spell', cls:'hunter', cost:2,
  text:'造成3点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:3, tgt:'chosen'}] });
defCard({ id:'bear_trap', name:'捕兽夹', icon:'🪤', type:'spell', cls:'hunter', cost:2,
  text:'对一个敌方随从造成4点伤害。', targetType:'enemyMinion',
  effects:[{kind:'damage', amount:4, tgt:'chosen'}] });
defCard({ id:'eagle_scout', name:'鹰眼侦察', icon:'🦅', type:'spell', cls:'hunter', cost:2, rarity:'rare',
  text:'抽两张牌。', effects:[{kind:'draw', count:2}] });
defCard({ id:'wolf_tamer', name:'驯狼者', icon:'🪢', type:'minion', cls:'hunter', cost:3, atk:3, hp:3,
  text:'【战吼】召唤一只1/1并具有【冲锋】的小狼。',
  battlecry:{ effects:[{kind:'summon', card:'wolf_pup', count:1}] } });
defCard({ id:'sharpshooter', name:'神射手', icon:'🎯', type:'minion', cls:'hunter', cost:4, atk:4, hp:3, rarity:'rare',
  text:'【战吼】造成2点伤害。', targetType:'any',
  battlecry:{ effects:[{kind:'damage', amount:2, tgt:'chosen'}] } });
defCard({ id:'wolf_pack', name:'狼群突袭', icon:'🌫️', type:'spell', cls:'hunter', cost:5, rarity:'rare',
  text:'召唤两只2/2并具有【冲锋】的猎狼。',
  effects:[{kind:'summon', card:'hunt_wolf', count:2}] });
defCard({ id:'forest_bear', name:'森林巨熊', icon:'🐻', type:'minion', cls:'hunter', cost:6, atk:6, hp:6, keywords:['taunt'],
  text:'【嘲讽】' });
defCard({ id:'silver_arrow', name:'银月之箭', icon:'🌠', type:'spell', cls:'hunter', cost:6, rarity:'epic',
  text:'造成8点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:8, tgt:'chosen'}] });
defCard({ id:'white_wolf_king', name:'银牙·白狼王', icon:'❄️', type:'minion', cls:'hunter', cost:7, atk:6, hp:6, keywords:['rush'], rarity:'legendary',
  text:'【突袭】【战吼】召唤两只2/2并具有【冲锋】的猎狼。',
  battlecry:{ effects:[{kind:'summon', card:'hunt_wolf', count:2}] } });

/* ---------------- 敌方专属 ---------------- */
defCard({ id:'crow', name:'乌鸦', icon:'🐦', type:'minion', cls:'enemy', cost:1, atk:1, hp:1, keywords:['charge'], enemyOnly:true,
  text:'【冲锋】' });
defCard({ id:'spiderling', name:'小蜘蛛', icon:'🕷️', type:'minion', cls:'enemy', cost:1, atk:1, hp:1, enemyOnly:true,
  text:'沙沙作响。' });
defCard({ id:'big_spider', name:'剧毒蜘蛛', icon:'🕷️', type:'minion', cls:'enemy', cost:3, atk:3, hp:2, keywords:['poison'], enemyOnly:true,
  text:'【剧毒】' });
defCard({ id:'web', name:'蛛网束缚', icon:'🕸️', type:'spell', cls:'enemy', cost:2, enemyOnly:true,
  text:'使一个敌方随从获得-2攻击力。', targetType:'enemyMinion',
  effects:[{kind:'buff', atk:-2, hp:0, tgt:'chosen'}] });
defCard({ id:'bite', name:'撕咬', icon:'🦷', type:'spell', cls:'enemy', cost:2, enemyOnly:true,
  text:'造成3点伤害。', targetType:'any',
  effects:[{kind:'damage', amount:3, tgt:'chosen'}] });
defCard({ id:'howl', name:'狂嚎', icon:'🌬️', type:'spell', cls:'enemy', cost:3, enemyOnly:true,
  text:'使所有友方随从获得+1攻击力。',
  effects:[{kind:'buff', atk:1, hp:0, tgt:'allFriendlyMinions'}] });
defCard({ id:'bone_pile', name:'骸骨堆', icon:'⚰️', type:'minion', cls:'enemy', cost:2, atk:0, hp:3, keywords:['taunt'], enemyOnly:true,
  text:'【嘲讽】【亡语】召唤一个1/1的小骷髅。',
  deathrattle:{ effects:[{kind:'summon', card:'skeleton', count:1}] } });
defCard({ id:'candy_trap', name:'甜蜜糖果', icon:'🍬', type:'spell', cls:'enemy', cost:2, enemyOnly:true,
  text:'为你的英雄回复6点生命值。',
  effects:[{kind:'heal', amount:6, tgt:'myHero'}] });
defCard({ id:'puppet', name:'提线木偶', icon:'🎭', type:'minion', cls:'enemy', cost:3, atk:3, hp:3, enemyOnly:true,
  text:'【亡语】对随机敌方角色造成2点伤害。',
  deathrattle:{ effects:[{kind:'damage', amount:2, tgt:'randomEnemyChar'}] } });
defCard({ id:'nightmare', name:'噩梦缠绕', icon:'🌫️', type:'spell', cls:'enemy', cost:4, enemyOnly:true,
  text:'对敌方英雄造成4点伤害。',
  effects:[{kind:'damage', amount:4, tgt:'enemyHero'}] });
defCard({ id:'moon_howl', name:'月之嚎叫', icon:'🌑', type:'spell', cls:'enemy', cost:5, enemyOnly:true,
  text:'召唤两只3/2的狼人幼崽。',
  effects:[{kind:'summon', card:'wolf_warrior', count:2}] });
defCard({ id:'boar', name:'狂暴野猪', icon:'🐗', type:'minion', cls:'enemy', cost:2, atk:3, hp:2, keywords:['charge'], enemyOnly:true,
  text:'【冲锋】' });

/* 可收集卡池(供奖励/商店/图鉴使用) */
function collectibleCards(playerCls){
  return Object.values(CARDS).filter(c =>
    !c.token && !c.enemyOnly &&
    (c.cls === 'neutral' || !playerCls || c.cls === playerCls));
}
