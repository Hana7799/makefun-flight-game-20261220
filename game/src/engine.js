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
// Grid 7x4 with jitter, radius/peak/lane-heading derived from the index so
// every island has a distinct lagoon lane to align with on splashdown.
export function layout(seed){
  const r=rng(seed^0x51ab);
  return ISLANDS.map((is,i)=>{
    return {...is,x:(i%7)*1120-3360+(r()-0.5)*560,
      y:Math.floor(i/7)*1040-1560+(r()-0.5)*520,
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
    event:null, debrief:null, day:1, weather:0, paused:false, help:false,
    message:'', msgT:0};
}

// Effective stats: plane base + every fitted upgrade, summed by kind.
// sink is floored at 0.45 so waxed canvas can never make you float forever.
export function stats(g){
  const gl=SEAPLANES[g.plane]; let sink=gl.sink,lift=1,buoy=235,cargo=1,hull=gl.hull,speed=0,splash=0;
  for(const id of g.upgrades){ const u=UPGRADES[id];
    if(u.kind==='sink')sink+=u.amount; if(u.kind==='lift')lift+=u.amount;
    if(u.kind==='buoy')buoy+=u.amount; if(u.kind==='splash')splash+=u.amount; if(u.kind==='cargo')cargo+=u.amount;
    if(u.kind==='hull')hull+=u.amount; if(u.kind==='speed')speed+=u.amount; }
  return {plane:gl,sink:Math.max(0.45,sink),lift,buoy,cargo,hullMax:hull,cruise:gl.cruise+speed,splash};
}

// Start a mail leg: spawn high over the origin, buoys + lifts threaded
// toward the destination, named squall fronts drifting across the lane.
// Buoys sit on the water (alt 0) and must be threaded below 430 m; lifts
// stop at t=0.84 so the final approach is always breeze-free and honest.
export function startLeg(g,routeIdx=g.routeIdx){
  const route=ROUTES[routeIdx], from=g.islands[route.from], to=g.islands[route.to];
  const r=rng(g.seed*31+routeIdx*1013);
  const weather=WEATHERS[(routeIdx*5+Math.floor(r()*3))%14]; g.weather=weather.id;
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
      name:WEATHERS[(weather.id+i*3)%14].name, vx:(r()-0.5)*6, vy:(r()-0.5)*6}); }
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
  const st=stats(g), cargoKg=CARGO[route.cargo].kg;
  g.leg={route,from,to,weather,buoys,lifts,squalls,whales,boats,regatta,tide,
    cargoKg,whaleBonus:0,splash:0,regattaBonus:0,wakeCrossings:0,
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
  leg.bank+= (clamp(input.bank||0,-1,1)*0.98-leg.bank)*Math.min(1,dt*4.4);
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
      ev.push('regatta');
    } else if(te.kind==='too-close'){
      say(leg,`⚠ TOO CLOSE — ${te.boat.skipper} shakes a fist!`);
      ev.push('crash');
    } else if(te.kind==='wake' && leg.wakeCrossings<=3){
      say(leg,'≋ Wake churn — free lift off the sails');
    }
  }
  lift=Math.min(lift,7.6);
  // Vario: pitch*speed is the engine, sink + cargo + bank are the tax.
  leg.vario=Math.sin(leg.pitch)*leg.speed*0.8 - st.sink - leg.cargoKg/260
    - Math.abs(leg.bank)*0.55 + lift - (input.brake?1.6:0);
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
      say(leg,`⚓ BUOY ${leg.buoysHit}/${leg.buoys.length} · CHAIN ×${leg.chain}${skim>1?' · SKIM ×'+skim:''} · +${pts}`);
      ev.push('buoy'); } }
  // Whale-surf: skim low over a whale's wake for a one-off bonus + lift.
  for(const wh of leg.whales){ if(wh.surfed) continue;
    if(Math.hypot(leg.x-wh.x,leg.y-wh.y)<300 && leg.alt<300){
      wh.surfed=true; leg.whaleBonus+=140; leg.scoreLeg+=140; leg.alt+=26;
      g.whaleSurfs=(g.whaleSurfs||0)+1;
      say(leg,'🐋 WHALE SURF! +140 · wake lift'); ev.push('buoy'); } }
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
      say(leg,'TOO FAST — porpoised off the lagoon! Flare with SPACE.'); ev.push('crash'); }
    else { leg.hull-=5; leg.alt=165; leg.speed=39;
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
  const placeBonus=Math.max(0,(12-place))*18;
  const total=pay+leg.scoreLeg+smooth+placeBonus;
  g.credits+=pay+placeBonus; g.score+=total; g.legsDone++; g.wins++;
  const regatta=regattaSummary(leg);
  g.regattaTotal=(g.regattaTotal||0)+regatta.bonus;
  g.debrief={route:leg.route,cargo,pay,buoyScore:leg.scoreLeg,smooth,
    splash:smooth,splashBase,tideMod,tide:leg.tide,
    tideVerdict:leg.tide?tideVerdict(leg.tide):'',
    regatta,whaleBonus:leg.whaleBonus,cargoKg:leg.cargoKg,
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
    ['hull','credits'],['score','buoy']];
  const kind=kinds[g.event.id][choice?1:0]; let text='';
  if(kind==='credits'){ g.credits+=70; text='+70 credits'; }
  if(kind==='score'){ g.score+=120; text='+120 score'; }
  if(kind==='hull'&&g.leg){ g.leg.hull=Math.min(stats(g).hullMax,g.leg.hull+25); text='hull patched +25'; }
  if(kind==='lift'||kind==='buoy'||kind==='speed'||kind==='splash'){
    const free=UPGRADES.find(u=>u.kind===kind&&!g.upgrades.includes(u.id));
    if(free){ g.upgrades.push(free.id); text=`fitted: ${free.name}`; }
    else { g.credits+=60; text='+60 credits'; } }
  g.event=null; return text;
}

// Advance the campaign; day ticks every four routes. Returns 'win' after
// route 42 so the shell can bank the meta campaign win.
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
  // Earn altitude first: circle banked inside a breeze until rich again.
  if(dTo>950 && leg.alt<470){
    let best=null,bd=1e9;
    for(const th of leg.lifts){ const d=Math.hypot(leg.x-th.x,leg.y-th.y);
      if(d<bd){bd=d;best=th;} }
    if(best && bd<best.r*0.75 && leg.alt<460)
      // Bank harder in the column: lift scales with |bank|, so a tighter
      // circle buys altitude faster and cuts the timeout legs (21 in v1).
      return {bank:0.88,pitch:leg.speed<30?-0.3:0.05,brake:false};
    if(leg.alt<250 && best && bd>best.r*0.75){
      const err=angDiff(bearing(leg,best),leg.heading);
      return {bank:clamp(err*0.8,-0.6,0.6),
        pitch:leg.speed<32?-0.32:clamp((400-leg.alt)/300,-0.3,0.4),brake:false};
    }
  }
  let target=leg.to, targetAlt=clamp(dTo*0.1,42,380);
  const next=leg.buoys.find(r=>!r.hit);
  if(next && dTo>1400){ const rd=Math.hypot(leg.x-next.x,leg.y-next.y);
    if(rd<1350 && Math.abs(angDiff(bearing(leg,next),leg.heading))<1.05){
      target=next; targetAlt=210; } } // slalom low for skim
  let want=bearing(leg,target);
  // Detour round named squall fronts on a fixed side, never through them.
  for(const s of leg.squalls){ const d=Math.hypot(leg.x-s.x,leg.y-s.y);
    const errS=angDiff(bearing(leg,s),leg.heading);
    if(d<s.r && leg.alt<760) want=bearing(s,leg); // inside: fly straight out
    else if(d<s.r+480 && leg.alt<760 && Math.abs(errS)<1.0)
      want=bearing(leg,s)+(errS>=0?-1.25:1.25); }
  const err=angDiff(want,leg.heading);
  const bank=clamp(err*0.75,-0.58,0.58);
  const desiredSpeed=dTo<900?40:64;
  let pitch=clamp((targetAlt-leg.alt)/300+(leg.speed-desiredSpeed)*0.018,-0.45,0.5);
  if(leg.speed<30) pitch=-0.38;
  if(dTo<750 && leg.alt>135) pitch=-1; // commit to the descent on final
  const brake=(dTo<1150 && leg.speed>44)||(dTo<650 && leg.speed>35); // flare for the water lane
  return {bank,pitch,brake};
}
