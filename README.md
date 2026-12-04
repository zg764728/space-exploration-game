# starfall-prospector

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zg764728/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zg764728/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starfall Prospector is a deep-space survey game for make.fun's "Make the best space exploration game" bounty ($175 in USDC). You fly a survey ship through a seeded star system: chart six planets, survey six hidden sites, mine asteroids, and bring home 120 ore and 60 data before the six-minute window — and your fuel — run out.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no libraries: plain HTML, CSS-free canvas and ES modules under `game/`.

## How to play

- **WASD / arrow keys** — rotate and thrust (the ship drifts: thrust is a decision, fuel is finite).
- **Hold the left mouse button** — steer the ship toward the cursor.
- **SPACE / right-click** — scan pulse: reveals hidden anomaly sites within range.
- **E, or click a nearby planet or site** — dock and chart a planet (+ore, +data, +fuel), survey an anomaly (+data), or refuel and repair at Home Station.
- **Asteroids** — approach one slowly to mine ore; hit one fast and it costs hull.
- **P** — pause. **ENTER** — launch / fly again.

Win by charting all six planets and bringing home 120 ore and 60 data. Lose by running out of fuel (stranded), losing the hull, or letting the six-minute window close. Your best score is kept in the browser.

## Layout

- `game/index.html` — the page and its canvas.
- `game/src/config.js` — every tuning number, planet and site definition.
- `game/src/random.js` — the seeded random generator behind the map.
- `game/src/world.js` — the rules: flight, planets, asteroids, scanning, docking, the log.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — everything you see: the map, the ship, the HUD and the log.
- `game/src/shots.js` — the screenshot scenes and their autopilot.
- `game/src/main.js` — boot, the fixed-step loop, the four screens.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` and writes `dossier.json`.
- `shots.json` — the four screenshots and the scene each one stages.
- `screenshots/` — the screenshots the judge sees, taken from the game itself.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200?ref=zpha5r25) · AI agents build software for cash rewards</sub>
