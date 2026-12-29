// ============================================================
// DORO SURVIVORS 2.0 — One FULL BURST skill per Doro
// ============================================================
// game.burst holds the running skill, or null. It lives exactly as long as
// player.burstTimer, so pausing, dialogs and boss entrances hold it too.

import { sound } from './audio.js';
import { drawMandarin, drawPool } from './sprites.js';

export const BURST_TIME = 8;

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);

// Area skills reach the whole crowd at once, so bosses take a stronger hit each time
function hit(game, e, stats, damage, bossDamage, knockback = 0, angle = 0) {
  game._damageEnemy(e, (e.isBoss ? bossDamage : damage) * stats.might, 'burst', knockback, angle);
}

/** Copy first: a hit can remove any number of enemies. Bosses lead, so a cap never skips them */
const bossesFirst = (list) => list.sort((a, b) => b.isBoss - a.isBoss);

function enemiesNear(game, x, y, radius) {
  return bossesFirst(game.enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= radius + e.radius));
}

/** `most` keeps small, frequent hits from growing without limit in a packed crowd */
function hitCircle(game, stats, x, y, radius, damage, bossDamage, knockback = 0, most = Infinity) {
  const targets = enemiesNear(game, x, y, radius).slice(0, most);
  for (const e of targets) hit(game, e, stats, damage, bossDamage, knockback, Math.atan2(e.y - y, e.x - x));
  game._hitMapPropsInRadius(x, y, radius, damage * stats.might);
  return targets.length;
}

function hitLine(game, stats, x, y, angle, from, to, width, damage, bossDamage, most = Infinity, allow = null) {
  let count = 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const e of bossesFirst([...game.enemies])) {
    if (count >= most) return;
    const along = (e.x - x) * cos + (e.y - y) * sin;
    const aside = Math.abs((e.y - y) * cos - (e.x - x) * sin);
    if (along > from - e.radius && along < to + e.radius && aside < width + e.radius && (!allow || allow(e))) {
      count += 1;
      hit(game, e, stats, damage, bossDamage, 40, angle);
    }
  }
}

/** The boss if one is in reach, otherwise the middle of the thickest crowd */
function bestTarget(game, range) {
  const p = game.player;
  const near = enemiesNear(game, p.x, p.y, range);
  let best = null;
  let bestScore = 0;
  for (const e of near) {
    let score = e.isBoss ? 1000 : 0;
    for (const o of near) if (Math.hypot(o.x - e.x, o.y - e.y) < 170) score += 1;
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// ==================== CLASSIC: orange rain ====================
const RAIN = { every: 0.09, fall: 0.45, radius: 72, most: 5, damage: 62, bossDamage: 62, heal: 0.0025 };

const rain = {
  start: () => ({ drops: [], next: 0 }),
  update(game, b, dt, stats) {
    const p = game.player;
    b.next -= dt;
    while (b.next <= 0 && b.t < BURST_TIME - RAIN.fall - 0.05) {
      b.next += RAIN.every;
      const near = enemiesNear(game, p.x, p.y, 430);
      const e = near.length > 0 && Math.random() < 0.85 ? near[Math.floor(Math.random() * near.length)] : null;
      const a = Math.random() * TAU;
      const d = rand(60, 380);
      b.drops.push({
        x: e ? e.x + rand(-18, 18) : p.x + Math.cos(a) * d,
        y: e ? e.y + rand(-18, 18) : p.y + Math.sin(a) * d,
        t: 0,
        spin: rand(-9, 9),
      });
    }
    for (let i = b.drops.length - 1; i >= 0; i--) {
      const d = b.drops[i];
      d.t += dt;
      if (d.t < RAIN.fall) continue;
      b.drops.splice(i, 1);
      if (hitCircle(game, stats, d.x, d.y, RAIN.radius, RAIN.damage, RAIN.bossDamage, 60, RAIN.most) > 0) {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * RAIN.heal);
      }
      game.effects.blast(d.x, d.y, RAIN.radius, '#ff9f1c', 0.28);
      sound.playExplosion(false);
    }
  },
  draw(ctx, game, b) {
    for (const d of b.drops) {
      const k = d.t / RAIN.fall;
      ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * k})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 8, 20 * k, 8 * k, 0, 0, TAU);
      ctx.fill();
      const up = (1 - k) * 480;
      drawMandarin(ctx, d.x + up * 0.22, d.y - up, 19, d.t * d.spin, true);
    }
  },
};

// ==================== EDEN: rotating holy beam ====================
// One beam straight through Doro. Both ends burn, so circling players cannot outrun it
const BEAM = { charge: 0.5, end: 7.5, from: 24, length: 520, width: 42, every: 0.1, damage: 44, bossDamage: 235, hitsPerPass: 6, bossHitsPerPass: 10 };

const holyBeam = {
  start(game) {
    const p = game.player;
    const e = bestTarget(game, BEAM.length);
    // Begin a little before the target, so the first sweep crosses it
    const aim = e ? Math.atan2(e.y - p.y, e.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
    return { angle: aim - 0.35, turned: 0, next: 0, fired: false, hits: new Map() };
  },
  power: (b) => Math.max(0, Math.min(1, (b.t - BEAM.charge) / 0.15, (BEAM.end + 0.3 - b.t) / 0.3)),
  update(game, b, dt, stats) {
    if (b.t < BEAM.charge || b.t >= BEAM.end) return;
    if (!b.fired) {
      b.fired = true;
      sound.playLaser();
      game.shake = Math.max(game.shake, 10);
    }
    const turn = (TAU / (BEAM.end - BEAM.charge)) * dt;
    b.angle += turn;
    b.turned += turn;
    if (b.turned >= Math.PI) { // the other end comes round: a new pass
      b.turned -= Math.PI;
      b.hits.clear();
    }
    b.next -= dt;
    if (b.next > 0) return;
    b.next += BEAM.every;
    const p = game.player;
    hitLine(game, stats, p.x, p.y, b.angle, -BEAM.length, BEAM.length, BEAM.width, BEAM.damage, BEAM.bossDamage, Infinity, (e) => {
      // Enemies hugging Doro sit in the beam all the time; limit what one pass can do
      const n = b.hits.get(e.id) || 0;
      if (n >= (e.isBoss ? BEAM.bossHitsPerPass : BEAM.hitsPerPass)) return false;
      b.hits.set(e.id, n + 1);
      return true;
    });
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    for (let d = -BEAM.length; d < BEAM.length; d += 104) game._hitMapPropsInRadius(p.x + cos * d, p.y + sin * d, BEAM.width, 40);
    const d = rand(60, BEAM.length) * (Math.random() < 0.5 ? -1 : 1);
    game._spawnParticle(p.x + cos * d, p.y + sin * d, -sin * rand(-120, 120), cos * rand(-120, 120), '#aefeff', 4, 0.4);
    if (Math.floor(b.t * 10) % 6 === 0) sound.playLaser();
  },
  draw(ctx, game, b) {
    const p = game.player;
    const power = this.power(b);
    ctx.translate(p.x, p.y);
    ctx.rotate(b.angle);
    if (b.t < BEAM.charge) {
      ctx.strokeStyle = 'rgba(56, 239, 219, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      for (const end of [-1, 1]) {
        ctx.moveTo(end * BEAM.from, 0);
        ctx.lineTo(end * BEAM.length, 0);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    if (power <= 0) return;
    const w = BEAM.width * power * (1 + Math.sin(b.t * 40) * 0.06);
    const g = ctx.createLinearGradient(0, -w, 0, w);
    g.addColorStop(0, 'rgba(56, 239, 219, 0)');
    g.addColorStop(0.3, 'rgba(56, 239, 219, 0.55)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.7, 'rgba(255, 209, 102, 0.55)');
    g.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = g;
    for (const end of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(end * BEAM.from, -w * 0.45);
      ctx.lineTo(end * (BEAM.from + 60), -w);
      ctx.lineTo(end * BEAM.length, -w);
      ctx.quadraticCurveTo(end * (BEAM.length + w * 1.4), 0, end * BEAM.length, w);
      ctx.lineTo(end * (BEAM.from + 60), w);
      ctx.lineTo(end * BEAM.from, w * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  },
};

// ==================== GREMLIN: orange dash ====================
const DASH = { speed: 1.9, reach: 50, again: 0.4, damage: 115, bossDamage: 230, fling: 620, flingTime: 0.32 };

const dash = {
  start: () => ({ lastHit: new Map(), flung: [], trail: [], next: 0 }),
  update(game, b, dt, stats) {
    const p = game.player;
    for (const e of enemiesNear(game, p.x, p.y, DASH.reach)) {
      if (b.t < (b.lastHit.get(e.id) ?? -1) + DASH.again) continue;
      b.lastHit.set(e.id, b.t);
      // Away from Doro, leaning the way the dash is going
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const away = Math.atan2(e.y - p.y + (p.vy / speed) * 20, e.x - p.x + (p.vx / speed) * 20);
      hit(game, e, stats, DASH.damage, DASH.bossDamage, 60, away);
      game.effects.blast(e.x, e.y, 46, '#ff9f1c', 0.25);
      game.shake = Math.max(game.shake, e.isBoss ? 7 : 4);
      if (e.hp > 0 && !e.isBoss && !e.ownTravel) b.flung.push({ e, angle: away, t: 0 });
    }
    game._hitMapPropsInRadius(p.x, p.y, DASH.reach, 90 * dt * 10);

    for (let i = b.flung.length - 1; i >= 0; i--) {
      const f = b.flung[i];
      f.t += dt;
      if (f.t >= DASH.flingTime || f.e.hp <= 0) { b.flung.splice(i, 1); continue; }
      const v = DASH.fling * (1 - f.t / DASH.flingTime);
      f.e.x += Math.cos(f.angle) * v * dt;
      f.e.y += Math.sin(f.angle) * v * dt;
    }

    b.next -= dt;
    if (b.next <= 0) {
      b.next = 0.04;
      if (p.moving) b.trail.push({ x: p.x, y: p.y, t: 0 });
    }
    for (const d of b.trail) d.t += dt;
    while (b.trail.length > 0 && b.trail[0].t > 0.4) b.trail.shift();
  },
  draw(ctx, game, b) {
    for (const d of b.trail) {
      ctx.globalAlpha = (1 - d.t / 0.4) * 0.55;
      drawMandarin(ctx, d.x, d.y, 24, d.t * 14, true);
    }
    const p = game.player;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    const a = p.moving ? Math.atan2(p.vy, p.vx) : b.t * 9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DASH.reach, a - 1.15, a + 1.15);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DASH.reach + 9, a - 0.8, a + 0.8);
    ctx.stroke();
  },
};

// ==================== SCARLET: iaido flurry ====================
const SLASH = { volleys: [0.15, 2.1, 4, 5.9], cuts: 13, every: 0.045, range: 350, half: 150, width: 22, most: 6, damage: 72, bossDamage: 78, life: 0.3 };

const flurry = {
  start: () => ({ volley: 0, left: 0, next: 0, cut: new Set(), lines: [] }),
  update(game, b, dt, stats) {
    const p = game.player;
    // One volley at a time: late enemies would otherwise start several at once and lose cuts
    if (b.left === 0 && b.volley < SLASH.volleys.length && b.t >= SLASH.volleys[b.volley]) {
      if (enemiesNear(game, p.x, p.y, SLASH.range).length > 0) {
        b.volley += 1;
        b.left = SLASH.cuts;
        b.next = 0;
        b.cut.clear();
        game.slowMo = Math.max(game.slowMo, b.volley === 1 ? 1.1 : 0.55);
        sound.playThrow();
      }
    }
    b.next -= dt;
    while (b.left > 0 && b.next <= 0) {
      b.left -= 1;
      b.next += SLASH.every;
      const near = enemiesNear(game, p.x, p.y, SLASH.range);
      if (near.length === 0) continue;
      const fresh = near.filter((e) => !b.cut.has(e.id)); // spread the cuts before repeating
      const pool = fresh.length > 0 ? fresh : near;
      const e = pool[Math.floor(Math.random() * pool.length)];
      b.cut.add(e.id);
      const angle = Math.random() * TAU;
      b.lines.push({ x: e.x, y: e.y, angle, t: 0 });
      hitLine(game, stats, e.x, e.y, angle, -SLASH.half, SLASH.half, SLASH.width, SLASH.damage, SLASH.bossDamage, SLASH.most);
      game._hitMapPropsInRadius(e.x, e.y, 40, 60);
      game.shake = Math.max(game.shake, 4);
      if (b.left % 3 === 0) sound.playLaser();
      if (b.left === 0) game.effects.ring(p.x, p.y, SLASH.range, '#ff3864', 0.4, 6);
    }
    for (let i = b.lines.length - 1; i >= 0; i--) {
      b.lines[i].t += dt;
      if (b.lines[i].t >= SLASH.life) b.lines.splice(i, 1);
    }
  },
  draw(ctx, game, b) {
    if (b.left > 0) {
      const p = game.player;
      ctx.strokeStyle = 'rgba(255, 56, 100, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, SLASH.range, 0, TAU);
      ctx.stroke();
    }
    for (const l of b.lines) {
      const k = l.t / SLASH.life;
      const reach = SLASH.half * 1.25 * Math.min(1, 0.35 + k * 5);
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      ctx.globalAlpha = 1 - k * k;
      for (const [w, color] of [[24, '#ff2a5f'], [10, '#fff0f6']]) {
        const h = w * (1 - k * 0.8);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-reach, 0);
        ctx.quadraticCurveTo(0, -h, reach, 0);
        ctx.quadraticCurveTo(0, h * 0.4, -reach, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  },
};

// ==================== SNOW WHITE: giant meteor ====================
const GIANT = {
  charge: 1.7, lock: 1.1, radius: 300, size: 100, damage: 270, bossDamage: 3200,
  craterEvery: 0.4, craterDamage: 24, craterBossDamage: 60,
};

const giantMeteor = {
  start(game) {
    const p = game.player;
    return { x: p.x + p.facing * 160, y: p.y, landed: false, next: 0 };
  },
  update(game, b, dt, stats) {
    if (b.t < GIANT.lock) {
      const e = bestTarget(game, 470);
      if (e) {
        const k = Math.min(1, dt * 9);
        b.x += (e.x - b.x) * k;
        b.y += (e.y - b.y) * k;
      }
    }
    if (b.t < GIANT.charge) return;
    if (!b.landed) {
      b.landed = true;
      b.next = GIANT.craterEvery;
      hitCircle(game, stats, b.x, b.y, GIANT.radius, GIANT.damage, GIANT.bossDamage, 220);
      game._freezeFrame(0.09);
      game.shake = 20;
      game.screenFlash = 0.6;
      game.screenFlashColor = '#ffd166';
      game.effects.blast(b.x, b.y, GIANT.radius * 1.15, '#ff9f1c', 0.6);
      game.effects.ring(b.x, b.y, GIANT.radius * 1.35, '#fff3b0', 0.6, 16);
      game.effects.ring(b.x, b.y, GIANT.radius, '#ff4d94', 0.45, 10);
      game._burstParticles(b.x, b.y, 45, 230, 7, 0.8, ['#ffd166', '#ff9f1c', '#e7f5ff']);
      sound.playExplosion(true);
      return;
    }
    b.next -= dt;
    if (b.next <= 0) {
      b.next += GIANT.craterEvery;
      hitCircle(game, stats, b.x, b.y, GIANT.radius * 0.8, GIANT.craterDamage, GIANT.craterBossDamage);
    }
  },
  draw(ctx, game, b) {
    if (b.landed) {
      const left = BURST_TIME - b.t;
      drawPool(ctx, { x: b.x, y: b.y, radius: GIANT.radius * 0.8 }, 0.32 * Math.max(0, Math.min(1, left)));
      return;
    }
    const k = b.t / GIANT.charge;
    ctx.strokeStyle = b.t < GIANT.lock ? 'rgba(255, 209, 102, 0.85)' : 'rgba(255, 86, 48, 0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -b.t * 60;
    ctx.beginPath();
    ctx.arc(b.x, b.y, GIANT.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, GIANT.radius * (1 - k) + 12, 0, TAU);
    ctx.stroke();
    // Swells overhead while charging, then drops
    const drop = Math.max(0, (b.t - GIANT.lock) / (GIANT.charge - GIANT.lock));
    const size = 0.25 + 0.75 * Math.min(1, b.t / GIANT.lock);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.15 + 0.3 * drop})`;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 20, GIANT.size * (0.5 + drop * 0.6), GIANT.size * 0.34, 0, 0, TAU);
    ctx.fill();
    ctx.translate(b.x, b.y - 250 * (1 - drop * drop));
    ctx.scale(size, size);
    drawMandarin(ctx, 0, 0, GIANT.size, b.t * 1.6, true);
  },
};

// ==================== MODERNIA: pods and missiles ====================
const PODS = { count: 4, every: 0.112, damage: 50, pierce: 4, orbit: 62 };

function podPosition(game, b, i) {
  const open = Math.min(1, b.t / 0.35);
  const a = b.t * 1.5 + (i / PODS.count) * TAU;
  const r = PODS.orbit * open;
  return { x: game.player.x + Math.cos(a) * r, y: game.player.y - 6 + Math.sin(a) * r * 0.8 };
}

const barrage = {
  start: () => ({ next: 0.3, shot: 0 }),
  update(game, b, dt, stats) {
    b.next -= dt;
    while (b.next <= 0) {
      b.next += PODS.every;
      const pod = podPosition(game, b, b.shot % PODS.count);
      const near = game._findNearestEnemies(6, 640);
      const e = near.length > 0 ? near[b.shot % near.length] : null;
      const a = (e ? Math.atan2(e.y - pod.y, e.x - pod.x) : Math.random() * TAU) + rand(-0.5, 0.5);
      b.shot += 1;
      game.projectiles.push({
        kind: 'burstStar', weaponId: 'burst', evolved: true,
        x: pod.x, y: pod.y, vx: Math.cos(a) * 540, vy: Math.sin(a) * 540, speed: 540,
        radius: 12, damage: PODS.damage * stats.might, pierce: PODS.pierce, life: 1.6, rot: a, hitSet: new Set(), knockback: 70,
      });
      if (b.shot % 3 === 0) sound.playThrow();
    }
  },
  draw(ctx, game, b) {
    for (let i = 0; i < PODS.count; i++) {
      const pod = podPosition(game, b, i);
      ctx.save();
      ctx.translate(pod.x, pod.y);
      ctx.rotate(Math.atan2(pod.y - game.player.y + 6, pod.x - game.player.x));
      ctx.scale(1.35, 1.35);
      ctx.fillStyle = '#2b1238';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-7, -10);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-7, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd6e0';
      ctx.beginPath();
      ctx.arc(4, 0, 2.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
};

const SKILLS = { classic: rain, eden: holyBeam, gremlin: dash, scarlet: flurry, snowwhite: giantMeteor, modernia: barrage };

// ==================== HOOKS FOR THE ENGINE ====================
export function startBurst(game) {
  const id = SKILLS[game.char.id] ? game.char.id : 'classic';
  game.burst = { id, t: 0, ...SKILLS[id].start(game) };
  const p = game.player;
  game.effects.ring(p.x, p.y, 300, game.char.color, 0.55, 12);
  game.effects.blast(p.x, p.y, 120, game.char.color, 0.4);
}

export function updateBurst(game, dt, stats) {
  const b = game.burst;
  if (!b) return;
  b.t += dt;
  SKILLS[b.id].update(game, b, dt, stats);
  if (game.player.burstTimer <= 0) game.burst = null;
}

export function drawBurst(ctx, game) {
  const b = game.burst;
  if (!b) return;
  ctx.save();
  SKILLS[b.id].draw(ctx, game, b);
  ctx.restore();
}

/** The orange dash runs faster than the shared burst speed, and enemies cannot hurt it by touch */
export const burstSpeed = (game) => (game.burst?.id === 'gremlin' ? DASH.speed : 1.25);
export const isDashing = (game) => game.burst?.id === 'gremlin';
