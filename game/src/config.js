// Ember & Gale — shared constants, fighter stats and the published frame-data table.
// Everything the simulation needs lives here so the other modules stay small and honest.
// Units: pixels, seconds, frames at 60 Hz. All frame data is real: the combat module
// reads these exact numbers, and the table in README.md is generated from them.

export const FPS = 60;
export const DT = 1 / FPS;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;
export const ROUND_TIME_FRAMES = 60 * FPS;
export const ROUNDS_TO_WIN = 2;
export const INPUT_BUFFER_FRAMES = 4;
export const METER_MAX = 100;
export const METER_ON_HIT_DEALT = 8;
export const METER_ON_BLOCK_DEALT = 4;
export const METER_ON_HIT_TAKEN = 5;
export const METER_ON_BLOCK_TAKEN = 2;
export const SUPER_COST = 100;

// Physics pair the study settled on: jump 500 px/s against gravity 1400 px/s^2.
export const GRAVITY = 1400;
export const BODY_PUSH = 420;

// A move is one row of the published frame-data table. Times are in frames.
// advantageOnHit / advantageOnBlock are computed from the same numbers:
//   advantage = stun - (recovery + active - 1), hit landing on the first active frame.
export function moveAdvantage(move, stun) {
  return stun - (move.recovery + move.active - 1);
}

export const FIGHTERS = {
  vex: {
    id: 'vex',
    name: 'VEX',
    title: 'the Gale Duelist',
    archetype: 'Fast glass cannon — long reach, low damage, quick on her feet.',
    colors: { main: '#2fd8c8', dark: '#0f7d74', light: '#a5f2e8', trim: '#e8fff9', skin: '#f2c9a0' },
    walkSpeed: 340,
    jumpVelocity: -520,
    maxHp: 100,
    height: 186,
    width: 78,
    crouchHeight: 122,
    mechanic: 'Gale Rush lunges across the arena; her long thrust out-ranges Bram by a full step.',
    tag: 'Long reach · Gale Rush lunges',
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Ember Brawler',
    archetype: 'Slow tank — short reach, heavy damage, armour on his big swings.',
    colors: { main: '#ff7a2f', dark: '#a83c08', light: '#ffc46b', trim: '#fff3e0', skin: '#e8a878' },
    walkSpeed: 250,
    jumpVelocity: -470,
    maxHp: 100,
    height: 178,
    width: 96,
    crouchHeight: 126,
    mechanic: 'Armour on Magma Hammer and Ember Slam — he walks through one hit to land his own.',
    tag: 'Armour · hits like a truck',
  },
};

// Frame data: startup / active / recovery, damage, reach, stun, hitstop, pushback.
// Hitstop is scaled by strength: light 7f, crouch 8f, heavy 14f, special 16f, super 18f.
export const MOVES = {
  vex: {
    jab: {
      name: 'Gale Jab', kind: 'mid', startup: 4, active: 3, recovery: 7,
      damage: 5, range: 78, hitstun: 12, blockstun: 7, hitstop: 7, push: 120, meter: 8,
    },
    heavy: {
      name: 'Tempest Thrust', kind: 'mid', startup: 11, active: 4, recovery: 14,
      damage: 11, range: 108, hitstun: 18, blockstun: 11, hitstop: 14, push: 260, meter: 10,
    },
    special: {
      name: 'Gale Rush', kind: 'mid', startup: 8, active: 6, recovery: 20,
      damage: 14, range: 130, hitstun: 20, blockstun: 13, hitstop: 16, push: 320,
      meter: 12, lunge: 430,
    },
    crouch: {
      name: 'Low Gust', kind: 'low', startup: 7, active: 3, recovery: 11,
      damage: 6, range: 72, hitstun: 13, blockstun: 8, hitstop: 8, push: 150, meter: 8,
    },
    air: {
      name: 'Diving Gale', kind: 'mid', startup: 5, active: 6, recovery: 8,
      damage: 7, range: 70, hitstun: 12, blockstun: 8, hitstop: 8, push: 180, meter: 8,
    },
    super: {
      name: 'Tempest Flurry', kind: 'mid', startup: 10, active: 18, recovery: 28,
      damage: 9, hits: 3, range: 120, hitstun: 16, blockstun: 12, hitstop: 18, push: 300, meter: 0,
    },
  },
  bram: {
    jab: {
      name: 'Ember Jab', kind: 'mid', startup: 5, active: 3, recovery: 8,
      damage: 6, range: 66, hitstun: 13, blockstun: 8, hitstop: 7, push: 140, meter: 8,
    },
    heavy: {
      name: 'Magma Hammer', kind: 'mid', startup: 14, active: 5, recovery: 16,
      damage: 15, range: 88, hitstun: 22, blockstun: 14, hitstop: 14, push: 340,
      meter: 10, armour: true,
    },
    special: {
      name: 'Ember Slam', kind: 'mid', startup: 13, active: 5, recovery: 22,
      damage: 17, range: 96, hitstun: 22, blockstun: 14, hitstop: 16, push: 380,
      meter: 12, armour: true,
    },
    crouch: {
      name: 'Low Ember', kind: 'low', startup: 8, active: 3, recovery: 12,
      damage: 7, range: 66, hitstun: 14, blockstun: 8, hitstop: 8, push: 160, meter: 8,
    },
    air: {
      name: 'Ember Drop', kind: 'mid', startup: 6, active: 6, recovery: 8,
      damage: 8, range: 66, hitstun: 12, blockstun: 8, hitstop: 8, push: 200, meter: 8,
    },
    super: {
      name: 'Magma Quake', kind: 'mid', startup: 16, active: 8, recovery: 32,
      damage: 30, hits: 1, range: 130, hitstun: 24, blockstun: 14, hitstop: 18, push: 420,
      meter: 0, armour: true,
    },
  },
};

// Chip damage when a heavy or special is blocked. Lights and crouch attacks chip nothing.
export function chipDamage(move) {
  if (move === MOVES.vex.heavy || move === MOVES.bram.heavy) return 1;
  if (move === MOVES.vex.special || move === MOVES.bram.special) return 1;
  if (move === MOVES.vex.super || move === MOVES.bram.super) return 2;
  return 0;
}

// Combo damage scaling: the 1st and 2nd hits of a combo deal full damage, then it decays.
export function comboScale(comboCount) {
  if (comboCount <= 2) return 1;
  if (comboCount === 3) return 0.8;
  if (comboCount === 4) return 0.6;
  return 0.4;
}
