// SALTWIND AIR tide tables: every island lagoon breathes twice a day.
// The tide at your destination decides how much water is under the
// lagoon lane when you splash down — a flooding high tide floats the
// lane deep and forgiving (splash bonus), a low ebb leaves the coral
// heads close under the surface and the harbourmaster unimpressed
// (splash penalty, shallow-water warning on the chart and HUD).
// Deterministic: phase and range derive from the island id, the clock
// from campaign day + route, so the chart, HUD and debrief always
// agree and the headless playtest sees the same water every run.

// Semidiurnal tide: two highs a day, period ~12.42 h like the real
// moon-driven tide. Campaign time runs one route per "watch": four
// routes a day, each watch advancing the tide clock by 3.1 hours, so
// consecutive legs genuinely land on different water.
export const TIDE_PERIOD_H = 12.42;
export const HOURS_PER_ROUTE = 3.1;
export const CHART_DATUM_M = 2.6; // lane depth at zero tide height

// Per-island character: spring range and phase offset from the id, so
// Coral Post floods while Fogmother ebbs. A few named extremes keep
// the table flavourful in the chart footnote.
const EXTREMES = {
  0: 'harbour tide, dredged deep',
  13: 'fog eats the tide gauge',
  22: 'volcanic shelf, steep ebb',
  24: 'whalebone shallows at low water',
  27: 'first buoy, first flood',
};
export function islandTideProfile(islandId) {
  const range = 1.5 + ((islandId * 37) % 10) * 0.22; // 1.5 .. 3.48 m
  const phase = ((islandId * 53) % 100) / 100;       // 0 .. 0.99 of cycle
  const lagoon = ((islandId * 29) % 7) * 0.18;       // extra charted depth
  return { range, phase, lagoon, note: EXTREMES[islandId] || '' };
}

// Campaign clock in hours: day 1 route 1 starts at 06:00 (dawn watch),
// each route is one watch later. routeIdx is global (0..41).
export function tideClock(routeIdx) {
  return 6 + routeIdx * HOURS_PER_ROUTE;
}

// Full tide state for one island at one campaign moment.
// height: metres above chart datum (can be negative on a big ebb).
// state: 'high' | 'flood' | 'low' | 'ebb' | 'slack' by height+trend.
// laneDepth: water under the lagoon lane; splashMod: points added to
// the splash score; shallow: chart/HUD warning flag.
export function tideFor(islandId, routeIdx) {
  const profile = islandTideProfile(islandId);
  const hours = tideClock(routeIdx);
  const angle = ((hours / TIDE_PERIOD_H) + profile.phase) * Math.PI * 2;
  const height = Math.sin(angle) * profile.range;
  const trend = Math.cos(angle); // >0 flooding, <0 ebbing
  const laneDepth = CHART_DATUM_M + profile.lagoon + height;
  let state;
  if (Math.abs(trend) < 0.22) state = height > 0 ? 'high slack' : 'low slack';
  else if (trend > 0) state = height > profile.range * 0.55 ? 'high flood' : 'flood';
  else state = height < -profile.range * 0.55 ? 'low ebb' : 'ebb';
  // Splash modifier: deep water forgives, coral heads do not. Bounded
  // so the tide flavours a landing without deciding it: -25 .. +40.
  const splashMod = Math.max(-25, Math.min(40, Math.round(height * 14)));
  return {
    islandId,
    hours,
    height: Math.round(height * 10) / 10,
    trend: trend > 0.22 ? 'rising' : trend < -0.22 ? 'falling' : 'slack',
    state,
    range: Math.round(profile.range * 10) / 10,
    laneDepth: Math.round(laneDepth * 10) / 10,
    splashMod,
    shallow: laneDepth < 2.2,
    deep: laneDepth > 4.6,
    note: profile.note,
  };
}

// Hours until the next high water at this island (for the chart's
// "high water in ~Xh" hint when the lane is shallow right now).
export function hoursToHighWater(islandId, routeIdx) {
  const profile = islandTideProfile(islandId);
  const cycle = (tideClock(routeIdx) / TIDE_PERIOD_H + profile.phase) % 1;
  // Height peaks at cycle 0.25 (sin = 1).
  let frac = 0.25 - cycle;
  if (frac < 0) frac += 1;
  return Math.round(frac * TIDE_PERIOD_H * 10) / 10;
}

// One-line human summary used by the HUD chip, chart and debrief so
// all three screens phrase the same water the same way.
export function tideLine(tide) {
  const sign = tide.height >= 0 ? '+' : '';
  const arrow = tide.trend === 'rising' ? '▲' : tide.trend === 'falling' ? '▼' : '■';
  return `tide ${sign}${tide.height.toFixed(1)}m ${arrow} ${tide.state}`
    + ` · lane ${tide.laneDepth.toFixed(1)}m deep`;
}

// Chart table: one row per island for the dock screen's tide column,
// sorted shallowest-first so the dangerous lagoons read at the top.
// Only the extremes are shown on the chart; the full table is here
// for the debrief footnote and any future harbourmaster screen.
export function tideTable(islands, routeIdx) {
  return islands
    .map(is => ({ island: is, tide: tideFor(is.id, routeIdx) }))
    .sort((a, b) => a.tide.laneDepth - b.tide.laneDepth);
}

// The two chart footnotes: shallowest and deepest lagoon right now.
export function tideExtremes(islands, routeIdx) {
  const table = tideTable(islands, routeIdx);
  return { shallowest: table[0], deepest: table[table.length - 1] };
}

// Verdict stamped into the debrief next to the splash score.
export function tideVerdict(tide) {
  if (tide.deep) return 'Deep flood water — the lane floated you in.';
  if (tide.shallow) return 'Low water over coral heads — brave pontoons.';
  if (tide.trend === 'rising') return 'Flooding tide carried the splash.';
  if (tide.trend === 'falling') return 'Ebbing tide, honest splash.';
  return 'Slack water, glassy lane.';
}
