// Move lookup and the published frame-data table.
// The table the README prints is generated from config.js by frameDataTable(), so the
// numbers the players read are always the numbers the simulation actually uses.

import { FIGHTERS, MOVES, moveAdvantage } from './config.js';

// Every move a fighter can perform, in the order the table lists them.
export const MOVE_ORDER = ['jab', 'heavy', 'special', 'crouch', 'air', 'super'];

export function moveFor(fighterId, moveId) {
  return MOVES[fighterId][moveId];
}

export function fighterDef(fighterId) {
  return FIGHTERS[fighterId];
}

// Total frames of a move from its first startup frame to full recovery.
export function moveTotalFrames(move) {
  return move.startup + move.active + move.recovery;
}

// Is this move in its active (hitting) frames? attackFrame counts from 0 at startup.
export function moveIsActive(move, attackFrame) {
  return attackFrame >= move.startup && attackFrame < move.startup + move.active;
}

// Armour window: armoured moves absorb one hit from their first startup frame
// through their last active frame.
export function moveHasArmour(move, attackFrame) {
  return !!move.armour && attackFrame < move.startup + move.active;
}

// The hitbox of a move on a given attack frame, in world coordinates.
// The box starts at the attacker's front edge and reaches `range` forward.
// Lows ride low, mids ride the torso, supers reach a little higher.
export function moveHitbox(move, attackFrame, attacker, attackerDef) {
  if (!moveIsActive(move, attackFrame)) return null;
  const reach = move.range;
  const half = attackerDef.width / 2;
  const front = attacker.facing > 0 ? attacker.x + half : attacker.x - half;
  const x = attacker.facing > 0 ? front : front - reach;
  const top = move.kind === 'low' ? 520 : 430;
  const bottom = move.kind === 'low' ? 600 : 560;
  return { x, y: top, w: reach, h: bottom - top };
}

// One row of the published frame-data table, with advantages computed from the
// same numbers the simulation uses (hit lands on the first active frame).
export function frameDataRow(fighterId, moveId) {
  const move = MOVES[fighterId][moveId];
  return {
    fighter: fighterId,
    move: moveId,
    name: move.name,
    kind: move.kind,
    startup: move.startup,
    active: move.active,
    recovery: move.recovery,
    total: moveTotalFrames(move),
    damage: move.damage,
    hits: move.hits || 1,
    range: move.range,
    onHit: moveAdvantage(move, move.hitstun),
    onBlock: moveAdvantage(move, move.blockstun),
    armour: !!move.armour,
  };
}

export function frameDataTable() {
  const rows = [];
  for (const fighterId of Object.keys(FIGHTERS)) {
    for (const moveId of MOVE_ORDER) rows.push(frameDataRow(fighterId, moveId));
  }
  return rows;
}

// Human-readable table, one line per move, for the README and the in-game help.
export function frameDataText() {
  const lines = ['Fighter | Move | Kind | Start | Active | Recov | Dmg | Range | OnHit | OnBlock | Armour'];
  for (const row of frameDataTable()) {
    lines.push(
      `${row.fighter} | ${row.name} | ${row.kind} | ${row.startup} | ${row.active} | ` +
      `${row.recovery} | ${row.damage}${row.hits > 1 ? 'x' + row.hits : ''} | ${row.range} | ` +
      `${row.onHit >= 0 ? '+' : ''}${row.onHit} | ${row.onBlock >= 0 ? '+' : ''}${row.onBlock} | ` +
      `${row.armour ? 'yes' : 'no'}`,
    );
  }
  return lines.join('\n');
}
