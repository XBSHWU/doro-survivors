// ============================================================
// DORO SURVIVORS 2.0 — Ark Neon District: speed and electricity
// ============================================================

import { claimFloor, holdFloor, releaseFloor } from './cast-tools.js';
import { turnStep, drawGlow } from './sprites.js';
import { sound } from './audio.js';

const TAU = Math.PI * 2;

const LANE = { from: 0.8, warn: 1, every: 14, spread: 6, half: 31, slope: 0.12, aside: 26, beyond: 110 };
const RIDERS = { count: 3, apart: 125, moreAt: [2.6, 4], entry: 60 };

// ==================== RIDERS ====================
function updateLane(game, dt) {
  const state = game.castState;
  if (game.time < LANE.from * 60) return;
  state.laneTimer -= dt;
  const { lane } = state;
  if (!lane) {
    if (state.laneTimer <= 0) openLane(game);
    return;
  }
  holdFloor(game);
  lane.t += dt;
  if (lane.t < LANE.warn) return;
  if (!lane.sent) {
    lane.sent = true;
    sendRiders(game, lane);
  } else if (!game.enemies.some((e) => e.type === 'rider')) {
    state.lane = null;
    releaseFloor(game);
  }
}

function openLane(game) {
  const state = game.castState;
  if (game.enemyRoom < 1 || !claimFloor(game, LANE.warn)) return;
  state.laneTimer = LANE.every + Math.random() * LANE.spread;
  const p = game.player;
  const angle = (Math.random() - 0.5) * 2 * LANE.slope + (Math.random() < 0.5 ? Math.PI : 0);
  const reach = game.width / 2 + LANE.beyond;
  state.lane = {
    t: 0,
    sent: false,
    angle,
    length: reach * 2,
    x: p.x - Math.cos(angle) * reach,
    y: p.y - Math.sin(angle) * reach + (Math.random() - 0.5) * 2 * LANE.aside,
  };
  // The first rider would bring the tip too late
  const { tip } = arkCast.types.rider;
  if (!game.eventsTriggered.has(tip)) {
    game.eventsTriggered.add(tip);
    game.cb.onBanner?.(tip, 'pink');
  }
  sound.playTone(130, 0.9, 'sawtooth', 0.07, 390);
}

function sendRiders(game, lane) {
  const minute = game.time / 60;
  const count = Math.min(RIDERS.count + RIDERS.moreAt.filter((m) => minute >= m).length, game.enemyRoom);
  const c = Math.cos(lane.angle);
  const s = Math.sin(lane.angle);
  for (let i = 0; i < count; i++) {
    const back = RIDERS.entry + i * RIDERS.apart;
    game._spawnEnemyAt('rider', lane.x - c * back, lane.y - s * back);
    Object.assign(game.enemies[game.enemies.length - 1].own, { c, s, left: lane.length + back + RIDERS.entry });
  }
  sound.playTone(420, 0.7, 'sawtooth', 0.08, 90);
}

function moveRider(e, dt, { slowMult }) {
  const speed = e.speed * slowMult;
  e.vx = e.own.c * speed;
  e.vy = e.own.s * speed;
  e.own.left -= speed * dt;
}

/** Not in `move`: the engine is walking through the enemy list at that moment */
function removeGoneRiders(game) {
  const gone = (e) => e.type === 'rider' && e.own.left <= 0;
  if (game.enemies.some(gone)) game.enemies = game.enemies.filter((e) => !gone(e));
}

/** Runs `draw` with the x axis along the lane, from the side the riders enter */
function alongLane(ctx, lane, draw) {
  ctx.save();
  ctx.translate(lane.x, lane.y);
  ctx.rotate(lane.angle);
  draw(lane.length, LANE.half, Math.min(1, lane.t / LANE.warn));
  ctx.restore();
}

function drawLaneFloor(ctx, lane) {
  alongLane(ctx, lane, (length, half, k) => {
    ctx.fillStyle = `rgba(255, 23, 68, ${lane.sent ? 0.13 : 0.17})`;
    ctx.fillRect(0, -half, length, half * 2);
    if (lane.sent) return;
    ctx.fillStyle = 'rgba(255, 23, 68, 0.22)';
    ctx.fillRect(0, -half, length * k, half * 2);
  });
}

function drawLaneEdge(ctx, lane) {
  alongLane(ctx, lane, (length, half, k) => {
    ctx.strokeStyle = `rgba(255, 90, 110, ${lane.sent ? 0.6 : 0.95})`;
    ctx.lineWidth = lane.sent ? 2 : 3;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -lane.t * 90;
    ctx.beginPath();
    ctx.moveTo(0, -half); ctx.lineTo(length, -half);
    ctx.moveTo(0, half); ctx.lineTo(length, half);
    ctx.stroke();
    ctx.setLineDash([]);
    if (lane.sent) return;
    // Double arrows point the way the riders will go
    const h = half * 0.5;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'miter';
    for (const lit of [false, true]) {
      ctx.strokeStyle = lit ? 'rgba(255, 224, 230, 0.95)' : 'rgba(255, 90, 110, 0.6)';
      ctx.beginPath();
      for (let x = (lane.t * 160) % 104; x < length; x += 104) {
        for (const at of [x, x + 17]) {
          if ((at < length * k) !== lit) continue;
          ctx.moveTo(at, -h); ctx.lineTo(at + h * 0.95, 0); ctx.lineTo(at, h);
        }
      }
      ctx.stroke();
    }
  });
}

// ==================== PICTURES ====================
const STREAKS = [[-0.35, 1.7, 2.6, 2.4, 0.85], [0.15, 1.9, 1.7, 2, 0.55], [0.62, 1.75, 3.2, 2.4, 0.7]]; // y, from, length, width, alpha
const BIKE = [
  [-1.62, -0.92], [-0.72, -0.38], [-0.12, -0.3], [0.3, -0.82], [0.82, -0.72], [1.5, -0.14],
  [0.68, -0.02], [0.36, 0.56], [-0.42, 0.56], [-0.78, 0.12],
];

/** A bike with nobody on it: high tail, empty saddle, sharp nose. side: 1 right, -1 left */
function paintRider(ctx, r, flash, { side, spin, racing }) {
  ctx.scale(side, 1);
  if (racing) {
    ctx.lineCap = 'round';
    for (const [y, from, len, w, a] of STREAKS) {
      const fade = ctx.createLinearGradient(-r * from, 0, -r * (from + len), 0);
      fade.addColorStop(0, `rgba(255, 72, 120, ${a})`);
      fade.addColorStop(1, 'rgba(255, 72, 120, 0)');
      ctx.strokeStyle = fade;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(-r * from, r * y); ctx.lineTo(-r * (from + len), r * y); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    const beam = ctx.createLinearGradient(r * 1.3, 0, r * 3.6, 0);
    beam.addColorStop(0, 'rgba(255, 214, 224, 0.5)');
    beam.addColorStop(1, 'rgba(255, 214, 224, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(r * 1.2, -r * 0.3); ctx.lineTo(r * 3.6, -r * 0.62); ctx.lineTo(r * 3.6, r * 0.75); ctx.lineTo(r * 1.2, -r * 0.05);
    ctx.closePath(); ctx.fill();
  }

  for (const x of [-r * 0.98, r * 1.02]) {
    ctx.fillStyle = flash ? '#ffffff' : '#120a18';
    ctx.strokeStyle = flash ? '#ff99cc' : '#ff2e63';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, r * 0.38, r * 0.54, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : '#8d2547';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = spin + (i / 3) * TAU;
      ctx.moveTo(x, r * 0.38); ctx.lineTo(x + Math.cos(a) * r * 0.44, r * 0.38 + Math.sin(a) * r * 0.44);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = flash ? '#ffffff' : '#ff2e63';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.55); ctx.lineTo(r * 1.02, r * 0.38); ctx.stroke();

  ctx.fillStyle = flash ? '#ffffff' : '#26182c';
  ctx.strokeStyle = flash ? '#ff99cc' : '#ff3864';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [x, y] of BIKE) ctx.lineTo(x * r, y * r);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Handlebar
  ctx.strokeStyle = flash ? '#ffffff' : '#ffd6e0';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.78); ctx.lineTo(r * 0.3, -r * 1.2); ctx.lineTo(r * 0.02, -r * 1.16); ctx.stroke();
  if (flash) return;

  drawGlow(ctx, -r * 0.02, r * 0.14, r * 0.95, '#ff1e56');
  ctx.fillStyle = '#ff1e56';
  ctx.beginPath(); ctx.arc(-r * 0.02, r * 0.14, r * 0.29, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd6e0';
  ctx.beginPath(); ctx.arc(-r * 0.08, r * 0.08, r * 0.12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(r * 1.2, -r * 0.24, r * 0.17, r * 0.1, 0.5, 0, TAU); ctx.fill();
}

/** The queen fell: the streets go quiet for the victory */
function clearHazards(game) {
  const state = game.castState;
  if (state.lane) releaseFloor(game);
  state.lane = null;
  state.laneTimer = Math.max(state.laneTimer, 6);
  for (const e of game.enemies) if (e.type === 'rider') e.own.left = 0;
}

// ==================== CAST ====================
export const arkCast = {
  boss: 'chatterbox',

  types: {
    rider: { hp: 60, speed: 480, damage: 15, radius: 18, xp: 8, mass: 2, tip: 'tipRider', ownTravel: true },
  },

  painters: {
    rider: {
      reach: 5.2,
      pose(e, time) {
        const side = e.vx < 0 ? -1 : 1;
        const racing = !!e.own && !(e.freezeTimer > 0);
        const [frame, spin] = turnStep(racing ? time * 9 : 0, 3, TAU / 3);
        return [`${side}|${racing}|${frame}`, { side, spin: spin * side, racing }];
      },
      paint: paintRider,
    },
  },

  create: () => ({ lane: null, laneTimer: 0 }),

  spawned(game, e) {
    if (e.type === 'rider') Object.assign(e.own, { c: 1, s: 0, left: 0 }); // sendRiders sets the way
  },

  update(game, dt) {
    removeGoneRiders(game);
    updateLane(game, dt);
  },

  move(game, e, dt, to) {
    if (e.type === 'rider') moveRider(e, dt, to);
  },

  killed(game, e) {
    if (e.isFinalBoss) clearHazards(game);
  },

  drawFloor(ctx, game) {
    const { lane } = game.castState;
    if (lane) drawLaneFloor(ctx, lane);
  },

  drawOver(ctx, game) {
    const { lane } = game.castState;
    if (lane) drawLaneEdge(ctx, lane);
  },
};
