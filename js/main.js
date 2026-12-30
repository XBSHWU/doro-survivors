// ============================================================
// DORO SURVIVORS 2.0 — UI Controller, Codex, Custom Avatar & Shop
// ============================================================

import {
  I18N,
  MAPS,
  CHARACTERS,
  WEAPONS,
  PASSIVES,
  META_UPGRADES,
  ACHIEVEMENTS,
  BESTIARY,
  ENEMY_TYPES,
} from './config.js';
import { STORAGE_KEY, loadSaveData, readSaveData, writeSaveData } from './save.js';
import { downloadBackup, readBackup } from './backup.js';
import { drawRunCard, shareRunCard } from './share.js';
import { startHints, currentHint } from './first-run.js';
import { addToRecords, renderRecords } from './records.js';
import { sound } from './audio.js';
import { drawDoro, drawTitleHeroScene, drawBurstCutIn, drawEnemy, getEnemySprite } from './sprites.js';
import { CASTS } from './casts.js';
import { drawElitePortrait } from './elites.js';
import { setupGamepad } from './gamepad.js';
import { DIFFICULTIES, DAILY_REWARD, dailyChallenge, dayKey, isUnlocked } from './modes.js';
import { DoroGame } from './game.js';

const save = loadSaveData();
let lang = save.lang;
let selectedCharId = CHARACTERS[0].id;
let selectedMapId = MAPS[0].id;
let selectedDifficulty = 'normal';
let runDaily = null; // the challenge being played, or null in an ordinary run
let runDifficulty = 'normal';
let openBeforeRun = new Set(); // difficulties
let paidBeforeRun = false; // today's reward
let shownDaily = null; // midnight must not swap the challenge after it was read
let runNews = []; // what this run opened or paid, for the result screen
let titleAnimId = null;
let bannerTimeout = null;
let cutinTimeout = null;
let activeUpgradeChoices = [];
let customAvatarImg = null;
let shownAvatar = null;
let committed = null; // the last summary of the current run, already banked
let unlockedBeforeRun = new Set();

const $ = (id) => document.getElementById(id);

function t(key) {
  return (I18N[lang] && I18N[lang][key]) || I18N.zh[key] || key;
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// ==================== SAVE, SHARED WITH OTHER TABS ====================
const unsaved = []; // changes the browser refused to store, tried again with the next one

/** Take over what other tabs stored; if nothing is readable, memory is the best copy left */
function syncSave() {
  const stored = readSaveData();
  if (!stored) return;
  Object.assign(save, stored);
  unsaved.forEach((change) => change());
}

/**
 * Every write goes through here: `change` edits `save` after it caught up with other tabs,
 * so it must add to or check what is there. It returns false when there is nothing to do.
 */
function changeSave(change) {
  syncSave();
  if (change() === false) return false;
  if (writeSaveData(save)) unsaved.length = 0;
  else unsaved.push(change);
  return true;
}

/** Language and mute stay as this tab has them; the last choice made counts at the next start */
function showOtherTabsChanges() {
  syncSave();
  applySettings();
  fillSettings();
  if (save.customAvatar !== shownAvatar) loadCustomAvatarFromSave();
  redrawList($('shopGrid'), renderShop);
  redrawList($('achPanel'), renderCodex);
  updateTitleMeta();
}

// Read the storage again rather than the event: it may be late and older than our own write
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) showOtherTabsChanges();
});

// ==================== DIALOGS & KEYBOARD FOCUS ====================
const openDialogs = []; // bottom to top: { id, returnTo }
const armTimers = {};

/** Only the top dialog can be reached, by mouse, keyboard or screen reader */
function refreshReachable() {
  const top = openDialogs[openDialogs.length - 1];
  for (const id of ['gameCanvas', 'hud', 'titleScreen']) $(id).inert = !!top;
  for (const d of openDialogs) $(d.id).inert = d !== top;
}

/** Swallow the second half of a double click meant for whatever was here before */
function ignoreStrayClicks(id) {
  $(id).classList.add('arming');
  clearTimeout(armTimers[id]);
  armTimers[id] = setTimeout(() => $(id).classList.remove('arming'), 350);
}

function showDialog(id) {
  ignoreStrayClicks(id);
  hideFullBurstCutIn(); // it would cover the dialog
  if (openDialogs.some((d) => d.id === id)) return;
  openDialogs.push({ id, returnTo: document.activeElement });
  $(id).classList.remove('hidden');
  refreshReachable();
  // Focus the card, not a button: Space may still be held from a burst
  $(id).querySelector('.modal-card').focus({ preventScroll: true });
}

function hideDialog(id) {
  const i = openDialogs.findIndex((d) => d.id === id);
  if (i === -1) return;
  const [{ returnTo }] = openDialogs.splice(i, 1);
  $(id).classList.add('hidden');
  refreshReachable();
  if (openDialogs.length) ignoreStrayClicks(openDialogs[openDialogs.length - 1].id);
  else if (!$('titleScreen').classList.contains('hidden')) ignoreStrayClicks('titleScreen');
  // Back in battle, keep focus off the buttons so Space only ever means burst
  if (openDialogs.length === 0 && $('titleScreen').classList.contains('hidden')) $('gameCanvas').focus({ preventScroll: true });
  else returnTo?.focus?.({ preventScroll: true });
}

function hideAllDialogs() {
  while (openDialogs.length) hideDialog(openDialogs[openDialogs.length - 1].id);
}

window.addEventListener('keydown', (e) => {
  const top = openDialogs[openDialogs.length - 1];
  if (!top) return;
  const card = $(top.id).querySelector('.modal-card');
  if (e.key === ' ' && document.activeElement === card) {
    e.preventDefault(); // a held burst key would scroll the dialog
  } else if (e.key === 'Tab') {
    const items = [...card.querySelectorAll('button, input, [tabindex="0"]')].filter((el) => !el.disabled && el.offsetParent);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey ? (at === first || at === card) : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
});

// Firefox clicks a focused button when Space is released
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' && game.state === 'playing') e.preventDefault();
});

/** Make a card act as one radio button in its group: arrows move, Space or Enter picks */
function setupRadioCard(grid, card, selected, select) {
  card.setAttribute('role', 'radio');
  card.setAttribute('aria-checked', String(selected));
  card.tabIndex = selected ? 0 : -1;
  const pick = (other) => {
    if (other) other.click();
    else select();
    grid.querySelector('[aria-checked="true"]')?.focus(); // the cards were rebuilt
  };
  card.addEventListener('click', select);
  card.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    const cards = [...grid.children].filter((c) => c.getAttribute('aria-disabled') !== 'true');
    pick(step ? cards.at((cards.indexOf(card) + step) % cards.length) : null);
  });
}

// ==================== CUSTOM AVATAR LOADER ====================
function loadCustomAvatarFromSave() {
  shownAvatar = save.customAvatar;
  if (!save.customAvatar) {
    customAvatarImg = null;
    game.setCustomAvatarImage(null);
    $('btnClearAvatar').classList.add('hidden');
    return;
  }
  const img = new Image();
  img.onload = () => {
    customAvatarImg = img;
    game.setCustomAvatarImage(img);
    $('btnClearAvatar').classList.remove('hidden');
  };
  img.src = save.customAvatar;
}

const MAX_AVATAR_BYTES = 15 * 1024 * 1024;

function showAvatarMessage(i18nKey) {
  $('avatarMsg').textContent = i18nKey ? t(i18nKey) : '';
}

function handleAvatarUpload(file) {
  if (!file) return;
  showAvatarMessage(null);
  if (file.size > MAX_AVATAR_BYTES) {
    showAvatarMessage('avatarTooBig');
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showAvatarMessage('avatarBadFile');
  reader.onload = () => {
    const raw = new Image();
    raw.onerror = () => showAvatarMessage('avatarBadFile');
    raw.onload = () => {
      // Resize cleanly to 128x128 square center-crop so localStorage stays tiny & crisp
      const size = 128;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const ctx = off.getContext('2d');
      const minSide = Math.min(raw.width, raw.height);
      const sx = (raw.width - minSide) / 2;
      const sy = (raw.height - minSide) / 2;
      ctx.drawImage(raw, sx, sy, minSide, minSide, 0, 0, size, size);
      let previous;
      changeSave(() => {
        previous = save.customAvatar;
        save.customAvatar = off.toDataURL('image/png');
      });
      if (unsaved.length) {
        unsaved.pop();
        save.customAvatar = previous;
        showAvatarMessage('avatarNoSpace');
        return;
      }
      loadCustomAvatarFromSave();
      sound.playLevelUp();
    };
    raw.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// ==================== GAME INSTANCE ====================
const game = new DoroGame($('gameCanvas'), {
  onHudUpdate: updateHud,
  onLevelUp: openLevelUpModal,
  onChestOpen: openChestModal,
  onFullBurst: showFullBurstCutIn,
  onBanner: showBanner,
  onBossIntro: (on) => $('hud').classList.toggle('cinematic', on),
  onRunEvent: handleRunEvent,
  onGameOver: (summary) => openSummaryModal(summary, false),
  onVictory: (summary) => openSummaryModal(summary, true),
  onTogglePause: togglePause,
  onToggleMute: toggleMute,
});

function handleRunEvent(type, payload) {
  let beforeClaimable;
  changeSave(() => {
    beforeClaimable = countClaimableAchievements();
    if (type === 'burst') save.stats.totalBursts += 1;
    else if (type === 'evolution') save.stats.totalEvolutions += 1;
    else if (type === 'bossKilled' && payload) {
      if (!save.stats.bossesDefeated.includes(payload)) {
        save.stats.bossesDefeated.push(payload);
      }
    }
  });
  if (countClaimableAchievements() > beforeClaimable) {
    showBanner('achUnlockedBanner', 'gold');
  }
}

function countClaimableAchievements() {
  return ACHIEVEMENTS.filter((a) => a.check(save) && !save.claimedAchievements.includes(a.id)).length;
}

function updateCodexDot() {
  const claimable = countClaimableAchievements();
  $('codexDot').classList.toggle('hidden', claimable === 0);
}

// ==================== I18N & TITLE SCREEN ====================
function applyI18n() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  game.lang = lang;
  showAvatarMessage(null);
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-label]').forEach((el) => {
    const label = t(el.getAttribute('data-i18n-label'));
    el.setAttribute('aria-label', label);
    if (el.tagName === 'BUTTON') el.title = label;
  });
  renderMapCards();
  renderCharacterCards();
  renderDaily();
  renderShop();
  renderCodex();
  updateTitleMeta();
}

function updateTitleMeta() {
  $('titleCoins').textContent = save.coins;
  $('titleBestTime').textContent = fmtTime(save.bestTime);
  $('titleBestKills').textContent = save.bestKills;
  renderDifficulties();
  updateCodexDot();
}

function renderMapCards() {
  const grid = $('mapGrid');
  grid.innerHTML = '';
  MAPS.forEach((m) => {
    const card = document.createElement('div');
    card.className = `map-card${m.id === selectedMapId ? ' selected' : ''}`;
    card.innerHTML = `
      <div class="map-title">${m.icon} ${m.name[lang]}</div>
      <div class="map-mech">${m.mechanic[lang]}</div>
    `;
    setupRadioCard(grid, card, m.id === selectedMapId, () => {
      selectedMapId = m.id;
      sound.playXp();
      renderMapCards();
    });
    grid.appendChild(card);
  });
}

function renderDifficulties() {
  if (!isUnlocked(selectedDifficulty, save)) selectedDifficulty = 'normal';
  const grid = $('difficultyGrid');
  const hadFocus = grid.contains(document.activeElement);
  grid.innerHTML = '';
  for (const d of DIFFICULTIES) {
    const open = isUnlocked(d.id, save);
    const chosen = d.id === selectedDifficulty;
    const card = document.createElement('div');
    card.className = `difficulty-card${chosen ? ' selected' : ''}${open ? '' : ' locked'}`;
    card.innerHTML = `
      <div class="map-title">${open ? d.icon : '🔒'} ${d.name[lang]}</div>
      <div class="map-mech">${open ? d.desc[lang] : t(d.id === 'hard' ? 'lockedHard' : 'lockedNightmare')}</div>
    `;
    setupRadioCard(grid, card, chosen, () => {
      if (!open) return;
      selectedDifficulty = d.id;
      sound.playXp();
      renderDifficulties();
    });
    if (!open) card.setAttribute('aria-disabled', 'true');
    grid.appendChild(card);
  }
  if (hadFocus) grid.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
}

/** The record's day may be ahead by one, from another time zone; further ahead, the clock was wrong */
const isNextDay = (day, than) => day > than && day <= dayKey(new Date(Date.now() + 864e5));

function renderDaily() {
  const today = dayKey();
  shownDaily = dailyChallenge(isNextDay(save.daily?.day, today) ? save.daily.day : today);
  const { day, map, char, twists } = shownDaily;
  const lines = [
    [map.icon, map.name, map.mechanic],
    [WEAPONS[char.startWeapon].icon, char.name, char.title],
    ...twists.map((w) => [w.icon, w.name, w.desc]),
  ];
  $('dailySetup').innerHTML = lines.map(([icon, name, desc]) => `
    <div class="daily-line">
      <span class="daily-icon">${icon}</span>
      <div><div class="ach-name">${name[lang]}</div><div class="ach-desc">${desc[lang]}</div></div>
    </div>
  `).join('');
  const best = save.daily?.day === day ? save.daily : null;
  $('dailyBest').textContent = best
    ? t('dailyBest').replace('{result}', best.won ? t('dailyWon') : fmtTime(best.time)).replace('{kills}', best.kills)
    : t('dailyNone');
  $('dailyReward').textContent = best?.paid ? t('dailyPaid') : t('dailyReward').replace('{coins}', DAILY_REWARD);
}

function renderCharacterCards() {
  const grid = $('charGrid');
  grid.innerHTML = '';

  const { burst } = CHARACTERS.find((c) => c.id === selectedCharId);
  $('burstInfo').textContent = `⚡ ${burst.name[lang]}${lang === 'zh' ? '：' : ': '}${burst.desc[lang]}`;

  CHARACTERS.forEach((c) => {
    const card = document.createElement('div');
    card.className = `char-card${c.id === selectedCharId ? ' selected' : ''}`;
    card.dataset.char = c.id;

    const preview = document.createElement('canvas');
    preview.className = 'char-preview';
    preview.width = 128;
    preview.height = 128;
    preview.setAttribute('aria-hidden', 'true');

    const info = document.createElement('div');
    info.className = 'char-info';
    info.innerHTML = `
      <h3>${c.name[lang]}</h3>
      <div class="char-subtitle">${c.title[lang]} • ${WEAPONS[c.startWeapon].icon} ${WEAPONS[c.startWeapon].name[lang]}</div>
      <div class="char-desc">${c.desc[lang]}</div>
      <div class="char-burst" title="${c.burst.desc[lang]}"><b>⚡ ${c.burst.name[lang]}</b> ${c.burst.desc[lang]}</div>
    `;

    card.appendChild(preview);
    card.appendChild(info);
    setupRadioCard(grid, card, c.id === selectedCharId, () => {
      selectedCharId = c.id;
      sound.playXp();
      renderCharacterCards();
    });
    grid.appendChild(card);
  });
}

function startTitleAnimation() {
  if (titleAnimId) cancelAnimationFrame(titleAnimId);
  const heroCanvas = $('titleHeroCanvas');

  const tick = (now) => {
    if ($('titleScreen').classList.contains('hidden')) {
      titleAnimId = null;
      return;
    }
    const time = now / 1000;
    const selectedChar = CHARACTERS.find((c) => c.id === selectedCharId) || CHARACTERS[0];
    drawTitleHeroScene(heroCanvas, time, selectedChar.variant, selectedMapId, customAvatarImg);

    document.querySelectorAll('.char-card').forEach((card) => {
      const cid = card.dataset.char;
      const char = CHARACTERS.find((x) => x.id === cid);
      const cv = card.querySelector('canvas');
      if (!cv || !char) return;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      drawDoro(ctx, 64, 72, {
        scale: 1.8,
        facing: 1,
        moving: cid === selectedCharId,
        walkPhase: time * 7.5,
        variant: char.variant,
        burstActive: cid === selectedCharId,
        time,
      });
    });

    titleAnimId = requestAnimationFrame(tick);
  };
  titleAnimId = requestAnimationFrame(tick);
}

// ==================== HUD UPDATES ====================
function setMeter(id, value, max) {
  const el = $(id);
  const text = `${Math.floor(value)} / ${max}`;
  if (el.lastMeter === text) return;
  el.lastMeter = text;
  el.setAttribute('aria-valuemin', 0);
  el.setAttribute('aria-valuemax', max);
  el.setAttribute('aria-valuenow', Math.floor(value));
  el.setAttribute('aria-valuetext', text);
}

function showHint() {
  let key = currentHint(game);
  if (key && window.matchMedia('(pointer: coarse)').matches && I18N.zh[`${key}Touch`]) key += 'Touch';
  $('hintBox').classList.toggle('hidden', !key);
  if (key) $('hintBox').textContent = t(key);
}

function updateHud(data) {
  showHint();
  setMeter('xpBar', data.xp, data.xpToNext);
  setMeter('hpBar', data.hp, data.maxHp);
  const xpPct = Math.min(100, (data.xp / Math.max(1, data.xpToNext)) * 100);
  $('xpFill').style.width = `${xpPct}%`;
  $('hudLevel').textContent = `${t('level')} ${data.level}`;
  $('hudTimer').textContent = fmtTime(data.time);
  $('hudKills').textContent = data.kills;
  $('hudCoins').textContent = data.coins;
  $('endlessBadge').classList.toggle('hidden', !data.endless);
  $('endlessBadge').textContent = t('endlessMode');

  const feverEl = $('feverBadge');
  if (data.feverTimer > 0) {
    feverEl.classList.remove('hidden');
    feverEl.textContent = `🌟 FEVER 2× (${data.feverTimer.toFixed(0)}s)`;
  } else {
    feverEl.classList.add('hidden');
  }

  const hpPct = Math.max(0, Math.min(100, (data.hp / Math.max(1, data.maxHp)) * 100));
  $('hudHpFill').style.width = `${hpPct}%`;
  $('hudHpText').textContent = `${data.hp} / ${data.maxHp}`;

  const burstBtn = $('btnBurst');
  const burstFill = $('burstFill');
  const burstLabel = $('burstLabel');
  if (data.burstTimer > 0) {
    burstFill.style.width = `${(data.burstTimer / 8) * 100}%`;
    burstLabel.textContent = `${t('burstActive')} ${data.burstTimer.toFixed(1)}s`;
    burstBtn.disabled = true;
    burstBtn.classList.remove('ready');
    burstBtn.classList.add('active');
  } else if (data.burstCharge >= 100) {
    burstFill.style.width = '100%';
    burstLabel.textContent = t('burstReady');
    burstBtn.disabled = false;
    burstBtn.classList.add('ready');
    burstBtn.classList.remove('active');
  } else {
    burstFill.style.width = `${Math.floor(data.burstCharge)}%`;
    burstLabel.textContent = `${t('burstCharging')} ${Math.floor(data.burstCharge)}%`;
    burstBtn.disabled = true;
    burstBtn.classList.remove('ready', 'active');
  }

  if (data.boss) {
    $('bossBarWrap').classList.remove('hidden');
    $('bossName').textContent = data.boss.name[lang] || data.boss.name.zh;
    $('bossHpText').textContent = `${Math.ceil(data.boss.hp)} / ${data.boss.maxHp}`;
    $('bossHpFill').style.width = `${Math.max(0, (data.boss.hp / data.boss.maxHp) * 100)}%`;
    setMeter('bossBarWrap', Math.ceil(data.boss.hp), data.boss.maxHp);
    renderBossMarks(data.boss.marks);
  } else {
    $('bossBarWrap').classList.add('hidden');
  }

  renderSlots($('weaponSlots'), data.weapons, WEAPONS, 6, true);
  renderSlots($('passiveSlots'), data.passives, PASSIVES, 6, false);
}

/** Lines on the boss bar where a new phase begins */
function renderBossMarks(marks) {
  const el = $('bossHpMarks');
  const key = marks.join();
  if (el.dataset.marks === key) return;
  el.dataset.marks = key;
  el.innerHTML = marks.map((m) => `<i style="left:${m * 100}%"></i>`).join('');
}

function renderSlots(container, ownedMap, defs, maxSlots, isWeapon) {
  const entries = Object.entries(ownedMap);
  let html = '';
  for (let i = 0; i < maxSlots; i++) {
    if (entries[i]) {
      const [id, val] = entries[i];
      const def = defs[id];
      const evolved = isWeapon && val.evolved;
      const lv = isWeapon ? val.level : val;
      const icon = evolved ? def.evolvedIcon : def.icon;
      const badge = evolved ? '★' : `L${lv}`;
      const title = evolved ? def.evolvedName[lang] : def.name[lang];
      html += `<div class="inv-slot filled${evolved ? ' evolved' : ''}" title="${title}" role="img" aria-label="${title} ${badge}">${icon}<span class="slot-lv">${badge}</span></div>`;
    } else {
      html += `<div class="inv-slot"></div>`;
    }
  }
  // Called about 12 times a second; rebuild only when something changed
  if (container.lastHtml === html) return;
  container.lastHtml = html;
  container.innerHTML = html;
}

// ==================== BANNERS & CUT-IN ====================
function showBanner(i18nKey, style = 'pink') {
  const el = $('eventBanner');
  el.textContent = t(i18nKey);
  el.className = `event-banner ${style}`;
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => el.classList.add('hidden'), 3000);
}

function hideFullBurstCutIn() {
  clearTimeout(cutinTimeout);
  $('burstCutin').classList.add('hidden');
}

function showFullBurstCutIn(char) {
  const wrap = $('burstCutin');
  drawBurstCutIn($('burstCanvas'), char.variant, customAvatarImg);
  $('cutinMain').textContent = char.burst.name[lang];
  $('cutinDesc').textContent = char.burst.desc[lang];
  wrap.classList.remove('hidden');
  const band = wrap.querySelector('.cutin-band');
  band.style.animation = 'none';
  void band.offsetWidth;
  band.style.animation = '';
  clearTimeout(cutinTimeout);
  cutinTimeout = setTimeout(hideFullBurstCutIn, 1400);
}

// ==================== LEVEL-UP MODAL (WITH REROLL & SKIP) ====================
/** While banning, a click on a new item removes it instead of taking it */
function setBanning(on) {
  $('btnBan').setAttribute('aria-pressed', String(on));
  $('upgradeGrid').classList.toggle('banning', on);
  $('levelUpSub').textContent = t(on ? 'banSub' : 'levelUpSub');
  [...$('upgradeGrid').children].forEach((card, i) => { card.disabled = on && !activeUpgradeChoices[i].isNew; });
}

function openLevelUpModal(choices, rerollsLeft = 0) {
  activeUpgradeChoices = choices;
  $('rerollCount').textContent = rerollsLeft;
  $('btnReroll').disabled = rerollsLeft <= 0;

  const grid = $('upgradeGrid');
  grid.innerHTML = '';
  grid.classList.toggle('four', choices.length > 3);

  choices.forEach((ch, idx) => {
    const btn = document.createElement('button');
    btn.className = `upgrade-card${ch.kind === 'evolve' ? ' evolve-card' : ''}`;

    let icon = '✨', tagHtml = '', name = '', desc = '', synergyHtml = '';
    if (ch.kind === 'evolve') {
      const def = WEAPONS[ch.id];
      icon = def.evolvedIcon;
      tagHtml = `<span class="upgrade-tag evolve">${t('evolveTag')}</span>`;
      name = def.evolvedName[lang];
      desc = def.evolvedDesc[lang];
    } else if (ch.kind === 'weapon') {
      const def = WEAPONS[ch.id];
      const syn = PASSIVES[def.synergyPassive];
      icon = def.icon;
      tagHtml = ch.isNew ? `<span class="upgrade-tag new">${t('newTag')}</span>` : `<span class="upgrade-tag">LV ${ch.nextLevel}</span>`;
      name = def.name[lang];
      desc = def.levelTips[lang][ch.nextLevel - 1] || def.desc[lang];
      synergyHtml = `<div class="upgrade-synergy">${t('synergyHint')}: ${syn.icon} ${syn.name[lang]}</div>`;
    } else if (ch.kind === 'passive') {
      const def = PASSIVES[ch.id];
      icon = def.icon;
      tagHtml = ch.isNew ? `<span class="upgrade-tag new">${t('newTag')}</span>` : `<span class="upgrade-tag">LV ${ch.nextLevel}</span>`;
      name = def.name[lang];
      desc = def.desc[lang];
    }

    btn.innerHTML = `
      <div class="upgrade-top">
        <div class="upgrade-icon">${icon}</div>
        ${tagHtml}
      </div>
      <div class="upgrade-name">${name}</div>
      <div class="upgrade-desc">${desc}</div>
      ${synergyHtml}
      <div class="upgrade-key">[${idx + 1}]</div>
    `;
    btn.addEventListener('click', () => selectUpgrade(idx));
    grid.appendChild(btn);
  });

  const { bansLeft } = game.player;
  $('banCount').textContent = bansLeft;
  $('btnBan').disabled = bansLeft <= 0 || choices.length < 2 || !choices.some((c) => c.isNew);
  setBanning(false);

  showDialog('levelUpModal');
  // Rerolling with the last reroll disables the button that had focus
  if ($('btnReroll').disabled && document.activeElement !== $('btnSkipHeal')) {
    $('levelUpModal').querySelector('.modal-card').focus({ preventScroll: true });
  }
}

function selectUpgrade(idx) {
  const ch = activeUpgradeChoices[idx];
  if (!ch) return;
  if ($('upgradeGrid').classList.contains('banning')) {
    if (!ch.isNew) return;
    openLevelUpModal(game.banChoice(ch, activeUpgradeChoices), game.player.rerollsLeft);
    $('levelUpModal').querySelector('.modal-card').focus({ preventScroll: true });
    return;
  }
  activeUpgradeChoices = [];
  hideDialog('levelUpModal');
  game.applyChoice(ch);
}

window.addEventListener('keydown', (e) => {
  // Ignore key repeat: queued level-ups reopen the dialog at once
  if (!e.repeat && !$('levelUpModal').classList.contains('hidden')) {
    if (/^[1-4]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      if (activeUpgradeChoices[idx]) selectUpgrade(idx);
    }
  }
});

// ==================== TREASURE CHEST MODAL ====================
function openChestModal({ rewards, bonusCoins }) {
  const box = $('chestRewards');
  box.innerHTML = '';

  rewards.forEach((rw) => {
    const row = document.createElement('div');
    row.className = `chest-item${rw.kind === 'evolve' ? ' evolved' : ''}`;
    if (rw.kind === 'evolve') {
      const def = WEAPONS[rw.id];
      row.innerHTML = `<div class="chest-item-icon">${def.evolvedIcon}</div><div><div style="font-weight:900;color:#ffd166">${t('evolveTag')} — ${def.evolvedName[lang]}</div><div style="font-size:12px;color:#f3d6e8">${def.evolvedDesc[lang]}</div></div>`;
    } else if (rw.kind === 'weapon') {
      const def = WEAPONS[rw.id];
      row.innerHTML = `<div class="chest-item-icon">${def.icon}</div><div><div style="font-weight:900">${def.name[lang]} → LV ${rw.nextLevel}</div><div style="font-size:12px;color:#b8a4cc">${def.levelTips[lang][rw.nextLevel - 1] || ''}</div></div>`;
    } else {
      const def = PASSIVES[rw.id];
      row.innerHTML = `<div class="chest-item-icon">${def.icon}</div><div><div style="font-weight:900">${def.name[lang]} → LV ${rw.nextLevel}</div><div style="font-size:12px;color:#b8a4cc">${def.desc[lang]}</div></div>`;
    }
    box.appendChild(row);
  });

  const coinRow = document.createElement('div');
  coinRow.className = 'chest-item';
  coinRow.innerHTML = `<div class="chest-item-icon">🍊</div><div><div style="font-weight:900;color:#ffd166">+${bonusCoins} ${t('coins')} & +25% HP</div></div>`;
  box.appendChild(coinRow);
  showDialog('chestModal');
}

// ==================== EDEN SHOP ====================
/**
 * Rebuilding a list drops keyboard focus; give it back to the same row.
 * If that button is used up, wait on the dialog: moving on could buy something by accident.
 */
function refocusRow(list, index) {
  const button = list.querySelectorAll('button')[index];
  (button.disabled ? list.closest('.modal-card') : button).focus({ preventScroll: true });
}

/** For a redraw the player did not ask for: focus stays on its row, if it was on one */
function redrawList(list, render) {
  const index = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  render();
  if (index !== -1) refocusRow(list, index);
}

function renderShop() {
  $('shopCoins').textContent = save.coins;
  const grid = $('shopGrid');
  grid.innerHTML = '';

  META_UPGRADES.forEach((up, index) => {
    const lv = save.upgrades[up.id] || 0;
    const isMax = lv >= up.maxLevel;
    const cost = up.baseCost + lv * up.costStep;
    const canAfford = !isMax && save.coins >= cost;

    const item = document.createElement('div');
    item.className = 'shop-item';
    let pips = '';
    for (let i = 0; i < up.maxLevel; i++) pips += `<div class="shop-pip${i < lv ? ' filled' : ''}"></div>`;

    item.innerHTML = `
      <div class="shop-item-top">
        <div class="shop-item-icon">${up.icon}</div>
        <div class="shop-item-name">${up.name[lang]}</div>
      </div>
      <div class="shop-item-desc">${up.desc[lang]}</div>
      <div class="shop-pips">${pips}</div>
      <button class="btn ${isMax ? 'ghost-btn' : 'secondary-btn'} shop-buy-btn" ${canAfford ? '' : 'disabled'}>
        ${isMax ? t('maxed') : `${t('buy')} (🍊 ${cost})`}
      </button>
    `;
    item.querySelector('button').addEventListener('click', () => {
      const bought = changeSave(() => {
        // Another tab may have bought this level or spent the coins
        if (isMax || (save.upgrades[up.id] || 0) !== lv || save.coins < cost) return false;
        save.coins -= cost;
        save.upgrades[up.id] = lv + 1;
      });
      if (bought) sound.playLevelUp();
      renderShop();
      refocusRow(grid, index);
      updateTitleMeta();
    });
    grid.appendChild(item);
  });
}

// ==================== CODEX & ACHIEVEMENTS ====================
function renderCodex() {
  $('codexCoins').textContent = save.coins;

  // 1. Achievements panel
  const achPanel = $('achPanel');
  achPanel.innerHTML = '';
  ACHIEVEMENTS.forEach((a, index) => {
    const unlocked = a.check(save);
    const claimed = save.claimedAchievements.includes(a.id);
    const row = document.createElement('div');
    row.className = `ach-row${unlocked && !claimed ? ' unlocked' : ''}`;
    row.innerHTML = `
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-info">
        <div class="ach-name">${a.name[lang]}</div>
        <div class="ach-desc">${a.desc[lang]}</div>
      </div>
      <button class="btn ${unlocked && !claimed ? 'gold-btn' : 'ghost-btn'} small-btn" ${unlocked && !claimed ? '' : 'disabled'}>
        ${claimed ? t('claimed') : (unlocked ? `${t('claimReward')} 🍊${a.reward}` : `🔒 🍊${a.reward}`)}
      </button>
    `;
    const btn = row.querySelector('button');
    if (unlocked && !claimed) {
      btn.addEventListener('click', () => {
        const paid = changeSave(() => {
          if (save.claimedAchievements.includes(a.id)) return false;
          save.claimedAchievements.push(a.id);
          save.coins += a.reward;
        });
        if (paid) sound.playChest();
        renderCodex();
        refocusRow(achPanel, index);
        updateTitleMeta();
      });
    }
    achPanel.appendChild(row);
  });

  // 2. Super Weapon Recipes panel
  const recPanel = $('recipesPanel');
  recPanel.innerHTML = '';
  Object.values(WEAPONS).forEach((w) => {
    const syn = PASSIVES[w.synergyPassive];
    const row = document.createElement('div');
    row.className = 'recipe-row';
    row.innerHTML = `
      <div class="recipe-formula">
        <span>${w.icon} ${w.name[lang]} (L8)</span>
        <span class="recipe-arrow">+</span>
        <span>${syn.icon} ${syn.name[lang]}</span>
        <span class="recipe-arrow">→</span>
        <span class="recipe-evo">${w.evolvedIcon} ${w.evolvedName[lang]}</span>
      </div>
    `;
    recPanel.appendChild(row);
  });
}

const PORTRAIT = 60;

/** Drawn when its tab opens: pictures of every enemy are not worth a slower start */
function renderBestiary() {
  const panel = $('enemiesPanel');
  panel.innerHTML = '';
  for (const map of [...MAPS, { id: 'all' }, { id: 'elites' }]) {
    const types = CASTS[map.id]?.types || ENEMY_TYPES;
    const title = document.createElement('h3');
    title.className = 'codex-map';
    title.textContent = map.name ? `${map.icon} ${map.name[lang]}` : t(map.id === 'all' ? 'allMaps' : 'elites');
    panel.appendChild(title);

    for (const { type, name, hint, look } of BESTIARY[map.id]) {
      const row = document.createElement('div');
      row.className = 'enemy-row';
      row.innerHTML = `
        <canvas width="${PORTRAIT * 2}" height="${PORTRAIT * 2}" aria-hidden="true"></canvas>
        <div class="ach-info">
          <div class="ach-name">${name[lang]}</div>
          <div class="ach-desc">${hint[lang]}</div>
        </div>
      `;
      const enemy = {
        type, x: 0, y: 0, vx: 1, vy: 0, radius: types[type].radius, isBoss: !!types[type].isBoss, noShadow: true,
        seed: 0, hitFlash: 0, freezeTimer: 0, slowTimer: 0, telegraphTimer: 0, ...look,
      };
      const ctx = row.querySelector('canvas').getContext('2d');
      ctx.translate(PORTRAIT, PORTRAIT);
      const zoom = PORTRAIT / getEnemySprite(enemy).half;
      ctx.scale(zoom, zoom);
      if (enemy.elite) drawElitePortrait(ctx, enemy);
      else drawEnemy(ctx, enemy, 0);
      panel.appendChild(row);
    }
  }
}

// ==================== SUMMARY / VICTORY / PAUSE ====================
/** Inside changeSave: keeps the best run of the day and pays its first win */
function recordDaily(day, { victory, kills, time }) {
  if (isNextDay(save.daily?.day, day)) return; // a newer day was played in another tab
  const old = save.daily?.day === day ? save.daily : null;
  const better = !old || (victory !== old.won ? victory : (victory ? kills > old.kills : time > old.time));
  const best = better ? { day, won: victory, kills, time } : { ...old };
  best.paid = !!old?.paid;
  if (victory && !best.paid) {
    best.paid = true;
    save.coins += DAILY_REWARD;
    save.records.dailyWins += 1;
  }
  save.daily = best;
}

function commitRunRecords(summary) {
  // A run that goes endless is summarised twice; bank only what is new
  const before = committed;
  // The change below may be repeated later, when another run is already on
  const day = runDaily?.day;
  const run = { ...summary, daily: !!day, difficulty: runDifficulty };
  const coins = run.coinsEarned - (before?.coinsEarned || 0);
  const kills = run.kills - (before?.kills || 0);
  committed = run;
  changeSave(() => {
    save.coins += coins;
    save.stats.totalKills += kills;
    addToRecords(save.records, run, before);
    if (summary.coinsEarned > save.stats.maxCoinsRun) save.stats.maxCoinsRun = summary.coinsEarned;
    if (summary.time > save.bestTime) save.bestTime = summary.time;
    if (summary.kills > save.bestKills) save.bestKills = summary.kills;
    if (day) recordDaily(day, summary);
    else if (summary.victory && !save.difficultiesWon.includes(run.difficulty)) save.difficultiesWon.push(run.difficulty);
    if (summary.mapId && !save.stats.mapsPlayed.includes(summary.mapId)) {
      save.stats.mapsPlayed.push(summary.mapId);
    }
  });
  updateTitleMeta();
}

const isDailyPaid = () => !!runDaily && save.daily?.day === runDaily.day && save.daily.paid;

let saveCard = null; // draws and saves the picture of the run on the result screen
$('btnSaveCard').addEventListener('click', () => saveCard?.());

function openSummaryModal(summary, isVictory) {
  const openLevels = () => DIFFICULTIES.filter((d) => isUnlocked(d.id, save));
  commitRunRecords(summary);
  if (isDailyPaid() && !paidBeforeRun) {
    paidBeforeRun = true;
    runNews.push(t('dailyBonus').replace('{coins}', DAILY_REWARD));
  }
  for (const d of openLevels()) {
    if (openBeforeRun.has(d.id)) continue;
    openBeforeRun.add(d.id);
    runNews.push(t('unlockedDifficulty').replace('{name}', d.name[lang]));
  }
  const level = DIFFICULTIES.find((d) => d.id === runDifficulty);
  $('summaryMode').textContent = [runDaily ? `📅 ${t('dailyTitle')}` : `${level.icon} ${level.name[lang]}`, ...runNews].join('　');

  const reached = ACHIEVEMENTS.filter((a) => a.check(save) && !unlockedBeforeRun.has(a.id));
  const names = reached.map((a) => a.name[lang]).join(lang === 'zh' ? '、' : ', ');
  $('summaryAch').textContent = t('achThisRun').replace('{names}', names);
  $('summaryAch').classList.toggle('hidden', reached.length === 0);

  const badge = $('summaryBadge');
  badge.textContent = isVictory ? 'VICTORY' : 'DEFEAT';
  badge.className = `summary-badge${isVictory ? ' victory' : ''}`;
  $('summaryTitle').textContent = isVictory ? t('victoryTitle') : t('gameOverTitle');
  $('summarySub').textContent = isVictory ? t('victorySub') : t('gameOverSub');
  $('btnEndless').classList.toggle('hidden', !isVictory);

  $('sumTime').textContent = fmtTime(summary.time);
  $('sumKills').textContent = summary.kills;
  $('sumLevel').textContent = summary.level;
  $('sumCoins').textContent = `+${summary.coinsEarned}`;
  // New players do not know what coins are for: point to the shop once they can buy something
  const affordable = META_UPGRADES.some((up) => {
    const lv = save.upgrades[up.id] || 0;
    return lv < up.maxLevel && save.coins >= up.baseCost + lv * up.costStep;
  });
  $('btnSummaryShop').classList.toggle('hidden', !affordable);
  $('btnSummaryShop').textContent = t('spendCoins').replace('{coins}', save.coins.toLocaleString());

  const dpsList = $('dpsList');
  dpsList.innerHTML = '';
  const entries = Object.entries(summary.damageByWeapon)
    .filter(([, dmg]) => dmg > 0)
    .sort((a, b) => b[1] - a[1]);
  const maxDmg = entries[0]?.[1] || 1;

  entries.forEach(([wid, dmg]) => {
    const def = WEAPONS[wid];
    const wState = summary.weapons[wid];
    let label = wid === 'burst' ? '⚡ FULL BURST' : wid;
    if (def) {
      label = wState?.evolved ? `${def.evolvedIcon} ${def.evolvedName[lang]}` : `${def.icon} ${def.name[lang]}`;
    }
    const pct = Math.max(4, Math.round((dmg / maxDmg) * 100));
    const row = document.createElement('div');
    row.className = 'dps-row';
    row.innerHTML = `
      <div class="dps-name" title="${label}">${label}</div>
      <div class="dps-bar-track"><div class="dps-bar-fill" style="width:${pct}%"></div></div>
      <div class="dps-val">${dmg.toLocaleString()}</div>
    `;
    dpsList.appendChild(row);
  });

  saveCard = () => shareRunCard(drawRunCard(summary, {
    title: t('gameTitle'),
    badge: isVictory ? 'VICTORY' : 'DEFEAT',
    mode: runDaily ? `📅 ${t('dailyTitle')} ${runDaily.day}` : `${level.icon} ${level.name[lang]}`,
    date: dayKey(),
    stats: [
      [t('survivedTime'), fmtTime(summary.time)],
      [t('totalKills'), summary.kills.toLocaleString()],
      [t('finalLevel'), String(summary.level)],
      [t('coinsEarned'), `+${summary.coinsEarned}`],
    ],
  }, { lang, customImg: customAvatarImg }), `doro-${dayKey()}.png`);

  showDialog('summaryModal');
}

/** What is in hand, and what each weapon still needs to evolve */
function renderPauseBuild() {
  const { weapons, passives } = game.player;
  $('pauseBuild').innerHTML = Object.entries(weapons).map(([id, { level, evolved }]) => {
    const def = WEAPONS[id];
    const partner = PASSIVES[def.synergyPassive];
    const needs = [];
    if (level < def.maxLevel) needs.push(`Lv ${level} → ${def.maxLevel}`);
    if (!passives[def.synergyPassive]) needs.push(`${partner.icon} ${partner.name[lang]}`);
    const note = needs.length ? t('buildNeeds').replace('{list}', needs.join(lang === 'zh' ? '、' : ', ')) : t('buildReady');
    return `
      <div class="build-row${evolved ? ' evolved' : ''}">
        <span class="build-icon">${evolved ? def.evolvedIcon : def.icon}</span>
        <div>
          <div class="ach-name">${evolved ? `${def.evolvedName[lang]} ★` : def.name[lang]}</div>
          ${evolved ? '' : `<div class="ach-desc">${note}</div>`}
        </div>
      </div>
    `;
  }).join('');
}

function togglePause() {
  if (!$('settingsModal').classList.contains('hidden')) {
    closeSettings(); // Esc leaves settings first
    return;
  }
  if (game.state === 'playing') {
    game.pause();
    renderPauseBuild();
    showDialog('pauseModal');
  } else if (game.state === 'paused') {
    hideDialog('pauseModal');
    game.resume();
  }
}

function showMuteState() {
  $('btnMute').textContent = sound.muted ? '🔇' : '🔊';
  $('btnMute').setAttribute('aria-pressed', String(sound.muted));
}

function toggleMute() {
  const muted = sound.toggleMute();
  showMuteState();
  changeSave(() => { save.muted = muted; });
  if (!muted && game.state === 'playing') sound.startBgm();
}

// ==================== SETTINGS ====================
const SETTING_SLIDERS = { setMusic: 'music', setSfx: 'sfx' };
const SETTING_SWITCHES = { setShake: 'shake', setFlash: 'flash', setDamageNums: 'damageNums', setAutoBurst: 'autoBurst', setVibrate: 'vibrate' };

function applySettings() {
  const s = save.settings;
  sound.setVolume(s.music / 100, s.sfx / 100);
  game.settings = { ...s };
}

function fillSettings() {
  for (const [id, key] of Object.entries(SETTING_SLIDERS)) {
    $(id).value = save.settings[key];
    $(`${id}Val`).textContent = `${save.settings[key]}%`;
  }
  for (const [id, key] of Object.entries(SETTING_SWITCHES)) $(id).checked = save.settings[key];
}

let pendingBackup = null; // read from a file, waiting for a yes

function showBackup(message = t('backupNote'), backup = null) {
  pendingBackup = backup;
  $('backupMsg').textContent = message;
  for (const id of ['btnBackupSave', 'btnBackupLoad']) $(id).classList.toggle('hidden', !!backup);
  for (const id of ['btnBackupYes', 'btnBackupNo']) $(id).classList.toggle('hidden', !backup);
}

$('btnBackupSave').addEventListener('click', () => {
  syncSave();
  downloadBackup(save);
});
$('btnBackupLoad').addEventListener('click', () => $('backupInput').click());
$('backupInput').addEventListener('change', async () => {
  const backup = await readBackup($('backupInput').files[0]);
  $('backupInput').value = ''; // the same file can be chosen again
  if (!backup) {
    showBackup(t('backupBad'));
    return;
  }
  showBackup(t('backupAsk').replace('{day}', backup.savedOn).replace('{coins}', backup.save.coins).replace('{wins}', backup.save.records.wins), backup);
  $('btnBackupNo').focus();
});
$('btnBackupNo').addEventListener('click', () => {
  showBackup();
  $('btnBackupLoad').focus();
});
$('btnBackupYes').addEventListener('click', () => {
  if (writeSaveData(pendingBackup.save)) {
    window.location.reload();
    return;
  }
  showBackup(t('backupFull'));
  $('btnBackupLoad').focus();
});

function openSettings() {
  fillSettings();
  showBackup();
  $('backupBox').classList.toggle('hidden', game.state !== 'idle'); // not in the middle of a run
  showDialog('settingsModal');
}

function closeSettings() {
  hideDialog('settingsModal');
}

$('vibrateRow').classList.toggle('hidden', !(navigator.vibrate && window.matchMedia('(pointer: coarse)').matches));
for (const [id, key] of Object.entries(SETTING_SLIDERS)) {
  $(id).addEventListener('input', () => {
    const value = Number($(id).value);
    if (sound.muted && value > 0) toggleMute(); // turning it up means wanting sound
    save.settings[key] = value; // heard now, stored on release
    $(`${id}Val`).textContent = `${value}%`;
    applySettings();
  });
  $(id).addEventListener('change', () => {
    const value = Number($(id).value);
    changeSave(() => { save.settings[key] = value; });
    applySettings();
    if (key === 'sfx') sound.playLevelUp(); // let them hear the new level
  });
}
for (const [id, key] of Object.entries(SETTING_SWITCHES)) {
  $(id).addEventListener('change', () => {
    const on = $(id).checked;
    changeSave(() => { save.settings[key] = on; });
    applySettings();
  });
}

/** daily: today's challenge, or null for a run with the choices of the title screen */
function startNewRun(daily = null) {
  syncSave();
  runDaily = daily;
  runDifficulty = daily ? 'normal' : selectedDifficulty;
  runNews = [];
  paidBeforeRun = isDailyPaid();
  openBeforeRun = new Set(DIFFICULTIES.filter((d) => isUnlocked(d.id, save)).map((d) => d.id));
  unlockedBeforeRun = new Set(ACHIEVEMENTS.filter((a) => a.check(save)).map((a) => a.id));
  const mapId = daily ? daily.map.id : selectedMapId;
  changeSave(() => {
    if (save.stats.mapsPlayed.includes(mapId)) return false;
    save.stats.mapsPlayed.push(mapId);
  });
  $('titleScreen').classList.add('hidden');
  hideAllDialogs();
  $('hud').classList.remove('hidden');
  $('gameCanvas').focus({ preventScroll: true });
  sound.ensureContext();
  committed = null;
  startHints(save.records.runs === 0 && save.stats.totalKills === 0);
  if (daily) game.startRun(daily.char.id, mapId, null, daily.rules);
  else {
    const { rules } = DIFFICULTIES.find((d) => d.id === runDifficulty);
    game.startRun(selectedCharId, mapId, { ...save.upgrades }, rules); // a copy: another tab may shop meanwhile
  }
}

function returnToTitle() {
  game.stop();
  $('hud').classList.add('hidden');
  hideAllDialogs();
  $('titleScreen').classList.remove('hidden');
  ignoreStrayClicks('titleScreen');
  $('btnStart').focus({ preventScroll: true });
  updateTitleMeta();
  startTitleAnimation();
}

// ==================== WIRE UP EVENTS ====================
$('btnStart').addEventListener('click', () => startNewRun());
$('btnOpenDaily').addEventListener('click', () => { renderDaily(); showDialog('dailyModal'); });
$('btnDailyClose').addEventListener('click', () => hideDialog('dailyModal'));
$('btnDailyStart').addEventListener('click', () => startNewRun(shownDaily));

$('btnOpenShop').addEventListener('click', () => { renderShop(); showDialog('shopModal'); });
$('btnShopClose').addEventListener('click', () => hideDialog('shopModal'));
$('btnShopReset').addEventListener('click', () => {
  changeSave(() => {
    META_UPGRADES.forEach((up) => {
      const lv = save.upgrades[up.id] || 0;
      for (let i = 0; i < lv; i++) save.coins += up.baseCost + i * up.costStep;
      save.upgrades[up.id] = 0;
    });
  });
  renderShop();
  updateTitleMeta();
});

const CODEX_TABS = { tabBtnAch: 'achPanel', tabBtnRecipes: 'recipesPanel', tabBtnEnemies: 'enemiesPanel', tabBtnRecords: 'recordsPanel' };

function selectCodexTab(chosen) {
  if (chosen === 'tabBtnEnemies') renderBestiary();
  if (chosen === 'tabBtnRecords') renderRecords($('recordsPanel'), save, { lang, t, fmtTime });
  for (const [tab, panel] of Object.entries(CODEX_TABS)) {
    $(tab).classList.toggle('active', tab === chosen);
    $(tab).setAttribute('aria-selected', String(tab === chosen));
    $(panel).classList.toggle('hidden', tab !== chosen);
  }
}

$('btnOpenCodex').addEventListener('click', () => {
  renderCodex();
  selectCodexTab('tabBtnAch');
  showDialog('codexModal');
});
$('btnCodexClose').addEventListener('click', () => hideDialog('codexModal'));
for (const tab of Object.keys(CODEX_TABS)) $(tab).addEventListener('click', () => selectCodexTab(tab));

$('btnCustomAvatar').addEventListener('click', () => $('avatarInput').click());
$('avatarInput').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleAvatarUpload(file);
  e.target.value = '';
});
$('btnClearAvatar').addEventListener('click', () => {
  showAvatarMessage(null);
  changeSave(() => { save.customAvatar = null; });
  loadCustomAvatarFromSave();
});

$('btnReroll').addEventListener('click', () => {
  const next = game.rerollChoices();
  if (next && next.length > 0) {
    openLevelUpModal(next, game.player.rerollsLeft);
  }
});
$('btnBan').addEventListener('click', () => setBanning($('btnBan').getAttribute('aria-pressed') !== 'true'));
$('btnSkipHeal').addEventListener('click', () => {
  activeUpgradeChoices = [];
  hideDialog('levelUpModal');
  game.skipLevelUpAndHeal();
});

$('btnLang').addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  changeSave(() => { save.lang = lang; });
  applyI18n();
});

$('btnMute').addEventListener('click', toggleMute);
$('btnPause').addEventListener('click', togglePause);
$('btnSettingsTitle').addEventListener('click', openSettings);
$('btnSettingsPause').addEventListener('click', openSettings);
$('btnSettingsClose').addEventListener('click', closeSettings);
window.addEventListener('keydown', (e) => {
  // In a run, the game's own Esc handler does this
  if (e.key === 'Escape' && game.state === 'idle') hideAllDialogs();
});
$('btnBurst').addEventListener('click', () => game.tryTriggerFullBurst());
$('btnResume').addEventListener('click', togglePause);
// Phones may drop a hidden tab without warning, so bank what is new as it goes away.
// `committed` keeps the same coins from being paid again if the player comes back.
function bankUnfinishedRun() {
  if (game.state !== 'idle') commitRunRecords(game.getRunSummary());
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) bankUnfinishedRun();
  else showOtherTabsChanges(); // a sleeping tab can miss storage events
});
window.addEventListener('pagehide', bankUnfinishedRun);

// Leaving mid-run still keeps what was earned
$('btnRestartPause').addEventListener('click', () => {
  commitRunRecords(game.getRunSummary());
  startNewRun(runDaily);
});
$('btnQuitTitle').addEventListener('click', () => {
  commitRunRecords(game.getRunSummary());
  returnToTitle();
});
$('btnPlayAgain').addEventListener('click', () => startNewRun(runDaily));
$('btnSummaryTitle').addEventListener('click', returnToTitle);
$('btnSummaryShop').addEventListener('click', () => {
  returnToTitle();
  $('btnOpenShop').click();
});
$('btnEndless').addEventListener('click', () => {
  hideDialog('summaryModal');
  game.enterEndlessMode();
});
function claimChest() {
  hideDialog('chestModal');
  game.resume();
}
$('btnChestClaim').addEventListener('click', claimChest);

// Space takes the loot too. It counts from a fresh press to its release: a key still
// held from a burst must not close the chest, nor this press set off a burst.
let chestSpace = false;
window.addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.repeat) return;
  const chest = $('chestModal');
  // Buttons answer Space themselves; after a click beside the card the focus is on the page
  const free = [chest.querySelector('.modal-card'), document.body].includes(document.activeElement);
  chestSpace = free && openDialogs[openDialogs.length - 1]?.id === 'chestModal' && !chest.classList.contains('arming');
});
window.addEventListener('keyup', (e) => {
  if (e.key !== ' ' || !chestSpace) return;
  chestSpace = false;
  if (openDialogs[openDialogs.length - 1]?.id === 'chestModal') claimChest();
});

// Initialize!
if (save.muted) {
  sound.setMuted(true);
  showMuteState();
}
applySettings();
loadCustomAvatarFromSave();
applyI18n();
startTitleAnimation();

// ==================== GAME CONTROLLER ====================
setupGamepad({
  game,
  togglePause,
  topScreen: () => {
    const top = openDialogs[openDialogs.length - 1];
    if (top) return $(top.id);
    return $('titleScreen').classList.contains('hidden') ? null : $('titleScreen');
  },
});

// ==================== OFFLINE PLAY ====================
if ('serviceWorker' in navigator) {
  const { serviceWorker } = navigator;
  // After the title screen has settled; a worker that has just been replaced cannot do it
  const askToKeep = () => serviceWorker.ready.then((reg) => setTimeout(() => reg.active?.postMessage('keep'), 1500));
  serviceWorker.addEventListener('controllerchange', askToKeep);
  serviceWorker.register('sw.js').then(askToKeep).catch(() => {}); // private windows may refuse; the game plays on online
}
