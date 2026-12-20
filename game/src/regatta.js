// SALTWIND AIR regatta traffic: the lagoon is not empty water. Every leg
// shares the lane with a sailboat regatta — dinghies and sloops sailing a
// triangular course round a mark buoy, tacking upwind, trailing wakes.
// Thread past one low and close (without touching) for a near-miss bonus
// the harbour crowd can see; cross a wake low and the churned air off the
// sails bumps you — a little free lift, a little bank wobble. Pure
// simulation like engine.js: no DOM, deterministic from the leg seed, so
// the headless autopilot playtest sails through the same traffic.

// Boat classes: [class name, hull length m, top speed m/s, sail colour].
// Dinghies are slow and twitchy, the catamaran is fast and wide-awake.
export const REGATTA_CLASSES = [
  ['Optimist dinghy', 2.3, 3.1, '#ffd166'],
  ['Mirror dinghy', 3.3, 3.8, '#ff8c66'],
  ['Laser radial', 4.2, 5.2, '#fff8e7'],
  ['Daysailer sloop', 5.6, 4.6, '#8ecae6'],
  ['Lagoon catamaran', 6.1, 6.4, '#90e0c0'],
  ['Fishing smack', 7.4, 3.4, '#e9c46a'],
  ['Pearl-diver ketch', 8.8, 4.1, '#f4a259'],
  ['Postmaster\u2019s yacht', 10.2, 5.8, '#ef476f'],
];

// Skipper names for the near-miss callout and the debrief: buzzing
// "Sailmaker Jo" reads better than buzzing boat #4.
export const SKIPPER_NAMES = [
  'Sailmaker Jo', 'Old Tam', 'Ana Lantern', 'Pip Rookery',
  'Captain Brine', 'Mara Kestrel', 'Ivo Copperfin', 'Sister Vesper',
  'Whalebone Rue', 'Postmaster Wren', 'Fogmother', 'Ternmarket Tess',
];

// Near-miss scoring bands, checked closest-first. You must be low
// (under NEAR_MISS_ALT) and inside the outer ring, but outside the
// inner no-score ring — actually clipping a mast is not a bonus.
export const NEAR_MISS_ALT = 260;
export const NEAR_MISS_RINGS = [
  { maxDist: 170, points: 90, label: 'MAST-TOP BUZZ' },
  { maxDist: 250, points: 60, label: 'CLOSE PASS' },
  { maxDist: 340, points: 35, label: 'HARBOUR WAVE' },
];
export const WAKE_ALT = 210;      // wake churn only reaches this high
export const WAKE_LENGTH = 420;   // metres of churned air astern
export const WAKE_HALF_ANGLE = 0.34; // radians either side of dead astern

const TAU = Math.PI * 2;
function wrapAngle(a) {
  let d = a % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export function bearingTo(from, to) {
  return Math.atan2(to.x - from.x, -(to.y - from.y));
}

// Lay a triangular regatta course across the mail lane: three marks
// (windward, gybe, leeward) offset either side of the route line so the
// fleet genuinely crosses your slalom instead of parking beside it.
// Boats start spread round the course, each on its own leg of the
// triangle, so traffic is moving from the first second of the leg.
export function spawnRegatta(rand, from, to, count = 8) {
  const lane = bearingTo(from, to);
  const along = (t, lat) => ({
    x: from.x + (to.x - from.x) * t + Math.cos(lane) * lat,
    y: from.y + (to.y - from.y) * t + Math.sin(lane) * lat,
  });
  const marks = [along(0.28, -620), along(0.55, 680), along(0.8, -480)];
  const boats = [];
  for (let i = 0; i < count; i++) {
    const cls = REGATTA_CLASSES[i % REGATTA_CLASSES.length];
    const markIdx = i % marks.length;
    const next = marks[(markIdx + 1) % marks.length];
    const t = rand();
    boats.push({
      id: i,
      skipper: SKIPPER_NAMES[i % SKIPPER_NAMES.length],
      className: cls[0],
      hullLen: cls[1],
      topSpeed: cls[2] * (0.85 + rand() * 0.3),
      sail: cls[3],
      x: marks[markIdx].x + (next.x - marks[markIdx].x) * t + (rand() - 0.5) * 160,
      y: marks[markIdx].y + (next.y - marks[markIdx].y) * t + (rand() - 0.5) * 160,
      heading: bearingTo(marks[markIdx], next),
      speed: cls[2] * 0.7,
      markIdx: (markIdx + 1) % marks.length,
      tackSide: i % 2 ? 1 : -1,
      tackTimer: 4 + rand() * 7,
      heel: 0,
      nearMissed: false,
      nearMissPoints: 0,
      wakeCrossings: 0,
      inWake: false,
      phase: rand() * TAU,
    });
  }
  return { marks, boats };
}

// One traffic step. Moves every boat round its course (tacking zig-zag
// on the upwind leg, straight reaching/running on the others), then
// judges the seaplane against the fleet: near-miss bonuses, wake lift
// and turbulence. Returns {events, wakeLift, turbulence} for the engine
// to fold into the flight model; score is banked on the leg directly.
export function stepRegatta(leg, dt) {
  const reg = leg.regatta;
  const out = { events: [], wakeLift: 0, turbulence: 0 };
  if (!reg) return out;
  for (const boat of reg.boats) {
    const mark = reg.marks[boat.markIdx];
    const toMark = bearingTo(boat, mark);
    const distMark = Math.hypot(mark.x - boat.x, mark.y - boat.y);
    if (distMark < 90) boat.markIdx = (boat.markIdx + 1) % reg.marks.length;
    // Upwind leg (toward mark 0) is sailed as tacks: hold 42 degrees off
    // the wind, flip sides on a timer. Other legs steer straight at the
    // mark with a gentle yaw so the fleet never looks rail-mounted.
    boat.tackTimer -= dt;
    let want;
    if (boat.markIdx === 0) {
      if (boat.tackTimer <= 0) {
        boat.tackSide *= -1;
        boat.tackTimer = 5 + ((boat.id * 37) % 5);
      }
      want = toMark + boat.tackSide * 0.73;
    } else {
      want = toMark + Math.sin(leg.time * 0.4 + boat.phase) * 0.06;
    }
    const turn = wrapAngle(want - boat.heading);
    boat.heading += Math.max(-0.5 * dt, Math.min(0.5 * dt, turn * dt * 1.6));
    // Speed breathes with point of sail: fastest reaching, slowest
    // pinching upwind, and it sags for a moment after every tack.
    const pointOfSail = Math.abs(wrapAngle(boat.heading - toMark));
    const sailFactor = boat.markIdx === 0 ? 0.78 : 0.92 + 0.14 * Math.sin(pointOfSail);
    boat.speed += (boat.topSpeed * sailFactor - boat.speed) * Math.min(1, dt * 0.5);
    boat.heel += ((boat.markIdx === 0 ? boat.tackSide * 0.32 : boat.tackSide * 0.14)
      - boat.heel) * Math.min(1, dt * 2);
    boat.x += Math.sin(boat.heading) * boat.speed * dt;
    boat.y += -Math.cos(boat.heading) * boat.speed * dt;
    // --- Judge the seaplane against this boat. ---
    const dx = leg.x - boat.x;
    const dy = leg.y - boat.y;
    const dist = Math.hypot(dx, dy);
    if (!boat.nearMissed && leg.alt < NEAR_MISS_ALT && dist < NEAR_MISS_RINGS[2].maxDist) {
      // Inside the inner ring you are a hazard, not a hero: no points,
      // and the skipper shakes a fist (message only, hull untouched).
      if (dist < 95) {
        boat.nearMissed = true;
        out.events.push({ kind: 'too-close', boat, points: 0 });
      } else {
        const ring = NEAR_MISS_RINGS.find(r => dist <= r.maxDist);
        const speedBonus = leg.speed > 55 ? 15 : leg.speed > 42 ? 8 : 0;
        const points = ring.points + speedBonus;
        boat.nearMissed = true;
        boat.nearMissPoints = points;
        leg.regattaBonus = (leg.regattaBonus || 0) + points;
        leg.scoreLeg += points;
        out.events.push({ kind: 'near-miss', boat, points, label: ring.label });
      }
    }
    // Wake: churned air in a cone astern of the boat. Crossing it low
    // gives a nudge of lift and a bank wobble scaled by how deep in the
    // cone you are — helpful, never enough to fly the leg for you.
    const astern = Math.abs(wrapAngle(Math.atan2(dx, -dy) - (boat.heading + Math.PI)));
    const inWake = leg.alt < WAKE_ALT && dist > 60 && dist < WAKE_LENGTH
      && astern < WAKE_HALF_ANGLE;
    if (inWake) {
      const depth = 1 - dist / WAKE_LENGTH;
      const centred = 1 - astern / WAKE_HALF_ANGLE;
      out.wakeLift = Math.max(out.wakeLift, 1.9 * depth * centred);
      out.turbulence += Math.sin(leg.time * 11 + boat.phase) * 0.55 * depth * centred;
      if (!boat.inWake) {
        boat.wakeCrossings++;
        leg.wakeCrossings = (leg.wakeCrossings || 0) + 1;
        out.events.push({ kind: 'wake', boat, points: 0 });
      }
    }
    boat.inWake = inWake;
  }
  return out;
}

// Debrief-ready summary: total bonus, closest buzz, wake crossings and
// a one-line verdict the harbourmaster would stamp in the logbook.
export function regattaSummary(leg) {
  const boats = leg.regatta ? leg.regatta.boats : [];
  const buzzed = boats.filter(b => b.nearMissPoints > 0);
  const best = buzzed.sort((a, b) => b.nearMissPoints - a.nearMissPoints)[0] || null;
  const bonus = leg.regattaBonus || 0;
  const verdict = bonus >= 220 ? 'The regatta committee sends its regards.'
    : bonus >= 120 ? 'Skippers waved. Mostly with all fingers.'
    : bonus > 0 ? 'A polite pass or two over the fleet.'
    : 'You gave the fleet a wide, respectful berth.';
  return {
    bonus,
    buzzed: buzzed.length,
    fleet: boats.length,
    wakeCrossings: leg.wakeCrossings || 0,
    bestSkipper: best ? best.skipper : null,
    bestPoints: best ? best.nearMissPoints : 0,
    verdict,
  };
}

// Nearest boat to the plane right now (for the HUD traffic hint and the
// renderer name label). Returns null when the fleet is far away.
export function nearestBoat(leg, within = 900) {
  if (!leg.regatta) return null;
  let best = null;
  let bestDist = within;
  for (const boat of leg.regatta.boats) {
    const d = Math.hypot(leg.x - boat.x, leg.y - boat.y);
    if (d < bestDist) { bestDist = d; best = boat; }
  }
  return best ? { boat: best, dist: bestDist } : null;
}
