// SALTWIND AIR photo safari: the harbour gazette pays for pictures,
// and the lagoon is full of subjects that will not pose twice. Four
// photo targets ride along every leg — a breaching whale, the
// regatta flagship under full sail, a squall rainbow, the target
// lighthouse at dusk. Keep one inside the camera frame (ahead of
// the nose, inside the lens cone, below the cloud deck) and hold
// it there while the focus ring fills; a centred, low, patient
// shot pays like a buoy chain and prints in the debrief.
//
// The mechanic is a flying-style decision, not a button hunt: the
// shutter is automatic, so the skill is the line you fly. Cutting
// across the lane to frame the flagship costs race position;
// holding a subject centred through a bank costs altitude. Lens
// upgrades widen the cone and quicken the focus, which the dock
// sells as glass and the pilots call cheating, fondly.
//
// Targets spawn on their own seeded stream, anchored along the
// route with lateral offsets, so the safari never reshuffles the
// buoys or gates the balance was tuned against.

// [kind, gazette caption, base points, icon] — ten subjects the
// lagoon offers up, cheapest first. The aurora only shows on the
// late routes, when the dusk is deep enough to hold it.
export const PHOTO_SUBJECTS = [
  ['gull-flock', 'Gulls over the mail dock', 45, '🕊'],
  ['sail-race', 'Regatta flagship, full sail', 70, '⛵'],
  ['whale-breach', 'Whale breaching off the lane', 95, '🐋'],
  ['lighthouse', 'Last Lighthouse at dusk', 85, '🗼'],
  ['squall-rainbow', 'Rainbow in the squall wall', 120, '🌈'],
  ['buoy-chain', 'Buoy chain from skim height', 65, '⚓'],
  ['rival-duel', 'Rival seaplane, wingtip to wingtip', 105, '✈'],
  ['coral-garden', 'Coral garden through glass water', 80, '🪸'],
  ['dusk-anchor', 'Dusk Anchor under a copper sky', 90, '⚓'],
  ['aurora', 'Aurora over the rookery', 160, '✨'],
].map(([kind, caption, points, icon], i) => ({ id: i, kind, caption, points, icon }));

export const PHOTO_TARGETS_PER_LEG = 4;

// Lens geometry. The cone is the half-angle off the nose a subject
// can sit at and still be in frame; focus time is how long it must
// stay there. Both improve with lens upgrades.
const BASE_CONE = 0.42; // radians, about 24 degrees
const BASE_FOCUS_SECONDS = 1.15;
const MAX_RANGE = 1500; // metres: beyond this it is a smudge, not a photo
const MAX_ALTITUDE = 560; // above this the lagoon flattens into a map

// Lay four subjects along the route. Kinds cycle through the table
// offset by route, so late chapters meet the rainbow and the
// aurora; positions lean off the direct line to make framing a
// genuine detour decision rather than a freebie on the racing line.
export function spawnPhotoTargets(r, from, to, routeIdx) {
  const targets = [];
  for (let i = 0; i < PHOTO_TARGETS_PER_LEG; i++) {
    const subject = PHOTO_SUBJECTS[(routeIdx * 3 + i * 2 + Math.floor(r() * 2)) % PHOTO_SUBJECTS.length];
    const t = 0.16 + i * 0.21 + (r() - 0.5) * 0.06;
    const side = i % 2 === 0 ? 1 : -1;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const lateral = side * (340 + r() * 420);
    targets.push({
      id: i,
      ...subject,
      x: from.x + dx * t + (-dy / len) * lateral,
      y: from.y + dy * t + (dx / len) * lateral,
      alt: 60 + Math.floor(r() * 220),
      snapped: false,
      focus: 0, // 0..1 while the subject sits in frame
      earned: 0,
      quality: '',
    });
  }
  return targets;
}

// Bearing helpers kept local so this module stays pure and the
// engine does not have to lend its angle code to the camera.
function bearingTo(leg, target) {
  return Math.atan2(target.x - leg.x, -(target.y - leg.y));
}
function angleGap(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// The subject currently in the frame, if any, with its focus
// fraction — the renderer draws the reticle from exactly this.
export function framedSubject(leg) {
  const target = (leg.photoTargets || []).find((t) => !t.snapped && t.focus > 0.02);
  return target ? { target, frac: Math.min(1, target.focus) } : null;
}

// One tick of camera work. lensBonus (from upgrades) widens the
// cone and speeds the focus. A subject centred in the cone fills
// the ring fast and pays a composition kicker; one clinging to the
// frame edge fills slowly and pays base. Returns snap events.
export function stepPhotoSafari(leg, dt, lensBonus = 0) {
  const events = [];
  if (!leg.photoTargets) return events;
  const cone = BASE_CONE * (1 + lensBonus * 0.8);
  const focusSeconds = BASE_FOCUS_SECONDS / (1 + lensBonus);
  for (const target of leg.photoTargets) {
    if (target.snapped) continue;
    const range = Math.hypot(leg.x - target.x, leg.y - target.y);
    const gap = angleGap(bearingTo(leg, target), leg.heading);
    const inFrame = range < MAX_RANGE && gap < cone && leg.alt < MAX_ALTITUDE;
    if (!inFrame) {
      // Focus bleeds away when the subject leaves the frame, but
      // slowly: a pilot who banks back deserves the half-shot.
      target.focus = Math.max(0, target.focus - dt * 0.45);
      continue;
    }
    const centred = 1 - gap / cone; // 1 dead centre, 0 at the edge
    target.focus += (dt / focusSeconds) * (0.55 + centred * 0.9);
    if (target.focus < 1) continue;
    target.snapped = true;
    target.quality = centred > 0.72 ? 'cover shot' : centred > 0.42 ? 'sharp' : 'soft focus';
    const kicker = target.quality === 'cover shot' ? 1.6 : target.quality === 'sharp' ? 1.25 : 1;
    // Low passes read as braver photography and pay for it.
    const lowKicker = leg.alt < 240 ? 1.2 : 1;
    target.earned = Math.round(target.points * kicker * lowKicker);
    leg.photoBonus = (leg.photoBonus || 0) + target.earned;
    leg.photosTaken = (leg.photosTaken || 0) + 1;
    leg.scoreLeg += target.earned;
    events.push({ kind: 'photo', target, points: target.earned, quality: target.quality });
  }
  return events;
}

// Debrief accounting: shots taken, what the gazette paid, and the
// best caption of the leg for the harbour wall.
export function photoSummary(leg) {
  const targets = leg.photoTargets || [];
  const snapped = targets.filter((t) => t.snapped);
  const best = snapped.slice().sort((a, b) => b.earned - a.earned)[0] || null;
  return {
    taken: snapped.length,
    total: targets.length,
    bonus: leg.photoBonus || 0,
    bestCaption: best ? `${best.icon} ${best.caption} (${best.quality})` : '',
    verdict:
      snapped.length === targets.length && targets.length > 0
        ? 'Full roll. The gazette editor wept with joy.'
        : snapped.length >= 2
          ? 'A respectable roll for the harbour wall.'
          : snapped.length === 1
            ? 'One keeper. The lagoon kept the rest.'
            : 'The camera stayed capped. The whales posed anyway.',
  };
}
