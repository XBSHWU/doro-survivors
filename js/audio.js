// ============================================================
// DORO SURVIVORS — Web Audio Synthesizer (SFX + Chiptune BGM)
// ============================================================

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
    this.intenseMode = false;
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

  playBossWarning() {
    for (let i = 0; i < 3; i++) {
      this.playTone(480, 0.18, 'sawtooth', 0.1, 320, i * 0.26);
      this.playTone(240, 0.18, 'square', 0.07, 180, i * 0.26);
    }
  }

  startBgm() {
    if (this.muted || this.bgmRunning || document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmRunning = true;
    this.bgmStep = 0;
    this.nextMusicTime = ctx.currentTime + 0.03;

    // Energetic anime-arcade 16-step synth pattern in D minor / F major
    const bassLine = [146.83, 146.83, 174.61, 146.83, 196.0, 196.0, 220.0, 174.61];
    const leadLine = [
      587.33, 0, 698.46, 783.99, 880.0, 0, 783.99, 698.46,
      659.25, 0, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0,
    ];

    const playStep = (delay) => {
      const step = this.bgmStep++;
      // Bass pulse
      const bass = bassLine[Math.floor(step / 2) % bassLine.length];
      if (step % 2 === 0) {
        this.playTone(bass, 0.12, 'triangle', 0.045, bass * 0.98, delay, this.musicBus);
      }
      // Lead arpeggio
      const lead = leadLine[step % leadLine.length];
      if (lead > 0) {
        const mult = this.intenseMode ? 1.122 : 1; // +2 semitones hype during burst/boss
        this.playTone(lead * mult, 0.1, 'square', 0.022, lead * mult, delay, this.musicBus);
      }
      // Hi-hat tick
      if (step % 2 === 1) {
        this.playNoise(0.03, 0.015, 5000, this.musicBus, delay);
      }
    };

    // The timer only books notes ahead; the audio clock plays them, so a slow frame
    // cannot make the beat stumble
    const tick = () => {
      if (!this.bgmRunning || this.muted) return;
      const now = ctx.currentTime;
      if (this.nextMusicTime < now) this.nextMusicTime = now + 0.02; // fell behind: carry on, do not rush
      while (this.nextMusicTime < now + MUSIC_LOOKAHEAD) {
        playStep(this.nextMusicTime - now);
        this.nextMusicTime += this.intenseMode ? 0.135 : 0.165;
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
