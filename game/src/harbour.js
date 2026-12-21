// SALTWIND AIR moving harbour: the destination is no longer the only
// place worth landing near. One named harbour barge per leg sails a
// slow lane across the racing line with a pitching deck, approach
// lights and a harbourmaster who grades your rendezvous like a carrier
// landing: fly the approach window low while the deck is level and
// you bank a graded deck bonus; arrive while she pitches and the
// window is shut, so timing — not just routing — is the skill.
//
// Bonus-only by design: the deck never blocks the mail run, and a
// missed window costs nothing but the harbourmaster's respect.
// Spawn uses its own seeded stream so the buoys, lifts and squalls
// the balance was tuned against never reshuffle.

export const HARBOURS_PER_LEG = 1;

// Eight named moving harbours, cycled by route. Each sails its own
// lane speed and pitch period, so the window rhythm differs per leg.
export const HARBOUR_DECKS = [
  ['Pitching Post', 7.5, 9.0, 'Her deck nods like a metronome with opinions.'],
  ['Ballast Belle', 6.0, 11.5, 'Slow, stately, almost forgiving. Almost.'],
  ['The Wandering Quay', 8.5, 8.2, 'A quay that refused to stay put.'],
  ['Faultline Ferry', 7.0, 7.4, 'Her engineer swears the pitch is character.'],
  ['Fuel Horizon', 9.0, 10.4, 'She carries the horizon\u2019s spare fuel.'],
  ['Swapmeet Schooner', 6.5, 8.8, 'Spare parts, spare sails, spare everything.'],
  ['Deckhand\u2019s Promise', 8.0, 12.0, 'Land soft and the promise holds.'],
  ['The Harbourmaster', 7.8, 9.6, 'He grades in pencil. Pencil is permanent.'],
].map(([name, speed, period, blurb], i) => ({ id: i, name, speed, period, blurb }));

// Approach window: how close, how low, how slow, and how level the
// deck must be for the rendezvous to count. Generous radius, honest
// pitch gate — the skill is arriving on the nod, not threading a needle.
const CAPTURE_RADIUS = 540;
const ALT_MIN = 70;
const ALT_MAX = 620;
const SPEED_MAX = 82;
const PITCH_WINDOW = 0.78; // |sin| below this = deck level enough

// Lay the deck across the middle of the lane, sailing perpendicular
// to the racing line so the rendezvous is a crossing, not a chase.
export function spawnHarbour(r, from, to, routeIdx) {
  const deck = HARBOUR_DECKS[routeIdx % HARBOUR_DECKS.length];
  const t = 0.46 + r() * 0.2;
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len, py = dx / len; // perpendicular unit vector
  const side = r() < 0.5 ? -1 : 1;
  const offset = (r() - 0.5) * 300;
  return {
    ...deck,
    x: from.x + dx * t + px * offset,
    y: from.y + dy * t + py * offset,
    vx: px * deck.speed * side,
    vy: py * deck.speed * side,
    heading: Math.atan2(px * side, -(py * side)),
    phase: r() * 6.28,
    pitch: 0,
    windowOpen: true,
    rendezvous: false,
    grade: '',
    points: 0,
    closest: 1e9,
  };
}

// Deck pitch right now: a clean sine on the deck's own period.
// The renderer tilts the hull by this; the window reads it too.
export function harbourPitch(harbour, time) {
  return Math.sin(harbour.phase + time * (Math.PI * 2) / harbour.period);
}

export function harbourWindowOpen(harbour, time) {
  return Math.abs(harbourPitch(harbour, time)) < PITCH_WINDOW;
}

// Short HUD label: deck name, window state, distance. The window
// state leads because it is the thing that changes under you.
export function harbourLabel(harbour, leg) {
  if (!harbour) return '';
  if (harbour.rendezvous) return `🛳 ${harbour.name} ${harbour.grade} +${harbour.points}`;
  const d = Math.round(Math.hypot(leg.x - harbour.x, leg.y - harbour.y));
  return harbour.windowOpen
    ? `🛳 ${harbour.name} · DECK LEVEL — WINDOW OPEN · ${d}m`
    : `🛳 ${harbour.name} · PITCHING — HOLD OFF · ${d}m`;
}

// One physics tick: sail the deck, recompute the window, and grade
// the rendezvous the first time the seaplane flies the window low,
// slow and level. deckBonus comes from the harbour upgrades (a
// steadier approach rig earns a richer grade). Returns events for
// the engine's messages and sfx; points bank into scoreLeg here.
export function stepHarbour(leg, dt, deckBonus = 0) {
  const events = [];
  const harbour = leg.harbour;
  if (!harbour) return events;
  harbour.x += harbour.vx * dt;
  harbour.y += harbour.vy * dt;
  harbour.pitch = harbourPitch(harbour, leg.time);
  harbour.windowOpen = Math.abs(harbour.pitch) < PITCH_WINDOW;
  const d = Math.hypot(leg.x - harbour.x, leg.y - harbour.y);
  harbour.closest = Math.min(harbour.closest, d);
  if (harbour.rendezvous) return events;
  if (d > CAPTURE_RADIUS || leg.alt < ALT_MIN || leg.alt > ALT_MAX) return events;
  if (leg.speed > SPEED_MAX) return events;
  if (!harbour.windowOpen) {
    // Close, low, but she pitched: tell the pilot once per pass.
    if (!harbour.warned) {
      harbour.warned = true;
      events.push({ kind: 'harbour-pitching', harbour });
    }
    return events;
  }
  harbour.rendezvous = true;
  // Grade like a carrier landing: deck levelness, approach speed
  // and height over the deck all count. S is the harbourmaster
  // putting the pencil down and applauding.
  const level = 1 - Math.abs(harbour.pitch) / PITCH_WINDOW;
  const slow = 1 - Math.max(0, leg.speed - 34) / 50;
  const low = 1 - Math.max(0, leg.alt - 150) / 380;
  const quality = level * 0.45 + slow * 0.3 + low * 0.25;
  harbour.grade = quality > 0.78 ? 'S' : quality > 0.62 ? 'A' : quality > 0.45 ? 'B' : 'C';
  const base = { S: 340, A: 260, B: 190, C: 130 }[harbour.grade];
  harbour.points = Math.round(base * (1 + deckBonus));
  leg.harbourBonus = (leg.harbourBonus || 0) + harbour.points;
  leg.scoreLeg += harbour.points;
  // The deck crew throws you a tow of height on the way past.
  leg.alt += 12;
  events.push({ kind: 'harbour-rendezvous', harbour, points: harbour.points, grade: harbour.grade });
  return events;
}

// Debrief accounting: rendezvous or not, the grade, and the verdict
// the harbourmaster writes in the logbook margin.
export function harbourSummary(leg) {
  const harbour = leg.harbour;
  if (!harbour) return { name: '—', rendezvous: false, grade: '', bonus: 0, verdict: '' };
  const verdict = harbour.rendezvous
    ? harbour.grade === 'S'
      ? `${harbour.name}: a greased rendezvous. The harbourmaster applauded.`
      : `${harbour.name}: deck window flown, grade ${harbour.grade}.`
    : harbour.closest < 900
      ? `${harbour.name} pitched on, unvisited. She noticed.`
      : `${harbour.name} sailed the lane alone this leg.`;
  return {
    name: harbour.name,
    rendezvous: harbour.rendezvous,
    grade: harbour.grade,
    bonus: leg.harbourBonus || 0,
    verdict,
  };
}
