// Keyboard input for both players on one keyboard, with a 4-frame input buffer.
// P1 lives on WASD + F/G/H, P2 on the arrows + J/K/L — zones far apart so four or
// more simultaneous keys do not ghost. The buffer is read during hitstop too, so an
// input pressed while the action is frozen still comes out when the freeze ends.

import { INPUT_BUFFER_FRAMES } from './config.js';

// code -> action, per player. 'back'/'forward' are resolved against facing at read time.
export const KEYMAPS = {
  p1: {
    KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'crouch',
    KeyF: 'light', KeyG: 'heavy', KeyH: 'special',
  },
  p2: {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'crouch',
    KeyJ: 'light', KeyK: 'heavy', KeyL: 'special',
  },
};

export const GLOBAL_KEYS = {
  Enter: 'confirm',
  KeyM: 'mute',
  KeyP: 'pause',
};

// One player's held keys + buffered attack presses. Frame-stamped so the buffer
// can expire presses older than INPUT_BUFFER_FRAMES.
export class PlayerInput {
  constructor() {
    this.held = new Set();
    this.buffer = []; // [{ action, frame }] newest last
    this.frame = 0;
  }

  press(action, frame) {
    this.frame = frame;
    if (action === 'light' || action === 'heavy' || action === 'special') {
      this.buffer.push({ action, frame });
      // A super is heavy+special pressed together: keep both in the buffer.
    }
  }

  hold(action, down) {
    if (down) this.held.add(action);
    else this.held.delete(action);
  }

  release(action) {
    this.held.delete(action);
  }

  // The newest buffered attack that is still fresh, or null. Consuming it removes it.
  consumeBufferedAttack(frame) {
    for (let i = this.buffer.length - 1; i >= 0; i--) {
      const entry = this.buffer[i];
      if (frame - entry.frame > INPUT_BUFFER_FRAMES) {
        this.buffer.splice(0, i + 1);
        return null;
      }
      this.buffer.splice(i, 1);
      return entry.action;
    }
    return null;
  }

  // Both heavy and special fresh in the buffer at once = a super attempt.
  consumeSuperAttempt(frame) {
    const fresh = this.buffer.filter((e) => frame - e.frame <= INPUT_BUFFER_FRAMES);
    const hasHeavy = fresh.some((e) => e.action === 'heavy');
    const hasSpecial = fresh.some((e) => e.action === 'special');
    if (!hasHeavy || !hasSpecial) return false;
    this.buffer = this.buffer.filter(
      (e) => !((e.action === 'heavy' || e.action === 'special') && frame - e.frame <= INPUT_BUFFER_FRAMES),
    );
    return true;
  }

  isHeld(action) {
    return this.held.has(action);
  }

  clearBuffer() {
    this.buffer = [];
  }
}

// The keyboard reader: one object for the whole game, fed by DOM key events in
// main.js. In tests, drive it directly with pressKey/releaseKey.
export class Keyboard {
  constructor() {
    this.p1 = new PlayerInput();
    this.p2 = new PlayerInput();
    this.global = new Set();
    this.frame = 0;
    this.onGlobal = null; // (action) => void, set by main.js for Enter/M/P
  }

  setFrame(frame) {
    this.frame = frame;
    this.p1.frame = frame;
    this.p2.frame = frame;
    // Drop presses older than the buffer even when nobody consumes them, so a
    // stale press can never fire minutes after it was made.
    for (const input of [this.p1, this.p2]) {
      input.buffer = input.buffer.filter((e) => frame - e.frame <= INPUT_BUFFER_FRAMES);
    }
  }

  // Returns true when the key belongs to the game (so main.js can preventDefault).
  pressKey(code) {
    if (GLOBAL_KEYS[code]) {
      if (!this.global.has(code)) {
        this.global.add(code);
        if (this.onGlobal) this.onGlobal(GLOBAL_KEYS[code]);
      }
      return true;
    }
    for (const [player, map] of [['p1', KEYMAPS.p1], ['p2', KEYMAPS.p2]]) {
      const action = map[code];
      if (!action) continue;
      const input = player === 'p1' ? this.p1 : this.p2;
      if (action === 'light' || action === 'heavy' || action === 'special') {
        input.press(action, this.frame);
      } else {
        input.hold(action, true);
      }
      return true;
    }
    return false;
  }

  releaseKey(code) {
    if (GLOBAL_KEYS[code]) {
      this.global.delete(code);
      return true;
    }
    for (const [player, map] of [['p1', KEYMAPS.p1], ['p2', KEYMAPS.p2]]) {
      const action = map[code];
      if (!action) continue;
      const input = player === 'p1' ? this.p1 : this.p2;
      input.release(action);
      return true;
    }
    return false;
  }

  // Scripted input for tests and screenshot staging: press an attack this frame.
  scriptAttack(player, action) {
    (player === 'p1' ? this.p1 : this.p2).press(action, this.frame);
  }

  // Scripted hold for tests: hold a direction key.
  scriptHold(player, action, down) {
    (player === 'p1' ? this.p1 : this.p2).hold(action, down);
  }
}
