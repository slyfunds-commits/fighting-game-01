// The fighter: one small state machine per player.
// States: idle, walk, jump, crouch, attack, blockstun, hitstun, ko, win, intro.
// The simulation is deterministic: no Math.random here, only frame counters and
// the numbers in config.js. Rendering and particles live in render.js.

import {
  ARENA_LEFT, ARENA_RIGHT, DT, GRAVITY, GROUND_Y, METER_MAX,
} from './config.js';
import { moveFor, moveTotalFrames } from './moves.js';

export class Fighter {
  constructor(player, fighterId, x, facing) {
    this.player = player; // 'p1' | 'p2'
    this.fighterId = fighterId; // 'vex' | 'bram'
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.hp = 100;
    this.maxHp = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.moveId = null;
    this.move = null;
    this.attackFrame = 0;
    this.attackHitsLanded = 0;
    this.armourSpent = false;
    this.roundsWon = 0;
    this.flash = 0; // hit-flash frames remaining
    this.blocking = false;
    this.crouching = false;
    this.koFrame = 0;
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.moveId = null;
    this.move = null;
    this.attackFrame = 0;
    this.attackHitsLanded = 0;
    this.armourSpent = false;
    this.flash = 0;
    this.blocking = false;
    this.crouching = false;
    this.koFrame = 0;
  }

  heightNow(def) {
    return this.crouching ? def.crouchHeight : def.height;
  }

  // The hurtbox: the body the opponent's hitbox must overlap. Feet-anchored.
  hurtbox(def) {
    const h = this.heightNow(def);
    return { x: this.x - def.width / 2, y: this.y - h, w: def.width, h };
  }

  get grounded() {
    return this.y >= GROUND_Y;
  }

  get canAct() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'jump';
  }

  // Holding away from the opponent while grounded and neutral = blocking.
  // Standing block stops mids and highs; crouch block (down + away) stops lows too.
  updateBlocking(input, opponent) {
    if (!this.grounded || !this.canAct) {
      this.blocking = false;
      return;
    }
    const away = this.facing > 0 ? 'left' : 'right';
    const holdingAway = input.isHeld(away);
    const holdingDown = input.isHeld('crouch');
    this.blocking = holdingAway;
    this.crouching = holdingDown && (this.state === 'crouch' || this.state === 'idle' || this.state === 'walk');
    if (this.crouching && this.state !== 'crouch') {
      this.state = 'crouch';
      this.stateFrame = 0;
    }
    if (!this.crouching && this.state === 'crouch') {
      this.state = 'idle';
      this.stateFrame = 0;
    }
  }

  startMove(moveId, def) {
    this.moveId = moveId;
    this.move = moveFor(this.fighterId, moveId);
    this.attackFrame = 0;
    this.attackHitsLanded = 0;
    this.armourSpent = false;
    this.state = 'attack';
    this.stateFrame = 0;
    this.crouching = moveId === 'crouch';
    this.blocking = false;
    if (moveId === 'super') this.meter = 0;
    return this.move;
  }

  // Apply a hit: stun, damage, knockback, meter. Called by combat.js.
  // Returns 'blocked' | 'hit' | 'armoured' so combat can spawn the right feedback.
  applyHit(move, attacker, events) {
    if (this.state === 'ko') return 'hit';
    const fromLeft = attacker.x < this.x;
    const dir = fromLeft ? 1 : -1;
    if (this.blocking) {
      const lowBlocked = move.kind === 'low' ? this.crouching : true;
      if (lowBlocked) {
        this.state = 'blockstun';
        this.stateFrame = 0;
        this.stunFrames = move.blockstun;
        this.vx = dir * move.push * 0.45;
        this.meter = Math.min(METER_MAX, this.meter + 2);
        events.push({ type: 'blocked', fighter: this, move, chip: 0 });
        return 'blocked';
      }
    }
    // Armour absorbs one hit on armoured moves, without interrupting the swing.
    if (this.state === 'attack' && this.move && this.move.armour && !this.armourSpent) {
      this.armourSpent = true;
      this.flash = 4;
      events.push({ type: 'armoured', fighter: this, move });
      return 'armoured';
    }
    this.state = 'hitstun';
    this.stateFrame = 0;
    this.stunFrames = move.hitstun;
    this.vx = dir * move.push;
    this.flash = 5;
    events.push({ type: 'hit', fighter: this, move });
    return 'hit';
  }

  applyDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0 && this.state !== 'ko') {
      this.state = 'ko';
      this.stateFrame = 0;
      this.koFrame = 0;
      this.vx = 0;
      this.vy = 0;
    }
  }

  addMeter(amount) {
    this.meter = Math.min(METER_MAX, this.meter + amount);
  }

  // One simulation step. `input` is this fighter's PlayerInput, `opponent` the other
  // fighter, `events` collects this frame's happenings for combat/render/audio.
  update(input, opponent, def, events) {
    this.stateFrame++;
    if (this.flash > 0) this.flash--;

    // Face the opponent whenever neutral and grounded.
    if (this.grounded && this.canAct) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    switch (this.state) {
      case 'idle':
      case 'walk': {
        this.updateBlocking(input, opponent);
        const toward = this.facing > 0 ? 'right' : 'left';
        const away = this.facing > 0 ? 'left' : 'right';
        let dir = 0;
        if (input.isHeld(toward)) dir = this.facing;
        else if (input.isHeld(away)) dir = -this.facing;
        if (input.isHeld('jump') && this.grounded) {
          this.vy = def.jumpVelocity;
          this.y += this.vy * DT;
          this.state = 'jump';
          this.stateFrame = 0;
          this.blocking = false;
          this.crouching = false;
          events.push({ type: 'jump', fighter: this });
          break;
        }
        this.vx = dir * def.walkSpeed;
        this.state = dir !== 0 && !this.blocking ? 'walk' : 'idle';
        if (this.crouching) this.state = 'crouch';
        break;
      }
      case 'crouch': {
        this.updateBlocking(input, opponent);
        if (input.isHeld('jump') && this.grounded) {
          this.vy = def.jumpVelocity;
          this.y += this.vy * DT;
          this.state = 'jump';
          this.stateFrame = 0;
          this.crouching = false;
          this.blocking = false;
          events.push({ type: 'jump', fighter: this });
        }
        this.vx = 0;
        break;
      }
      case 'jump': {
        const toward = this.facing > 0 ? 'right' : 'left';
        const away = this.facing > 0 ? 'left' : 'right';
        let dir = 0;
        if (input.isHeld(toward)) dir = this.facing;
        else if (input.isHeld(away)) dir = -this.facing;
        this.vx = dir * def.walkSpeed * 0.8;
        break;
      }
      case 'attack': {
        this.attackFrame++;
        // Gale Rush lunges forward through its active frames.
        if (this.move && this.move.lunge && this.attackFrame >= this.move.startup
            && this.attackFrame < this.move.startup + this.move.active) {
          this.vx = this.move.lunge * this.facing;
        } else if (this.grounded) {
          this.vx = 0;
        }
        if (this.attackFrame >= moveTotalFrames(this.move)) {
          // Landing from an air attack: the recovery already counted in the air.
          this.moveId = null;
          this.move = null;
          this.attackFrame = 0;
          this.state = this.grounded ? 'idle' : 'jump';
          this.stateFrame = 0;
        }
        break;
      }
      case 'hitstun':
      case 'blockstun': {
        this.vx *= 0.82;
        if (this.stateFrame >= this.stunFrames) {
          this.state = 'idle';
          this.stateFrame = 0;
        }
        break;
      }
      case 'ko': {
        this.koFrame++;
        this.vx *= 0.85;
        break;
      }
      case 'win':
      case 'intro': {
        this.vx = 0;
        break;
      }
      default:
        break;
    }

    // Gravity + landing.
    if (!this.grounded || this.vy !== 0) {
      this.vy += GRAVITY * DT;
      this.y += this.vy * DT;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateFrame = 0;
          events.push({ type: 'land', fighter: this });
        }
      }
    }

    // Horizontal motion + arena clamp. Fighters never leave the arena.
    this.x += this.vx * DT;
    const half = def.width / 2;
    if (this.x < ARENA_LEFT + half) this.x = ARENA_LEFT + half;
    if (this.x > ARENA_RIGHT - half) this.x = ARENA_RIGHT - half;
  }

  // Stun lengths are set by applyHit; this setter keeps the countdown honest.
  set stunFrames(n) {
    this._stunFrames = n;
  }

  get stunFrames() {
    return this._stunFrames || 0;
  }
}
