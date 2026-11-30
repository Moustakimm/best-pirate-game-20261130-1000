# Blacktide — a pirate game

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/Moustakimm/best-pirate-game-20261130-1000/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/Moustakimm/best-pirate-game-20261130-1000/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

Sail a galleon across a charted sea in **Blacktide**, a 2D canvas pirate game
written in plain JavaScript with no libraries and no network requests. The wind
is a living thing: run with it and you fly, beat into it and you crawl. Trade
cargo between four ports — heavy holds slow the ship but pay at the right port —
hire crew to reload your cannons faster, haul floating treasure aboard, and sink
the red-sailed brigs that hunt you before they hole your hull.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). Keyboard and mouse:

- **← → / A D** — steer the helm
- **↑ ↓ / W S** — trim the sails (more / less sail)
- **Click / Space** — fire a broadside at the mouse; a golden arc shows where
  the shot will fall, with splash and recoil
- **E** — dock at a port when slow beside it; **1–4** trade while docked
  (buy cargo, sell cargo, hire crew, repair hull)
- **P** — pause, **R** — sail again after the tide takes you

Mind the wind compass: sailing into the wind is slow, with the wind is fast,
and a full hold of cargo costs you speed. Brigs chase when you come close —
sink one for a bounty. Your score is the gold you haul plus 150 per brig sunk.

## Screenshots

The staged scenes (`?shot=start|play|battle|end`, with `&seed=`) are
deterministic: the same seed always stages the same sea.

## Files

- `game/src/config.js` — tuning constants and the palette
- `game/src/random.js` — the seeded random source
- `game/src/input.js` — keyboard and mouse
- `game/src/wind.js` — the wind model
- `game/src/world.js` — the sea, ports, treasure, brigs and the rules
- `game/src/ships.js` — galleon and brig silhouettes
- `game/src/cannons.js` — broadsides, arcs, splashes and recoil
- `game/src/render.js` — the chart sea, HUD and screens
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
