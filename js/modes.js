// ============================================================
// DORO SURVIVORS 2.0 — Difficulty levels and the daily challenge
// ============================================================

import { MAPS, CHARACTERS } from './config.js';

/** What a mode may change. Every number multiplies; 1 leaves the game as it is */
export const NORMAL_RULES = {
  enemyHp: 1, enemyDamage: 1, enemySpeed: 1, spawnRate: 1,
  might: 1, moveSpeed: 1, maxHp: 1, burstRate: 1, xp: 1, coins: 1,
};

// Measured with bots on all three maps: Hard is won about 7 times in 10 with half the shop
// bought, Nightmare a little under half the time with all of it
/** Each level opens once the one before it has been won */
export const DIFFICULTIES = [
  { id: 'normal', icon: '🌸', name: { zh: '普通', en: 'Normal' }, desc: { zh: '標準的失樂園', en: 'Paradise as it is' }, rules: {} },
  {
    id: 'hard', icon: '🔥', name: { zh: '困難', en: 'Hard' }, desc: { zh: '敵人更強・橘子幣 ×1.5', en: 'Stronger enemies • coins ×1.5' },
    rules: { enemyHp: 1.4, enemyDamage: 1.35, enemySpeed: 1.05, coins: 1.5 },
  },
  {
    id: 'nightmare', icon: '💀', name: { zh: '惡夢', en: 'Nightmare' }, desc: { zh: '又快又痛・橘子幣 ×2.5', en: 'Fast and brutal • coins ×2.5' },
    rules: { enemyHp: 2.5, enemyDamage: 2.1, enemySpeed: 1.12, spawnRate: 1.15, coins: 2.5 },
  },
];

export const DAILY_REWARD = 150;

// One twist helps and one hurts, so no day is hopeless
const HELPS = [
  { icon: '🗡️', name: { zh: '火力全開', en: 'Firepower' }, desc: { zh: '傷害 +40%', en: '+40% damage' }, rules: { might: 1.4 } },
  { icon: '💥', name: { zh: '爆裂狂熱', en: 'Burst Craze' }, desc: { zh: '爆裂充能 ×2', en: 'Burst charges twice as fast' }, rules: { burstRate: 2 } },
  { icon: '🐾', name: { zh: '順風', en: 'Tailwind' }, desc: { zh: '移動速度 +20%', en: '+20% move speed' }, rules: { moveSpeed: 1.2 } },
  { icon: '📘', name: { zh: '速成班', en: 'Crash Course' }, desc: { zh: '經驗 +35%', en: '+35% XP' }, rules: { xp: 1.35 } },
];
const HURTS = [
  { icon: '🥚', name: { zh: '玻璃 Doro', en: 'Glass Doro' }, desc: { zh: '生命上限 -30%', en: '-30% max HP' }, rules: { maxHp: 0.7 } },
  { icon: '🐜', name: { zh: '蟲潮', en: 'Overrun' }, desc: { zh: '敵人出現快 30%', en: 'Enemies arrive 30% faster' }, rules: { spawnRate: 1.3 } },
  { icon: '🛡️', name: { zh: '厚甲', en: 'Thick Plating' }, desc: { zh: '敵人生命 +25%', en: '+25% enemy HP' }, rules: { enemyHp: 1.25 } },
  { icon: '💨', name: { zh: '急行軍', en: 'Forced March' }, desc: { zh: '敵人速度 +10%', en: '+10% enemy speed' }, rules: { enemySpeed: 1.1 } },
];

/** The player's own calendar day, as 2026-01-31 */
export function dayKey(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Numbers from 0 to 1 that depend only on the text, so a day is the same for everyone */
function seededRandom(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Everyone starts even: no shop upgrades, the same Doro, map and twists */
export function dailyChallenge(day = dayKey()) {
  const random = seededRandom(`doro ${day}`);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const map = pick(MAPS);
  const char = pick(CHARACTERS);
  const twists = [pick(HELPS), pick(HURTS)];
  return { day, map, char, twists, rules: Object.assign({}, ...twists.map((t) => t.rules)) };
}

export function isUnlocked(id, save) {
  const i = DIFFICULTIES.findIndex((d) => d.id === id);
  if (i <= 0) return i === 0;
  if (i === 1) return save.stats.bossesDefeated.includes('queen'); // counts wins from before there were levels
  return save.difficultiesWon.includes(DIFFICULTIES[i - 1].id);
}
