// ============================================================
// DORO SURVIVORS 2.0 — Rampant Blossom, the boss of Eden Sakura Plaza
// ============================================================

import { claimFloor, releaseFloor, onScreen, hurtByHazard, distToSegment } from './cast-tools.js';
import { drawGlow } from './sprites.js';
import { sound } from './audio.js';

const TAU = Math.PI * 2;
export const COLORS = {
  body: '#27142f', pink: '#ff5c9a', core: '#ff1e6e', hot: '#ffe9f1', stem: '#58c98a', leaf: '#1d3b31',
  heal: '#c4ff4d', // yellower than the green gem, and never used for danger
  danger: '#ff2348', // solid edge with teeth: this will hurt you
};
const { body: BODY, pink: PINK, core: CORE, hot: HOT, stem: STEM, leaf: LEAF, heal: HEAL, danger: DANGER } = COLORS;

// Petal fan: groups of petals with wide openings between them, turning a little each volley
const FAN = { warn: 0.85, groups: 4, petals: 4, spread: 0.6, volleys: 5, every: 0.42, turn: 0.17, speed: 205, damage: 0.65 };
// Root lines start clear of her body, so the space beside her is always safe
const ROOTS = { warn: 1.05, strike: 0.4, lines: 3, apart: 0.7, from: 122, to: 450, half: 22 };
const REST = { fan: 0.5, roots: 2.2 };
const PODS = { below: 0.5, every: 8, count: 2, max: 4, hatch: 4.5, buds: 2, flight: 0.5, reach: 135 };

export const bossTypes = {
  blossom: {
    name: { zh: '暴君級萊徹・狂花', en: 'TYRANT: RAMPANT BLOSSOM' },
    hp: 4100, speed: 80, damage: 28, radius: 48, xp: 220, mass: 35, isBoss: true,
  },
  pod: { hp: 46, speed: 0, damage: 0, radius: 16, xp: 3, mass: 3, ownTravel: true, harmless: true },
};

export function createBlossomState() {
  return {
    mode: 'walk', // walk | aim | fan | roots
    next: 'fan',
    timer: 1.6, // time left in this mode, or before the next attack
    open: 0, // 0 closed, 1 in full bloom
    walk: 0,
    angle: 0, // first petal group, or middle root line
    spin: 1,
    volleys: 0,
    podTimer: 0.8,
    claim: 0, // floorBusyUntil of her own claim
  };
}

/** Her attack ends early, and the floor is free again unless another boss has it */
export function calmBlossom(game, e) {
  e.own.mode = 'walk';
  e.own.timer = REST.roots;
  if (game.floorBusyUntil === e.own.claim) releaseFloor(game);
}

export function moveBlossom(game, e, dt, { dx, dy, dist, slowMult, room }) {
  const own = e.own;
  own.timer -= dt;
  own.open = Math.max(0, Math.min(1, own.open + (own.mode === 'walk' ? -dt / 0.5 : dt / 0.35)));
  e.vx = 0;
  e.vy = 0;

  if (own.mode === 'walk') {
    const speed = e.speed * slowMult;
    e.vx = (dx / dist) * speed;
    e.vy = (dy / dist) * speed;
    own.walk = (own.walk + dt * slowMult * 7) % TAU;
    if (!onScreen(game, e.x, e.y, e.radius * 0.5)) return;
    if (e.hp < e.maxHp * PODS.below) {
      own.podTimer -= dt;
      if (own.podTimer <= 0) {
        own.podTimer = PODS.every;
        throwPods(game, e, room);
      }
    }
    if (own.timer <= 0) startAttack(game, e, Math.atan2(dy, dx), dist);
  } else if (own.mode === 'aim') {
    if (own.timer <= 0) {
      own.mode = 'fan';
      own.volleys = FAN.volleys;
    }
  } else if (own.mode === 'fan') {
    if (own.timer > 0) return;
    if (own.volleys > 0) {
      fireVolley(game, e);
      own.volleys -= 1;
      own.timer += FAN.every;
    } else {
      own.mode = 'walk';
      own.next = 'roots';
      own.timer = REST.fan;
    }
  } else {
    strikeRoots(game, e);
  }
}

function startAttack(game, e, toPlayer, dist) {
  const own = e.own;
  if (own.next === 'fan' || dist > ROOTS.to) {
    if (!claimFloor(game, FAN.warn + FAN.volleys * FAN.every, e)) return;
    own.mode = 'aim';
    own.timer = FAN.warn;
    own.spin = Math.random() < 0.5 ? -1 : 1;
    own.angle = toPlayer - FAN.spread / 2 + (Math.random() - 0.5) * 0.4;
  } else {
    // Roots only once every petal has flown past: two things to dodge at once is unfair
    if (game.enemyBullets.some((b) => b.petal !== undefined && onScreen(game, b.x, b.y))) return;
    if (!claimFloor(game, ROOTS.warn + ROOTS.strike, e)) return;
    own.mode = 'roots';
    own.timer = ROOTS.warn + ROOTS.strike;
    own.angle = toPlayer;
    own.struck = false;
    sound.playBossWarning();
  }
  own.claim = game.floorBusyUntil;
}

function fireVolley(game, e) {
  const own = e.own;
  for (let i = 0; i < FAN.groups * FAN.petals; i++) {
    const group = Math.floor(i / FAN.petals);
    const a = own.angle + (group / FAN.groups) * TAU + ((i % FAN.petals) / (FAN.petals - 1)) * FAN.spread;
    game._spawnEnemyBullet(e.x, e.y, Math.cos(a) * FAN.speed, Math.sin(a) * FAN.speed, e.damage * FAN.damage);
    game.enemyBullets[game.enemyBullets.length - 1].petal = a;
  }
  own.angle += FAN.turn * own.spin;
}

// ==================== ROOTS ====================
const rootAngle = (own, i) => own.angle + (i - (ROOTS.lines - 1) / 2) * ROOTS.apart;

function strikeRoots(game, e) {
  const own = e.own;
  if (own.timer > ROOTS.strike) return;
  if (!own.struck) {
    own.struck = true;
    game.shake = Math.max(game.shake, 9);
    sound.playExplosion(true);
  }
  if (own.timer <= 0) {
    own.mode = 'walk';
    own.next = 'fan';
    own.timer = REST.roots;
    return;
  }
  const p = game.player;
  for (let i = 0; i < ROOTS.lines; i++) {
    const c = Math.cos(rootAngle(own, i));
    const s = Math.sin(rootAngle(own, i));
    const d = distToSegment(p.x, p.y, e.x + c * ROOTS.from, e.y + s * ROOTS.from, e.x + c * ROOTS.to, e.y + s * ROOTS.to);
    if (d < ROOTS.half) hurtByHazard(game, e.damage);
  }
}

// ==================== SEED PODS ====================
function throwPods(game, e, room) {
  const alive = game.enemies.filter((o) => o.type === 'pod').length;
  const count = Math.min(PODS.count, PODS.max - alive, room);
  const base = Math.random() * TAU;
  for (let i = 0; i < count; i++) {
    game._spawnEnemyAt('pod', e.x, e.y);
    const a = base + (i / count) * TAU;
    Object.assign(game.enemies[game.enemies.length - 1].own, {
      from: e, age: 0, vx: (Math.cos(a) * PODS.reach) / PODS.flight, vy: (Math.sin(a) * PODS.reach) / PODS.flight,
    });
  }
}

export function movePod(game, e, dt, { room }) {
  const own = e.own;
  own.age += dt;
  const flying = own.age < PODS.flight;
  e.vx = flying ? own.vx : 0;
  e.vy = flying ? own.vy : 0;
  if (own.age < PODS.flight + PODS.hatch) return;
  game.enemies.splice(game.enemies.indexOf(e), 1);
  const buds = Math.min(PODS.buds, room + 1); // it leaves one place free itself
  for (let i = 0; i < buds; i++) game._spawnEnemyAt('bud', e.x + (i - (buds - 1) / 2) * 34, e.y);
  game.effects.ring(e.x, e.y, 44, PINK, 0.4, 5);
}

/** Not in `killed`: weapons are walking through the enemy list at that moment */
export function clearLostPods(game) {
  if (!game.enemies.some((e) => e.type === 'pod' && e.own.from.hp <= 0)) return;
  game.enemies = game.enemies.filter((e) => {
    if (e.type !== 'pod' || e.own.from.hp > 0) return true;
    game.effects.ring(e.x, e.y, 30, STEM, 0.3, 4);
    return false;
  });
}

// ==================== WARNINGS ====================
function fanPath(ctx, e, group) {
  const a = e.own.angle + (group / FAN.groups) * TAU;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.radius * 2.75, a - 0.06, a + FAN.spread + 0.06);
  ctx.arc(e.x, e.y, e.radius * 1.95, a + FAN.spread + 0.06, a - 0.06, true);
  ctx.closePath();
}

/** Runs `draw` with the x axis along each root line */
function alongRoots(ctx, e, draw) {
  for (let i = 0; i < ROOTS.lines; i++) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(rootAngle(e.own, i));
    draw();
    ctx.restore();
  }
}

/** How far the roots have dug towards the end of their lines, 0..1 */
const rootRun = (own) => Math.min(1, 1 - (own.timer - ROOTS.strike) / ROOTS.warn);

export function drawBlossomFloor(ctx, e) {
  const own = e.own;
  if (own.mode === 'aim') {
    ctx.fillStyle = 'rgba(255, 35, 72, 0.3)';
    for (let i = 0; i < FAN.groups; i++) { fanPath(ctx, e, i); ctx.fill(); }
  } else if (own.mode === 'roots') {
    const { from, to, half } = ROOTS;
    const head = from + (to - from) * rootRun(own);
    alongRoots(ctx, e, () => {
      ctx.fillStyle = 'rgba(255, 35, 72, 0.17)';
      ctx.fillRect(from, -half, to - from, half * 2);
      ctx.fillStyle = 'rgba(255, 35, 72, 0.3)';
      ctx.fillRect(from, -half, head - from, half * 2);
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(from, Math.sin(from * 0.075) * 6);
      for (let d = from + 8; d <= head; d += 8) ctx.lineTo(d, Math.sin(d * 0.075) * 6);
      for (const [w, color] of [[11, '#0d0716'], [6, STEM], [2.4, BODY]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    });
  }
}

export function drawBlossomOver(ctx, e) {
  const own = e.own;
  if (own.mode === 'aim') drawFanEdges(ctx, e);
  else if (own.mode === 'roots') {
    drawRootEdges(ctx, e);
    const up = ROOTS.strike - own.timer;
    if (up > 0) drawSpikes(ctx, e, Math.min(1, up / 0.08, own.timer / 0.12));
  }
}

function drawFanEdges(ctx, e) {
  const { angle, spin } = e.own;
  ctx.strokeStyle = DANGER;
  ctx.lineWidth = 2.6;
  for (let i = 0; i < FAN.groups; i++) {
    fanPath(ctx, e, i);
    ctx.stroke();
  }
  // Arrowheads show which way it turns
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < FAN.groups * 3; i++) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(angle + (Math.floor(i / 3) / FAN.groups) * TAU + FAN.spread * ((i % 3) + 0.5) / 3);
    ctx.translate(e.radius * 2.35, 0);
    ctx.scale(1, spin);
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-7, -4); ctx.lineTo(0, -1); ctx.lineTo(7, -4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawRootEdges(ctx, e) {
  const { from, to, half } = ROOTS;
  const run = rootRun(e.own);
  const head = from + (to - from) * run;
  const color = run > 0.8 ? '#ffffff' : DANGER;
  alongRoots(ctx, e, () => {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(from, -half, to - from, half * 2);
    ctx.beginPath();
    for (let d = from + 14; d < to - 6; d += 28) {
      for (const s of [-half, half]) {
        ctx.moveTo(d - 5, s);
        ctx.lineTo(d + 5, s);
        ctx.lineTo(d, s * 0.64);
      }
    }
    ctx.fill();
    if (run >= 1) return;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(head + 13, 0); ctx.lineTo(head - 4, -9); ctx.lineTo(head + 1, 0); ctx.lineTo(head - 4, 9); ctx.closePath(); ctx.fill();
  });
}

/** Spikes stand upright whichever way the line runs. up: 0..1 */
function drawSpikes(ctx, e, up) {
  ctx.lineJoin = 'round';
  for (let i = 0; i < ROOTS.lines; i++) {
    const c = Math.cos(rootAngle(e.own, i));
    const s = Math.sin(rootAngle(e.own, i));
    const count = Math.floor((ROOTS.to - ROOTS.from - 18) / 27);
    for (let k = 0; k < count; k++) {
      const n = s < 0 ? count - 1 - k : k; // far ones first
      const d = ROOTS.from + 14 + n * 27;
      const lean = n % 2 ? 8 : -8;
      const x = e.x + c * d - s * lean;
      const y = e.y + s * d + c * lean;
      const h = (38 + (n % 3) * 9) * up;
      ctx.fillStyle = BODY;
      ctx.strokeStyle = PINK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 3);
      ctx.quadraticCurveTo(x - 7, y - h * 0.6, x + lean, y - h);
      ctx.quadraticCurveTo(x + 6, y - h * 0.45, x + 9, y + 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = HOT;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x + lean * 0.35, y - h * 0.62); ctx.lineTo(x + lean * 0.9, y - h * 0.92); ctx.stroke();
    }
  }
}

// ==================== PICTURES ====================
/** A pointed petal from 0,0 along +x */
export function petalPath(ctx, len, wide) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.18, -wide * 1.1, len * 0.72, -wide * 1.05, len, 0);
  ctx.bezierCurveTo(len * 0.72, wide * 1.05, len * 0.18, wide * 1.1, 0, 0);
  ctx.closePath();
}

const lerp = (a, b, k) => a + (b - a) * k;

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

const PETALS = 9;
// -1..1 round the flower, so each side swings its own way; the upper petals come first
const PETAL_ORDER = Array.from({ length: PETALS }, (_, i) => (i > PETALS / 2 ? i - PETALS : i) / (PETALS / 2))
  .sort((a, b) => Math.abs(a) - Math.abs(b));
const BACK_PETALS = 5;
const LEGS = [[1.34, 0.06, 1.86, 0.78], [1.14, 0.52, 1.6, 1.2], [0.62, 0.8, 0.92, 1.46]]; // knee, then foot
const COLLAR = [[-0.62, 0.32], [-0.36, 0.1], [-0.18, 0.4], [0, 0.06], [0.18, 0.4], [0.36, 0.1], [0.62, 0.32], [0.4, 0.74], [-0.4, 0.74]];

/** Without `own` (the pieces of the dead boss) she is drawn open */
export function paintBlossom(ctx, e, time, flash) {
  const r = e.radius;
  const open = e.own?.open ?? 1;
  const rage = e.hp < e.maxHp * PODS.below;
  const line = flash ? '#ffffff' : (rage ? '#ff3b5c' : PINK);
  const dark = flash ? '#ffffff' : BODY;
  const stem = flash ? '#ffffff' : STEM;
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';

  // Six jointed root legs: knee up, claw down
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1;
    const n = i % 3;
    const [kneeX, kneeY, footX, footY] = LEGS[n];
    const lift = Math.max(0, Math.sin((e.own?.walk ?? 0) + n * 2.1 + (side > 0 ? Math.PI : 0))) * 0.13 * (1 - open);
    for (const [w, color] of [[0.23, stem], [0.145, dark]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = r * w;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.3, r * (0.42 + n * 0.08));
      ctx.lineTo(side * r * kneeX, r * (kneeY - lift * 1.4));
      ctx.lineTo(side * r * footX, r * (footY - lift));
      ctx.stroke();
    }
    dot(ctx, side * r * kneeX, r * (kneeY - lift * 1.4), r * 0.085, stem);
  }

  const cy = lerp(r * 0.34, -r * 0.08, open); // the head rises as it opens
  for (const off of PETAL_ORDER.slice(0, BACK_PETALS)) paintBossPetal(ctx, r, cy, off, open, line, dark, flash);
  if (open < 0.5 && !flash) drawGlow(ctx, 0, cy - r * 0.1, r * 0.72, CORE);
  for (const off of PETAL_ORDER.slice(BACK_PETALS)) paintBossPetal(ctx, r, cy, off, open, line, flash ? dark : '#341a3d', flash);
  if (open >= 0.5) paintCore(ctx, r, cy, time, dark, stem, flash);
  else paintCollar(ctx, r, stem, flash);
  ctx.restore();
}

/** Closed, all petals point up and overlap; open, they stand evenly round the core */
function paintBossPetal(ctx, r, cy, off, open, line, fill, flash) {
  const around = off * Math.PI - Math.PI / 2;
  const from = r * 0.24 * open;
  const len = r * lerp(1.42, 1.5, open) - from;
  const wide = r * lerp(0.46, 0.36, open);
  ctx.save();
  ctx.translate(Math.cos(around) * r * 0.42 * (1 - open), cy);
  ctx.rotate(lerp(-Math.PI / 2 + off * 0.62, around, open));
  ctx.translate(from, 0);
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  petalPath(ctx, len, wide);
  ctx.fill(); ctx.stroke();
  if (!flash) {
    // Plate seam and launch slot: a machine, not a plant
    ctx.strokeStyle = 'rgba(255, 92, 154, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(len * 0.62, -wide * 0.62); ctx.lineTo(len * 0.5, 0); ctx.lineTo(len * 0.62, wide * 0.62);
    ctx.stroke();
    if (open > 0.6) ctx.strokeStyle = HOT;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(len * 0.7, 0); ctx.lineTo(len * 0.84, 0); ctx.stroke();
  }
  ctx.restore();
}

function paintCore(ctx, r, cy, time, dark, stem, flash) {
  ctx.fillStyle = dark;
  ctx.strokeStyle = stem;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, cy, r * 0.48, 0, TAU); ctx.fill(); ctx.stroke();
  if (flash) return;
  const pulse = 1 + Math.sin(time * 6) * 0.05;
  drawGlow(ctx, 0, cy, r * 0.95 * pulse, CORE);
  dot(ctx, 0, cy, r * 0.3 * pulse, CORE);
  dot(ctx, 0, cy, r * 0.15, HOT);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + time * 0.6;
    dot(ctx, Math.cos(a) * r * 0.39, cy + Math.sin(a) * r * 0.39, r * 0.042, HEAL);
  }
}

/** Clamp that holds the closed petals */
function paintCollar(ctx, r, stem, flash) {
  ctx.fillStyle = flash ? '#ffffff' : LEAF;
  ctx.strokeStyle = stem;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const [x, y] of COLLAR) ctx.lineTo(x * r, y * r);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (flash) return;
  drawGlow(ctx, 0, r * 0.55, r * 0.26, CORE);
  dot(ctx, 0, r * 0.55, r * 0.075, HOT);
}

const HATCH_STEPS = 12;

export function podPose(e) {
  const k = Math.max(0, Math.min(1, ((e.own?.age ?? 0) - PODS.flight) / PODS.hatch));
  const step = Math.round(k * HATCH_STEPS);
  return [step, { hatch: step / HATCH_STEPS }];
}

/** The shell cracks while the outer arc runs out */
export function paintPod(ctx, r, flash, { hatch }) {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = flash ? '#ffffff' : STEM;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const a of [0.35, 1.1, 2.04, 2.8]) {
    ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.6);
    ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.02);
  }
  ctx.stroke();
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = flash ? '#ffffff' : PINK;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 0.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (flash) return;
  drawGlow(ctx, 0, 0, r * 0.95, CORE);
  ctx.strokeStyle = HOT;
  ctx.lineWidth = 1.4 + hatch * 1.6;
  ctx.beginPath();
  for (const [x, y] of [[-0.66, -0.06], [-0.34, 0.18], [-0.06, -0.2], [0.26, 0.16], [0.64, -0.1]]) ctx.lineTo(x * r, y * r);
  ctx.stroke();
  if (hatch >= 1) return;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.55, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - hatch)); ctx.stroke();
}

/** Petal shape behind the usual round bullet, which still shows exactly what hurts */
export function paintPetal(ctx, angle) {
  ctx.rotate(angle);
  ctx.translate(-15, 0);
  ctx.fillStyle = '#ff0a54';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  petalPath(ctx, 34, 10);
  ctx.fill(); ctx.stroke();
}
