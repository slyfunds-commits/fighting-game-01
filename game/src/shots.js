// Screenshot staging: deterministic scenes for the four screenshots.
// Each shot sets the game's state directly — positions, health, timer, sparks —
// so the same URL always renders the same frame. The game itself is never
// edited for a shot: these are real renders of the game's own code, frozen at a
// chosen moment. Staged through ?shot=<name> or window.__stageShot(name).

import { FIGHTERS } from './config.js';
import { moveFor } from './moves.js';function setAttack(fighter, moveId, attackFrame) {
  fighter.moveId = moveId;
  fighter.move = moveFor(fighter.fighterId, moveId);
  fighter.attackFrame = attackFrame;
  fighter.attackHitsLanded = 0;
  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.crouching = false;
  fighter.blocking = false;
}

function setHitstun(fighter, stunFrames, frameInto) {
  fighter.state = 'hitstun';
  fighter.stateFrame = frameInto;
  fighter.stunFrames = stunFrames;
  // No hit-flash in a staged still: the flash is a 5-frame blink in live play,
  // but frozen it would bleach the fighter white and hide their colours.
  fighter.flash = 0;
  fighter.blocking = false;
}

export function stageShot(game, name) {
  const p1 = game.p1;
  const p2 = game.p2;
  game.hitstop = 0;
  game.shake = 0;
  game.fx = [];
  game.banner = null;
  game.paused = false;

  if (name === 'cover' || name === '1-fight') {
    // Mid-fight: Vex's Tempest Thrust connecting, Bram reeling, sparks flying,
    // P2's bar visibly drained, timer running, meters building.
    game.screen = 'fight';
    game.round = 1;
    game.timerFrames = 47 * 60;
    p1.fighterId = 'vex';
    p2.fighterId = 'bram';
    p1.resetForRound(560, 1);
    p2.resetForRound(690, -1);
    p1.hp = 100;
    p2.hp = 62;
    p1.meter = 65;
    p2.meter = 40;
    setAttack(p1, 'heavy', 12); // second active frame of the thrust (startup 11)
    setHitstun(p2, 18, 6);
    p2.vx = 200;
    game.shake = 0.45;
    game.fx.push({ type: 'spark', x: 668, y: 500, dir: 1, big: true, super: false });
    game.fx.push({ type: 'spark', x: 660, y: 480, dir: 1, big: false, super: false });
    return '1-fight.jpg';
  }

  if (name === 'select' || name === '2-select') {
    game.screen = 'select';
    game.selection = { p1: 'vex', p2: 'bram' };
    game.confirmed = { p1: true, p2: false };
    return '2-select.jpg';
  }

  if (name === 'ko' || name === '3-ko') {
    // K.O. moment: Bram down, Vex in her win pose, K.O. banner, pips 1–0.
    game.screen = 'roundEnd';
    game.round = 1;
    game.roundWinner = 'p1';
    game.timerFrames = 23 * 60;
    p1.fighterId = 'vex';
    p2.fighterId = 'bram';
    p1.resetForRound(560, 1);
    p2.resetForRound(720, -1);
    p1.hp = 58;
    p2.hp = 0;
    p1.meter = 80;
    p2.meter = 55;
    p1.roundsWon = 1;
    p2.roundsWon = 0;
    p1.state = 'win';
    p1.stateFrame = 40;
    p2.state = 'ko';
    p2.stateFrame = 0;
    p2.koFrame = 30;
    game.setBanner('K.O.', 100, { size: 120, color: '#ffd23f', pop: true });
    game.shake = 0.3;
    return '3-ko.jpg';
  }

  if (name === 'super' || name === '4-super') {
    // A super landing: Vex's Tempest Flurry mid-flurry, Bram in hitstun under a
    // burst of magenta sparks, Vex's meter spent, Bram's bar nearly gone.
    game.screen = 'fight';
    game.round = 2;
    game.timerFrames = 31 * 60;
    p1.fighterId = 'vex';
    p2.fighterId = 'bram';
    p1.resetForRound(540, 1);
    p2.resetForRound(660, -1);
    p1.hp = 74;
    p2.hp = 40;
    p1.meter = 0;
    p2.meter = 70;
    p1.roundsWon = 1;
    p2.roundsWon = 0;
    setAttack(p1, 'super', 12); // second hit of the flurry
    p1.attackHitsLanded = 1;
    setHitstun(p2, 16, 4);
    p2.vx = 260;
    game.shake = 0.8;
    game.setBanner('TEMPEST FLURRY!', 100, { size: 64, color: '#ff5df2', pop: true });
    game.fx.push({ type: 'spark', x: 648, y: 490, dir: 1, big: true, super: true });
    game.fx.push({ type: 'spark', x: 660, y: 450, dir: 1, big: true, super: true });
    return '4-super.jpg';
  }

  throw new Error(`unknown shot: ${name}`);
}

export const SHOT_NAMES = ['cover', 'select', 'ko', 'super'];
