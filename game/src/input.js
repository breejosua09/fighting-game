// Keyboard input for both players, read every frame as a plain object of intents.
// Player 1: A/D move, W jump, S or holding back blocks, F punch, G kick, H special.
// Player 2: arrow keys move/jump/block, comma punch, period kick, slash special.
// Enter confirms (start / rematch), P pauses, M toggles sound. Nothing here knows
// about the match: it only reports which keys are down right now.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  punch: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  punch: 'Comma',
  kick: 'Period',
  special: 'Slash',
};

/** A fresh, all-false intent object for one player. */
function blankIntent() {
  return { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput() {
  const down = new Set();
  const pressed = new Set();
  let actions = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Enter' || event.code === 'NumpadEnter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    // Keep the page from scrolling while the players fight.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => down.clear());

  function intentFor(keys) {
    const intent = blankIntent();
    intent.left = down.has(keys.left);
    intent.right = down.has(keys.right);
    intent.jump = down.has(keys.jump);
    intent.block = down.has(keys.block);
    // Attacks fire on the press, not while held: edge-triggered from this frame's presses.
    intent.punch = pressed.has(keys.punch);
    intent.kick = pressed.has(keys.kick);
    intent.special = pressed.has(keys.special);
    return intent;
  }

  return {
    /** Both players' intents this frame. Call once per frame, before the match steps. */
    read() {
      const out = { p1: intentFor(P1_KEYS), p2: intentFor(P2_KEYS) };
      pressed.clear();
      return out;
    },
    /** One-shot actions (confirm / pause / mute) pressed since the last call. */
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
  };
}
