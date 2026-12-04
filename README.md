# ASTRAL DRIFT — Chart the Dead Belt

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dunz72/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dunz72/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A 2D top-down space exploration game, built for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200).

Fly the survey ship **SURVEYOR-1** through a dead asteroid belt and chart all eight sites no one has surveyed: ice worlds, a rust-red rock world, a banded gas giant, a lonely outpost and two anomalies that should not exist. Fuel is finite, gravity bends every route you burn, and the further you fly the rarer the finds — and the more critical the fuel.

**How it plays**

- **W** thrust · **A/D** steer · **S** brake — thrust and drift you can see, with an engine flame and trail.
- **E** scan — a pulse pings every world in range and writes what it holds into the discovery log.
- **Hold C** survey — fly close to a world and hold still to take its ice, metal, bio-signs or relics, and chart the site.
- **R** dock · **X** sell — stations refuel and repair the ship (for credits) and buy your cargo.
- **Click a world** to mark it as a waypoint · **mouse wheel** zooms the chart.

**The mission:** chart 8 sites before the fuel or the hull gives out. Sell cargo at Haven Gate or Kestrel Post to keep flying. Anomalies pay a signal bounty the first time you scan them.

**Play it:** open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network requests, no build step — plain static files.

**Entry:** `main.ts` at the repository root copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library. Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed. An original game — no borrowed titles, code, art or music.
