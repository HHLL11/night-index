# Night Index build report

Night Index is an original Canvas 2D game with seven survey sites, manual flight, waypoint autopilot, seeded scan encounters, a discovery log, and scored win and loss screens. The game has five source files totaling 46,925 bytes. The deterministic end snapshot scores 1,568.

| Check | Result |
| --- | --- |
| Playthrough | In-process DOM and simulation checks passed for all three states, keyboard flight, autopilot, scanning, sampling, transmission, both loss conditions, and restart. |
| HTTP | The Node HTTP handler returned 200 for `/` and all four assets through an in-process request. A live listener on port 8080 failed with `EPERM`. |
| Official kit and dossier | The kit download failed because shell DNS could not resolve `make.fun`, and the web fetch could not retrieve the archive. The vendor file and `/output/dossier.json` are pending. The packager has not been validated against the kit. |
| Screenshots | Title, exploration, and debrief sizes are unavailable. Headless Chromium exited during startup after the sandbox denied socket operations. `scripts/capture.mjs` targets the three deterministic states and enforces the requested byte bounds. |

Build commit `d5a1e0637bd62f061a566427b3a8ba23900efcd7` (`In-window build: space exploration game`). The sandbox mounted `.git` read-only, so Git metadata is stored in `.git-data`. Run `git --git-dir=.git-data --work-tree=. log` from the workspace to inspect the commits.
