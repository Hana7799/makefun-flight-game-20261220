// SALTWIND AIR fuel-horizon rings, ballast trim & the flare: every
// ring is fuel. Five teal horizon rings hang along each leg at
// cruising height; thread one and the tank drinks (+fuel, chained
// points), miss them all and you land on the reserve with the gauge
// in the amber and nothing to show for it. The tank burns with
// speed and time, and whatever fuel you bring home pays a horizon
// bonus at splashdown — so the fast line and the rich line are
// finally different lines, and the pilot picks.
//
// Ballast is the trim half of the system: shift the ballast bags
// fore or aft (Z/X) toward the trim your cargo wants and she sinks
// slower and answers the bank cleaner; fly out of trim and the
// water arrives sooner. At touchdown the flare grade reads speed,
// vario and trim together — ballast & flare, judged as one landing.
// Bonus-only: the reserve never strands a mail run, it just pays
// less. Spawn uses its own seeded stream; nothing else reshuffles.

export const FUEL_RINGS_PER_LEG = 5;

// Ring names down the lane, in the order a thirsty pilot meets them.
export const FUEL_RING_NAMES = [
  'First Sip',
  'Horizon Draught',
  'The Long Drink',
  'Reserve Keeper',
  'Last Light Refill',
];

const CAPTURE_RADIUS = 340;
const ALTITUDE_BAND = 230;
const RING_FUEL = 17;
const RING_POINTS = [45, 60, 75, 90, 115];
export const FUEL_START = 84;
export const FUEL_RESERVE = 12;

// Lay the five rings along the racing line at honest cruising
// heights, close enough to the buoy slalom that routing for fuel
// and routing for chains argue with each other.
export function spawnFuelRings(r, from, to) {
  const rings = [];
  for (let i = 0; i < FUEL_RINGS_PER_LEG; i++) {
    const t = 0.14 + i * 0.18 + (r() - 0.5) * 0.05;
    rings.push({
      id: i,
      name: FUEL_RING_NAMES[i],
      x: from.x + (to.x - from.x) * t + (r() - 0.5) * 520,
      y: from.y + (to.y - from.y) * t + (r() - 0.5) * 520,
      alt: 230 + Math.floor(r() * 240), // 230..469 m
      r: CAPTURE_RADIUS,
      band: ALTITUDE_BAND,
      drunk: false,
      points: 0,
      phase: r() * 6.28,
    });
  }
  return rings;
}

export function nextFuelRing(leg) {
  return (leg.fuelRings || []).find((ring) => !ring.drunk) || null;
}

// The trim a cargo load wants: heavy crates ride aft, light mail
// rides fore. Ballast state runs -2..2; optimal is where she floats.
export function optimalTrim(cargoKg) {
  if (cargoKg >= 120) return 2;
  if (cargoKg >= 70) return 1;
  if (cargoKg >= 40) return 0;
  if (cargoKg >= 22) return -1;
  return -2;
}

// Trim error right now, 0..4. Zero is the sweet spot.
export function trimError(leg) {
  return Math.abs((leg.ballast || 0) - optimalTrim(leg.cargoKg || 0));
}

// Sink modifier from trim: in-trim floats, out-of-trim settles.
// ballastBonus (trim-rail upgrades) widens the sweet spot.
export function trimSink(leg, ballastBonus = 0) {
  const err = Math.max(0, trimError(leg) - ballastBonus);
  return err === 0 ? -0.14 : err * 0.11;
}

export function fuelLabel(leg) {
  const fuel = Math.round(leg.fuel ?? FUEL_START);
  const trim = trimError(leg) === 0 ? 'TRIM ✓' : `TRIM ${leg.ballast > optimalTrim(leg.cargoKg) ? 'AFT' : 'FORE'} (Z/X)`;
  return `⛽ ${fuel} · ${trim}`;
}

// One physics tick: burn fuel, capture rings, shift ballast.
// input.ballast is -1, 0 or 1 (Z/X keys; the autopilot trims once
// and leaves it). fuelBonus fattens each ring's drink and points.
export function stepFuel(leg, dt, ballastInput = 0, fuelBonus = 0) {
  const events = [];
  if (leg.fuel === undefined) leg.fuel = FUEL_START;
  // Burn: base sip plus a speed tax. The reserve is sacred — the
  // gauge can embarrass you, it cannot strand you.
  const burn = (0.42 + Math.max(0, leg.speed - 46) * 0.011) * dt;
  leg.fuel = Math.max(FUEL_RESERVE, leg.fuel - burn);
  // Ballast shifts are deliberate: one notch per press, with a
  // short lockout so a held key does not slam the bags end to end.
  leg.ballastLock = Math.max(0, (leg.ballastLock || 0) - dt);
  if (ballastInput && leg.ballastLock <= 0) {
    const next = Math.max(-2, Math.min(2, (leg.ballast || 0) + Math.sign(ballastInput)));
    if (next !== leg.ballast) {
      leg.ballast = next;
      leg.ballastLock = 0.45;
      events.push({ kind: 'ballast-shift', ballast: next, inTrim: trimError(leg) === 0 });
    }
  }
  for (const ring of leg.fuelRings || []) {
    if (ring.drunk) continue;
    const horizontal = Math.hypot(leg.x - ring.x, leg.y - ring.y);
    const vertical = Math.abs(leg.alt - ring.alt);
    if (horizontal > ring.r || vertical > ring.band) continue;
    ring.drunk = true;
    leg.fuelChain = (leg.fuelChain || 0) + 1;
    const base = RING_POINTS[Math.min(leg.fuelChain - 1, RING_POINTS.length - 1)];
    const precision = vertical < 60 ? 20 : vertical < 120 ? 10 : 0;
    ring.points = Math.round((base + precision) * (1 + fuelBonus));
    leg.fuelBonus = (leg.fuelBonus || 0) + ring.points;
    leg.scoreLeg += ring.points;
    leg.fuel = Math.min(100, leg.fuel + RING_FUEL * (1 + fuelBonus));
    events.push({ kind: 'fuel-ring', ring, points: ring.points, chain: leg.fuelChain, fuel: leg.fuel });
  }
  return events;
}

// The flare grade at touchdown: speed, vario and trim read as one
// landing. Returns the grade letter and its bonus points.
export function flareGrade(leg) {
  const speedScore = leg.speed < 30 ? 1 : leg.speed < 38 ? 0.75 : leg.speed < 48 ? 0.45 : 0.15;
  const varioScore = Math.abs(leg.vario || 0) < 1.6 ? 1 : Math.abs(leg.vario || 0) < 3.2 ? 0.7 : 0.35;
  const trimScore = trimError(leg) === 0 ? 1 : trimError(leg) === 1 ? 0.6 : 0.25;
  const quality = speedScore * 0.45 + varioScore * 0.3 + trimScore * 0.25;
  const grade = quality > 0.85 ? 'S' : quality > 0.68 ? 'A' : quality > 0.5 ? 'B' : 'C';
  const points = { S: 150, A: 105, B: 65, C: 30 }[grade];
  return { grade, points, quality };
}

// Debrief accounting: rings drunk, fuel brought home, flare grade,
// and the horizon bonus the remaining fuel pays.
export function fuelSummary(leg) {
  const rings = leg.fuelRings || [];
  const drunk = rings.filter((ring) => ring.drunk).length;
  const fuelLeft = Math.round(leg.fuel ?? FUEL_START);
  const horizonBonus = Math.max(0, fuelLeft - FUEL_RESERVE);
  const flare = flareGrade(leg);
  const verdict =
    drunk === rings.length && rings.length > 0
      ? 'Every ring drunk. The horizon owes you a round.'
      : fuelLeft > 60
        ? 'Landed rich. The gauge barely noticed the leg.'
        : fuelLeft <= FUEL_RESERVE + 4
          ? 'Landed on fumes and optimism. Both held.'
          : 'Fuel to spare, rings to chase next leg.';
  return {
    drunk, total: rings.length, bonus: leg.fuelBonus || 0,
    fuelLeft, horizonBonus, flare, verdict,
  };
}
