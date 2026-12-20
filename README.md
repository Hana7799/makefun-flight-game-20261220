# Saltwind Air — Land on Water, Deliver by Dusk

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Hana7799/makefun-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Hana7799/makefun-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A seaplane island-hopping mail game over a turquoise lagoon at golden
hour. Coral-and-cream seaplane on pontoons, wake spray behind you:
slalom the numbered buoy gates low for skim-multiplied chains, ride
sea-breeze lift columns, surf whale wakes for bonus lift, mind the
sailboats, outrun eleven rival pilots, detour round named squalls —
and splash down soft on the target lagoon lane, because the splash
score pays for a gentle touchdown. Cargo weight is real: heavy crates
pay more but sink faster and turn slower.

- **28 islands** (lagoons, rookeries, a lighthouse, Whalebone Cove) and
  **42 routes** in 3 chapters, each with weighted cargo, buoy gates and
  squall weather.
- **10 seaplanes** from Puddle Jumper to The Postmaster, **20 upgrades**
  (canvas, spars, buoy-sight, cargo pods, pontoons, splash skirts).
- **14 named squalls** with real wind drift, **11 rival pilots** racing
  every leg in-scene, **14 harbour events**, daily seeded archipelago,
  meta best-score/campaigns in localStorage.
- **Regatta traffic**: eight sailboats (dinghies to the Postmaster's
  yacht) sail a triangular course across your lane, tacking upwind.
  Buzz one low for near-miss points (mast-top buzz pays most), cross a
  wake low for churned-air lift and a bank wobble. Skippers are named;
  the debrief stamps their verdict.
- **Tide tables**: every island lagoon floods and ebbs on a 12.42 h
  cycle. Destination tide sets lagoon-lane depth and a splash modifier
  (deep flood water pays a bonus, shallow ebb over coral heads docks
  points) — shown on the dock chart with shallowest/deepest extremes,
  in the HUD, and in the debrief.
- **12 medals** in the logbook (Full Chain, Whale Rider, Mast-Top Buzz,
  Coral Gambler, Postmaster, …): unlock once, persist in localStorage,
  ribbon on the title screen, named in the debrief when earned.
- Bright lagoon chase view: hero seaplane low over turquoise water,
  buoy chain receding to a labelled lighthouse island, rival seaplanes,
  whales and sailboats below, squall wall cropped at the frame edge,
  and a three-chip HUD (route, score/race, one instrument bar).
- WebAudio wind/vario/chimes, keyboard (arrows/WASD, SPACE flare, M chart,
  H help, P pause) + mouse + touch. No build step, no network, no assets:
  plain ES modules under `game/`, simulation in `game/src/engine.js`
  (pure, headless-playtested by an autopilot bot: 98% of 848 attempted
  legs splash-landed, median leg 59 s, 17 of 24 bot campaigns won).

## How to fly

Bank with left/right or A/D (banking in a sea-breeze column climbs
faster), climb with up/W, dive with down/S to buy speed, SPACE to flare.
Slalom buoy gates below 250 m for skim bonuses, skim whale wakes below
300 m for +140, and splash down on the lagoon lane under 60 m/s, aligned
with its heading — softer is richer.

## Layout

- `game/src/data.js` — every table behind the title counts (islands,
  routes, seaplanes, upgrades, squalls, rivals, events, cargo).
- `game/src/engine.js` — pure simulation + autopilot; no DOM, so the
  whole campaign can be playtested headlessly.
- `game/src/render.js` — canvas chase view and HUD; draws only from
  simulation state, no image assets.
- `game/src/main.js` — input, game loop, screens, daily seed, and the
  `?shot=` staging used for the screenshots.
- `game/src/audio.js` — WebAudio synth: wind, vario, buoy chimes.
- `game/src/regatta.js` — sailboat fleet: triangular course, tacking,
  near-miss scoring rings, wake lift/turbulence, debrief summary.
- `game/src/tides.js` — per-island tide tables: height, state, lane
  depth, splash modifier, chart extremes.
- `game/src/medals.js` — the twelve logbook medals: definitions,
  unlock evaluation, title ribbon, persistence merge.
- `main.ts` — hand-in program (below); `serve.ts` — local static server.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or any static server over game/
```

Hand-in program (copies `game/` + `screenshots/` to `/output`, writes dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged from real seeded game states
(`?shot=cover|title|delivered|hangar`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
