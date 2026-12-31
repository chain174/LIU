window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function createFullDeck() {
    const { TILE_TYPES } = ns.Data;
    const deck = [];
    let uid = 1;
    for (let i = 0; i < TILE_TYPES.length; i++) {
      const code = TILE_TYPES[i].code;
      for (let copy = 0; copy < 4; copy++) {
        deck.push({ uid: 't' + (uid++), code });
      }
    }
    return shuffleArray(deck);
  }

  function sortTiles(tiles) {
    const { TILE_ORDER } = ns.Data;
    tiles.sort((a, b) => {
      const diff = (TILE_ORDER[a.code] ?? 999) - (TILE_ORDER[b.code] ?? 999);
      if (diff !== 0) return diff;
      return a.uid.localeCompare(b.uid);
    });
  }

  function popFromDeckByCode(deck, code) {
    for (let i = deck.length - 1; i >= 0; i--) {
      if (deck[i].code === code) {
        return deck.splice(i, 1)[0];
      }
    }
    return null;
  }

  function makeFighter(name, subtitle, maxHp) {
    return {
      name,
      subtitle,
      hp: maxHp,
      maxHp,
      hand: [],
      melds: [],
      discards: [],
      lastDrawnUid: null
    };
  }

  const Game = {
    windIndex: 0,
    roundNumber: 1,
    firstMover: 'player',
    activeSide: 'player',
    player: null,
    enemy: null,
    learnedSkills: new Set(),     // Discovered pattern skills (persists across wind rounds in a match)
    recentlyLearnedIds: new Set(),
    discoveredMoves: new Set(),   // Tile codes whose martial-arts move has been seen in battle
    deck: [],
    phase: 'player_turn',         // 'player_turn' | 'player_claim' | 'ai_turn' | 'animating' | 'round_over' | 'match_over'
    pendingDiscard: null,
    pendingClaims: null,
    lastActionWasKanDraw: false,
    enemyForceDiscard: null,
    winner: null,
    lastRoundSummary: null,
    stats: { maxHit: 0, playerWins: 0, enemyWins: 0 },

    getCurrentWind() {
      return ns.Data.WINDS[this.windIndex % ns.Data.WINDS.length];
    },

    getFighter(side) {
      return side === 'player' ? this.player : this.enemy;
    },

    getOtherSide(side) {
      return side === 'player' ? 'enemy' : 'player';
    },

    isMenqing(side) {
      const f = this.getFighter(side);
      return !f.melds.some(m => m.type === 'chi' || m.type === 'pon' || m.type === 'mingkan' || m.type === 'kakan');
    },

    getOwnMeldCodes(side) {
      const f = this.getFighter(side);
      const out = [];
      f.melds.forEach(m => m.tiles.forEach(c => out.push(c)));
      return out;
    },

    getDeckRemainingMap() {
      const map = {};
      for (let i = 0; i < this.deck.length; i++) {
        const c = this.deck[i].code;
        map[c] = (map[c] || 0) + 1;
      }
      return map;
    },

    recordMoveDiscovered(tileCode) {
      if (tileCode) this.discoveredMoves.add(tileCode);
    },

    unlockSkills(skillIds) {
      const added = [];
      (skillIds || []).forEach(id => {
        if (!this.learnedSkills.has(id)) {
          this.learnedSkills.add(id);
          this.recentlyLearnedIds.add(id);
          added.push(id);
        }
      });
      return added;
    },

    initMatch(presetKey) {
      const { FIGHTER_MAX_HP } = ns.Data;
      this.windIndex = 0;
      this.roundNumber = 1;
      this.firstMover = 'player';
      this.winner = null;
      this.lastRoundSummary = null;
      this.learnedSkills = new Set();
      this.recentlyLearnedIds = new Set();
      this.discoveredMoves = new Set();
      this.stats = { maxHit: 0, playerWins: 0, enemyWins: 0 };

      this.player = makeFighter('江湖少俠', '玩家', FIGHTER_MAX_HP);
      this.enemy = makeFighter('黑風煞手', 'AI 對手', FIGHTER_MAX_HP);

      this.startRound(presetKey || null);
    },

    startRound(presetKey) {
      const { DEMO_PRESETS } = ns.Data;
      this.deck = createFullDeck();
      this.pendingDiscard = null;
      this.pendingClaims = null;
      this.lastActionWasKanDraw = false;
      this.enemyForceDiscard = null;
      this.lastRoundSummary = null;

      [this.player, this.enemy].forEach(f => {
        f.hand = [];
        f.melds = [];
        f.discards = [];
        f.lastDrawnUid = null;
      });

      const preset = presetKey && DEMO_PRESETS[presetKey] ? DEMO_PRESETS[presetKey] : null;
      if (preset) {
        this.firstMover = preset.firstMover;
        if (preset.enemyForceDiscard) {
          this.enemyForceDiscard = preset.enemyForceDiscard;
        }
        preset.playerHand.forEach(code => {
          const tile = popFromDeckByCode(this.deck, code);
          if (tile) this.player.hand.push(tile);
        });
        if (preset.enemyForceDiscard) {
          const forced = popFromDeckByCode(this.deck, preset.enemyForceDiscard);
          if (forced) this.enemy.hand.push(forced);
        }
        const targetEnemySize = this.firstMover === 'enemy' ? 17 : 16;
        while (this.enemy.hand.length < targetEnemySize && this.deck.length > 0) {
          this.enemy.hand.push(this.deck.pop());
        }
        sortTiles(this.player.hand);
        sortTiles(this.enemy.hand);
        if (this.firstMover === 'player' && this.player.hand.length > 0) {
          this.player.lastDrawnUid = this.player.hand[this.player.hand.length - 1].uid;
        }
      } else {
        const pCount = this.firstMover === 'player' ? 17 : 16;
        const eCount = this.firstMover === 'enemy' ? 17 : 16;
        for (let i = 0; i < pCount; i++) this.player.hand.push(this.deck.pop());
        for (let i = 0; i < eCount; i++) this.enemy.hand.push(this.deck.pop());
        sortTiles(this.player.hand);
        sortTiles(this.enemy.hand);
        if (this.firstMover === 'player' && this.player.hand.length > 0) {
          this.player.lastDrawnUid = this.player.hand[this.player.hand.length - 1].uid;
        }
      }

      this.activeSide = this.firstMover;
      this.phase = this.firstMover === 'player' ? 'player_turn' : 'ai_turn';
    },

    drawFor(side, isKanReplacement) {
      if (this.deck.length === 0) return null;
      const f = this.getFighter(side);
      const tile = this.deck.pop();
      f.hand.push(tile);
      f.lastDrawnUid = tile.uid;
      this.lastActionWasKanDraw = Boolean(isKanReplacement);
      this.activeSide = side;
      return tile;
    },

    evaluateWinForSide(side, extraTileCode, isZimo) {
      const f = this.getFighter(side);
      const concealed = f.hand.map(t => t.code);
      if (extraTileCode) concealed.push(extraTileCode);
      if (concealed.length % 3 !== 2) return null;

      let isSingleWait = false;
      const winTile = extraTileCode || (f.lastDrawnUid ? (f.hand.find(t => t.uid === f.lastDrawnUid) || {}).code : null);
      if (winTile) {
        const idx = concealed.indexOf(winTile);
        if (idx >= 0) {
          const minusOne = concealed.slice(0, idx).concat(concealed.slice(idx + 1));
          const guard = ns.Mahjong.toCountMap(minusOne.concat(this.getOwnMeldCodes(side)));
          const check = ns.Mahjong.getWaitsForTenpaiHand(minusOne, guard);
          isSingleWait = Boolean(check.isPureSingleWait);
        }
      }

      return ns.Scoring.evaluateBestWin(
        concealed,
        f.melds,
        side === 'player' ? this.learnedSkills : new Set(),
        {
          isZimo: Boolean(isZimo),
          isMenqing: this.isMenqing(side),
          isSingleWait,
          isRinshan: Boolean(isZimo && this.lastActionWasKanDraw),
          roundWind: this.getCurrentWind().code,
          actorIsPlayer: side === 'player'
        }
      );
    },

    getPlayerTurnActions() {
      const p = this.player;
      const concealed = p.hand.map(t => t.code);
      const zimoResult = this.evaluateWinForSide('player', null, true);
      const ankanOptions = this.deck.length >= 1 ? ns.Mahjong.getAnkanOptions(concealed) : [];
      const kakanOptions = this.deck.length >= 1 ? ns.Mahjong.getKakanOptions(concealed, p.melds) : [];
      const tenpaiEntries = ns.Mahjong.analyzeDiscardTenpai(
        concealed,
        this.getOwnMeldCodes('player'),
        this.getDeckRemainingMap()
      );
      const tenpaiMap = {};
      tenpaiEntries.forEach(e => {
        tenpaiMap[e.discard] = e;
      });
      return {
        canZimo: Boolean(zimoResult),
        zimoResult,
        ankanOptions,
        kakanOptions,
        tenpaiMap,
        tenpaiEntries
      };
    },

    computeDiscardAttack(tileCode) {
      const def = ns.Data.TILE_MAP[tileCode];
      const isWindBoost = tileCode === this.getCurrentWind().code;
      const chipDmg = Math.round(def.chipDmg * (isWindBoost ? 1.5 : 1));
      return {
        chipDmg,
        isWindBoost,
        moveName: def.moveName,
        zone: def.zone
      };
    },

    getDefenderClaims(defenderSide, tileCode) {
      const defender = this.getFighter(defenderSide);
      const concealed = defender.hand.map(t => t.code);
      const ronResult = this.evaluateWinForSide(defenderSide, tileCode, false);
      const canMingKan = this.deck.length >= 1 && ns.Mahjong.canMingKan(concealed, tileCode);
      const canPon = ns.Mahjong.canPon(concealed, tileCode);
      const chiOptions = ns.Mahjong.getChiOptions(concealed, tileCode);
      return {
        canRon: Boolean(ronResult),
        ronResult,
        canMingKan,
        canPon,
        chiOptions,
        hasAny: Boolean(ronResult) || canMingKan || canPon || chiOptions.length > 0
      };
    },

    discardTile(side, uid) {
      const f = this.getFighter(side);
      const idx = f.hand.findIndex(t => t.uid === uid);
      if (idx === -1) return null;

      const tile = f.hand.splice(idx, 1)[0];
      f.lastDrawnUid = null;
      sortTiles(f.hand);
      f.discards.push(tile);
      this.lastActionWasKanDraw = false;
      this.recordMoveDiscovered(tile.code);

      const atk = this.computeDiscardAttack(tile.code);
      const defenderSide = this.getOtherSide(side);
      const defenderClaims = this.getDefenderClaims(defenderSide, tile.code);

      this.pendingDiscard = {
        actor: side,
        tile,
        chipDmg: atk.chipDmg,
        isWindBoost: atk.isWindBoost
      };
      this.pendingClaims = defenderClaims;

      return {
        tile,
        chipDmg: atk.chipDmg,
        isWindBoost: atk.isWindBoost,
        moveName: atk.moveName,
        zone: atk.zone,
        defenderSide,
        defenderClaims
      };
    },

    popPendingDiscardFromRiver() {
      if (!this.pendingDiscard) return null;
      const { actor, tile } = this.pendingDiscard;
      const actorFighter = this.getFighter(actor);
      const lastIdx = actorFighter.discards.length - 1;
      if (lastIdx >= 0 && actorFighter.discards[lastIdx].uid === tile.uid) {
        actorFighter.discards.pop();
      }
      this.pendingDiscard = null;
      this.pendingClaims = null;
      return tile;
    },

    removeCodesFromHand(side, codes) {
      const f = this.getFighter(side);
      const removed = [];
      codes.forEach(c => {
        const idx = f.hand.findIndex(t => t.code === c);
        if (idx >= 0) removed.push(f.hand.splice(idx, 1)[0]);
      });
      return removed;
    },

    applyDamage(targetSide, amount) {
      const f = this.getFighter(targetSide);
      const dmg = Math.max(0, Math.round(amount));
      f.hp = Math.max(0, f.hp - dmg);
      if (targetSide === 'enemy' && dmg > this.stats.maxHit) {
        this.stats.maxHit = dmg;
      }
      if (f.hp <= 0) {
        this.winner = this.getOtherSide(targetSide);
        this.phase = 'match_over';
      }
      return { hp: f.hp, ko: f.hp <= 0 };
    },

    executeChi(side, discardTile, pairCodes) {
      this.popPendingDiscardFromRiver();
      this.removeCodesFromHand(side, pairCodes);
      const meldTiles = ns.Mahjong.sortCodes(pairCodes.concat(discardTile.code));
      const f = this.getFighter(side);
      f.melds.push({ type: 'chi', tiles: meldTiles });
      sortTiles(f.hand);
      f.lastDrawnUid = null;
      this.activeSide = side;
      this.lastActionWasKanDraw = false;
      meldTiles.forEach(c => this.recordMoveDiscovered(c));

      const sumChip = meldTiles.reduce((acc, c) => acc + ns.Data.TILE_MAP[c].chipDmg, 0);
      const counterDmg = Math.round(sumChip * 0.85);
      const defs = meldTiles.map(c => ns.Data.TILE_MAP[c]);
      return {
        meldTiles,
        counterDmg,
        zone: defs[1].zone,
        callout: `招架・吃！【${defs.map(d => d.moveName).join('→')}】反擊！`
      };
    },

    executePon(side, discardTile) {
      this.popPendingDiscardFromRiver();
      this.removeCodesFromHand(side, [discardTile.code, discardTile.code]);
      const meldTiles = [discardTile.code, discardTile.code, discardTile.code];
      const f = this.getFighter(side);
      f.melds.push({ type: 'pon', tiles: meldTiles });
      sortTiles(f.hand);
      f.lastDrawnUid = null;
      this.activeSide = side;
      this.lastActionWasKanDraw = false;
      this.recordMoveDiscovered(discardTile.code);

      const def = ns.Data.TILE_MAP[discardTile.code];
      const counterDmg = Math.round(def.chipDmg * 3 * 1.15);
      return {
        meldTiles,
        counterDmg,
        zone: def.zone,
        callout: `招架・碰！【三重・${def.moveName}】震返！`
      };
    },

    executeMingKan(side, discardTile) {
      this.popPendingDiscardFromRiver();
      this.removeCodesFromHand(side, [discardTile.code, discardTile.code, discardTile.code]);
      const meldTiles = [discardTile.code, discardTile.code, discardTile.code, discardTile.code];
      const f = this.getFighter(side);
      f.melds.push({ type: 'mingkan', tiles: meldTiles });
      sortTiles(f.hand);
      this.recordMoveDiscovered(discardTile.code);

      const def = ns.Data.TILE_MAP[discardTile.code];
      const counterDmg = Math.round(def.chipDmg * 4 * 1.35);
      const replacement = this.drawFor(side, true);
      return {
        meldTiles,
        counterDmg,
        zone: def.zone,
        replacement,
        cutinTitle: `秘招・四重${def.moveName}破防！`,
        callout: `招架・明槓！【四重・${def.moveName}】反轟！`
      };
    },

    executeAnkan(side, code) {
      this.removeCodesFromHand(side, [code, code, code, code]);
      const meldTiles = [code, code, code, code];
      const f = this.getFighter(side);
      f.melds.push({ type: 'ankan', tiles: meldTiles });
      sortTiles(f.hand);
      this.recordMoveDiscovered(code);

      const def = ns.Data.TILE_MAP[code];
      const totalDmg = Math.round(def.chipDmg * 4.5);
      const replacement = this.drawFor(side, true);
      return {
        meldTiles,
        totalDmg,
        perHit: Math.round(totalDmg / 4),
        zone: def.zone,
        replacement,
        cutinTitle: `秘招・四重${def.moveName}連環！`
      };
    },

    executeKakan(side, meldIndex, code) {
      const f = this.getFighter(side);
      const meld = f.melds[meldIndex];
      if (!meld || meld.type !== 'pon') return null;

      this.removeCodesFromHand(side, [code]);
      meld.type = 'kakan';
      meld.tiles.push(code);
      sortTiles(f.hand);
      this.recordMoveDiscovered(code);

      const def = ns.Data.TILE_MAP[code];
      const totalDmg = Math.round(def.chipDmg * 4.0);
      const replacement = this.drawFor(side, true);
      return {
        meldTiles: meld.tiles.slice(),
        totalDmg,
        perHit: Math.round(totalDmg / 4),
        zone: def.zone,
        replacement,
        cutinTitle: `加槓秘招・${def.moveName}四連擊！`
      };
    },

    finishRoundByHu(winnerSide, winResult) {
      if (winnerSide === 'player') {
        this.stats.playerWins += 1;
        if (winResult.matchedSkillIds && winResult.matchedSkillIds.length > 0) {
          this.unlockSkills(winResult.matchedSkillIds);
        }
      } else {
        this.stats.enemyWins += 1;
      }

      this.lastRoundSummary = {
        type: 'hu',
        winnerSide,
        windName: this.getCurrentWind().name,
        ultimateName: winResult.ultimateName,
        damage: winResult.finalDamage,
        patterns: winResult.patterns.slice(),
        newlyLearnedSkills: winResult.newlyLearnedSkills ? winResult.newlyLearnedSkills.slice() : []
      };
      if (this.phase !== 'match_over') {
        this.phase = 'round_over';
      }
    },

    finishRoundByDraw() {
      this.lastRoundSummary = {
        type: 'draw',
        winnerSide: null,
        windName: this.getCurrentWind().name,
        newlyLearnedSkills: []
      };
      this.phase = 'round_over';
    },

    advanceWindRound() {
      this.windIndex = (this.windIndex + 1) % ns.Data.WINDS.length;
      this.roundNumber += 1;
      this.firstMover = this.getOtherSide(this.firstMover);
      this.recentlyLearnedIds.clear();
      this.startRound(null);
    }
  };

  ns.Game = Game;
})(window.WuxiaMJ);
