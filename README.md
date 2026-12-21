# SALTWIND AIR: Land on the Moving Harbour!

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Hana7799/makefun-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Hana7799/makefun-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A seaplane island-hopping mail game over a turquoise lagoon at golden
hour. Coral-and-cream seaplane on pontoons, wake spray behind you:
fly the pitching deck window of a moving harbour, answer asymmetric
fault calls mid-flight, drink fuel-horizon rings, slalom the numbered
buoy gates low, ride sea-breeze lift columns, surf whale wakes, buzz
the regatta fleet, outrun fifteen rival pilots, detour round named
squalls — and splash down soft on the target lagoon lane, because the
ballast & flare grade pays for a gentle, in-trim touchdown. Cargo
weight is real: heavy crates pay more but sink faster and turn slower.

## The v3 systems

- **🛳 Moving harbour rendezvous** — one of 8 named harbour barges
  (Pitching Post, Ballast Belle, Fuel Horizon…) sails across every
  leg with a pitching deck, approach lights and a window ring that
  glows green only while the deck is level. Fly the window low and
  slow and the harbourmaster grades the rendezvous S/A/B/C like a
  carrier landing; arrive while she pitches and the window is shut.
  Timing, not just routing, is the skill.
- **🛠 Airframe faults & mid-flight calls** — twice a leg an
  asymmetric fault speaks up from a table of 12 (left pontoon
  dragging, right aileron stiff, cargo shifted portside…). You get a
  timed call: **R** repairs it in the air for steady points, **F**
  swaps in the spare for richer points the faster you call it, with
  a wobble for your trouble. Ignore it and the fault taxes your
  handling — bank bias and extra sink — until it sulks off.
- **⛽ Fuel-horizon rings + ⚖ ballast & flare** — every ring is
  fuel: five teal horizon rings per leg refill the tank and chain
  points, the tank burns with speed and time, and fuel brought home
  pays a horizon bonus, so the fast line and the rich line differ.
  Shift ballast fore/aft (**Z/X**) toward the trim your cargo wants
  to float honest; at touchdown speed, vario and trim are graded
  together as one ballast & flare landing.
- **⚡ Lightning gates** — three charged rings beside each leg's
  squall fronts; thread one in its altitude band and the copper
  wingtip rod drinks chained points (90 → 140 → 210 + precision).
- **🎩 VIP passengers** — one of 12 named guests per leg with a live
  mood meter; smooth flying delights them, storms turn them green,
  and the final mood becomes a tip scaled by splash softness.
- **📸 Photo safari** — four gazette subjects per leg; hold one in
  the lens cone and the shutter fires itself, caption in the debrief.
- **⛵ Regatta traffic, 🌊 tide tables, 🏅 12 medals** — eight
  sailboats tacking across your lane, per-island 12.42 h tides that
  price the splash, and a logbook ribbon that persists.

## The campaign

- **36 islands** (lagoons, rookeries, Pitching Harbour, Fuel
  Horizon) and **56 routes** in 4 chapters, each with weighted
  cargo, buoy gates, squall weather, a moving harbour, two fault
  calls, five fuel rings, lightning rings, photo subjects, a guest.
- **14 seaplanes** from Puddle Jumper to Fuel Horizon Queen,
  **30 upgrades** (canvas, spars, buoy-sight, cargo pods, pontoons,
  splash skirts, copper rods, gazette lens, velvet cabin, deck
  approach rig, in-flight tool kit, horizon fuel scoop, trim rails).
- **18 named squalls** with real wind drift, **15 rival pilots**
  racing every leg in-scene, **20 harbour events**, **14 cargo
  kinds**, daily seeded archipelago, meta best-score in localStorage.
- Bright lagoon chase view: hero seaplane low over turquoise water,
  moving harbour deck with glowing window ring ahead-left, fuel ring
  at cruising height, fault-call banner, buoy chain receding to a
  labelled island, rival seaplanes, squall wall at the frame edge,
  and a three-chip HUD (route + VIP mood hearts, score/race, one
  instrument bar with altitude, speed, heading, vario and fuel).
- WebAudio wind/vario/chimes/ship's horn/fault alarm/fuel glug,
  keyboard (arrows/WASD, SPACE flare, R repair, F swap, Z/X ballast,
  M chart, H help, P pause) + mouse + touch. No build step, no
  network, no assets: plain ES modules under `game/`, simulation in
  `game/src/engine.js` (pure, headless-playtested by an autopilot
  bot: **100% of 1,344 attempted legs splash-landed, median leg
  56 s, 24 of 24 bot campaigns won**, avg campaign score 127,061;
  the bot answered 2,688/2,688 fault calls, drank 2,961/6,720 fuel
  rings and graded 353/1,344 deck rendezvous — deterministic).

## How to fly

Bank with left/right or A/D (banking in a sea-breeze column climbs
faster), climb with up/W, dive with down/S to buy speed, SPACE to
flare. Fly the harbour deck window while it glows green, answer
fault calls with R (repair) or F (swap) before the timer runs out,
trim ballast with Z/X until ⚖ TRIM ✓, drink fuel rings at their
marked altitude, slalom buoy gates below 250 m for skim bonuses,
thread lightning gates, hold photo subjects in the reticle, keep
your guest's hearts full, skim whale wakes below 300 m for +140,
and splash down on the lagoon lane under 60 m/s, aligned with its
heading — softer and in-trim is richer, and the guest tips for it.

## Layout

- `game/src/data.js` — every table behind the title counts (islands,
  routes, seaplanes, upgrades, squalls, rivals, events, cargo).
- `game/src/engine.js` — pure simulation + autopilot; no DOM, so the
  whole campaign can be playtested headlessly.
- `game/src/harbour.js` — 8 moving harbour decks: sailing, pitch,
  approach window, graded rendezvous, debrief summary.
- `game/src/faults.js` — 12 asymmetric faults: timed repair/swap
  calls, handling tax, debrief summary.
- `game/src/fuel.js` — 5 fuel-horizon rings, tank burn, ballast
  trim, flare grade, horizon bonus.
- `game/src/lightning.js` — storm gates: altitude-band capture,
  chained scoring. `game/src/passengers.js` — 12 VIP guests, mood
  physics, tip pricing. `game/src/photo.js` — photo safari subjects.
- `game/src/regatta.js` — sailboat fleet, near-miss rings, wake lift.
  `game/src/tides.js` — per-island tide tables. `game/src/medals.js`
  — the twelve logbook medals.
- `game/src/render.js` — canvas chase view and HUD; draws only from
  simulation state, no image assets.
- `game/src/main.js` — input, game loop, screens, daily seed, and the
  `?shot=` staging used for the screenshots.
- `game/src/audio.js` — WebAudio synth: wind, vario, buoy chimes,
  lightning zap, shutter, cabin bell, ship's horn, fault alarm.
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
