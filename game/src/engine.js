// SALTWIND AIR flight engine: pure simulation, no DOM, so a headless bot
// can playtest it. Coral seaplane on pontoons over a turquoise lagoon:
// slalom the numbered buoy gates low for skim bonuses, ride sea-breeze
// lift columns, surf whale wakes, and splash down on the target lagoon
// lane — splash score rewards a soft, slow touchdown. Cargo weight is
// real: heavy crates pay more but sink faster and turn slower.
// Everything here is deterministic given a seed (mulberry-style rng),
// except two cosmetic Math.random() event rolls for sfx; the autopilot
// playtest below is the balance proof: 24 seeded campaigns, 42 routes each.
import {ISLANDS,ROUTES,SEAPLANES,UPGRADES,WEATHERS,RIVALS,EVENTS,CARGO} from './data.js';
import {spawnRegatta,stepRegatta,regattaSummary} from './regatta.js';
import {tideFor,tideVerdict} from './tides.js';
import {evaluateMedals} from './medals.js';
import {spawnLightningGates,stepLightningGates,lightningSummary} from './lightning.js';
import {spawnPassenger,stepPassenger,delightPassenger,frightenPassenger,passengerSummary} from './passengers.js';
import {spawnPhotoTargets,stepPhotoSafari,photoSummary} from './photo.js';
import {spawnHarbour,stepHarbour,harbourSummary} from './harbour.js';
import {spawnFaults,stepFaults,faultSummary,activeFault,faultTax} from './faults.js';
import {spawnFuelRings,stepFuel,fuelSummary,optimalTrim,trimSink,FUEL_START} from './fuel.js';

// Seeded rng (mulberry32): same seed, same archipelago, same legs.
export function rng(seed){ let a=seed>>>0||1; return ()=>{
  a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Shortest signed angle from b to a, in (-PI, PI].
export const angDiff=(a,b)=>{ let d=(a-b)%(Math.PI*2);
  if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d; };
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const bearing=(a,b)=>Math.atan2(b.x-a.x,-(b.y-a.y)); // 0=N, clockwise
export const deg=r=>((r*180/Math.PI)%360+360)%360;

// Island layout: a seeded archipelago, same for a given campaign seed.
// Grid 9x4 with jitter (36 islands since v3), radius/peak/lane-heading
// derived from the index so every island has a distinct lagoon lane to
// align with on splashdown. Pitching Harbour and Fuel Horizon sit in
// the far row, where the last chapter's dusk is deep enough for them.
export function layout(seed){
  const r=rng(seed^0x51ab);
  return ISLANDS.map((is,i)=>{
    return {...is,x:(i%9)*920-3680+(r()-0.5)*500,
      y:Math.floor(i/9)*1040-1560+(r()-0.5)*520,
      r:340+((i*53)%4)*90, lane:(i*47)%360, peak:60+((i*29)%5)*45};
  });
}

// Fresh campaign state. credits 140 buys the first cheap upgrade early;
// hullCarry (set on landing) is how hull damage persists between legs.
export function newGame(seed=20261220){
  return {seed, islands:layout(seed), routeIdx:0, credits:140, score:0,
    plane:0, ownedPlanes:[0], upgrades:[], hullBonus:0,
    screen:'title', leg:null, log:[], wins:0, legsDone:0, bestChain:0,
    medals:[], newMedals:[], whaleSurfs:0, regattaTotal:0,
    lightningTotal:0, photoTotal:0, tipsTotal:0, gatesDrunk:0, photosTaken:0,
    harbourTotal:0, deckGrades:0, faultTotal:0, faultsAnswered:0,
    fuelTotal:0, fuelRingsDrunk:0,
    event:null, debrief:null, day:1, weather:0, paused:false, help:false,
    message:'', msgT:0};
}

// Effective stats: plane base + every fitted upgrade, summed by kind.
// sink is floored at 0.45 so waxed canvas can never make you float forever.
export function stats(g){
  const gl=SEAPLANES[g.plane]; let sink=gl.sink,lift=1,buoy=235,cargo=1,hull=gl.hull,speed=0,splash=0;
  let charge=0,photo=0,mood=0; // v2: lightning rod, gazette lens, cabin comfort
  let deck=0,fault=0,fuel=0,ballast=0; // v3: deck rig, tool kit, fuel scoop, trim rails
  for(const id of g.upgrades){ const u=UPGRADES[id];
    if(u.kind==='sink')sink+=u.amount; if(u.kind==='lift')lift+=u.amount;
    if(u.kind==='buoy')buoy+=u.amount; if(u.kind==='splash')splash+=u.amount; if(u.kind==='cargo')cargo+=u.amount;
    if(u.kind==='hull')hull+=u.amount; if(u.kind==='speed')speed+=u.amount;
    if(u.kind==='charge')charge+=u.amount; if(u.kind==='photo')photo+=u.amount;
    if(u.kind==='mood')mood+=u.amount;
    if(u.kind==='deck')deck+=u.amount; if(u.kind==='fault')fault+=u.amount;
    if(u.kind==='fuel')fuel+=u.amount; if(u.kind==='ballast')ballast+=u.amount; }
  return {plane:gl,sink:Math.max(0.45,sink),lift,buoy,cargo,hullMax:hull,cruise:gl.cruise+speed,splash,charge,photo,mood,deck,fault,fuel,ballast};
}

// Start a mail leg: spawn high over the origin, buoys + lifts threaded
// toward the destination, named squall fronts drifting across the lane.
// Buoys sit on the water (alt 0) and must be threaded below 430 m; lifts
// stop at t=0.84 so the final approach is always breeze-free and honest.
export function startLeg(g,routeIdx=g.routeIdx){
  const route=ROUTES[routeIdx], from=g.islands[route.from], to=g.islands[route.to];
  const r=rng(g.seed*31+routeIdx*1013);
  const weather=WEATHERS[(routeIdx*5+Math.floor(r()*3))%WEATHERS.length]; g.weather=weather.id;
  const buoys=[],lifts=[],squalls=[];
  for(let i=0;i<route.buoys;i++){ const t=(i+1)/(route.buoys+1);
    buoys.push({x:from.x+(to.x-from.x)*t+(r()-0.5)*420,
      y:from.y+(to.y-from.y)*t+(r()-0.5)*420, alt:0, hit:false,id:i}); }
  for(let i=0;i<16;i++){ const t=0.06+r()*0.78; // keep finals breeze-free
    lifts.push({x:from.x+(to.x-from.x)*t+(r()-0.5)*1300,
      y:from.y+(to.y-from.y)*t+(r()-0.5)*1300, r:230+r()*160,
      lift:5.5+r()*6.5, phase:r()*6.28}); }
  for(let i=0;i<route.squalls;i++){ const t=0.3+0.45*r();
    squalls.push({x:from.x+(to.x-from.x)*t+(r()-0.5)*700,
      y:from.y+(to.y-from.y)*t+(r()-0.5)*700, r:420+r()*260,
      name:WEATHERS[(weather.id+i*3)%WEATHERS.length].name, vx:(r()-0.5)*6, vy:(r()-0.5)*6}); }
  const whales=[];
  for(let i=0;i<5;i++){ const t=0.12+r()*0.72;
    whales.push({x:from.x+(to.x-from.x)*t+(r()-0.5)*900,
      y:from.y+(to.y-from.y)*t+(r()-0.5)*900,phase:r()*6.28,surfed:false,id:i}); }
  // Regatta traffic on its own seeded stream, so adding boats never
  // reshuffles the buoys/lifts/squalls the balance was tuned against.
  // leg.boats aliases the fleet for the renderer; leg.tide is the
  // destination lagoon water waiting at splashdown time.
  const regatta=spawnRegatta(rng(g.seed*97+routeIdx*613),from,to,8);
  const boats=regatta.boats;
  const tide=tideFor(to.id,routeIdx);
  // v2 systems, each on its own seeded stream so they never reshuffle
  // the buoys/lifts/squalls the balance was tuned against: three
  // lightning gates leaning toward the storm fronts, four photo
  // subjects off the racing line, one VIP guest in the cabin seat.
  const lightningGates=spawnLightningGates(rng(g.seed*131+routeIdx*719),from,to,squalls);
  const photoTargets=spawnPhotoTargets(rng(g.seed*149+routeIdx*823),from,to,routeIdx);
  const passenger=spawnPassenger(routeIdx);
  // v3 systems, same discipline: own seeded streams. One moving
  // harbour deck crossing the lane, two asymmetric fault calls
  // scheduled early/mid-leg, five fuel-horizon rings to drink.
  const harbour=spawnHarbour(rng(g.seed*167+routeIdx*911),from,to,routeIdx);
  const faults=spawnFaults(rng(g.seed*181+routeIdx*1021),routeIdx);
  const fuelRings=spawnFuelRings(rng(g.seed*193+routeIdx*1117),from,to);
  const st=stats(g), cargoKg=CARGO[route.cargo].kg;
  g.leg={route,from,to,weather,buoys,lifts,squalls,whales,boats,regatta,tide,
    lightningGates,photoTargets,passenger,harbour,faults,fuelRings,
    fuel:FUEL_START,fuelChain:0,fuelBonus:0,ballast:0,ballastLock:0,
    harbourBonus:0,faultBonus:0,
    cargoKg,whaleBonus:0,splash:0,regattaBonus:0,wakeCrossings:0,
    lightningBonus:0,lightningChain:0,photoBonus:0,photosTaken:0,
    x:from.x,y:from.y,alt:620,speed:st.cruise+8,heading:bearing(from,to),
    bank:0,pitch:0,vario:0,hull:Math.min(st.hullMax,g.hullCarry??st.hullMax),time:0,chain:0,buoysHit:0,
    inBreeze:false,inStorm:false,stall:false,landed:false,crashed:false,
    rivals:RIVALS.map(rv=>({name:rv.name,prog:0,skill:rv.skill*(0.9+r()*0.25)})),
    distTotal:dist(from,to),scoreLeg:0,msg:'',msgT:0,trail:[]};
  g.screen='fly'; g.debrief=null; g.event=null;
  return g.leg;
}

function say(leg,text){ leg.msg=text; leg.msgT=3.2; }

// One physics step. input: {bank:-1..1, pitch:-1..1 (1=climb), brake:bool}
// Returns event strings ('buoy','breeze','squall','crash','land','lose')
// for the shell's sfx; the simulation itself never touches audio or DOM.
export function step(g,input,dt){
  const leg=g.leg; if(!leg||leg.landed||leg.crashed) return [];
  const st=stats(g), ev=[]; leg.time+=dt;
  // Bank rolls the plane; heading follows bank. Pitch trades speed/altitude.
  // Heavy cargo dulls the turn rate (cargoKg/1400, up to ~13% for copper).
  // An unanswered asymmetric fault biases the bank toward its bad side
  // until the repair/swap call is made — small, felt, never fatal.
  const tax=faultTax(leg);
  leg.bank+= (clamp(input.bank||0,-1,1)*0.98+tax.bias-leg.bank)*Math.min(1,dt*4.4);
  leg.pitch+=(clamp(input.pitch||0,-1,1)*0.46-leg.pitch)*Math.min(1,dt*3.4);
  leg.heading+=Math.sin(leg.bank)*dt*0.78*(38/Math.max(16,leg.speed))*(1-leg.cargoKg/1400);
  const stallSpeed=17;
  leg.stall=leg.speed<stallSpeed;
  if(leg.stall) leg.pitch=Math.min(leg.pitch,-0.18);
  // Energy exchange: diving buys speed, climbing spends it. Drag bleeds both.
  leg.speed+=(-Math.sin(leg.pitch)*12.5 - (leg.speed-st.cruise)*0.04
    - (input.brake?9.5:0) - Math.abs(leg.bank)*0.3)*dt;
  leg.speed=clamp(leg.speed,11,94);
  // Sea-breeze lift columns: banking inside one is the raise.
  let lift=0; leg.inBreeze=false;
  for(const th of leg.lifts){ const d=Math.hypot(leg.x-th.x,leg.y-th.y);
    if(d<th.r){ const core=1-d/th.r;
      const bankBonus=1+Math.abs(leg.bank)*1.15;
      lift=Math.max(lift,th.lift*core*bankBonus*st.lift); leg.inBreeze=true; } }
  // Squall fronts: turbulence + hull wear; counter is altitude or detour.
  leg.inStorm=false;
  for(const s of leg.squalls){ s.x+=s.vx*dt; s.y+=s.vy*dt;
    if(Math.hypot(leg.x-s.x,leg.y-s.y)<s.r && leg.alt<760){
      leg.inStorm=true; leg.hull-=dt*0.3;
      leg.bank+=Math.sin(leg.time*7+s.r)*dt*0.7; lift-=1.2;
      if(Math.random()<dt*0.4) ev.push('squall'); } }
  // Regatta traffic: boats sail their course, near-miss bonuses bank
  // into scoreLeg, wake churn adds a capped nudge of lift + wobble.
  const traffic=stepRegatta(leg,dt);
  lift+=traffic.wakeLift;
  leg.bank+=traffic.turbulence*dt;
  for(const te of traffic.events){
    if(te.kind==='near-miss'){
      say(leg,`⛵ ${te.label}! ${te.boat.skipper} · +${te.points}`);
      delightPassenger(leg,3.5,'The guest applauds the sails.');
      ev.push('regatta');
    } else if(te.kind==='too-close'){
      say(leg,`⚠ TOO CLOSE — ${te.boat.skipper} shakes a fist!`);
      ev.push('crash');
    } else if(te.kind==='wake' && leg.wakeCrossings<=3){
      say(leg,'≋ Wake churn — free lift off the sails');
    }
  }
  lift=Math.min(lift,7.6);
  // Vario: pitch*speed is the engine, sink + cargo + bank are the tax,
  // plus the fault tax and the ballast trim: in-trim floats a little,
  // out-of-trim settles toward the water until Z/X fixes it.
  leg.vario=Math.sin(leg.pitch)*leg.speed*0.8 - st.sink - leg.cargoKg/260
    - Math.abs(leg.bank)*0.55 + lift - (input.brake?1.6:0)
    - tax.sink - trimSink(leg,st.ballast);
  leg.alt+=leg.vario*dt;
  // Wind drift from the named weather front.
  const wdir=leg.weather.dir*Math.PI/180;
  const vx=Math.sin(leg.heading)*leg.speed + Math.sin(wdir)*leg.weather.wind;
  const vy=-Math.cos(leg.heading)*leg.speed - Math.cos(wdir)*leg.weather.wind;
  leg.x+=vx*dt; leg.y+=vy*dt;
  leg.trail.push({x:leg.x,y:leg.y,alt:leg.alt});
  if(leg.trail.length>90) leg.trail.shift();
  if(leg.msgT>0) leg.msgT-=dt;
  // Buoys: thread them for chain-multiplied score.
  for(const buoy of leg.buoys){ if(buoy.hit) continue;
    if(Math.hypot(leg.x-buoy.x,leg.y-buoy.y)<st.buoy && leg.alt<430){
      buoy.hit=true; leg.buoysHit++; leg.chain++;
      g.bestChain=Math.max(g.bestChain,leg.chain);
      const skim=leg.alt<250?1.6:leg.alt<340?1.25:1; // low slalom pays
      const pts=Math.round(60*leg.chain*st.cargo*skim); leg.scoreLeg+=pts;
      leg.buoyOnly=(leg.buoyOnly||0)+pts; // debrief row, no double-count
      say(leg,`⚓ BUOY ${leg.buoysHit}/${leg.buoys.length} · CHAIN ×${leg.chain}${skim>1?' · SKIM ×'+skim:''} · +${pts}`);
      delightPassenger(leg,2.6);
      ev.push('buoy'); } }
  // Whale-surf: skim low over a whale's wake for a one-off bonus + lift.
  for(const wh of leg.whales){ if(wh.surfed) continue;
    if(Math.hypot(leg.x-wh.x,leg.y-wh.y)<300 && leg.alt<300){
      wh.surfed=true; leg.whaleBonus+=140; leg.scoreLeg+=140; leg.alt+=26;
      g.whaleSurfs=(g.whaleSurfs||0)+1;
      say(leg,'🐋 WHALE SURF! +140 · wake lift');
      delightPassenger(leg,6,'The guest has seen a whale. Twice.');
      ev.push('buoy'); } }
  // Lightning gates: thread the charged ring inside its altitude
  // band and the wingtip rod drinks — chained points, speed, height.
  // The guest's feelings about this depend entirely on the guest.
  for(const ge of stepLightningGates(leg,dt,st.charge)){
    say(leg,`⚡ ${ge.gate.name.toUpperCase()} DRUNK! CHAIN ×${ge.chain} · +${ge.points}`);
    if(leg.passenger&&leg.passenger.patience>0.55)
      delightPassenger(leg,5,'The guest is thrilled. The hat is not.');
    else frightenPassenger(leg,4,'The guest objects to being seasoned.');
    ev.push('lightning'); }
  // Photo safari: hold a gazette subject in the lens cone and the
  // shutter fires itself. The guest poses, whether asked or not.
  for(const pe of stepPhotoSafari(leg,dt,st.photo)){
    say(leg,`📸 ${pe.target.icon} ${pe.target.caption} — ${pe.quality}! +${pe.points}`);
    delightPassenger(leg,3);
    ev.push('photo'); }
  // VIP mood physics: smooth banks delight, storms and stalls turn
  // the guest green. Threshold crossings announce themselves once.
  for(const me of stepPassenger(leg,dt,st.mood)){
    if(me.kind==='passenger-ecstatic')
      say(leg,`🎩 ${me.guest.name} is ECSTATIC — tip rising!`);
    else say(leg,`🎩 ${me.guest.name} is turning green… fly smooth!`);
    ev.push('passenger'); }
  // Moving harbour: fly the deck window low while she is level and
  // the harbourmaster grades the rendezvous like a carrier landing.
  for(const he of stepHarbour(leg,dt,st.deck)){
    if(he.kind==='harbour-rendezvous'){
      say(leg,`🛳 ${he.harbour.name.toUpperCase()} RENDEZVOUS · GRADE ${he.grade} · +${he.points}`);
      delightPassenger(leg,5,'The guest waved at the deck crew. They waved back.');
      ev.push('harbour');
    } else {
      say(leg,`🛳 ${he.harbour.name} is PITCHING — window shut, hold off!`);
      ev.push('fault');
    } }
  // Airframe faults: the call, the answer, the sulk. Repair is calm,
  // swap is rich and wobbly, ignoring it taxes the handling.
  for(const fe of stepFaults(leg,dt,input.call||null,st.fault)){
    if(fe.kind==='fault-call'){
      say(leg,`🛠 FAULT: ${fe.fault.name} — R repair · F swap!`);
      frightenPassenger(leg,3,'The guest heard that creak too.');
      ev.push('fault');
    } else if(fe.kind==='fault-answered'){
      say(leg,fe.call==='swap'
        ? `🛠 SWAPPED mid-air: ${fe.fault.name} · +${fe.points}`
        : `🛠 REPAIRED in flight: ${fe.fault.name} · +${fe.points}`);
      delightPassenger(leg,3.5);
      ev.push('repair');
    } else if(fe.kind==='fault-ignored'){
      say(leg,`🛠 ${fe.fault.name} settles in — handling taxed.`);
      ev.push('fault');
    } }
  // Fuel-horizon rings + ballast: every ring is fuel, trim is float.
  for(const ue of stepFuel(leg,dt,input.ballast||0,st.fuel)){
    if(ue.kind==='fuel-ring'){
      say(leg,`⛽ ${ue.ring.name.toUpperCase()} DRUNK! FUEL ${Math.round(ue.fuel)} · +${ue.points}`);
      delightPassenger(leg,2.5);
      ev.push('fuel');
    } else if(ue.inTrim){
      say(leg,'⚖ BALLAST IN TRIM — she floats honest now.');
      ev.push('ballast');
    } }
  // Rivals race the same lane; their progress prices your finish bonus.
  const myProg=1-dist(leg,leg.to)/leg.distTotal;
  for(const rv of leg.rivals) rv.prog=Math.min(1,rv.prog+dt*rv.skill*st.cruise/leg.distTotal*1.02);
  leg.myProg=clamp(myProg,0,1);
  // Landing: low, slow, roughly aligned with the water lane heading.
  // Too fast or crosswind porpoises you back up with hull damage instead
  // of ending the leg — forgiving, but the splash score still punishes it.
  const dTo=dist(leg,leg.to), rwy=leg.to.lane*Math.PI/180;
  const aligned=Math.abs(angDiff(leg.heading,rwy))<1.55||Math.abs(angDiff(leg.heading,rwy+Math.PI))<1.55;
  leg.canLand=dTo<leg.to.r*0.95 && leg.alt<90;
  if(leg.alt<=Math.max(112,leg.to.peak*0.45) && dTo<leg.to.r*1.55){
    if(leg.speed<60 && aligned) return landLeg(g,ev);
    if(leg.speed>=60){ leg.hull-=4; leg.alt=175; leg.speed=43;
      frightenPassenger(leg,9,'The guest bounced. The guest noticed.');
      say(leg,'TOO FAST — porpoised off the lagoon! Flare with SPACE.'); ev.push('crash'); }
    else { leg.hull-=5; leg.alt=165; leg.speed=39;
      frightenPassenger(leg,9);
      say(leg,`CROSSWIND SPLASH — align with lagoon lane ${String(leg.to.lane).padStart(3,'0')}°`); ev.push('crash'); }
  }
  if(leg.alt<=4){ // swamped: pontoons float, a sailboat tows you back up, once
    if(!leg.ditched){ leg.ditched=true; leg.hull-=6; leg.alt=210; leg.speed=42;
      say(leg,'SWAMPED! A sailboat towed you back up (-6 hull).'); ev.push('crash'); }
    else { leg.alt=4; leg.hull-=dt*3.5; leg.speed=Math.max(14,leg.speed-dt*8);
      if(leg.hull>0 && leg.inBreeze) leg.alt=90;
      say(leg,'SWAMPED AGAIN! Find a sea-breeze column or the leg is lost.'); } }
  if(leg.hull<=0){ leg.crashed=true; g.screen='lose'; ev.push('lose'); }
  if(leg.inBreeze && lift>4 && Math.random()<dt*0.5) ev.push('breeze');
  return ev;
}

// Splashdown accounting: cargo pay + buoy/whale score already banked in
// scoreLeg + splash score (110/70/35/12 by touchdown speed, + splash
// upgrades) + rival place bonus. Credits get pay + place bonus only.
export function landLeg(g,ev=[]){
  const leg=g.leg, st=stats(g); leg.landed=true; g.hullCarry=leg.hull;
  const cargo=CARGO[leg.route.cargo];
  const place=1+leg.rivals.filter(rv=>rv.prog>=1).length;
  const splashBase=leg.speed<30?110:leg.speed<38?70:leg.speed<48?35:12;
  // Tide water under the lane flavours the splash: deep flood floats
  // you in (+), shallow ebb over coral heads docks points (-).
  const tideMod=leg.tide?leg.tide.splashMod:0;
  const smooth=Math.max(0,splashBase+st.splash+tideMod); leg.splash=smooth;
  const hullPct=Math.round(leg.hull/st.hullMax*100);
  const pay=Math.round((leg.route.pay+cargo.pay)*st.cargo);
  const placeBonus=Math.max(0,((RIVALS.length+1)-place))*18;
  // v2 accounting: lightning + photo points already banked in
  // scoreLeg; the VIP tip is fresh credits priced by final mood and
  // splash softness, so a gentle landing literally pays twice.
  const lightning=lightningSummary(leg);
  const photo=photoSummary(leg);
  const passenger=passengerSummary(leg,splashBase);
  // v3 accounting: harbour/fault/fuel-ring points already banked in
  // scoreLeg; the horizon bonus (fuel brought home) and the ballast
  // & flare grade are priced fresh at touchdown.
  const harbour=harbourSummary(leg);
  const faults=faultSummary(leg);
  const fuel=fuelSummary(leg);
  const total=pay+leg.scoreLeg+smooth+placeBonus+passenger.tip
    +fuel.horizonBonus+fuel.flare.points;
  g.credits+=pay+placeBonus+passenger.tip; g.score+=total; g.legsDone++; g.wins++;
  const regatta=regattaSummary(leg);
  g.regattaTotal=(g.regattaTotal||0)+regatta.bonus;
  g.lightningTotal=(g.lightningTotal||0)+lightning.bonus;
  g.gatesDrunk=(g.gatesDrunk||0)+lightning.drunk;
  g.photoTotal=(g.photoTotal||0)+photo.bonus;
  g.photosTaken=(g.photosTaken||0)+photo.taken;
  g.tipsTotal=(g.tipsTotal||0)+passenger.tip;
  g.harbourTotal=(g.harbourTotal||0)+harbour.bonus;
  if(harbour.rendezvous) g.deckGrades=(g.deckGrades||0)+1;
  g.faultTotal=(g.faultTotal||0)+faults.bonus;
  g.faultsAnswered=(g.faultsAnswered||0)+faults.repaired+faults.swapped;
  g.fuelTotal=(g.fuelTotal||0)+fuel.bonus+fuel.horizonBonus;
  g.fuelRingsDrunk=(g.fuelRingsDrunk||0)+fuel.drunk;
  g.debrief={route:leg.route,cargo,pay,buoyScore:leg.buoyOnly||0,smooth,
    splash:smooth,splashBase,tideMod,tide:leg.tide,
    tideVerdict:leg.tide?tideVerdict(leg.tide):'',
    regatta,lightning,photo,passenger,harbour,faults,fuel,
    whaleBonus:leg.whaleBonus,cargoKg:leg.cargoKg,
    place,placeBonus,total,hullPct,time:leg.time,buoys:leg.buoysHit,
    ringsTotal:leg.buoys.length,chain:leg.chain};
  g.newMedals=[];
  evaluateMedals(g,g.debrief);
  g.event=EVENTS[(g.routeIdx*7+g.day)%EVENTS.length];
  g.screen='debrief'; ev.push('land');
  return ev;
}

// Harbour event choice -> reward. Upgrade-kind rewards fit the first
// unfitted upgrade of that kind free, or pay 60 credits if all fitted.
export function applyEvent(g,choice){
  if(!g.event) return '';
  const kinds=[['hull','credits'],['score','lift'],['credits','hull'],
    ['score','speed'],['credits','buoy'],['hull','credits'],
    ['hull','score'],['lift','credits'],['credits','score'],
    ['score','lift'],['score','credits'],['speed','hull'],
    ['hull','credits'],['score','buoy'],['credits','score'],
    ['score','credits'],['score','deck'],['fault','credits'],
    ['fuel','credits'],['ballast','hull']];
  const kind=kinds[g.event.id][choice?1:0]; let text='';
  if(kind==='credits'){ g.credits+=70; text='+70 credits'; }
  if(kind==='score'){ g.score+=120; text='+120 score'; }
  if(kind==='hull'&&g.leg){ g.leg.hull=Math.min(stats(g).hullMax,g.leg.hull+25); text='hull patched +25'; }
  if(kind==='lift'||kind==='buoy'||kind==='speed'||kind==='splash'
    ||kind==='charge'||kind==='photo'||kind==='mood'
    ||kind==='deck'||kind==='fault'||kind==='fuel'||kind==='ballast'){
    const free=UPGRADES.find(u=>u.kind===kind&&!g.upgrades.includes(u.id));
    if(free){ g.upgrades.push(free.id); text=`fitted: ${free.name}`; }
    else { g.credits+=60; text='+60 credits'; } }
  g.event=null; return text;
}

// Advance the campaign; day ticks every four routes. Returns 'win' after
// route 48 so the shell can bank the meta campaign win.
export function nextRoute(g){
  g.routeIdx++;
  if(g.routeIdx>=ROUTES.length){ g.screen='win';
    g.newMedals=[]; evaluateMedals(g,g.debrief); return 'win'; }
  g.day=1+Math.floor(g.routeIdx/4); g.screen='map'; return 'map';
}

// Dock purchases. Buying a plane also switches to it; re-clicking an owned
// plane just switches back. Returns the message shown on the chart screen.
export function buy(g,kind,id){
  if(kind==='plane'){ const gl=SEAPLANES[id];
    if(g.ownedPlanes.includes(id)){ g.plane=id; return `Now flying ${gl.name}`; }
    if(g.credits<gl.cost) return 'Not enough credits';
    g.credits-=gl.cost; g.ownedPlanes.push(id); g.plane=id;
    return `Bought & flying ${gl.name}`; }
  const u=UPGRADES[id];
  if(g.upgrades.includes(id)) return 'Already fitted';
  if(g.credits<u.cost) return 'Not enough credits';
  g.credits-=u.cost; g.upgrades.push(id); return `Fitted ${u.name}`;
}

// Repair at 2 credits per hull point, capped by what you can afford;
// hullCarry is updated so the repair survives into the next leg.
export function repair(g){
  if(!g.leg) return 'No leg to repair';
  const missing=Math.round(stats(g).hullMax-g.leg.hull);
  const cost=Math.min(g.credits,missing*2);
  g.credits-=cost; g.leg.hull+=cost/2; g.hullCarry=g.leg.hull;
  return cost?`Repaired for ${cost} credits`:'Hull already sound';
}

// Autopilot used by the headless playtest (and the ?shot= staging): steer to
// the next buoy, then the lagoon lane; hunt lifts when low; flare on final.
// It flies like a decent player, not a cheat: same inputs, same physics.
export function autopilot(g){
  const leg=g.leg; if(!leg) return {bank:0,pitch:0,brake:false};
  const dTo=dist(leg,leg.to);
  // v3 housekeeping, like a decent pilot: trim the ballast to the
  // cargo, and answer a fault call after a human beat — swap the
  // odd-numbered faults, repair the even ones, never ignore.
  const fault=activeFault(leg);
  const call=fault&&leg.time-fault.calledAt>1.4
    ?(fault.id%2?'swap':'repair'):null;
  const wantTrim=optimalTrim(leg.cargoKg);
  const ballast=(leg.ballast||0)<wantTrim?1:(leg.ballast||0)>wantTrim?-1:0;
  const extra={call,ballast};
  // Earn altitude first: circle banked inside a breeze until rich again.
  if(dTo>950 && leg.alt<470){
    let best=null,bd=1e9;
    for(const th of leg.lifts){ const d=Math.hypot(leg.x-th.x,leg.y-th.y);
      if(d<bd){bd=d;best=th;} }
    if(best && bd<best.r*0.75 && leg.alt<460)
      // Bank harder in the column: lift scales with |bank|, so a tighter
      // circle buys altitude faster and cuts the timeout legs (21 in v1).
      return {bank:0.88,pitch:leg.speed<30?-0.3:0.05,brake:false,...extra};
    if(leg.alt<250 && best && bd>best.r*0.75){
      const err=angDiff(bearing(leg,best),leg.heading);
      return {bank:clamp(err*0.8,-0.6,0.6),
        pitch:leg.speed<32?-0.32:clamp((400-leg.alt)/300,-0.3,0.4),brake:false,...extra};
    }
  }
  let target=leg.to, targetAlt=clamp(dTo*0.1,42,380);
  // Opportunistic deck rendezvous: if the moving harbour is ahead
  // and the window is open, bend the line over her deck at approach
  // height — the graded bonus is worth a gentle detour, never final.
  const deck=leg.harbour;
  if(deck&&!deck.rendezvous&&dTo>1800){
    const dd=Math.hypot(leg.x-deck.x,leg.y-deck.y);
    if(dd<1900&&(deck.windowOpen||dd>850)
      &&Math.abs(angDiff(bearing(leg,deck),leg.heading))<1.05){
      target=deck; targetAlt=290; } }
  const next=leg.buoys.find(r=>!r.hit);
  if(next && dTo>1400 && target!==deck){ const rd=Math.hypot(leg.x-next.x,leg.y-next.y);
    if(rd<1350 && Math.abs(angDiff(bearing(leg,next),leg.heading))<1.05){
      target=next; targetAlt=210; } } // slalom low for skim
  let want=bearing(leg,target);
  // Detour round named squall fronts on a fixed side, never through them.
  for(const s of leg.squalls){ const d=Math.hypot(leg.x-s.x,leg.y-s.y);
    const errS=angDiff(bearing(leg,s),leg.heading);
    if(d<s.r && leg.alt<760) want=bearing(s,leg); // inside: fly straight out
    else if(d<s.r+480 && leg.alt<760 && Math.abs(errS)<1.0)
      want=bearing(leg,s)+(errS>=0?-1.25:1.25); }
  // On short final, swing the nose onto the lagoon-lane heading
  // (whichever direction is nearer) instead of orbiting the island:
  // crosswind porpoise loops were the other v2 timeout family.
  if(dTo<650){
    const lane=leg.to.lane*Math.PI/180;
    want=Math.abs(angDiff(lane,leg.heading))<Math.abs(angDiff(lane+Math.PI,leg.heading))
      ?lane:lane+Math.PI;
  }
  const err=angDiff(want,leg.heading);
  const bank=clamp(err*0.75,-0.58,0.58);
  const desiredSpeed=dTo<900?40:64;
  let pitch=clamp((targetAlt-leg.alt)/300+(leg.speed-desiredSpeed)*0.018,-0.45,0.5);
  if(leg.speed<30) pitch=-0.38;
  // Commit to the descent on final. The old 135 m threshold orbited
  // forever at exactly 135 m over short lanes (v2 playtest timeouts);
  // 105 m is below the splash trigger, so the leg always resolves.
  if(dTo<750 && leg.alt>105) pitch=-1;
  const brake=(dTo<1150 && leg.speed>44)||(dTo<650 && leg.speed>35); // flare for the water lane
  return {bank,pitch,brake,...extra};
}
