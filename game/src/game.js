// The match: screens, round flow, timer, hitstop, combos and input dispatch.
// DOM-free on purpose — Node imports this file to playtest the simulation headlessly.
// Rendering lives in render.js, sound in audio.js, input in input.js.

import {
  FIGHTERS, METER_MAX, ROUND_TIME_FRAMES, ROUNDS_TO_WIN,
} from './config.js';
import { Fighter } from './fighter.js';
import { hitstopFor, resolveAttack, resolveBodies } from './combat.js';
import { moveFor } from './moves.js';

export const SCREENS = ['title', 'select', 'intro', 'fight', 'roundEnd', 'matchEnd'];

const P1_START_X = 440;
const P2_START_X = 840;
const INTRO_FRAMES = 186; // 3·2·1·FIGHT at 60 Hz, then the round starts.
const ROUND_END_DELAY = 110; // frames the K.O. banner hangs before the next round.

export class Game {
  constructor(keyboard, sound) {
    this.keyboard = keyboard;
    this.sound = sound || null;
    this.screen = 'title';
    this.frame = 0;
    this.selection = { p1: 'vex', p2: 'bram' };
    this.confirmed = { p1: false, p2: false };
    this.p1 = new Fighter('p1', 'vex', P1_START_X, 1);
    this.p2 = new Fighter('p2', 'bram', P2_START_X, -1);
    this.round = 1;
    this.timerFrames = ROUND_TIME_FRAMES;
    this.introFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.banner = null;
    this.winner = null;
    this.roundWinner = null;
    this.endDelay = 0;
    this.combo = { p1: { count: 0 }, p2: { count: 0 } };
    this.events = [];
    this.fx = [];
    this.paused = false;
    this.muted = false;
    this.selectCursor = { p1: 0, p2: 1 }; // index into ['vex','bram']
    this._beepedAt = -1;
  }

  fighter(player) {
    return player === 'p1' ? this.p1 : this.p2;
  }

  other(player) {
    return player === 'p1' ? this.p2 : this.p1;
  }

  playSound(name) {
    if (this.sound) this.sound.play(name);
  }

  handleGlobal(action) {
    if (action === 'mute') {
      this.muted = !this.muted;
      if (this.sound) this.sound.setMuted(this.muted);
      return;
    }
    if (action === 'pause' && this.screen === 'fight') {
      this.paused = !this.paused;
      return;
    }
    if (action !== 'confirm') return;
    if (this.sound) this.sound.ensure();
    if (this.screen === 'title') {
      this.screen = 'select';
      this.playSound('select');
    } else if (this.screen === 'select') {
      this.startMatch();
    } else if (this.screen === 'matchEnd') {
      this.startMatch();
    }
  }

  startMatch() {
    this.p1 = new Fighter('p1', this.selection.p1, P1_START_X, 1);
    this.p2 = new Fighter('p2', this.selection.p2, P2_START_X, -1);
    this.round = 1;
    this.winner = null;
    this.roundWinner = null;
    this.combo = { p1: { count: 0 }, p2: { count: 0 } };
    this.startRound();
  }

  startRound() {
    this.p1.resetForRound(P1_START_X, 1);
    this.p2.resetForRound(P2_START_X, -1);
    this.p1.fighterId = this.selection.p1;
    this.p2.fighterId = this.selection.p2;
    this.p1.maxHp = FIGHTERS[this.selection.p1].maxHp;
    this.p2.maxHp = FIGHTERS[this.selection.p2].maxHp;
    this.p1.hp = this.p1.maxHp;
    this.p2.hp = this.p2.maxHp;
    this.timerFrames = ROUND_TIME_FRAMES;
    this.introFrame = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.endDelay = 0;
    this.screen = 'intro';
    this.banner = { text: '3', frames: 60, size: 110, color: '#ffffff', pop: true };
    this._beepedAt = -1;
  }

  setBanner(text, frames, opts = {}) {
    this.banner = { text, frames, size: opts.size || 96, color: opts.color || '#ffffff', sub: opts.sub || null, pop: !!opts.pop };
  }

  // One 60 Hz step. Called by main.js on every accumulator tick.
  step() {
    this.frame++;
    this.events = [];
    this.fx = [];
    if (this.banner) {
      this.banner.frames--;
      if (this.banner.frames <= 0) this.banner = null;
    }
    if (this.shake > 0) this.shake *= 0.88;
    this.keyboard.setFrame(this.frame);

    if (this.screen === 'select') this.stepSelect();
    else if (this.screen === 'intro') this.stepIntro();
    else if (this.screen === 'fight') this.stepFight();
    else if (this.screen === 'roundEnd') this.stepRoundEnd();
  }

  stepSelect() {
    // P1 cycles with A/D, confirms with F; P2 cycles with arrows, confirms with K.
    const k = this.keyboard;
    if (k.p1.isHeld('left') || k.p1.isHeld('right')) {
      // Selection follows the held direction; the render shows the cursor live.
      this.selection.p1 = k.p1.isHeld('left') ? 'vex' : 'bram';
    }
    if (k.p2.isHeld('left') || k.p2.isHeld('right')) {
      this.selection.p2 = k.p2.isHeld('left') ? 'vex' : 'bram';
    }
    if (k.p1.consumeBufferedAttack(this.frame) === 'light') this.confirmed.p1 = true;
    if (k.p2.consumeBufferedAttack(this.frame) === 'light') this.confirmed.p2 = true;
    if (this.confirmed.p1 && this.confirmed.p2) this.startMatch();
  }

  stepIntro() {
    this.introFrame++;
    const f = this.introFrame;
    if (f === 60) {
      this.setBanner('2', 60, { size: 110, pop: true });
      this.playSound('count');
    } else if (f === 120) {
      this.setBanner('1', 60, { size: 110, pop: true });
      this.playSound('count');
    } else if (f === 170) {
      this.setBanner('FIGHT!', 40, { size: 110, color: '#ffd23f', pop: true });
      this.playSound('fight');
    }
    if (f >= INTRO_FRAMES) {
      this.screen = 'fight';
      this.banner = null;
    }
  }

  stepFight() {
    if (this.paused) return;
    // Hitstop freezes both fighters but never the input buffer: key events are
    // recorded on press (input.js), so nothing here needs to run during the freeze.
    if (this.hitstop > 0) {
      this.hitstop--;
      return;
    }
    if (this.timerFrames > 0) this.timerFrames--;
    this.tryAttacks();
    const events = this.events;
    this.p1.update(this.keyboard.p1, this.p2, FIGHTERS[this.p1.fighterId], events);
    this.p2.update(this.keyboard.p2, this.p1, FIGHTERS[this.p2.fighterId], events);
    resolveBodies(this.p1, this.p2, FIGHTERS[this.p1.fighterId], FIGHTERS[this.p2.fighterId]);
    this.resolveHits();
    // A combo ends the moment the defender is back on their feet.
    for (const [att, def] of [['p1', 'p2'], ['p2', 'p1']]) {
      const d = this.fighter(def);
      if (d.state !== 'hitstun' && d.state !== 'blockstun') this.combo[att].count = 0;
    }
    this.applyEventFeedback(events);
    if (this.p1.hp <= 0 || this.p2.hp <= 0) this.beginRoundEnd();
    else if (this.timerFrames <= 0) this.beginTimeUp();
  }

  tryAttacks() {
    for (const player of ['p1', 'p2']) {
      const f = this.fighter(player);
      const input = this.keyboard[player];
      if (!f.canAct) continue;
      // Super first: heavy+special together at full meter. Only consume the
      // pair when the meter can actually pay for it — otherwise the two
      // presses must still come out as their own attacks.
      if (f.meter >= METER_MAX && input.consumeSuperAttempt(this.frame)) {
        f.startMove('super', FIGHTERS[f.fighterId]);
        this.playSound('hitSuper');
        this.shake = Math.min(1, this.shake + 0.4);
        continue;
      }
      const action = input.consumeBufferedAttack(this.frame);
      if (!action) continue;
      const moveId = action === 'light' ? 'jab' : action === 'heavy' ? 'heavy' : 'special';
      if (!f.grounded && moveId !== 'special') {
        f.startMove('air', FIGHTERS[f.fighterId]);
      } else if ((f.crouching || input.isHeld('crouch')) && action === 'light' && f.grounded) {
        // Holding down when the light comes out = the low. Read the input, not
        // the crouch flag: the flag lags one frame behind the key press.
        // (Compare `action`, not `moveId`: light was already mapped to 'jab'.)
        f.startMove('crouch', FIGHTERS[f.fighterId]);
      } else {
        f.startMove(moveId, FIGHTERS[f.fighterId]);
      }
      if (moveId !== 'super') this.playSound('whiff');
    }
  }

  resolveHits() {
    const fx = this.fx;
    const events = this.events;
    const r1 = resolveAttack(this.p1, this.p2, FIGHTERS[this.p1.fighterId], FIGHTERS[this.p2.fighterId], this.combo.p1, fx, events);
    const r2 = resolveAttack(this.p2, this.p1, FIGHTERS[this.p2.fighterId], FIGHTERS[this.p1.fighterId], this.combo.p2, fx, events);
    for (const [result, attacker] of [[r1, this.p1], [r2, this.p2]]) {
      if (!result || !attacker.move) continue;
      this.hitstop = Math.max(this.hitstop, hitstopFor(result, attacker.move));
      if (result === 'hit') {
        this.shake = Math.min(1, this.shake + (attacker.move.hitstop >= 14 ? 0.7 : 0.35));
      }
    }
  }

  applyEventFeedback(events) {
    for (const e of events) {
      if (e.type === 'hit') {
        const move = e.move;
        this.playSound(move.hitstop >= 14 ? 'hitHeavy' : 'hitLight');
      } else if (e.type === 'blocked') {
        this.playSound('block');
      } else if (e.type === 'armoured') {
        this.playSound('armour');
      } else if (e.type === 'jump') {
        this.playSound('jump');
      }
    }
  }

  beginRoundEnd() {
    const p1Dead = this.p1.hp <= 0;
    const p2Dead = this.p2.hp <= 0;
    this.screen = 'roundEnd';
    this.endDelay = ROUND_END_DELAY;
    if (p1Dead && p2Dead) {
      this.roundWinner = 'draw';
      this.setBanner('DOUBLE K.O.', 100, { size: 88, color: '#ff5d5d', pop: true });
    } else {
      this.roundWinner = p1Dead ? 'p2' : 'p1';
      this.fighter(this.roundWinner).roundsWon++;
      this.fighter(this.roundWinner).state = 'win';
      this.setBanner('K.O.', 100, { size: 120, color: '#ffd23f', pop: true });
    }
    this.playSound('ko');
    this.shake = 1;
  }

  beginTimeUp() {
    this.screen = 'roundEnd';
    this.endDelay = ROUND_END_DELAY;
    if (this.p1.hp === this.p2.hp) {
      this.roundWinner = 'draw';
      this.setBanner('DRAW', 100, { size: 100, color: '#ffffff', sub: 'Replay the round', pop: true });
    } else {
      this.roundWinner = this.p1.hp > this.p2.hp ? 'p1' : 'p2';
      this.fighter(this.roundWinner).roundsWon++;
      this.fighter(this.roundWinner).state = 'win';
      this.setBanner('TIME UP', 100, { size: 100, color: '#ffd23f', sub: `${this.roundWinner === 'p1' ? 'PLAYER 1' : 'PLAYER 2'} takes the round`, pop: true });
    }
    this.playSound('ko');
  }

  stepRoundEnd() {
    if (this.endDelay > 0) {
      this.endDelay--;
      // The loser stays down, the winner holds the pose.
      return;
    }
    if (this.roundWinner === 'draw') {
      this.startRound();
      return;
    }
    const winner = this.fighter(this.roundWinner);
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      this.winner = this.roundWinner;
      this.screen = 'matchEnd';
      this.banner = null;
    } else {
      this.round++;
      this.startRound();
    }
  }

  // Snapshot for tests and the dossier: everything a headless check needs.
  snapshot() {
    return {
      screen: this.screen,
      frame: this.frame,
      round: this.round,
      timerFrames: this.timerFrames,
      p1: { hp: this.p1.hp, meter: this.p1.meter, state: this.p1.state, x: Math.round(this.p1.x), roundsWon: this.p1.roundsWon },
      p2: { hp: this.p2.hp, meter: this.p2.meter, state: this.p2.state, x: Math.round(this.p2.x), roundsWon: this.p2.roundsWon },
      winner: this.winner,
      roundWinner: this.roundWinner,
    };
  }
}
