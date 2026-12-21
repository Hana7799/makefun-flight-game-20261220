// SALTWIND AIR medals: twelve harbour honours pinned to the logbook.
// Each medal is a named, checkable feat — a full buoy chain, a whale
// surf, a mast-top buzz over the regatta, a feather splash on a low
// tide, the whole 42-route campaign. Medals unlock once, persist in
// localStorage meta between campaigns (main.js owns storage), show on
// the title screen as a ribbon row, and the ones earned on a leg are
// named in that leg's debrief. Pure logic: evaluateMedals reads game
// state and returns what is newly earned; it never touches the DOM.

// Medal definitions. test(ctx) receives {g, leg, debrief} at splashdown
// (or campaign end) and answers whether the feat just happened.
// Campaign-long medals read counters the engine maintains on g.
export const MEDALS = [
  {
    id: 'first-splash', icon: '💦', name: 'First Splash',
    desc: 'Splash-land your first mail leg.',
    test: ({ g }) => g.legsDone >= 1,
  },
  {
    id: 'full-chain', icon: '⚓', name: 'Full Chain',
    desc: 'Thread every buoy gate on one leg.',
    test: ({ debrief }) => debrief && debrief.buoys >= debrief.ringsTotal,
  },
  {
    id: 'skim-artist', icon: '🌊', name: 'Skim Artist',
    desc: 'Hold a buoy chain of five or more.',
    test: ({ g }) => g.bestChain >= 5,
  },
  {
    id: 'whale-rider', icon: '🐋', name: 'Whale Rider',
    desc: 'Surf a whale wake on any leg.',
    test: ({ leg, g }) => (leg && leg.whaleBonus > 0) || g.whaleSurfs > 0,
  },
  {
    id: 'mast-top', icon: '⛵', name: 'Mast-Top Buzz',
    desc: 'Near-miss a regatta boat for 90+ points.',
    test: ({ leg }) => !!(leg && leg.regatta
      && leg.regatta.boats.some(b => b.nearMissPoints >= 90)),
  },
  {
    id: 'fleet-friend', icon: '🏁', name: 'Fleet Friend',
    desc: 'Buzz three regatta boats on one leg.',
    test: ({ leg }) => !!(leg && leg.regatta
      && leg.regatta.boats.filter(b => b.nearMissPoints > 0).length >= 3),
  },
  {
    id: 'wake-surfer', icon: '≋', name: 'Wake Surfer',
    desc: 'Cross three sailboat wakes low on one leg.',
    test: ({ leg }) => !!(leg && (leg.wakeCrossings || 0) >= 3),
  },
  {
    id: 'feather', icon: '🪶', name: 'Feather Splash',
    desc: 'Earn the top splash score (110+ before upgrades).',
    test: ({ debrief }) => !!debrief && debrief.splashBase >= 110,
  },
  {
    id: 'low-water', icon: '🪸', name: 'Coral Gambler',
    desc: 'Splash down clean on a shallow low-tide lane.',
    test: ({ leg, debrief }) => !!(leg && leg.tide && leg.tide.shallow
      && debrief && debrief.hullPct >= 60),
  },
  {
    id: 'photo-finish', icon: '📸', name: 'Photo Finish',
    desc: 'Beat all eleven rival pilots to the lane.',
    test: ({ debrief }) => !!debrief && debrief.place === 1,
  },
  {
    id: 'heavy-hauler', icon: '🧱', name: 'Heavy Hauler',
    desc: 'Deliver a 150 kg+ cargo (copper counts double).',
    test: ({ debrief }) => !!debrief && debrief.cargoKg >= 150,
  },
  {
    id: 'postmaster', icon: '👑', name: 'Postmaster',
    desc: 'Deliver all 56 routes and win the campaign.',
    test: ({ g }) => g.legsDone >= 56,
  },
];

export const MEDAL_BY_ID = Object.fromEntries(MEDALS.map(m => [m.id, m]));

// Evaluate every locked medal against the current moment. Newly earned
// medals are appended to g.medals (array of ids, unlock order) and
// returned so the debrief/title can celebrate exactly those.
export function evaluateMedals(g, debrief = null) {
  if (!Array.isArray(g.medals)) g.medals = [];
  const ctx = { g, leg: g.leg, debrief: debrief || g.debrief };
  const fresh = [];
  for (const medal of MEDALS) {
    if (g.medals.includes(medal.id)) continue;
    let earned = false;
    try { earned = !!medal.test(ctx); } catch (e) { earned = false; }
    if (earned) {
      g.medals.push(medal.id);
      fresh.push(medal);
    }
  }
  if (fresh.length) g.newMedals = fresh;
  return fresh;
}

// Merge persisted medal ids (localStorage meta) into a fresh game
// without duplicating or accepting ids from a future version.
export function restoreMedals(g, savedIds) {
  const valid = (savedIds || []).filter(id => MEDAL_BY_ID[id]);
  g.medals = [...new Set([...(g.medals || []), ...valid])];
  return g.medals;
}

// Progress snapshot for the title ribbon and dock screen.
export function medalProgress(g) {
  const owned = (g.medals || []).filter(id => MEDAL_BY_ID[id]);
  return {
    owned,
    count: owned.length,
    total: MEDALS.length,
    next: MEDALS.find(m => !owned.includes(m.id)) || null,
  };
}

// Compact ribbon line: icons of owned medals, dots for locked ones.
// Title screen shows this under the best-score line; the dock chart
// shows the fuller name list via medalNames().
export function medalRibbon(g) {
  const owned = new Set(g.medals || []);
  return MEDALS.map(m => owned.has(m.id) ? m.icon : '·').join(' ');
}

export function medalNames(g) {
  return (g.medals || [])
    .map(id => MEDAL_BY_ID[id])
    .filter(Boolean)
    .map(m => `${m.icon} ${m.name}`)
    .join(' · ');
}

// Debrief line for medals earned on the leg just flown ('' if none,
// so the debrief only spends a row when there is news).
export function freshMedalLine(g) {
  if (!g.newMedals || !g.newMedals.length) return '';
  return g.newMedals.map(m => `${m.icon} ${m.name}`).join(' · ');
}
