window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  function getData() {
    return ns.Data;
  }

  function toCountMap(codes) {
    const counts = {};
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      counts[c] = (counts[c] || 0) + 1;
    }
    return counts;
  }

  function sortCodes(codes) {
    const order = getData().TILE_ORDER;
    return codes.slice().sort((a, b) => (order[a] ?? 999) - (order[b] ?? 999));
  }

  function canonicalMeldKey(meld) {
    return meld.type + ':' + meld.tiles.join(',');
  }

  /**
   * Find all legal decompositions (k melds + 1 pair) for any concealed hand with length % 3 === 2.
   * Supports 2, 5, 8, 11, 14, 17 tiles (covering 0..5 open/ankan melds in 16-tile Mahjong).
   */
  function findAllWinningDecompositions(concealedCodes) {
    if (!Array.isArray(concealedCodes) || concealedCodes.length < 2 || concealedCodes.length % 3 !== 2) {
      return [];
    }

    const { TILE_TYPES, TILE_MAP, TILE_ORDER } = getData();
    const counts = toCountMap(concealedCodes);
    const orderedCodes = TILE_TYPES.map(t => t.code);
    const results = [];
    const seen = new Set();

    let currentPair = null;

    function extractMelds(currentMelds) {
      let firstCode = null;
      for (let i = 0; i < orderedCodes.length; i++) {
        const c = orderedCodes[i];
        if ((counts[c] || 0) > 0) {
          firstCode = c;
          break;
        }
      }

      if (firstCode === null) {
        const sortedMelds = currentMelds.slice().sort((a, b) => {
          if (a.type !== b.type) return a.type === 'pong' ? -1 : 1;
          return TILE_ORDER[a.tiles[0]] - TILE_ORDER[b.tiles[0]];
        });
        const key = currentPair + '|' + sortedMelds.map(canonicalMeldKey).join(';');
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            pair: currentPair,
            melds: sortedMelds
          });
        }
        return;
      }

      // Try pong
      if (counts[firstCode] >= 3) {
        counts[firstCode] -= 3;
        currentMelds.push({
          type: 'pong',
          tiles: [firstCode, firstCode, firstCode]
        });
        extractMelds(currentMelds);
        currentMelds.pop();
        counts[firstCode] += 3;
      }

      // Try chow (number suits only)
      const def = TILE_MAP[firstCode];
      if (def && !def.isHonor && def.num <= 7) {
        const c2 = def.suit + (def.num + 1);
        const c3 = def.suit + (def.num + 2);
        if ((counts[c2] || 0) > 0 && (counts[c3] || 0) > 0) {
          counts[firstCode] -= 1;
          counts[c2] -= 1;
          counts[c3] -= 1;
          currentMelds.push({
            type: 'chow',
            tiles: [firstCode, c2, c3]
          });
          extractMelds(currentMelds);
          currentMelds.pop();
          counts[firstCode] += 1;
          counts[c2] += 1;
          counts[c3] += 1;
        }
      }
    }

    for (let i = 0; i < orderedCodes.length; i++) {
      const code = orderedCodes[i];
      if ((counts[code] || 0) >= 2) {
        currentPair = code;
        counts[code] -= 2;
        extractMelds([]);
        counts[code] += 2;
      }
    }

    return results;
  }

  /**
   * Given a concealed hand missing 1 tile (length % 3 === 1: 1, 4, 7, 10, 13, 16),
   * return all winning wait tiles, guarding against >4 own copies.
   */
  function getWaitsForTenpaiHand(concealedCodesMinusOne, visibleCountsMap) {
    if (!Array.isArray(concealedCodesMinusOne) || concealedCodesMinusOne.length % 3 !== 1) {
      return { waits: [], isPureSingleWait: false };
    }

    const { TILE_TYPES } = getData();
    const ownCounts = toCountMap(concealedCodesMinusOne);
    const guardCounts = visibleCountsMap || ownCounts;
    const waits = [];

    for (let i = 0; i < TILE_TYPES.length; i++) {
      const t = TILE_TYPES[i].code;
      if ((guardCounts[t] || 0) >= 4 || (ownCounts[t] || 0) >= 4) {
        continue;
      }
      const decomps = findAllWinningDecompositions(concealedCodesMinusOne.concat(t));
      if (decomps.length > 0) {
        const canBePairWait = decomps.some(d => d.pair === t);
        waits.push({
          tile: t,
          canBePairWait,
          decomps
        });
      }
    }

    const isPureSingleWait = waits.length === 1 && waits[0].canBePairWait;
    return { waits, isPureSingleWait };
  }

  /**
   * Analyze which single discards put the concealed hand into tenpai.
   */
  function analyzeDiscardTenpai(concealedCodes, ownMeldTiles, deckRemainingMap) {
    if (!Array.isArray(concealedCodes) || concealedCodes.length % 3 !== 2) {
      return [];
    }

    const remainingMap = deckRemainingMap || {};
    const seenDiscards = new Set();
    const entries = [];
    const meldCounts = toCountMap(ownMeldTiles || []);

    for (let i = 0; i < concealedCodes.length; i++) {
      const d = concealedCodes[i];
      if (seenDiscards.has(d)) continue;
      seenDiscards.add(d);

      const reduced = concealedCodes.slice(0, i).concat(concealedCodes.slice(i + 1));
      const guard = toCountMap(reduced);
      Object.keys(meldCounts).forEach(k => {
        guard[k] = (guard[k] || 0) + meldCounts[k];
      });

      const { waits, isPureSingleWait } = getWaitsForTenpaiHand(reduced, guard);
      if (waits.length === 0) continue;

      let totalRemaining = 0;
      const annotatedWaits = waits.map(w => {
        const rem = remainingMap[w.tile] || 0;
        totalRemaining += rem;
        return {
          tile: w.tile,
          remaining: rem,
          canBePairWait: w.canBePairWait
        };
      });

      entries.push({
        discard: d,
        waits: annotatedWaits,
        isSingleWait: isPureSingleWait,
        totalRemaining
      });
    }

    entries.sort((a, b) => {
      if (a.isSingleWait !== b.isSingleWait) return a.isSingleWait ? -1 : 1;
      if (a.totalRemaining !== b.totalRemaining) return b.totalRemaining - a.totalRemaining;
      return b.waits.length - a.waits.length;
    });

    return entries;
  }

  /**
   * Claim & Call helpers
   */
  function getChiOptions(concealedCodes, targetCode) {
    const def = getData().TILE_MAP[targetCode];
    if (!def || def.isHonor) return [];

    const counts = toCountMap(concealedCodes);
    const s = def.suit;
    const n = def.num;
    const candidates = [
      [n - 2, n - 1],
      [n - 1, n + 1],
      [n + 1, n + 2]
    ];

    const options = [];
    const seen = new Set();

    candidates.forEach(([a, b]) => {
      if (a < 1 || b > 9) return;
      const c1 = s + a;
      const c2 = s + b;
      if ((counts[c1] || 0) >= 1 && (counts[c2] || 0) >= 1) {
        const key = c1 + ',' + c2;
        if (!seen.has(key)) {
          seen.add(key);
          options.push({
            pairCodes: [c1, c2],
            tiles: sortCodes([c1, c2, targetCode])
          });
        }
      }
    });

    return options;
  }

  function canPon(concealedCodes, targetCode) {
    const counts = toCountMap(concealedCodes);
    return (counts[targetCode] || 0) >= 2;
  }

  function canMingKan(concealedCodes, targetCode) {
    const counts = toCountMap(concealedCodes);
    return (counts[targetCode] || 0) >= 3;
  }

  function getAnkanOptions(concealedCodes) {
    const counts = toCountMap(concealedCodes);
    return sortCodes(Object.keys(counts).filter(k => counts[k] >= 4));
  }

  function getKakanOptions(concealedCodes, melds) {
    const counts = toCountMap(concealedCodes);
    const out = [];
    (melds || []).forEach((m, idx) => {
      if (m.type === 'pon') {
        const code = m.tiles[0];
        if ((counts[code] || 0) >= 1) {
          out.push({ meldIndex: idx, code });
        }
      }
    });
    return out;
  }

  /**
   * Lightweight AI logic
   */
  function scoreTileSynergy(code, counts, roundWind) {
    const def = getData().TILE_MAP[code];
    const c = counts[code] || 0;
    let score = 0;

    if (c >= 4) score += 120;
    else if (c === 3) score += 90;
    else if (c === 2) score += 45;

    if (def.isHonor) {
      if (code === roundWind) score += 14;
      if (def.isDragon) score += 10;
      if (c === 1) score -= 18;
      return score;
    }

    const s = def.suit;
    const n = def.num;
    const nM2 = n - 2 >= 1 ? (counts[s + (n - 2)] || 0) : 0;
    const nM1 = n - 1 >= 1 ? (counts[s + (n - 1)] || 0) : 0;
    const nP1 = n + 1 <= 9 ? (counts[s + (n + 1)] || 0) : 0;
    const nP2 = n + 2 <= 9 ? (counts[s + (n + 2)] || 0) : 0;

    if (nM1 > 0 && nP1 > 0) score += 50;
    else if (nM2 > 0 && nM1 > 0) score += 48;
    else if (nP1 > 0 && nP2 > 0) score += 48;
    else if (nM1 > 0 || nP1 > 0) score += 22;
    else if (nM2 > 0 || nP2 > 0) score += 10;

    if (n >= 3 && n <= 7) score += 5;
    if (n === 1 || n === 9) score -= 4;
    return score;
  }

  function chooseAIDiscard(concealedCodes, melds, roundWind) {
    const counts = toCountMap(concealedCodes);
    let bestCode = concealedCodes[0];
    let lowest = Infinity;

    const unique = Array.from(new Set(concealedCodes));
    for (let i = 0; i < unique.length; i++) {
      const code = unique[i];
      // Slight random jitter for natural variety
      const val = scoreTileSynergy(code, counts, roundWind) + Math.random() * 4;
      if (val < lowest) {
        lowest = val;
        bestCode = code;
      }
    }

    // Prefer discarding a tile that puts AI into tenpai
    const meldTiles = [];
    (melds || []).forEach(m => m.tiles.forEach(t => meldTiles.push(t)));
    const tenpai = analyzeDiscardTenpai(concealedCodes, meldTiles, null);
    if (tenpai.length > 0) {
      return tenpai[0].discard;
    }

    return bestCode;
  }

  function decideAIClaim(aiPlayer, discardCode, roundWind, deckLength) {
    const concealed = aiPlayer.hand.map(t => t.code);

    // 1. Always Ron if winning
    if (findAllWinningDecompositions(concealed.concat(discardCode)).length > 0) {
      return { action: 'ron' };
    }

    // 2. Ming-kan if available & deck has replacement tile
    if (canMingKan(concealed, discardCode) && deckLength >= 1) {
      return { action: 'mingkan' };
    }

    // 3. Pon
    if (canPon(concealed, discardCode)) {
      const def = getData().TILE_MAP[discardCode];
      const chance = (def.isHonor || discardCode === roundWind || def.isTerminal) ? 0.78 : 0.48;
      if (Math.random() < chance) {
        return { action: 'pon' };
      }
    }

    // 4. Chi (avoid breaking existing pong/triplet)
    const chiOpts = getChiOptions(concealed, discardCode);
    if (chiOpts.length > 0) {
      const counts = toCountMap(concealed);
      const safeOpts = chiOpts.filter(opt => opt.pairCodes.every(c => (counts[c] || 0) < 3));
      if (safeOpts.length > 0 && Math.random() < 0.42) {
        return { action: 'chi', option: safeOpts[0] };
      }
    }

    return { action: 'pass' };
  }

  ns.Mahjong = {
    toCountMap,
    sortCodes,
    findAllWinningDecompositions,
    getWaitsForTenpaiHand,
    analyzeDiscardTenpai,
    getChiOptions,
    canPon,
    canMingKan,
    getAnkanOptions,
    getKakanOptions,
    chooseAIDiscard,
    decideAIClaim
  };
})(window.WuxiaMJ);
