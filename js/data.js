window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  const CONCEALED_WIN_SIZE = 17; // 5 melds + 1 pair
  const CONCEALED_WAIT_SIZE = 16;
  const FIGHTER_MAX_HP = 12000;

  const WINDS = [
    { code: 'z1', name: '東風戰', shortName: '東', boostMove: '頭槌' },
    { code: 'z2', name: '南風戰', shortName: '南', boostMove: '雙拳中路' },
    { code: 'z3', name: '西風戰', shortName: '西', boostMove: '雙拳上路' },
    { code: 'z4', name: '北風戰', shortName: '北', boostMove: '反手拳' }
  ];

  const SUITS = {
    z: { id: 'z', name: '字', sect: '拳法', shortSect: '拳', color: '#d97706', badgeBg: '#fef3c7' },
    p: { id: 'p', name: '筒', sect: '掌法', shortSect: '掌', color: '#2563eb', badgeBg: '#dbeafe' },
    s: { id: 's', name: '索', sect: '指法', shortSect: '指', color: '#059669', badgeBg: '#d1fae5' },
    w: { id: 'w', name: '萬', sect: '腿法', shortSect: '腿', color: '#dc2626', badgeBg: '#fee2e2' }
  };

  const NUM_LABELS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  const NUMBER_MOVES = {
    p: [
      null,
      { moveName: '上路掌', zone: 'high', anim: 'strike', chipDmg: 90 },
      { moveName: '中路掌', zone: 'mid', anim: 'strike', chipDmg: 95 },
      { moveName: '下路掌', zone: 'low', anim: 'strike', chipDmg: 100 },
      { moveName: '肘擊', zone: 'mid', anim: 'heavy', chipDmg: 145 },
      { moveName: '雙掌上路', zone: 'high', anim: 'rush', chipDmg: 160 },
      { moveName: '雙掌中路', zone: 'mid', anim: 'rush', chipDmg: 160 },
      { moveName: '橫劈掌', zone: 'high', anim: 'spin', chipDmg: 180 },
      { moveName: '鐵山靠', zone: 'mid', anim: 'heavy', chipDmg: 210 },
      { moveName: '排雲重掌', zone: 'high', anim: 'ultimate', chipDmg: 240 }
    ],
    s: [
      null,
      { moveName: '上路指', zone: 'high', anim: 'strike', chipDmg: 90 },
      { moveName: '中路指', zone: 'mid', anim: 'strike', chipDmg: 95 },
      { moveName: '下路指', zone: 'low', anim: 'strike', chipDmg: 100 },
      { moveName: '虎爪', zone: 'mid', anim: 'heavy', chipDmg: 145 },
      { moveName: '雙指上路', zone: 'high', anim: 'rush', chipDmg: 160 },
      { moveName: '雙指中路', zone: 'mid', anim: 'rush', chipDmg: 160 },
      { moveName: '三路指', zone: 'mid', anim: 'spin', chipDmg: 180 },
      { moveName: '鎖喉爪', zone: 'high', anim: 'heavy', chipDmg: 210 },
      { moveName: '一陽穿心指', zone: 'mid', anim: 'ultimate', chipDmg: 240 }
    ],
    w: [
      null,
      { moveName: '上路踢', zone: 'high', anim: 'strike', chipDmg: 90 },
      { moveName: '中路踢', zone: 'mid', anim: 'strike', chipDmg: 95 },
      { moveName: '下路踢', zone: 'low', anim: 'strike', chipDmg: 100 },
      { moveName: '膝撞', zone: 'mid', anim: 'heavy', chipDmg: 145 },
      { moveName: '跳踢上路', zone: 'high', anim: 'rush', chipDmg: 160 },
      { moveName: '跳踢中路', zone: 'mid', anim: 'rush', chipDmg: 160 },
      { moveName: '迴旋踢', zone: 'high', anim: 'spin', chipDmg: 180 },
      { moveName: '掃堂腿', zone: 'low', anim: 'heavy', chipDmg: 210 },
      { moveName: '飛身旋風腳', zone: 'high', anim: 'ultimate', chipDmg: 240 }
    ]
  };

  const HONOR_DEFS = [
    { num: 1, label: '東', isWind: true, isDragon: false, tag: '風', moveName: '頭槌', zone: 'high', anim: 'heavy', chipDmg: 160 },
    { num: 2, label: '南', isWind: true, isDragon: false, tag: '風', moveName: '雙拳中路', zone: 'mid', anim: 'rush', chipDmg: 170 },
    { num: 3, label: '西', isWind: true, isDragon: false, tag: '風', moveName: '雙拳上路', zone: 'high', anim: 'rush', chipDmg: 170 },
    { num: 4, label: '北', isWind: true, isDragon: false, tag: '風', moveName: '反手拳', zone: 'mid', anim: 'spin', chipDmg: 190 },
    { num: 5, label: '中', isWind: false, isDragon: true, tag: '元', moveName: '上路拳', zone: 'high', anim: 'strike', chipDmg: 110 },
    { num: 6, label: '發', isWind: false, isDragon: true, tag: '元', moveName: '中路拳', zone: 'mid', anim: 'strike', chipDmg: 110 },
    { num: 7, label: '白', isWind: false, isDragon: true, tag: '元', moveName: '下路拳', zone: 'low', anim: 'strike', chipDmg: 110 }
  ];

  const ZONE_LABELS = {
    high: '上路',
    mid: '中路',
    low: '下路'
  };

  const TILE_TYPES = [];
  const TILE_MAP = {};
  const TILE_ORDER = {};

  ['w', 'p', 's'].forEach(suit => {
    for (let num = 1; num <= 9; num++) {
      const code = suit + num;
      const suitInfo = SUITS[suit];
      const moveInfo = NUMBER_MOVES[suit][num];
      const def = {
        code,
        suit,
        num,
        char: NUM_LABELS[num],
        suitChar: suitInfo.name,
        name: NUM_LABELS[num] + suitInfo.name,
        moveName: moveInfo.moveName,
        zone: moveInfo.zone,
        zoneLabel: ZONE_LABELS[moveInfo.zone],
        anim: moveInfo.anim,
        chipDmg: moveInfo.chipDmg,
        isHonor: false,
        isWind: false,
        isDragon: false,
        isTerminal: num === 1 || num === 9
      };
      TILE_ORDER[code] = TILE_TYPES.length;
      TILE_TYPES.push(def);
      TILE_MAP[code] = def;
    }
  });

  HONOR_DEFS.forEach(h => {
    const code = 'z' + h.num;
    const def = {
      code,
      suit: 'z',
      num: h.num,
      char: h.label,
      suitChar: h.tag,
      name: h.label,
      moveName: h.moveName,
      zone: h.zone,
      zoneLabel: ZONE_LABELS[h.zone],
      anim: h.anim,
      chipDmg: h.chipDmg,
      isHonor: true,
      isWind: h.isWind,
      isDragon: h.isDragon,
      isTerminal: false
    };
    TILE_ORDER[code] = TILE_TYPES.length;
    TILE_TYPES.push(def);
    TILE_MAP[code] = def;
  });

  // Discoverable Pattern Skills (領悟牌型武功) — learned automatically when winning with the pattern!
  const PATTERN_SKILLS = [
    {
      id: 'san_anke',
      name: '奪命三仙連環擊',
      patternLabel: '三暗刻',
      summary: '三暗刻+8台',
      icon: '✨',
      type: '+台',
      deltaMult: 8
    },
    {
      id: 'pengpeng',
      name: '金剛伏魔崩山勁',
      patternLabel: '碰碰胡',
      summary: '碰碰胡+6台/每刻+60底',
      icon: '⛰️',
      type: '+底/+台',
      deltaMult: 6,
      perPongBase: 60
    },
    {
      id: 'pinghu',
      name: '凌波微步連環式',
      patternLabel: '平胡',
      summary: '平胡+5台',
      icon: '🌊',
      type: '+台',
      deltaMult: 5
    },
    {
      id: 'qingyise',
      name: '紫霞純血宗師訣',
      patternLabel: '清一色',
      summary: '清一色+8台(腿+10台)',
      icon: '🟣',
      type: '+台',
      deltaMult: 8,
      suitWBonus: 2
    },
    {
      id: 'hunyise',
      name: '太極剛柔並濟功',
      patternLabel: '混一色',
      summary: '混一色+6台',
      icon: '☯️',
      type: '+台',
      deltaMult: 6
    },
    {
      id: 'duanyao',
      name: '中宮直進寸勁訣',
      patternLabel: '斷么九',
      summary: '斷么九+4台',
      icon: '🎯',
      type: '+台',
      deltaMult: 4
    },
    {
      id: 'menqing_zimo',
      name: '九陰真經・內力貫通',
      patternLabel: '門清自摸',
      summary: '門清自摸+5台',
      icon: '📖',
      type: '+台',
      deltaMult: 5
    },
    {
      id: 'changfeng_ke',
      name: '御風神行訣',
      patternLabel: '場風刻',
      summary: '場風刻+4台',
      icon: '🌬️',
      type: '+台',
      deltaMult: 4
    },
    {
      id: 'sanyuan_ke',
      name: '草莽鐵拳功',
      patternLabel: '三元刻',
      summary: '含三元刻×1.5',
      icon: '🥊',
      type: '×倍率',
      multFactor: 1.5
    },
    {
      id: 'dasanyuan',
      name: '野球拳・三元破天掌',
      patternLabel: '大三元',
      summary: '大三元×3',
      icon: '👊',
      type: '×倍率',
      multFactor: 3
    },
    {
      id: 'dandiao',
      name: '獨孤九劍・破綻式',
      patternLabel: '單吊胡牌',
      summary: '單吊胡牌×2.5',
      icon: '🗡️',
      type: '×倍率',
      multFactor: 2.5
    },
    {
      id: 'ziyise',
      name: '天下無招・萬拳歸宗',
      patternLabel: '字一色',
      summary: '字一色×4',
      icon: '👑',
      type: '×倍率',
      multFactor: 4
    }
  ];

  const PATTERN_SKILL_MAP = {};
  PATTERN_SKILLS.forEach(s => {
    PATTERN_SKILL_MAP[s.id] = s;
  });

  const DEMO_PRESETS = {
    parry: {
      id: 'parry',
      label: '🛡️ 招架反擊測試（吃／碰）',
      firstMover: 'enemy',
      playerHand: ['p4', 'p4', 'p5', 'p6', 'w1', 'w2', 'w3', 'w7', 'w8', 'w9', 's1', 's2', 's3', 's7', 's8', 'z1'],
      enemyForceDiscard: 'p4'
    },
    ankan: {
      id: 'ankan',
      label: '⚡ 暗槓連擊測試（四連轟）',
      firstMover: 'player',
      playerHand: ['p4', 'p4', 'p4', 'p4', 'w1', 'w2', 'w3', 's2', 's3', 's4', 'p7', 'p8', 'p9', 'w7', 'w8', 'z5', 'z6']
    },
    sananke: {
      id: 'sananke',
      label: '✨ 領悟三暗刻測試（奪命三仙連環擊）',
      firstMover: 'player',
      playerHand: ['w4', 'w4', 'w4', 'p8', 'p8', 'p8', 's4', 's4', 's4', 'w1', 'w2', 'w3', 'p1', 'p2', 'p3', 'z1', 'z1']
    },
    dasanyuan: {
      id: 'dasanyuan',
      label: '🔥 大三元胡牌連擊（領悟野球拳）',
      firstMover: 'player',
      playerHand: ['z5', 'z5', 'z5', 'z6', 'z6', 'z6', 'z7', 'z7', 'z7', 'w7', 'w8', 'w9', 'p8', 'p8', 'p8', 'z1', 'z1']
    },
    pihu: {
      id: 'pihu',
      label: '🥋 屁胡六連擊（無牌型測試）',
      firstMover: 'player',
      playerHand: ['w1', 'w2', 'w3', 'p2', 'p3', 'p4', 's5', 's6', 's7', 'w7', 'w8', 'w9', 'p4', 'p4', 'p4', 's1', 's1']
    }
  };

  ns.Data = {
    CONCEALED_WIN_SIZE,
    CONCEALED_WAIT_SIZE,
    FIGHTER_MAX_HP,
    WINDS,
    SUITS,
    NUM_LABELS,
    ZONE_LABELS,
    TILE_TYPES,
    TILE_MAP,
    TILE_ORDER,
    PATTERN_SKILLS,
    PATTERN_SKILL_MAP,
    DEMO_PRESETS
  };
})(window.WuxiaMJ);
