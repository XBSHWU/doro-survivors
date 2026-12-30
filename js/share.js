// A picture of a finished run, drawn in the browser. It goes nowhere unless the player sends it.
import { WEAPONS, PASSIVES, MAPS, CHARACTERS } from './config.js';
import { drawBattlefield, drawDoro, drawMandarin } from './sprites.js';
import { offerDownload } from './backup.js';

const W = 1200;
const H = 630;

/** run: a run summary; texts: { title, badge, mode, date, stats: [[label, value], ...] } */
export function drawRunCard(run, texts, { lang, customImg }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const map = MAPS.find((m) => m.id === run.mapId);
  const char = CHARACTERS.find((c) => c.id === run.charId);
  const write = (text, x, y, size, color, width = Infinity) => {
    ctx.font = `900 ${size}px "Inter", "Noto Sans TC", sans-serif`;
    ctx.fillStyle = color;
    const wide = ctx.measureText(text).width;
    if (wide > width) ctx.font = `900 ${Math.floor((size * width) / wide)}px "Inter", "Noto Sans TC", sans-serif`;
    ctx.fillText(text, x, y);
  };

  // Safari before 16 has no round corners here
  const box = (...args) => (ctx.roundRect ? ctx.roundRect(...args) : ctx.rect(...args.slice(0, 4)));

  drawBattlefield(ctx, 120, 80, W, H, 3, 0, run.mapId);
  const shade = ctx.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, 'rgba(22, 15, 40, 0.15)');
  shade.addColorStop(0.42, 'rgba(22, 15, 40, 0.86)');
  shade.addColorStop(1, 'rgba(22, 15, 40, 0.94)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(235, 330, 30, 235, 330, 260);
  glow.addColorStop(0, `${char.color}88`);
  glow.addColorStop(1, `${char.color}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 40, 520, 580);
  drawMandarin(ctx, 88, 505, 34, 0.5, false);
  drawMandarin(ctx, 392, 172, 26, -0.4, run.victory);
  drawDoro(ctx, 235, 345, { scale: 6, facing: 1, moving: false, variant: char.variant, burstActive: run.victory, time: 1.2, customImg });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  write(texts.title, 470, 82, 30, '#ff9fd0', 670);
  write(texts.badge, 466, 168, 82, run.victory ? '#ffd166' : '#ff6e8a', 670);
  write(`${map.icon} ${map.name[lang]}　${texts.mode}`, 470, 218, 26, '#e9dcf5', 670);
  write(char.name[lang], 470, 256, 26, char.color, 670);

  texts.stats.forEach(([label, value], i) => {
    const x = 470 + i * 170;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    box(x, 286, 158, 104, 16);
    ctx.fill();
    write(label, x + 14, 320, 19, '#b8a4cc', 130);
    write(value, x + 14, 368, 36, '#ffffff', 130);
  });

  const items = [
    ...Object.entries(run.weapons).map(([id, w]) => [w.evolved ? WEAPONS[id].evolvedIcon : WEAPONS[id].icon, w.evolved ? '★' : w.level, w.evolved]),
    ...Object.entries(run.passives).map(([id, level]) => [PASSIVES[id].icon, level, false]),
  ];
  const step = Math.min(84, 680 / Math.max(6, Math.ceil(items.length / 2)));
  items.forEach(([icon, level, evolved], i) => {
    const x = 470 + (i % 6) * step * 1.35;
    const y = 418 + Math.floor(i / 6) * 78;
    ctx.fillStyle = evolved ? 'rgba(255, 209, 102, 0.28)' : 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    box(x, y, step * 1.25, 68, 14);
    ctx.fill();
    ctx.font = '36px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(icon, x + 10, y + 47);
    write(String(level), x + 62, y + 45, 24, evolved ? '#ffd166' : '#b8a4cc');
  });
  write(texts.date, 40, 596, 20, 'rgba(255, 255, 255, 0.7)');
  return canvas;
}

/** Phones open their share sheet, everything else saves the file. Resolves to false when it failed. */
export async function shareRunCard(canvas, name) {
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  if (!blob) return false;
  const file = new File([blob], name, { type: 'image/png' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (err) {
      if (err.name === 'AbortError') return true; // closed without choosing
    }
  }
  offerDownload(blob, name);
  return true;
}
