# stellar-drift-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Totoiswanto23/stellar-drift-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Totoiswanto23/stellar-drift-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Stellar Drift is a top-down space exploration game: pilot the Astra Surveyor across a star map, scan seven original worlds, mine asteroid belts, dodge solar flares and a pirate drone, and bring the survey home to Haven Station.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — the game is static files under `game/`, all sounds synthesised with WebAudio.

## How to play

- **WASD / arrow keys** — thrust (the ship drifts, so plan your burns)
- **Click** — set an autopilot course; click a planet to fly to it
- **SPACE** — scan pulse: surveys a nearby planet (+6 Data, adds to the discovery log)
- **E (hold)** — mine a nearby asteroid (+Ore)
- **C** — sell ore at Haven Station (+5 Credits per ore)
- **P** — pause · **M** — mute · **R** — restart after the run ends

Mission: survey all 7 planets and collect 42 Data, then return to Haven Station. Fuel drains while thrusting and refills near planets and the station; run out of fuel far from help and you drift until the run ends. Hull hits come from asteroids, the pirate drone, and solar flares — shelter near a planet or the station when a flare warning sounds.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r011v8ch&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
