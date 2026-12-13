(function (global) {
  'use strict';

  const Chronicles = (global.Chronicles = global.Chronicles || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
      try {
        this.muted = localStorage.getItem('aethelgard_muted') === '1';
      } catch (_) {
        this.muted = false;
      }
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.28;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        localStorage.setItem('aethelgard_muted', this.muted ? '1' : '0');
      } catch (_) {}
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime);
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    tone(freq, endFreq, duration, type = 'triangle', gainPeak = 0.35, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    noise(duration, gainPeak = 0.18, highpass = 900) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    }

    playJump(isDouble = false) {
      if (isDouble) {
        this.tone(360, 740, 0.14, 'sine', 0.25);
        this.tone(540, 880, 0.12, 'triangle', 0.16, 0.03);
      } else {
        this.tone(210, 480, 0.12, 'triangle', 0.24);
      }
    }

    playSlash() {
      this.noise(0.09, 0.22, 1200);
      this.tone(420, 140, 0.11, 'sawtooth', 0.22);
    }

    playMagic() {
      this.tone(520, 980, 0.11, 'sine', 0.24);
      this.tone(880, 320, 0.18, 'triangle', 0.18, 0.04);
    }

    playDash() {
      this.noise(0.11, 0.18, 600);
      this.tone(280, 120, 0.12, 'sine', 0.2);
    }

    playHit() {
      this.noise(0.06, 0.24, 500);
      this.tone(180, 75, 0.09, 'square', 0.26);
    }

    playHurt() {
      this.tone(170, 65, 0.22, 'sawtooth', 0.34);
      this.tone(120, 55, 0.24, 'square', 0.2, 0.04);
    }

    playPickup(kind = 'gold') {
      if (kind === 'heal') {
        this.tone(440, 660, 0.11, 'sine', 0.22);
        this.tone(660, 880, 0.15, 'sine', 0.2, 0.08);
      } else if (kind === 'mana') {
        this.tone(520, 780, 0.12, 'triangle', 0.22);
        this.tone(780, 1040, 0.14, 'sine', 0.18, 0.06);
      } else if (kind === 'xp') {
        this.tone(620, 920, 0.09, 'sine', 0.18);
      } else {
        this.tone(920, 1340, 0.08, 'triangle', 0.2);
        this.tone(1340, 1600, 0.09, 'sine', 0.16, 0.05);
      }
    }

    playChest() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        this.tone(n, n * 1.02, 0.16, 'triangle', 0.26, idx * 0.07);
      });
    }

    playCheckpoint() {
      this.tone(392, 523.25, 0.18, 'sine', 0.24);
      this.tone(523.25, 783.99, 0.25, 'sine', 0.24, 0.1);
    }

    playLevelUp() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.tone(n, n, 0.2, 'triangle', 0.28, idx * 0.08);
      });
    }

    playBossRoar() {
      this.tone(130, 52, 0.45, 'sawtooth', 0.32);
      this.tone(95, 42, 0.5, 'square', 0.24, 0.06);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this.tone(n, n, 0.28, 'triangle', 0.28, idx * 0.11);
      });
    }

    playGameOver() {
      const notes = [330, 293.66, 261.63, 196];
      notes.forEach((n, idx) => {
        this.tone(n, n * 0.96, 0.28, 'sawtooth', 0.22, idx * 0.16);
      });
    }
  }

  Chronicles.audio = new SoundEngine();
})(window);
