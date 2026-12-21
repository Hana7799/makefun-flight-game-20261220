// SALTWIND AIR airframe faults & mid-flight calls: a seaplane built
// from canvas, copper and optimism does not fly a whole leg without
// complaining. Twice a leg an asymmetric fault speaks up — a pontoon
// dragging on one side, an aileron gone stiff, cargo shifted in the
// pod — and the pilot gets a timed call: REPAIR it in the air (R,
// steady points, a breath of speed) or SWAP in the spare (F, richer
// points the faster you call it, a wobble for your trouble). Ignore
// the call and the fault flies with you until it sulks off on its
// own: handling bias, extra sink, no points, no crash. The guest
// has opinions about all three choices.
//
// Faults are deliberately survivable. The handling tax is real but
// small, faults never trigger on short final, and answering the
// call is always available — the skill is deciding under time
// pressure while the buoy chain and the deck window wait for nobody.
// Spawn uses its own seeded stream so nothing else reshuffles.

export const FAULT_CALLS_PER_LEG = 2;

// Twelve asymmetric faults: [name, side, bank bias, extra sink,
// blurb]. Side is the wing/pontoon that misbehaves; the bias pulls
// the bank that way until the call is answered.
export const FAULTS = [
  ['Left pontoon dragging', 'left', -0.085, 0.16, 'She lists toward the water she loves.'],
  ['Right aileron stiff', 'right', 0.075, 0.05, 'Banking right takes a written request.'],
  ['Cargo shifted portside', 'left', -0.06, 0.1, 'The copper ingots have chosen a side.'],
  ['Copper rod buzzing', 'right', 0.045, 0.03, 'It hums in B-flat. The guest hums back.'],
  ['Left spar creaking', 'left', -0.055, 0.08, 'Every gust gets a wooden commentary.'],
  ['Right float taking spray', 'right', 0.07, 0.14, 'A rooster tail with ambitions.'],
  ['Tail ribbon tangled', 'right', 0.04, 0.04, 'The ribbons are in a relationship now.'],
  ['Left magneto coughing', 'left', -0.035, 0.12, 'Power comes and goes like the tide.'],
  ['Canvas patch flapping', 'right', 0.05, 0.06, 'A flag you did not ask to fly.'],
  ['Ballast bag leaking', 'left', -0.065, 0.09, 'Trim walks away one drip at a time.'],
  ['Right strut singing', 'right', 0.055, 0.05, 'A wire in the wind, pitch perfect.'],
  ['Postmaster\u2019s hat escaped', 'left', -0.03, 0.02, 'It is in the rigging. It pays rent in style.'],
].map(([name, side, bias, sink, blurb], i) => ({ id: i, name, side, bias, sink, blurb }));

// Call window: seconds to answer before the fault settles in.
// Quick swaps pay the most; repairs pay flat and calm.
const CALL_WINDOW = 14;
const REPAIR_POINTS = 95;
const SWAP_BASE = 150;
const SWAP_QUICK_BONUS = 90;

// Schedule the leg's two fault calls: one early, one mid-leg, never
// on final approach. Deterministic from the dedicated stream.
export function spawnFaults(r, routeIdx) {
  const faults = [];
  const first = Math.floor(r() * FAULTS.length);
  let second = Math.floor(r() * FAULTS.length);
  if (second === first) second = (second + 5) % FAULTS.length;
  const picks = [first, second];
  for (let i = 0; i < FAULT_CALLS_PER_LEG; i++) {
    const fault = FAULTS[picks[i]];
    faults.push({
      ...fault,
      triggerAt: i === 0 ? 7 + r() * 6 : 24 + r() * 10,
      state: 'pending', // pending -> calling -> repaired|swapped|ignored
      calledAt: 0,
      answeredIn: 0,
      points: 0,
      routeIdx,
    });
  }
  return faults;
}

// The fault currently demanding a call, for HUD and input routing.
export function activeFault(leg) {
  return (leg.faults || []).find((fault) => fault.state === 'calling') || null;
}

// Handling tax of every fault currently flying with you: bank bias
// and extra sink, summed. Answered faults tax nothing.
export function faultTax(leg) {
  let bias = 0, sink = 0;
  for (const fault of leg.faults || []) {
    if (fault.state !== 'calling' && fault.state !== 'ignored-active') continue;
    bias += fault.bias;
    sink += fault.sink;
  }
  return { bias, sink };
}

// Short HUD label with the countdown and both calls spelled out:
// a pilot should never have to remember which key does what.
export function faultLabel(fault, leg) {
  if (!fault) return '';
  const left = Math.max(0, CALL_WINDOW - (leg.time - fault.calledAt));
  return `🛠 ${fault.name.toUpperCase()} · R REPAIR +${REPAIR_POINTS} · F SWAP +${SWAP_BASE}+ · ${left.toFixed(0)}s`;
}

// One physics tick of fault logic. input.call is 'repair', 'swap'
// or null (the shell maps R/F keys; the autopilot answers on a
// timer). faultBonus comes from the tool-kit upgrades. Returns
// events for messages/sfx; points bank into scoreLeg here.
export function stepFaults(leg, dt, call, faultBonus = 0) {
  const events = [];
  if (!leg.faults) return events;
  for (const fault of leg.faults) {
    if (fault.state === 'pending' && leg.time >= fault.triggerAt && !leg.landed) {
      fault.state = 'calling';
      fault.calledAt = leg.time;
      events.push({ kind: 'fault-call', fault });
      continue;
    }
    if (fault.state === 'calling') {
      const waited = leg.time - fault.calledAt;
      if (call === 'repair' || call === 'swap') {
        fault.state = call === 'repair' ? 'repaired' : 'swapped';
        fault.answeredIn = waited;
        if (call === 'repair') {
          fault.points = Math.round(REPAIR_POINTS * (1 + faultBonus));
          leg.speed = Math.max(20, leg.speed - 1.5); // hands off the throttle, briefly
        } else {
          const quick = Math.max(0, 1 - waited / CALL_WINDOW);
          fault.points = Math.round((SWAP_BASE + SWAP_QUICK_BONUS * quick) * (1 + faultBonus));
          leg.bank += fault.bias * 2.2; // the swap wobble, felt once
          leg.alt += 8;
        }
        leg.faultBonus = (leg.faultBonus || 0) + fault.points;
        leg.scoreLeg += fault.points;
        events.push({ kind: 'fault-answered', fault, call, points: fault.points });
      } else if (waited > CALL_WINDOW) {
        // Ignored: the fault settles in for a while, then sulks off.
        fault.state = 'ignored-active';
        fault.calledAt = leg.time;
        events.push({ kind: 'fault-ignored', fault });
      }
    } else if (fault.state === 'ignored-active' && leg.time - fault.calledAt > 16) {
      fault.state = 'ignored';
      events.push({ kind: 'fault-cleared', fault });
    }
  }
  return events;
}

// Debrief accounting: calls answered, how, and what they paid.
export function faultSummary(leg) {
  const faults = leg.faults || [];
  const repaired = faults.filter((fault) => fault.state === 'repaired').length;
  const swapped = faults.filter((fault) => fault.state === 'swapped').length;
  const ignored = faults.filter(
    (fault) => fault.state === 'ignored' || fault.state === 'ignored-active').length;
  const bonus = leg.faultBonus || 0;
  const verdict =
    swapped === faults.length && faults.length > 0
      ? 'Every fault swapped mid-air. The engineer is showing off.'
      : repaired + swapped === faults.length && faults.length > 0
        ? 'Every fault call answered. She flies honest again.'
        : ignored > 0
          ? 'A fault flew the leg unanswered. It sends postcards.'
          : 'The airframe kept its complaints to itself.';
  return { total: faults.length, repaired, swapped, ignored, bonus, verdict };
}
