// Play with a game controller (standard layout). Nothing runs until one is connected.
const A = 0, B = 1, X = 2, RT = 7, START = 9; // buttons
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DEAD_ZONE = 0.22;

const visible = (el) => el.getClientRects().length > 0;
const middle = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** The control that lies nearest in that direction */
function neighbour(from, items, [dx, dy]) {
  const at = middle(from);
  let best = null;
  let bestCost = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const c = middle(el);
    const ahead = (c.x - at.x) * dx + (c.y - at.y) * dy;
    const aside = Math.abs((c.x - at.x) * dy) + Math.abs((c.y - at.y) * dx);
    const cost = ahead + aside * (dx ? 4 : 1.5);
    if (ahead > 4 && cost < bestCost) [best, bestCost] = [el, cost];
  }
  return best;
}

/** topScreen() gives the open dialog or the title screen, or null in battle */
export function setupGamepad({ game, topScreen, togglePause }) {
  let running = false;
  let held = new Set();
  let nextStepAt = 0;
  let current = -1; // index of the controller used last
  let inUse = false; // it was used after the keyboard, mouse or finger

  const readAll = () => {
    try {
      return [...navigator.getGamepads()].filter((pad) => pad?.connected && pad.mapping === 'standard');
    } catch (_) {
      return []; // not allowed in this frame
    }
  };
  const touched = (pad) => pad.buttons.some((b) => b.pressed) || pad.axes.some((v) => Math.abs(v) > 0.5);

  function press(screen, el) {
    if (screen.classList.contains('arming')) return; // see ignoreStrayClicks()
    if (el.getAttribute('role') !== 'radio') el.click();
    else el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); // keeps the focus
  }

  function move(screen, way) {
    const items = [...screen.querySelectorAll('button, input:not([type="file"]), [role="radio"]')]
      .filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && visible(el));
    const now = document.activeElement;
    if (!items.includes(now)) {
      (screen.querySelector('.upgrade-card') || items.find((el) => el.classList.contains('primary-btn')) || items[0])?.focus();
      return;
    }
    if (now.type === 'range' && STEP[way][0]) {
      now.value = Number(now.value) + STEP[way][0] * 5;
      now.dispatchEvent(new Event('input', { bubbles: true }));
      now.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    neighbour(now, items, STEP[way])?.focus();
  }

  function useMenu(screen, pad, pressed, way, time) {
    document.documentElement.classList.add('using-gamepad');
    if (way && (!held.has(way) || time > nextStepAt)) {
      nextStepAt = time + (held.has(way) ? 130 : 380);
      move(screen, way);
    }
    const scroll = pad.axes[3] || 0;
    if (Math.abs(scroll) > DEAD_ZONE) {
      const box = [...screen.querySelectorAll('.codex-panel, .pause-build')].find((el) => visible(el) && el.scrollHeight > el.clientHeight + 1) || screen;
      box.scrollTop += scroll * 14;
    }
    if (pressed(A)) {
      if (screen.contains(document.activeElement) && document.activeElement.matches('button, input, [role="radio"]')) press(screen, document.activeElement);
      else move(screen, 'down'); // nothing chosen yet: show where we are
    } else if (pressed(B)) {
      const back = screen.querySelector('[id$="Close"], #btnResume');
      if (back) press(screen, back);
    }
  }

  function frame(time) {
    const pads = readAll();
    if (inUse && !pads.some((p) => p.index === current)) {
      inUse = false;
      game._autoPause(); // it ran out of battery in the middle of a fight
    }
    if (!pads.length) {
      running = false;
      game.stick = null;
      held = new Set();
      document.documentElement.classList.remove('using-gamepad');
      return;
    }
    requestAnimationFrame(frame);

    const mine = pads.find((p) => p.index === current);
    const pad = (mine && touched(mine) && mine) || pads.find(touched) || mine || pads[0];
    current = pad.index;
    if (touched(pad)) inUse = true;

    const down = (i) => !!pad.buttons[i]?.pressed;
    let x = (down(15) ? 1 : 0) - (down(14) ? 1 : 0) || pad.axes[0] || 0;
    let y = (down(13) ? 1 : 0) - (down(12) ? 1 : 0) || pad.axes[1] || 0;
    if (Math.hypot(x, y) < DEAD_ZONE) x = y = 0;
    const way = Math.hypot(x, y) < 0.5 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
    const pressed = (i) => down(i) && !held.has(i);

    const screen = topScreen();
    const focused = document.hasFocus();
    game.stick = focused && !screen ? { x, y } : null;
    if (focused) {
      if (pressed(START) && (game.state === 'playing' || game.state === 'paused')) togglePause();
      else if (screen) useMenu(screen, pad, pressed, way, time);
      else if (pressed(A) || pressed(X) || pressed(RT)) game.tryTriggerFullBurst();
    }

    held = new Set([A, B, X, RT, START].filter(down));
    if (way) held.add(way);
  }

  const begin = () => {
    if (running || !readAll().length) return;
    running = true;
    requestAnimationFrame(frame);
  };
  window.addEventListener('gamepadconnected', begin);
  // The mouse, finger or keyboard takes over again
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, (e) => {
      if (!e.isTrusted) return;
      inUse = false;
      document.documentElement.classList.remove('using-gamepad');
    });
  }
}
