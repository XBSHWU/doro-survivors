// Concept art for the Ark map (throwaway): rider, linked pair, Chatterbox on stage.
// Plain Canvas 2D. Every painter works around (0, 0) unless it takes world points.
// Colour rule: white-hot line + red-pink halo = hurts now; flat red band = will hurt soon.
import { drawPolygon, getGlowSprite } from './js/sprites.js';

const TAU = Math.PI * 2;
const HOT = '#ff0a54';
const WARN = '255, 23, 68';

function glow(ctx, x, y, r, color) {
  ctx.drawImage(getGlowSprite(color), x - r, y - r, r * 2, r * 2);
}

/** Repeatable noise in -1..1, so a drawing does not depend on Math.random */
const noise = (n) => ((Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1) * 2) - 1;

function shadow(ctx, y, rx, ry, alpha = 0.4) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, 0, TAU); ctx.fill();
}

// ==================== ENEMY 1: RIDER ====================
/** A driverless bike seen from the side, heading right. Mirror it with scale(-1, 1). r = 18 */
export function paintRider(ctx, r, flash = false, { spin = 0, speed = 1 } = {}) {
  shadow(ctx, r * 0.92, r * 1.5, r * 0.2);

  // Speed streaks: short and broken, never a wall that looks solid
  if (speed > 0) {
    ctx.lineCap = 'round';
    for (const [y, from, len, w, a] of [[-0.35, 1.7, 2.6, 2.4, 0.85], [0.15, 1.9, 1.7, 2, 0.55], [0.62, 1.75, 3.2, 2.4, 0.7]]) {
      const g = ctx.createLinearGradient(-r * from, 0, -r * (from + len * speed), 0);
      g.addColorStop(0, `rgba(255, 72, 120, ${a})`);
      g.addColorStop(1, 'rgba(255, 72, 120, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(-r * from, r * y); ctx.lineTo(-r * (from + len * speed), r * y); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // Headlight cone on the road ahead
  const beam = ctx.createLinearGradient(r * 1.3, 0, r * 3.6, 0);
  beam.addColorStop(0, 'rgba(255, 214, 224, 0.5)');
  beam.addColorStop(1, 'rgba(255, 214, 224, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(r * 1.2, -r * 0.3); ctx.lineTo(r * 3.6, -r * 0.62); ctx.lineTo(r * 3.6, r * 0.75); ctx.lineTo(r * 1.2, -r * 0.05);
  ctx.closePath(); ctx.fill();

  // Two open wheels with three spokes
  for (const x of [-r * 0.98, r * 1.02]) {
    ctx.fillStyle = flash ? '#ffffff' : '#120a18';
    ctx.strokeStyle = flash ? '#ff99cc' : '#ff2e63';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, r * 0.38, r * 0.54, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : '#8d2547';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i / 3) * TAU;
      ctx.beginPath(); ctx.moveTo(x, r * 0.38); ctx.lineTo(x + Math.cos(a) * r * 0.44, r * 0.38 + Math.sin(a) * r * 0.44); ctx.stroke();
    }
  }

  // Front fork
  ctx.strokeStyle = flash ? '#ffffff' : '#ff2e63';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.55); ctx.lineTo(r * 1.02, r * 0.38); ctx.stroke();

  // Body: high tail, empty saddle dip, sharp nose
  ctx.fillStyle = flash ? '#ffffff' : '#26182c';
  ctx.strokeStyle = flash ? '#ff99cc' : '#ff3864';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 1.62, -r * 0.92);
  ctx.lineTo(-r * 0.72, -r * 0.38);
  ctx.lineTo(-r * 0.12, -r * 0.3);
  ctx.lineTo(r * 0.3, -r * 0.82);
  ctx.lineTo(r * 0.82, -r * 0.72);
  ctx.lineTo(r * 1.5, -r * 0.14);
  ctx.lineTo(r * 0.68, -r * 0.02);
  ctx.lineTo(r * 0.36, r * 0.56);
  ctx.lineTo(-r * 0.42, r * 0.56);
  ctx.lineTo(-r * 0.78, r * 0.12);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Handlebar: nobody is holding it
  ctx.strokeStyle = flash ? '#ffffff' : '#ffd6e0';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.78); ctx.lineTo(r * 0.3, -r * 1.2); ctx.lineTo(r * 0.02, -r * 1.16); ctx.stroke();
  ctx.lineCap = 'butt';

  // Engine core
  glow(ctx, -r * 0.02, r * 0.14, r * 0.95, '#ff1e56');
  ctx.fillStyle = '#ff1e56';
  ctx.beginPath(); ctx.arc(-r * 0.02, r * 0.14, r * 0.29, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd6e0';
  ctx.beginPath(); ctx.arc(-r * 0.08, r * 0.08, r * 0.12, 0, TAU); ctx.fill();
  // Headlight
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(r * 1.2, -r * 0.24, r * 0.17, r * 0.1, 0.5, 0, TAU); ctx.fill();
}

/**
 * The road before and during a ride. Local x runs along the lane, 0..length; half: half its width.
 * k 0..1: warning time used up (the bright part fills it from the entry side); racing: riders are on it.
 */
export function paintRiderLane(ctx, length, half, k, time, racing = false) {
  ctx.fillStyle = `rgba(${WARN}, ${racing ? 0.1 : 0.13})`;
  ctx.fillRect(0, -half, length, half * 2);
  if (!racing) {
    ctx.fillStyle = `rgba(${WARN}, 0.2)`;
    ctx.fillRect(0, -half, length * k, half * 2);
  }
  // Kerbs
  ctx.strokeStyle = `rgba(255, 90, 110, ${racing ? 0.55 : 0.95})`;
  ctx.lineWidth = racing ? 2 : 3;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -time * 90;
  ctx.beginPath();
  ctx.moveTo(0, -half); ctx.lineTo(length, -half);
  ctx.moveTo(0, half); ctx.lineTo(length, half);
  ctx.stroke();
  ctx.setLineDash([]);
  if (racing) return;
  // Double arrows that point the way the riders will come
  ctx.lineWidth = 5;
  ctx.lineJoin = 'miter';
  const h = half * 0.5;
  for (let x = ((time * 160) % 104) - 104; x < length; x += 104) {
    for (const dx of [0, 17]) {
      const lit = x + dx < length * k;
      ctx.strokeStyle = lit ? 'rgba(255, 224, 230, 0.95)' : 'rgba(255, 90, 110, 0.6)';
      ctx.beginPath(); ctx.moveTo(x + dx, -h); ctx.lineTo(x + dx + h * 0.95, 0); ctx.lineTo(x + dx, h); ctx.stroke();
    }
  }
}

// ==================== ENEMY 2: LINKED PAIR ====================
/**
 * One hovering pylon: two ribbed spikes held apart by a bare core. r = 17.
 * The core sits on the enemy's own centre, so the wire is drawn exactly where it hurts.
 */
export function paintPylon(ctx, r, flash = false, { bob = 0, live = true } = {}) {
  shadow(ctx, r * 1.55, r * (0.6 - bob * 0.06), r * 0.18);
  ctx.fillStyle = flash ? '#ffffff' : '#26153a';
  ctx.strokeStyle = flash ? '#ff99cc' : (live ? '#ff3d8b' : '#8d2547');
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  const gap = 0.36 + bob * 0.05; // the halves breathe
  for (const s of [-1, 1]) {
    const y = (n) => s * r * (gap + n);
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, y(0)); ctx.lineTo(r * 0.42, y(0));
    ctx.lineTo(r * 0.86, y(0.2)); ctx.lineTo(r * 0.36, y(0.4));
    ctx.lineTo(r * 0.62, y(0.56)); ctx.lineTo(r * 0.22, y(0.72));
    ctx.lineTo(0, y(1.16));
    ctx.lineTo(-r * 0.22, y(0.72)); ctx.lineTo(-r * 0.62, y(0.56));
    ctx.lineTo(-r * 0.36, y(0.4)); ctx.lineTo(-r * 0.86, y(0.2));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (live) glow(ctx, 0, 0, r * 1.25, HOT);
  ctx.fillStyle = live ? HOT : '#4a2036';
  ctx.strokeStyle = live ? '#ffd6e0' : '#8d2547';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill(); ctx.stroke();
  if (live) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.15, 0, TAU); ctx.fill();
  }
}

function boltPath(ctx, ax, ay, bx, by, seed, swing) {
  const len = Math.hypot(bx - ax, by - ay);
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

/**
 * The wire between two pylon centres. mode: 'live' hurts; 'warming' does not yet (thin broken line).
 */
export function paintWire(ctx, a, b, seed, mode = 'live') {
  if (mode === 'warming') {
    ctx.strokeStyle = 'rgba(255, 150, 175, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 9]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  // Its shadow on the road, so it reads as hanging in the air
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y + 26); ctx.lineTo(b.x, b.y + 26); ctx.stroke();

  ctx.lineJoin = 'miter';
  for (const [w, color] of [[15, 'rgba(255, 10, 84, 0.22)'], [8, 'rgba(255, 10, 84, 0.6)'], [3, '#ffffff']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    boltPath(ctx, a.x, a.y, b.x, b.y, seed, 7);
    ctx.stroke();
  }
  // Loose second strand
  ctx.strokeStyle = 'rgba(255, 170, 195, 0.9)';
  ctx.lineWidth = 1.3;
  boltPath(ctx, a.x, a.y, b.x, b.y, seed + 40, 13);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

/** The moment after one pylon dies: a short stub that fizzles out */
export function paintCutWire(ctx, from, angle, seed) {
  for (const [w, color] of [[6, 'rgba(255, 10, 84, 0.45)'], [2, '#ffd6e0']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    boltPath(ctx, from.x, from.y, from.x + Math.cos(angle) * 40, from.y + Math.sin(angle) * 40 + 16, seed, 6);
    ctx.stroke();
  }
}

// ==================== BOSS: CHATTERBOX ON STAGE ====================
/** mood: 'idle' | 'sing' (rings) | 'laser' (lanes). r = 48 */
export function paintChatterbox(ctx, r, time, flash = false, mood = 'idle') {
  const beat = mood === 'sing' ? 0.5 + 0.5 * Math.sin(time * 14) : 0.2;
  const dark = flash ? '#ffffff' : '#250e23';

  // Hovering stage: two stacked decks with a row of lamps
  shadow(ctx, r * 1.38, r * 1.75, r * 0.34, 0.45);
  for (const [y, w, h, edge] of [[1.12, 1.62, 0.36, '#7a1746'], [0.93, 1.34, 0.3, '#ff0054']]) {
    ctx.fillStyle = flash ? '#ffffff' : '#160a1c';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * w, r * y); ctx.lineTo(-r * w * 0.84, r * (y - h * 0.62)); ctx.lineTo(r * w * 0.84, r * (y - h * 0.62));
    ctx.lineTo(r * w, r * y); ctx.lineTo(r * w * 0.88, r * (y + h * 0.6)); ctx.lineTo(-r * w * 0.88, r * (y + h * 0.6));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    const on = (i + 3 + Math.floor(time * 6)) % 2 === 0;
    ctx.fillStyle = on ? '#ffd6e0' : '#8d2547';
    ctx.beginPath(); ctx.arc(i * r * 0.38, r * 1.2, r * 0.055, 0, TAU); ctx.fill();
  }

  // Side horns: the old silhouette, now real loudspeakers with a cone inside
  for (const s of [-1, 1]) {
    ctx.fillStyle = dark;
    ctx.strokeStyle = '#ff0054';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * r * 0.4, -r * 0.2); ctx.lineTo(s * r * 1.5, -r * 0.78);
    ctx.lineTo(s * r * 1.34, r * 0.56); ctx.lineTo(s * r * 0.4, r * 0.28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.translate(s * r * 1.4, -r * 0.1);
    ctx.rotate(s * 0.12);
    ctx.fillStyle = flash ? '#ffffff' : '#12060f';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.25, r * 0.7, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ff5c8a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(s * r * 0.02, 0, r * (0.13 + beat * 0.04), r * (0.42 + beat * 0.08), 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ff5c8a';
    ctx.beginPath(); ctx.ellipse(s * r * 0.04, 0, r * 0.06, r * 0.17, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Crown of three aerials on the top edge
  ctx.strokeStyle = '#ff0054';
  ctx.lineWidth = 3;
  for (const [x, h] of [[-0.3, 1.12], [0, 1.32], [0.3, 1.12]]) {
    ctx.beginPath(); ctx.moveTo(r * x, -r * 0.7); ctx.lineTo(r * x * 1.35, -r * h); ctx.stroke();
    ctx.fillStyle = mood === 'laser' ? '#ffffff' : '#ff5c8a';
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

  // Woofer under the mouth
  ctx.strokeStyle = '#ff5c8a';
  ctx.beginPath(); ctx.arc(0, r * 0.47, r * (0.17 + beat * 0.03), 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ff5c8a';
  ctx.beginPath(); ctx.arc(0, r * 0.47, r * 0.07, 0, TAU); ctx.fill();

  // The yellow mouth: a level meter that talks. This is the glowing core
  glow(ctx, 0, -r * 0.18, r * 0.85, '#ff0054');
  ctx.fillStyle = '#ffbe0b';
  const bars = 9;
  for (let i = 0; i < bars; i++) {
    const level = mood === 'idle' ? 0.12 : 0.14 + 0.24 * Math.abs(Math.sin(time * 9 + i * 1.9));
    const w = (r * 1.08) / bars;
    ctx.fillRect(-r * 0.54 + i * w, -r * 0.18 - r * level, w * 0.7, r * level * 2);
  }
}

/**
 * Attack A warning and guide: two dashed rays from the stage that show where the gap will be.
 * Pale, not red: this is the way through.
 */
export function paintRingDoor(ctx, from, to, angle, half, time) {
  ctx.save();
  ctx.rotate(angle);
  const g = ctx.createRadialGradient(0, 0, from, 0, 0, to);
  g.addColorStop(0, 'rgba(150, 255, 235, 0.24)');
  g.addColorStop(1, 'rgba(150, 255, 235, 0.03)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, to, -half, half); ctx.arc(0, 0, from, half, -half, true); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(150, 255, 235, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 9]);
  ctx.lineDashOffset = -time * 60;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(half * s) * from, Math.sin(half * s) * from);
    ctx.lineTo(Math.cos(half * s) * to, Math.sin(half * s) * to);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/** One sound ring of radius R around the boss with a gap at `angle`; half: half the gap, in radians */
export function paintSoundRing(ctx, R, angle, half, time, alpha = 1) {
  ctx.save();
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const trace = (radius, wave) => {
    ctx.beginPath();
    const span = TAU - half * 2;
    const n = Math.ceil((span * R) / 4);
    for (let i = 0; i <= n; i++) {
      const a = half + (i / n) * span;
      const rr = radius + Math.sin((i / n) * Math.round((span * R) / 26) * TAU + time * 20) * wave;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
  };
  ctx.lineJoin = 'round';
  trace(R, 0); ctx.strokeStyle = 'rgba(255, 10, 84, 0.25)'; ctx.lineWidth = 18; ctx.stroke();
  trace(R, 4); ctx.strokeStyle = 'rgba(255, 10, 84, 0.85)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  trace(R - 13, 0); ctx.strokeStyle = 'rgba(255, 92, 138, 0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Door posts: the ring clearly ends here
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.rotate(half * s);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(R - 13, 0); ctx.lineTo(R + 11, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Attack B. Local x runs along the lane, 0..length. k 0..1: warning time used up
 * (the hatched part closes from both kerbs to the middle line); fired: the beam is on.
 */
export function paintLaserLane(ctx, length, half, k, time, fired = false) {
  if (fired) {
    const g = ctx.createLinearGradient(0, -half * 1.25, 0, half * 1.25);
    g.addColorStop(0, 'rgba(255, 10, 84, 0)');
    g.addColorStop(0.2, 'rgba(255, 10, 84, 0.75)');
    g.addColorStop(0.4, '#ffd6e0');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(0.6, '#ffd6e0');
    g.addColorStop(0.8, 'rgba(255, 10, 84, 0.75)');
    g.addColorStop(1, 'rgba(255, 10, 84, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, -half * 1.25, length, half * 2.5);
  } else {
    ctx.fillStyle = `rgba(${WARN}, 0.12)`;
    ctx.fillRect(0, -half, length, half * 2);
    const band = half * k;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -half, length, band); ctx.rect(0, half - band, length, band);
    ctx.clip();
    ctx.strokeStyle = `rgba(${WARN}, 0.55)`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = -half * 2; x < length + half * 2; x += 15) { ctx.moveTo(x, half); ctx.lineTo(x + half * 2, -half); }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 90, 110, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -half); ctx.lineTo(length, -half); ctx.moveTo(0, half); ctx.lineTo(length, half);
    ctx.stroke();
    // Aiming line
    ctx.strokeStyle = 'rgba(255, 224, 230, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
  }
  // Floor lamps the beam comes from
  for (const x of [0, length]) {
    ctx.save();
    ctx.translate(x, 0);
    if (fired) glow(ctx, 0, 0, half * 2, HOT);
    ctx.fillStyle = '#250e23';
    ctx.strokeStyle = '#ff0054';
    ctx.lineWidth = 3;
    drawPolygon(ctx, 0, 0, half * 0.85, 4, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, half * (fired ? 0.4 : 0.22), 0, TAU); ctx.fill();
    ctx.restore();
  }
}
