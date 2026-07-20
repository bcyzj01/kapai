'use strict';
/* ============================================================
 * 月圆传说 · 职业与英雄技能
 * ============================================================ */

const CLASSES = {
  knight: {
    id:'knight', name:'骑士', heroName:'小红帽·骑士', icon:'🧣', color:'#c0392b',
    desc:'披上红斗篷，举盾而立。擅长护甲、嘲讽与团队增益，稳扎稳打。',
    power: { name:'举盾', icon:'🛡️', cost:2, text:'获得2点护甲。',
             effects:[{kind:'armor', amount:2}] },
    starterDeck: [
      'squire','squire','red_guard','red_guard','shield_bash','shield_bash',
      'sharpen','silver_slash','silver_slash','squirrel','squirrel','iron_wall',
    ],
    versusDeck: [
      'squire','squire','sharpen','sharpen','shield_bash','shield_bash',
      'red_guard','red_guard','holy_shield','holy_shield','silver_slash','silver_slash',
      'iron_wall','iron_wall','cavalry_charge','cavalry_charge','moon_knight','moon_knight',
      'banner_man','banner_man','knight_order','knight_order','cape_commander',
      'firefly','firefly','gargoyle','gargoyle','pumpkin_golem','pumpkin_golem','big_bad_wolf',
    ],
  },
  witch: {
    id:'witch', name:'女巫', heroName:'小红帽·女巫', icon:'🧙', color:'#8e44ad',
    desc:'黑猫与坩埚，诅咒与烈焰。擅长法术伤害与群体清场，玻璃大炮。',
    power: { name:'魔弹', icon:'🔮', cost:2, text:'造成1点伤害。', targetType:'any',
             effects:[{kind:'damage', amount:1, tgt:'chosen'}] },
    starterDeck: [
      'black_cat','black_cat','shadow_sting','shadow_sting','magic_missiles','magic_missiles',
      'apprentice','apprentice','squirrel','squirrel','crow_storm','life_drain',
    ],
    versusDeck: [
      'black_cat','black_cat','shadow_sting','shadow_sting','magic_missiles','magic_missiles',
      'apprentice','apprentice','flying_broom','flying_broom','toad_curse','toad_curse',
      'life_drain','life_drain','crow_storm','crow_storm','fire_potion','fire_potion',
      'cauldron','cauldron','midnight_call','midnight_call','wild_witch',
      'firefly','firefly','banshee','banshee','ghost','ghost','moon_lord',
    ],
  },
  hunter: {
    id:'hunter', name:'猎人', heroName:'小红帽·猎人', icon:'🏹', color:'#27ae60',
    desc:'弓弦轻响，猎物倒下。擅长直接伤害与狼群战术，进攻就是最好的防守。',
    power: { name:'稳固射击', icon:'🎯', cost:2, text:'对敌方英雄造成2点伤害。',
             effects:[{kind:'damage', amount:2, tgt:'enemyHero'}] },
    starterDeck: [
      'wolf_hound','wolf_hound','precise_shot','precise_shot','bear_trap','bear_trap',
      'wolf_tamer','wolf_tamer','squirrel','squirrel','hunt_mark','eagle_scout',
    ],
    versusDeck: [
      'hunt_mark','hunt_mark','wolf_hound','wolf_hound','precise_shot','precise_shot',
      'bear_trap','bear_trap','eagle_scout','eagle_scout','wolf_tamer','wolf_tamer',
      'sharpshooter','sharpshooter','forest_bear','forest_bear','wolf_pack','wolf_pack',
      'silver_arrow','silver_arrow','white_wolf_king',
      'wolf_pup','wolf_pup','wolf_warrior','wolf_warrior','werewolf_warrior','werewolf_warrior',
      'moon_wolf','moon_wolf','big_bad_wolf',
    ],
  },
};

const CLASS_NAMES = { neutral:'中立', knight:'骑士', witch:'女巫', hunter:'猎人', enemy:'敌方' };
