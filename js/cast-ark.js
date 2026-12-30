// ============================================================
// DORO SURVIVORS 2.0 — Ark Neon District: speed and electricity
// ============================================================

import { claimFloor, holdFloor, releaseFloor, onScreen, hurtByHazard, distToSegment } from './cast-tools.js';
import { turnStep, drawGlow } from './sprites.js';
import { sound } from './audio.js';
import {
  bossTypes, createChatterboxState, calmChatterbox, moveChatterbox, updateStage, drawStageFloor, drawStageOver, paintChatterbox,
} from './cast-ark-boss.js';

const TAU = Math.PI * 2;

const LANE = { from: 0.8, warn: 1, every: 14, spread: 6, half: 31, slope: 0.12, aside: 26, beyond: 110 };
const RIDERS = { count: 3, apart: 125, moreAt: [2.6, 4], entry: 60 };

// side: how far each flies from the middle of the pair; weak: health the one left alone keeps
const PYLON = { from: 1.3, share: 0.04, pairs: 3, side: 78, look: 70, turn: 1.5, past: 190, weak: 0.35 };
const WIRE = { warm: 0.6, longest: 180, half: 14, stub: 0.35 };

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

// ==================== PYLONS ====================
/** The first pylon calls its partner, which finds the open pair here */
function joinPair(game, e) {
  const { pairs } = game.castState;
  const open = pairs.find((pair) => !pair.b);
  if (open) {
    open.b = e;
    e.own.pair = open;
    return;
  }
  if (game.enemyRoom < 1) {
    e.ownTravel = false;
    return;
  }
  const p = game.player;
  const heading = Math.atan2(p.y - e.y, p.x - e.x);
  e.own.pair = { a: e, b: null, heading, warm: 0, seed: Math.random() * 100 };
  pairs.push(e.own.pair);
  game._spawnEnemyAt('pylon', e.x + Math.sin(heading) * PYLON.side * 2, e.y - Math.cos(heading) * PYLON.side * 2);
}

/** `lost` is gone: its partner goes on as a weak common enemy */
function cutPair(game, pair, lost) {
  const state = game.castState;
  const left = lost === pair.a ? pair.b : pair.a;
  state.pairs = state.pairs.filter((o) => o !== pair);
  left.own.pair = null;
  left.ownTravel = false;
  left.hp = Math.min(left.hp, Math.ceil(left.maxHp * PYLON.weak));
  if (pair.warm < WIRE.warm) return;
  state.cuts.push({ from: left, angle: Math.atan2(lost.y - left.y, lost.x - left.x), seed: pair.seed, t: 0 });
  sound.playTone(1300, 0.16, 'square', 0.05, 160);
}

const isFrozen = ({ a, b }) => a.freezeTimer > 0 || b.freezeTimer > 0;

function updatePairs(game, dt) {
  const state = game.castState;
  const p = game.player;
  for (const pair of [...state.pairs]) {
    const { a, b } = pair;
    const lost = [a, b].find((e) => !game.enemies.includes(e));
    if (lost) {
      cutPair(game, pair, lost);
      continue;
    }
    if (isFrozen(pair)) {
      pair.warm = Math.min(0, pair.warm);
      continue;
    }
    steerPair(game, pair, dt);
    if (pair.warm < WIRE.warm) {
      // Off screen it would be hot on arrival, without a warning
      if (onScreen(game, a.x, a.y) || onScreen(game, b.x, b.y)) pair.warm += dt;
    } else if (Math.hypot(b.x - a.x, b.y - a.y) <= WIRE.longest && distToSegment(p.x, p.y, a.x, a.y, b.x, b.y) < WIRE.half) {
      hurtByHazard(game, a.damage);
    }
  }
  for (const cut of state.cuts) cut.t += dt;
  state.cuts = state.cuts.filter((cut) => cut.t < WIRE.stub);
}

/** Flies through Doro's place and a little past it, then turns round */
function steerPair(game, pair, dt) {
  const { a, b } = pair;
  const p = game.player;
  const dx = p.x - (a.x + b.x) / 2;
  const dy = p.y - (a.y + b.y) / 2;
  const dist = Math.hypot(dx, dy);
  if (dist > Math.max(game.width, game.height) * 0.56 + 500) {
    // Too far behind: both come back together, side by side as they were
    const angle = Math.random() * TAU;
    const reach = game._offscreenDist();
    for (const e of [a, b]) {
      e.x += dx + Math.cos(angle) * reach;
      e.y += dy + Math.sin(angle) * reach;
    }
    pair.heading = angle + Math.PI;
    pair.warm = 0;
    return;
  }
  const off = Math.atan2(dy, dx) - pair.heading;
  const turn = Math.atan2(Math.sin(off), Math.cos(off));
  if (dist > PYLON.past || (dist > 50 && Math.abs(turn) < Math.PI / 2)) {
    pair.heading += Math.max(-PYLON.turn * dt, Math.min(PYLON.turn * dt, turn));
  }
}

function movePylon(e, { dx, dy, dist, slowMult }) {
  const { pair } = e.own;
  if (!pair) {
    e.vx = (dx / dist) * e.speed * slowMult;
    e.vy = (dy / dist) * e.speed * slowMult;
    return;
  }
  e.vx = 0;
  e.vy = 0;
  if (isFrozen(pair)) return; // waits for its partner
  const { a, b } = pair;
  const c = Math.cos(pair.heading);
  const s = Math.sin(pair.heading);
  const side = e === a ? -PYLON.side : PYLON.side;
  const toX = (a.x + b.x) / 2 + c * PYLON.look + s * side - e.x;
  const toY = (a.y + b.y) / 2 + s * PYLON.look - c * side - e.y;
  const d = Math.hypot(toX, toY) || 1;
  const speed = e.speed * (a.slowTimer > 0 || b.slowTimer > 0 ? 0.55 : slowMult);
  e.vx = (toX / d) * speed;
  e.vy = (toY / d) * speed;
}

/** Repeatable noise in -1..1 */
const noise = (n) => ((Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1) * 2) - 1;

function boltPath(ctx, ax, ay, bx, by, seed, swing) {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const n = Math.max(3, Math.round(len / 17));
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  for (let i = 1; i < n; i++) {
    const side = (i % 2 ? 1 : -1) * swing * (0.55 + 0.45 * Math.abs(noise(seed + i * 3.7)));
    const at = (i + noise(seed + i) * 0.2) / n;
    ctx.lineTo(ax + (bx - ax) * at + nx * side, ay + (by - ay) * at + ny * side);
  }
  ctx.lineTo(bx, by);
}

function strokeBolt(ctx, a, b, seed, swing, strands) {
  boltPath(ctx, a.x, a.y, b.x, b.y, seed, swing);
  for (const [w, color] of strands) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}

function drawWire(ctx, game, pair) {
  const { a, b } = pair;
  if (pair.warm < WIRE.warm) {
    ctx.strokeStyle = 'rgba(255, 150, 175, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 9]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const seed = pair.seed + Math.floor(game.time * 14);
  ctx.lineJoin = 'miter';
  strokeBolt(ctx, a, b, seed, 7, [[15, 'rgba(255, 10, 84, 0.25)'], [8, 'rgba(255, 10, 84, 0.65)'], [3, '#ffffff']]);
  strokeBolt(ctx, a, b, seed + 40, 13, [[1.3, 'rgba(255, 170, 195, 0.9)']]);
}

/** Its shadow on the road, so it reads as hanging in the air */
function drawWireShadow(ctx, { a, b, warm }) {
  if (warm < WIRE.warm) return;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y + 26); ctx.lineTo(b.x, b.y + 26); ctx.stroke();
}

/** What is left of a cut wire fizzles out */
function drawCut(ctx, game, { from, angle, seed, t }) {
  const len = 55 * (1 - t / WIRE.stub);
  const end = { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len + 40 * t };
  strokeBolt(ctx, from, end, seed + Math.floor(game.time * 20), 6, [[6, 'rgba(255, 10, 84, 0.45)'], [2, '#ffd6e0']]);
}

// ==================== PICTURES ====================
/** Two ribbed spikes held apart by a bare core, which is where the wire hangs. live: joined to a partner */
function paintPylon(ctx, r, flash, { bob, live }) {
  ctx.fillStyle = flash ? '#ffffff' : '#26153a';
  ctx.strokeStyle = flash ? '#ff99cc' : (live ? '#ff3d8b' : '#c94070');
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    for (const [x, y] of SPIKE) ctx.lineTo(x * r, s * r * (0.36 + bob * 0.06 + y));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (live) drawGlow(ctx, 0, 0, r * 1.25, '#ff0a54');
  ctx.fillStyle = live ? '#ff0a54' : '#4a2036';
  ctx.strokeStyle = live ? '#ffd6e0' : '#8d2547';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill(); ctx.stroke();
  if (!live) return;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.15, 0, TAU); ctx.fill();
}

const SPIKE = [
  [-0.42, 0], [0.42, 0], [0.86, 0.2], [0.36, 0.4], [0.62, 0.56], [0.22, 0.72],
  [0, 1.16], [-0.22, 0.72], [-0.62, 0.56], [-0.36, 0.4], [-0.86, 0.2],
];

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
  for (const e of game.enemies) {
    if (e.type === 'rider') e.own.left = 0;
    else if (e.type === 'chatterbox') calmChatterbox(game, e);
  }
  for (const pair of state.pairs) pair.warm = Math.min(pair.warm, -4);
}

// ==================== CAST ====================
export const arkCast = {
  boss: 'chatterbox',

  types: {
    rider: { hp: 60, speed: 480, damage: 15, radius: 18, xp: 8, mass: 2, tip: 'tipRider', ownTravel: true },
    pylon: { hp: 50, speed: 98, damage: 13, radius: 17, xp: 7, mass: 2, tip: 'tipPylon', ownTravel: true },
    ...bossTypes,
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
    pylon: {
      reach: 1.7,
      pose(e, time) {
        const live = !!e.own?.pair && !(e.freezeTimer > 0);
        const [frame, turn] = turnStep(time * 3 + (e.seed || 0), 8);
        return [`${live}|${frame}`, { live, bob: Math.sin(turn) }];
      },
      paint: paintPylon,
    },
    chatterbox: { reach: 1.9, paintBoss: paintChatterbox },
  },

  create: () => ({ lane: null, laneTimer: 0, pairs: [], cuts: [] }),

  pick(minute, endless, game) {
    return minute >= PYLON.from && Math.random() < PYLON.share && game.enemyRoom >= 2
      && game.castState.pairs.length < PYLON.pairs ? 'pylon' : null;
  },

  spawned(game, e) {
    if (e.type === 'rider') Object.assign(e.own, { c: 1, s: 0, left: 0 }); // sendRiders sets the way
    else if (e.type === 'pylon') joinPair(game, e);
    else Object.assign(e.own, createChatterboxState());
  },

  update(game, dt) {
    removeGoneRiders(game);
    updateLane(game, dt);
    updatePairs(game, dt);
    for (const e of game.enemies) if (e.type === 'chatterbox') updateStage(game, e, dt);
  },

  move(game, e, dt, to) {
    if (e.type === 'rider') moveRider(e, dt, to);
    else if (e.type === 'pylon') movePylon(e, to);
    else moveChatterbox(game, e, dt, to);
  },

  killed(game, e) {
    if (e.type === 'chatterbox') calmChatterbox(game, e);
    else if (e.own?.pair) cutPair(game, e.own.pair, e);
    else if (e.isFinalBoss) clearHazards(game);
  },

  drawFloor(ctx, game) {
    const { lane, pairs } = game.castState;
    if (lane) drawLaneFloor(ctx, lane);
    for (const pair of pairs) drawWireShadow(ctx, pair);
    for (const e of game.enemies) if (e.type === 'chatterbox') drawStageFloor(ctx, e);
  },

  drawOver(ctx, game) {
    const { lane, pairs, cuts } = game.castState;
    if (lane) drawLaneEdge(ctx, lane);
    for (const pair of pairs) drawWire(ctx, game, pair);
    for (const cut of cuts) drawCut(ctx, game, cut);
    for (const e of game.enemies) if (e.type === 'chatterbox') drawStageOver(ctx, e, game.time);
  },
};
