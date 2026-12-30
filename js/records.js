// What the player has done over all runs, and the page in the codex that shows it.
import { MAPS, CHARACTERS } from './config.js';
import { DIFFICULTIES } from './modes.js';

const count = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const known = (list, ids) => (Array.isArray(list) ? ids.filter((id) => list.includes(id)) : []);

/** Fill what is missing or damaged; older saves have no records at all */
export function cleanRecords(raw) {
  const r = raw || {};
  const maps = {};
  for (const { id } of MAPS) {
    const m = r.maps?.[id] || {};
    maps[id] = { runs: count(m.runs), time: count(m.time), kills: count(m.kills), won: known(m.won, DIFFICULTIES.map((d) => d.id)) };
  }
  const chars = {};
  for (const { id } of CHARACTERS) chars[id] = { runs: count(r.chars?.[id]?.runs), wins: count(r.chars?.[id]?.wins) };
  return {
    runs: count(r.runs), wins: count(r.wins), playTime: count(r.playTime),
    dailyWins: count(r.dailyWins), bestEvolutions: count(r.bestEvolutions), maps, chars,
  };
}

/**
 * Add a run to the records. A run is summed up more than once (hidden tab, endless mode),
 * so `before` is its last summary, or null the first time.
 */
export function addToRecords(records, run, before) {
  const map = records.maps[run.mapId];
  const char = records.chars[run.charId];
  if (!before) {
    records.runs += 1;
    map.runs += 1;
    char.runs += 1;
  }
  if (run.victory && !before?.victory) {
    records.wins += 1;
    char.wins += 1;
  }
  records.playTime += run.time - (before?.time || 0);
  records.bestEvolutions = Math.max(records.bestEvolutions, Object.values(run.weapons).filter((w) => w.evolved).length);
  if (run.daily) return; // other rules: not comparable
  map.time = Math.max(map.time, run.time);
  map.kills = Math.max(map.kills, run.kills);
  if (run.victory && !map.won.includes(run.difficulty)) map.won.push(run.difficulty);
}

export function renderRecords(panel, save, { lang, t, fmtTime }) {
  const r = save.records;
  const hours = Math.floor(r.playTime / 3600);
  const minutes = Math.floor(r.playTime / 60) % 60;
  const totals = [
    ['recRuns', r.runs],
    ['recWins', r.wins],
    ['recPlayTime', t('recHours').replace('{h}', hours).replace('{m}', minutes)],
    ['bestTime', fmtTime(save.bestTime)],
    ['bestKills', save.bestKills.toLocaleString()],
    ['recTotalKills', save.stats.totalKills.toLocaleString()],
    ['recBursts', save.stats.totalBursts.toLocaleString()],
    ['recDaily', r.dailyWins],
  ];
  const mapRow = ({ id, icon, name }) => {
    const m = r.maps[id];
    const medals = DIFFICULTIES.map((d) => {
      const won = m.won.includes(d.id);
      const label = `${d.name[lang]}: ${t(won ? 'dailyWon' : 'recNotYet')}`;
      return `<span class="rec-medal${won ? ' won' : ''}" role="img" aria-label="${label}" title="${label}">${d.icon}</span>`;
    }).join('');
    const line = m.time ? `⏱ ${fmtTime(m.time)}　💀 ${m.kills.toLocaleString()}` : t('recNone');
    return `
      <div class="ach-row">
        <div class="ach-icon">${icon}</div>
        <div class="ach-info"><div class="ach-name">${name[lang]}</div><div class="ach-desc">${line}</div></div>
        <div class="rec-medals">${medals}</div>
      </div>`;
  };
  const charRow = ({ id, name, color }) => {
    const c = r.chars[id];
    const line = c.runs ? t('recCharLine').replace('{runs}', c.runs).replace('{wins}', c.wins) : t('recNone');
    return `
      <div class="ach-row">
        <div class="rec-dot" style="background:${color}"></div>
        <div class="ach-info"><div class="ach-name">${name[lang]}</div><div class="ach-desc">${line}</div></div>
        <div class="rec-medals"><span class="rec-medal${c.wins ? ' won' : ''}" aria-hidden="true">🏆</span></div>
      </div>`;
  };
  panel.innerHTML = `
    <div class="rec-totals">${totals.map(([key, value]) => `
      <div class="sum-box"><div class="sum-label">${t(key)}</div><div class="rec-val">${value}</div></div>`).join('')}
    </div>
    <h3 class="codex-map">${t('selectMapShort')}</h3>${MAPS.map(mapRow).join('')}
    <h3 class="codex-map">${t('recChars')}</h3>${CHARACTERS.map(charRow).join('')}
  `;
}
