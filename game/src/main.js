// SALTWIND AIR shell: input (keyboard/mouse/touch), game loop, screens,
// localStorage meta (best score / campaigns won), daily seed, and the
// ?shot= staging that renders real seeded states for the screenshots.
// The simulation lives in engine.js (pure, headless-testable); this file
// only translates player input into engine inputs and engine events to sfx.
import {newGame,startLeg,step,buy,repair,applyEvent,nextRoute,autopilot,bearing,stats} from './engine.js';
import {draw,buttons,W,H} from './render.js';
import {audioInit,audioWind,audioMute,sfx} from './audio.js';
import {restoreMedals} from './medals.js';

const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
const params=new URLSearchParams(location.search);
const today=new Date();
// Daily seed: everyone who opens the game today flies the same archipelago.
const dailySeed=params.has('seed')?Number(params.get('seed'))
  :today.getFullYear()*10000+(today.getMonth()+1)*100+today.getDate();
let meta={best:0,wins:0,medals:[]};
try{ meta={...meta,...JSON.parse(localStorage.getItem('saltwind-air-meta')||'{}')}; }catch(e){}
let g=newGame(dailySeed); g.meta=meta;
restoreMedals(g,meta.medals); // logbook honours survive between campaigns
startLeg(g,0); g.screen='title'; // living scene behind the title
const keys={};
let last=performance.now(), varioBeep=0;

function saveMeta(){
  meta.best=Math.max(meta.best,g.score);
  meta.medals=[...new Set([...(meta.medals||[]),...(g.medals||[])])];
  try{ localStorage.setItem('saltwind-air-meta',JSON.stringify(meta)); }catch(e){}
}
// Button actions come from render.js hit-boxes: 'start','map','launch',
// 'plane:<id>','upgrade:<id>','event:<0|1>' and friends.
function act(action){
  audioInit(); sfx.click();
  if(action==='start'){ g.routeIdx=0; startLeg(g,0); }
  else if(action==='map'){ g.screen='map'; }
  else if(action==='launch'){ startLeg(g,g.routeIdx); }
  else if(action==='help'){ g.help=!g.help; }
  else if(action==='repair'){ g.message=repair(g); }
  else if(action==='next'){ const r=nextRoute(g); if(r==='win'){meta.wins++;sfx.win();saveMeta();} }
  else if(action==='restart'){ const keep=g.meta, keepMedals=g.medals;
    g=newGame(dailySeed+Math.floor(Math.random()*999)); g.meta=keep;
    restoreMedals(g,keepMedals);
    startLeg(g,0); g.screen='title'; }
  else if(action.startsWith('plane:')){ g.message=buy(g,'plane',Number(action.slice(7))); sfx.coin(); }
  else if(action.startsWith('upgrade:')){ g.message=buy(g,'upgrade',Number(action.slice(8))); sfx.coin(); }
  else if(action.startsWith('event:')){ g.message=applyEvent(g,Number(action.slice(6))); sfx.coin(); }
}
canvas.addEventListener('pointerdown',e=>{
  const r=canvas.getBoundingClientRect();
  const x=(e.clientX-r.left)*W/r.width, y=(e.clientY-r.top)*H/r.height;
  const b=[...buttons].reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  if(b) act(b.action);
});
addEventListener('keydown',e=>{
  keys[e.key.toLowerCase()]=true; audioInit();
  if(e.key===' '){ keys.brake=true; e.preventDefault(); }
  if(e.key.toLowerCase()==='h') g.help=!g.help;
  if(e.key.toLowerCase()==='p') g.paused=!g.paused;
  if(e.key.toLowerCase()==='m'&&g.screen!=='fly') g.screen='map';
  if(e.key.toLowerCase()==='m'&&g.screen==='fly') g.message='Chart opens at the next landing';
  if(e.key==='Enter'&&g.screen==='title') act('start');
  if(e.key==='Enter'&&g.screen==='map') act('launch');
});
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false;
  if(e.key===' ') keys.brake=false; });
document.querySelectorAll('#touch button').forEach(b=>{
  const k=b.dataset.k;
  b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true;audioInit();});
  b.addEventListener('pointerup',()=>keys[k]=false);
  b.addEventListener('pointerleave',()=>keys[k]=false);
});
// Keyboard/touch state -> engine input. Arrows and WASD are equivalent.
// R repairs a fault call, F swaps the spare; Z/X shift ballast fore/aft.
function input(){
  return {bank:(keys.arrowright||keys.d||keys.right?1:0)-(keys.arrowleft||keys.a||keys.left?1:0),
    pitch:(keys.arrowup||keys.w||keys.up?1:0)-(keys.arrowdown||keys.s||keys.down?1:0),
    brake:!!keys.brake,
    call:keys.r?'repair':keys.f?'swap':null,
    ballast:(keys.x?1:0)-(keys.z?1:0)};
}
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(g.screen==='fly'&&!g.paused&&!g.help&&!params.has('shot')){
    const ev=step(g,input(),dt);
    for(const e of ev){ if(e==='buoy')sfx.buoy(g.leg.chain);
      if(e==='regatta')sfx.buoy(Math.min(6,g.leg.chain+2));
      if(e==='lightning')sfx.lightning(g.leg.lightningChain||1);
      if(e==='photo')sfx.photo();
      if(e==='passenger')sfx.passenger((g.leg.passenger?.mood||0)>=70);
      if(e==='harbour')sfx.harbour();
      if(e==='fault')sfx.fault();
      if(e==='repair')sfx.repair();
      if(e==='fuel')sfx.fuel(g.leg.fuelChain||1);
      if(e==='ballast')sfx.ballast();
      if(e==='breeze')sfx.breeze(); if(e==='squall')sfx.squall();
      if(e==='crash')sfx.crash(); if(e==='land'){sfx.land();saveMeta();}
      if(e==='lose'){sfx.lose();saveMeta();} }
    audioWind(g.leg.speed,g.leg.vario);
    varioBeep-=dt;
    if(g.leg.inBreeze&&varioBeep<=0){ sfx.breeze(); varioBeep=0.9; }
  }
  draw(ctx,g);
  requestAnimationFrame(frame);
}

// --- Screenshot staging: real states, seeded, via ?shot=cover|title|delivered|hangar
// stageCover poses a mid-leg action moment: low over the lagoon, banked,
// three buoys threaded and glowing ahead, breeze column left, squall wall
// right, rivals in-scene, whale below — annotations on for the cover only.
function stageCover(){
  g.routeIdx=7; g.credits=640; g.score=2480; g.plane=2; g.ownedPlanes=[0,1,2];
  g.upgrades=[0,3,6,9]; startLeg(g,7);
  const leg=g.leg, to=leg.to, h=bearing(leg.from,to);
  leg.heading=h; leg.x=to.x-Math.sin(h)*2600; leg.y=to.y+Math.cos(h)*2600;
  leg.alt=255; leg.speed=58; leg.bank=0.38; leg.pitch=0.06; leg.vario=2.8; leg.whaleBonus=140;
  leg.chain=3; leg.buoysHit=3; leg.scoreLeg=360; leg.hull=stats(g).hullMax*0.82;
  leg.inBreeze=true; leg.myProg=0.46; leg.time=74; g.annotate=true;
  // Three buoys threaded behind, three glowing ahead in a curving chain.
  const buoyAt=[[-520,-160],[-360,60],[-210,-40],[780,60],[1500,-60],[2150,-40],[2700,-20]];
  leg.buoys.forEach((r,i)=>{ const [d,lat]=buoyAt[i]||[2400,0];
    r.x=leg.x+Math.sin(h)*d+Math.cos(h)*lat; r.y=leg.y-Math.cos(h)*d+Math.sin(h)*lat;
    r.alt=0; r.hit=i<3; });
  const rx=Math.cos(h), ry=Math.sin(h);
  leg.lifts[0]={x:leg.x+Math.sin(h)*950-rx*720,y:leg.y-Math.cos(h)*950-ry*720,
    r:340,lift:9.4,phase:1.2};
  leg.lifts[1]={x:leg.x+Math.sin(h)*2100-rx*1150,y:leg.y-Math.cos(h)*2100-ry*1150,
    r:300,lift:8.2,phase:3.1};
  leg.lifts=leg.lifts.slice(0,2); // staged columns only, no random clutter
  leg.squalls[0]={x:leg.x+Math.sin(h)*2900+rx*1900,y:leg.y-Math.cos(h)*2900+ry*1900,
    r:620,name:'Squallledger Front',vx:0,vy:0};
  leg.trail=Array.from({length:40},(_,i)=>({x:leg.x-Math.sin(h)*i*26+Math.sin(i*0.4)*36,
    y:leg.y+Math.cos(h)*i*26,alt:leg.alt-i*2.2}));
  leg.rivals.forEach((rv,i)=>rv.prog=0.36+i*0.022);
  const at=(d,lat)=>({x:leg.x+Math.sin(h)*d+Math.cos(h)*lat,y:leg.y-Math.cos(h)*d+Math.sin(h)*lat});
  leg.whales=[{...at(1250,-820),phase:1.1,surfed:false,id:0},{...at(2400,820),phase:3.4,surfed:false,id:1}];
  leg.boats=[{...at(1000,-1150),heading:0.7,id:0,sail:'#ffd166',skipper:'Sailmaker Jo',heel:0.3,nearMissPoints:90},
    {...at(1800,1050),heading:2.4,id:1,sail:'#90e0c0',skipper:'Ana Lantern',heel:-0.2},
    {...at(2600,-650),heading:1.2,id:2,sail:'#ef476f',skipper:'Captain Brine',heel:0.15}];
  leg.regattaBonus=150; leg.wakeCrossings=2;
  // v2 cover staging: one gate already drunk behind, the Copper Halo
  // crackling ahead-left at its altitude, the Fuse waiting by the
  // squall; a whale breach framed in the lens cone with the focus
  // ring nearly full; Madame Pearl ecstatic in the cabin seat.
  leg.lightningGates=[
    {...at(660,-660),id:0,name:'First Spark',alt:300,r:300,band:185,drunk:true,points:90,phase:0.7},
    {...at(1150,-760),id:1,name:'Copper Halo',alt:360,r:300,band:185,drunk:false,points:0,phase:2.2},
    {...at(2750,1350),id:2,name:'The Postmaster\u2019s Fuse',alt:430,r:300,band:185,drunk:false,points:0,phase:4.1}];
  leg.lightningBonus=90; leg.lightningChain=1;
  leg.photoTargets=[
    {...at(760,880),id:0,kind:'sail-race',caption:'Regatta flagship, full sail',points:70,icon:'⛵',alt:90,snapped:true,focus:1,earned:88,quality:'sharp'},
    {...at(1500,980),id:1,kind:'whale-breach',caption:'Whale breaching off the lane',points:95,icon:'🐋',alt:60,snapped:false,focus:0.72,earned:0,quality:''},
    {...at(2200,-980),id:2,kind:'squall-rainbow',caption:'Rainbow in the squall wall',points:120,icon:'🌈',alt:260,snapped:false,focus:0,earned:0,quality:''}];
  leg.photoBonus=88; leg.photosTaken=1;
  if(leg.passenger){ leg.passenger.mood=92; leg.passenger.bestMood=92; leg.passenger.delights=6; }
  // v3 cover staging: the Pitching Post sailing across the lane
  // ahead-left with her deck level and window ring glowing, a fuel
  // ring waiting right at cruising height (two already drunk), and
  // a live fault call on the left pontoon demanding R or F.
  leg.harbour={...at(1500,-560),id:0,name:'Pitching Post',speed:7.5,period:9,
    blurb:'',vx:0,vy:0,heading:h,phase:0.4,pitch:0.12,windowOpen:true,
    rendezvous:false,grade:'',points:0,closest:900};
  leg.fuelRings=[
    {...at(2600,-1100),id:0,name:'First Sip',alt:300,r:340,band:230,drunk:true,points:55,phase:0.5},
    {...at(2600,1150),id:1,name:'Horizon Draught',alt:340,r:340,band:230,drunk:true,points:70,phase:1.4},
    {...at(900,430),id:2,name:'The Long Drink',alt:310,r:340,band:230,drunk:false,points:0,phase:2.3},
    {...at(2500,950),id:3,name:'Reserve Keeper',alt:380,r:340,band:230,drunk:false,points:0,phase:3.2},
    {...at(3100,-800),id:4,name:'Last Light Refill',alt:290,r:340,band:230,drunk:false,points:0,phase:4.1}];
  leg.fuel=71; leg.fuelChain=2; leg.fuelBonus=125;
  leg.ballast=2; // copper cargo rides aft: in trim
  leg.faults=[
    {id:0,name:'Left pontoon dragging',side:'left',bias:-0.085,sink:0.16,
     blurb:'',triggerAt:70,state:'calling',calledAt:72,answeredIn:0,points:0},
    {id:5,name:'Right float taking spray',side:'right',bias:0.07,sink:0.14,
     blurb:'',triggerAt:96,state:'pending',calledAt:0,answeredIn:0,points:0}];
  leg.faultBonus=0; leg.harbourBonus=0; leg.buoyOnly=360;
  leg.scoreLeg=360+90+88+125;
  g.medals=['first-splash','full-chain','whale-rider','mast-top','feather','photo-finish'];
  g.meta={best:18420,wins:2,medals:g.medals};
  leg.msg='🛳 DECK LEVEL — WINDOW OPEN! · 🛠 R/F?'; leg.msgT=2.95; g.screen='fly';
}
const shot=params.get('shot');
if(shot==='cover') stageCover();
else if(shot==='title'){ stageCover(); g.annotate=false; g.screen='title'; }
else if(shot==='delivered'){ stageCover(); g.annotate=false;
  g.debrief={route:g.leg.route,cargo:{icon:'MEDS',name:'medicine vials',kg:44},pay:315,
    buoyScore:612,smooth:138,splash:138,splashBase:110,tideMod:28,
    tide:g.leg.tide,whaleBonus:140,cargoKg:44,place:2,placeBonus:216,total:3181,hullPct:82,
    harbour:{name:'Pitching Post',rendezvous:true,grade:'A',bonus:260,
      verdict:'Pitching Post: deck window flown, grade A. The harbourmaster applauded.'},
    faults:{total:2,repaired:1,swapped:1,ignored:0,bonus:302,
      verdict:'Every fault call answered. She flies honest again.'},
    fuel:{drunk:4,total:5,bonus:285,fuelLeft:78,horizonBonus:66,
      flare:{grade:'A',points:105},verdict:'Landed rich.'},
    lightning:{drunk:2,total:3,bonus:230,verdict:'Two rings drunk.'},
    photo:{taken:2,total:4,bonus:176,bestCaption:'🐋 Whale breaching off the lane (cover shot)'},
    passenger:{name:'Madame Pearl',hearts:'♥♥♥♥♥',label:'ecstatic',tip:186,
      verdict:'Madame Pearl demanded the pilot\u2019s autograph.'},
    regatta:{bonus:150,buzzed:2,fleet:8,wakeCrossings:2,
      verdict:'Skippers waved. Mostly with all fingers.'},
    time:56,buoys:6,ringsTotal:7,chain:4};
  g.newMedals=[{icon:'⛵',name:'Mast-Top Buzz'}];
  g.event={id:0,text:'A fisher waves a spare thermos.',
    a:'Take the tea (+hull)',b:'Trade a stamp (+credits)'};
  g.screen='debrief'; }
else if(shot==='hangar'){ g.credits=1280; g.score=2480; g.routeIdx=7;
  g.plane=2; g.ownedPlanes=[0,1,2]; g.upgrades=[0,3,6,9,12];
  startLeg(g,7); g.annotate=false; g.screen='map'; }
else if(shot==='win'){ stageCover(); g.legsDone=56; g.score=127061;
  g.gatesDrunk=105; g.photosTaken=101; g.tipsTotal=7140;
  g.deckGrades=15; g.faultsAnswered=112; g.fuelRingsDrunk=123;
  g.credits=2310; g.bestChain=6; g.screen='win'; }
else if(shot==='lose'){ stageCover(); g.legsDone=11; g.score=5210; g.screen='lose'; }
window.__saltwind={g,act,startLeg,step,autopilot}; // playtest hook
draw(ctx,g);
requestAnimationFrame(frame);
