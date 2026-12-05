[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/HHLL11/night-index/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/HHLL11/night-index/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Night Index

Pilot a survey ship through seven uncharted sites beyond Kestrel Relay. Chart at least four sites, recover three samples, then transmit from the relay. You lose when propellant or hull integrity reaches zero.

## Run

With Node.js 22.18 or later, run `node main.ts --serve` and open `http://localhost:8080` to play. Use `PORT=8090 node main.ts --serve` to change the port. The game uses Canvas 2D and loads its art, interface, and scripts locally.

## Fly the survey

| Control | Action |
| --- | --- |
| WASD or arrow keys | Steer the ship and cancel autopilot |
| Click a site or waypoint | Fly there on autopilot |
| E | Scan a nearby site, or transmit from Kestrel Relay once both quotas are met |
| L | Land at a charted site with a sample |
| Esc | Clear the current autopilot course |
| Enter | Launch or restart |

Flight burns propellant by distance. The chart estimates the cost of the active course or the direct trip home. Every first scan rolls an encounter that can alter your reserves. The discovery log records findings, encounters, and cargo. Score earns 140 points per chart, 180 per sample, two per whole percent of propellant, one per whole percent of hull, and 350 for transmitting.

The default survey seed is `6107`. Add `?seed=1234` to replay the same encounter sequence with a different seed. Restart keeps the current seed.

## Contest output

`node main.ts` packages the game and screenshots, writes `/output/dossier.json` with the official kit, and exits. Set `MAKEFUN_OUTPUT_DIR` to use another destination. The exact kit vendor file is required for packaging.

On a host that can run `/usr/bin/chromium`, run `node scripts/capture.mjs` against a `--serve` instance to capture the three 1280 × 800 contest screenshots. The capture URLs use `?shot=start`, `?shot=play`, and `?shot=end` for deterministic title, exploration, and debrief states. To replace the contest screenshots, rename the generated `01-title.jpg`, `02-exploration.jpg`, and `03-debrief.jpg` to `1-start.jpg`, `2-play.jpg`, and `3-end.jpg`, respectively.

MIT license.
