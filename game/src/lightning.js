// SALTWIND AIR lightning gates: the squalls are not only weather to
// dodge, they are batteries to rob. Three charged rings hang in the
// air near each leg's storm fronts, crackling at a set altitude.
// Thread one inside its altitude band and the copper rod on your
// wingtip drinks the charge: points that chain, a shove of speed,
// and a little free height. Miss the band and the ring just watches
// you pass, which the harbour gossips consider worse than a shock.
//
// The gates are deliberately bonus-only. A pilot who wants a quiet
// mail run can ignore every ring and lose nothing but bragging
// rights; a pilot chasing rank threads all three at skim height
// between buoy gates and lands with the prop still sparking.
// Spawn uses its own seeded stream (the engine passes a dedicated
// rng), so adding gates never reshuffles buoys, lifts or squalls.

export const LIGHTNING_GATES_PER_LEG = 3;

// Ring names, in the order a pilot meets them down the lane. The
// third ring is always the harbour's favourite piece of theatre.
export const GATE_NAMES = [
  'First Spark',
  'Copper Halo',
  'The Postmaster\u2019s Fuse',
];

// Points for the first, second and third gate of a leg. Chaining is
// the whole game: one gate is a stunt, three is a story.
const GATE_POINTS = [90, 140, 210];

// How close (metres, horizontal) and how near the ring's altitude
// band a seaplane must be for the rod to drink. Generous on purpose:
// the skill is routing to the ring, not threading a needle at 60 m/s.
const CAPTURE_RADIUS = 300;
const ALTITUDE_BAND = 185;

// Lay the three gates along the route, pulled toward the squall
// fronts so the reward lives where the weather is worst. Each gate
// remembers its altitude, radius and whether it has been drunk.
export function spawnLightningGates(r, from, to, squalls) {
  const gates = [];
  for (let i = 0; i < LIGHTNING_GATES_PER_LEG; i++) {
    const t = 0.24 + i * 0.26 + (r() - 0.5) * 0.07;
    let x = from.x + (to.x - from.x) * t + (r() - 0.5) * 620;
    let y = from.y + (to.y - from.y) * t + (r() - 0.5) * 620;
    // Lean each ring toward the nearest squall front: close enough
    // to feel dangerous, never inside the hull-wearing core.
    const storm = squalls && squalls[i % squalls.length];
    if (storm) {
      x += (storm.x - x) * 0.34;
      y += (storm.y - y) * 0.34;
    }
    gates.push({
      id: i,
      name: GATE_NAMES[i],
      x,
      y,
      alt: 270 + Math.floor(r() * 260), // 270..529 m: above the skim, below the cruise
      r: CAPTURE_RADIUS,
      band: ALTITUDE_BAND,
      drunk: false,
      points: 0,
      phase: r() * 6.28, // crackle animation offset for the renderer
    });
  }
  return gates;
}

// The next undrunk gate, for HUD arrows and cover annotations.
export function nextLightningGate(leg) {
  return (leg.lightningGates || []).find((gate) => !gate.drunk) || null;
}

// Short HUD label: which ring, at what height, how far. The altitude
// matters more than the distance, so it leads.
export function lightningGateLabel(gate, leg) {
  if (!gate) return '⚡ all gates drunk';
  const d = Math.round(Math.hypot(leg.x - gate.x, leg.y - gate.y));
  const arrow = leg.alt < gate.alt - gate.band ? '↑' : leg.alt > gate.alt + gate.band ? '↓' : '◎';
  return `⚡ ${gate.name} ${arrow} ${gate.alt}m · ${d}m`;
}

// One physics tick of gate logic. chargeBonus comes from the rod
// upgrades (a fatter rod drinks a fatter share). Returns event
// objects the engine turns into messages and sfx; the score, speed
// and height are applied here so the rule lives in one place.
export function stepLightningGates(leg, dt, chargeBonus = 0) {
  const events = [];
  if (!leg.lightningGates) return events;
  for (const gate of leg.lightningGates) {
    if (gate.drunk) continue;
    const horizontal = Math.hypot(leg.x - gate.x, leg.y - gate.y);
    const vertical = Math.abs(leg.alt - gate.alt);
    if (horizontal > gate.r || vertical > gate.band) continue;
    gate.drunk = true;
    leg.lightningChain = (leg.lightningChain || 0) + 1;
    const base = GATE_POINTS[Math.min(leg.lightningChain - 1, GATE_POINTS.length - 1)];
    // Dead-centre altitude pays a precision kicker on top of the chain.
    const precision = vertical < 55 ? 35 : vertical < 110 ? 15 : 0;
    gate.points = Math.round((base + precision) * (1 + chargeBonus));
    leg.lightningBonus = (leg.lightningBonus || 0) + gate.points;
    leg.scoreLeg += gate.points;
    // The drink itself: a shove of speed and a step of height, so a
    // gate is also a tool for escaping the squall it hangs beside.
    leg.speed = Math.min(94, leg.speed + 4.5);
    leg.alt += 16;
    events.push({ kind: 'lightning-gate', gate, points: gate.points, chain: leg.lightningChain });
  }
  return events;
}

// Debrief accounting: how many rings were drunk, what they paid, and
// the harbour verdict on the performance.
export function lightningSummary(leg) {
  const gates = leg.lightningGates || [];
  const drunk = gates.filter((gate) => gate.drunk).length;
  const bonus = leg.lightningBonus || 0;
  const verdict =
    drunk === gates.length && gates.length > 0
      ? 'Every ring drunk dry. The squalls filed a complaint.'
      : drunk === 2
        ? 'Two rings drunk. The third is telling the others.'
        : drunk === 1
          ? 'One ring drunk. A promising delinquency.'
          : 'The rings crackled on, undrunk and smug.';
  return { drunk, total: gates.length, bonus, verdict };
}
