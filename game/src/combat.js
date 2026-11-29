// Combat: hitbox vs hurtbox, hitstop, damage scaling, meter, body collision.
// One hitbox and one hurtbox per active frame — the genre's whole contract.
// Hitstop freezes both fighters but never the input buffer: the game reads inputs
// every frame regardless of hitstop, so follow-ups never get eaten.

import { BODY_PUSH, GROUND_Y, METER_MAX } from './config.js';
import { chipDamage, comboScale } from './config.js';
import { moveHitbox, moveIsActive } from './moves.js';

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Resolve one attacker's active frames against the defender this frame.
// `combo` is the attacker's running combo count (mutated here); `fx` collects
// render/audio feedback: { type: 'spark'|'blockSpark'|'flash', x, y, dir, big }.
// Returns 'hit' | 'blocked' | 'armoured' | null.
export function resolveAttack(attacker, defender, attackerDef, defenderDef, combo, fx, events) {
  if (attacker.state !== 'attack' || !attacker.move) return null;
  const move = attacker.move;
  if (!moveIsActive(move, attacker.attackFrame)) return null;
  // Super lands up to `hits` times, once per slice of its active frames.
  const slices = move.hits || 1;
  const sliceLen = Math.max(1, Math.floor(move.active / slices));
  const sliceIndex = Math.floor((attacker.attackFrame - move.startup) / sliceLen);
  if (attacker.attackHitsLanded > sliceIndex) return null;
  if (defender.state === 'ko') return null;

  const hitbox = moveHitbox(move, attacker.attackFrame, attacker, attackerDef);
  if (!hitbox) return null;
  const hurtbox = defender.hurtbox(defenderDef);
  if (!rectsOverlap(hitbox, hurtbox)) return null;

  attacker.attackHitsLanded = sliceIndex + 1;
  const contactX = attacker.facing > 0 ? hitbox.x + hitbox.w : hitbox.x;
  const contactY = hitbox.y + hitbox.h / 2;
  const result = defender.applyHit(move, attacker, events);
  if (result === 'armoured') {
    fx.push({ type: 'armourSpark', x: contactX, y: contactY, dir: attacker.facing, big: false });
    return 'armoured';
  }
  if (result === 'blocked') {
    const chip = chipDamage(move);
    if (chip > 0) defender.applyDamage(chip);
    attacker.addMeter(4);
    fx.push({ type: 'blockSpark', x: contactX, y: contactY, dir: attacker.facing, big: move.hitstop >= 14 });
    return 'blocked';
  }
  // A clean hit: damage with combo scaling, meter for both sides.
  combo.count++;
  const scaled = Math.max(1, Math.round(move.damage * comboScale(combo.count)));
  defender.applyDamage(scaled);
  attacker.addMeter(move.meter || 8);
  defender.addMeter(5);
  fx.push({
    type: 'spark', x: contactX, y: contactY, dir: attacker.facing,
    big: move.hitstop >= 14, super: attacker.moveId === 'super',
  });
  events.push({ type: 'damage', attacker, defender, amount: scaled, combo: combo.count });
  return 'hit';
}

// Hitstop: how many frames the whole fight freezes after a connecting hit.
// Both fighters freeze; the input buffer keeps being read (see game.js).
export function hitstopFor(result, move) {
  if (result === 'blocked') return Math.max(3, Math.floor(move.hitstop / 2));
  if (result === 'armoured') return 4;
  return move.hitstop;
}

// Keep two bodies from passing through each other: push apart equally when their
// hurtboxes overlap on the ground. Fighters never leave the arena (fighter.js clamps).
export function resolveBodies(a, b, aDef, bDef) {
  const boxA = a.hurtbox(aDef);
  const boxB = b.hurtbox(bDef);
  if (!rectsOverlap(boxA, boxB)) return;
  if (a.state === 'ko' || b.state === 'ko') return;
  const overlap = Math.min(boxA.x + boxA.w, boxB.x + boxB.w) - Math.max(boxA.x, boxB.x);
  if (overlap <= 0) return;
  const push = (overlap / 2 + 1) * (a.x < b.x ? -1 : 1);
  a.x += push;
  b.x -= push;
  // Re-clamp after the push.
  const halfA = aDef.width / 2;
  const halfB = bDef.width / 2;
  a.x = Math.max(60 + halfA, Math.min(1220 - halfA, a.x));
  b.x = Math.max(60 + halfB, Math.min(1220 - halfB, b.x));
}

// A tiny seeded RNG for particles only — the simulation never uses it, so the
// fight stays deterministic while the sparks still vary per effect.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { GROUND_Y, METER_MAX, BODY_PUSH };
