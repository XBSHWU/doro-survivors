// Three short hints in somebody's very first run, each gone as soon as they have done it.
const HINTS = [
  { key: 'hintMove', ready: () => true, done: (g, from) => Math.hypot(g.player.x - from.x, g.player.y - from.y) > 90, atMost: 12 },
  { key: 'hintGems', ready: (g) => g.gems.length > 0, done: (g) => g.player.level > 1, atMost: 12 },
  { key: 'hintBurst', ready: (g) => g.player.burstCharge >= 100, done: (g) => g.player.burstTimer > 0, atMost: 15 },
];

let step = HINTS.length;
let since = null; // { time, x, y } when the present hint appeared

export function startHints(wanted) {
  step = wanted ? 0 : HINTS.length;
  since = null;
}

/** Text key of the hint to show now, or null */
export function currentHint(game) {
  if (step >= HINTS.length) return null;
  const hint = HINTS[step];
  if (!since && hint.ready(game)) since = { time: game.time, x: game.player.x, y: game.player.y };
  if (!since) return null;
  if (hint.done(game, since) || game.time - since.time > hint.atMost) {
    step += 1;
    since = null;
    return null;
  }
  return hint.key;
}
