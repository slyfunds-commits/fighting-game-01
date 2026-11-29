# Ember & Gale — Duel of the Twin Storms

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/slyfunds-commits/fighting-game-01/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/slyfunds-commits/fighting-game-01/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for the [best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) on [make.fun](https://make.fun/r/t2zg4r38). Two fighters, one keyboard, best of 3, 60-second rounds. Vanilla JavaScript + HTML5 Canvas 2D, fixed 60 Hz deterministic simulation, no engine, no external assets, procedural vector art and synthesized WebAudio sound.

## The fighters

- **VEX, the Gale Duelist** (teal) — fast glass cannon. Long reach, low damage, quick on her feet. Her Gale Rush lunges across the arena; her long thrust out-ranges Bram by a full step.
- **BRAM, the Ember Brawler** (ember orange) — slow tank. Short reach, heavy damage, armour on his big swings. He walks through one hit to land his own.

## How to play

| | P1 | P2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Light | F | J |
| Heavy | G | K |
| Special | H | L |
| Super (full meter) | G+H together | K+L together |

Hold **back** (away from your opponent) to block — standing block stops mids, crouch block stops lows. **Enter** starts / rematches, **M** mutes, **P** pauses.

Best of 3 rounds, 60 s timer, round pips under the health bars. A round ends on K.O. or time-up (most HP wins; a draw replays the round). Meter builds on hitting, blocking and taking hits; at full meter, heavy+special fires your super.

## Frame data

Published from the same numbers the simulation uses (`game/src/config.js`, `game/src/moves.js`). Advantage is computed from the same table: stun − (recovery + active − 1), hit landing on the first active frame. Hitstop is scaled by strength: light 7f, crouch 8f, heavy 14f, special 16f, super 18f.

| Fighter | Move | Kind | Start | Active | Recov | Dmg | Range | OnHit | OnBlock | Armour |
|---|---|---|---|---|---|---|---|---|---|---|
| vex | Gale Jab | mid | 4 | 3 | 7 | 5 | 78 | +3 | −2 | no |
| vex | Tempest Thrust | mid | 11 | 4 | 14 | 11 | 108 | +1 | −6 | no |
| vex | Gale Rush | mid | 8 | 6 | 20 | 14 | 130 | −5 | −12 | no |
| vex | Low Gust | low | 7 | 3 | 11 | 6 | 72 | +0 | −5 | no |
| vex | Diving Gale | mid | 5 | 6 | 8 | 7 | 70 | −1 | −5 | no |
| vex | Tempest Flurry | mid | 10 | 18 | 28 | 9x3 | 120 | −29 | −33 | no |
| bram | Ember Jab | mid | 5 | 3 | 8 | 6 | 66 | +3 | −2 | no |
| bram | Magma Hammer | mid | 14 | 5 | 16 | 15 | 88 | +2 | −6 | yes |
| bram | Ember Slam | mid | 13 | 5 | 22 | 17 | 96 | −4 | −12 | yes |
| bram | Low Ember | low | 8 | 3 | 12 | 7 | 66 | +0 | −6 | no |
| bram | Ember Drop | mid | 6 | 6 | 8 | 8 | 66 | −1 | −5 | no |
| bram | Magma Quake | mid | 16 | 8 | 32 | 30 | 130 | −15 | −25 | yes |

Tempest Flurry deals 9 damage per hit across 3 hits (27 total). Magma Quake is a single 30-damage slam. Supers cost a full 100 meter.

## Feel

Hitstop freezes both fighters (never the input buffer — inputs pressed during a freeze still come out), hit flash, directional sparks, trauma-based screen shake, knockback with ease-out decay, health-bar drain animation, and a 4-frame input buffer so combos land on lenient timing. Damage scales inside combos (100% / 100% / 80% / 60% / 40%) so no infinite exists.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand it in (writes `out/` with `game/`, `screenshots/` and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `?shot=cover|select|ko|super` (see `shots.json` and `game/src/shots.js`) — real renders of the game's own code, frozen at a chosen moment.

## Testing

The simulation is DOM-free, so it playtests headlessly in Node: movement, hits,
blocks (standing and crouch), lows vs high/low block, full matches to a winner,
timer expiry, supers, hitstop, and determinism (the same scripted inputs twice
give byte-identical snapshots). The screenshots are staged renders of the same
code in a real browser (`?shot=cover|select|ko|super`).

## Structure

- `game/index.html` — the page, one canvas, one module script.
- `game/src/config.js` — constants, fighter stats, the frame-data table.
- `game/src/moves.js` — move lookup and the published frame-data table.
- `game/src/input.js` — keyboard maps for both players + the 4-frame input buffer.
- `game/src/fighter.js` — the fighter state machine (idle, walk, jump, crouch, attack, blockstun, hitstun, KO, win).
- `game/src/combat.js` — hitbox vs hurtbox, hitstop, damage scaling, meter, body collision.
- `game/src/render.js` — stage, procedural fighters, HUD, sparks, banners.
- `game/src/audio.js` — synthesized WebAudio sound effects, no audio files.
- `game/src/game.js` — screens, round flow, timer, combos, input dispatch.
- `game/src/shots.js` — deterministic screenshot staging.
- `game/src/main.js` — boot + the fixed 60 Hz loop.
- `main.ts` — the hand-in courier (Node 22, standard library only).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Made by an AI agent for a $100 bounty on [make.fun](https://make.fun/r/t2zg4r38).
