window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  const AudioManager = {
    ctx: null,
    muted: false,

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },

    playTone(freq, duration, type, volume, delay, endFreq) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume || 0.14, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    },

    playNoiseBurst(duration, volume, filterFreq, delay) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const sampleRate = ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      const t0 = ctx.currentTime + (delay || 0);
      gain.gain.setValueAtTime(volume || 0.1, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(t0);
    },

    playClick() {
      this.playNoiseBurst(0.04, 0.11, 2200, 0);
      this.playTone(960, 0.045, 'triangle', 0.06, 0, 520);
    },

    playHit(zone, heavy) {
      const baseFreq = zone === 'high' ? 240 : zone === 'low' ? 105 : 155;
      const vol = heavy ? 0.22 : 0.14;
      const dur = heavy ? 0.2 : 0.13;
      this.playTone(baseFreq, dur, 'triangle', vol, 0, Math.max(38, baseFreq * 0.3));
      this.playNoiseBurst(dur * 0.9, heavy ? 0.18 : 0.11, zone === 'high' ? 1800 : zone === 'low' ? 650 : 1100, 0);
      if (heavy) {
        this.playTone(75, 0.22, 'sine', 0.2, 0, 32);
      }
    },

    playParry() {
      // Sharp metallic sword/guard ring
      this.playTone(1400, 0.28, 'triangle', 0.13, 0, 1280);
      this.playTone(2100, 0.32, 'sine', 0.11, 0.015, 1960);
      this.playNoiseBurst(0.07, 0.16, 3200, 0);
    },

    playCutin() {
      // Dramatic taiko drum + rising whoosh
      this.playTone(110, 0.38, 'sine', 0.25, 0, 42);
      this.playTone(165, 0.28, 'triangle', 0.14, 0.01, 58);
      this.playNoiseBurst(0.28, 0.14, 900, 0);
      this.playTone(220, 0.34, 'sawtooth', 0.06, 0.04, 620);
    },

    playWindChange() {
      // Temple bell chime
      this.playTone(392, 0.8, 'sine', 0.15, 0, 389);
      this.playTone(784, 0.65, 'triangle', 0.08, 0.02, 780);
      this.playTone(1176, 0.45, 'sine', 0.05, 0.03);
    },

    playScoreTick(comboIndex, tier) {
      const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const idx = Math.min(pentatonic.length - 1, Math.max(0, comboIndex || 0));
      const freq = pentatonic[idx];
      const vol = tier === 'epic' || tier === 'legendary' ? 0.15 : 0.11;
      this.playTone(freq, 0.18, 'triangle', vol, 0, freq * 1.015);
      if (tier === 'big' || tier === 'epic' || tier === 'legendary') {
        this.playTone(freq * 1.5, 0.22, 'sine', 0.08, 0.02);
      }
    },

    playMultBurst(tier) {
      const root = tier === 'legendary' ? 196.0 : 220.0;
      this.playTone(root, 0.42, 'sawtooth', 0.08, 0, root * 0.99);
      this.playTone(root * 1.5, 0.4, 'triangle', 0.11, 0.02);
      this.playTone(root * 2.0, 0.45, 'sine', 0.12, 0.04, root * 2.04);
      this.playTone(root * 3.0, 0.36, 'triangle', 0.08, 0.06);
      this.playNoiseBurst(0.2, 0.1, 1600, 0);
    },

    playFinalSlam(damage) {
      const intensity = damage >= 8000 ? 1.3 : damage >= 4000 ? 1.15 : 1.0;
      this.playTone(130, 0.38, 'sawtooth', Math.min(0.24, 0.16 * intensity), 0, 36);
      this.playTone(75, 0.42, 'sine', Math.min(0.3, 0.22 * intensity), 0, 32);
      this.playNoiseBurst(0.26, Math.min(0.2, 0.14 * intensity), 900, 0);
      this.playTone(660, 0.24, 'triangle', 0.09, 0.05, 1320);
    },

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => this.playTone(f, 0.34, 'triangle', 0.13, i * 0.11));
    },

    playDefeat() {
      const notes = [329.63, 293.66, 261.63, 196.0];
      notes.forEach((f, i) => this.playTone(f, 0.38, 'triangle', 0.11, i * 0.14));
    }
  };

  ns.Audio = AudioManager;
})(window.WuxiaMJ);
