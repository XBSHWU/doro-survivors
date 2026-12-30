// The save in this browser. Everything read from it is checked: it may be old, damaged or edited.
import { META_UPGRADES } from './config.js';
import { cleanRecords } from './records.js';

export const STORAGE_KEY = 'doro_survivors_save_v2';

function defaultSettings() {
  const calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  return { music: 100, sfx: 100, shake: !calm, flash: !calm, damageNums: true, autoBurst: false, vibrate: !calm };
}

const count = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const texts = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))] : []);

function cleanSettings(raw) {
  const settings = defaultSettings();
  for (const [key, value] of Object.entries(settings)) {
    const v = raw?.[key];
    if (typeof value === 'boolean' && typeof v === 'boolean') settings[key] = v;
    if (typeof value === 'number' && Number.isFinite(v)) settings[key] = Math.min(100, Math.max(0, v));
  }
  return settings;
}

function cleanDaily(d) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d?.day)) return null;
  return { day: d.day, won: !!d.won, kills: count(d.kills), time: count(d.time), paid: !!d.paid };
}

/** A complete save from anything that was parsed */
export function cleanSave(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  // Ids this version does not know stay: a tab left open must not erase what a newer one bought
  const upgrades = {};
  for (const [id, level] of Object.entries(p.upgrades || {})) upgrades[id] = Math.floor(count(level));
  for (const { id, maxLevel } of META_UPGRADES) upgrades[id] = Math.min(maxLevel, upgrades[id] || 0);
  return {
    ...p, // a newer version may have stored more
    coins: Math.floor(count(p.coins)),
    bestTime: count(p.bestTime),
    bestKills: count(p.bestKills),
    lang: p.lang === 'en' ? 'en' : 'zh',
    muted: !!p.muted,
    settings: cleanSettings(p.settings),
    customAvatar: /^data:image\//.test(p.customAvatar) ? p.customAvatar : null,
    upgrades,
    claimedAchievements: texts(p.claimedAchievements),
    difficultiesWon: texts(p.difficultiesWon),
    daily: cleanDaily(p.daily), // best run of the last day played
    stats: {
      totalKills: count(p.stats?.totalKills),
      totalBursts: count(p.stats?.totalBursts),
      totalEvolutions: count(p.stats?.totalEvolutions),
      maxCoinsRun: count(p.stats?.maxCoinsRun),
      bossesDefeated: texts(p.stats?.bossesDefeated),
      mapsPlayed: texts(p.stats?.mapsPlayed),
    },
    records: cleanRecords(p.records),
  };
}

/** The save as stored right now, or null when it is missing or unreadable */
export function readSaveData(key = STORAGE_KEY) {
  try {
    const raw = JSON.parse(localStorage.getItem(key));
    return raw && typeof raw === 'object' ? cleanSave(raw) : null;
  } catch (_) {
    return null;
  }
}

export function loadSaveData() {
  // Migrate from v1 save if present
  return readSaveData() || readSaveData('doro_survivors_save_v1') || cleanSave({});
}

export function writeSaveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (_) {
    return false;
  }
}
