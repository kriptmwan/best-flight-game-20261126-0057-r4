# Musi Sky Courier 3D

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/kriptmwan/best-flight-game-20261126-0057-r4/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/kriptmwan/best-flight-game-20261126-0057-r4/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A real 3D flight game for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057): fly a low-poly courier plane over the Musi river valley at golden hour — patchwork rice fields, the Musi river, the red Ampera Bridge, a riverside town, and runway 07 of Sultan Mahmud Badaruddin II airport. Built from zero with a custom WebGL engine (no game library): seeded heightfield terrain, chase + cockpit cameras, glowing ring courses, and a full instrument HUD.

## Play

Open `game/index.html` in desktop Chrome, or run `node serve.ts` and open http://localhost:8080.

- **Arrow keys** — pitch and bank (mouse steers too, wheel = throttle)
- **W / S** — throttle up / down
- **G** — landing gear
- **C** — chase / cockpit camera
- **1 / 2 / 3** — switch mission, **R** — restart, **M** — mute

## Missions

1. **Ring Run** — thread 8 glowing gold rings down the valley (+250 pts each, refuels you).
2. **Cargo Drop** — carry medical cargo down the valley and land it on runway 07.
3. **Storm Landing** — land in a 13 m/s crosswind storm, rain and low cloud.

Fuel burns, wings stall below 40 m/s, overspeed above 118 m/s damages the airframe, and a landing only counts with the gear down, a gentle descent, and on the centreline.

## Layout

- `game/src/engine.js` — the WebGL renderer (one shader program, Lambert sun, fog)
- `game/src/terrain.js` — heightfield + runway strip
- `game/src/world.js` — sky, town, bridge, trees, water, rings, clouds
- `game/src/aircraft.js` — the low-poly plane, propeller, gear
- `game/src/flight.js` — the flight model (pure, testable in Node)
- `game/src/missions.js` — objectives, rings, scoring, landing verdicts
- `game/src/hud.js` — instruments, title and results screens
- `game/src/input.js`, `game/src/audio.js`, `game/src/config.js`, `game/src/random.js`, `game/src/math3.js`, `game/src/mesh.js`
- `main.ts` — hands the game in via `vendor/makefun-game.ts`
