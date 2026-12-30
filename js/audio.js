// ============================================================
// DORO SURVIVORS — Web Audio Synthesizer (SFX + Chiptune BGM)
// ============================================================

import { playMusicStep } from './music.js';

const MAX_VOICES = 64; // sound effects playing at once
const BUSY_VOICES = 24; // past this, skip the small, constant sounds
const MUSIC_LOOKAHEAD = 0.18; // seconds of music booked in advance

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.volume = { music: 1, sfx: 1 };
    this.muted = false;
    this.bgmRunning = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.intenseMode = false; // a boss is here, or a burst is running
    this.energy = 0; // how full the battlefield is, see music.js
    this.tune = 'eden';
    this.lastHitSound = 0;
    this.lastXpSound = 0;
    this.lastExplosion = 0;
    this.xpCombo = 0;
    this.voices = 0;
    this.noiseBuffer = null;
    this.nextMusicTime = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus.connect(this.ctx.destination);
      this.musicBus.connect(this.ctx.destination);
      this._applyVolume();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Both from 0 to 1 */
  setVolume(music, sfx) {
    this.volume = { music, sfx };
    this._applyVolume();
  }

  _applyVolume() {
    if (!this.ctx) return;
    // Squared, because hearing is not linear: half way should sound like half
    this.musicBus.gain.value = this.volume.music ** 2;
    this.sfxBus.gain.value = this.volume.sfx ** 2;
  }

  setMuted(m) {
    this.muted = m;
    if (m) {
      this.stopBgm();
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Counts a sound while it plays, so a huge fight cannot pile up hundreds */
  _trackVoice(source, output, bus) {
    if (bus === this.musicBus) {
      source.onended = () => output.disconnect();
      return;
    }
    this.voices += 1;
    source.onended = () => {
      this.voices -= 1;
      output.disconnect();
    };
  }

  playTone(freq, duration, type = 'triangle', volume = 0.12, endFreq = null, delay = 0, bus = null) {
    const ctx = this.ensureContext();
    if (!ctx || (bus !== this.musicBus && this.voices >= MAX_VOICES)) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(bus || this.sfxBus);
    this._trackVoice(osc, gain, bus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** One second of white noise, made once and shared by every hiss and boom */
  _getNoiseBuffer() {
    if (!this.noiseBuffer) {
      const { sampleRate } = this.ctx;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  /** duration: up to 1 second */
  playNoise(duration = 0.12, volume = 0.09, filterFreq = 1200, bus = null, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || (bus !== this.musicBus && this.voices >= MAX_VOICES)) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    // Fades in a straight line and on a curve together, for a dry, quick ending
    const fade = new Float32Array(16);
    for (let i = 0; i < 16; i++) {
      const k = i / 15;
      fade[i] = volume * (1 - k) * (0.001 / volume) ** k;
    }
    gain.gain.setValueAtTime(0, 0); // silent until the fade starts
    gain.gain.setValueCurveAtTime(fade, now, duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus || this.sfxBus);
    this._trackVoice(src, gain, bus);
    src.start(now, Math.random() * (1 - duration));
    src.stop(now + duration);
  }

  playXp() {
    const now = performance.now();
    if (this.voices > BUSY_VOICES) return;
    if (now - this.lastXpSound < 38) return;
    if (now - this.lastXpSound > 420) this.xpCombo = 0;
    else this.xpCombo = Math.min(14, this.xpCombo + 1);
    this.lastXpSound = now;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const base = pentatonic[this.xpCombo % pentatonic.length];
    const oct = this.xpCombo >= 8 ? 1.5 : 1;
    this.playTone(base * oct, 0.09, 'sine', 0.08, base * oct * 1.18);
  }

  playHit(isCrit = false) {
    const now = performance.now();
    if (this.voices > BUSY_VOICES) return;
    if (now - this.lastHitSound < 45) return;
    this.lastHitSound = now;
    if (isCrit) {
      this.playTone(540, 0.08, 'square', 0.07, 920);
    } else {
      this.playTone(210 + Math.random() * 70, 0.055, 'triangle', 0.055, 95);
    }
  }

  playThrow() {
    if (this.voices > BUSY_VOICES) return;
    this.playTone(360, 0.09, 'sine', 0.05, 620);
  }

  playLaser() {
    if (this.voices > BUSY_VOICES) return;
    this.playTone(980, 0.18, 'sawtooth', 0.06, 220);
    this.playTone(1480, 0.12, 'triangle', 0.04, 520, 0.02);
  }

  playNova() {
    this.playTone(280, 0.25, 'sine', 0.1, 80);
    this.playTone(560, 0.2, 'triangle', 0.06, 1120, 0.02);
  }

  playPlayerHurt() {
    this.playTone(190, 0.18, 'sawtooth', 0.12, 65);
    this.playNoise(0.14, 0.1, 500);
  }

  playHeal() {
    this.playTone(523.25, 0.12, 'sine', 0.1, 659.25, 0);
    this.playTone(659.25, 0.14, 'sine', 0.1, 783.99, 0.08);
    this.playTone(1046.5, 0.2, 'triangle', 0.1, 1318.5, 0.16);
  }

  playMagnet() {
    for (let i = 0; i < 6; i++) {
      this.playTone(360 + i * 120, 0.09, 'sine', 0.07, 460 + i * 130, i * 0.045);
    }
  }

  playBomb() {
    this.playTone(160, 0.5, 'sawtooth', 0.16, 35);
    this.playNoise(0.45, 0.18, 420);
  }

  playExplosion(big = false) {
    const now = performance.now();
    if (!big && now - this.lastExplosion < 70) return;
    this.lastExplosion = now;
    if (big) {
      this.playTone(130, 0.7, 'sawtooth', 0.17, 28);
      this.playNoise(0.6, 0.22, 300);
    } else {
      this.playTone(150 + Math.random() * 60, 0.16, 'triangle', 0.1, 50);
      this.playNoise(0.14, 0.1, 700);
    }
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.16, 'triangle', 0.11, n * 1.02, i * 0.075);
    });
  }

  playEvolve() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, 0.22, 'square', 0.08, n * 1.03, i * 0.065);
      this.playTone(n * 0.5, 0.22, 'triangle', 0.08, n * 0.5, i * 0.065);
    });
  }

  playChest() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone(n, 0.18, 'triangle', 0.11, n * 1.05, i * 0.08);
    });
  }

  playFullBurst() {
    this.playTone(220, 0.35, 'sawtooth', 0.12, 880);
    this.playTone(440, 0.4, 'square', 0.08, 1760, 0.06);
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => this.playTone(n, 0.45, 'triangle', 0.09, n * 1.02, 0.12 + i * 0.03));
  }

  /** Every boss announces itself with its own sound */
  playBossEntrance(type) {
    if (type === 'alteisen') { // two blasts of a train horn, then the wheels
      for (const at of [0, 0.5]) for (const f of [311, 370, 466]) this.playTone(f, at ? 0.75 : 0.35, 'sawtooth', 0.05, f * 0.97, at);
      for (let i = 0; i < 6; i++) this.playNoise(0.1, 0.09, 500, null, 1.1 - i * 0.02 + i * 0.13);
    } else if (type === 'gravedigger') { // a drill spinning up
      this.playTone(55, 1.1, 'sawtooth', 0.13, 240);
      this.playTone(58, 1.1, 'square', 0.06, 251);
      this.playNoise(0.5, 0.1, 1500, null, 0.7);
    } else if (type === 'blossom') { // a bell chord that falls open
      [880, 830.6, 659.25, 622.25, 440].forEach((f, i) => this.playTone(f, 0.9, 'sine', 0.08, f * 0.99, i * 0.16));
      this.playTone(110, 1.2, 'triangle', 0.13, 55, 0.3);
    } else if (type === 'chatterbox') { // microphone feedback, then a bass drop
      this.playTone(700, 0.5, 'sine', 0.07, 2100);
      for (let i = 0; i < 4; i++) this.playTone(i % 2 ? 660 : 990, 0.07, 'square', 0.06, null, 0.5 + i * 0.08);
      this.playTone(180, 0.7, 'sawtooth', 0.15, 32, 0.86);
    } else if (type === 'colossus') { // heavy steps, ice cracking
      for (let i = 0; i < 3; i++) {
        this.playTone(90, 0.4, 'sine', 0.2, 32, i * 0.4);
        this.playNoise(0.2, 0.1, 260, null, i * 0.4);
        this.playTone(2400 - i * 300, 0.12, 'triangle', 0.045, 1500, 0.12 + i * 0.4);
      }
    } else if (type === 'queen') { // a dark organ chord sinking by a half step
      for (const f of [146.83, 174.61, 220, 293.66]) {
        this.playTone(f, 0.7, 'sawtooth', 0.055, f);
        this.playTone(f * 0.944, 1.2, 'sawtooth', 0.055, f * 0.944, 0.6);
      }
      this.playTone(73, 1.6, 'sine', 0.2, 37, 0.3);
    } else {
      this.playBossWarning();
    }
  }

  playBossWarning() {
    for (let i = 0; i < 3; i++) {
      this.playTone(480, 0.18, 'sawtooth', 0.1, 320, i * 0.26);
      this.playTone(240, 0.18, 'square', 0.07, 180, i * 0.26);
    }
  }

  /** A short horn call: an elite is near */
  playEliteArrival() {
    [196, 293.66, 392].forEach((f, i) => this.playTone(f, i === 2 ? 0.45 : 0.16, 'sawtooth', 0.06, f, i * 0.13));
    this.playTone(98, 0.6, 'triangle', 0.1, 73, 0.26);
  }

  /** Rises until the dash comes */
  playLanceWarning() {
    this.playTone(300, 0.75, 'sawtooth', 0.07, 1150);
    this.playTone(150, 0.75, 'square', 0.04, 575);
  }

  /** A new run starts the tune from the top; after a pause it carries on */
  newTune(map) {
    this.tune = map;
    this.bgmStep = 0;
    this.energy = 0;
    this.intenseMode = false;
  }

  startBgm() {
    if (this.muted || this.bgmRunning || document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmRunning = true;
    this.nextMusicTime = ctx.currentTime + 0.03;

    let energy = this.energy;
    const playStep = (delay) => {
      const step = this.bgmStep++;
      const wanted = this.intenseMode ? Math.max(3, this.energy) : Math.min(2, this.energy);
      // Fights kick in on the next beat; other changes wait for the bar to end
      if (step % 16 === 0 || (wanted >= 3 && step % 4 === 0)) energy = wanted;
      return playMusicStep(this, step, this.tune, energy, delay);
    };

    // The timer only books notes ahead; the audio clock plays them, so a slow frame
    // cannot make the beat stumble
    const tick = () => {
      if (!this.bgmRunning || this.muted) return;
      const now = ctx.currentTime;
      if (this.nextMusicTime < now) this.nextMusicTime = now + 0.02; // fell behind: carry on, do not rush
      while (this.nextMusicTime < now + MUSIC_LOOKAHEAD) {
        this.nextMusicTime += playStep(this.nextMusicTime - now);
      }
      this.bgmTimer = setTimeout(tick, 45);
    };

    tick();
  }

  stopBgm() {
    this.bgmRunning = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const sound = new SoundEngine();
