// ============================================================
// DORO SURVIVORS 2.0 — Glacier Colossus, the boss of the Paradise Frostlands
// ============================================================

import { claimFloor, releaseFloor, onScreen, hurtByHazard, distToSegment } from './cast-tools.js';
import { drawGlow, cachedSprite, stamp, drawMapProp } from './sprites.js';
import { sound } from './audio.js';

const TAU = Math.PI * 2;
export const COLORS = {
  body: '#131c33', edge: '#bfe6ff', frost: '#d8f1ff', core: '#ff1e56', hot: '#ffd6e0',
  danger: '#ff2348', // solid edge: this will hurt you
};
const { body: BODY, edge: EDGE, frost: FROST, core: CORE, hot: HOT, danger: DANGER } = COLORS;

// Spike lanes start clear of its body. From about 66 units out Doro fits between two of them
const SLAM = { warn: 0.95, lanes: 5, half: 22, from: 62, to: 430, speed: 620, hold: 0.25 };
const RUN = (SLAM.to - SLAM.from) / SLAM.speed;
const PLATING = { lasts: 7, takes: 0.2, first: 3, every: 13 };
const CRYSTALS = { count: 3, away: 150, grow: 1.5 };
const STUN = 2;
const REST = { slam: 1.9, plating: 1.2, stun: 1 };

export const bossTypes = {
  colossus: {
    name: { zh: '暴君級萊徹・冰川巨像', en: 'TYRANT: GLACIER COLOSSUS' },
    hp: 4100, speed: 78, damage: 28, radius: 48, xp: 220, mass: 35, isBoss: true,
  },
};

export function createColossusState() {
  return {
    mode: 'walk', // walk | raise | slam | plated | stunned
    timer: 1.4, // time left in this mode, or before the next attack
    armour: PLATING.first, // time before it may plate itself again
    angle: 0, // first spike lane
    walk: 0,
    shed: 9, // time since its plating broke
    claim: 0, // floorBusyUntil of its own claim
  };
}

/** Back to walking; the floor is free again unless another boss has it */
export function calmColossus(game, e, rest = REST.slam) {
  const own = e.own;
  if (own.mode === 'plated') own.armour = PLATING.every;
  own.mode = 'walk';
  own.timer = rest;
  if (game.floorBusyUntil === own.claim) releaseFloor(game);
}

export function moveColossus(game, e, dt, { dx, dy, dist, slowMult }) {
  const own = e.own;
  own.timer -= dt;
  own.shed += dt;
  e.vx = 0;
  e.vy = 0;

  if (own.mode === 'walk') {
    const speed = e.speed * slowMult;
    e.vx = (dx / dist) * speed;
    e.vy = (dy / dist) * speed;
    own.walk = (own.walk + dt * speed * 0.075) % TAU;
    own.armour -= dt;
    if (own.timer <= 0 && onScreen(game, e.x, e.y, e.radius * 0.5)) startAttack(game, e, Math.atan2(dy, dx), dist);
  } else if (own.mode === 'raise') {
    if (own.timer > 0) return;
    own.mode = 'slam';
    own.timer += RUN + SLAM.hold;
    game.shake = Math.max(game.shake, 11);
    game.effects.ring(e.x, e.y, SLAM.from * 1.5, '#ffffff', 0.3, 7);
    sound.playExplosion(true);
  } else if (own.mode === 'slam') {
    if (own.timer <= 0) calmColossus(game, e);
    else hurtInLanes(game, e);
  } else if (own.timer <= 0) calmColossus(game, e, own.mode === 'plated' ? REST.plating : REST.stun);
}

function startAttack(game, e, toPlayer, dist) {
  const own = e.own;
  if (own.armour <= 0) {
    // Holding the floor keeps every slam lane away while the crystals grow
    if (!claimFloor(game, CRYSTALS.grow, e)) return;
    own.mode = 'plated';
    own.timer = PLATING.lasts;
    raiseCrystals(game, e, toPlayer);
    game.effects.ring(e.x, e.y, e.radius * 2.4, '#ffffff', 0.4, 7);
    sound.playNova();
    if (!game.eventsTriggered.has('tipColossus')) {
      game.eventsTriggered.add('tipColossus');
      game.cb.onBanner?.('tipColossus', 'cyan');
    }
  } else {
    if (dist > SLAM.to || !claimFloor(game, SLAM.warn + RUN + SLAM.hold, e)) return;
    own.mode = 'raise';
    own.timer = SLAM.warn;
    own.angle = toPlayer;
    sound.playBossWarning();
  }
  own.claim = game.floorBusyUntil;
}

// ==================== SPIKE LANES ====================
/** How far out the spikes have run */
const spikeFront = (own) => Math.min(SLAM.to, SLAM.from + (RUN + SLAM.hold - own.timer) * SLAM.speed);

const laneAngle = (own, i) => own.angle + (i / SLAM.lanes) * TAU;

function hurtInLanes(game, e) {
  const p = game.player;
  const front = spikeFront(e.own);
  for (let i = 0; i < SLAM.lanes; i++) {
    const c = Math.cos(laneAngle(e.own, i));
    const s = Math.sin(laneAngle(e.own, i));
    const d = distToSegment(p.x, p.y, e.x + c * SLAM.from, e.y + s * SLAM.from, e.x + c * front, e.y + s * front);
    if (d < SLAM.half) hurtByHazard(game, e.damage);
  }
}

// ==================== CRYSTALS ====================
/** They stand in the ordinary prop list, so its limit of ten counts for them too */
function raiseCrystals(game, e, toPlayer) {
  const spots = [];
  // First away from the boss health bar; the second round is for a boss in a corner of the screen
  for (const [apart, clear] of [[140, 125], [70, 34]]) {
    // From Doro's side outwards: 30°, -30°, 60°, -60°, ... so the first ones are within reach
    for (let i = 0; i < 12 && spots.length < CRYSTALS.count; i++) {
      const a = toPlayer + (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1) * (TAU / 12);
      const x = e.x + Math.cos(a) * CRYSTALS.away;
      const y = e.y + Math.sin(a) * CRYSTALS.away;
      if (!onScreen(game, x, y, 34) || Math.abs(y - game.camY) > game.height / 2 - clear) continue;
      if (spots.every((s) => Math.hypot(s.x - x, s.y - y) > apart)) spots.push({ x, y });
    }
    if (spots.length > 1) break;
  }
  // Make room by giving up the farthest ordinary crystals
  const p = game.player;
  const away = (pr) => Math.hypot(pr.x - p.x, pr.y - p.y);
  while (game.mapProps.length + spots.length > 10) {
    const plain = game.mapProps.filter((pr) => !pr.boss);
    if (!plain.length) { spots.length = 10 - game.mapProps.length; break; }
    const far = plain.reduce((a, b) => (away(b) > away(a) ? b : a));
    game.mapProps.splice(game.mapProps.indexOf(far), 1);
  }
  for (const { x, y } of spots) {
    game.mapProps.push({
      kind: 'growing', touchOnly: true, boss: e, age: 0,
      x, y, hp: 1, radius: 20, cooldown: 0, hitFlash: 0, seed: Math.random() * 10,
    });
  }
}

/** Once a frame. Never remove them in `killed`: weapons may be walking through the prop list then */
export function updateCrystals(game, dt) {
  const p = game.player;
  if (game.mapProps.some((pr) => pr.boss && pr.boss.own.mode !== 'plated')) {
    game.mapProps = game.mapProps.filter((pr) => {
      if (!pr.boss || pr.boss.own.mode === 'plated') return true;
      game.effects.ring(pr.x, pr.y, 30, EDGE, 0.3, 4);
      return false;
    });
  }
  for (const pr of game.mapProps) {
    if (!pr.boss) continue;
    pr.age += dt;
    if (pr.age < CRYSTALS.grow) continue;
    pr.kind = 'crystal'; // full-grown: drawn and broken like any frost crystal
    if (Math.hypot(pr.x - p.x, pr.y - p.y) >= pr.radius + p.radius) continue;
    game.mapProps.splice(game.mapProps.indexOf(pr), 1);
    shatterPlating(game, pr.boss);
    game._breakMapProp(pr);
    return;
  }
}

/** Weapons hardly scratch the plating */
export const platedDamage = (e, damage) => (e.own.mode === 'plated' ? damage * PLATING.takes : damage);

function shatterPlating(game, e) {
  const own = e.own;
  calmColossus(game, e);
  own.mode = 'stunned';
  own.timer = STUN;
  own.shed = 0;
  game._burstParticles(e.x, e.y, 22, 130, 6, 0.6, ['#ffffff', FROST, '#8cc6ee']);
  game.effects.blast(e.x, e.y, e.radius * 2.2, '#a5d8ff', 0.35);
  game._freezeFrame(0.08);
  sound.playExplosion(true);
}

export function line(ctx, pts, s = 1) {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x * s, y * s);
  ctx.stroke();
}

export function poly(ctx, pts, s = 1) {
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x * s, y * s);
  ctx.closePath();
}

/** The red core every foe of this map carries */
export function paintHeart(ctx, x, y, r, glow) {
  drawGlow(ctx, x, y, r + glow, CORE);
  ctx.fillStyle = CORE;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = HOT;
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.42, 0, TAU); ctx.fill();
}

// ==================== WARNINGS ====================
/** Runs `draw` with the x axis along each spike lane */
function alongLanes(ctx, e, draw) {
  for (let i = 0; i < SLAM.lanes; i++) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(laneAngle(e.own, i));
    draw();
    ctx.restore();
  }
}

export function drawColossusFloor(ctx, e) {
  const { mode, timer } = e.own;
  if (mode !== 'raise' && mode !== 'slam') return;
  const { from, to, half } = SLAM;
  // The darker part reaches the end exactly when the fists come down
  const full = mode === 'slam' ? to : from + (to - from) * (1 - timer / SLAM.warn);
  alongLanes(ctx, e, () => {
    ctx.fillStyle = 'rgba(255, 35, 72, 0.2)';
    ctx.fillRect(from, -half, to - from, half * 2);
    ctx.fillStyle = 'rgba(255, 35, 72, 0.3)';
    ctx.fillRect(from, -half, full - from, half * 2);
  });
}

export function drawColossusOver(ctx, e, time) {
  const { mode, timer, shed } = e.own;
  if (mode === 'raise' || mode === 'slam') {
    drawLaneEdges(ctx, e, mode === 'slam' || timer < SLAM.warn * 0.2);
    if (mode === 'slam') drawSpikes(ctx, e, Math.min(1, timer / 0.12));
  }
  if (shed < 0.6) drawFallingIce(ctx, e, shed / 0.6);
  if (mode === 'stunned') drawDizzy(ctx, e, time);
}

function drawLaneEdges(ctx, e, now) {
  const { from, to, half } = SLAM;
  alongLanes(ctx, e, () => {
    ctx.strokeStyle = now ? '#ffffff' : DANGER;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(from, -half, to - from, half * 2);
    if (e.own.mode === 'slam') return;
    // Arrows say which way it runs
    ctx.strokeStyle = 'rgba(255, 214, 224, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let d = from + 30; d < to - 10; d += 62) {
      ctx.moveTo(d, -9); ctx.lineTo(d + 10, 0); ctx.lineTo(d, 9);
    }
    ctx.stroke();
  });
}

/** Upright spikes behind the running front, red at the edge so nobody takes them for crystals. up: 0..1 */
function drawSpikes(ctx, e, up) {
  const front = spikeFront(e.own);
  const spikes = [];
  for (let i = 0; i < SLAM.lanes; i++) {
    const c = Math.cos(laneAngle(e.own, i));
    const s = Math.sin(laneAngle(e.own, i));
    for (let d = SLAM.from + 14, n = 0; d < front; d += 24, n++) {
      const aside = [-11, 9, -2][n % 3];
      spikes.push({
        x: e.x + c * d - s * aside,
        y: e.y + s * d + c * aside,
        lean: c * 9,
        h: (n % 3 === 2 ? 40 : 31) * Math.min(1, (front - d) / 22 + 0.35) * up,
      });
    }
  }
  spikes.sort((a, b) => a.y - b.y);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ff5c7c';
  ctx.lineWidth = 1.8;
  for (const { x, y, lean, h } of spikes) {
    ctx.fillStyle = '#e9f7ff';
    ctx.beginPath(); ctx.moveTo(x - 8, y + 5); ctx.lineTo(x + lean, y - h); ctx.lineTo(x + 8, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8cc6ee';
    ctx.beginPath(); ctx.moveTo(x + 1, y + 4); ctx.lineTo(x + lean, y - h + 2); ctx.lineTo(x + 7, y + 4); ctx.closePath(); ctx.fill();
  }
}

/** Plating coming off. k: 0..1 */
function drawFallingIce(ctx, e, k) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.globalAlpha = 1 - k * 0.8;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2;
    const d = e.radius * (1.15 + k * 0.9 + (i % 3) * 0.16);
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(a + i);
    ctx.fillStyle = i % 2 ? '#8cc6ee' : FROST;
    poly(ctx, [[-1, 0.4], [-0.2, -0.8], [1, -0.2], [0.4, 0.8]], e.radius * (0.15 + (i % 4) * 0.05));
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Stars circling its head; they go out one by one as the stun ends */
function drawDizzy(ctx, e, time) {
  const left = Math.ceil((e.own.timer / STUN) * 5);
  const star = cachedSprite('dizzyStar', 14, (c) => {
    c.fillStyle = '#ffd166';
    c.strokeStyle = '#3a2210';
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      c.lineTo(Math.cos(a) * (i % 2 ? 4.6 : 11), Math.sin(a) * (i % 2 ? 4.6 : 11));
    }
    c.closePath(); c.fill(); c.stroke();
  });
  for (let i = 0; i < left; i++) {
    const a = time * 4 + (i / 5) * TAU;
    stamp(ctx, star, e.x + Math.cos(a) * e.radius * 0.95, e.y - e.radius * 1.3 + Math.sin(a) * e.radius * 0.26);
  }
}

const GROW_STEPS = 8;

/** A young crystal pushes out of the ground while the ring round it closes */
function drawGrowing(ctx, pr) {
  const step = Math.min(GROW_STEPS, 1 + Math.floor((pr.age / CRYSTALS.grow) * GROW_STEPS));
  stamp(ctx, cachedSprite(`growing|${step}`, 38, (c) => {
    const k = step / GROW_STEPS;
    drawGlow(c, 0, 0, 36, '#74c0fc');
    c.fillStyle = 'rgba(116, 192, 252, 0.55)';
    c.strokeStyle = '#e7f5ff';
    c.lineWidth = 2;
    c.lineJoin = 'round';
    poly(c, [[0, 18 - 40 * k], [15 * k, 18 - 21 * k], [9, 18], [-9, 18], [-15 * k, 18 - 21 * k]]);
    c.fill(); c.stroke();
    c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
  }), pr.x, pr.y);
}

/** White corner marks: walk into this one. Drawn over the crowd, which would hide the crystal */
export function drawMarkedCrystal(ctx, pr, time) {
  if (pr.age < CRYSTALS.grow) { drawGrowing(ctx, pr); return; }
  drawMapProp(ctx, pr, time);
  const push = Math.round(Math.sin(time * 7) * 3);
  stamp(ctx, cachedSprite(`crystalCue|${push}`, 42, (c) => {
    const s = 33 + push;
    c.lineCap = c.lineJoin = 'round';
    for (const [w, color] of [[7, '#0c1730'], [3.6, '#ffffff']]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      for (const a of [-1, 1]) for (const b of [-1, 1]) line(c, [[a * s, b * (s - 12)], [a * s, b * s], [a * (s - 12), b * s]]);
    }
  }), pr.x, pr.y);
}

// ==================== PICTURES ====================
const ICE = ['#1d3355', '#33608f', '#8cc6ee'];
const FISTS = { walk: [1.2, 0.52], raise: [0.92, -1.28], slam: [1.34, 0.86], stunned: [1.16, 0.96] };
const SINK = { walk: 0, raise: -0.05, slam: 0.12, plated: 0.06, stunned: 0.16 };

const mirror = (pts, s) => pts.map(([x, y]) => [x * s, y]);

function plate(ctx, pts, r, tone, flash, width = 2.6) {
  ctx.fillStyle = flash ? '#ffffff' : ICE[tone];
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = width;
  poly(ctx, pts, r); ctx.fill(); ctx.stroke();
}

/** Without `own` (the pieces of the dead boss) it just stands */
export function paintColossus(ctx, e, time, flash) {
  const r = e.radius;
  const mode = e.own?.mode ?? 'walk';
  const step = Math.sin(e.own?.walk ?? 0);
  ctx.save();
  ctx.lineJoin = 'round';

  for (const s of [-1, 1]) {
    const lift = Math.max(0, step * s) * 0.14;
    plate(ctx, mirror([[0.14, 0.46], [0.58, 0.42], [0.74, 1.0 - lift], [0.6, 1.14 - lift], [0.14, 1.12 - lift]], s), r, 0, flash);
    if (flash) continue;
    ctx.fillStyle = ICE[1];
    poly(ctx, mirror([[0.24, 0.62], [0.52, 0.58], [0.6, 0.94 - lift], [0.24, 0.94 - lift]], s), r); ctx.fill();
  }

  ctx.translate(0, SINK[mode] * r);
  ctx.rotate(step * 0.035 + (mode === 'stunned' ? Math.sin(time * 5) * 0.06 : 0));
  if (mode === 'plated') {
    stamp(ctx, cachedSprite(`plating|${r}|${flash}`, r * 1.62, (c) => paintPlating(c, r, flash)), 0, 0);
    if (!flash) drawGlow(ctx, 0, 0.02 * r, r * (0.27 + Math.sin(time * 4) * 0.03), CORE);
  } else {
    paintBody(ctx, r, time, flash, mode, FISTS[mode]);
  }
  ctx.restore();
}

function paintBody(ctx, r, time, flash, mode, fist) {
  const arms = () => { for (const s of [-1, 1]) paintArm(ctx, r, s, fist, flash); };
  if (mode === 'raise') arms(); // raised fists go behind the head

  // Trunk, then the head low between the shoulders: no face, only a pale slit
  plate(ctx, [[-0.82, -0.6], [0.82, -0.6], [0.66, 0.2], [0.42, 0.62], [-0.42, 0.62], [-0.66, 0.2]], r, 0, flash, 3);
  plate(ctx, [[-0.26, -0.58], [-0.3, -0.86], [0, -1.06], [0.3, -0.86], [0.26, -0.58]], r, 1, flash);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  line(ctx, [[-0.14, -0.78], [0.14, -0.78]], r);
  if (!flash) {
    ctx.fillStyle = '#0b1122';
    poly(ctx, [[-0.42, -0.3], [0, -0.48], [0.42, -0.3], [0.34, 0.26], [0, 0.44], [-0.34, 0.26]], r); ctx.fill();
    // Ribs of ice closing on the core
    ctx.fillStyle = ICE[2];
    for (const s of [-1, 1]) {
      poly(ctx, mirror([[0.68, -0.24], [0.36, -0.12], [0.62, -0.02]], s), r); ctx.fill();
      poly(ctx, mirror([[0.62, 0.12], [0.3, 0.16], [0.5, 0.32]], s), r); ctx.fill();
    }
  }
  const open = mode === 'stunned';
  paintHeart(ctx, 0, -0.02 * r, r * (open ? 0.3 : 0.24) * (1 + Math.sin(time * 6) * 0.05), r * (open ? 0.62 : 0.44));

  // Tall broken slabs on the shoulders give the outline its peaks
  for (const s of [-1, 1]) {
    plate(ctx, mirror([[0.6, -0.56], [0.72, -1.12], [0.94, -0.78], [1.2, -0.94], [1.24, -0.36], [1.0, -0.08], [0.66, -0.2]], s), r, 1, flash, 3);
    if (flash) continue;
    ctx.fillStyle = ICE[2];
    poly(ctx, mirror([[0.68, -0.52], [0.74, -0.96], [0.92, -0.66], [0.82, -0.36]], s), r); ctx.fill();
  }
  if (mode !== 'raise') arms();
}

function paintArm(ctx, r, s, [fx, fy], flash) {
  const sx = 1;
  const sy = -0.42;
  const d = Math.hypot(fx - sx, fy - sy);
  const nx = (-(fy - sy) / d) * 0.2;
  const ny = ((fx - sx) / d) * 0.2;
  plate(ctx, mirror([[sx + nx, sy + ny], [fx + nx, fy + ny], [fx - nx, fy - ny], [sx - nx, sy - ny]], s), r, 0, flash);
  const at = (pts) => pts.map(([x, y]) => [(fx + x) * s, fy + y]);
  plate(ctx, at([[-0.36, -0.2], [-0.12, -0.38], [0.26, -0.34], [0.42, -0.06], [0.34, 0.28], [0, 0.4], [-0.32, 0.26]]), r, 1, flash, 3);
  if (flash) return;
  ctx.fillStyle = ICE[2];
  poly(ctx, at([[-0.28, -0.16], [-0.1, -0.3], [0.2, -0.27], [0.06, -0.04]]), r); ctx.fill();
  ctx.strokeStyle = BODY;
  ctx.lineWidth = 2;
  line(ctx, at([[-0.12, 0.32], [-0.08, 0.08]]), r);
  line(ctx, at([[0.12, 0.32], [0.14, 0.08]]), r);
}

const HULL = [
  [-0.98, -1.5], [-0.62, -1.02], [-0.24, -1.12], [0, -1.42], [0.26, -1.12], [0.66, -1.02], [1.06, -1.44],
  [1.2, -0.92], [1.5, -0.62], [1.36, 0.06], [1.5, 0.3], [1.12, 0.68], [0.6, 0.8], [0, 0.74],
  [-0.58, 0.82], [-1.14, 0.66], [-1.46, 0.24], [-1.34, 0], [-1.48, -0.66], [-1.16, -0.96],
];
const HULL_SHADE = [
  [[-0.98, -1.5], [-0.62, -1.02], [-0.8, -0.42], [-1.02, -0.72]], [[1.06, -1.44], [1.2, -0.92], [1.36, 0.06], [0.98, -0.5]],
  [[0, -1.42], [0.26, -1.12], [0.3, -0.7], [0, -0.52]], [[-1.34, 0], [-1.46, 0.24], [-1.14, 0.66], [-0.9, 0.3]],
];
const GATE = [[0.05, -0.56], [0.34, -0.74], [0.68, -0.5], [0.74, 0.16], [0.56, 0.6], [0.05, 0.66], [0.1, 0.3], [0.04, 0.04], [0.11, -0.26]];

/** Hunched behind shut forearms: still a golem, but closed */
function paintPlating(ctx, r, flash) {
  const g = ctx.createLinearGradient(-r * 0.6, -r * 1.4, r * 0.5, r);
  g.addColorStop(0, flash ? '#ffffff' : '#e6f6ff');
  g.addColorStop(0.4, flash ? '#ffffff' : '#86c0ec');
  g.addColorStop(1, flash ? '#ffffff' : '#2f6399');
  ctx.lineJoin = 'round';
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  poly(ctx, HULL, r); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(26, 58, 102, 0.5)';
  for (const side of HULL_SHADE) { poly(ctx, side, r); ctx.fill(); }
  // The forearms close like a gate, and only a thin seam of the core still shows
  drawGlow(ctx, 0, 0.02 * r, r * 0.42, CORE);
  for (const s of [-1, 1]) {
    ctx.fillStyle = flash ? '#ffffff' : (s < 0 ? '#a9d8f8' : '#6aa8da');
    ctx.lineWidth = 3;
    poly(ctx, mirror(GATE, s), r); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(26, 58, 102, 0.4)';
    poly(ctx, mirror([[0.68, -0.5], [0.74, 0.16], [0.56, 0.6], [0.42, 0.1]], s), r); ctx.fill();
  }
}
