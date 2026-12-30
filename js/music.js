// ============================================================
// DORO SURVIVORS 2.0 — Background music: one tune per map, in layers
// ============================================================
//
// Every note comes from the chord of its bar, so any layer fits with any other.
// The fight adds layers: 0 bass and hats, 1 melody, 2 drums, 3 driving bass (boss
// or burst), 4 chord stabs (the queen).

const BAR = 16; // steps
const minor = (root) => [root, root + 3, root + 7];
const major = (root) => [root, root + 4, root + 7];

// Melodies count up the chord: 0 1 2 are its notes, 3 4 5 the same an octave higher; '.' rests
const TUNES = {
  eden: {
    chords: [minor(0), major(-4), major(3), major(-2)],
    melody: ['3.4.5.4.3..2..3.', '5..4..3.2.3.4...', '3.4.5.6.5..4..5.', '4..3..2.1.2.3...'],
    wave: 'square', loud: 0.02, ring: 0.12,
  },
  ark: {
    chords: [minor(0), minor(0), major(3), major(5)],
    melody: ['3.35.3.43.35.6.5', '3.35.3.43.2.1.2.', '4.46.4.54.46.7.6', '5.4.3.4.5.55.5..'],
    wave: 'sawtooth', loud: 0.015, ring: 0.09,
  },
  snow: {
    chords: [minor(0), minor(-7), major(-4), major(-5)],
    melody: ['6...5...4...5...', '5...4...3.......', '6...7...6...5...', '4..5..4.3.......'],
    wave: 'sine', loud: 0.042, ring: 0.34,
  },
};
const BOSS_CHORDS = [minor(0), minor(0), major(1), major(-5)];
const STEP_TIME = { calm: 0.165, fight: 0.135 };

const pitch = (semitone) => 146.83 * 2 ** (semitone / 12);

/** Plays one step `delay` seconds from now; returns how long the step lasts */
export function playMusicStep(sound, step, map, energy, delay) {
  const tune = TUNES[map] || TUNES.eden;
  const at = step % BAR;
  const bar = Math.floor(step / BAR);
  const chord = (energy >= 3 ? BOSS_CHORDS : tune.chords)[bar % 4];
  const tone = (semitone, time, wave, volume, slide = null) => {
    sound.playTone(pitch(semitone), time, wave, volume, slide, delay, sound.musicBus);
  };
  const noise = (time, volume, freq) => sound.playNoise(time, volume, freq, sound.musicBus, delay);

  if (energy >= 3) tone(chord[0] + (at % 4 === 2 ? 0 : -12), 0.11, 'sawtooth', at % 4 === 0 ? 0.034 : 0.022);
  else if (at % 4 === 0 || at === 6 || at === 14) tone(chord[at === 14 ? 2 : 0] - 12, 0.2, 'triangle', 0.075);

  if (energy >= 1) {
    const note = tune.melody[bar % 4][at];
    if (note !== '.') tone(chord[note % 3] + 12 * Math.floor(note / 3) + 12, tune.ring, tune.wave, tune.loud);
  }

  if (at % 2 === 1) noise(0.03, energy >= 2 ? 0.015 : 0.009, 5000);
  if (energy >= 2) {
    if (at % 8 === 0 || (energy >= 3 && at % 4 === 0)) tone(0, 0.13, 'sine', 0.1, 45); // kick
    if (at % 8 === 4) noise(0.09, 0.05, 1700); // snare
    if (bar % 4 === 3 && at >= 12) noise(0.05, 0.03, 900 + (at - 12) * 350); // fill before the tune repeats
  }

  if (energy >= 4 && (at === 0 || at === 3 || at === 6 || at === 10)) {
    for (const n of chord) tone(n + 12, 0.16, 'square', 0.013);
  }
  return energy >= 3 ? STEP_TIME.fight : STEP_TIME.calm;
}
