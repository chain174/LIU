window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  const SECT_COLORS = {
    z: { main: '#f59e0b', core: '#fef3c7', glow: 'rgba(245, 158, 11, 0.85)' },
    p: { main: '#38bdf8', core: '#e0f2fe', glow: 'rgba(56, 189, 248, 0.85)' },
    s: { main: '#10b981', core: '#d1fae5', glow: 'rgba(16, 185, 129, 0.85)' },
    w: { main: '#ef4444', core: '#fee2e2', glow: 'rgba(239, 68, 68, 0.85)' }
  };

  const SPRITE_PATHS = {
    hero_idle: 'assets/sprites/hero_idle.jpg',
    hero_attack: 'assets/sprites/hero_attack.jpg',
    hero_kick: 'assets/sprites/hero_kick.jpg',
    hero_parry: 'assets/sprites/hero_idle.jpg',
    hero_hurt: 'assets/sprites/hero_hurt.jpg',
    hero_cutin: 'assets/sprites/hero_cutin.jpg',
    enemy_idle: 'assets/sprites/enemy_idle.jpg',
    enemy_attack: 'assets/sprites/enemy_attack.jpg',
    enemy_kick: 'assets/sprites/enemy_kick.jpg',
    enemy_parry: 'assets/sprites/enemy_idle.jpg',
    enemy_hurt: 'assets/sprites/enemy_hurt.jpg',
    enemy_cutin: 'assets/sprites/enemy_attack.jpg'
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function isKickMove(tileCode) {
    if (!tileCode) return false;
    return tileCode[0] === 'w' || tileCode === 'p8' || tileCode === 'p9' || tileCode === 'z1';
  }

  const Arena = {
    bgCanvas: null,
    bgCtx: null,
    fxCanvas: null,
    fxCtx: null,
    tossedTileEl: null,
    wrapEl: null,
    heroPanel: null,
    enemyPanel: null,
    heroImg: null,
    enemyImg: null,
    heroTint: null,
    enemyTint: null,
    cutinEl: null,
    cutinImg: null,
    cutinKicker: null,
    cutinTitle: null,

    width: 1120,
    height: 332,
    dpr: 1,
    speedMult: 1,
    elapsed: 0,
    lastTs: 0,
    hitstop: 0,
    shakePower: 0,
    speedLinesAlpha: 0,
    speedLinesColor: 'rgba(255, 240, 190, 0.32)',

    koSide: { player: false, enemy: false },
    currentSrc: { player: '', enemy: '' },

    ambientParticles: [],
    sparks: [],
    effects: [],
    qiOrbs: [],
    floatingTexts: [],
    tossedTile: null,
    comboState: { side: 'player', count: 0, timer: 0, scale: 1 },

    init(refs) {
      this.wrapEl = refs.wrapEl;
      this.bgCanvas = refs.bgCanvas;
      this.bgCtx = refs.bgCanvas.getContext('2d');
      this.fxCanvas = refs.fxCanvas;
      this.fxCtx = refs.fxCanvas.getContext('2d');
      this.tossedTileEl = refs.tossedTileEl || null;
      this.heroPanel = refs.heroPanel;
      this.enemyPanel = refs.enemyPanel;
      this.heroImg = refs.heroImg;
      this.enemyImg = refs.enemyImg;
      this.heroTint = refs.heroTint;
      this.enemyTint = refs.enemyTint;
      this.cutinEl = refs.cutinEl;
      this.cutinImg = refs.cutinImg;
      this.cutinKicker = refs.cutinKicker;
      this.cutinTitle = refs.cutinTitle;

      // Preload all 12 sprites for instant flicker-free manga panel cuts
      Object.keys(SPRITE_PATHS).forEach(k => {
        const im = new Image();
        im.src = SPRITE_PATHS[k];
      });

      this.currentSrc.player = SPRITE_PATHS.hero_idle;
      this.currentSrc.enemy = SPRITE_PATHS.enemy_idle;

      this.ambientParticles = Array.from({ length: 22 }, (_, i) => ({
        x: Math.random(),
        y: Math.random(),
        vx: 0.02 + Math.random() * 0.03,
        vy: 0.025 + Math.random() * 0.035,
        size: 2.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.2,
        kind: i % 2 === 0 ? 'ember' : 'ink'
      }));

      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.lastTs = performance.now();
      const loop = ts => {
        const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        this.update(rawDt);
        this.render();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },

    resize() {
      if (!this.wrapEl) return;
      const rect = this.wrapEl.getBoundingClientRect();
      this.width = Math.max(600, Math.round(rect.width || 1120));
      this.height = Math.max(260, Math.round(rect.height || 332));
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      [this.bgCanvas, this.fxCanvas].forEach(c => {
        c.width = Math.round(this.width * this.dpr);
        c.height = Math.round(this.height * this.dpr);
      });
    },

    setSpeed(mult) {
      this.speedMult = mult === 2 ? 2 : 1;
    },

    delay(ms) {
      const actual = Math.max(20, Math.floor(ms / this.speedMult));
      return new Promise(resolve => setTimeout(resolve, actual));
    },

    setSprite(side, key) {
      const src = SPRITE_PATHS[key];
      if (!src || this.currentSrc[side] === src) return;
      this.currentSrc[side] = src;
      const img = side === 'player' ? this.heroImg : this.enemyImg;
      img.src = src;
    },

    setSplitRatio(heroPct) {
      this.heroPanel.style.flexBasis = `${heroPct}%`;
      this.enemyPanel.style.flexBasis = `${100 - heroPct}%`;
    },

    setPanelState(side, stateClass) {
      const panel = side === 'player' ? this.heroPanel : this.enemyPanel;
      panel.classList.remove('state-attack', 'state-hurt', 'state-parry', 'state-ko');
      if (stateClass) panel.classList.add(`state-${stateClass}`);
    },

    flashPanel(side, color, ms) {
      const tint = side === 'player' ? this.heroTint : this.enemyTint;
      tint.style.background = color || 'rgba(255,255,255,0.68)';
      tint.style.opacity = '1';
      setTimeout(() => {
        tint.style.opacity = '0';
      }, ms || 120);
    },

    resetFighters() {
      this.koSide.player = false;
      this.koSide.enemy = false;
      this.setSprite('player', 'hero_idle');
      this.setSprite('enemy', 'enemy_idle');
      this.setSplitRatio(50);
      this.setPanelState('player', null);
      this.setPanelState('enemy', null);
      this.speedLinesAlpha = 0;
      this.comboState.count = 0;
      this.comboState.timer = 0;
      this.effects = [];
      this.sparks = [];
      this.qiOrbs = [];
      this.tossedTile = null;
      if (this.tossedTileEl) {
        this.tossedTileEl.classList.add('hidden');
        this.tossedTileEl.innerHTML = '';
      }
      this.hideEyeCutin();
    },

    setKO(side, isKo) {
      this.koSide[side] = Boolean(isKo);
      if (isKo) {
        this.setSprite(side, side === 'player' ? 'hero_hurt' : 'enemy_hurt');
        this.setPanelState(side, 'ko');
      } else {
        this.setPanelState(side, null);
      }
    },

    addShake(power) {
      this.shakePower = Math.max(this.shakePower, power);
    },

    addHitstop(sec) {
      this.hitstop = Math.max(this.hitstop, sec / this.speedMult);
    },

    spawnSparks(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.9) * speed;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.24 + Math.random() * 0.3,
          maxLife: 0.54,
          size: 2.5 + Math.random() * 4.8,
          color: i % 3 === 0 ? '#ffffff' : color
        });
      }
    },

    spawnFloat(side, text, kind) {
      const x = side === 'player' ? this.width * 0.28 : this.width * 0.72;
      const y = this.height * 0.42;
      this.floatingTexts.push({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vy: kind === 'parry' ? -45 : -68,
        text,
        kind: kind || 'dmg',
        life: 1.05,
        maxLife: 1.05,
        scale: kind === 'dmg' ? 1.35 : 1.1
      });
    },

    bumpCombo(side, count) {
      this.comboState.side = side;
      this.comboState.count = count;
      this.comboState.timer = 1.65;
      this.comboState.scale = 1.6;
    },

    spawnEnlightenmentBurst(side) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      this.effects.push({
        type: 'shockRing',
        x: cx,
        y: cy,
        radius: 20,
        maxRadius: 260,
        color: '#fde047',
        life: 0.65,
        maxLife: 0.65
      });
      this.spawnSparks(cx, cy, '#fde047', 44, 420);
      this.addShake(11);
    },

    async showEyeCutin(side, kicker, title, ms, isEnlighten) {
      this.cutinImg.src = side === 'player' ? SPRITE_PATHS.hero_cutin : SPRITE_PATHS.enemy_cutin;
      this.cutinKicker.textContent = kicker;
      this.cutinTitle.textContent = title;
      this.cutinEl.className = 'eye-cutin' + (isEnlighten ? ' enlighten' : '') + (side === 'enemy' ? ' from-enemy' : '');
      this.speedLinesAlpha = 0.95;
      this.speedLinesColor = isEnlighten ? 'rgba(253, 224, 71, 0.45)' : (side === 'player' ? 'rgba(56, 189, 248, 0.42)' : 'rgba(239, 68, 68, 0.45)');
      if (isEnlighten) this.spawnEnlightenmentBurst(side);
      await this.delay(ms || 1000);
      this.hideEyeCutin();
    },

    hideEyeCutin() {
      this.cutinEl.classList.add('hidden');
    },

    spawnMoveVFX(attackerSide, defenderSide, tileCode, heavy) {
      const def = ns.Data.TILE_MAP[tileCode] || ns.Data.TILE_MAP.p4;
      const sectCol = SECT_COLORS[def.suit] || SECT_COLORS.z;
      const facing = attackerSide === 'player' ? 1 : -1;
      const hitX = defenderSide === 'player' ? this.width * 0.27 : this.width * 0.73;
      const hitY = def.zone === 'high' ? this.height * 0.34 : def.zone === 'low' ? this.height * 0.72 : this.height * 0.52;

      this.effects.push({
        type: 'shockRing',
        x: hitX,
        y: hitY,
        radius: 14,
        maxRadius: heavy ? 120 : 80,
        color: sectCol.main,
        life: 0.36,
        maxLife: 0.36
      });
      this.spawnSparks(hitX, hitY, sectCol.main, heavy ? 32 : 20, heavy ? 420 : 290);

      if (tileCode === 's4' || tileCode === 's8') {
        this.effects.push({ type: 'clawMarks', x: hitX, y: hitY, facing, color: sectCol.main, life: 0.42, maxLife: 0.42 });
      } else if (tileCode === 's9' || tileCode === 's7') {
        const count = tileCode === 's7' ? 3 : 1;
        const startX = attackerSide === 'player' ? this.width * 0.28 : this.width * 0.72;
        for (let i = 0; i < count; i++) {
          const oy = count === 3 ? (i - 1) * 30 : 0;
          this.effects.push({
            type: 'qiBeam',
            x1: startX, y1: hitY + oy * 0.35,
            x2: hitX + facing * 120, y2: hitY + oy,
            color: sectCol.main, core: sectCol.core,
            width: tileCode === 's9' ? 22 : 10,
            life: 0.36, maxLife: 0.36
          });
        }
      } else if (tileCode === 'p9') {
        this.effects.push({ type: 'palmPrint', x: hitX, y: hitY, color: sectCol.main, core: sectCol.core, life: 0.52, maxLife: 0.52 });
      } else if (tileCode === 'p7' || tileCode === 'z4' || tileCode === 'w7' || tileCode === 'w8' || tileCode === 'w9') {
        this.effects.push({
          type: 'slashArc',
          x: hitX, y: hitY,
          radius: tileCode === 'w9' ? 115 : 85,
          facing, low: tileCode === 'w8',
          color: sectCol.main, core: sectCol.core,
          life: 0.35, maxLife: 0.35
        });
      }
    },

    async playTileToss(side, tileCode, opts) {
      const o = opts || {};
      const w = this.width;
      const h = this.height;
      const def = ns.Data.TILE_MAP[tileCode] || ns.Data.TILE_MAP.p4;
      const sectCol = SECT_COLORS[def.suit] || SECT_COLORS.z;

      const startX = side === 'player' ? w * 0.45 : w * 0.72;
      const startY = side === 'player' ? h + 28 : 26;
      const hoverX = w * 0.5;
      const hoverY = h * 0.48;

      this.tossedTile = {
        code: tileCode,
        side,
        x: startX,
        y: startY,
        scale: 0.62,
        rot: side === 'player' ? -0.3 : 0.3,
        glow: 0,
        alpha: 1,
        color: sectCol.main,
        core: sectCol.core,
        raysRot: 0
      };

      if (this.tossedTileEl && ns.TileSVG) {
        this.tossedTileEl.innerHTML = `<div class="mj-tile">${ns.TileSVG.renderSVG(tileCode)}</div>`;
        this.tossedTileEl.classList.remove('hidden');
        this.syncTossedTileEl();
      }

      const flyMs = Math.max(80, 190 / this.speedMult);
      await new Promise(resolve => {
        const t0 = performance.now();
        const step = now => {
          if (!this.tossedTile) return resolve();
          const p = Math.min(1, (now - t0) / flyMs);
          const ease = 1 - Math.pow(1 - p, 3);
          const arcLift = Math.sin(p * Math.PI) * 44;
          this.tossedTile.x = lerp(startX, hoverX, ease);
          this.tossedTile.y = lerp(startY, hoverY, ease) - arcLift;
          this.tossedTile.scale = lerp(0.62, 1.24, ease);
          this.tossedTile.rot = lerp(side === 'player' ? -0.3 : 0.3, 0, ease);
          this.tossedTile.glow = ease * 0.75;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });

      if (this.tossedTile) {
        this.spawnSparks(hoverX, hoverY, sectCol.main, 12, 170);
        if (o.onGlow) o.onGlow();
        const glowMs = Math.max(90, 230 / this.speedMult);
        await new Promise(resolve => {
          const t0 = performance.now();
          const step = now => {
            if (!this.tossedTile) return resolve();
            const p = Math.min(1, (now - t0) / glowMs);
            this.tossedTile.glow = 0.8 + Math.sin(p * Math.PI) * 0.6;
            this.tossedTile.scale = 1.24 + Math.sin(p * Math.PI) * 0.14;
            this.tossedTile.raysRot += 0.14;
            if (p < 1) requestAnimationFrame(step);
            else resolve();
          };
          requestAnimationFrame(step);
        });
      }

      if (o.hold) return;
      await this.dissolveHeldTile(side);
    },

    async dissolveHeldTile(targetSide) {
      if (!this.tossedTile) return;
      const tt = this.tossedTile;
      const tx = targetSide === 'player' ? this.width * 0.25 : this.width * 0.75;
      const ty = this.height * 0.52;

      for (let i = 0; i < 20; i++) {
        this.qiOrbs.push({
          x: tt.x + (Math.random() - 0.5) * 34,
          y: tt.y + (Math.random() - 0.5) * 46,
          tx, ty,
          speed: 7 + Math.random() * 6,
          size: 3 + Math.random() * 4.5,
          color: i % 3 === 0 ? '#ffffff' : tt.color,
          life: 0.28 + Math.random() * 0.16,
          maxLife: 0.44
        });
      }
      this.spawnSparks(tt.x, tt.y, tt.color, 20, 250);

      const dMs = Math.max(60, 140 / this.speedMult);
      await new Promise(resolve => {
        const t0 = performance.now();
        const step = now => {
          if (!this.tossedTile) return resolve();
          const p = Math.min(1, (now - t0) / dMs);
          this.tossedTile.alpha = 1 - p;
          this.tossedTile.scale = lerp(1.24, 0.25, p);
          this.tossedTile.glow = 1.3 * (1 - p);
          if (p < 1) requestAnimationFrame(step);
          else {
            this.tossedTile = null;
            if (this.tossedTileEl) {
              this.tossedTileEl.classList.add('hidden');
              this.tossedTileEl.innerHTML = '';
            }
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
    },

    clearHeldTile() {
      this.tossedTile = null;
      if (this.tossedTileEl) {
        this.tossedTileEl.classList.add('hidden');
        this.tossedTileEl.innerHTML = '';
      }
    },

    syncTossedTileEl() {
      if (!this.tossedTileEl) return;
      if (!this.tossedTile) {
        if (!this.tossedTileEl.classList.contains('hidden')) {
          this.tossedTileEl.classList.add('hidden');
        }
        return;
      }
      const tt = this.tossedTile;
      const def = ns.Data.TILE_MAP[tt.code];
      const suitCol = (def && SECT_COLORS[def.suit]) || SECT_COLORS.z;
      this.tossedTileEl.style.transform =
        `translate3d(${tt.x.toFixed(1)}px, ${tt.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${tt.rot.toFixed(3)}rad) scale(${tt.scale.toFixed(3)})`;
      this.tossedTileEl.style.opacity = String(Math.max(0, tt.alpha));
      this.tossedTileEl.style.filter = tt.glow > 0.08
        ? `drop-shadow(0 0 ${(18 * tt.glow).toFixed(1)}px ${suitCol.main})`
        : 'none';
    },

    async playDiscardAttack(attackerSide, tileCode, opts) {
      const o = opts || {};
      const defenderSide = attackerSide === 'player' ? 'enemy' : 'player';
      const def = ns.Data.TILE_MAP[tileCode] || ns.Data.TILE_MAP.p4;
      const heavy = Boolean(o.heavy || def.chipDmg >= 180);
      const prefix = attackerSide === 'player' ? 'hero' : 'enemy';
      const tgtPrefix = defenderSide === 'player' ? 'hero' : 'enemy';

      // Split-screen dramatic attack cut!
      this.speedLinesAlpha = heavy ? 0.9 : 0.6;
      this.speedLinesColor = (SECT_COLORS[def.suit] || SECT_COLORS.z).glow;
      this.setSprite(attackerSide, `${prefix}_${isKickMove(tileCode) ? 'kick' : 'attack'}`);
      this.setPanelState(attackerSide, 'attack');
      this.setSplitRatio(attackerSide === 'player' ? 66 : 34);
      await this.delay(150);

      // IMPACT!
      this.setSprite(defenderSide, `${tgtPrefix}_hurt`);
      this.setPanelState(defenderSide, 'hurt');
      this.flashPanel(defenderSide, 'rgba(255,255,255,0.72)', 110);
      this.spawnMoveVFX(attackerSide, defenderSide, tileCode, heavy);
      this.addHitstop(heavy ? 0.08 : 0.045);
      this.addShake(heavy ? 12 : 7);
      if (o.onImpact) o.onImpact();

      await this.delay(heavy ? 360 : 280);

      // Return to split-screen idle face-off
      this.setSplitRatio(50);
      if (!this.koSide[attackerSide]) {
        this.setSprite(attackerSide, `${prefix}_idle`);
        this.setPanelState(attackerSide, null);
      }
      if (!this.koSide[defenderSide]) {
        this.setSprite(defenderSide, `${tgtPrefix}_idle`);
        this.setPanelState(defenderSide, null);
      }
    },

    async playParryAndCounter(attackerSide, incomingCode, defenderSide, counterCode, counterType, opts) {
      const o = opts || {};
      const atkPrefix = attackerSide === 'player' ? 'hero' : 'enemy';
      const defPrefix = defenderSide === 'player' ? 'hero' : 'enemy';

      // 1. Incoming attacker clashes against Defender's Parry panel!
      this.speedLinesAlpha = 0.8;
      this.setSprite(attackerSide, `${atkPrefix}_${isKickMove(incomingCode) ? 'kick' : 'attack'}`);
      this.setSprite(defenderSide, `${defPrefix}_parry`);
      this.setPanelState(attackerSide, 'attack');
      this.setPanelState(defenderSide, 'parry');
      this.setSplitRatio(defenderSide === 'player' ? 62 : 38);

      // Parry hexagon barrier right on the split seam!
      const cx = this.width * (defenderSide === 'player' ? 0.62 : 0.38);
      const cy = this.height * 0.52;
      this.effects.push({ type: 'parryBarrier', x: cx, y: cy, color: '#fde047', life: 0.48, maxLife: 0.48 });
      this.spawnSparks(cx, cy, '#fde047', 30, 380);
      this.spawnFloat(defenderSide, '招架！', 'parry');
      this.flashPanel(defenderSide, 'rgba(253,224,71,0.45)', 120);
      this.addHitstop(0.085);
      this.addShake(10);
      if (o.onParry) o.onParry();
      await this.delay(340);

      // 2. Counter strike cut!
      this.setSprite(defenderSide, `${defPrefix}_${isKickMove(counterCode) ? 'kick' : 'attack'}`);
      this.setSprite(attackerSide, `${atkPrefix}_hurt`);
      this.setPanelState(defenderSide, 'attack');
      this.setPanelState(attackerSide, 'hurt');
      this.setSplitRatio(defenderSide === 'player' ? 68 : 32);
      this.flashPanel(attackerSide, 'rgba(255,255,255,0.72)', 120);
      this.spawnMoveVFX(defenderSide, attackerSide, counterCode, counterType !== 'chi');
      this.addHitstop(0.08);
      this.addShake(counterType === 'mingkan' ? 15 : 11);
      if (o.onCounterImpact) o.onCounterImpact();
      await this.delay(380);

      this.setSplitRatio(50);
      if (!this.koSide[attackerSide]) {
        this.setSprite(attackerSide, `${atkPrefix}_idle`);
        this.setPanelState(attackerSide, null);
      }
      if (!this.koSide[defenderSide]) {
        this.setSprite(defenderSide, `${defPrefix}_idle`);
        this.setPanelState(defenderSide, null);
      }
    },

    async playKanRush(actorSide, tileCode, opts) {
      const o = opts || {};
      const tgtSide = actorSide === 'player' ? 'enemy' : 'player';
      const atkPrefix = actorSide === 'player' ? 'hero' : 'enemy';
      const tgtPrefix = tgtSide === 'player' ? 'hero' : 'enemy';
      const def = ns.Data.TILE_MAP[tileCode] || ns.Data.TILE_MAP.p4;

      this.speedLinesAlpha = 0.95;
      this.speedLinesColor = (SECT_COLORS[def.suit] || SECT_COLORS.z).glow;

      for (let i = 0; i < 4; i++) {
        const isLast = i === 3;
        const useKick = i % 2 === 1;
        this.setSprite(actorSide, `${atkPrefix}_${useKick ? 'kick' : 'attack'}`);
        this.setSprite(tgtSide, `${tgtPrefix}_hurt`);
        this.setPanelState(actorSide, 'attack');
        this.setPanelState(tgtSide, 'hurt');
        this.setSplitRatio(actorSide === 'player' ? (66 + i * 2) : (34 - i * 2));
        this.flashPanel(tgtSide, 'rgba(255,255,255,0.68)', 90);
        this.spawnMoveVFX(actorSide, tgtSide, tileCode, isLast);
        this.bumpCombo(actorSide, i + 1);
        this.addHitstop(isLast ? 0.09 : 0.04);
        this.addShake(isLast ? 17 : 9);
        if (o.onHit) o.onHit(i);
        await this.delay(isLast ? 300 : 185);
      }

      this.setSplitRatio(50);
      if (!this.koSide[actorSide]) {
        this.setSprite(actorSide, `${atkPrefix}_idle`);
        this.setPanelState(actorSide, null);
      }
      if (!this.koSide[tgtSide]) {
        this.setSprite(tgtSide, `${tgtPrefix}_idle`);
        this.setPanelState(tgtSide, null);
      }
    },

    async playComboHit(actorSide, tileCode, hitNum, heavy, opts) {
      const o = opts || {};
      const tgtSide = actorSide === 'player' ? 'enemy' : 'player';
      const atkPrefix = actorSide === 'player' ? 'hero' : 'enemy';
      const tgtPrefix = tgtSide === 'player' ? 'hero' : 'enemy';
      const def = ns.Data.TILE_MAP[tileCode] || ns.Data.TILE_MAP.p4;

      this.speedLinesAlpha = 0.85;
      this.speedLinesColor = (SECT_COLORS[def.suit] || SECT_COLORS.z).glow;
      this.setSprite(actorSide, `${atkPrefix}_${isKickMove(tileCode) ? 'kick' : 'attack'}`);
      this.setSprite(tgtSide, `${tgtPrefix}_hurt`);
      this.setPanelState(actorSide, 'attack');
      this.setPanelState(tgtSide, 'hurt');
      this.setSplitRatio(actorSide === 'player' ? 68 : 32);
      this.flashPanel(tgtSide, 'rgba(255,255,255,0.65)', 90);
      this.spawnMoveVFX(actorSide, tgtSide, tileCode, heavy);
      this.bumpCombo(actorSide, hitNum);
      this.addHitstop(0.05);
      this.addShake(heavy ? 12 : 8);
      if (o.onImpact) o.onImpact();
      await this.delay(240);
    },

    async playUltimateSlam(actorSide, opts) {
      const o = opts || {};
      const tgtSide = actorSide === 'player' ? 'enemy' : 'player';
      const atkPrefix = actorSide === 'player' ? 'hero' : 'enemy';
      const tgtPrefix = tgtSide === 'player' ? 'hero' : 'enemy';
      const facing = actorSide === 'player' ? 1 : -1;
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;

      this.speedLinesAlpha = 1.0;
      this.speedLinesColor = 'rgba(253, 224, 71, 0.5)';
      this.setSprite(actorSide, `${atkPrefix}_attack`);
      this.setSprite(tgtSide, `${tgtPrefix}_hurt`);
      this.setPanelState(actorSide, 'attack');
      this.setPanelState(tgtSide, 'hurt');
      this.setSplitRatio(actorSide === 'player' ? 74 : 26);

      this.effects.push({ type: 'ultimateSlash', x: cx, y: cy, facing, life: 0.58, maxLife: 0.58 });
      this.effects.push({ type: 'shockRing', x: cx, y: cy, radius: 20, maxRadius: 280, color: '#fde047', life: 0.56, maxLife: 0.56 });
      this.effects.push({ type: 'shockRing', x: cx, y: cy, radius: 10, maxRadius: 200, color: '#ef4444', life: 0.45, maxLife: 0.45 });
      this.spawnSparks(cx, cy, '#fde047', 48, 540);
      this.flashPanel(tgtSide, 'rgba(255,255,255,0.88)', 180);
      this.addHitstop(0.12);
      this.addShake(24);
      if (o.onImpact) o.onImpact();

      await this.delay(650);

      this.setSplitRatio(50);
      if (!this.koSide[actorSide]) {
        this.setSprite(actorSide, `${atkPrefix}_idle`);
        this.setPanelState(actorSide, null);
      }
      if (!this.koSide[tgtSide]) {
        this.setSprite(tgtSide, `${tgtPrefix}_idle`);
        this.setPanelState(tgtSide, null);
      }
    },

    update(rawDt) {
      this.elapsed += rawDt;
      const dt = this.hitstop > 0 ? rawDt * 0.08 : rawDt;
      if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - rawDt);

      this.shakePower = Math.max(0, this.shakePower - rawDt * 42);
      this.speedLinesAlpha = Math.max(0, this.speedLinesAlpha - rawDt * 1.15);

      // Apply subtle camera shake to split stage
      if (this.shakePower > 0.3) {
        const sx = (Math.random() - 0.5) * this.shakePower;
        const sy = (Math.random() - 0.5) * this.shakePower;
        this.wrapEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      } else {
        this.wrapEl.style.transform = '';
      }

      this.ambientParticles.forEach(p => {
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.rot += p.vRot * rawDt;
        if (p.x > 1.05 || p.y > 1.05) {
          p.x = -0.05 + Math.random() * 0.8;
          p.y = -0.05;
        }
      });

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 380 * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      for (let i = this.effects.length - 1; i >= 0; i--) {
        this.effects[i].life -= dt;
        if (this.effects[i].life <= 0) this.effects.splice(i, 1);
      }

      for (let i = this.qiOrbs.length - 1; i >= 0; i--) {
        const q = this.qiOrbs[i];
        q.x = lerp(q.x, q.tx, Math.min(1, rawDt * q.speed));
        q.y = lerp(q.y, q.ty, Math.min(1, rawDt * q.speed));
        q.life -= rawDt;
        if (q.life <= 0) this.qiOrbs.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * rawDt;
        ft.vy *= 0.94;
        ft.life -= rawDt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (this.comboState.timer > 0) {
        this.comboState.timer -= rawDt;
        this.comboState.scale = lerp(this.comboState.scale, 1, Math.min(1, rawDt * 12));
        if (this.comboState.timer <= 0) this.comboState.count = 0;
      }

      if (this.tossedTile) {
        this.tossedTile.raysRot += rawDt * 2.4;
      }
    },

    render() {
      const w = this.width;
      const h = this.height;

      // Back Layer (ambient ink dust)
      const bctx = this.bgCtx;
      bctx.save();
      bctx.scale(this.dpr, this.dpr);
      bctx.fillStyle = '#0d1320';
      bctx.fillRect(0, 0, w, h);
      bctx.restore();

      // Front FX Layer (speedlines, VFX, tossed tile, sparks, floats, combo counter)
      const ctx = this.fxCtx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, w, h);

      // Speedlines overlay
      if (this.speedLinesAlpha > 0.03) {
        ctx.save();
        ctx.strokeStyle = this.speedLinesColor;
        ctx.globalAlpha = this.speedLinesAlpha;
        for (let i = 0; i < 28; i++) {
          const y = ((i * 31 + this.elapsed * 920) % h);
          const len = 90 + (i % 4) * 110;
          const x = ((i * 179 + this.elapsed * 2900) % (w + len)) - len;
          ctx.lineWidth = (i % 3) + 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + len, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Subtle ambient embers
      this.ambientParticles.forEach(p => {
        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.kind === 'ember' ? 'rgba(253, 224, 71, 0.35)' : 'rgba(15, 23, 42, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // VFX effects
      this.effects.forEach(ef => {
        const p = 1 - ef.life / ef.maxLife;
        const a = Math.max(0, 1 - p);
        ctx.save();
        if (ef.type === 'shockRing') {
          const r = lerp(ef.radius, ef.maxRadius, 1 - Math.pow(1 - p, 2));
          ctx.strokeStyle = ef.color;
          ctx.globalAlpha = a * 0.92;
          ctx.lineWidth = Math.max(2, (1 - p) * 12);
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.type === 'slashArc') {
          ctx.translate(ef.x, ef.y);
          ctx.scale(ef.facing, ef.low ? 0.45 : 1);
          ctx.strokeStyle = ef.color;
          ctx.globalAlpha = a;
          ctx.lineWidth = (1 - p) * 26 + 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-10, 0, ef.radius, -1.2, 0.95);
          ctx.stroke();
          ctx.strokeStyle = ef.core;
          ctx.lineWidth = (1 - p) * 10 + 1;
          ctx.beginPath();
          ctx.arc(-10, 0, ef.radius, -1.0, 0.8);
          ctx.stroke();
        } else if (ef.type === 'clawMarks') {
          ctx.translate(ef.x, ef.y);
          ctx.rotate(-0.45 * ef.facing);
          ctx.strokeStyle = ef.color;
          ctx.globalAlpha = a;
          ctx.lineWidth = 6 * (1 - p * 0.45);
          ctx.lineCap = 'round';
          [-22, 0, 22].forEach(oy => {
            ctx.beginPath();
            ctx.moveTo(-58, oy);
            ctx.lineTo(58, oy);
            ctx.stroke();
          });
        } else if (ef.type === 'qiBeam') {
          ctx.globalAlpha = a;
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = ef.width * (1 - p * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ef.x1, ef.y1);
          ctx.lineTo(ef.x2, ef.y2);
          ctx.stroke();
          ctx.strokeStyle = ef.core;
          ctx.lineWidth = ef.width * 0.42 * (1 - p * 0.55);
          ctx.beginPath();
          ctx.moveTo(ef.x1, ef.y1);
          ctx.lineTo(ef.x2, ef.y2);
          ctx.stroke();
        } else if (ef.type === 'palmPrint') {
          ctx.translate(ef.x, ef.y);
          const sc = lerp(0.6, 1.5, 1 - Math.pow(1 - p, 2));
          ctx.scale(sc, sc);
          ctx.globalAlpha = a * 0.92;
          ctx.fillStyle = ef.color;
          ctx.strokeStyle = ef.core;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 6, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          [-24, -12, 0, 12, 24].forEach((ox, idx) => {
            ctx.beginPath();
            ctx.ellipse(ox, idx === 0 ? -12 : -28, 7, 18, ox * 0.014, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        } else if (ef.type === 'parryBarrier') {
          const r = lerp(26, 76, 1 - Math.pow(1 - p, 3));
          ctx.translate(ef.x, ef.y);
          ctx.strokeStyle = ef.color;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
          ctx.globalAlpha = a;
          ctx.lineWidth = 6;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 3) * i - Math.PI / 6;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (ef.type === 'ultimateSlash') {
          ctx.translate(ef.x, ef.y);
          ctx.rotate(-0.28 * ef.facing);
          ctx.globalAlpha = a;
          ctx.fillStyle = '#fde047';
          ctx.fillRect(-520, -18 * (1 - p * 0.7), 1040, 36 * (1 - p * 0.7));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-520, -6 * (1 - p * 0.7), 1040, 12 * (1 - p * 0.7));
        }
        ctx.restore();
      });

      // Sparks & qi orbs
      this.sparks.forEach(s => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      this.qiOrbs.forEach(q => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, q.life / q.maxLife);
        ctx.fillStyle = q.color;
        ctx.shadowColor = q.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Tossed glowing tile halo rays (rendered behind the synced 3D SVG DOM tile)
      if (this.tossedTile) {
        const tt = this.tossedTile;
        const def = ns.Data.TILE_MAP[tt.code];
        if (def && tt.glow > 0.1) {
          const suitCol = SECT_COLORS[def.suit] || SECT_COLORS.z;
          ctx.save();
          ctx.globalAlpha = Math.max(0, tt.alpha);
          ctx.translate(tt.x, tt.y);
          ctx.rotate(tt.raysRot);

          const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 80 * tt.scale);
          halo.addColorStop(0, suitCol.glow);
          halo.addColorStop(0.55, 'rgba(255, 240, 180, 0.28)');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, 80 * tt.scale, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = suitCol.core;
          ctx.globalAlpha = Math.min(0.85, tt.glow * 0.6) * tt.alpha;
          ctx.lineWidth = 3;
          for (let i = 0; i < 8; i++) {
            const ang = (Math.PI / 4) * i;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * 32, Math.sin(ang) * 32);
            ctx.lineTo(Math.cos(ang) * 68 * tt.scale, Math.sin(ang) * 68 * tt.scale);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      this.syncTossedTileEl();

      // Floating damage / parry numbers
      this.floatingTexts.forEach(ft => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(28 * ft.scale)}px "Microsoft JhengHei", sans-serif`;
        ctx.lineWidth = 6;
        if (ft.kind === 'parry') {
          ctx.strokeStyle = '#0c4a6e';
          ctx.fillStyle = '#bae6fd';
        } else {
          ctx.strokeStyle = '#7f1d1d';
          ctx.fillStyle = '#fde047';
        }
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });

      // Arcade combo counter
      if (this.comboState.count >= 2 && this.comboState.timer > 0) {
        const cx = this.comboState.side === 'player' ? w * 0.14 : w * 0.86;
        const cy = h * 0.44;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(this.comboState.scale, this.comboState.scale);
        ctx.textAlign = 'center';
        ctx.font = '900 42px "Microsoft JhengHei", sans-serif';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#450a0a';
        ctx.fillStyle = '#fde047';
        ctx.strokeText(`${this.comboState.count} HIT!`, 0, 0);
        ctx.fillText(`${this.comboState.count} HIT!`, 0, 0);
        ctx.font = '900 13px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = '#fef3c7';
        ctx.fillText('連擊', 0, 20);
        ctx.restore();
      }

      ctx.restore();
    }
  };

  ns.Arena = Arena;
})(window.WuxiaMJ);
