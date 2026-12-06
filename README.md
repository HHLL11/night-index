[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/HHLL11/night-index/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/HHLL11/night-index/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Night Index

Pilot a survey ship through seven uncharted sites beyond Kestrel Relay. Chart at least four sites, recover three samples, then transmit from the relay. You lose when propellant or hull integrity reaches zero. Every scan opens a choice of survey approach, every charted site draws an encounter with two possible responses, and three hazard zones — a debris drift, a gravity well, and a radiation belt — price themselves into your routes.

## Run

With Node.js 22.18 or later, run `node main.ts --serve` and open `http://localhost:8080` to play. Use `PORT=8090 node main.ts --serve` to change the port. The game uses Canvas 2D and loads its art, interface, and scripts locally.

## Fly the survey

| Control | Action |
| --- | --- |
| WASD or arrow keys | Steer the ship and cancel autopilot |
| Click a site or waypoint | Fly there on autopilot |
| E | Scan a nearby site; at Kestrel Relay, transmit once both quotas are met, otherwise resupply (+60 propellant, +20 hull, −120 score) |
| L | Land at a charted site with a sample |
| 1 / 2 / 3 | Choose a survey approach or an encounter response |
| Esc | Clear the current autopilot course |
| Enter | Launch or restart |

Flight burns propellant by distance, faster inside hazard zones; the chart prices the active course with hazard exposure included and tints hazard segments red. Every course also carries a reserve forecast — projected propellant on arrival, propellant left after the burn home, and a SAFE / TIGHT / STRANDED verdict — drawn on the chart as the faint dashed return leg, warned about in the log when the return slips out of reach, and paid back as a close-return nerve bonus when a winning run survives a margin under 6%. Scanning opens an approach choice — Orbital scan (safe), Low pass (6 propellant, +70 chart credit, reveals the sample grade), or Surface probe (3 propellant, hull risk, +180 chart credit, best sample odds, occasional core fragments worth 90). Each charted site then draws an encounter from a ten-event deck; pick one of two responses trading propellant, hull, and survey points. Samples grade Common (180), Rare (288), or Exotic (450). Three contracts pay bonuses: chart Far Fold (+250), recover an exotic sample (+300), and complete the full seven-site survey (+500). Score also earns 140 per chart plus approach bonuses, encounter points, two per whole percent of propellant, one per whole percent of hull, an efficiency bonus for returning with high reserves, and 350 for transmitting. The debrief grades the run from Drifter to Master Archivist and lists every field finding.

The default survey seed is `6107`. Add `?seed=1234` to replay the same encounter sequence with a different seed. Restart keeps the current seed.

## Contest output

`node main.ts` packages the game and screenshots, writes `/output/dossier.json` with the official kit, and exits. Set `MAKEFUN_OUTPUT_DIR` to use another destination. The exact kit vendor file is required for packaging.

On a host with a Chromium binary (`CHROME=/path/to/chrome` when it is not `/usr/bin/chromium`), run `node scripts/capture.mjs` against a `--serve` instance to capture the four 1280 × 800 contest screenshots. The capture URLs use `?shot=play`, `?shot=event`, `?shot=start`, and `?shot=end` for deterministic exploration, encounter, title, and debrief states, written directly as `1-play.jpg`, `2-event.jpg`, `3-start.jpg`, and `4-end.jpg` — the exploration frame is the cover.

MIT license.
