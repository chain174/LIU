window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  function roundMult(val) {
    return Math.round(val * 10) / 10;
  }

  function isKanType(type) {
    return type === 'mingkan' || type === 'ankan' || type === 'kakan';
  }

  function isPongOrKan(type) {
    return type === 'pong' || type === 'pon' || isKanType(type);
  }

  function isChowType(type) {
    return type === 'chow' || type === 'chi';
  }

  function buildUltimateName(flags, pureSuitName) {
    if (flags.isZiYiSe) return '萬拳歸宗・字一色絕殺';
    if (flags.isDaSanYuan && flags.isQingYiSe) return '天下無雙・大三元宗師破';
    if (flags.isDaSanYuan) return '草莽絕學・大三元野球連打';
    if (flags.isQingYiSe) return `純血${pureSuitName}・清一色連環破`;
    if (flags.isSanAnKe) return '奪命三仙・暗刻連環破';
    if (flags.allPongsOrKans && flags.isHunYiSe) return '剛猛破軍・混一色連環轟';
    if (flags.allPongsOrKans) return '力大磚飛・碰碰胡重擊陣';
    if (flags.isHunYiSe) return `剛柔並濟・${pureSuitName}混一色破`;
    if (flags.isSingleWait) return '一擊封喉・單吊破綻連擊';
    if (flags.allChows) return '行雲流水・平胡六連擊';
    return '江湖基礎・六路連環破';
  }

  function scoreHand(concealedDecomp, openMelds, learnedSkillsSet, options) {
    const { TILE_MAP, SUITS, TILE_ORDER, PATTERN_SKILL_MAP } = ns.Data;
    const opts = options || {};
    const isZimo = Boolean(opts.isZimo);
    const isMenqing = Boolean(opts.isMenqing);
    const isSingleWait = Boolean(opts.isSingleWait);
    const isRinshan = Boolean(opts.isRinshan);
    const roundWind = opts.roundWind || 'z1';
    const actorIsPlayer = Boolean(opts.actorIsPlayer);

    const learnedSet = learnedSkillsSet instanceof Set
      ? learnedSkillsSet
      : new Set(learnedSkillsSet || []);

    const normalizedOpen = (openMelds || []).map(m => ({
      type: m.type,
      tiles: m.tiles.slice(),
      isOpen: m.type !== 'ankan'
    }));

    const normalizedConcealed = concealedDecomp.melds.map(m => ({
      type: m.type,
      tiles: m.tiles.slice(),
      isOpen: false
    }));

    const concealedPongCount =
      normalizedConcealed.filter(m => m.type === 'pong').length +
      normalizedOpen.filter(m => m.type === 'ankan').length;

    const allMelds = normalizedOpen.concat(normalizedConcealed).sort((a, b) => {
      const rank = m => {
        if (isChowType(m.type)) return 0;
        const isH = TILE_MAP[m.tiles[0]].isHonor;
        if (isKanType(m.type)) return isH ? 4 : 3;
        return isH ? 2 : 1;
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return TILE_ORDER[a.tiles[0]] - TILE_ORDER[b.tiles[0]];
    });

    const steps = [];
    const patterns = [];

    let base = 60;
    let mult = 1;

    const allTileDefs = [];
    let chowCount = 0;
    let pongOrKanCount = 0;
    let kanCount = 0;
    let hasRoundWindPong = false;
    const honorPongOrKans = [];
    const dragonPongSet = new Set();

    // Phase 1: 6-stage martial arts combo hits (5 melds + 1 pair)
    allMelds.forEach((meld, idx) => {
      const defs = meld.tiles.map(c => TILE_MAP[c]);
      defs.forEach(d => allTileDefs.push(d));
      const firstDef = defs[0];
      const suitInfo = SUITS[firstDef.suit];

      if (isChowType(meld.type)) {
        chowCount++;
        const delta = (defs[0].num + defs[1].num + defs[2].num) * 5;
        base += delta;
        const moveCallout = `${defs[0].moveName} → ${defs[1].moveName} → ${defs[2].moveName}`;
        steps.push({
          phase: 'combo',
          groupIndex: idx,
          hitZone: defs[1].zone,
          label: `${suitInfo.sect}連招`,
          detail: moveCallout,
          moveCallout,
          deltaBase: delta,
          runningBase: base,
          runningMult: mult,
          tier: 'normal'
        });
      } else if (isKanType(meld.type)) {
        pongOrKanCount++;
        kanCount++;
        if (firstDef.code === roundWind) hasRoundWindPong = true;
        if (firstDef.isHonor) {
          honorPongOrKans.push({ idx, def: firstDef, isKan: true });
          if (firstDef.isDragon) dragonPongSet.add(firstDef.code);
        }
        const delta = firstDef.isHonor ? 320 : firstDef.num * 24 + 100;
        base += delta;
        const moveCallout = `四重秘招・${firstDef.moveName}`;
        steps.push({
          phase: 'combo',
          groupIndex: idx,
          hitZone: firstDef.zone,
          label: firstDef.isHonor ? '草莽四連轟' : `${suitInfo.sect}四連破`,
          detail: moveCallout,
          moveCallout,
          deltaBase: delta,
          runningBase: base,
          runningMult: mult,
          tier: 'big'
        });
      } else {
        pongOrKanCount++;
        if (firstDef.code === roundWind) hasRoundWindPong = true;
        if (firstDef.isHonor) {
          honorPongOrKans.push({ idx, def: firstDef, isKan: false });
          if (firstDef.isDragon) dragonPongSet.add(firstDef.code);
          const delta = 220;
          base += delta;
          const moveCallout = `三重草莽・${firstDef.moveName}`;
          steps.push({
            phase: 'combo',
            groupIndex: idx,
            hitZone: firstDef.zone,
            label: '草莽野路子重拳',
            detail: moveCallout,
            moveCallout,
            deltaBase: delta,
            runningBase: base,
            runningMult: mult,
            tier: 'big'
          });
        } else {
          const delta = firstDef.num * 18 + 50;
          base += delta;
          const moveCallout = `三重・${firstDef.moveName}`;
          steps.push({
            phase: 'combo',
            groupIndex: idx,
            hitZone: firstDef.zone,
            label: `${suitInfo.sect}蓄勢重擊`,
            detail: moveCallout,
            moveCallout,
            deltaBase: delta,
            runningBase: base,
            runningMult: mult,
            tier: 'normal'
          });
        }
      }
    });

    // Pair (6th hit)
    const pairDef = TILE_MAP[concealedDecomp.pair];
    allTileDefs.push(pairDef, pairDef);
    const pairDelta = pairDef.isHonor ? 80 : 40;
    base += pairDelta;
    const pairCallout = `雙重收尾・${pairDef.moveName}`;
    steps.push({
      phase: 'combo',
      groupIndex: allMelds.length,
      hitZone: pairDef.zone,
      label: pairDef.isHonor ? '草莽收尾' : '陣眼收尾',
      detail: pairCallout,
      moveCallout: pairCallout,
      deltaBase: pairDelta,
      runningBase: base,
      runningMult: mult,
      tier: 'normal'
    });

    // Pattern flags
    const nonHonorSuits = new Set();
    let hasHonor = false;
    let hasTerminalOrHonor = false;

    allTileDefs.forEach(d => {
      if (d.isHonor) {
        hasHonor = true;
        hasTerminalOrHonor = true;
      } else {
        nonHonorSuits.add(d.suit);
        if (d.isTerminal) hasTerminalOrHonor = true;
      }
    });

    const allChows = chowCount === allMelds.length;
    const allPongsOrKans = pongOrKanCount === allMelds.length;
    const isSanAnKe = concealedPongCount >= 3;
    const isZiYiSe = nonHonorSuits.size === 0 && hasHonor;
    const isQingYiSe = nonHonorSuits.size === 1 && !hasHonor;
    const isHunYiSe = !isZiYiSe && !isQingYiSe && nonHonorSuits.size === 1 && hasHonor;
    const pureSuit = (isQingYiSe || isHunYiSe) ? Array.from(nonHonorSuits)[0] : null;
    const pureSuitName = pureSuit ? SUITS[pureSuit].sect : '';
    const isDuanYaoJiu = !hasTerminalOrHonor;
    const isDaSanYuan = dragonPongSet.has('z5') && dragonPongSet.has('z6') && dragonPongSet.has('z7');
    const dragonPongCount = dragonPongSet.size;

    const ultimateName = buildUltimateName({
      isZiYiSe,
      isDaSanYuan,
      isQingYiSe,
      isSanAnKe,
      isHunYiSe,
      allPongsOrKans,
      allChows,
      isSingleWait
    }, pureSuitName);

    function addPattern(name, label, detail, deltaMult, tier, extra) {
      mult = roundMult(mult + deltaMult);
      patterns.push(name);
      steps.push(Object.assign({
        phase: 'pattern',
        label,
        detail,
        deltaMult,
        runningBase: base,
        runningMult: mult,
        tier: tier || 'normal'
      }, extra || {}));
    }

    // Phase 2: Base Pattern +台 (optional; 0 patterns still scores as 屁胡)
    if (isZimo) {
      addPattern('自摸', '自摸・內力貫通', '自摸出招 +2 台', 2, 'normal');
    }
    if (isMenqing) {
      addPattern('門清', '門清・獨立破敵', '無吃碰明槓 +2 台', 2, 'normal');
    }
    if (isRinshan) {
      addPattern('嶺上開花', '嶺上開花・破招絕殺', '槓後補牌成胡 +2 台', 2, 'big');
    }
    if (isSingleWait) {
      addPattern('單吊', '單吊・一擊封喉', '單吊聽牌絕殺 +3 台', 3, 'epic');
    }
    if (isSanAnKe) {
      addPattern('三暗刻', '三暗刻', `${concealedPongCount} 組暗刻 +4 台`, 4, 'epic');
    }
    if (allChows) {
      addPattern('平胡', '平胡・行雲流水', '全順子連招 +2 台', 2, 'normal');
    }
    if (allPongsOrKans) {
      addPattern('碰碰胡', '碰碰胡・力大磚飛', '全刻/槓重擊 +5 台', 5, 'big');
    }
    if (isZiYiSe) {
      addPattern('字一色', '字一色・萬拳歸宗', '全手拳法字牌 +20 台！', 20, 'legendary');
    } else if (isQingYiSe) {
      addPattern('清一色', `清一色・${pureSuitName}宗師`, `純血${pureSuitName} +8 台！`, 8, 'epic');
    } else if (isHunYiSe) {
      addPattern('混一色', '混一色・剛柔並濟', `${pureSuitName}混拳法 +4 台`, 4, 'big');
    }
    if (isDuanYaoJiu) {
      addPattern('斷么九', '斷么九・中宮直進', '無 1/9 與字牌 +2 台', 2, 'normal');
    }
    if (hasRoundWindPong) {
      const windDef = TILE_MAP[roundWind];
      addPattern('場風刻', `場風・${windDef.name}風刻`, '順風加持 +2 台', 2, 'big');
    }
    honorPongOrKans.forEach(item => {
      if (item.def.isDragon) {
        addPattern(`${item.def.name}刻`, `三元刻・${item.def.name}`, `${item.def.name}拳法 +2 台`, 2, 'big', {
          groupIndex: item.idx
        });
      }
    });
    if (isDaSanYuan) {
      addPattern('大三元', '大三元・野球宗師', '中發白三刻齊聚 +12 台！', 12, 'legendary');
    }
    if (kanCount > 0) {
      addPattern(`槓×${kanCount}`, '槓上加威', `${kanCount} 組槓子 +${kanCount * 2} 台`, kanCount * 2, 'big');
    }

    // Phase 3: Discoverable Pattern Skills (領悟牌型武功) — additive first, then multiplicative!
    const matchedSkillIds = [];
    const newlyLearnedSkills = [];

    if (actorIsPlayer) {
      const candidates = [];
      if (isSanAnKe) candidates.push('san_anke');
      if (allPongsOrKans) candidates.push('pengpeng');
      if (allChows) candidates.push('pinghu');
      if (isQingYiSe) candidates.push('qingyise');
      if (isHunYiSe) candidates.push('hunyise');
      if (isDuanYaoJiu) candidates.push('duanyao');
      if (isMenqing && isZimo) candidates.push('menqing_zimo');
      if (hasRoundWindPong) candidates.push('changfeng_ke');
      if (dragonPongCount >= 1 && !isDaSanYuan) candidates.push('sanyuan_ke');
      if (isDaSanYuan) candidates.push('dasanyuan');
      if (isSingleWait) candidates.push('dandiao');
      if (isZiYiSe) candidates.push('ziyise');

      // Sort additive skills strictly before multiplicative skills
      const skillObjs = candidates
        .map(id => PATTERN_SKILL_MAP[id])
        .filter(Boolean)
        .sort((a, b) => (a.multFactor ? 1 : 0) - (b.multFactor ? 1 : 0));

      skillObjs.forEach(skill => {
        const isNewSkill = !learnedSet.has(skill.id);
        matchedSkillIds.push(skill.id);
        if (isNewSkill) {
          newlyLearnedSkills.push(skill);
        }

        let deltaBase = 0;
        let deltaMult = 0;
        let multFactor = 0;

        if (skill.perPongBase) {
          deltaBase = pongOrKanCount * skill.perPongBase;
          base += deltaBase;
        }
        if (skill.deltaMult) {
          deltaMult = skill.deltaMult + (skill.id === 'qingyise' && pureSuit === 'w' ? (skill.suitWBonus || 0) : 0);
          mult = roundMult(mult + deltaMult);
        }
        if (skill.multFactor) {
          multFactor = skill.multFactor;
          mult = roundMult(mult * multFactor);
        }

        const detailParts = [];
        if (deltaBase) detailParts.push(`+${deltaBase}底分`);
        if (deltaMult) detailParts.push(`+${deltaMult}台`);
        if (multFactor) detailParts.push(`總台數×${multFactor}`);

        steps.push({
          phase: 'skill',
          skillId: skill.id,
          skillName: skill.name,
          skillSummary: skill.summary,
          isNewSkill,
          label: isNewSkill ? `【領悟・${skill.name}】` : `${skill.icon} ${skill.name}`,
          detail: `${skill.patternLabel}：${detailParts.join('、')}`,
          deltaBase: deltaBase || undefined,
          deltaMult: deltaMult || undefined,
          multFactor: multFactor || undefined,
          runningBase: base,
          runningMult: mult,
          tier: multFactor ? 'legendary' : (isNewSkill ? 'epic' : 'big')
        });
      });
    }

    if (patterns.length === 0) {
      patterns.push('屁胡連擊');
    }

    const finalDamage = Math.round(base * mult);

    return {
      ultimateName,
      allMelds,
      pair: concealedDecomp.pair,
      base,
      mult,
      finalDamage,
      patterns,
      steps,
      matchedSkillIds,
      newlyLearnedSkills
    };
  }

  function evaluateBestWin(concealedCodes, openMelds, learnedSkillsSet, options) {
    const decomps = ns.Mahjong.findAllWinningDecompositions(concealedCodes);
    if (decomps.length === 0) return null;

    let best = null;
    for (let i = 0; i < decomps.length; i++) {
      const res = scoreHand(decomps[i], openMelds, learnedSkillsSet, options);
      if (!best || res.finalDamage > best.finalDamage) {
        best = res;
      }
    }
    return best;
  }

  ns.Scoring = {
    scoreHand,
    evaluateBestWin
  };
})(window.WuxiaMJ);
