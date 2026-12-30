// ============================================================
// DORO SURVIVORS 2.0 — Chatterbox, the boss of Ark Neon District
// ============================================================

import { claimFloor, holdFloor, releaseFloor, onScreen, hurtByHazard, distToSegment } from './cast-tools.js';
import { drawPolygon, drawGlow } from './sprites.js';
import { sound } from './audio.js';

const TAU = Math.PI * 2;

// The way through each ring is `gap` wide at any distance, so standing close to it is no trap
const RINGS = {
  warn: 0.7, every: 0.8, speed: 180, from: 64, to: 540, fade: 70, gap: 124, grace: 9, half: 13, shift: 85, near: 430, damage: 0.7,
};
const LASERS = { warn: 1, fire: 0.35, half: 24, apart: 150, reach: 330, aside: 22, damage: 0.9 };
const REST = { rings: 1, lasers: 1.6 };
const RAGE = 0.5; // below this share of health: three rings, and sometimes three lanes

export const bossTypes = {
  chatterbox: {
    name: { zh: '暴君級萊徹・囂嘈魔機', en: 'TYRANT: CHATTERBOX' },
    hp: 4100, speed: 92, damage: 28, radius: 48, xp: 220, mass: 35, isBoss: true,
  },
};

export function createChatterboxState() {
  return {
    mode: 'walk', // walk | sing | laser
    next: 'sing',
    timer: 1.6, // time left in this mode, or before the next attack
    doors: [], // directions of the gaps in the rings still to come
    rings: [], // { x, y, r, angle }
    lanes: [], // { x, y, c, s }: middle and direction
  };
}

const isAttacking = ({ own }) => own.mode !== 'walk' || own.rings.length > 0;

/** Its attack ends early, and the floor is free again if it was the one holding it */
export function calmChatterbox(game, e) {
  if (isAttacking(e)) releaseFloor(game);
  Object.assign(e.own, { mode: 'walk', timer: REST.lasers, doors: [], rings: [], lanes: [] });
}

export function moveChatterbox(game, e, dt, { dx, dy, dist, slowMult }) {
  const own = e.own;
  own.timer -= dt;
  e.vx = 0;
  e.vy = 0;
  if (own.mode === 'walk') {
    e.vx = (dx / dist) * e.speed * slowMult;
    e.vy = (dy / dist) * e.speed * slowMult;
    if (own.timer <= 0 && onScreen(game, e.x, e.y, e.radius * 0.5)) startAttack(game, e, Math.atan2(dy, dx), dist);
  } else if (own.timer <= 0) {
    if (own.mode === 'laser') endAttack(own, 'sing', REST.lasers);
    else if (own.doors.length > 0) sendRing(e);
    else endAttack(own, 'laser', REST.rings);
  }
}

function endAttack(own, next, rest) {
  own.mode = 'walk';
  own.next = next;
  own.timer = rest;
  own.lanes = [];
}

function startAttack(game, e, toPlayer, dist) {
  const own = e.own;
  const mode = dist > RINGS.near ? 'laser' : own.next;
  if (!claimFloor(game, RINGS.warn, e)) return;
  const rage = e.hp < e.maxHp * RAGE;
  own.mode = mode;
  e.vx = 0;
  e.vy = 0;
  if (mode === 'sing') {
    own.timer = RINGS.warn;
    // Each gap opens to one side of the last, near enough to walk there in time
    const shift = Math.min(0.32, RINGS.shift / dist);
    let angle = toPlayer + (Math.random() - 0.5) * shift;
    own.doors = [];
    for (let i = 0; i < (rage ? 3 : 2); i++) {
      own.doors.push(angle);
      angle += Math.random() < 0.5 ? -shift : shift;
    }
    sound.playTone(180, 0.6, 'square', 0.06, 360);
  } else {
    own.timer = LASERS.warn + LASERS.fire;
    own.lanes = placeLanes(game.player, rage && Math.random() < 0.6);
    own.fired = false;
    sound.playBossWarning();
  }
}

function sendRing(e) {
  const own = e.own;
  own.rings.push({ x: e.x, y: e.y, r: RINGS.from, angle: own.doors.shift() });
  own.timer += RINGS.every;
  sound.playTone(150, 0.35, 'square', 0.09, 70);
  sound.playTone(620, 0.2, 'triangle', 0.06, 240);
}

/** Two lanes that cross near Doro, or three side by side: there is free floor beside every one */
function placeLanes(p, three) {
  const angle = Math.random() * Math.PI;
  const lane = (a, off) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: p.x - s * off, y: p.y + c * off, c, s };
  };
  const off = () => (Math.random() - 0.5) * 2 * LASERS.aside;
  if (!three) return [lane(angle, off()), lane(angle + Math.PI / 2 + (Math.random() - 0.5) * 0.5, off())];
  const middle = off();
  return [-1, 0, 1].map((i) => lane(angle, middle + i * LASERS.apart));
}

/** Once a frame, also while it is frozen: what already left the stage goes on */
export function updateStage(game, e, dt) {
  const own = e.own;
  if (isAttacking(e)) holdFloor(game);
  const p = game.player;
  for (const ring of own.rings) {
    ring.r += RINGS.speed * dt;
    if (ring.r < RINGS.to - RINGS.fade / 2 && ringHits(ring, p.x, p.y)) hurtByHazard(game, e.damage * RINGS.damage);
  }
  if (own.rings.length > 0) own.rings = own.rings.filter((ring) => ring.r < RINGS.to);

  if (own.mode !== 'laser' || own.timer > LASERS.fire) return;
  if (!own.fired) {
    own.fired = true;
    game.shake = Math.max(game.shake, 7);
    sound.playLaser();
    sound.playExplosion(false);
  }
  const { reach, half, damage } = LASERS;
  if (own.lanes.some(({ x, y, c, s }) => distToSegment(p.x, p.y, x - c * reach, y - s * reach, x + c * reach, y + s * reach) < half)) {
    hurtByHazard(game, e.damage * damage);
  }
}

function ringHits(ring, x, y) {
  const dx = x - ring.x;
  const dy = y - ring.y;
  if (Math.abs(Math.hypot(dx, dy) - ring.r) > RINGS.half) return false;
  const c = Math.cos(ring.angle);
  const s = Math.sin(ring.angle);
  const inGap = dx * c + dy * s > 0 && Math.abs(dy * c - dx * s) < RINGS.gap / 2 - RINGS.grace;
  return !inGap;
}

// ==================== WARNINGS ====================
/** Runs `draw` at x, y with the x axis along `angle` */
function turned(ctx, x, y, angle, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}

export function drawStageFloor(ctx, e) {
  const own = e.own;
  if (own.doors.length > 0) {
    // Pale, not red: this is the way through
    turned(ctx, e.x, e.y, own.doors[0], () => {
      ctx.fillStyle = 'rgba(150, 255, 235, 0.2)';
      ctx.fillRect(RINGS.from, -RINGS.gap / 2, RINGS.to - RINGS.from, RINGS.gap);
    });
  }
  if (own.timer <= LASERS.fire) return;
  const { half, reach } = LASERS;
  for (const lane of own.lanes) {
    turned(ctx, lane.x, lane.y, Math.atan2(lane.s, lane.c), () => {
      ctx.fillStyle = 'rgba(255, 23, 68, 0.17)';
      ctx.fillRect(-reach, -half, reach * 2, half * 2);
      // Closes from both edges as the shot comes near
      const band = half * laserCharge(own);
      ctx.fillStyle = 'rgba(255, 23, 68, 0.32)';
      ctx.fillRect(-reach, -half, reach * 2, band);
      ctx.fillRect(-reach, half - band, reach * 2, band);
    });
  }
}

const laserCharge = (own) => Math.min(1, 1 - (own.timer - LASERS.fire) / LASERS.warn);

export function drawStageOver(ctx, e, time) {
  const own = e.own;
  if (own.doors.length > 0) turned(ctx, e.x, e.y, own.doors[0], () => drawDoor(ctx, time));
  for (const ring of own.rings) turned(ctx, ring.x, ring.y, ring.angle, () => drawRing(ctx, ring.r, time));
  for (const lane of own.lanes) {
    turned(ctx, lane.x, lane.y, Math.atan2(lane.s, lane.c), () => {
      if (own.timer > LASERS.fire) drawLaserEdge(ctx, laserCharge(own));
      else drawBeam(ctx, own.timer / LASERS.fire);
      drawLamps(ctx, own.timer <= LASERS.fire);
    });
  }
}

function drawDoor(ctx, time) {
  const { from, to, gap } = RINGS;
  ctx.strokeStyle = 'rgba(170, 255, 238, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 60;
  ctx.beginPath();
  for (const y of [-gap / 2, gap / 2]) { ctx.moveTo(from, y); ctx.lineTo(to, y); }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRing(ctx, r, time) {
  const open = Math.asin(Math.min(1, RINGS.gap / 2 / r));
  const span = TAU - open * 2;
  const alpha = Math.min(1, (RINGS.to - r) / RINGS.fade);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(255, 10, 84, ${0.28 * alpha})`;
  ctx.lineWidth = 20;
  ctx.beginPath(); ctx.arc(0, 0, r, open, -open); ctx.stroke();

  // One zigzag that shivers like a loudspeaker
  const steps = Math.ceil((span * r) / 13);
  const swing = 2.5 + Math.sin(time * 40) * 2.5;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = open + (i / steps) * span;
    const at = r + (i % 2 ? swing : -swing);
    ctx.lineTo(Math.cos(a) * at, Math.sin(a) * at);
  }
  ctx.strokeStyle = `rgba(255, 10, 84, ${0.9 * alpha})`;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Posts: the ring clearly ends here
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    const c = Math.cos(open);
    const n = Math.sin(open) * s;
    ctx.moveTo(c * (r - 14), n * (r - 14));
    ctx.lineTo(c * (r + 13), n * (r + 13));
  }
  ctx.stroke();
}

function drawLaserEdge(ctx, k) {
  const { half, reach } = LASERS;
  ctx.strokeStyle = k > 0.8 ? '#ffffff' : 'rgba(255, 90, 110, 0.95)';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-reach, -half, reach * 2, half * 2);
  ctx.strokeStyle = 'rgba(255, 224, 230, 0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-reach, 0); ctx.lineTo(reach, 0); ctx.stroke();
}

/** left: 1 when it fires, 0 when it goes out */
function drawBeam(ctx, left) {
  const { half, reach } = LASERS;
  const wide = half * Math.min(1, left / 0.3);
  for (const [w, color] of [[1.2, 'rgba(255, 10, 84, 0.4)'], [0.95, 'rgba(255, 10, 84, 0.85)'], [0.55, '#ffd6e0'], [0.28, '#ffffff']]) {
    ctx.fillStyle = color;
    ctx.fillRect(-reach, -wide * w, reach * 2, wide * w * 2);
  }
}

function drawLamps(ctx, fired) {
  const { half, reach } = LASERS;
  for (const x of [-reach, reach]) {
    if (fired) drawGlow(ctx, x, 0, half * 2, '#ff0a54');
    ctx.fillStyle = '#250e23';
    ctx.strokeStyle = '#ff0054';
    ctx.lineWidth = 3;
    drawPolygon(ctx, x, 0, half * 0.85, 4, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, 0, half * (fired ? 0.4 : 0.22), 0, TAU); ctx.fill();
  }
}

// ==================== PICTURE ====================
const DECKS = [[1.12, 1.62, 0.36, '#7a1746'], [0.93, 1.34, 0.3, '#ff0054']]; // y, half width, height, edge
const AERIALS = [[-0.3, 1.12], [0, 1.32], [0.3, 1.12]];
const BARS = 9;

/** Without `own` (the pieces of the dead boss) it stands silent */
export function paintChatterbox(ctx, e, time, flash) {
  const r = e.radius;
  const mode = e.own?.mode ?? 'walk';
  const beat = mode === 'sing' ? 0.5 + 0.5 * Math.sin(time * 14) : 0.2;
  const dark = flash ? '#ffffff' : '#250e23';
  ctx.save();
  ctx.translate(0, Math.sin(time * 2.4) * 2.5);
  ctx.lineJoin = 'round';

  // Hovering stage with a row of lamps
  for (const [y, w, h, edge] of DECKS) {
    ctx.fillStyle = flash ? '#ffffff' : '#160a1c';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * w, r * y); ctx.lineTo(-r * w * 0.84, r * (y - h * 0.62)); ctx.lineTo(r * w * 0.84, r * (y - h * 0.62));
    ctx.lineTo(r * w, r * y); ctx.lineTo(r * w * 0.88, r * (y + h * 0.6)); ctx.lineTo(-r * w * 0.88, r * (y + h * 0.6));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = (i + 3 + Math.floor(time * 6)) % 2 === 0 ? '#ffd6e0' : '#8d2547';
    ctx.beginPath(); ctx.arc(i * r * 0.38, r * 1.2, r * 0.055, 0, TAU); ctx.fill();
  }

  for (const s of [-1, 1]) paintHorn(ctx, r, s, beat, dark, flash);

  for (const [x, h] of AERIALS) {
    ctx.strokeStyle = '#ff0054';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r * x, -r * 0.7); ctx.lineTo(r * x * 1.35, -r * h); ctx.stroke();
    if (mode === 'laser') drawGlow(ctx, r * x * 1.35, -r * h, r * 0.3, '#ff0a54');
    ctx.fillStyle = mode === 'laser' ? '#ffffff' : '#ff5c8a';
    ctx.beginPath(); ctx.arc(r * x * 1.35, -r * h, r * 0.065, 0, TAU); ctx.fill();
  }

  // Hexagon cabinet
  ctx.fillStyle = dark;
  ctx.strokeStyle = '#ff0054';
  ctx.lineWidth = 3.5;
  drawPolygon(ctx, 0, 0, r * 0.9, 6, 0); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7a1746';
  ctx.lineWidth = 2;
  drawPolygon(ctx, 0, 0, r * 0.76, 6, 0); ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = '#ff5c8a';
  ctx.beginPath(); ctx.arc(0, r * 0.47, r * (0.17 + beat * 0.03), 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, r * 0.47, r * 0.07, 0, TAU); ctx.fill();

  // Its mouth is a level meter
  if (!flash) drawGlow(ctx, 0, -r * 0.18, r * 0.85, '#ff0054');
  ctx.fillStyle = '#ffbe0b';
  const w = (r * 1.08) / BARS;
  for (let i = 0; i < BARS; i++) {
    const level = mode === 'walk' ? 0.12 : 0.14 + 0.24 * Math.abs(Math.sin(time * 9 + i * 1.9));
    ctx.fillRect(-r * 0.54 + i * w, -r * (0.18 + level), w * 0.7, r * level * 2);
  }
  ctx.restore();
}

/** Loudspeaker on one side */
function paintHorn(ctx, r, s, beat, dark, flash) {
  ctx.fillStyle = dark;
  ctx.strokeStyle = '#ff0054';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(s * r * 0.4, -r * 0.2); ctx.lineTo(s * r * 1.5, -r * 0.78);
  ctx.lineTo(s * r * 1.34, r * 0.56); ctx.lineTo(s * r * 0.4, r * 0.28);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(s * r * 1.4, -r * 0.1);
  ctx.rotate(s * 0.12);
  ctx.fillStyle = flash ? '#ffffff' : '#12060f';
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.25, r * 0.7, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = '#ff5c8a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(s * r * 0.02, 0, r * (0.13 + beat * 0.04), r * (0.42 + beat * 0.08), 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(s * r * 0.04, 0, r * 0.06, r * 0.17, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
