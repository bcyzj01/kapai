'use strict';
/* ============================================================
 * 月圆传说 · 闯关敌人
 * ============================================================ */

const CHAPTERS = [
  { num:1, name:'黑森林',   sub:'树影婆娑，狼嚎渐近', icon:'🌲' },
  { num:2, name:'迷雾村庄', sub:'空无一人的街道上飘着糖果香', icon:'🏚️' },
  { num:3, name:'月之城堡', sub:'满月高悬，主人正在等你', icon:'🏰' },
];

const ENEMIES = {
  normal: {
    1: [
      { id:'crows', name:'饥饿乌鸦群', icon:'🐦', hp:14,
        deck:['crow','crow','crow','crow','bite','bite','squirrel','squirrel','firefly','firefly'] },
      { id:'wolves', name:'森林野狼', icon:'🐺', hp:16,
        deck:['wolf_pup','wolf_pup','wolf_pup','wolf_warrior','wolf_warrior','wolf_warrior','howl','howl','bite'] },
      { id:'bandit', name:'剪径强盗', icon:'🗡️', hp:18,
        deck:['squire','squire','lantern_imp','lantern_imp','bite','bite','sharpen','sharpen','wolf_hound','wolf_hound'] },
      { id:'cave_spider', name:'洞穴蜘蛛', icon:'🕷️', hp:16,
        deck:['spiderling','spiderling','spiderling','spiderling','web','web','bite','bite','toadstool','toadstool'] },
    ],
    2: [
      { id:'puppets', name:'提线木偶师', icon:'🎭', hp:22,
        deck:['puppet','puppet','puppet','web','web','bone_pile','bone_pile','bite','bite','ghost'] },
      { id:'ghost_bride', name:'幽灵新娘', icon:'👰', hp:24,
        deck:['ghost','ghost','ghost','banshee','banshee','bone_pile','bone_pile','bite','bite','web'] },
      { id:'scarecrows', name:'稻草人卫队', icon:'🌾', hp:24,
        deck:['scarecrow','scarecrow','scarecrow','pumpkin_golem','pumpkin_golem','gargoyle','gargoyle','sharpen','sharpen'] },
      { id:'spider_matron', name:'毒蛛女', icon:'🕸️', hp:24,
        deck:['big_spider','big_spider','big_spider','spiderling','spiderling','toadstool','toadstool','web','web','bite'] },
    ],
    3: [
      { id:'gargoyles', name:'石像鬼哨兵', icon:'🗿', hp:28,
        deck:['gargoyle','gargoyle','gargoyle','skeleton_guard','skeleton_guard','bone_pile','bone_pile','nightmare','nightmare','web'] },
      { id:'vampire', name:'吸血伯爵', icon:'🦇', hp:30,
        deck:['vampire_bat','vampire_bat','vampire_bat','banshee','banshee','bite','bite','nightmare','nightmare','life_drain'] },
      { id:'dark_knight', name:'黑暗骑士', icon:'⚔️', hp:32,
        deck:['squire','squire','red_guard','red_guard','cavalry_charge','cavalry_charge','moon_knight','moon_knight','knight_order','shield_bash','shield_bash'] },
      { id:'screamer', name:'尖啸女妖', icon:'🎐', hp:30,
        deck:['banshee','banshee','banshee','ghost','ghost','ghost','nightmare','nightmare','crow_storm','web'] },
    ],
  },
  elite: {
    1: [
      { id:'were_scout', name:'狼人斥候', icon:'🌒', hp:24, elite:true,
        power:{ name:'狼嚎', icon:'🌬️', cost:2, text:'使所有友方随从获得+1攻击力。',
                effects:[{kind:'buff', atk:1, hp:0, tgt:'allFriendlyMinions'}] },
        deck:['wolf_pup','wolf_pup','wolf_warrior','wolf_warrior','wolf_warrior','werewolf_warrior','werewolf_warrior','howl','howl','bite'] },
    ],
    2: [
      { id:'mad_boar', name:'狂暴野猪王', icon:'🐗', hp:30, elite:true,
        power:{ name:'狂暴嚎叫', icon:'💢', cost:2, text:'使所有友方随从获得+1攻击力。',
                effects:[{kind:'buff', atk:1, hp:0, tgt:'allFriendlyMinions'}] },
        deck:['boar','boar','boar','boar','pig_bro','pig_bro','howl','howl','bite','bite'] },
    ],
    3: [
      { id:'nightmare_knight', name:'噩梦骑士', icon:'🌑', hp:36, elite:true,
        power:{ name:'黑铁之甲', icon:'🛡️', cost:2, text:'获得2点护甲。',
                effects:[{kind:'armor', amount:2}] },
        deck:['moon_knight','moon_knight','skeleton_guard','skeleton_guard','knight_order','nightmare','nightmare','silver_slash','silver_slash','gargoyle','gargoyle'] },
    ],
  },
  boss: {
    1: { id:'big_wolf_boss', name:'大灰狼', icon:'🐺', hp:32, boss:true,
         line:'「小红帽……你的外婆正在我肚子里等你呢。」',
         power:{ name:'饿狼低嚎', icon:'🐾', cost:2, text:'召唤一只1/1的幼狼。',
                 effects:[{kind:'summon', card:'wolf_cub', count:1}] },
         deck:['wolf_pup','wolf_pup','wolf_warrior','wolf_warrior','wolf_warrior','werewolf_warrior','werewolf_warrior','moon_wolf','moon_wolf','howl','howl','bite','bite'] },
    2: { id:'candy_witch_boss', name:'糖果屋女巫', icon:'🍭', hp:38, boss:true,
         line:'「多可爱的孩子……进来尝尝我的糖果吧。」',
         power:{ name:'甜蜜诱惑', icon:'🍬', cost:2, text:'为你的英雄回复3点生命值。',
                 effects:[{kind:'heal', amount:3, tgt:'myHero'}] },
         deck:['candy_trap','candy_trap','candy_trap','fire_potion','fire_potion','crow_storm','crow_storm','black_cat','black_cat','apprentice','apprentice','cauldron','toad_curse'] },
    3: { id:'moon_king_boss', name:'月圆之主·狼王', icon:'🌕', hp:45, boss:true,
         line:'「满月当空——狩猎，开始了。」',
         power:{ name:'满月之力', icon:'🌕', cost:2, text:'召唤一只1/1的幼狼。',
                 effects:[{kind:'summon', card:'wolf_cub', count:1}] },
         deck:['werewolf_warrior','werewolf_warrior','werewolf_warrior','moon_wolf','moon_wolf','moon_wolf','moon_howl','moon_howl','howl','howl','bite','bite','big_bad_wolf','nightmare'] },
  },
};
