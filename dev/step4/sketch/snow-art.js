// Concept art for the `snow` map: ice shell, skater, glacier colossus. Throwaway sketch.
// Every paint function draws around (0, 0) with radius r, like paintEnemy / drawBossSprite.
// Colour rule: ice blue = body and scenery, hot red core = enemy, red on the ground = danger.

import { getGlowSprite } from '/js/sprites.js';

const TAU = Math.PI * 2;
const BODY = '#131c33';
const LINE = '#bfe6ff';
const CORE = '#ff1e56';
const DANGER = '255, 34, 78';

function poly(ctx, pts, s = 1) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
  ctx.closePath();
}
function line(ctx, pts, s = 1) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
  ctx.stroke();
}
function glow(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(getGlowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function core(ctx, x, y, r, spread) {
  glow(ctx, x, y, r + spread, CORE);
  ctx.fillStyle = CORE;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd6e0';
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.42, 0, TAU); ctx.fill();
}
export function groundShadow(ctx, r) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.95, r * 0.32, 0, 0, TAU); ctx.fill();
}

// ==================== ENEMY 1: ICE SHELL (radius 21) ====================
const BLOCK = [[-0.96, -0.6], [0.84, -0.68], [1.02, 0.5], [0.74, 0.86], [-0.76, 0.9], [-1.06, 0.52]];
const LID = [[-0.96, -0.6], [-0.52, -1.14], [0.5, -1.2], [0.84, -0.68]];
// Cracked: the upper right corner is gone
const CHIPPED = [[-0.96, -0.6], [0.02, -0.64], [0.2, -0.3], [0.5, -0.34], [0.62, 0.02], [0.96, 0.1], [1.02, 0.5], [0.74, 0.86], [-0.76, 0.9], [-1.06, 0.52]];
const CHIPPED_LID = [[-0.96, -0.6], [-0.52, -1.14], [-0.06, -1.17], [0.02, -0.64]];

/** state: 'whole' | 'cracked' | 'broken'; step: walk angle; tilt: small body sway */
export function paintIceShell(ctx, r, flash, { state = 'whole', step = 0, tilt = 0 } = {}) {
  ctx.save();
  ctx.rotate(tilt);
  const bare = state === 'broken';
  if (bare) paintIceChips(ctx, r);
  paintWalker(ctx, r * (bare ? 1.16 : 0.9), flash, step, bare);
  if (!bare) paintBlock(ctx, r, flash, state === 'cracked');
  ctx.restore();
}

function paintWalker(ctx, r, flash, step, bare) {
  ctx.lineJoin = 'round';
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = bare ? 2 : 1.6;
  const lift = Math.sin(step) * 0.1;
  for (const s of [-1, 1]) {
    const y = 0.92 + lift * s;
    poly(ctx, [[s * 0.14, 0.3], [s * 0.42, 0.3], [s * 0.56, y], [s * 0.08, y]], r); ctx.fill(); ctx.stroke();
  }
  // Heavy shoulders over a narrow waist: a wedge, unlike the round and six-sided foes
  poly(ctx, [[-0.52, -0.52], [0.52, -0.52], [0.32, 0.46], [-0.32, 0.46]], r); ctx.fill(); ctx.stroke();
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 0.42, -0.62], [s * 0.84, -0.44], [s * 0.94, 0.16], [s * 0.6, 0.3], [s * 0.46, -0.08]], r); ctx.fill(); ctx.stroke();
  }
  poly(ctx, [[-0.24, -0.52], [-0.17, -0.84], [0.17, -0.84], [0.24, -0.52]], r); ctx.fill(); ctx.stroke();
  core(ctx, 0, -0.12 * r, r * 0.21, bare ? 11 : 6);
  if (!bare) return;
  // Frost still clinging to the shoulders
  ctx.fillStyle = '#d8f1ff';
  poly(ctx, [[-0.9, -0.42], [-0.72, -0.86], [-0.6, -0.56], [-0.46, -0.74], [-0.4, -0.5]], r); ctx.fill();
  poly(ctx, [[0.88, -0.4], [0.8, -0.72], [0.62, -0.5]], r); ctx.fill();
}

function paintBlock(ctx, r, flash, cracked) {
  const face = cracked ? CHIPPED : BLOCK;
  const lid = cracked ? CHIPPED_LID : LID;
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, flash ? 'rgba(255, 255, 255, 0.95)' : 'rgba(170, 220, 255, 0.62)');
  g.addColorStop(0.5, flash ? 'rgba(255, 255, 255, 0.9)' : 'rgba(96, 160, 215, 0.36)');
  g.addColorStop(1, flash ? 'rgba(255, 255, 255, 0.95)' : 'rgba(120, 185, 240, 0.58)');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#eaf8ff';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = g;
  poly(ctx, face, r); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(226, 246, 255, 0.86)';
  poly(ctx, lid, r); ctx.fill(); ctx.stroke();
  // Two slanted shines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  line(ctx, [[-0.8, 0.02], [-0.5, -0.4]], r);
  line(ctx, [[-0.78, 0.32], [-0.62, 0.1]], r);
  if (!cracked) return;
  // Dark line under a white one, so the crack reads on any size
  const cracks = [
    [[0.2, -0.3], [-0.02, 0.06], [0.14, 0.3], [-0.16, 0.86]],
    [[-0.02, 0.06], [-0.42, 0.18], [-0.6, 0.5], [-1.0, 0.56]],
    [[0.14, 0.3], [0.52, 0.42], [0.72, 0.8]],
    [[0.02, -0.64], [-0.3, -0.42], [-0.44, -0.08]],
  ];
  for (const [color, w] of [['#0c1730', 3], ['#ffffff', 1.1]]) {
    ctx.strokeStyle = color; ctx.lineWidth = w;
    for (const c of cracks) line(ctx, c, r);
  }
  ctx.fillStyle = '#d8f1ff';
  poly(ctx, [[0.86, -0.5], [1.12, -0.62], [1.08, -0.32]], r); ctx.fill();
  poly(ctx, [[0.5, -0.84], [0.72, -0.98], [0.76, -0.72]], r); ctx.fill();
}

function paintIceChips(ctx, r) {
  ctx.fillStyle = '#9fd4fb';
  ctx.strokeStyle = '#eaf8ff';
  ctx.lineWidth = 1.2;
  for (const [x, y, s] of [[-1.1, 0.72, 0.26], [-0.78, 1.06, 0.2], [0.82, 1.02, 0.25], [1.16, 0.64, 0.18]]) {
    poly(ctx, [[x - s, y + s * 0.5], [x - s * 0.3, y - s], [x + s, y - s * 0.1], [x + s * 0.5, y + s * 0.7]], r); ctx.fill(); ctx.stroke();
  }
}

// ==================== ENEMY 2: SKATER (radius 16) ====================
/** Seen from above, turned to where it heads. pose: 'aim' | 'push' | 'glide' */
export function paintSkater(ctx, r, flash, { pose = 'glide', angle = 0 } = {}) {
  // [x, y, turn] of each blade
  const blades = {
    aim: [[0.12, -0.74, 0.42], [0.12, 0.74, -0.42]],
    push: [[0.34, -0.6, -0.05], [-0.38, 0.66, -0.75]],
    glide: [[0.28, -0.76, -0.1], [-0.3, 0.8, -0.3]],
  }[pose];
  const squat = pose === 'aim' ? 0.86 : 1.08;
  ctx.save();
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Legs
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.6;
  for (const [x, y] of blades) line(ctx, [[-0.1, y * 0.2], [x * 0.35 - 0.14, y * 0.68], [x, y]], r);
  // Long runners with hooked tips
  for (const [i, [x, y, turn]] of blades.entries()) {
    const out = i ? 1 : -1;
    ctx.save();
    ctx.translate(x * r, y * r);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(-0.78 * r, 0);
    ctx.quadraticCurveTo(0.1 * r, out * 0.36 * r, 0.92 * r, -out * 0.2 * r);
    ctx.quadraticCurveTo(0.1 * r, out * 0.02 * r, -0.78 * r, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = '#7cc8ff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }
  // Slim body
  ctx.fillStyle = flash ? '#ffffff' : BODY;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.84 * squat * r, 0);
  ctx.quadraticCurveTo(0.2 * r, -0.5 * r, -0.5 * r, -0.24 * r);
  ctx.lineTo(-0.98 * squat * r, 0);
  ctx.lineTo(-0.5 * r, 0.24 * r);
  ctx.quadraticCurveTo(0.2 * r, 0.5 * r, 0.84 * squat * r, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  core(ctx, 0.12 * r, 0, r * 0.21, pose === 'aim' ? 13 : 8);
  ctx.restore();
}

/** Small red tick in front of an aiming skater. k: 0..1 through the aim */
export function drawSkaterAim(ctx, x, y, r, angle, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(${DANGER}, ${0.5 + k * 0.5})`;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    if (k * 3 < i) break;
    const d = r * 1.75 + i * 10;
    line(ctx, [[d, -6], [d + 6, 0], [d, 6]]);
  }
  ctx.restore();
}

export const SKATE = { aim: 0.5, speed: 340, turn: 1.25, slowdown: 0.62, stop: 95, trail: 0.7 };

/** One step of the slide: speed fades and steering is weak, so it overshoots in a curve */
export function skateStep(s, target, dt) {
  const want = Math.atan2(target.y - s.y, target.x - s.x);
  const off = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle));
  s.angle += Math.max(-SKATE.turn * dt, Math.min(SKATE.turn * dt, off));
  s.speed *= Math.exp(-SKATE.slowdown * dt);
  s.x += Math.cos(s.angle) * s.speed * dt;
  s.y += Math.sin(s.angle) * s.speed * dt;
  return s.speed > SKATE.stop;
}

/** Decoration only: two thin pale grooves that fade. Never filled, never red. points: oldest first */
export function drawSkaterTrail(ctx, points) {
  // Neighbouring pieces share their ends, so a tight curve shows no gaps
  const side = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return [(-(b.y - a.y) / d) * 9, ((b.x - a.x) / d) * 9];
  });
  ctx.save();
  for (let i = 1; i < points.length; i++) {
    const k = i / points.length;
    ctx.strokeStyle = `rgba(200, 234, 255, ${0.75 * k})`;
    ctx.lineWidth = 1 + k * 1.4;
    for (const s of [-1, 1]) line(ctx, [i - 1, i].map((n) => [points[n].x + side[n][0] * s, points[n].y + side[n][1] * s]));
  }
  ctx.restore();
}

// ==================== BOSS: GLACIER COLOSSUS (radius 50) ====================
export const SLAM = { lanes: 5, half: 22, from: 62, length: 430, warn: 0.95, spikeSpeed: 620 };

const ICE = ['#1d3355', '#33608f', '#8cc6ee'];

function plate(ctx, pts, r, tone, flash, width = 2.6) {
  ctx.fillStyle = flash ? '#ffffff' : ICE[tone];
  ctx.strokeStyle = LINE;
  ctx.lineWidth = width;
  poly(ctx, pts, r); ctx.fill(); ctx.stroke();
}

const FISTS = {
  idle: [1.2, 0.52], raised: [0.92, -1.28], slam: [1.34, 0.86], plated: [0.42, 0.34], stunned: [1.16, 0.96],
};

/** pose: 'idle' | 'raised' | 'slam' | 'plated' | 'stunned' */
export function paintColossus(ctx, r, time, flash, pose = 'idle') {
  ctx.save();
  ctx.lineJoin = 'round';
  const [fx, fy] = FISTS[pose];
  const sink = { idle: 0, raised: -0.05, slam: 0.12, plated: 0.06, stunned: 0.16 }[pose];
  const both = (draw) => { for (const s of [-1, 1]) draw(s); };
  const side = (pts, s) => pts.map(([x, y]) => [x * s, y]);

  // Legs
  both((s) => plate(ctx, side([[0.14, 0.46], [0.58, 0.42], [0.74, 1.0], [0.6, 1.14], [0.14, 1.12]], s), r, 0, flash));
  both((s) => { if (!flash) { ctx.fillStyle = ICE[1]; poly(ctx, side([[0.24, 0.62], [0.52, 0.58], [0.6, 0.94], [0.24, 0.94]], s), r); ctx.fill(); } });

  ctx.translate(0, sink * r);
  if (pose === 'raised') { both((s) => paintArm(ctx, r, s, fx, fy, flash)); }

  // Trunk: a broad wedge with the core in an open chest
  plate(ctx, [[-0.82, -0.6], [0.82, -0.6], [0.66, 0.2], [0.42, 0.62], [-0.42, 0.62], [-0.66, 0.2]], r, 0, flash, 3);
  // Head: low between the shoulders, no face, only a pale slit
  plate(ctx, [[-0.26, -0.58], [-0.3, -0.86], [0, -1.06], [0.3, -0.86], [0.26, -0.58]], r, 1, flash);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  line(ctx, [[-0.14, -0.78], [0.14, -0.78]], r);
  if (!flash) {
    ctx.fillStyle = '#0b1122';
    poly(ctx, [[-0.42, -0.3], [0, -0.48], [0.42, -0.3], [0.34, 0.26], [0, 0.44], [-0.34, 0.26]], r); ctx.fill();
    // Ribs of ice closing on the core
    ctx.fillStyle = ICE[2];
    both((s) => {
      poly(ctx, side([[0.68, -0.24], [0.36, -0.12], [0.62, -0.02]], s), r); ctx.fill();
      poly(ctx, side([[0.62, 0.12], [0.3, 0.16], [0.5, 0.32]], s), r); ctx.fill();
    });
  }
  const beat = 1 + Math.sin(time * 6) * 0.05;
  if (pose !== 'plated') core(ctx, 0, -0.02 * r, r * (pose === 'stunned' ? 0.3 : 0.24) * beat, r * (pose === 'stunned' ? 0.62 : 0.44));

  // Shoulder plates: tall broken slabs give the outline its peaks
  both((s) => {
    plate(ctx, side([[0.6, -0.56], [0.72, -1.12], [0.94, -0.78], [1.2, -0.94], [1.24, -0.36], [1.0, -0.08], [0.66, -0.2]], s), r, 1, flash, 3);
    if (!flash) { ctx.fillStyle = ICE[2]; poly(ctx, side([[0.68, -0.52], [0.74, -0.96], [0.92, -0.66], [0.82, -0.36]], s), r); ctx.fill(); }
  });
  if (pose !== 'raised' && pose !== 'plated') both((s) => paintArm(ctx, r, s, fx, fy, flash));
  if (pose === 'plated') paintPlating(ctx, r, time, flash);
  ctx.restore();
}

function paintArm(ctx, r, s, fx, fy, flash) {
  const sx = 1.0; const sy = -0.42;
  const dx = fx - sx; const dy = fy - sy;
  const d = Math.hypot(dx, dy) || 1;
  const nx = (-dy / d) * 0.2; const ny = (dx / d) * 0.2;
  plate(ctx, [[(sx + nx) * s, sy + ny], [(fx + nx) * s, fy + ny], [(fx - nx) * s, fy - ny], [(sx - nx) * s, sy - ny]], r, 0, flash);
  const at = (pts) => pts.map(([x, y]) => [(fx + x) * s, fy + y]);
  plate(ctx, at([[-0.36, -0.2], [-0.12, -0.38], [0.26, -0.34], [0.42, -0.06], [0.34, 0.28], [0, 0.4], [-0.32, 0.26]]), r, 1, flash, 3);
  if (flash) return;
  ctx.fillStyle = ICE[2];
  poly(ctx, at([[-0.28, -0.16], [-0.1, -0.3], [0.2, -0.27], [0.06, -0.04]]), r); ctx.fill();
  ctx.strokeStyle = BODY; ctx.lineWidth = 2;
  line(ctx, at([[-0.12, 0.32], [-0.08, 0.08]]), r);
  line(ctx, at([[0.12, 0.32], [0.14, 0.08]]), r);
}

// Hunched behind shut forearms, with high shoulder peaks: still a golem, but closed
const HULL = [[-0.98, -1.5], [-0.62, -1.02], [-0.24, -1.12], [0, -1.42], [0.26, -1.12], [0.66, -1.02], [1.06, -1.44], [1.2, -0.92], [1.5, -0.62], [1.36, 0.06], [1.5, 0.3], [1.12, 0.68], [0.6, 0.8], [0, 0.74], [-0.58, 0.82], [-1.14, 0.66], [-1.46, 0.24], [-1.34, 0], [-1.48, -0.66], [-1.16, -0.96]];
function paintPlating(ctx, r, time, flash) {
  const g = ctx.createLinearGradient(-r * 0.6, -r * 1.4, r * 0.5, r);
  g.addColorStop(0, flash ? '#ffffff' : '#e6f6ff');
  g.addColorStop(0.4, flash ? '#ffffff' : '#86c0ec');
  g.addColorStop(1, flash ? '#ffffff' : '#2f6399');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  poly(ctx, HULL, r); ctx.fill(); ctx.stroke();
  // Shaded sides of the shoulder peaks and the hood
  ctx.fillStyle = 'rgba(26, 58, 102, 0.5)';
  for (const f of [
    [[-0.98, -1.5], [-0.62, -1.02], [-0.8, -0.42], [-1.02, -0.72]], [[1.06, -1.44], [1.2, -0.92], [1.36, 0.06], [0.98, -0.5]],
    [[0, -1.42], [0.26, -1.12], [0.3, -0.7], [0, -0.52]], [[-1.34, 0], [-1.46, 0.24], [-1.14, 0.66], [-0.9, 0.3]],
  ]) { poly(ctx, f, r); ctx.fill(); }
  // Both forearms shut in front like a gate; only a thin seam of the core still shows
  glow(ctx, 0, 0.02 * r, r * 0.42, CORE, 0.8);
  for (const s of [-1, 1]) {
    const gate = [[0.05, -0.56], [0.34, -0.74], [0.68, -0.5], [0.74, 0.16], [0.56, 0.6], [0.05, 0.66], [0.1, 0.3], [0.04, 0.04], [0.11, -0.26]];
    ctx.fillStyle = flash ? '#ffffff' : (s < 0 ? '#a9d8f8' : '#6aa8da');
    ctx.lineWidth = 3;
    poly(ctx, gate.map(([x, y]) => [x * s, y]), r); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(26, 58, 102, 0.4)';
    poly(ctx, [[s * 0.68, -0.5], [s * 0.74, 0.16], [s * 0.56, 0.6], [s * 0.42, 0.1]], r); ctx.fill();
  }
  glow(ctx, 0, 0.02 * r, r * 0.26, CORE, 0.55 + Math.sin(time * 4) * 0.08);
}

/** Ice falling off: drawn over the boss at the moment its plating breaks. k: 0..1 */
export function drawPlatingBreak(ctx, r, k) {
  ctx.save();
  ctx.globalAlpha = 1 - k * 0.8;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2;
    const d = r * (1.15 + k * 0.9 + (i % 3) * 0.16);
    const s = r * (0.15 + (i % 4) * 0.05);
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(a + i);
    ctx.fillStyle = i % 2 ? '#8cc6ee' : '#d8f1ff';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    poly(ctx, [[-1, 0.4], [-0.2, -0.8], [1, -0.2], [0.4, 0.8]], s); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Attack A, on the ground (draw below enemies). The lanes are exactly as wide as the hit area.
 * k: 0..1 through the warning; front: how far the spikes have run, once they are out
 */
export function drawSlamWarning(ctx, x, y, angle, k, front = 0) {
  const { lanes, half, from, length } = SLAM;
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < lanes; i++) {
    ctx.save();
    ctx.rotate(angle + (i / lanes) * TAU);
    const start = Math.max(from, front);
    if (front > from) {
      ctx.fillStyle = `rgba(${DANGER}, 0.26)`;
      ctx.fillRect(from, -half, Math.min(front, length) - from, half * 2);
    }
    if (start < length) {
      ctx.fillStyle = `rgba(${DANGER}, 0.2)`;
      ctx.fillRect(start, -half, length - start, half * 2);
      // Fills from the boss outwards: full means now
      ctx.fillStyle = `rgba(${DANGER}, 0.24)`;
      ctx.fillRect(start, -half, Math.max(0, from + (length - from) * k - start), half * 2);
      ctx.strokeStyle = 'rgba(255, 96, 124, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.moveTo(start, -half); ctx.lineTo(length, -half); ctx.lineTo(length, half); ctx.lineTo(start, half);
      ctx.stroke();
      ctx.setLineDash([]);
      // Arrows say which way it runs
      ctx.strokeStyle = 'rgba(255, 190, 204, 0.85)';
      ctx.lineWidth = 3;
      for (let d = from + 34; d < length - 10; d += 62) {
        if (d < start + 10) continue;
        line(ctx, [[d, -9], [d + 10, 0], [d, 9]]);
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Upright ice spikes behind the running front. Red at the root, so they are not taken for frost crystals */
export function drawIceSpikes(ctx, x, y, angle, front, layer = 'all') {
  const { lanes, from, length } = SLAM;
  const spikes = [];
  for (let i = 0; i < lanes; i++) {
    const a = angle + (i / lanes) * TAU;
    for (let d = from + 18, n = 0; d < Math.min(front, length); d += 19, n++) {
      const aside = [-11, 9, -2][n % 3];
      const age = (front - d) / (length - from);
      spikes.push({
        x: x + Math.cos(a) * d - Math.sin(a) * aside,
        y: y + Math.sin(a) * d + Math.cos(a) * aside,
        h: (n % 3 === 2 ? 38 : 29) * Math.min(1, (front - d) / 22 + 0.35) * (1 - age * 0.45),
        lean: Math.cos(a) * 9,
      });
    }
  }
  const back = (s) => s.y < y;
  for (let i = spikes.length - 1; i >= 0; i--) if (layer !== 'all' && back(spikes[i]) !== (layer === 'back')) spikes.splice(i, 1);
  spikes.sort((a, b) => a.y - b.y);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const s of spikes) glow(ctx, s.x, s.y, 17, CORE, 0.5);
  for (const s of spikes) {
    const w = 7.5;
    ctx.fillStyle = '#e9f7ff';
    ctx.strokeStyle = '#ff5c7c';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(s.x - w, s.y + 5); ctx.lineTo(s.x + s.lean, s.y - s.h); ctx.lineTo(s.x + w, s.y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8cc6ee';
    ctx.beginPath(); ctx.moveTo(s.x + 1, s.y + 4); ctx.lineTo(s.x + s.lean, s.y - s.h + 2); ctx.lineTo(s.x + w - 1, s.y + 4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** Attack B: white corner marks around a crystal that would break the plating if shattered now */
export function drawCrystalCue(ctx, x, y, time) {
  const s = 32 + Math.sin(time * 7) * 3;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const a of [-1, 1]) for (const b of [-1, 1]) line(ctx, [[a * s, b * (s - 11)], [a * s, b * s], [a * (s - 11), b * s]]);
  ctx.restore();
}

/** Real reach of a shattered crystal is 240. k: 0..1 */
export function drawCrystalShatter(ctx, x, y, k, reach = 240) {
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, 0, 0, reach * 0.34, '#a5d8ff', 0.85 * (1 - k));
  ctx.strokeStyle = `rgba(190, 230, 255, ${0.8 * (1 - k)})`;
  ctx.lineWidth = 6 * (1 - k * 0.6);
  ctx.beginPath(); ctx.arc(0, 0, reach * k, 0, TAU); ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const d = reach * k * (0.62 + (i % 3) * 0.14);
    const s = 6 + (i % 3) * 3;
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 ? '#e7f5ff' : '#74c0fc';
    poly(ctx, [[1.4, 0], [0, -0.55], [-1, 0], [0, 0.55]], s); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
