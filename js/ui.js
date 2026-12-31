window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  const els = {};
  let speedMult = 1;
  let animEpoch = 0;
  let showAllCodex = false;

  function fmt(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  function fmtMult(m) {
    return Number.isInteger(m) ? String(m) : m.toFixed(1);
  }

  function wait(ms) {
    const epoch = animEpoch;
    const actual = Math.max(20, Math.floor(ms / speedMult));
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (epoch !== animEpoch) reject(new Error('ANIM_CANCELLED'));
        else resolve();
      }, actual);
    });
  }

  function cacheEls() {
    const ids = [
      'app', 'arenaWrap', 'arenaBgCanvas', 'arenaFxCanvas', 'tossedTileEl',
      'heroPanel', 'enemyPanel', 'heroSprite', 'enemySprite', 'heroTint', 'enemyTint',
      'deckDisplay', 'btnPresetToggle', 'presetDropdown', 'btnHelp', 'btnSpeed', 'btnMute',
      'playerDealerBadge', 'playerHpLag', 'playerHpFill', 'playerHpText',
      'enemyDealerBadge', 'enemyHpLag', 'enemyHpFill', 'enemyHpText',
      'windMedallionRound', 'windMedallionChar', 'windMedallionBoost',
      'enemyHandCount', 'enemyMelds',
      'zoneChip', 'calloutText', 'scoreHud', 'boxBase', 'boxMult', 'boxDmg',
      'valBase', 'valMult', 'valDmg', 'comboGroups', 'actionOverlay',
      'eyeCutin', 'cutinSprite', 'cutinKicker', 'cutinTitle',
      'playerMelds', 'playerHand', 'tenpaiTooltip',
      'skillsCount', 'skillsRow',
      'enemyRiver', 'playerRiver',
      'resultModal', 'resultIcon', 'resultTitle', 'resultDesc', 'resultNewSkills', 'resultStats', 'resultActions',
      'helpModal', 'btnCloseHelp', 'btnToggleSpoilers', 'movesTableBody', 'helpSkillsList',
      'codexProgress', 'skillsCodexProgress'
    ];
    ids.forEach(id => {
      els[id] = document.getElementById(id);
    });
  }

  function populateCodex() {
    const rows = [
      { lbl: '1 / 中', z: 'z5', p: 'p1', s: 's1', w: 'w1' },
      { lbl: '2 / 發', z: 'z6', p: 'p2', s: 's2', w: 'w2' },
      { lbl: '3 / 白', z: 'z7', p: 'p3', s: 's3', w: 'w3' },
      { lbl: '4 / 東', z: 'z1', p: 'p4', s: 's4', w: 'w4' },
      { lbl: '5 / 西', z: 'z3', p: 'p5', s: 's5', w: 'w5' },
      { lbl: '6 / 南', z: 'z2', p: 'p6', s: 's6', w: 'w6' },
      { lbl: '7 / 北', z: 'z4', p: 'p7', s: 's7', w: 'w7' },
      { lbl: '8', z: null, p: 'p8', s: 's8', w: 'w8' },
      { lbl: '9', z: null, p: 'p9', s: 's9', w: 'w9' }
    ];

    const { TILE_MAP, PATTERN_SKILLS } = ns.Data;
    const discovered = ns.Game.discoveredMoves;
    const learned = ns.Game.learnedSkills;

    els.codexProgress.textContent = `(${discovered.size} / 34)`;
    els.movesTableBody.innerHTML = '';
    rows.forEach(r => {
      const tr = document.createElement('tr');
      const cell = code => {
        if (!code) return '—';
        const d = TILE_MAP[code];
        const revealed = showAllCodex || discovered.has(code);
        if (!revealed) {
          return `<span class="undiscovered-cell">？？？ (${d.name})</span>`;
        }
        return `<strong>${d.moveName}</strong> <span style="color:#9ca3af">(${d.name}/${d.chipDmg})</span>`;
      };
      tr.innerHTML = `<td>${r.lbl}</td><td>${cell(r.z)}</td><td>${cell(r.p)}</td><td>${cell(r.s)}</td><td>${cell(r.w)}</td>`;
      els.movesTableBody.appendChild(tr);
    });

    els.skillsCodexProgress.textContent = `(${learned.size} / ${PATTERN_SKILLS.length})`;
    els.helpSkillsList.innerHTML = '';
    PATTERN_SKILLS.forEach(sk => {
      const li = document.createElement('li');
      const revealed = showAllCodex || learned.has(sk.id);
      if (revealed) {
        li.innerHTML = `<strong>${sk.icon} ${sk.name}</strong> － ${sk.summary}`;
      } else {
        li.innerHTML = `<span class="skill-unknown">？？？ － 尚未領悟（${sk.patternLabel}）</span>`;
      }
      els.helpSkillsList.appendChild(li);
    });

    els.btnToggleSpoilers.textContent = showAllCodex ? '僅顯示已發現' : '顯示全部圖鑑';
  }

  function createTileEl(code, opts) {
    const o = opts || {};
    const def = ns.Data.TILE_MAP[code];
    const windCode = ns.Game.getCurrentWind().code;

    const el = document.createElement('div');
    el.className = 'mj-tile';
    if (o.mini) el.classList.add('mini');
    if (o.drawnGap) el.classList.add('drawn-gap');
    if (o.tenpaiReady) el.classList.add('tenpai-ready');
    if (code === windCode && !o.mini) el.classList.add('wind-boost');
    el.title = def.name;
    el.innerHTML = ns.TileSVG.renderSVG(code);
    return el;
  }

  function setCallout(text, zone, tier) {
    els.calloutText.textContent = text;
    els.calloutText.className = 'callout-main';
    if (tier) els.calloutText.classList.add(`tier-${tier}`);
    if (zone) {
      els.zoneChip.textContent = ns.Data.ZONE_LABELS[zone] || '';
      els.zoneChip.className = `zone-chip zone-${zone}`;
    } else {
      els.zoneChip.className = 'zone-chip hidden';
    }
  }

  function popBox(el) {
    el.classList.remove('box-pop');
    void el.offsetWidth;
    el.classList.add('box-pop');
    setTimeout(() => el.classList.remove('box-pop'), 220);
  }

  async function showCutin(side, kicker, title, ms, isEnlighten) {
    ns.Audio.playCutin();
    await ns.Arena.showEyeCutin(side, kicker, title, ms || 1000, isEnlighten);
  }

  function renderHeader() {
    const game = ns.Game;
    const wind = game.getCurrentWind();
    els.deckDisplay.textContent = `牌山：${game.deck.length}`;
    els.windMedallionRound.textContent = `第 ${game.roundNumber} 局`;
    els.windMedallionChar.textContent = wind.shortName;
    els.windMedallionBoost.textContent = '風 ×1.5';
  }

  function renderFighters() {
    const game = ns.Game;
    const p = game.player;
    const e = game.enemy;

    const pPct = (p.hp / p.maxHp) * 100;
    els.playerHpFill.style.width = `${pPct}%`;
    els.playerHpLag.style.width = `${pPct}%`;
    els.playerHpText.textContent = `${fmt(p.hp)} / ${fmt(p.maxHp)}`;
    els.playerDealerBadge.textContent = game.firstMover === 'player' ? '先手' : '後手';

    const ePct = (e.hp / e.maxHp) * 100;
    els.enemyHpFill.style.width = `${ePct}%`;
    els.enemyHpLag.style.width = `${ePct}%`;
    els.enemyHpText.textContent = `${fmt(e.hp)} / ${fmt(e.maxHp)}`;
    els.enemyDealerBadge.textContent = game.firstMover === 'enemy' ? '先手' : '後手';
    els.enemyHandCount.textContent = `暗牌 ${e.hand.length} 張`;

    els.enemyMelds.innerHTML = '';
    e.melds.forEach(m => {
      const chip = document.createElement('span');
      chip.className = 'mini-meld-chip';
      const label = m.type === 'ankan' ? '暗槓' : m.type === 'chi' ? '吃' : m.type === 'pon' ? '碰' : '槓';
      chip.textContent = `${label}・${ns.Data.TILE_MAP[m.tiles[0]].name}`;
      els.enemyMelds.appendChild(chip);
    });

    if (ns.Arena.heroImg) {
      ns.Arena.setKO('player', p.hp <= 0);
      ns.Arena.setKO('enemy', e.hp <= 0);
    }
  }

  function renderSkillsRow() {
    const game = ns.Game;
    const total = ns.Data.PATTERN_SKILLS.length;
    els.skillsCount.textContent = `${game.learnedSkills.size} / ${total}`;
    els.skillsRow.innerHTML = '';

    if (game.learnedSkills.size === 0) {
      const empty = document.createElement('span');
      empty.className = 'skills-empty';
      empty.textContent = '尚未領悟牌型武功 — 胡出特殊牌型（三暗刻、平胡、清一色、大三元…）即可領悟絕學！';
      els.skillsRow.appendChild(empty);
      return;
    }

    game.learnedSkills.forEach(id => {
      const sk = ns.Data.PATTERN_SKILL_MAP[id];
      if (!sk) return;
      const card = document.createElement('div');
      card.className = 'skill-card';
      card.dataset.id = id;
      if (game.recentlyLearnedIds.has(id)) card.classList.add('skill-new');

      card.innerHTML = `
        <span class="skill-icon">${sk.icon}</span>
        <div class="skill-body">
          <span class="skill-name">${sk.name}</span>
          <span class="skill-effect">－${sk.summary}</span>
        </div>
        ${game.recentlyLearnedIds.has(id) ? '<span class="skill-badge-new">新領悟</span>' : ''}
      `;
      els.skillsRow.appendChild(card);
    });
  }

  function highlightSkillCard(id) {
    document.querySelectorAll('.skill-card.skill-trigger').forEach(el => el.classList.remove('skill-trigger'));
    if (!id) return;
    const el = els.skillsRow.querySelector(`.skill-card[data-id="${id}"]`);
    if (el) {
      el.classList.add('skill-trigger');
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  function renderRivers() {
    const game = ns.Game;
    const pending = game.pendingDiscard;

    function fillRiver(el, side, list) {
      el.innerHTML = '';
      list.forEach((tile, idx) => {
        const def = ns.Data.TILE_MAP[tile.code];
        const div = document.createElement('div');
        div.className = 'river-svg-tile';
        if (pending && pending.actor === side && idx === list.length - 1) {
          div.classList.add('latest');
        }
        div.title = def.name;
        div.innerHTML = ns.TileSVG.renderSVG(tile.code);
        el.appendChild(div);
      });
    }

    fillRiver(els.enemyRiver, 'enemy', game.enemy.discards);
    fillRiver(els.playerRiver, 'player', game.player.discards);
  }

  function renderMelds(container, melds) {
    container.innerHTML = '';
    const typeLabels = {
      chi: '吃',
      pon: '碰',
      mingkan: '明槓',
      ankan: '暗槓',
      kakan: '加槓'
    };
    melds.forEach(m => {
      const box = document.createElement('div');
      box.className = 'meld-box';
      const row = document.createElement('div');
      row.className = 'meld-box-tiles';
      m.tiles.forEach(c => row.appendChild(createTileEl(c, { mini: true })));
      box.appendChild(row);
      const lbl = document.createElement('span');
      lbl.className = 'meld-box-lbl';
      lbl.textContent = typeLabels[m.type] || m.type;
      box.appendChild(lbl);
      container.appendChild(box);
    });
  }

  function renderPlayerHand(turnActions) {
    const game = ns.Game;
    renderMelds(els.playerMelds, game.player.melds);

    els.playerHand.innerHTML = '';
    const tenpaiMap = (turnActions && turnActions.tenpaiMap) || {};
    const hand = game.player.hand;

    hand.forEach((tile, idx) => {
      const isLastDrawn = game.phase === 'player_turn' && tile.uid === game.player.lastDrawnUid && idx === hand.length - 1;
      const tp = tenpaiMap[tile.code];
      const el = createTileEl(tile.code, {
        drawnGap: isLastDrawn,
        tenpaiReady: Boolean(tp)
      });

      el.addEventListener('click', () => {
        if (game.phase !== 'player_turn') return;
        els.tenpaiTooltip.classList.add('hidden');
        handlePlayerDiscard(tile.uid);
      });

      if (tp) {
        el.addEventListener('mouseenter', () => {
          const wText = tp.waits.map(w => `${ns.Data.TILE_MAP[w.tile].name}(${w.remaining})`).join('、');
          els.tenpaiTooltip.textContent = `${tp.isSingleWait ? '⚡ 單吊聽：' : '🔥 棄後聽：'}${wText}`;
          els.tenpaiTooltip.classList.remove('hidden');
        });
        el.addEventListener('mouseleave', () => {
          els.tenpaiTooltip.classList.add('hidden');
        });
      }

      els.playerHand.appendChild(el);
    });
  }

  function renderContextualActions(turnActions) {
    const game = ns.Game;
    els.actionOverlay.innerHTML = '';

    if (game.phase === 'player_claim' && game.pendingDiscard && game.pendingClaims) {
      const c = game.pendingClaims;
      const def = ns.Data.TILE_MAP[game.pendingDiscard.tile.code];
      if (c.canRon) {
        const b = document.createElement('button');
        b.className = 'btn btn-hu';
        b.textContent = `🔥 榮胡反殺！（${fmt(c.ronResult.finalDamage)}）`;
        b.addEventListener('click', () => handlePlayerClaim('ron'));
        els.actionOverlay.appendChild(b);
      }
      if (c.canMingKan) {
        const b = document.createElement('button');
        b.className = 'btn btn-parry';
        b.textContent = '🛡️ 招架・明槓';
        b.addEventListener('click', () => handlePlayerClaim('mingkan'));
        els.actionOverlay.appendChild(b);
      }
      if (c.canPon) {
        const b = document.createElement('button');
        b.className = 'btn btn-parry';
        b.textContent = `🛡️ 招架・碰（${def.name}）`;
        b.addEventListener('click', () => handlePlayerClaim('pon'));
        els.actionOverlay.appendChild(b);
      }
      c.chiOptions.forEach(opt => {
        const names = opt.tiles.map(code => ns.Data.TILE_MAP[code].char).join('');
        const b = document.createElement('button');
        b.className = 'btn btn-parry';
        b.textContent = `🛡️ 招架・吃（${names}）`;
        b.addEventListener('click', () => handlePlayerClaim('chi', opt));
        els.actionOverlay.appendChild(b);
      });
      const passBtn = document.createElement('button');
      passBtn.className = 'btn btn-pass';
      passBtn.textContent = '硬接此招';
      passBtn.addEventListener('click', () => handlePlayerClaim('pass'));
      els.actionOverlay.appendChild(passBtn);
      els.actionOverlay.classList.remove('hidden');
      return;
    }

    if (game.phase === 'player_turn' && turnActions) {
      let hasSpecial = false;
      if (turnActions.canZimo) {
        hasSpecial = true;
        const b = document.createElement('button');
        b.className = 'btn btn-hu';
        b.textContent = `⚔️ 自摸胡牌！（${fmt(turnActions.zimoResult.finalDamage)}）`;
        b.addEventListener('click', () => handlePlayerZimo(turnActions.zimoResult));
        els.actionOverlay.appendChild(b);
      }
      turnActions.ankanOptions.forEach(code => {
        hasSpecial = true;
        const def = ns.Data.TILE_MAP[code];
        const b = document.createElement('button');
        b.className = 'btn btn-kan';
        b.textContent = `⚡ 暗槓（${def.name}）`;
        b.addEventListener('click', () => handlePlayerAnkan(code));
        els.actionOverlay.appendChild(b);
      });
      turnActions.kakanOptions.forEach(opt => {
        hasSpecial = true;
        const def = ns.Data.TILE_MAP[opt.code];
        const b = document.createElement('button');
        b.className = 'btn btn-kan';
        b.textContent = `⚡ 加槓（${def.name}）`;
        b.addEventListener('click', () => handlePlayerKakan(opt.meldIndex, opt.code));
        els.actionOverlay.appendChild(b);
      });
      els.actionOverlay.classList.toggle('hidden', !hasSpecial);
      return;
    }

    els.actionOverlay.classList.add('hidden');
  }

  function renderResultModal() {
    const game = ns.Game;
    if (game.phase !== 'round_over' && game.phase !== 'match_over') {
      els.resultModal.classList.add('hidden');
      return;
    }

    els.resultActions.innerHTML = '';
    els.resultNewSkills.classList.add('hidden');
    els.resultNewSkills.innerHTML = '';

    const sum = game.lastRoundSummary;
    if (sum && sum.newlyLearnedSkills && sum.newlyLearnedSkills.length > 0) {
      els.resultNewSkills.classList.remove('hidden');
      els.resultNewSkills.innerHTML = '<strong>✨ 本局領悟新武功！</strong>' +
        sum.newlyLearnedSkills.map(s => `<div>${s.icon} <strong>${s.name}</strong> － ${s.summary}</div>`).join('');
    }

    if (game.phase === 'match_over') {
      const pWon = game.winner === 'player';
      els.resultIcon.textContent = pWon ? '🏆' : '💀';
      els.resultTitle.textContent = pWon ? '武林稱霸・擊倒煞手！' : '力竭敗北・煞手勝出';
      els.resultDesc.textContent = pWon
        ? `歷經 ${game.roundNumber} 局風戰，成功擊倒【黑風煞手】！`
        : `【黑風煞手】尚餘 ${fmt(game.enemy.hp)} 血量，再接再厲！`;

      els.resultStats.innerHTML = `
        <div class="res-stat"><span>經歷局數</span><strong>${game.roundNumber} 局</strong></div>
        <div class="res-stat"><span>最高單局傷</span><strong>${fmt(game.stats.maxHit)}</strong></div>
        <div class="res-stat"><span>領悟武功</span><strong>${game.learnedSkills.size} / ${ns.Data.PATTERN_SKILLS.length}</strong></div>
        <div class="res-stat"><span>圖鑑發現</span><strong>${game.discoveredMoves.size} / 34</strong></div>
      `;

      const retry = document.createElement('button');
      retry.className = 'btn btn-hu';
      retry.textContent = '再戰一場';
      retry.addEventListener('click', () => startNewMatch(null));
      els.resultActions.appendChild(retry);
      els.resultModal.classList.remove('hidden');
      return;
    }

    const nextWind = ns.Data.WINDS[(game.windIndex + 1) % ns.Data.WINDS.length];
    if (sum.type === 'draw') {
      els.resultIcon.textContent = '🌬️';
      els.resultTitle.textContent = `${sum.windName}・流局未分勝負`;
      els.resultDesc.textContent = `牌山已空，雙方保留血量換風進入【${nextWind.name}】。`;
    } else {
      const wName = sum.winnerSide === 'player' ? '江湖少俠' : '黑風煞手';
      els.resultIcon.textContent = sum.winnerSide === 'player' ? '⚔️' : '🩸';
      els.resultTitle.textContent = `${wName}・${sum.ultimateName}`;
      els.resultDesc.textContent = `造成 ${fmt(sum.damage)} 傷害！換風進入【${nextWind.name}】。`;
    }

    els.resultStats.innerHTML = `
      <div class="res-stat"><span>少俠剩餘 HP</span><strong>${fmt(game.player.hp)}</strong></div>
      <div class="res-stat"><span>煞手剩餘 HP</span><strong>${fmt(game.enemy.hp)}</strong></div>
    `;

    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn btn-kan';
    nextBtn.textContent = `🌬️ 換風進入【${nextWind.name}】`;
    nextBtn.addEventListener('click', () => {
      ns.Audio.playWindChange();
      game.advanceWindRound();
      ns.Arena.resetFighters();
      els.resultModal.classList.add('hidden');
      els.scoreHud.classList.add('hidden');
      renderAll();
      if (game.phase === 'ai_turn') runAITurn(true);
    });
    els.resultActions.appendChild(nextBtn);
    els.resultModal.classList.remove('hidden');
  }

  function renderAll() {
    const game = ns.Game;
    renderHeader();
    renderFighters();
    renderSkillsRow();
    renderRivers();
    const turnActions = game.phase === 'player_turn' ? game.getPlayerTurnActions() : null;
    renderPlayerHand(turnActions);
    renderContextualActions(turnActions);
    renderResultModal();
  }

  async function animateHuCombo(winnerSide, winResult) {
    const game = ns.Game;
    const loserSide = game.getOtherSide(winnerSide);
    game.phase = 'animating';
    els.actionOverlay.classList.add('hidden');
    renderAll();

    // 1. Eye-level Cut-in for Ultimate Move
    await showCutin(
      winnerSide,
      winnerSide === 'player' ? '少俠奧義' : '煞手奧義',
      `【${winResult.ultimateName}】`,
      1020,
      false
    );

    // 2. Golden Enlightenment eye Cut-in for newly comprehended skills
    if (winnerSide === 'player' && winResult.newlyLearnedSkills && winResult.newlyLearnedSkills.length > 0) {
      for (const sk of winResult.newlyLearnedSkills) {
        await showCutin('player', '領悟絕學！', `【領悟・${sk.name}】`, 1050, true);
        game.unlockSkills([sk.id]);
        renderSkillsRow();
        highlightSkillCard(sk.id);
        setCallout(`領悟新武功：${sk.name}－${sk.summary}`, null, 'legendary');
        await wait(420);
      }
    }

    els.scoreHud.classList.remove('hidden');
    els.comboGroups.innerHTML = '';
    els.comboGroups.classList.remove('hidden');

    winResult.allMelds.forEach((m, idx) => {
      const g = document.createElement('span');
      g.className = 'combo-grp';
      g.dataset.idx = String(idx);
      const first = ns.Data.TILE_MAP[m.tiles[0]];
      g.textContent = m.type === 'chi' || m.type === 'chow'
        ? `${first.char}連招`
        : `${first.name}${m.tiles.length === 4 ? '×4' : '×3'}`;
      els.comboGroups.appendChild(g);
    });
    const pairG = document.createElement('span');
    pairG.className = 'combo-grp';
    pairG.dataset.idx = String(winResult.allMelds.length);
    pairG.textContent = `${ns.Data.TILE_MAP[winResult.pair].name}×2`;
    els.comboGroups.appendChild(pairG);

    els.valBase.textContent = '0';
    els.valMult.textContent = '1';
    els.valDmg.textContent = '0';

    let comboIdx = 0;
    let hitNumber = 0;

    for (let i = 0; i < winResult.steps.length; i++) {
      const step = winResult.steps[i];
      highlightSkillCard(null);
      els.comboGroups.querySelectorAll('.combo-grp.grp-active').forEach(el => el.classList.remove('grp-active'));

      if (typeof step.groupIndex === 'number') {
        const grpEl = els.comboGroups.querySelector(`.combo-grp[data-idx="${step.groupIndex}"]`);
        if (grpEl) grpEl.classList.add('grp-active');
      }
      if (step.skillId) highlightSkillCard(step.skillId);

      const prevBase = Number(els.valBase.textContent.replace(/,/g, '')) || 0;
      const prevMult = Number(els.valMult.textContent) || 1;
      els.valBase.textContent = fmt(step.runningBase);
      els.valMult.textContent = fmtMult(step.runningMult);
      els.valDmg.textContent = fmt(Math.round(step.runningBase * step.runningMult));
      if (step.runningBase !== prevBase) popBox(els.boxBase);
      if (step.runningMult !== prevMult) popBox(els.boxMult);

      if (step.phase === 'combo') {
        hitNumber++;
        const grp = step.groupIndex < winResult.allMelds.length
          ? winResult.allMelds[step.groupIndex]
          : { tiles: [winResult.pair] };
        const leadTile = grp.tiles[Math.min(1, grp.tiles.length - 1)];
        grp.tiles.forEach(t => game.recordMoveDiscovered(t));

        setCallout(`${step.label}：${step.moveCallout} (+${step.deltaBase})`, step.hitZone, step.tier);
        await ns.Arena.playComboHit(winnerSide, leadTile, hitNumber, step.tier === 'big', {
          onImpact: () => {
            ns.Audio.playHit(step.hitZone, step.tier === 'big');
            ns.Audio.playScoreTick(comboIdx++, step.tier);
          }
        });
      } else if (step.multFactor) {
        setCallout(`${step.label}：${step.detail}`, null, step.tier);
        ns.Audio.playMultBurst(step.tier);
        ns.Arena.addShake(14);
        await wait(520);
      } else {
        setCallout(`${step.label}：${step.detail}`, null, step.tier);
        ns.Audio.playScoreTick(comboIdx++, step.tier);
        await wait(380);
      }
    }

    highlightSkillCard(null);
    els.comboGroups.querySelectorAll('.combo-grp.grp-active').forEach(el => el.classList.remove('grp-active'));
    setCallout(`💥 ${winResult.ultimateName}！造成 ${fmt(winResult.finalDamage)} 傷害！`, 'mid', 'legendary');
    popBox(els.boxDmg);

    await ns.Arena.playUltimateSlam(winnerSide, {
      onImpact: () => {
        ns.Audio.playFinalSlam(winResult.finalDamage);
        game.applyDamage(loserSide, winResult.finalDamage);
        ns.Arena.spawnFloat(loserSide, `-${fmt(winResult.finalDamage)}`, 'dmg');
        renderFighters();
      }
    });

    await wait(500);
    els.comboGroups.classList.add('hidden');
    els.scoreHud.classList.add('hidden');

    game.finishRoundByHu(winnerSide, winResult);
    if (game.phase === 'match_over') {
      if (game.winner === 'player') ns.Audio.playVictory();
      else ns.Audio.playDefeat();
    }
    renderAll();
  }

  async function handlePlayerDiscard(uid) {
    const game = ns.Game;
    if (game.phase !== 'player_turn') return;
    game.phase = 'animating';
    const info = game.discardTile('player', uid);
    if (!info) return;
    renderAll();

    try {
      const def = ns.Data.TILE_MAP[info.tile.code];
      ns.Audio.playClick();

      await ns.Arena.playTileToss('player', info.tile.code, {
        onGlow: () => setCallout(`少俠【${def.name}・${def.moveName}】`, info.zone, info.isWindBoost ? 'big' : '')
      });

      const aiDecision = ns.Mahjong.decideAIClaim(
        game.enemy,
        info.tile.code,
        game.getCurrentWind().code,
        game.deck.length
      );

      if (aiDecision.action === 'ron') {
        setCallout(`煞手識破【${def.moveName}】，反手榮胡！`, info.zone, 'epic');
        ns.Audio.playParry();
        ns.Arena.spawnFloat('enemy', '榮胡反殺！', 'parry');
        await wait(420);
        const aiWin = game.evaluateWinForSide('enemy', info.tile.code, false);
        game.popPendingDiscardFromRiver();
        await animateHuCombo('enemy', aiWin);
        return;
      }

      if (aiDecision.action === 'mingkan' || aiDecision.action === 'pon' || aiDecision.action === 'chi') {
        let cRes;
        if (aiDecision.action === 'mingkan') {
          cRes = game.executeMingKan('enemy', info.tile);
          setCallout(`煞手招架・明槓【${def.moveName}】！`, info.zone, 'big');
          await ns.Arena.playParryAndCounter('player', info.tile.code, 'enemy', info.tile.code, 'mingkan', {
            onParry: () => ns.Audio.playParry(),
            onCounterImpact: () => {
              ns.Audio.playHit(cRes.zone, true);
              game.applyDamage('player', cRes.counterDmg);
              ns.Arena.spawnFloat('player', `-${fmt(cRes.counterDmg)}`, 'dmg');
              renderFighters();
            }
          });
          if (game.phase === 'match_over') { ns.Audio.playDefeat(); renderAll(); return; }
          if (!cRes.replacement) { game.finishRoundByDraw(); renderAll(); return; }
        } else {
          cRes = aiDecision.action === 'pon'
            ? game.executePon('enemy', info.tile)
            : game.executeChi('enemy', info.tile, aiDecision.option.pairCodes);
          const counterCode = cRes.meldTiles[Math.min(1, cRes.meldTiles.length - 1)];
          setCallout(`煞手${cRes.callout}`, cRes.zone, aiDecision.action === 'pon' ? 'big' : '');
          await ns.Arena.playParryAndCounter('player', info.tile.code, 'enemy', counterCode, aiDecision.action, {
            onParry: () => ns.Audio.playParry(),
            onCounterImpact: () => {
              ns.Audio.playHit(cRes.zone, aiDecision.action === 'pon');
              game.applyDamage('player', cRes.counterDmg);
              ns.Arena.spawnFloat('player', `-${fmt(cRes.counterDmg)}`, 'dmg');
              renderFighters();
            }
          });
          if (game.phase === 'match_over') { ns.Audio.playDefeat(); renderAll(); return; }
        }
        renderRivers();
        renderFighters();
        game.phase = 'ai_turn';
        await runAITurn(true);
        return;
      }

      await ns.Arena.playDiscardAttack('player', info.tile.code, {
        heavy: def.chipDmg >= 180 || info.isWindBoost,
        onImpact: () => {
          ns.Audio.playHit(info.zone, def.chipDmg >= 180 || info.isWindBoost);
          game.applyDamage('enemy', info.chipDmg);
          ns.Arena.spawnFloat('enemy', `-${fmt(info.chipDmg)}`, 'dmg');
          renderFighters();
        }
      });

      game.pendingDiscard = null;
      game.pendingClaims = null;
      if (game.phase === 'match_over') { ns.Audio.playVictory(); renderAll(); return; }

      game.phase = 'ai_turn';
      await runAITurn(false);
    } catch (e) {
      if (e.message !== 'ANIM_CANCELLED') console.error(e);
    }
  }

  async function handlePlayerClaim(action, chiOpt) {
    const game = ns.Game;
    if (game.phase !== 'player_claim' || !game.pendingDiscard) return;
    const discardTile = game.pendingDiscard.tile;
    const info = game.pendingDiscard;
    const def = ns.Data.TILE_MAP[discardTile.code];
    game.phase = 'animating';
    els.actionOverlay.classList.add('hidden');

    try {
      if (action === 'pass') {
        await ns.Arena.dissolveHeldTile('enemy');
        setCallout(`少俠硬接【${def.moveName}】！`, def.zone, info.isWindBoost ? 'big' : '');
        await ns.Arena.playDiscardAttack('enemy', discardTile.code, {
          heavy: def.chipDmg >= 180 || info.isWindBoost,
          onImpact: () => {
            ns.Audio.playHit(def.zone, def.chipDmg >= 180 || info.isWindBoost);
            game.applyDamage('player', info.chipDmg);
            ns.Arena.spawnFloat('player', `-${fmt(info.chipDmg)}`, 'dmg');
            renderFighters();
          }
        });
        game.pendingDiscard = null;
        game.pendingClaims = null;
        if (game.phase === 'match_over') { ns.Audio.playDefeat(); renderAll(); return; }

        const drawn = game.drawFor('player', false);
        if (!drawn) { game.finishRoundByDraw(); renderAll(); return; }
        game.phase = 'player_turn';
        renderAll();
        return;
      }

      ns.Arena.clearHeldTile();

      if (action === 'ron') {
        ns.Audio.playParry();
        ns.Arena.spawnFloat('player', '榮胡反殺！', 'parry');
        await wait(320);
        const ronResult = game.evaluateWinForSide('player', discardTile.code, false);
        game.popPendingDiscardFromRiver();
        await animateHuCombo('player', ronResult);
        return;
      }

      if (action === 'mingkan') {
        const cRes = game.executeMingKan('player', discardTile);
        renderAll();
        await showCutin('player', '招架破防', cRes.cutinTitle, 820, false);
        setCallout(cRes.callout, cRes.zone, 'epic');
        await ns.Arena.playParryAndCounter('enemy', discardTile.code, 'player', discardTile.code, 'mingkan', {
          onParry: () => ns.Audio.playParry(),
          onCounterImpact: () => {
            ns.Audio.playHit(cRes.zone, true);
            game.applyDamage('enemy', cRes.counterDmg);
            ns.Arena.spawnFloat('enemy', `-${fmt(cRes.counterDmg)}`, 'dmg');
            renderFighters();
          }
        });
        if (game.phase === 'match_over') { ns.Audio.playVictory(); renderAll(); return; }
        if (!cRes.replacement) { game.finishRoundByDraw(); renderAll(); return; }
        game.phase = 'player_turn';
        renderAll();
        return;
      }

      const cRes = action === 'pon'
        ? game.executePon('player', discardTile)
        : game.executeChi('player', discardTile, chiOpt.pairCodes);
      const counterCode = cRes.meldTiles[Math.min(1, cRes.meldTiles.length - 1)];
      renderAll();
      setCallout(cRes.callout, cRes.zone, action === 'pon' ? 'big' : '');

      await ns.Arena.playParryAndCounter('enemy', discardTile.code, 'player', counterCode, action, {
        onParry: () => ns.Audio.playParry(),
        onCounterImpact: () => {
          ns.Audio.playHit(cRes.zone, action === 'pon');
          game.applyDamage('enemy', cRes.counterDmg);
          ns.Arena.spawnFloat('enemy', `-${fmt(cRes.counterDmg)}`, 'dmg');
          renderFighters();
        }
      });

      if (game.phase === 'match_over') { ns.Audio.playVictory(); renderAll(); return; }
      game.phase = 'player_turn';
      renderAll();
    } catch (e) {
      if (e.message !== 'ANIM_CANCELLED') console.error(e);
    }
  }

  async function handleKanSequence(side, res, code) {
    const game = ns.Game;
    const tgtSide = game.getOtherSide(side);
    renderAll();
    try {
      await showCutin(side, '秘招發動', res.cutinTitle, 900, false);
      setCallout(res.cutinTitle, res.zone, 'epic');
      let remaining = res.totalDmg;
      await ns.Arena.playKanRush(side, code, {
        onHit: idx => {
          const hitDmg = idx === 3 ? remaining : res.perHit;
          remaining -= hitDmg;
          ns.Audio.playHit(res.zone, idx === 3);
          game.applyDamage(tgtSide, hitDmg);
          ns.Arena.spawnFloat(tgtSide, `-${fmt(hitDmg)}`, 'dmg');
          renderFighters();
        }
      });
      if (game.phase === 'match_over') {
        if (game.winner === 'player') ns.Audio.playVictory();
        else ns.Audio.playDefeat();
        renderAll();
        return true;
      }
      if (!res.replacement) {
        game.finishRoundByDraw();
        renderAll();
        return true;
      }
      return false;
    } catch (e) {
      if (e.message !== 'ANIM_CANCELLED') console.error(e);
      return true;
    }
  }

  async function handlePlayerAnkan(code) {
    const game = ns.Game;
    if (game.phase !== 'player_turn') return;
    game.phase = 'animating';
    const res = game.executeAnkan('player', code);
    const ended = await handleKanSequence('player', res, code);
    if (!ended) { game.phase = 'player_turn'; renderAll(); }
  }

  async function handlePlayerKakan(meldIndex, code) {
    const game = ns.Game;
    if (game.phase !== 'player_turn') return;
    game.phase = 'animating';
    const res = game.executeKakan('player', meldIndex, code);
    if (!res) { game.phase = 'player_turn'; renderAll(); return; }
    const ended = await handleKanSequence('player', res, code);
    if (!ended) { game.phase = 'player_turn'; renderAll(); }
  }

  async function handlePlayerZimo(zimoResult) {
    const game = ns.Game;
    if (game.phase !== 'player_turn' || !zimoResult) return;
    try {
      await animateHuCombo('player', zimoResult);
    } catch (e) {
      if (e.message !== 'ANIM_CANCELLED') console.error(e);
    }
  }

  async function runAITurn(skipDraw) {
    const game = ns.Game;
    try {
      if (!skipDraw) {
        const drawn = game.drawFor('enemy', false);
        if (!drawn) { game.finishRoundByDraw(); renderAll(); return; }
      }
      renderHeader();
      renderFighters();
      setCallout('黑風煞手蓄勢待發…', null, '');
      await wait(360);

      const aiWin = game.evaluateWinForSide('enemy', null, true);
      if (aiWin) {
        await animateHuCombo('enemy', aiWin);
        return;
      }

      if (game.deck.length >= 1) {
        const ankans = ns.Mahjong.getAnkanOptions(game.enemy.hand.map(t => t.code));
        if (ankans.length > 0) {
          const res = game.executeAnkan('enemy', ankans[0]);
          const ended = await handleKanSequence('enemy', res, ankans[0]);
          if (ended) return;
          await runAITurn(true);
          return;
        }
      }

      let discardTileObj = null;
      if (game.enemyForceDiscard) {
        discardTileObj = game.enemy.hand.find(t => t.code === game.enemyForceDiscard) || null;
        game.enemyForceDiscard = null;
      }
      if (!discardTileObj) {
        const discardCode = ns.Mahjong.chooseAIDiscard(
          game.enemy.hand.map(t => t.code),
          game.enemy.melds,
          game.getCurrentWind().code
        );
        discardTileObj = game.enemy.hand.find(t => t.code === discardCode) || game.enemy.hand[0];
      }

      const info = game.discardTile('enemy', discardTileObj.uid);
      const def = ns.Data.TILE_MAP[info.tile.code];
      renderRivers();
      renderFighters();

      if (info.defenderClaims.hasAny) {
        await ns.Arena.playTileToss('enemy', info.tile.code, {
          hold: true,
          onGlow: () => setCallout(`煞手打出【${def.name}】！可立即招架反擊！`, info.zone, 'big')
        });
        game.phase = 'player_claim';
        renderAll();
        return;
      }

      await ns.Arena.playTileToss('enemy', info.tile.code, {
        onGlow: () => setCallout(`煞手【${def.name}・${def.moveName}】${info.isWindBoost ? '（場風×1.5！）' : ''}`, info.zone, info.isWindBoost ? 'big' : '')
      });

      await ns.Arena.playDiscardAttack('enemy', info.tile.code, {
        heavy: def.chipDmg >= 180 || info.isWindBoost,
        onImpact: () => {
          ns.Audio.playHit(info.zone, def.chipDmg >= 180 || info.isWindBoost);
          game.applyDamage('player', info.chipDmg);
          ns.Arena.spawnFloat('player', `-${fmt(info.chipDmg)}`, 'dmg');
          renderFighters();
        }
      });

      game.pendingDiscard = null;
      game.pendingClaims = null;
      if (game.phase === 'match_over') { ns.Audio.playDefeat(); renderAll(); return; }

      const pDrawn = game.drawFor('player', false);
      if (!pDrawn) { game.finishRoundByDraw(); renderAll(); return; }
      game.phase = 'player_turn';
      renderAll();
    } catch (e) {
      if (e.message !== 'ANIM_CANCELLED') console.error(e);
    }
  }

  function startNewMatch(presetKey) {
    animEpoch++;
    els.eyeCutin.classList.add('hidden');
    els.comboGroups.classList.add('hidden');
    els.scoreHud.classList.add('hidden');
    els.resultModal.classList.add('hidden');
    els.tenpaiTooltip.classList.add('hidden');
    ns.Game.initMatch(presetKey);
    ns.Arena.resetFighters();
    setCallout('江湖對決開始・單擊手牌出招', null, '');
    renderAll();
    if (ns.Game.phase === 'ai_turn') {
      runAITurn(true);
    }
  }

  function bindEvents() {
    els.btnPresetToggle.addEventListener('click', e => {
      e.stopPropagation();
      els.presetDropdown.classList.toggle('hidden');
    });
    document.addEventListener('click', () => els.presetDropdown.classList.add('hidden'));
    els.presetDropdown.querySelectorAll('button[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        els.presetDropdown.classList.add('hidden');
        ns.Audio.playClick();
        startNewMatch(key === 'normal' ? null : key);
      });
    });

    els.btnHelp.addEventListener('click', () => {
      ns.Audio.playClick();
      populateCodex();
      els.helpModal.classList.remove('hidden');
    });
    els.btnToggleSpoilers.addEventListener('click', () => {
      showAllCodex = !showAllCodex;
      populateCodex();
    });
    els.btnCloseHelp.addEventListener('click', () => els.helpModal.classList.add('hidden'));
    els.helpModal.addEventListener('click', e => {
      if (e.target === els.helpModal) els.helpModal.classList.add('hidden');
    });

    els.btnSpeed.addEventListener('click', () => {
      speedMult = speedMult === 1 ? 2 : 1;
      ns.Arena.setSpeed(speedMult);
      els.btnSpeed.textContent = `⏩ ${speedMult}×`;
    });

    els.btnMute.addEventListener('click', () => {
      const muted = ns.Audio.toggleMute();
      els.btnMute.textContent = muted ? '🔇' : '🔊';
    });
  }

  function init() {
    cacheEls();
    ns.Arena.init({
      wrapEl: els.arenaWrap,
      bgCanvas: els.arenaBgCanvas,
      fxCanvas: els.arenaFxCanvas,
      tossedTileEl: els.tossedTileEl,
      heroPanel: els.heroPanel,
      enemyPanel: els.enemyPanel,
      heroImg: els.heroSprite,
      enemyImg: els.enemySprite,
      heroTint: els.heroTint,
      enemyTint: els.enemyTint,
      cutinEl: els.eyeCutin,
      cutinImg: els.cutinSprite,
      cutinKicker: els.cutinKicker,
      cutinTitle: els.cutinTitle
    });
    bindEvents();
    startNewMatch(null);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window.WuxiaMJ);
