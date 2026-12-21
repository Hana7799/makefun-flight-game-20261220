// SALTWIND AIR VIP passengers: every mail leg also carries one
// paying guest in the little cabin seat behind the pilot, and the
// guest has opinions. Their mood is a live meter, not a cutscene:
// smooth banks, threaded buoys and whale surfs delight them; hard
// banking, squall cores and stalls turn them green. At splashdown
// the mood becomes a tip, scaled by how soft the landing was, so
// flying gently is suddenly worth credits as well as splash score.
//
// The passenger never punishes the base fare. A miserable guest
// tips nothing and writes a stern letter; a delighted one can
// out-pay the cargo. That makes the mood meter a pure decision
// layer: chase the lightning gate and risk the tip, or fly the
// scenic line and bank both. Cabin-comfort upgrades widen the
// smooth band and slow the mood decay, which is how the dock
// sells seat cushions to pilots who used to laugh at cushions.

// [name, title, patience 0..1, base tip credits, quirk shown on the
// chart] — twelve guests, from unshockable to operatic.
export const PASSENGERS = [
  ['Madame Pearl', 'pearl-diver, retired', 0.9, 150, 'Has survived worse in a rowboat.'],
  ['Count Brine', 'minor nobility, major hat', 0.35, 210, 'Tips in proportion to applause.'],
  ['Sister Lantern', 'lighthouse keeper\u2019s sister', 0.8, 110, 'Counts buoys out loud. Approvingly.'],
  ['Professor Squall', 'weather scholar', 0.65, 140, 'Wants to see a storm. From inside, ideally.'],
  ['Little Wren', 'nine years old, fearless', 1.0, 70, 'Mood only goes up. Screams happily.'],
  ['Harbourmaster Vale', 'your inspector', 0.5, 180, 'Taking notes. The notes have notes.'],
  ['Aunt Mango', 'orchard matriarch', 0.75, 120, 'Brought mangoes for the pilot. Bribery works.'],
  ['The Cartographer', 'maps the unmapped', 0.6, 160, 'Delighted by detours, if they are scenic.'],
  ['Old Tam\u2019s Widow', 'former rival\u2019s widow', 0.7, 130, 'Judges every landing against Tam\u2019s.'],
  ['Captain Honey', 'apiarist, travelling with bees', 0.45, 170, 'The bees have a mood too. It is worse.'],
  ['The Opera Singer', 'between engagements', 0.3, 230, 'A soft splash earns an aria and a fortune.'],
  ['Postmaster Wren', 'your boss, again', 0.55, 200, 'Riding along to see where the money goes.'],
].map(([name, title, patience, tipBase, quirk], i) => ({ id: i, name, title, patience, tipBase, quirk }));

// Pick the guest for a route. Deterministic from the route index so
// the chart can promise who is riding before the pilot commits.
export function passengerForRoute(routeIdx) {
  return PASSENGERS[(routeIdx * 5 + Math.floor(routeIdx / 4)) % PASSENGERS.length];
}

// Fresh cabin state for a leg: mood starts content, not delighted —
// delight has to be earned in the air.
export function spawnPassenger(routeIdx) {
  const guest = passengerForRoute(routeIdx);
  return {
    ...guest,
    mood: 68,
    bestMood: 68,
    worstMood: 68,
    delights: 0, // buoys, whales, gates: moments the guest applauded
    frights: 0, // stalls, storm cores, porpoised splashdowns
    quip: '',
    quipT: 0,
  };
}

// Mood as five hearts for the HUD chip. Half-hearts would be more
// precise and completely unreadable at thumbnail size.
export function moodHearts(mood) {
  const full = Math.max(0, Math.min(5, Math.round(mood / 20)));
  return '♥'.repeat(full) + '♡'.repeat(5 - full);
}

// One-word mood for labels and the debrief.
export function moodLabel(mood) {
  if (mood >= 88) return 'ecstatic';
  if (mood >= 70) return 'delighted';
  if (mood >= 52) return 'content';
  if (mood >= 34) return 'queasy';
  if (mood >= 16) return 'green';
  return 'writing a letter';
}

// A moment of theatre the guest witnessed: buoy chains, whale
// surfs, lightning gates, regatta buzzes. Patience scales how much
// of it lands; Little Wren applauds everything at full volume.
export function delightPassenger(leg, amount, quip) {
  const guest = leg.passenger;
  if (!guest) return;
  guest.mood = Math.min(100, guest.mood + amount * (0.55 + guest.patience * 0.65));
  guest.delights++;
  if (quip) {
    guest.quip = quip;
    guest.quipT = 3;
  }
}

// A fright: stall, storm core, porpoised splash. Impatient guests
// feel these at full strength; patient ones forgive most of it.
export function frightenPassenger(leg, amount, quip) {
  const guest = leg.passenger;
  if (!guest) return;
  guest.mood = Math.max(0, guest.mood - amount * (1.25 - guest.patience * 0.7));
  guest.frights++;
  if (quip) {
    guest.quip = quip;
    guest.quipT = 3;
  }
}

// Continuous mood physics. comfort comes from cabin upgrades: it
// widens the smooth-flight band and cushions every decay. Returns
// threshold events ('ecstatic' / 'green') when the mood crosses
// into a new story beat, so the engine can announce it once.
export function stepPassenger(leg, dt, comfort = 0) {
  const guest = leg.passenger;
  if (!guest) return [];
  const before = moodLabel(guest.mood);
  const bank = Math.abs(leg.bank || 0);
  const smoothBand = 0.38 + comfort * 0.35;
  if (leg.stall) guest.mood -= dt * 5.5 * (1.2 - guest.patience * 0.6);
  else if (leg.inStorm) guest.mood -= dt * 3.4 * (1.2 - guest.patience * 0.6);
  else if (bank > 0.78) guest.mood -= dt * (bank - 0.78) * 9 * (1.15 - guest.patience * 0.55);
  else if (bank < smoothBand) guest.mood += dt * (0.62 + comfort * 0.5);
  // A gentle drift back toward content: nobody stays ecstatic or
  // furious for a whole lagoon crossing.
  guest.mood += (58 - guest.mood) * dt * 0.012;
  guest.mood = Math.max(0, Math.min(100, guest.mood));
  guest.bestMood = Math.max(guest.bestMood, guest.mood);
  guest.worstMood = Math.min(guest.worstMood, guest.mood);
  if (guest.quipT > 0) guest.quipT -= dt;
  const after = moodLabel(guest.mood);
  if (after === before) return [];
  if (after === 'ecstatic') return [{ kind: 'passenger-ecstatic', guest }];
  if (after === 'green' || after === 'writing a letter') return [{ kind: 'passenger-green', guest }];
  return [];
}

// The tip at splashdown: base fare scaled by final mood, with a
// soft-landing kicker. A butter splash in front of the Opera
// Singer is the single richest moment in the game.
export function passengerTip(leg, splashBase) {
  const guest = leg.passenger;
  if (!guest) return 0;
  const moodShare = guest.mood / 100;
  const softKicker = splashBase >= 110 ? 1.35 : splashBase >= 70 ? 1.15 : 1;
  return Math.round(guest.tipBase * moodShare * softKicker);
}

// Debrief accounting: who rode, how they felt, what they paid, and
// the sentence they will repeat at the harbour bar.
export function passengerSummary(leg, splashBase) {
  const guest = leg.passenger;
  if (!guest) return { name: '—', mood: 0, label: '—', tip: 0, verdict: '' };
  const tip = passengerTip(leg, splashBase);
  const verdict =
    guest.mood >= 88
      ? `${guest.name} demanded the pilot\u2019s autograph.`
      : guest.mood >= 70
        ? `${guest.name} tipped like the lagoon was watching.`
        : guest.mood >= 52
          ? `${guest.name} nodded once. High praise, locally.`
          : guest.mood >= 34
            ? `${guest.name} held the rail and their opinions.`
            : `${guest.name} is writing a letter. In green ink.`;
  return {
    name: guest.name,
    title: guest.title,
    mood: Math.round(guest.mood),
    label: moodLabel(guest.mood),
    hearts: moodHearts(guest.mood),
    tip,
    delights: guest.delights,
    frights: guest.frights,
    verdict,
  };
}
