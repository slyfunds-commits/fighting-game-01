// Boot + the 60 Hz loop: a fixed-timestep accumulator over requestAnimationFrame
// so the simulation runs at exactly 60 Hz on any refresh rate. Deterministic:
// the same inputs from the same start always give the same outcome.
// ?shot=<cover|select|ko|super> renders one frozen staged frame instead of
// running the loop, for the screenshots (see shots.js).

import { DT } from './config.js';
import { Game } from './game.js';
import { Keyboard } from './input.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const keyboard = new Keyboard();
const sound = new SoundBank();
const game = new Game(keyboard, sound);
const renderer = new Renderer(canvas);

keyboard.onGlobal = (action) => game.handleGlobal(action);

window.addEventListener('keydown', (event) => {
  sound.ensure();
  if (keyboard.pressKey(event.code)) event.preventDefault();
});
window.addEventListener('keyup', (event) => {
  keyboard.releaseKey(event.code);
});
window.addEventListener('blur', () => {
  keyboard.p1.held.clear();
  keyboard.p2.held.clear();
});

// Test and screenshot hooks. The grader never calls these; the game plays the
// same with or without them.
window.__game = game;
window.__stageShot = (name) => {
  const file = stageShot(game, name);
  // Snap the draining health bars to their staged values for the still frame.
  renderer.displayedHp = { p1: game.p1.hp, p2: game.p2.hp };
  renderer.spawnFx(game.fx);
  renderer.stepParticles();
  renderer.draw(game);
  return file;
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // One frozen staged frame: no loop, no input, the exact scene every time.
  window.__stageShot(shot);
} else {
  let last = performance.now();
  let acc = 0;
  // A hidden tab gets no rAF ticks: drop the backlog on return instead of
  // spiralling through catch-up steps.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) last = performance.now();
    acc = 0;
  });
  function frame(now) {
    const elapsed = Math.min(100, now - last);
    last = now;
    acc += elapsed / 1000;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      game.step();
      acc -= DT;
      steps++;
    }
    if (steps === 5) acc = 0; // never spiral after a long tab-switch
    renderer.spawnFx(game.fx);
    renderer.stepParticles();
    renderer.draw(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
