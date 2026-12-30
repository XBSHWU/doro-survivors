// ============================================================
// DORO SURVIVORS 2.0 — Core Vampire Survivors Simulation Engine
// ============================================================

import { CHARACTERS, WEAPONS, PASSIVES, ENEMY_TYPES } from './config.js';
import { sound } from './audio.js';
import {
  setSpriteScale,
  drawBattlefield,
  drawMapProp,
  drawDoro,
  drawMandarin,
  drawKatanaSlash,
  drawMeteor,
  drawTurret,
  drawEnemy,
  drawPool,
  drawBolt,
  drawEnemyBullet,
} from './sprites.js';
import { Effects, drawBossTitleCard } from './effects.js';
import { BURST_TIME, startBurst, updateBurst, drawBurst, burstSpeed, isDashing } from './bursts.js';
import { CASTS } from './casts.js';
import { NORMAL_RULES } from './modes.js';
import { createExtraWeapons, updateExtraWeapons, drawExtraWeapons } from './weapons-extra.js';
import {
  createElites, updateElites, eliteDamage, eliteKilled, drawElitesFloor, drawElitesOver, gooSpeed, rushSpeed,
} from './elites.js';
import { QUEEN_PHASE_AT, createQueenState, limitQueenDamage, updateQueen } from './queen.js';

const MAX_ENEMIES = 260;
const MAX_GEMS = 280;
const MAX_PICKUPS = 60; // chests are never removed
const MAX_PARTICLES = 320;
const MAX_DAMAGE_NUMS = 90;
const MAX_SLOTS = 6; // weapons, and as many passives

// How readily a level-up offers each kind of card. `partner` is a passive that a weapon in
// hand still needs. Measured, so that evolutions come as often as with fewer things to find
const OFFER = { weaponLevel: 1.8, newWeapon: 0.7, passiveLevel: 1, partner: 1.6, newPassive: 0.4 };

const BOSS_INTRO_TIME = 1.7; // seconds the battle waits while a boss arrives
const BOSS_LANDING = 0.5;
const BOSS_DEATH_TIME = 1.3;
const VICTORY_DELAY = 1.9; // lets the final boss finish exploding
const SLOW_MO_SPEED = 0.35;

// Lower the resolution only if the device keeps struggling (see _watchFrameRate)
const QUALITY_STEPS = [1, 0.8, 0.62];
const PACE_WINDOW = 3; // seconds
const SLOW_FRAME = 1 / 42;

const HEAVY_TYPES = new Set(['shield', 'artillery', 'thief']);
const CORPSE_STYLES = {
  orange: 'fly', orbit: 'fly', katana: 'fly', burst: 'fly', bomb: 'fly',
  peel: 'fly', beam: 'shatter', meteor: 'shatter', battery: 'shatter',
};

// Weapons grow much faster than a straight line, so ordinary enemies must too: without this
// the screen stands empty from the third minute on. Measured with bots on all three maps.
// Walking into a boss hurts, but leaves time to get away, and no single hit takes a healthy Doro down
const BOSS_TOUCH = { damage: 0.85, safeTime: 1 };
const HARDEST_HIT = 0.6; // share of max HP
const CROWD = { from: 2.5, until: 5, damage: 0.75 };

/** How much more health ordinary enemies have, on top of the steady growth everyone gets */
function crowdHp(minute) {
  const late = Math.max(0, Math.min(minute, CROWD.until) - CROWD.from);
  return late + 3.5 * late * late;
}

export class DoroGame {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks;

    this.state = 'idle';
    this.rafId = null;
    this.lastFrameTime = 0;
    this.customImg = null;
    this.lang = 'zh';
    this.settings = { shake: true, flash: true, damageNums: true, autoBurst: false, vibrate: false };
    this.effects = new Effects();
    this.needsRender = false;
    this.quality = 0; // index into QUALITY_STEPS
    this.pace = { time: 0, frames: 0, slowWindows: 0, before: 0, settled: false };

    this.keys = new Set();
    this.stick = null; // { x, y } from a game controller
    this.pointer = { active: false, id: null, originX: 0, originY: 0, x: 0, y: 0, dx: 0, dy: 0 };

    this.resize();
    this._bindInputs();
  }

  setCustomAvatarImage(img) {
    this.customImg = img;
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * QUALITY_STEPS[this.quality];
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.needsRender = true; // resizing wipes the canvas
  }

  _bindInputs() {
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (this.state === 'playing') e.preventDefault();
      }
      this.keys.add(k);

      if (k === ' ' && this.state === 'playing') {
        this.tryTriggerFullBurst();
      } else if (e.repeat) {
        return;
      } else if ((k === 'p' || k === 'escape') && (this.state === 'playing' || this.state === 'paused')) {
        this.cb.onTogglePause?.();
      } else if (k === 'm') {
        this.cb.onToggleMute?.();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._autoPause();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.active = false;
      this.pointer.dx = 0;
      this.pointer.dy = 0;
      this._autoPause();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing' || this.pointer.active) return;
      this.pointer.active = true;
      this.pointer.id = e.pointerId;
      this.pointer.originX = e.clientX;
      this.pointer.originY = e.clientY;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.dx = 0;
      this.pointer.dy = 0;
      sound.ensureContext();
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.pointer.active || e.pointerId !== this.pointer.id) return;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      const dx = e.clientX - this.pointer.originX;
      const dy = e.clientY - this.pointer.originY;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        const clamped = Math.min(len, 60) / 60;
        this.pointer.dx = (dx / len) * clamped;
        this.pointer.dy = (dy / len) * clamped;
      } else {
        this.pointer.dx = 0;
        this.pointer.dy = 0;
      }
    });

    const releasePointer = (e) => {
      if (e.pointerId !== this.pointer.id) return;
      this.pointer.active = false;
      this.pointer.dx = 0;
      this.pointer.dy = 0;
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
  }

  /** rules: see NORMAL_RULES in modes.js; anything left out stays normal */
  startRun(charId, mapId, metaUpgrades, rules = {}) {
    this.rules = { ...NORMAL_RULES, ...rules };
    const char = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
    this.char = char;
    this.mapId = CASTS[mapId] ? mapId : 'eden';
    this.cast = CASTS[this.mapId];
    this.castState = this.cast.create?.() ?? null;
    this.floorBusyUntil = 0; // see claimFloor in cast-tools.js
    this.meta = metaUpgrades || {};
    this.choiceCount = 3 + (this.meta.fourth || 0);
    this.coinRate = this.rules.coins * (1 + (this.meta.sweetTooth || 0) * 0.08);
    this.banned = new Set(); // 'weapon beam': not offered again in this run

    const maxHp = Math.round((char.stats.maxHp + (this.meta.maxHp || 0) * 20) * this.rules.maxHp);

    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      walkPhase: 0,
      moving: false,
      radius: 17,
      hp: maxHp,
      maxHp,
      xp: 0,
      level: 1,
      xpToNext: 12,
      invuln: 0,
      hurtFlash: 0,
      speedBoostTimer: 0,
      revivesLeft: this.meta.revive || 0,
      rerollsLeft: 3 + (this.meta.rerolls || 0),
      bansLeft: 1 + (this.meta.bans || 0),
      burstCharge: 35 + (this.meta.preheat || 0) * 15,
      burstTimer: 0,
      weapons: {
        [char.startWeapon]: { level: char.startLevel || 1, evolved: false, cd: 0.15 },
      },
      passives: {},
    };

    this.time = 0;
    this.kills = 0;
    this.coinsEarned = 0;
    this.endless = false;
    this.victoryTriggered = false;
    this.damageByWeapon = { [char.startWeapon]: 0, burst: 0 };

    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.screenFlash = 0;
    this.screenFlashColor = '#ff6eb4';

    this.enemies = [];
    this.projectiles = [];
    this.enemyBullets = [];
    this.beams = [];
    this.novas = [];
    this.slashes = [];
    this.meteors = [];
    this.turrets = [];
    this.pools = [];
    this.extra = createExtraWeapons(); // the boomerang and the battery, see weapons-extra.js
    this.mapProps = [];
    this.gems = [];
    this.pickups = [];
    this.particles = [];
    this.damageNums = [];
    this.effects.reset();
    this.burst = null; // the running burst skill, see bursts.js
    this.elites = createElites();

    // Presentation: these pause or slow the battle, in real seconds
    this.bossIntro = null;
    this.introducedBosses = new Set();
    this.dyingBosses = [];
    this.victoryDelay = 0;
    this.hitStop = 0;
    this.nextCritStop = 0;
    this.slowMo = 0;
    this.zoomPunch = 0;
    this.cb.onBossIntro?.(false);

    this.orbitAngle = 0;
    this.orbitActiveTimer = 0;
    this.orbitHitCooldowns = new Map();

    // Events & Fever
    this.spawnTimer = 0.25;
    this.propSpawnTimer = 3.0;
    this.feverTimer = 0;
    this.feverRainTimer = 0;
    this.eventsTriggered = new Set();
    this.nextEndlessBoss = 360;
    this.nextEndlessFever = 390;
    this.hudTimer = 0;

    // Dialogs earned this frame; opened one at a time by _openNextDialog()
    this.pendingLevelUps = 0;
    this.pendingChests = 0;
    this.maxedLevels = 0;

    this.state = 'playing';
    this.keys.clear();
    this.pointer.active = false;
    this.pointer.dx = 0;
    this.pointer.dy = 0;

    sound.newTune(this.mapId);
    sound.startBgm();

    // Initial welcome enemies + interactive map props!
    for (let i = 0; i < 6; i++) {
      this._spawnEnemy('drone', 340 + Math.random() * 140);
    }
    for (let i = 0; i < 4; i++) {
      this._spawnMapProp(220 + Math.random() * 240);
    }

    this.lastFrameTime = performance.now();
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }
    this._emitHud();
  }

  stop() {
    this.state = 'idle';
    sound.stopBgm();
  }

  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      sound.stopBgm();
    }
  }

  _autoPause() {
    if (this.state === 'playing') this.cb.onTogglePause?.();
    else sound.stopBgm(); // a dialog is open; resume() restarts the music
  }

  resume() {
    if (this.state === 'paused' || this.state === 'modal') {
      this.state = 'playing';
      this.lastFrameTime = performance.now();
      sound.startBgm();
      this._openNextDialog();
    }
  }

  enterEndlessMode() {
    this.endless = true;
    this.endlessFrom = this.time;
    // Count from now, or a late start would spawn every missed boss at once
    this.nextEndlessBoss = this.time + 60;
    this.nextEndlessFever = this.time + 90;
    this.state = 'playing';
    this.lastFrameTime = performance.now();
    sound.startBgm();
    this._openNextDialog();
  }

  getStats() {
    const p = this.player;
    const base = this.char.stats;
    const m = this.meta;
    const burst = p.burstTimer > 0;
    const boost = p.speedBoostTimer > 0;

    const might =
      base.might *
      this.rules.might *
      (1 + (m.might || 0) * 0.1) *
      (1 + (p.passives.ribbon || 0) * 0.18) *
      (burst ? 1.5 : 1);

    const speed =
      base.speed *
      this.rules.moveSpeed *
      (1 + (m.speed || 0) * 0.06) *
      (1 + (p.passives.paws || 0) * 0.1) *
      (burst ? burstSpeed(this) : 1) *
      gooSpeed(this) *
      (boost ? 1.45 : 1);

    const fireRate =
      (1 + (p.passives.basket || 0) * 0.12) *
      (burst ? 1.85 : 1) *
      (boost ? 1.35 : 1);

    const cooldownMult =
      Math.max(0.28, base.cooldown * (1 - (p.passives.core || 0) * 0.09)) / fireRate;

    const area = base.area * (1 + (p.passives.halo || 0) * 0.16);
    const magnet = base.magnet * (1 + (p.passives.magnet || 0) * 0.32) * (this.feverTimer > 0 ? 1.55 : 1);
    const xpMult = (1 + (m.xpGain || 0) * 0.12) * this.rules.xp;
    const burstRate = base.burstRate * (1 + (p.passives.core || 0) * 0.12) * this.rules.burstRate;
    const regen = (p.passives.paws || 0) * 0.5;
    const luck = p.passives.clover || 0;
    const critChance = (burst ? 0.35 : 0.14) + (base.critBonus || 0) + luck * 0.05;
    const critDamage = 1.65 + luck * 0.1;
    const damageTaken = 1 - (p.passives.rind || 0) * 0.05;

    return { might, speed, cooldownMult, area, magnet, xpMult, burstRate, regen, critChance, critDamage, damageTaken };
  }

  /** For players who would rather not press: waits until it is worth it */
  _autoBurst() {
    if (this.state !== 'playing') return; // the hit in this very frame may have ended the run
    const p = this.player;
    if (!this.settings.autoBurst || p.burstCharge < 100) return;
    const near = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 420);
    if (near.length >= 8 || near.some((e) => e.isBoss)) this.tryTriggerFullBurst();
  }

  _buzz(pattern) {
    if (this.settings.vibrate) navigator.vibrate?.(pattern);
  }

  tryTriggerFullBurst() {
    const p = this.player;
    if (!p || this.bossIntro || p.burstCharge < 100 || p.burstTimer > 0) return false;
    p.burstCharge = 0;
    p.burstTimer = BURST_TIME;
    p.invuln = Math.max(p.invuln, 1.8);
    this.shake = 14;
    this.screenFlash = 0.7;
    this.screenFlashColor = '#ff6eb4';
    sound.playFullBurst();
    sound.intenseMode = true;

    startBurst(this);
    this._buzz([30, 40, 60]);

    this.cb.onRunEvent?.('burst');
    this.cb.onFullBurst?.(this.char);
    this._emitHud();
    return true;
  }

  rerollChoices() {
    if (!this.player || this.player.rerollsLeft <= 0) return null;
    this.player.rerollsLeft -= 1;
    sound.playXp();
    return this._generateUpgradeChoices(this.choiceCount);
  }

  /** Never offer this new item again in this run; returns the cards with another in its place */
  banChoice(choice, shown) {
    const p = this.player;
    if (!choice.isNew || p.bansLeft <= 0 || shown.length < 2) return shown;
    p.bansLeft -= 1;
    this.banned.add(`${choice.kind} ${choice.id}`);
    sound.playXp();
    const others = shown.filter((c) => c !== choice);
    const isShown = (c) => others.some((o) => o.kind === c.kind && o.id === c.id);
    const [instead] = this._generateUpgradeChoices(Infinity).filter((c) => !isShown(c));
    return shown.map((c) => (c === choice ? instead : c)).filter(Boolean);
  }

  skipLevelUpAndHeal() {
    if (!this.player) return;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.2));
    sound.playHeal();
    this._emitHud();
    this.resume();
  }

  _loop(now) {
    // Schedule first so one bad frame cannot stop the game for good
    this.rafId = requestAnimationFrame((t) => this._loop(t));

    // resume() may set lastFrameTime a little after this frame's own timestamp
    const elapsed = Math.max(0, (now - this.lastFrameTime) / 1000);
    const dt = Math.min(0.05, elapsed);
    this.lastFrameTime = now;

    // Nothing moves behind a dialog, so there is nothing new to draw
    const active = this.state === 'playing';
    if (active) {
      this._watchFrameRate(elapsed);
      if (dt > 0) this._advance(dt);
    }
    if (this.state !== 'idle' && (active || this.needsRender)) {
      this.needsRender = false;
      this._render();
    }
  }

  /**
   * After two slow windows in a row, try one step less resolution. If that does not
   * help, the screen is not the problem (a 30 fps battery saver, say), so undo it.
   * Quality never climbs back by itself: at most two steps down, and no flicker.
   */
  _watchFrameRate(elapsed) {
    const pace = this.pace;
    if (pace.settled || elapsed <= 0 || elapsed > 0.25) return; // a gap is a switched tab, not a slow frame
    pace.time += elapsed;
    pace.frames += 1;
    if (pace.time < PACE_WINDOW) return;
    const average = pace.time / pace.frames;
    pace.time = 0;
    pace.frames = 0;

    if (pace.before > 0) {
      const helped = average < pace.before * 0.88;
      if (!helped) this.quality -= 1;
      pace.settled = !helped || this.quality === QUALITY_STEPS.length - 1;
      pace.before = 0;
      if (!helped) this.resize();
      return;
    }
    pace.slowWindows = average > SLOW_FRAME ? pace.slowWindows + 1 : 0;
    if (pace.slowWindows < 2) return;
    pace.slowWindows = 0;
    pace.before = average;
    this.quality += 1;
    this.resize();
  }

  /** Runs the battle at normal speed, slowed, or paused for a boss entrance */
  _advance(dt) {
    if (this.bossIntro) {
      this._updateBossIntro(dt);
      return;
    }
    this.zoomPunch = Math.max(0, this.zoomPunch - dt * 1.1);
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }
    if (this.slowMo > 0) {
      this.slowMo -= dt;
      const recover = Math.max(0, Math.min(1, 1 - this.slowMo / 0.3)); // ease back to full speed
      dt *= SLOW_MO_SPEED + (1 - SLOW_MO_SPEED) * recover;
    }
    this._update(dt);
  }

  _freezeFrame(seconds) {
    this.hitStop = Math.max(this.hitStop, seconds);
  }

  _updateBossIntro(dt) {
    const intro = this.bossIntro;
    const { boss } = intro;
    const wasFalling = intro.t < BOSS_LANDING;
    intro.t += dt;
    if (wasFalling && intro.t >= BOSS_LANDING) {
      this.shake = 16;
      sound.playExplosion(true);
      this.effects.ring(boss.x, boss.y + boss.radius * 0.6, boss.radius * 4.2, '#ff1744', 0.6, 12);
      this.effects.blast(boss.x, boss.y + boss.radius * 0.6, boss.radius * 2.4, '#ff4d94', 0.4);
    }
    this.shake = Math.max(0, this.shake - dt * 28);
    this.effects.update(dt);
    if (intro.t >= BOSS_INTRO_TIME) {
      this.bossIntro = null;
      this.player.invuln = Math.max(this.player.invuln, 0.6); // time to find the controls again
      this.cb.onBossIntro?.(false);
    }
  }

  _update(dt) {
    this.time += dt;
    const p = this.player;
    const stats = this.getStats();

    // 1. Movement
    let ix = 0;
    let iy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;

    if (ix === 0 && iy === 0 && this.pointer.active) {
      ix = this.pointer.dx;
      iy = this.pointer.dy;
    }
    if (ix === 0 && iy === 0 && this.stick) ({ x: ix, y: iy } = this.stick);

    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 0.05) {
      const norm = inputLen > 1 ? 1 / inputLen : 1;
      p.vx = ix * norm * stats.speed;
      p.vy = iy * norm * stats.speed;
      p.moving = true;
      if (Math.abs(ix) > 0.1) p.facing = ix > 0 ? 1 : -1;
      p.walkPhase += dt * (11 + (p.burstTimer > 0 ? 4 : 0) + (p.speedBoostTimer > 0 ? 4 : 0));

      if (Math.random() < dt * 11) {
        this._spawnParticle(
          p.x - p.facing * 8 + (Math.random() - 0.5) * 8,
          p.y + 15,
          -p.vx * 0.12,
          -10 - Math.random() * 14,
          p.speedBoostTimer > 0 ? '#38efdb' : (p.burstTimer > 0 ? '#ffd166' : 'rgba(255,180,220,0.65)'),
          3 + Math.random() * 2.5,
          0.35
        );
      }
    } else {
      const friction = Math.pow(0.72, dt * 60);
      p.vx *= friction;
      p.vy *= friction;
      p.moving = false;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    this.camX += (p.x - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (p.y - this.camY) * Math.min(1, dt * 8.5);
    this.shake = Math.max(0, this.shake - dt * 28);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 2.4);

    if (p.invuln > 0) p.invuln -= dt;
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (p.speedBoostTimer > 0) p.speedBoostTimer -= dt;

    if (stats.regen > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + stats.regen * dt);
    }

    // Golden Mandarin Fever rain!
    if (this.feverTimer > 0) {
      this.feverTimer -= dt;
      this.feverRainTimer -= dt;
      if (this.feverRainTimer <= 0) {
        this.feverRainTimer = 0.45;
        const a = Math.random() * Math.PI * 2;
        const d = 70 + Math.random() * 240;
        const fx = p.x + Math.cos(a) * d;
        const fy = p.y + Math.sin(a) * d;
        if (Math.random() < 0.22) {
          this.pickups.push({ kind: 'heal', x: fx, y: fy, bob: 0 });
        } else {
          this._spawnGem(fx, fy, 18);
          this._gainCoins(1);
          this._spawnParticle(fx, fy, 0, -40, '#ffd166', 4.5, 0.45);
        }
      }
    }

    // Full Burst countdown
    if (p.burstTimer > 0) {
      p.burstTimer -= dt;
      updateBurst(this, dt, stats);
      if (p.burstTimer <= 0) {
        p.burstTimer = 0;
        sound.intenseMode = this.enemies.some((e) => e.isBoss);
      }
    }

    this._updateWaveDirector(dt);
    this._updateMapProps(dt);
    this._updateWeapons(dt, stats);
    this._updateProjectiles(dt);
    this._updateBeams(dt);
    this._updateNovas(dt);
    this._updateSlashes(dt);
    this._updateMeteors(dt);
    this._updateTurrets(dt, stats);
    this._updatePools(dt);
    this.cast.update?.(this, dt);
    updateElites(this, dt);
    this._updateEnemies(dt);
    this._updateEnemyBullets(dt);
    this._updateGems(dt, stats);
    this._updatePickups(dt);
    this._updateParticles(dt);
    this._updateDamageNums(dt);
    this.effects.update(dt);
    this._updateDyingBosses(dt);

    if (this.victoryDelay > 0 && this.state === 'playing') {
      this.victoryDelay -= dt;
      if (this.victoryDelay <= 0) this._declareVictory();
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.08;
      this._emitHud();
      sound.energy = this._musicEnergy();
      this._autoBurst();
    }

    this._openNextDialog();
  }

  /** Which layers the music plays; bosses and bursts add theirs through intenseMode */
  _musicEnergy() {
    if (this.enemies.some((e) => e.queen)) return 4;
    const crowd = this.enemies.length;
    if (crowd >= 45 || this.feverTimer > 0) return 2;
    return crowd >= 14 || this.time > 45 ? 1 : 0;
  }

  // Level-ups and chests wait here so they never overwrite each other or a finished run
  _openNextDialog() {
    const p = this.player;
    if (this.dyingBosses.length > 0 || this.victoryDelay > 0) return; // do not cover the explosion
    while (this.state === 'playing' && this.pendingLevelUps > 0) {
      this.pendingLevelUps -= 1;
      const choices = this._generateUpgradeChoices(this.choiceCount);
      if (choices.length > 0) {
        this.state = 'modal';
        this._emitHud();
        this.cb.onLevelUp?.(choices, p.rerollsLeft);
      } else {
        p.hp = Math.min(p.maxHp, p.hp + 25);
        // Endless levels keep coming, so the coins stop after ten
        if (this.maxedLevels++ < 10) this._gainCoins(5);
      }
    }
    if (this.state === 'playing' && this.pendingChests > 0) {
      this.pendingChests -= 1;
      this._openChest();
    }
  }

  _updateWaveDirector(dt) {
    const t = this.time;

    if (t >= 40 && !this.eventsTriggered.has('thief1')) {
      this.eventsTriggered.add('thief1');
      this.cb.onBanner?.('thiefIncoming', 'gold');
      for (let i = 0; i < 2; i++) this._spawnEnemy('thief', 440);
    }
    if (t >= 75 && !this.eventsTriggered.has('boss1')) {
      this.eventsTriggered.add('boss1');
      this._spawnBoss('gravedigger');
    }
    if (t >= 105 && !this.eventsTriggered.has('fever1')) {
      this.eventsTriggered.add('fever1');
      this._startMandarinFever();
    }
    if (t >= 135 && !this.eventsTriggered.has('boss_train')) {
      this.eventsTriggered.add('boss_train');
      this._spawnBoss('alteisen');
    }
    if (t >= 165 && !this.eventsTriggered.has('swarm1')) {
      this.eventsTriggered.add('swarm1');
      this.cb.onBanner?.('swarmIncoming', 'pink');
      const count = 24;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        this._spawnEnemyAt('spider', this.player.x + Math.cos(a) * 440, this.player.y + Math.sin(a) * 440);
      }
    }
    if (t >= 195 && !this.eventsTriggered.has('boss2')) {
      this.eventsTriggered.add('boss2');
      this._spawnBoss(this.cast.boss);
    }
    if (t >= 230 && !this.eventsTriggered.has('fever2')) {
      this.eventsTriggered.add('fever2');
      this._startMandarinFever();
    }
    if (t >= 260 && !this.eventsTriggered.has('thief2')) {
      this.eventsTriggered.add('thief2');
      this.cb.onBanner?.('thiefIncoming', 'gold');
      for (let i = 0; i < 5; i++) this._spawnEnemy('thief', 460);
    }
    if (t >= 300 && !this.eventsTriggered.has('boss3')) {
      this.eventsTriggered.add('boss3');
      this._spawnBoss('queen');
    }

    if (this.endless) {
      if (t >= this.nextEndlessBoss) {
        this.nextEndlessBoss += 60;
        const pool = ['gravedigger', 'alteisen', this.cast.boss, 'queen'];
        this._spawnBoss(pool[Math.floor(Math.random() * pool.length)]);
      }
      if (t >= this.nextEndlessFever) {
        this.nextEndlessFever += 90;
        this._startMandarinFever();
      }
    }

    // Continuous spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < MAX_ENEMIES) {
      const minute = t / 60;
      const early = 1 + 0.8 * Math.max(0, 1 - minute / 2); // a lively start
      this.spawnTimer = Math.max(0.16, 0.82 - minute * 0.11) / early / this.rules.spawnRate;
      const batch = Math.min(this.endless ? 12 : 9, 1 + Math.floor(minute * 0.95 + 0.7 * Math.max(0, minute - 1.5)));
      for (let i = 0; i < batch; i++) {
        if (this.enemies.length >= MAX_ENEMIES) break;
        this._spawnEnemy(this._pickEnemyType(minute));
      }
    }
  }

  _startMandarinFever() {
    this.feverTimer = 15.0;
    this.feverRainTimer = 0.2;
    sound.playEvolve();
    this.cb.onBanner?.('feverIncoming', 'gold');
  }

  _pickEnemyType(minute) {
    const own = this.cast.pick?.(minute, this.endless, this);
    if (own) return own;
    const r = Math.random();
    if (minute < 0.7) return r < 0.8 ? 'drone' : 'spider';
    if (minute < 1.5) return r < 0.45 ? 'drone' : (r < 0.82 ? 'spider' : 'shield');
    if (minute < 2.8) {
      if (r < 0.28) return 'drone';
      if (r < 0.54) return 'spider';
      if (r < 0.76) return 'shield';
      if (r < 0.92) return 'charger';
      return 'artillery';
    }
    if (r < 0.18) return 'drone';
    if (r < 0.38) return 'spider';
    if (r < 0.6) return 'shield';
    if (r < 0.82) return 'charger';
    // Spawns come by the dozen now: a handful of thieves per run, or chests lose their worth
    if (r < (this.endless ? 0.9985 : 0.9975)) return 'artillery';
    return 'thief';
  }

  _spawnBoss(type) {
    sound.playBossEntrance(type);
    sound.intenseMode = true;
    this._spawnEnemy(type, 520);
    if (this.introducedBosses.has(type)) {
      this.cb.onBanner?.(type === 'alteisen' ? 'trainIncoming' : 'bossIncoming', 'danger');
      return;
    }
    // The full entrance plays once per boss each run
    this.introducedBosses.add(type);
    this.bossIntro = { boss: this.enemies[this.enemies.length - 1], t: 0 };
    this.cb.onBossIntro?.(true);
  }

  /** The boss bursts in a chain, then leaves its loot */
  _updateDyingBosses(dt) {
    for (let i = this.dyingBosses.length - 1; i >= 0; i--) {
      const d = this.dyingBosses[i];
      const { e } = d;
      d.t += dt;
      if (d.t < BOSS_DEATH_TIME) {
        d.nextBlast -= dt;
        if (d.nextBlast <= 0) {
          d.nextBlast = 0.17 - 0.1 * (d.t / BOSS_DEATH_TIME);
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * e.radius;
          this.effects.blast(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, e.radius * (0.6 + Math.random() * 0.5), Math.random() < 0.5 ? '#ff9f1c' : '#ff4d94', 0.32);
          this.shake = Math.max(this.shake, 6);
          sound.playExplosion(false);
        }
        continue;
      }

      this.dyingBosses.splice(i, 1);
      this.effects.addCorpse(e, 'shatter', 0, 4);
      this.effects.blast(e.x, e.y, e.radius * 4, '#ffd166', 0.5);
      this.effects.ring(e.x, e.y, e.radius * 6, '#ffd166', 0.7, 14);
      this.effects.ring(e.x, e.y, e.radius * 4, '#ff4d94', 0.55, 9);
      this._burstParticles(e.x, e.y, 40, 160, 6, 0.8, ['#ff4d94', '#ff9f1c', '#ffd166']);
      this.shake = 18;
      this.screenFlash = 0.8;
      this.screenFlashColor = '#ffd166';
      sound.playExplosion(true);

      this.pickups.push({ kind: 'chest', x: e.x, y: e.y, bob: 0 });
      for (let g = 0; g < 8; g++) {
        const a = (g / 8) * Math.PI * 2;
        this._spawnGem(e.x + Math.cos(a) * 32, e.y + Math.sin(a) * 32, Math.round(e.xp / 8));
      }
    }
  }

  _declareVictory() {
    this.victoryDelay = 0;
    this.state = 'victory';
    sound.playEvolve();
    sound.stopBgm();
    this.cb.onVictory?.(this.getRunSummary());
  }

  _burstParticles(x, y, count, speed, size, life, colors) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed + Math.random() * 110;
      this._spawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, colors[k % colors.length], size, life);
    }
  }

  /** How many more enemies fit */
  get enemyRoom() {
    return MAX_ENEMIES - this.enemies.length;
  }

  _offscreenDist() {
    return Math.max(this.width, this.height) * 0.56 + 70 + Math.random() * 90;
  }

  _spawnEnemy(type, forcedDist = null) {
    const a = Math.random() * Math.PI * 2;
    const dist = forcedDist || this._offscreenDist();
    this._spawnEnemyAt(type, this.player.x + Math.cos(a) * dist, this.player.y + Math.sin(a) * dist);
  }

  _spawnEnemyAt(type, x, y) {
    const ownDef = this.cast.types?.[type];
    const def = ownDef || ENEMY_TYPES[type] || ENEMY_TYPES.drone;
    const minute = this.time / 60;
    // Endless compounds every minute, so even a finished build is overrun in the end
    const endlessMin = this.endless ? (this.time - this.endlessFrom) / 60 : 0;
    const common = !def.isBoss && !def.isThief;
    const hpScale = (1 + minute * 0.34 + (common ? crowdHp(minute) : 0)) * (def.isBoss ? 1.25 : 1.6) ** endlessMin;
    const baseHp = (this.endless && def.endlessHp) || def.hp;
    const maxHp = Math.round(baseHp * hpScale * this.rules.enemyHp);

    this.enemies.push({
      id: Math.random(),
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: maxHp,
      maxHp,
      speed: def.speed * (1 + Math.min(0.45, minute * 0.045) + Math.min(0.5, endlessMin * 0.06)) * this.rules.enemySpeed,
      damage: Math.round(def.damage * (1 + minute * 0.12) * 1.12 ** endlessMin * (def.isBoss ? 1 : CROWD.damage) * this.rules.enemyDamage),
      radius: def.radius,
      xp: def.xp,
      mass: def.mass,
      isBoss: !!def.isBoss,
      isFinalBoss: !!def.isFinalBoss,
      isThief: !!def.isThief,
      ranged: !!def.ranged,
      ownTravel: !!def.ownTravel,
      harmless: !!def.harmless,
      own: ownDef ? {} : null, // state kept by the map's cast
      bossPattern: def.bossPattern || null,
      bossName: def.name || null,
      queen: def.bossPattern === 'queen' ? createQueenState() : null,
      hitFlash: 0,
      slowTimer: 0,
      freezeTimer: 0,
      seed: Math.random() * 100,
      attackCd: 2.2 + Math.random() * 1.5,
      telegraphTimer: 0,
      chargeTimer: 0,
      chargeDirX: 1,
      chargeDirY: 0,
    });
    if (!ownDef) return;
    if (def.tip && !this.eventsTriggered.has(def.tip)) {
      this.eventsTriggered.add(def.tip);
      this.cb.onBanner?.(def.tip, 'pink');
    }
    this.cast.spawned?.(this, this.enemies[this.enemies.length - 1]);
  }

  // ==================== INTERACTIVE MAP PROPS ====================
  _spawnMapProp(dist = null) {
    if (this.mapProps.length >= 10) return;
    const a = Math.random() * Math.PI * 2;
    const d = dist || (320 + Math.random() * 340);
    const kind = this.mapId === 'ark' ? 'boost' : (this.mapId === 'snow' ? 'crystal' : 'crate');
    this.mapProps.push({
      kind,
      x: this.player.x + Math.cos(a) * d,
      y: this.player.y + Math.sin(a) * d,
      hp: kind === 'boost' ? 9999 : 35,
      radius: kind === 'boost' ? 28 : 20,
      cooldown: 0,
      hitFlash: 0,
      seed: Math.random() * 10,
    });
  }

  _updateMapProps(dt) {
    const p = this.player;
    this.propSpawnTimer -= dt;
    if (this.propSpawnTimer <= 0) {
      this.propSpawnTimer = 6.5;
      this._spawnMapProp();
    }

    for (let i = this.mapProps.length - 1; i >= 0; i--) {
      const pr = this.mapProps[i];
      if (pr.hitFlash > 0) pr.hitFlash -= dt;
      if (pr.cooldown > 0) pr.cooldown -= dt;

      const d = Math.hypot(pr.x - p.x, pr.y - p.y);
      if (d > 1100) {
        this.mapProps.splice(i, 1);
        continue;
      }

      // Ark Boost Pad trigger
      if (pr.kind === 'boost' && pr.cooldown <= 0 && d < pr.radius + p.radius) {
        pr.cooldown = 10;
        p.speedBoostTimer = 3.2;
        sound.playMagnet();
        this.cb.onBanner?.('speedBoostBanner', 'cyan');
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          this._spawnParticle(pr.x, pr.y, Math.cos(a) * 140, Math.sin(a) * 140, '#38efdb', 4, 0.4);
        }
      }
    }
  }

  _hitMapPropsInRadius(x, y, r, dmg) {
    for (let i = this.mapProps.length - 1; i >= 0; i--) {
      const pr = this.mapProps[i];
      if (pr.kind === 'boost' || pr.touchOnly) continue;
      if (Math.hypot(pr.x - x, pr.y - y) <= pr.radius + r) {
        pr.hp -= dmg;
        pr.hitFlash = 0.14;
        if (pr.hp <= 0) {
          this.mapProps.splice(i, 1);
          this._breakMapProp(pr);
        }
      }
    }
  }

  _breakMapProp(pr) {
    this.cast.propBroken?.(this, pr);
    if (pr.kind === 'crate') {
      sound.playChest();
      this.cb.onBanner?.('crateBanner', 'gold');
      const roll = Math.random();
      if (roll < 0.42) this.pickups.push({ kind: 'heal', x: pr.x, y: pr.y, bob: 0 });
      else if (roll < 0.72) this.pickups.push({ kind: 'magnet', x: pr.x, y: pr.y, bob: 0 });
      else this.pickups.push({ kind: 'bomb', x: pr.x, y: pr.y, bob: 0 });
      this._gainCoins(this.feverTimer > 0 ? 6 : 3);
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2;
        this._spawnParticle(pr.x, pr.y, Math.cos(a) * 120, Math.sin(a) * 120, '#ff9f1c', 4.5, 0.45);
      }
    } else if (pr.kind === 'crystal') {
      sound.playNova();
      this.shake = Math.max(this.shake, 7);
      this.cb.onBanner?.('frostNovaBanner', 'cyan');
      // Flash-freeze nearby Raptures!
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < 240) {
          if (!e.isBoss) e.freezeTimer = 3.2;
          else e.slowTimer = 3.2;
          this._damageEnemy(e, 45 * this.getStats().might, 'burst');
        }
      }
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        this._spawnParticle(pr.x, pr.y, Math.cos(a) * 180, Math.sin(a) * 180, '#74c0fc', 5, 0.55);
      }
    }
  }

  // ==================== WEAPONS (11 BASE + 11 EVOLVED) ====================
  _updateWeapons(dt, stats) {
    const p = this.player;

    if (p.weapons.orange) {
      const w = p.weapons.orange;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 0.32 : Math.max(0.45, 1.05 - w.level * 0.07)) * stats.cooldownMult;
        this._fireMandarins(w, stats);
      }
    }

    if (p.weapons.orbit) {
      const w = p.weapons.orbit;
      this.orbitAngle += dt * (w.evolved ? 4.4 : 2.5 + w.level * 0.2);
      if (w.evolved) {
        this.orbitActiveTimer = 99;
      } else {
        w.cd -= dt;
        if (this.orbitActiveTimer > 0) this.orbitActiveTimer -= dt;
        else if (w.cd <= 0) {
          const duration = 3.2 + w.level * 0.35;
          this.orbitActiveTimer = duration;
          w.cd = (duration + Math.max(0.6, 2.2 - w.level * 0.18)) * stats.cooldownMult;
        }
      }
      if (this.orbitActiveTimer > 0) this._checkOrbitHits(w, stats);
    }

    if (p.weapons.beam) {
      const w = p.weapons.beam;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 0.95 : Math.max(1.15, 2.35 - w.level * 0.13)) * stats.cooldownMult;
        this._fireParadiseBeams(w, stats);
      }
    }

    if (p.weapons.nova) {
      const w = p.weapons.nova;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 1.55 : Math.max(1.8, 3.1 - w.level * 0.15)) * stats.cooldownMult;
        this._fireDoroNova(w, stats);
      }
    }

    if (p.weapons.minidoro) {
      const w = p.weapons.minidoro;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 0.72 : Math.max(1.1, 2.25 - w.level * 0.14)) * stats.cooldownMult;
        this._fireMiniDoros(w, stats);
      }
    }

    if (p.weapons.juice) {
      const w = p.weapons.juice;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 1.45 : Math.max(1.8, 3.3 - w.level * 0.18)) * stats.cooldownMult;
        this._fireJuicePools(w, stats);
      }
    }

    // === NEW WEAPON 7: Scarlet Katana (katana) ===
    if (p.weapons.katana) {
      const w = p.weapons.katana;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 0.62 : Math.max(0.75, 1.45 - w.level * 0.08)) * stats.cooldownMult;
        this._fireKatana(w, stats);
      }
    }

    // === NEW WEAPON 8: Giant Orange Meteor (meteor) ===
    if (p.weapons.meteor) {
      const w = p.weapons.meteor;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 1.35 : Math.max(1.65, 2.9 - w.level * 0.14)) * stats.cooldownMult;
        this._fireMeteors(w, stats);
      }
    }

    // === NEW WEAPON 9: Doro Gun Turret (turret) ===
    if (p.weapons.turret) {
      const w = p.weapons.turret;
      w.cd -= dt;
      if (w.cd <= 0) {
        w.cd = (w.evolved ? 3.2 : Math.max(3.6, 5.4 - w.level * 0.2)) * stats.cooldownMult;
        this._deployTurret(w);
      }
    }

    updateExtraWeapons(this, dt, stats);
  }

  _findNearestEnemies(count = 1, maxRange = 640, fromX = this.player.x, fromY = this.player.y) {
    const list = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const d2 = (e.x - fromX) ** 2 + (e.y - fromY) ** 2;
      if (d2 <= maxRange * maxRange) list.push({ e, d2 });
    }
    list.sort((a, b) => a.d2 - b.d2);
    return list.slice(0, count).map((o) => o.e);
  }

  _fireMandarins(w, stats) {
    const p = this.player;
    const count = w.evolved ? 5 : 1 + Math.floor(w.level / 2) + (w.level >= 8 ? 2 : 0);
    const dmg = (w.evolved ? 72 : 16 + w.level * 6.5) * stats.might;
    const pierce = w.evolved ? 6 : 1 + (w.level >= 3 ? 1 : 0) + (w.level >= 6 ? 1 : 0);
    const speed = w.evolved ? 560 : 420 + w.level * 16;
    const radius = (w.evolved ? 16 : 11) * stats.area;

    const targets = this._findNearestEnemies(count, 620);
    const baseAngle = targets[0] ? Math.atan2(targets[0].y - p.y, targets[0].x - p.x) : (p.facing > 0 ? 0 : Math.PI);

    for (let i = 0; i < count; i++) {
      const ang = targets[i]
        ? Math.atan2(targets[i].y - p.y, targets[i].x - p.x)
        : baseAngle + (i - (count - 1) / 2) * 0.22;
      this.projectiles.push({
        kind: 'orange', weaponId: 'orange', evolved: w.evolved,
        x: p.x, y: p.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        radius, damage: dmg, pierce, life: 1.8, rot: Math.random() * 6,
        hitSet: new Set(), knockback: w.evolved ? 140 : 65 + w.level * 8,
      });
    }
    sound.playThrow();
  }

  _getOrbitOrbs(w, stats) {
    const p = this.player;
    const orbs = [];
    const count = w.evolved ? 6 : 2 + Math.floor(w.level * 0.75);
    const dist = (78 + w.level * 7) * stats.area;
    const orbRadius = (w.evolved ? 17 : 13) * stats.area;

    for (let i = 0; i < count; i++) {
      const a = this.orbitAngle + (i * Math.PI * 2) / count;
      orbs.push({ x: p.x + Math.cos(a) * dist, y: p.y + Math.sin(a) * dist, radius: orbRadius, isMini: i % 2 === 1, evolved: w.evolved });
    }
    if (w.evolved) {
      const outerDist = dist * 1.58;
      for (let i = 0; i < 5; i++) {
        const a = -this.orbitAngle * 0.8 + (i * Math.PI * 2) / 5;
        orbs.push({ x: p.x + Math.cos(a) * outerDist, y: p.y + Math.sin(a) * outerDist, radius: orbRadius * 1.15, isMini: false, evolved: true });
      }
    }
    return orbs;
  }

  _checkOrbitHits(w, stats) {
    const orbs = this._getOrbitOrbs(w, stats);
    const dmg = (w.evolved ? 47 : 13 + w.level * 5.2) * stats.might;
    const now = this.time;

    for (const orb of orbs) {
      this._hitMapPropsInRadius(orb.x, orb.y, orb.radius, dmg * 0.25);
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        const rr = orb.radius + e.radius;
        const dx = e.x - orb.x;
        const dy = e.y - orb.y;
        if (dx * dx + dy * dy <= rr * rr) {
          const last = this.orbitHitCooldowns.get(e.id) || 0;
          if (now - last > (w.evolved ? 0.2 : 0.34)) {
            this.orbitHitCooldowns.set(e.id, now);
            this._damageEnemy(e, dmg, 'orbit', 110, Math.atan2(e.y - this.player.y, e.x - this.player.x));
          }
        }
      }
    }
    if (this.orbitHitCooldowns.size > 400) this.orbitHitCooldowns.clear();
  }

  _fireParadiseBeams(w, stats) {
    const p = this.player;
    const count = w.evolved ? 5 : 1 + Math.floor(w.level / 2) + (w.level >= 8 ? 1 : 0);
    const radius = (w.evolved ? 72 : 44 + w.level * 4) * stats.area;
    const dmg = (w.evolved ? 95 : 28 + w.level * 12) * stats.might;

    const visible = this.enemies
      .filter((e) => Math.abs(e.x - p.x) < this.width * 0.52 && Math.abs(e.y - p.y) < this.height * 0.52)
      .sort((a, b) => b.hp - a.hp);

    for (let i = 0; i < count; i++) {
      let tx, ty;
      if (visible[i]) {
        tx = visible[i].x + (Math.random() - 0.5) * 20;
        ty = visible[i].y + (Math.random() - 0.5) * 20;
      } else {
        const a = Math.random() * Math.PI * 2;
        const d = 80 + Math.random() * 240;
        tx = p.x + Math.cos(a) * d;
        ty = p.y + Math.sin(a) * d;
      }
      this.beams.push({ x: tx, y: ty, radius, damage: dmg, evolved: w.evolved, timer: 0.28, duration: 0.45, struck: false, weaponId: 'beam' });
    }
  }

  _fireDoroNova(w, stats) {
    const p = this.player;
    const maxR = (w.evolved ? 300 : 125 + w.level * 18) * stats.area;
    const dmg = (w.evolved ? 90 : 18 + w.level * 7.5) * stats.might;
    const pulses = w.evolved ? 3 : (w.level >= 5 ? 2 : 1);

    for (let i = 0; i < pulses; i++) {
      this.novas.push({
        x: p.x, y: p.y, r: 14, maxR: maxR * (1 - i * 0.1), delay: i * 0.14,
        damage: dmg, color: w.evolved ? '#ff99dd' : '#ff4d94', weaponId: 'nova',
        slow: w.evolved || w.level >= 7, hitSet: new Set(),
        text: i === 0 ? (w.evolved ? 'HYPER DORO!!' : 'DORO!') : '',
      });
    }
    sound.playNova();
  }

  _fireMiniDoros(w, stats) {
    const p = this.player;
    const count = w.evolved ? 9 : 2 + Math.floor(w.level * 0.85);
    const dmg = (w.evolved ? 78 : 20 + w.level * 7) * stats.might;
    const speed = w.evolved ? 380 : 270 + w.level * 14;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      this.projectiles.push({
        kind: 'minidoro', weaponId: 'minidoro', evolved: w.evolved,
        x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed,
        radius: 13 * stats.area, splashRadius: (w.evolved ? 68 : 44 + w.level * 3) * stats.area,
        damage: dmg, pierce: w.evolved ? 2 : (w.level >= 7 ? 2 : 1), life: 3.2, rot: 0, hitSet: new Set(),
      });
    }
    sound.playThrow();
  }

  _fireJuicePools(w, stats) {
    const p = this.player;
    const count = w.evolved ? 5 : 1 + Math.floor(w.level / 2);
    const radius = (w.evolved ? 114 : 54 + w.level * 7) * stats.area;
    const dmg = (w.evolved ? 20 : 4 + w.level * 1.8) * stats.might;
    const duration = w.evolved ? 6 : 3.2 + w.level * 0.35;

    for (let i = 0; i < count; i++) {
      const target = this.enemies[Math.floor(Math.random() * this.enemies.length)];
      let tx, ty;
      if (target && Math.hypot(target.x - p.x, target.y - p.y) < 420) {
        tx = target.x + (Math.random() - 0.5) * 45;
        ty = target.y + (Math.random() - 0.5) * 45;
      } else {
        const a = Math.random() * Math.PI * 2;
        const d = 90 + Math.random() * 190;
        tx = p.x + Math.cos(a) * d;
        ty = p.y + Math.sin(a) * d;
      }
      this.pools.push({ x: tx, y: ty, radius, damage: dmg, duration, maxDuration: duration, tickTimer: 0.05, evolved: w.evolved, slow: w.evolved || w.level >= 5, weaponId: 'juice' });
    }
  }

  _fireKatana(w, stats) {
    const p = this.player;
    const radius = (w.evolved ? 200 : 85 + w.level * 12) * stats.area;
    const dmg = (w.evolved ? 82 : 24 + w.level * 10) * stats.might;
    const nearest = this._findNearestEnemies(1, 360)[0];
    const baseAngle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
    const arcs = w.evolved ? [baseAngle, baseAngle + Math.PI] : (w.level >= 3 ? [baseAngle, baseAngle + Math.PI] : [baseAngle]);

    for (const ang of arcs) {
      this.slashes.push({ x: p.x, y: p.y, angle: ang, radius, evolved: w.evolved, life: 0.24, maxLife: 0.24 });
      this._hitMapPropsInRadius(p.x + Math.cos(ang) * (radius * 0.5), p.y + Math.sin(ang) * (radius * 0.5), radius * 0.7, dmg);

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d <= radius + e.radius) {
          if (w.evolved) {
            this._damageEnemy(e, dmg, 'katana', 175, Math.atan2(dy, dx), 0.25);
          } else {
            let diff = Math.atan2(dy, dx) - ang;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= Math.PI * 0.48) {
              this._damageEnemy(e, dmg, 'katana', 145, ang, 0.2);
            }
          }
        }
      }
    }
    sound.playThrow();
  }

  _fireMeteors(w, stats) {
    const p = this.player;
    const count = w.evolved ? 4 : 1 + (w.level >= 3 ? 1 : 0) + (w.level >= 6 ? 1 : 0) + (w.level >= 8 ? 1 : 0);
    const radius = (w.evolved ? 115 : 64 + w.level * 7) * stats.area;
    const dmg = (w.evolved ? 132 : 38 + w.level * 15) * stats.might;

    const targets = this._findNearestEnemies(count, 480);
    for (let i = 0; i < count; i++) {
      let tx, ty;
      if (targets[i]) {
        tx = targets[i].x + (Math.random() - 0.5) * 30;
        ty = targets[i].y + (Math.random() - 0.5) * 30;
      } else {
        const a = Math.random() * Math.PI * 2;
        const d = 90 + Math.random() * 230;
        tx = p.x + Math.cos(a) * d;
        ty = p.y + Math.sin(a) * d;
      }
      this.meteors.push({ x: tx, y: ty, radius, damage: dmg, evolved: w.evolved, timer: 0.48, fallTime: 0.48, duration: 0.45, impacted: false });
    }
  }

  _deployTurret(w) {
    const p = this.player;
    const maxTurrets = w.evolved ? 5 : 1 + (w.level >= 3 ? 1 : 0) + (w.level >= 6 ? 1 : 0);
    if (this.turrets.length >= maxTurrets) {
      this.turrets.shift();
    }
    const a = Math.random() * Math.PI * 2;
    this.turrets.push({
      x: p.x + Math.cos(a) * 58,
      y: p.y + Math.sin(a) * 58,
      evolved: w.evolved,
      level: w.level,
      aimAngle: 0,
      fireCd: 0.1,
      life: w.evolved ? 18 : 11 + w.level * 0.9,
    });
    sound.playXp();
  }

  // ==================== ENTITY UPDATES ====================
  _updateSlashes(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.x = this.player.x;
      s.y = this.player.y;
      s.life -= dt;
      if (s.life <= 0) this.slashes.splice(i, 1);
    }
  }

  _updateMeteors(dt) {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (!m.impacted) {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.impacted = true;
          sound.playBomb();
          this.shake = Math.max(this.shake, m.evolved ? 11 : 6);
          this._splashDamage(m.x, m.y, m.radius, m.damage, 'meteor');
          this._hitMapPropsInRadius(m.x, m.y, m.radius, m.damage);
          for (let k = 0; k < 16; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 80 + Math.random() * 170;
            this._spawnParticle(m.x, m.y, Math.cos(a) * spd, Math.sin(a) * spd, k % 2 === 0 ? '#ff9f1c' : '#ffd166', 5, 0.5);
          }
          // Evolved Supernova Mandarin splits into 6 fiery fragments!
          if (m.evolved) {
            for (let s = 0; s < 6; s++) {
              const a = (s / 6) * Math.PI * 2;
              this.projectiles.push({
                kind: 'orange', weaponId: 'meteor', evolved: true, isShard: true,
                x: m.x, y: m.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420,
                radius: 11, damage: m.damage * 0.42, pierce: 2, life: 0.75, rot: a, hitSet: new Set(), knockback: 90,
              });
            }
          }
        }
      } else {
        m.duration -= dt;
        if (m.duration <= 0) this.meteors.splice(i, 1);
      }
    }
  }

  _updateTurrets(dt, stats) {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const tr = this.turrets[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.turrets.splice(i, 1);
        continue;
      }
      // Gently follow player if far away
      const distP = Math.hypot(this.player.x - tr.x, this.player.y - tr.y);
      if (distP > 280) {
        tr.x += ((this.player.x - tr.x) / distP) * 180 * dt;
        tr.y += ((this.player.y - tr.y) / distP) * 180 * dt;
      }

      tr.fireCd -= dt;
      if (tr.fireCd <= 0) {
        const target = this._findNearestEnemies(1, 520, tr.x, tr.y)[0];
        if (target) {
          const ang = Math.atan2(target.y - tr.y, target.x - tr.x);
          tr.aimAngle = ang;
          // Carry the overshoot so fire rate does not depend on frame rate
          tr.fireCd = Math.max(-dt, tr.fireCd) + (tr.evolved ? 0.14 : Math.max(0.22, 0.46 - tr.level * 0.03)) * stats.cooldownMult;
          const dmg = (tr.evolved ? 30 : 12 + tr.level * 4.5) * stats.might;
          const shots = tr.evolved ? [-0.08, 0.08] : [0];
          for (const off of shots) {
            this.projectiles.push({
              kind: 'turretShot', weaponId: 'turret', evolved: tr.evolved,
              x: tr.x + Math.cos(ang) * 14, y: tr.y + Math.sin(ang) * 14,
              vx: Math.cos(ang + off) * 580, vy: Math.sin(ang + off) * 580,
              radius: tr.evolved ? 8 : 6, damage: dmg,
              pierce: tr.evolved ? 3 : (tr.level >= 5 ? 2 : 1),
              life: 1.1, rot: ang + off, hitSet: new Set(), knockback: 35,
            });
          }
        } else {
          tr.fireCd = 0.15;
        }
      }
    }
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind === 'minidoro' || pr.kind === 'burstStar') {
        let best = null;
        let bestD2 = 420 * 420;
        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (pr.hitSet.has(e.id)) continue;
          const d2 = (e.x - pr.x) ** 2 + (e.y - pr.y) ** 2;
          if (d2 < bestD2) { bestD2 = d2; best = e; }
        }
        if (best) {
          const desired = Math.atan2(best.y - pr.y, best.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const next = cur + Math.max(-7 * dt, Math.min(7 * dt, diff));
          pr.vx = Math.cos(next) * pr.speed;
          pr.vy = Math.sin(next) * pr.speed;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.rot += dt * (pr.kind === 'orange' ? 12 : 4);

      if (pr.evolved && Math.random() < dt * 24) {
        this._spawnParticle(pr.x, pr.y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, pr.kind === 'turretShot' ? '#38efdb' : '#ffd166', 3, 0.22);
      }

      this._hitMapPropsInRadius(pr.x, pr.y, pr.radius, pr.damage * 0.45);

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        // Splash damage below can remove several enemies, leaving j past the end
        if (!e || pr.hitSet.has(e.id)) continue;
        const rr = pr.radius + e.radius;
        const dx = e.x - pr.x;
        const dy = e.y - pr.y;
        if (dx * dx + dy * dy <= rr * rr) {
          pr.hitSet.add(e.id);
          pr.pierce -= 1;

          const hitAngle = Math.atan2(pr.vy, pr.vx);
          this._damageEnemy(e, pr.damage, pr.weaponId, pr.knockback || 55, hitAngle);

          if (pr.kind === 'minidoro') {
            this._splashDamage(pr.x, pr.y, pr.splashRadius, pr.damage * 0.65, 'minidoro', pr.hitSet);
            for (let k = 0; k < 7; k++) {
              const a = Math.random() * Math.PI * 2;
              this._spawnParticle(pr.x, pr.y, Math.cos(a) * 120, Math.sin(a) * 120, '#ff85c0', 4, 0.32);
            }
          } else if (pr.kind === 'orange' && pr.evolved && !pr.isShard) {
            for (let s = 0; s < 3; s++) {
              const sa = hitAngle + (s - 1) * 0.9 + (Math.random() - 0.5) * 0.3;
              this.projectiles.push({
                kind: 'shard', weaponId: 'orange', isShard: true, evolved: true,
                x: pr.x, y: pr.y, vx: Math.cos(sa) * 440, vy: Math.sin(sa) * 440,
                radius: 7, damage: pr.damage * 0.45, pierce: 1, life: 0.42, rot: sa, hitSet: new Set([e.id]),
              });
            }
          }

          if (pr.pierce <= 0) {
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  _updateBeams(dt) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (!b.struck) {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.struck = true;
          sound.playLaser();
          this.shake = Math.max(this.shake, b.evolved ? 6 : 3);
          this._splashDamage(b.x, b.y, b.radius, b.damage, b.weaponId);
          this._hitMapPropsInRadius(b.x, b.y, b.radius, b.damage);
          for (let k = 0; k < 12; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 140;
            this._spawnParticle(b.x, b.y, Math.cos(a) * spd, Math.sin(a) * spd, b.evolved ? '#38efdb' : '#ff6eb4', 4, 0.4);
          }
          if (b.evolved) {
            this.pools.push({ x: b.x, y: b.y, radius: b.radius * 0.85, damage: b.damage * 0.2, duration: 2.2, maxDuration: 2.2, tickTimer: 0.25, evolved: true, isEdenScorch: true, weaponId: 'beam' });
          }
        }
      } else {
        b.duration -= dt;
        if (b.duration <= 0) this.beams.splice(i, 1);
      }
    }
  }

  _updateNovas(dt) {
    for (let i = this.novas.length - 1; i >= 0; i--) {
      const n = this.novas[i];
      if (n.delay && n.delay > 0) { n.delay -= dt; continue; }
      n.x = this.player.x;
      n.y = this.player.y;
      n.r += dt * (n.maxR * 2.5);
      this._hitMapPropsInRadius(n.x, n.y, n.r, n.damage * 0.3);

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (n.hitSet.has(e.id)) continue;
        if (Math.hypot(e.x - n.x, e.y - n.y) <= n.r + e.radius) {
          n.hitSet.add(e.id);
          if (n.slow) e.slowTimer = Math.max(e.slowTimer, 2.2);
          this._damageEnemy(e, n.damage, n.weaponId, 175, Math.atan2(e.y - n.y, e.x - n.x));
        }
      }
      if (n.r >= n.maxR) this.novas.splice(i, 1);
    }
  }

  _updatePools(dt) {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      pool.duration -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.28;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius + e.radius * 0.7) {
            if (pool.slow) e.slowTimer = Math.max(e.slowTimer, 0.8);
            this._damageEnemy(e, pool.damage, pool.weaponId, 0, 0);
          }
        }
      }
      if (pool.duration <= 0) this.pools.splice(i, 1);
    }
  }

  _splashDamage(x, y, radius, damage, weaponId, skipSet = null) {
    for (let j = this.enemies.length - 1; j >= 0; j--) {
      const e = this.enemies[j];
      if (skipSet && skipSet.has(e.id)) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this._damageEnemy(e, damage, weaponId, 60, Math.atan2(e.y - y, e.x - x));
      }
    }
  }

  _damageEnemy(e, rawDamage, weaponId, knockback = 0, angle = 0, extraCrit = 0) {
    if (e.hp <= 0) return;
    const { critChance, critDamage } = this.getStats();
    const isCrit = Math.random() < critChance + extraCrit;
    if (e.isBoss) rawDamage *= 1 + (this.meta.bossHunter || 0) * 0.06;
    let dmg = Math.max(1, Math.round(rawDamage * (isCrit ? critDamage : 1) * (0.92 + Math.random() * 0.16)));
    if (e.queen) dmg = Math.ceil(limitQueenDamage(this, e, dmg));
    if (e.own && this.cast.takeDamage) dmg = Math.ceil(this.cast.takeDamage(this, e, dmg));
    if (e.elite) dmg = eliteDamage(this, e, dmg, weaponId, knockback, angle);
    if (dmg <= 0) return;
    e.hp -= dmg;
    e.hitFlash = 0.12;

    if (weaponId) {
      this.damageByWeapon[weaponId] = (this.damageByWeapon[weaponId] || 0) + dmg;
    }

    if (knockback > 0 && !e.isBoss && !e.ownTravel) {
      const kb = knockback / Math.sqrt(e.mass);
      e.x += Math.cos(angle) * kb * 0.14;
      e.y += Math.sin(angle) * kb * 0.14;
    }

    sound.playHit(isCrit);

    // Rapid weapons crit constantly, so only big targets pause, and not too often
    if (isCrit && (e.isBoss || HEAVY_TYPES.has(e.type)) && this.time >= this.nextCritStop) {
      this.nextCritStop = this.time + 0.6;
      this._freezeFrame(0.035);
    }

    if (this.settings.damageNums && this.damageNums.length < MAX_DAMAGE_NUMS) {
      this.damageNums.push({
        x: e.x + (Math.random() - 0.5) * 14,
        y: e.y - e.radius * 0.7,
        vy: -55,
        text: isCrit ? `${dmg}!` : `${dmg}`,
        color: isCrit ? '#ffd166' : '#ffffff',
        scale: isCrit ? 1.25 : 0.95,
        isCrit,
        life: 0.65,
      });
    }

    if (e.hp <= 0) this._killEnemy(e, { weaponId, isCrit, angle: knockback > 0 ? angle : null });
  }

  _addCorpse(e, { weaponId = 'bomb', isCrit = false, angle = null } = {}) {
    if (Math.abs(e.x - this.camX) > this.width * 0.6 || Math.abs(e.y - this.camY) > this.height * 0.6) return;
    let style = CORPSE_STYLES[weaponId] || 'squash';
    if (e.type === 'shield' || e.type === 'artillery' || (isCrit && style === 'squash')) style = 'shatter';
    this.effects.addCorpse(e, style, angle ?? Math.atan2(e.y - this.player.y, e.x - this.player.x));
  }

  _killEnemy(e, hit) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    this.cast.killed?.(this, e, hit?.weaponId);

    this.kills += 1;
    const coinMult = this.feverTimer > 0 ? 2 : 1;

    const stats = this.getStats();
    if (this.player.burstTimer <= 0) {
      const gain = (e.isBoss ? 35 : (e.isThief ? 12 : 1.55)) * stats.burstRate;
      this.player.burstCharge = Math.min(100, this.player.burstCharge + gain);
    }

    if (!e.isBoss) {
      this._burstParticles(e.x, e.y, 6, 60, 3.5, 0.35, e.isThief ? ['#ffd166'] : ['#ff4d94', '#ff9f1c']);
      this._addCorpse(e, hit);
    }

    if (e.isBoss) {
      this._gainCoins((e.isFinalBoss ? 100 : (e.type === 'alteisen' ? 45 : 30)) * coinMult);
      this.dyingBosses.push({ e, t: 0, nextBlast: 0 });
      this.shake = 14;
      this.zoomPunch = 1;
      this.slowMo = Math.max(this.slowMo, 0.9);
      this._freezeFrame(0.12);
      sound.playExplosion(true);
      this.cb.onBanner?.('bossDefeated', 'gold');
      this._buzz(120);
      this.cb.onRunEvent?.('bossKilled', e.type);

      if (!this.enemies.some((o) => o.isBoss) && this.player.burstTimer <= 0) {
        sound.intenseMode = false;
      }
      if (e.isFinalBoss && !this.victoryTriggered && this.state === 'playing') {
        // The run is won here; the result screen waits for the explosion
        this.victoryTriggered = true;
        this.victoryDelay = VICTORY_DELAY;
        this.enemyBullets = [];
        this.player.invuln = VICTORY_DELAY + 0.5;
      }
    } else if (e.isThief) {
      this._gainCoins(6 * coinMult);
      this._freezeFrame(0.05);
      this._spawnGem(e.x, e.y, e.xp);
      const roll = Math.random();
      if (roll < 0.24) this.pickups.push({ kind: 'heal', x: e.x + 12, y: e.y, bob: 0 });
      else if (roll < 0.48) this.pickups.push({ kind: 'magnet', x: e.x + 12, y: e.y, bob: 0 });
      else this.pickups.push({ kind: 'chest', x: e.x + 12, y: e.y, bob: 0 });
    } else if (e.elite) {
      eliteKilled(this, e, hit);
    } else {
      this._spawnGem(e.x, e.y, e.xp);
      if (Math.random() < 0.012) {
        const r = Math.random();
        if (r < 0.55) this.pickups.push({ kind: 'heal', x: e.x, y: e.y, bob: 0 });
        else if (r < 0.82) this.pickups.push({ kind: 'magnet', x: e.x, y: e.y, bob: 0 });
        else this.pickups.push({ kind: 'bomb', x: e.x, y: e.y, bob: 0 });
      }
      if (Math.random() < (this.endless ? 0.015 : 0.03)) this._gainCoins(coinMult);
    }
  }

  _updateEnemies(dt) {
    const p = this.player;
    // Must stay beyond _offscreenDist(), or new enemies are recycled on arrival
    const recycleDist = Math.max(1150, Math.max(this.width, this.height) * 0.56 + 400);

    // Read the length live: a revive triggered in this loop removes nearby enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.freezeTimer > 0) {
        e.freezeTimer -= dt;
        continue; // Completely frozen solid!
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (!e.isBoss && !e.ownTravel && dist > recycleDist) {
        const a = Math.random() * Math.PI * 2;
        const d = this._offscreenDist();
        e.x = p.x + Math.cos(a) * d;
        e.y = p.y + Math.sin(a) * d;
        continue;
      }

      const slowMult = (e.slowTimer > 0 ? 0.55 : 1) * rushSpeed(this, e);

      if (e.steer) {
        e.steer(this, e, dt, { dx, dy, dist, slowMult });
      } else if (e.queen) {
        updateQueen(this, e, dt, { dx, dy, dist, slowMult, room: MAX_ENEMIES - this.enemies.length });
      } else if (e.own && this.cast.move) {
        this.cast.move(this, e, dt, { dx, dy, dist, slowMult, room: MAX_ENEMIES - this.enemies.length });
      } else if (e.isBoss) {
        e.attackCd -= dt;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx *= 0.8;
          e.vy *= 0.8;
          if (e.telegraphTimer <= 0) {
            e.chargeTimer = 0.95;
            sound.playBossWarning();
          }
        } else if (e.chargeTimer > 0) {
          e.chargeTimer -= dt;
          const mult = e.bossPattern === 'train' ? 3.5 : 2.8;
          e.vx = e.chargeDirX * e.speed * mult;
          e.vy = e.chargeDirY * e.speed * mult;
          if (e.bossPattern === 'train' && Math.random() < dt * 10) {
            // Train launches side missiles while charging!
            const perpX = -e.chargeDirY;
            const perpY = e.chargeDirX;
            this._spawnEnemyBullet(e.x, e.y, perpX * 190, perpY * 190, e.damage * 0.65);
            this._spawnEnemyBullet(e.x, e.y, -perpX * 190, -perpY * 190, e.damage * 0.65);
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowMult;
          e.vy = (dy / dist) * e.speed * slowMult;
          if (e.attackCd <= 0) {
            if (e.bossPattern === 'train') {
              e.telegraphTimer = 0.75;
              e.chargeDirX = dx / dist;
              e.chargeDirY = dy / dist;
              e.attackCd = 4.2;
            } else if (e.bossPattern === 'charge') {
              e.chargeTimer = 0.75;
              e.chargeDirX = dx / dist;
              e.chargeDirY = dy / dist;
              e.attackCd = 3.8;
            }
          }
        }
      } else if (e.isThief) {
        const tangentX = -dy / dist;
        const tangentY = dx / dist;
        const pull = dist > 260 ? 0.65 : -0.35;
        e.vx = ((dx / dist) * pull + tangentX * 0.85) * e.speed * slowMult;
        e.vy = ((dy / dist) * pull + tangentY * 0.85) * e.speed * slowMult;
      } else {
        e.vx = (dx / dist) * e.speed * slowMult;
        e.vy = (dy / dist) * e.speed * slowMult;
        if (e.ranged && dist < 390) {
          e.attackCd -= dt;
          if (e.attackCd <= 0) {
            e.attackCd = 3.1;
            this._spawnEnemyBullet(e.x, e.y, (dx / dist) * 195, (dy / dist) * 195, e.damage * 0.85);
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (dist < e.radius + p.radius - 4 && !e.harmless && !isDashing(this)) {
        if (e.isBoss) this._damagePlayer(e.damage * BOSS_TOUCH.damage, BOSS_TOUCH.safeTime);
        else this._damagePlayer(e.damage);
      }
    }

    const len = this.enemies.length;
    for (let i = 0; i < len; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < Math.min(len, i + 18); j++) {
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = (a.radius + b.radius) * 0.82;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const overlap = (minD - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          if (!a.isBoss && !a.ownTravel) { a.x -= nx * overlap; a.y -= ny * overlap; }
          if (!b.isBoss && !b.ownTravel) { b.x += nx * overlap; b.y += ny * overlap; }
        }
      }
    }
  }

  _spawnEnemyBullet(x, y, vx, vy, damage) {
    this.enemyBullets.push({ x, y, vx, vy, radius: 7, damage, life: 3.4 });
  }

  _updateEnemyBullets(dt) {
    const p = this.player;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0) { this.enemyBullets.splice(i, 1); continue; }
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius - 3) {
        this.enemyBullets.splice(i, 1);
        this._damagePlayer(b.damage);
      }
    }
  }

  _damagePlayer(amount, safeTime = 0.68) {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'playing') return;
    p.hp -= Math.round(Math.min(amount, p.maxHp * HARDEST_HIT) * this.getStats().damageTaken);
    p.invuln = safeTime;
    p.hurtFlash = 0.35;
    this.shake = 9;
    this.screenFlash = 0.35;
    this.screenFlashColor = '#ff1744';
    sound.playPlayerHurt();
    this._buzz(50);

    if (p.hp <= 0) {
      if (p.revivesLeft > 0) {
        p.revivesLeft -= 1;
        p.hp = p.maxHp;
        p.invuln = 2.5;
        this.screenFlash = 0.8;
        this.screenFlashColor = '#ffd166';
        sound.playFullBurst();
        this.cb.onBanner?.('reviveShout', 'gold');
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e.isBoss && Math.hypot(e.x - p.x, e.y - p.y) < 380) this._killEnemy(e);
        }
      } else {
        p.hp = 0;
        this.state = 'gameover';
        sound.stopBgm();
        this._emitHud();
        this.cb.onGameOver?.(this.getRunSummary());
      }
    }
  }

  _spawnGem(x, y, value) {
    if (this.gems.length >= MAX_GEMS) {
      // Bring the farthest gem here so late-game kills still drop XP nearby
      const p = this.player;
      let far = this.gems[0];
      let farD2 = -1;
      for (const g of this.gems) {
        const d2 = (g.x - p.x) ** 2 + (g.y - p.y) ** 2;
        if (!g.magnetized && d2 > farD2) { farD2 = d2; far = g; }
      }
      far.x = x;
      far.y = y;
      far.value += value;
      return;
    }
    this.gems.push({ x, y, value, magnetized: false });
  }

  _updateGems(dt, stats) {
    const p = this.player;
    const magR2 = stats.magnet * stats.magnet;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < magR2) g.magnetized = true;
      if (g.magnetized) {
        const d = Math.sqrt(d2) || 1;
        g.x += (dx / d) * 580 * dt;
        g.y += (dy / d) * 580 * dt;
      }
      if (d2 < 24 * 24) {
        this.gems.splice(i, 1);
        sound.playXp();
        this._gainXp(g.value * stats.xpMult);
      }
    }
  }

  _gainCoins(amount) {
    this.coinsEarned += amount * this.coinRate;
  }

  _gainXp(amount) {
    const p = this.player;
    p.xp += amount;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = Math.round(12 + p.level * 9 + Math.pow(p.level, 1.38) * 3.2);
      sound.playLevelUp();
      this.pendingLevelUps += 1;
    }
  }

  _updatePickups(dt) {
    const p = this.player;
    if (this.pickups.length > MAX_PICKUPS) {
      const oldest = this.pickups.findIndex((pk) => pk.kind !== 'chest');
      if (oldest !== -1) this.pickups.splice(oldest, 1);
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.bob += dt * 4.5;
      if (Math.hypot(pk.x - p.x, pk.y - p.y) < 34) {
        this.pickups.splice(i, 1);
        if (pk.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.32));
          sound.playHeal();
          this.cb.onBanner?.('healPickup', 'gold');
        } else if (pk.kind === 'magnet') {
          this.gems.forEach((g) => (g.magnetized = true));
          sound.playMagnet();
          this.cb.onBanner?.('magnetPickup', 'cyan');
        } else if (pk.kind === 'bomb') {
          sound.playBomb();
          this.shake = 16;
          this.screenFlash = 0.75;
          this.screenFlashColor = '#ff6eb4';
          this.cb.onBanner?.('bombPickup', 'pink');
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (Math.abs(e.x - p.x) < this.width * 0.65 && Math.abs(e.y - p.y) < this.height * 0.65) {
              if (e.isBoss) this._damageEnemy(e, 320, 'burst');
              else this._killEnemy(e);
            }
          }
        } else if (pk.kind === 'chest') {
          this.pendingChests += 1;
        }
      }
    }
  }

  // ==================== UPGRADES, EVOLUTION & CHESTS ====================
  getEvolvableWeapons() {
    const p = this.player;
    const ready = [];
    for (const [id, w] of Object.entries(p.weapons)) {
      const def = WEAPONS[id];
      if (!w.evolved && w.level >= def.maxLevel && (p.passives[def.synergyPassive] || 0) >= 1) {
        ready.push(id);
      }
    }
    return ready;
  }

  _generateUpgradeChoices(count = 3) {
    const p = this.player;
    const pool = [];
    const passiveRoom = MAX_SLOTS - Object.keys(p.passives).length;
    const partners = this._missingPartners();
    // There are more passives than slots: keep one free for every partner still missing, so
    // whatever is offered here can still evolve, unless the player banned its partner
    const spare = passiveRoom > partners.size;

    for (const wid of this.getEvolvableWeapons()) pool.push({ kind: 'evolve', id: wid });

    const ownedWeaponIds = Object.keys(p.weapons);
    for (const wid of ownedWeaponIds) {
      if (p.weapons[wid].level < WEAPONS[wid].maxLevel) {
        pool.push({ kind: 'weapon', id: wid, nextLevel: p.weapons[wid].level + 1, isNew: false });
      }
    }
    if (ownedWeaponIds.length < MAX_SLOTS) {
      for (const wid of Object.keys(WEAPONS)) {
        const partner = WEAPONS[wid].synergyPassive;
        const canEvolve = spare || p.passives[partner] || partners.has(partner);
        if (!p.weapons[wid] && canEvolve && !this.banned.has(`weapon ${wid}`)) pool.push({ kind: 'weapon', id: wid, nextLevel: 1, isNew: true });
      }
    }
    const ownedPassiveIds = Object.keys(p.passives);
    for (const pid of ownedPassiveIds) {
      if (p.passives[pid] < PASSIVES[pid].maxLevel) {
        pool.push({ kind: 'passive', id: pid, nextLevel: p.passives[pid] + 1, isNew: false });
      }
    }
    if (passiveRoom > 0) {
      for (const pid of Object.keys(PASSIVES)) {
        if (!p.passives[pid] && (spare || partners.has(pid)) && !this.banned.has(`passive ${pid}`)) pool.push({ kind: 'passive', id: pid, nextLevel: 1, isNew: true });
      }
    }

    const evolutions = pool.filter((x) => x.kind === 'evolve');
    const weight = (x) => {
      if (x.kind === 'weapon') return x.isNew ? OFFER.newWeapon : OFFER.weaponLevel;
      if (!x.isNew) return OFFER.passiveLevel;
      return partners.has(x.id) ? OFFER.partner : OFFER.newPassive;
    };
    const rest = pool.filter((x) => x.kind !== 'evolve')
      .map((x) => ({ x, order: -Math.log(1 - Math.random()) / weight(x) }))
      .sort((a, b) => a.order - b.order)
      .map((o) => o.x);
    return [...evolutions, ...rest].slice(0, count);
  }

  /** Passives that a weapon in hand still needs in order to evolve, and can still get */
  _missingPartners() {
    const p = this.player;
    const missing = new Set();
    for (const [id, w] of Object.entries(p.weapons)) {
      const partner = WEAPONS[id].synergyPassive;
      if (!w.evolved && !p.passives[partner] && !this.banned.has(`passive ${partner}`)) missing.add(partner);
    }
    return missing;
  }

  applyChoice(choice) {
    const p = this.player;
    if (choice.kind === 'evolve') {
      p.weapons[choice.id].evolved = true;
      p.weapons[choice.id].cd = 0;
      sound.playEvolve();
      this._celebrateEvolution();
      this.cb.onBanner?.('evolvedBanner', 'gold');
      this.cb.onRunEvent?.('evolution');
    } else if (choice.kind === 'weapon') {
      if (!p.weapons[choice.id]) {
        p.weapons[choice.id] = { level: 1, evolved: false, cd: 0.1 };
        this.damageByWeapon[choice.id] = this.damageByWeapon[choice.id] || 0;
      } else {
        p.weapons[choice.id].level += 1;
      }
    } else if (choice.kind === 'passive') {
      p.passives[choice.id] = (p.passives[choice.id] || 0) + 1;
    }
    this._emitHud();
    this.resume();
  }

  /** Plays out once the dialog closes */
  _celebrateEvolution() {
    const p = this.player;
    this.slowMo = Math.max(this.slowMo, 0.8);
    this.zoomPunch = 1;
    this.screenFlash = 0.7;
    this.screenFlashColor = '#ffd166';
    this.effects.blast(p.x, p.y, 150, '#ffd166', 0.5);
    this.effects.ring(p.x, p.y, 260, '#ffd166', 0.6, 12);
    this.effects.ring(p.x, p.y, 170, '#ff6eb4', 0.45, 8);
    this._burstParticles(p.x, p.y, 28, 130, 5, 0.7, ['#ffd166', '#fff3b0', '#ff6eb4']);
  }

  _openChest() {
    this.state = 'modal';
    const rewards = [];
    const evolvable = this.getEvolvableWeapons();

    if (evolvable.length > 0) {
      const wid = evolvable[0];
      this.player.weapons[wid].evolved = true;
      this.player.weapons[wid].cd = 0;
      rewards.push({ kind: 'evolve', id: wid });
      sound.playEvolve();
      this._celebrateEvolution();
      this.cb.onRunEvent?.('evolution');
    } else {
      sound.playChest();
    }

    const extraCount = rewards.length > 0 ? 1 : (Math.random() < 0.35 ? 3 : 2);
    for (let i = 0; i < extraCount; i++) {
      const upgradable = [];
      for (const [wid, w] of Object.entries(this.player.weapons)) {
        if (w.level < WEAPONS[wid].maxLevel) upgradable.push({ kind: 'weapon', id: wid });
      }
      for (const [pid, lv] of Object.entries(this.player.passives)) {
        if (lv < PASSIVES[pid].maxLevel) upgradable.push({ kind: 'passive', id: pid });
      }
      if (upgradable.length === 0) break;
      const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
      if (pick.kind === 'weapon') {
        this.player.weapons[pick.id].level += 1;
        rewards.push({ kind: 'weapon', id: pick.id, nextLevel: this.player.weapons[pick.id].level });
      } else {
        this.player.passives[pick.id] += 1;
        rewards.push({ kind: 'passive', id: pick.id, nextLevel: this.player.passives[pick.id] });
      }
    }

    const bonusCoins = Math.round((5 + Math.floor(Math.random() * 6)) * (this.feverTimer > 0 ? 2 : 1) * this.coinRate);
    this.coinsEarned += bonusCoins; // exactly what the chest shows
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.25));

    this._emitHud();
    this.cb.onChestOpen?.({ rewards, bonusCoins });
  }

  _spawnParticle(x, y, vx, vy, color, size, life) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
    }
  }

  _updateDamageNums(dt) {
    for (let i = this.damageNums.length - 1; i >= 0; i--) {
      const d = this.damageNums[i];
      d.life -= dt;
      d.y += d.vy * dt;
      d.vy *= 0.92;
      if (d.life <= 0) this.damageNums.splice(i, 1);
    }
  }

  // ==================== RENDERING ====================
  _render() {
    const ctx = this.ctx;
    const p = this.player;
    if (!p) return;

    ctx.save();
    // Absolute, so a frame that failed half way cannot leave the picture shifted
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;

    const shake = this.settings.shake ? this.shake : 0;
    const view = this._cameraView();
    // Scroll in whole screen pixels: sprites stay sharp and copy much faster
    const snap = (n) => Math.round(n * this.dpr) / this.dpr;
    const camX = this.width / 2 - snap(this.width / 2 - view.x - (Math.random() - 0.5) * shake);
    const camY = this.height / 2 - snap(this.height / 2 - view.y - (Math.random() - 0.5) * shake);
    setSpriteScale(view.zoom > 1.15 ? Math.max(2, this.dpr) : this.dpr);

    ctx.save();
    if (view.zoom !== 1) {
      ctx.translate(this.width / 2, this.height / 2);
      ctx.scale(view.zoom, view.zoom);
      ctx.translate(-this.width / 2, -this.height / 2);
    }

    const burstAlpha = p.burstTimer > 0 ? Math.min(1, p.burstTimer) : 0;
    const feverAlpha = this.feverTimer > 0 ? Math.min(1, this.feverTimer / 2) : 0;
    drawBattlefield(ctx, camX, camY, this.width, this.height, this.time, burstAlpha, this.mapId, feverAlpha);

    ctx.save();
    ctx.translate(this.width / 2 - camX, this.height / 2 - camY);

    // 1. Pools
    for (let i = 0; i < this.pools.length; i++) {
      const pool = this.pools[i];
      // Pools overlap a lot; keep them see-through so enemies stay readable
      const alpha = Math.min(1, pool.duration / 0.8) * (pool.evolved ? 0.3 : 0.45);
      drawPool(ctx, pool, alpha);
    }

    // 2. Interactive Map Props
    for (const pr of this.mapProps) {
      if (Math.abs(pr.x - camX) < this.width * 0.65 && Math.abs(pr.y - camY) < this.height * 0.65) {
        drawMapProp(ctx, pr, this.time);
      }
    }

    // 3. Gems
    for (let i = 0; i < this.gems.length; i++) {
      const g = this.gems[i];
      if (Math.abs(g.x - camX) > this.width * 0.6 || Math.abs(g.y - camY) > this.height * 0.6) continue;
      let col = '#38efdb', r = 5;
      if (g.value >= 40) { col = '#ffd166'; r = 7.5; }
      else if (g.value >= 15) { col = '#ff6eb4'; r = 6.5; }
      else if (g.value >= 7) { col = '#7bf1a8'; r = 5.6; }
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - r); ctx.lineTo(g.x + r * 0.75, g.y);
      ctx.lineTo(g.x, g.y + r); ctx.lineTo(g.x - r * 0.75, g.y);
      ctx.closePath(); ctx.fill();
    }

    // 4. Pickups
    for (const pk of this.pickups) {
      if (Math.abs(pk.x - camX) > this.width * 0.6 || Math.abs(pk.y - camY) > this.height * 0.6) continue;
      const by = Math.sin(pk.bob) * 4;
      ctx.save();
      ctx.translate(pk.x, pk.y + by);
      if (pk.kind === 'heal') {
        drawMandarin(ctx, 0, 0, 12, 0, true);
      } else if (pk.kind === 'chest') {
        const pulse = 1 + Math.sin(this.time * 7) * 0.12;
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34 * pulse);
        glow.addColorStop(0, 'rgba(255, 215, 90, 0.75)');
        glow.addColorStop(1, 'rgba(255, 215, 90, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3c1642'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
        ctx.fillRect(-14, -10, 28, 20); ctx.strokeRect(-14, -10, 28, 20);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(-14, -2, 28, 4); ctx.fillRect(-3.5, -5, 7, 9);
      } else {
        ctx.fillStyle = pk.kind === 'magnet' ? 'rgba(199,125,255,0.28)' : 'rgba(255,77,148,0.32)';
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(pk.kind === 'magnet' ? '🧲' : '💣', 0, 1);
      }
      ctx.restore();
    }

    // 5. Deployed Doro Gun Turrets
    for (const tr of this.turrets) drawTurret(ctx, tr, this.time);

    // 6. Enemies
    this.cast.drawFloor?.(ctx, this);
    drawElitesFloor(ctx, this);
    this.effects.drawCorpses(ctx);
    for (const e of this.enemies) {
      if (this.bossIntro?.boss === e) continue; // drawn last, on its way down
      if (!e.isBoss && (Math.abs(e.x - camX) > this.width * 0.62 || Math.abs(e.y - camY) > this.height * 0.62)) continue;
      drawEnemy(ctx, e, this.time);
    }
    this._renderDyingBosses(ctx);
    this.cast.drawOver?.(ctx, this);
    drawElitesOver(ctx, this);

    // 7. Novas & Katana Slashes
    for (const n of this.novas) {
      if (n.delay && n.delay > 0) continue;
      const progress = n.r / n.maxR;
      ctx.save();
      ctx.strokeStyle = n.color;
      ctx.globalAlpha = Math.max(0, 1 - progress) * 0.85;
      ctx.lineWidth = 8 * (1 - progress * 0.6);
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.stroke();
      if (n.text && progress < 0.7) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n.text, n.x, n.y - n.r * 0.72);
      }
      ctx.restore();
    }
    for (const s of this.slashes) drawKatanaSlash(ctx, s);

    // 8. Orbiting Mandarins
    if (p.weapons.orbit && this.orbitActiveTimer > 0) {
      const orbs = this._getOrbitOrbs(p.weapons.orbit, this.getStats());
      for (const orb of orbs) {
        if (orb.isMini) {
          drawDoro(ctx, orb.x, orb.y, { scale: orb.evolved ? 0.68 : 0.56, facing: orb.x >= p.x ? 1 : -1, moving: true, walkPhase: this.time * 14, variant: 'classic', time: this.time, isMini: true, crowned: orb.evolved });
        } else {
          drawMandarin(ctx, orb.x, orb.y, orb.radius, this.time * 8, orb.evolved);
        }
      }
    }

    // 9. Player DORO
    drawDoro(ctx, p.x, p.y, {
      scale: 1.15, facing: p.facing, walkPhase: p.walkPhase, moving: p.moving,
      variant: this.char.variant, hurtFlash: p.hurtFlash,
      burstActive: p.burstTimer > 0 || p.speedBoostTimer > 0,
      time: this.time, customImg: this.customImg,
    });

    const hpW = 46;
    const hpPct = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(p.x - hpW / 2, p.y + 27, hpW, 5.5);
    ctx.fillStyle = hpPct > 0.35 ? '#4ef29b' : '#ff3864';
    ctx.fillRect(p.x - hpW / 2 + 1, p.y + 28, (hpW - 2) * hpPct, 3.5);

    // 10. Projectiles
    for (const pr of this.projectiles) {
      if (pr.kind === 'orange') {
        drawMandarin(ctx, pr.x, pr.y, pr.radius, pr.rot, pr.evolved);
      } else if (pr.kind === 'minidoro') {
        drawDoro(ctx, pr.x, pr.y, { scale: pr.evolved ? 0.65 : 0.54, facing: pr.vx >= 0 ? 1 : -1, moving: true, walkPhase: this.time * 18, variant: 'classic', time: this.time, isMini: true, crowned: pr.evolved });
      } else {
        drawBolt(ctx, pr);
      }
    }

    drawExtraWeapons(ctx, this);

    // 11. Beams & Meteors
    for (const b of this.beams) {
      if (!b.struck) {
        ctx.strokeStyle = b.evolved ? 'rgba(56, 239, 219, 0.7)' : 'rgba(255, 110, 180, 0.7)';
        ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const a = Math.max(0, b.duration / 0.45);
        const col = b.evolved ? `rgba(56, 239, 219, ${a})` : `rgba(255, 105, 180, ${a})`;
        const beamW = b.radius * 0.9 * a;
        const grad = ctx.createLinearGradient(b.x - beamW, b.y, b.x + beamW, b.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.35, col);
        grad.addColorStop(0.5, `rgba(255, 255, 255, ${a})`);
        grad.addColorStop(0.65, col);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(b.x - beamW, b.y - 720, beamW * 2, 720);
      }
    }
    for (const m of this.meteors) drawMeteor(ctx, m);
    drawBurst(ctx, this);

    // 12. Enemy Bullets
    for (const b of this.enemyBullets) drawEnemyBullet(ctx, b);

    // 13. Effects, Particles & Damage Numbers
    this.effects.drawFx(ctx);
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    for (const d of this.damageNums) {
      ctx.globalAlpha = Math.min(1, d.life * 2);
      // Crits pop in large, then settle
      const pop = d.isCrit ? 1 + Math.max(0, (d.life - 0.5) / 0.15) * 0.7 : 1;
      ctx.font = `900 ${Math.round(14 * d.scale * pop)}px "Inter", "Noto Sans TC", sans-serif`;
      ctx.strokeStyle = 'rgba(15, 5, 25, 0.85)'; ctx.lineWidth = 3;
      ctx.strokeText(d.text, d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.globalAlpha = 1;

    if (this.bossIntro) this._renderArrivingBoss(ctx);

    ctx.restore(); // end world
    ctx.restore(); // end zoom

    if (this.bossIntro) {
      const name = this.bossIntro.boss.bossName;
      drawBossTitleCard(ctx, this.width, this.height, name[this.lang] || name.zh, this.bossIntro.t / BOSS_INTRO_TIME);
    } else {
      this._renderOffscreenPointers(ctx, camX, camY);
    }

    if (this.pointer.active) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 165, 215, 0.45)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(this.pointer.originX, this.pointer.originY, 44, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 110, 180, 0.55)';
      ctx.beginPath(); ctx.arc(this.pointer.originX + this.pointer.dx * 42, this.pointer.originY + this.pointer.dy * 42, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (this.settings.flash && this.screenFlash > 0.01) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlash * 0.35;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /** Follows the player; swings to a boss as it arrives */
  _cameraView() {
    const view = { x: this.camX, y: this.camY, zoom: 1 };
    if (!this.settings.shake) return view;
    if (this.bossIntro) {
      const { boss, t } = this.bossIntro;
      const k = Math.max(0, Math.min(1, t / 0.4, (BOSS_INTRO_TIME - t) / 0.35));
      const w = k * k * (3 - 2 * k);
      view.x += (boss.x - view.x) * w;
      view.y += (boss.y - view.y) * w;
      view.zoom += 0.4 * w;
    } else {
      view.zoom += 0.1 * this.zoomPunch * this.zoomPunch;
    }
    return view;
  }

  _renderArrivingBoss(ctx) {
    const { boss, t } = this.bossIntro;
    const left = Math.max(0, 1 - t / BOSS_LANDING);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 0.2);
    ctx.translate(0, -(left * left) * 460);
    drawEnemy(ctx, boss, this.time + t);
    ctx.restore();
  }

  _renderDyingBosses(ctx) {
    for (const { e, t } of this.dyingBosses) {
      const k = t / BOSS_DEATH_TIME;
      const jitter = 3 + k * 8;
      ctx.save();
      ctx.translate((Math.random() - 0.5) * jitter, (Math.random() - 0.5) * jitter);
      e.hitFlash = this.settings.flash && Math.floor(t * 16) % 2 === 0 ? 1 : 0;
      drawEnemy(ctx, e, this.time);
      ctx.restore();
    }
  }

  _renderOffscreenPointers(ctx, camX, camY) {
    const targets = [];
    for (const e of this.enemies) {
      if (e.isBoss || e.isThief) {
        targets.push({ x: e.x, y: e.y, color: e.isBoss ? '#ff1744' : '#ffd166', icon: e.type === 'alteisen' ? '🚂' : (e.isBoss ? '💀' : '🍊') });
      }
    }
    for (const { x, y } of this.elites.alive) targets.push({ x, y, color: '#ffd166', icon: '👑' });
    const p = this.player;
    const away = (o) => Math.hypot(o.x - p.x, o.y - p.y);
    const chests = this.pickups.filter((pk) => pk.kind === 'chest').sort((a, b) => away(a) - away(b));
    for (const { x, y } of chests.slice(0, 3)) targets.push({ x, y, color: '#ffd166', icon: '🎁' });

    const margin = 48;
    for (const t of targets) {
      const sx = t.x - camX + this.width / 2;
      const sy = t.y - camY + this.height / 2;
      if (sx > 24 && sx < this.width - 24 && sy > 24 && sy < this.height - 24) continue;

      const ang = Math.atan2(sy - this.height / 2, sx - this.width / 2);
      const px = Math.max(margin, Math.min(this.width - margin, this.width / 2 + Math.cos(ang) * (this.width / 2 - margin)));
      const py = Math.max(margin + 36, Math.min(this.height - margin, this.height / 2 + Math.sin(ang) * (this.height / 2 - margin)));

      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(20, 12, 34, 0.85)'; ctx.strokeStyle = t.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.icon, 0, 1);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(18, -6); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  _emitHud() {
    const p = this.player;
    if (!p) return;
    const boss = this.enemies.find((e) => e.isBoss) || null;
    this.cb.onHudUpdate?.({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      xp: p.xp,
      xpToNext: p.xpToNext,
      level: p.level,
      time: this.time,
      kills: this.kills,
      coins: Math.floor(this.coinsEarned),
      burstCharge: p.burstCharge,
      burstTimer: p.burstTimer,
      feverTimer: this.feverTimer,
      endless: this.endless,
      weapons: p.weapons,
      passives: p.passives,
      boss: boss ? { name: boss.bossName, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, marks: boss.queen ? QUEEN_PHASE_AT : [] } : null,
    });
  }

  getRunSummary() {
    return {
      time: this.time,
      kills: this.kills,
      level: this.player.level,
      coinsEarned: Math.floor(this.coinsEarned),
      damageByWeapon: { ...this.damageByWeapon },
      weapons: this.player.weapons,
      passives: this.player.passives,
      victory: this.victoryTriggered,
      mapId: this.mapId,
      charId: this.char.id,
    };
  }
}
