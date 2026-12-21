// SALTWIND AIR renderer: golden-hour chase view over a turquoise lagoon,
// one coral seaplane hero on pontoons with wake spray, rival seaplanes
// in-scene, a numbered buoy slalom receding over the water, sailboats and
// whales below, a squall wall at the frame edge — three-chip HUD.
// Canvas only, no assets: everything is drawn from simulation state.
// Design rule: every frame must read at thumbnail size. Labels only where
// they earn it (target island, next buoy, named squall when close).
import {ISLANDS,ROUTES,SEAPLANES,UPGRADES,WEATHERS,RIVALS,CARGO,COUNTS} from './data.js';
import {clamp,deg,dist,bearing,angDiff,stats} from './engine.js';
import {tideFor,tideLine,tideExtremes,hoursToHighWater} from './tides.js';
import {medalRibbon,medalProgress,freshMedalLine} from './medals.js';
import {nearestBoat} from './regatta.js';
import {nextLightningGate,lightningGateLabel} from './lightning.js';
import {moodHearts,moodLabel} from './passengers.js';
import {framedSubject} from './photo.js';
import {harbourLabel} from './harbour.js';
import {activeFault,faultLabel} from './faults.js';
import {nextFuelRing,optimalTrim} from './fuel.js';

export const W=1280,H=720;
export let buttons=[];
const F=(s,w=700)=>`${w} ${s}px Georgia,serif`;
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);
  c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function chip(c,x,y,w,h,fill='rgba(8,32,48,0.78)',line='rgba(255,209,102,0.55)'){
  rr(c,x,y,w,h,14);c.fillStyle=fill;c.fill();c.strokeStyle=line;c.lineWidth=1.6;c.stroke();}
function txt(c,s,x,y,size=16,color='#fff8e7',align='left',w=700){
  c.font=F(size,w);c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);}
function shadowTxt(c,s,x,y,size,color,align='center',w=900){
  c.save();c.shadowColor='rgba(0,20,40,0.65)';c.shadowBlur=10;c.shadowOffsetY=3;
  txt(c,s,x,y,size,color,align,w);c.restore();}
function btn(c,x,y,w,h,label,action,hot=false,size=19){
  rr(c,x,y,w,h,14);c.fillStyle=hot?'#e76f51':'rgba(10,52,74,0.9)';c.fill();
  c.strokeStyle='#ffd166';c.lineWidth=2;c.stroke();
  txt(c,label,x+w/2,y+h/2,size,'#fff8e7','center',900);
  buttons.push({x,y,w,h,action});}
function bar(c,x,y,w,h,frac,color){
  rr(c,x,y,w,h,h/2);c.fillStyle='rgba(0,0,0,0.45)';c.fill();
  if(frac>0.01){rr(c,x,y,Math.max(h,w*clamp(frac,0,1)),h,h/2);c.fillStyle=color;c.fill();}}

// Project a world point into the chase view. Returns null behind the plane.
function proj(leg,x,y,alt=0){
  const dx=x-leg.x, dy=y-leg.y;
  const fwd=dx*Math.sin(leg.heading)-dy*Math.cos(leg.heading);
  const right=dx*Math.cos(leg.heading)+dy*Math.sin(leg.heading);
  if(fwd<-300) return null;
  const s=800/(Math.max(fwd,40)+250);
  return {x:W/2+right*s, y:272+(leg.alt-alt)*s*0.5, s, fwd, right};
}
const hash=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);};

function drawSky(c,g){
  const leg=g.leg, t=leg?leg.time:0;
  // Golden hour: indigo zenith -> amber horizon -> deep teal sea.
  const sky=c.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#1b7fa8');sky.addColorStop(0.3,'#57c4d6');
  sky.addColorStop(0.47,'#c9f2e4');sky.addColorStop(0.55,'#ffd98a');
  sky.addColorStop(0.585,'#ffb26b');sky.addColorStop(0.6,'#12a5b8');
  sky.addColorStop(1,'#076b8a');c.fillStyle=sky;c.fillRect(0,0,W,H);
  // Low sun, left of centre, big soft glow — the drama anchor.
  const sx=175,sy=378;
  const sg=c.createRadialGradient(sx,sy,10,sx,sy,360);
  sg.addColorStop(0,'rgba(255,236,170,0.95)');sg.addColorStop(0.18,'rgba(255,196,96,0.55)');
  sg.addColorStop(0.55,'rgba(247,160,80,0.16)');sg.addColorStop(1,'rgba(247,160,80,0)');
  c.fillStyle=sg;c.fillRect(0,0,W,H);
  c.fillStyle='#fff3c4';c.beginPath();c.arc(sx,sy,36,0,7);c.fill();
  // Sun glitter path on the sea.
  for(let i=0;i<60;i++){const y=440+hash(i*3)*268, spread=40+(y-440)*0.55;
    const x=sx+(hash(i*7)-0.5)*spread*2+Math.sin(t*1.6+i)*7, w=14+hash(i)*54;
    c.strokeStyle=`rgba(255,214,130,${0.5-hash(i*5)*0.3})`;c.lineWidth=2.4;
    c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x+w/2,y);c.stroke();}
  // Sparse sea sparkle elsewhere.
  c.strokeStyle='rgba(190,230,240,0.28)';c.lineWidth=2;
  for(let i=0;i<26;i++){const y=452+hash(i*11)*250,x=hash(i*13)*1400-60,w=22+hash(i)*48;
    c.beginPath();c.arc(x,y,w,3.4,5.85);c.stroke();}
  // Shallow turquoise lagoon patches glowing through the sea.
  for(let i=0;i<9;i++){const y=455+hash(i*53)*245,x=hash(i*59)*1400-60;
    c.fillStyle=`rgba(64,224,208,${0.10+hash(i)*0.10})`;
    c.beginPath();c.ellipse(x,y,90+hash(i*61)*170,13+hash(i)*16,0,0,7);c.fill();}
  // Distant island silhouettes on the horizon (parallax depth).
  c.fillStyle='rgba(23,58,84,0.34)';
  for(let i=0;i<7;i++){const x=((hash(i*17)*1700-(leg?leg.x*0.012:0))%1700+1700)%1700-210;
    const w=130+hash(i*19)*230,h=16+hash(i*23)*30;
    c.beginPath();c.moveTo(x-w/2,432);c.quadraticCurveTo(x,432-h*2,x+w/2,432);c.closePath();c.fill();}
  // Warm-lit clouds, few and large, drifting slowly.
  for(let i=0;i<8;i++){
    const cx=((hash(i*29)*1900-t*(5+hash(i)*7)-(leg?leg.x*0.02:0))%1900+1900)%1900-310;
    const cy=42+hash(i*31)*175,s=0.7+hash(i*37)*1.1;
    for(const [ox,oy,r] of [[0,0,46],[-42,9,32],[42,9,34],[0,-20,32]]){
      c.fillStyle='rgba(255,225,190,0.5)';
      c.beginPath();c.ellipse(cx+ox*s,cy+oy*s+7*s,r*s,r*0.5*s,0,0,7);c.fill();
      c.fillStyle=`rgba(255,252,246,${0.72+hash(i)*0.2})`;
      c.beginPath();c.ellipse(cx+ox*s,cy+oy*s,r*s,r*0.54*s,0,0,7);c.fill();}}
  // A few birds, small.
  c.strokeStyle='rgba(16,42,62,0.8)';c.lineWidth=2.4;
  for(let i=0;i<5;i++){const bx=(hash(i*41)*1280+t*20*(1+hash(i)*0.4))%1400-60;
    const by=110+hash(i*43)*190+Math.sin(t*2+i)*6,f=Math.sin(t*9+i*2)*5;
    c.beginPath();c.moveTo(bx-11,by+f);c.quadraticCurveTo(bx,by-6,bx,by);
    c.quadraticCurveTo(bx,by-6,bx+11,by+f);c.stroke();}
}

function drawIsland(c,g,is,leg){
  const p=proj(leg,is.x,is.y,0); if(!p||p.x<-560||p.x>W+560) return;
  if(leg.to.id!==is.id&&p.fwd<420) return; // foreground islands never block the frame
  const w=Math.min(is.r*1.18*p.s,365), h=w*0.3; if(w<10){
    c.fillStyle='rgba(20,70,60,0.8)';c.beginPath();c.ellipse(p.x,p.y,Math.max(5,w),3.4,0,0,7);c.fill();return;}
  const isTarget=leg.to.id===is.id;
  // Shallow lagoon halo, foam, sand, grass with a shaded east flank.
  c.fillStyle='rgba(64,224,208,0.35)';
  c.beginPath();c.ellipse(p.x,p.y,w*0.72,h*0.85,0,0,7);c.fill();
  c.fillStyle='rgba(255,255,255,0.8)';
  c.beginPath();c.ellipse(p.x,p.y,w*0.57,h*0.64,0,0,7);c.fill();
  c.fillStyle='#f2cf96';c.beginPath();c.ellipse(p.x,p.y,w*0.53,h*0.58,0,0,7);c.fill();
  const gr=c.createLinearGradient(p.x-w*0.46,p.y-h*0.6,p.x+w*0.46,p.y+h*0.4);
  gr.addColorStop(0,'#8fce6a');gr.addColorStop(0.55,'#4da35c');gr.addColorStop(1,'#1f5c3d');
  c.fillStyle=gr;c.beginPath();c.ellipse(p.x,p.y-h*0.15,w*0.46,h*0.52,0,0,7);c.fill();
  // Peak with sunlit west face / shadow east face.
  const peakY=p.y-h*(0.5+is.peak/260);
  c.fillStyle='#57a863';c.beginPath();
  c.moveTo(p.x-w*0.33,p.y-h*0.18);c.quadraticCurveTo(p.x-w*0.08,peakY,p.x,peakY);
  c.lineTo(p.x,p.y+h*0.05);c.quadraticCurveTo(p.x-w*0.2,p.y+h*0.02,p.x-w*0.33,p.y-h*0.18);c.fill();
  c.fillStyle='#27694a';c.beginPath();
  c.moveTo(p.x,peakY);c.quadraticCurveTo(p.x+w*0.1,peakY,p.x+w*0.33,p.y-h*0.18);
  c.quadraticCurveTo(p.x+w*0.18,p.y+h*0.05,p.x,p.y+h*0.05);c.closePath();c.fill();
  // Trees + houses, only when big enough to read as texture.
  if(w>150){const n=Math.min(22,Math.floor(w/22));
    for(let i=0;i<n;i++){const tx=p.x+(hash(is.id*91+i*7)-0.5)*w*0.78;
      const ty=p.y-h*0.16+(hash(is.id*57+i*11)-0.5)*h*0.5,ts=Math.max(2.4,w*0.02);
      c.fillStyle=i%6?'#175c34':'#e76f51';c.beginPath();
      c.moveTo(tx,ty-ts*2.6);c.lineTo(tx-ts,ty);c.lineTo(tx+ts,ty);c.closePath();c.fill();}
    for(let i=0;i<Math.min(8,n);i++){const hx=p.x+(hash(is.id*31+i*13)-0.5)*w*0.6;
      const hy=p.y-h*0.04+(hash(is.id*41+i*17)-0.5)*h*0.36,hs=Math.max(3.4,w*0.03);
      c.fillStyle='#fff3d6';c.fillRect(hx-hs/2,hy-hs/2,hs,hs*0.75);
      c.fillStyle=is.color;c.beginPath();c.moveTo(hx-hs*0.65,hy-hs/2);
      c.lineTo(hx,hy-hs*1.15);c.lineTo(hx+hs*0.65,hy-hs/2);c.closePath();c.fill();}}
  if(w>210){const lx=p.x+w*0.31,ly=p.y-h*0.4,lh=w*0.17; // lighthouse
    c.fillStyle='#ffffff';c.fillRect(lx-5.5,ly-lh,11,lh);
    c.fillStyle='#e63946';c.fillRect(lx-5.5,ly-lh,11,lh*0.28);c.fillRect(lx-5.5,ly-lh*0.45,11,lh*0.2);
    c.fillStyle='#ffd166';c.beginPath();c.arc(lx,ly-lh-7,7.5,0,7);c.fill();}
  // Lagoon landing lane: twin buoy lines + dock (glows on the target).
  const ra=(is.lane*Math.PI/180)-leg.heading, rl=w*0.72;
  if(isTarget||w>270){
  c.save();c.translate(p.x,p.y+h*0.34);c.rotate(Math.sin(ra)*0.5);
  if(isTarget){c.shadowColor='#ffd166';c.shadowBlur=16;}
  c.fillStyle='rgba(255,255,255,0.30)';rr(c,-rl/2,-9,rl,18,9);c.fill();c.shadowBlur=0;
  for(let i=-4;i<=4;i++)for(const sd of[-1,1]){
    c.fillStyle=i%2?'#ff6b4a':'#fff8e7';
    c.beginPath();c.arc(i*rl/9,sd*11,Math.max(2.6,w*0.014),0,7);c.fill();}
  c.fillStyle='#8a5a2b';c.fillRect(-rl*0.08,8,rl*0.16,5); // dock
  c.restore();}
  // ONLY the target island gets a label — one chip, no clutter.
  if(isTarget&&w>60&&g.screen==='fly'){
    const label=`▼ ${is.name} · LAGOON LANE ${String(is.lane).padStart(3,'0')}°`;
    c.font=F(16,900);const lw=c.measureText(label).width+34;
    chip(c,p.x-lw/2,peakY-46,lw,32,'rgba(122,32,20,0.9)','#ffb703');
    txt(c,label,p.x,peakY-29,16,'#fff3d6','center',900);}
}

function drawBreeze(c,g,th,leg){
  const p=proj(leg,th.x,th.y,leg.alt); if(!p||p.x<-300||p.x>W+300) return;
  const w=Math.min(th.r*p.s*0.4,105); if(w<16) return;
  const top=p.y-230*p.s-70, bot=p.y+150*p.s+40;
  const gr=c.createLinearGradient(0,top,0,bot);
  gr.addColorStop(0,'rgba(255,209,102,0)');gr.addColorStop(0.5,'rgba(64,224,208,0.22)');
  gr.addColorStop(1,'rgba(255,209,102,0)');
  c.fillStyle=gr;c.beginPath();c.ellipse(p.x,(top+bot)/2,w,(bot-top)/2,0,0,7);c.fill();
  c.strokeStyle='rgba(20,200,190,0.7)';c.lineWidth=3;
  for(let i=0;i<2;i++){const yy=bot-((leg.time*52+i*100+th.phase*40)%(bot-top));
    c.beginPath();c.ellipse(p.x,yy,w*(0.45+0.18*i),w*0.15,0,0.15,5.6);c.stroke();}
  c.fillStyle='#d8fff4';
  for(let i=0;i<5;i++){const yy=bot-((leg.time*78+i*71+th.phase*90)%(bot-top));
    const xx=p.x+Math.sin(leg.time*2.4+i*2.1)*w*0.7;
    c.beginPath();c.arc(xx,yy,3.4,0,7);c.fill();}
  // No text label: the golden column IS the label. Rising chevrons when close.
  if(w>90)for(let i=0;i<3;i++){const yy=bot-130-((leg.time*60+i*((bot-top-160)/3))%(bot-top-160));
    shadowTxt(c,'≋',p.x,yy,32,'#7ffce8');}
}
function drawStorm(c,g,s,leg){
  const p=proj(leg,s.x,s.y,leg.alt); if(!p||p.x<-520||p.x>W+520) return null;
  const w=s.r*p.s*1.3; if(w<26) return p;
  const cy=p.y-90*p.s-34;
  // A dark WALL: stacked billows from horizon to high sky, flat dark base.
  const billows=[[-0.72,0.1],[-0.42,-0.14],[-0.1,-0.22],[0.24,-0.16],[0.56,-0.05],[0.8,0.12],
    [-0.55,0.24],[-0.18,0.16],[0.2,0.2],[0.58,0.26],[0,-0.02],[0.38,0.02]];
  billows.forEach(([bx,by],i)=>{
    c.fillStyle=i%2?'rgba(46,53,82,0.95)':'rgba(66,74,108,0.95)';
    c.beginPath();c.ellipse(p.x+bx*w,cy+by*w,w*0.34,w*0.21,0,0,7);c.fill();});
  c.fillStyle='rgba(45,52,80,0.9)';
  c.beginPath();c.ellipse(p.x,cy+w*0.2,w*0.92,w*0.2,0,0,7);c.fill();
  // Rain curtain under the wall.
  const rg=c.createLinearGradient(0,cy+w*0.2,0,cy+w*0.95);
  rg.addColorStop(0,'rgba(90,110,150,0.4)');rg.addColorStop(1,'rgba(90,110,150,0.02)');
  c.fillStyle=rg;c.beginPath();
  c.moveTo(p.x-w*0.85,cy+w*0.22);c.lineTo(p.x+w*0.85,cy+w*0.22);
  c.lineTo(p.x+w*0.7,cy+w*0.95);c.lineTo(p.x-w*0.98,cy+w*0.95);c.closePath();c.fill();
  c.strokeStyle='rgba(170,205,255,0.5)';c.lineWidth=2;
  for(let i=0;i<18;i++){const rx=p.x+(hash(i*3+s.r)-0.5)*w*1.65;
    const ry=cy+w*0.24+((leg.time*300+i*37)%(w*0.68));
    c.beginPath();c.moveTo(rx,ry);c.lineTo(rx-8,ry+22);c.stroke();}
  if(Math.sin(leg.time*2.7+s.r)>0.82){ // lightning fork
    c.save();c.shadowColor='#ffe45e';c.shadowBlur=16;
    c.strokeStyle='#ffe45e';c.lineWidth=4.5;c.beginPath();
    let lx=p.x-w*0.15,ly=cy+w*0.16;c.moveTo(lx,ly);
    for(let i=0;i<5;i++){lx+=(hash(i+Math.floor(leg.time*3))-0.5)*52;ly+=w*0.14;c.lineTo(lx,ly);}
    c.stroke();c.restore();}
  return {...p,cy,w};
}
function drawBuoys(c,leg){
  const next=leg.buoys.find(r=>!r.hit);
  const pts=leg.buoys.map(r=>({r,p:proj(leg,r.x,r.y,0)}));
  // Dashed wake-line threading the remaining buoy gates over the water.
  c.strokeStyle='rgba(255,209,102,0.7)';c.lineWidth=2.6;c.setLineDash([10,9]);
  c.beginPath();let started=false;
  for(const {r,p} of pts){ if(r.hit||!p) continue;
    if(!started){c.moveTo(W/2,560);started=true;} c.lineTo(p.x,p.y); }
  if(started)c.stroke(); c.setLineDash([]);
  for(const {r,p} of [...pts].sort((a,b)=>(b.p?.fwd||0)-(a.p?.fwd||0))){
    if(!p||p.fwd<130) continue;
    const rad=clamp(105*p.s,12,74), isNext=r===next;
    // Glowing gate ellipse on the water + light column up to skim height.
    c.save();
    if(isNext){c.shadowColor='#ffb703';c.shadowBlur=24;}
    c.strokeStyle=r.hit?'rgba(120,220,150,0.85)':isNext?'#ffd166':'rgba(255,209,102,0.6)';
    c.lineWidth=clamp(9*p.s,2.5,11);
    c.beginPath();c.ellipse(p.x,p.y,rad,rad*0.3,0,0,7);c.stroke();c.shadowBlur=0;
    const colH=rad*1.5;
    const gr=c.createLinearGradient(0,p.y-colH,0,p.y);
    gr.addColorStop(0,'rgba(255,209,102,0)');gr.addColorStop(1,'rgba(255,209,102,0.28)');
    c.fillStyle=gr;c.fillRect(p.x-rad*0.55,p.y-colH,rad*1.1,colH);
    // Twin striped buoys with flags — the gate you slalom between.
    for(const sd of[-1,1]){const bx=p.x+sd*rad, bs=clamp(rad*0.15,3.5,15);
      c.fillStyle='rgba(255,255,255,0.75)';
      c.beginPath();c.ellipse(bx,p.y+bs*0.4,bs*1.25,bs*0.34,0,0,7);c.fill();
      c.fillStyle=r.hit?'#43aa8b':'#ff6b4a';
      c.beginPath();c.moveTo(bx-bs*0.7,p.y+bs*0.4);c.lineTo(bx-bs*0.42,p.y-bs*1.15);
      c.lineTo(bx+bs*0.42,p.y-bs*1.15);c.lineTo(bx+bs*0.7,p.y+bs*0.4);c.closePath();c.fill();
      c.fillStyle='#fff8e7';c.fillRect(bx-bs*0.55,p.y-bs*0.42,bs*1.1,bs*0.34);
      c.strokeStyle='#264653';c.lineWidth=2;
      c.beginPath();c.moveTo(bx,p.y-bs*1.15);c.lineTo(bx,p.y-bs*2.05);c.stroke();
      c.fillStyle=isNext?'#ffd166':'#ff8c42';c.beginPath();
      c.moveTo(bx,p.y-bs*2.05);c.lineTo(bx+bs*0.95,p.y-bs*1.78);c.lineTo(bx,p.y-bs*1.5);
      c.closePath();c.fill();}
    c.restore();
    if(isNext&&rad>26)shadowTxt(c,String(r.id+1),p.x,p.y-rad*0.62,Math.min(48,rad*0.66),'#ffffff');
    else if(r.hit&&rad>26)shadowTxt(c,'✓',p.x,p.y-rad*0.8,Math.min(34,rad*0.5),'#b9f2c8');
  }
}
// Sailboats + whales below: the lagoon is alive, whales pay a surf bonus.
function drawLagoonLife(c,g,leg){
  // Regatta fleet: class-coloured sails, heel under way, a churned
  // wake cone astern (the lift/turbulence zone), a gold ring once
  // buzzed, and the skipper's name when close enough to wave at.
  for(const b of leg.boats||[]){const p=proj(leg,b.x,b.y,0);
    if(!p||p.fwd<260||p.x<-80||p.x>W+80)continue;
    const sc=clamp(46*p.s,7,42), heel=(b.heel||0)*sc*0.5;
    const rel=(b.heading||0)-leg.heading;
    const wakeDx=-Math.sin(rel)*sc*2.6, wakeDy=Math.cos(rel)*sc*0.55;
    c.strokeStyle=b.inWake?'rgba(127,252,232,0.85)':'rgba(255,255,255,0.4)';
    c.lineWidth=Math.max(1.6,sc*0.07);
    for(const sd of[-1,1]){c.beginPath();c.moveTo(p.x,p.y+sc*0.3);
      c.quadraticCurveTo(p.x+wakeDx*0.5+sd*sc*0.5,p.y+sc*0.34+wakeDy*0.5,
        p.x+wakeDx+sd*sc*0.95,p.y+sc*0.38+wakeDy);c.stroke();}
    c.fillStyle='rgba(255,255,255,0.55)';
    c.beginPath();c.ellipse(p.x,p.y+sc*0.34,sc*0.95,sc*0.18,0,0,7);c.fill();
    if(b.nearMissPoints>0){c.strokeStyle='rgba(255,209,102,0.9)';c.lineWidth=2.6;
      c.beginPath();c.ellipse(p.x,p.y+sc*0.2,sc*1.25,sc*0.4,0,0,7);c.stroke();}
    c.fillStyle='#8a5a2b';c.beginPath();
    c.moveTo(p.x-sc*0.72,p.y);c.lineTo(p.x+sc*0.72,p.y);c.lineTo(p.x+sc*0.42,p.y+sc*0.34);
    c.lineTo(p.x-sc*0.42,p.y+sc*0.34);c.closePath();c.fill();
    c.strokeStyle='#264653';c.lineWidth=2;
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+heel,p.y-sc*1.7);c.stroke();
    c.fillStyle=b.sail||'#fff8e7';c.beginPath();c.moveTo(p.x+heel,p.y-sc*1.7);
    c.lineTo(p.x+sc*0.92,p.y-sc*0.12);c.lineTo(p.x,p.y-sc*0.12);c.closePath();c.fill();
    c.fillStyle='rgba(255,248,231,0.92)';c.beginPath();c.moveTo(p.x+heel*0.9,p.y-sc*1.55);
    c.lineTo(p.x-sc*0.62,p.y-sc*0.12);c.lineTo(p.x,p.y-sc*0.12);c.closePath();c.fill();
    if(b.skipper&&sc>27&&g.screen==='fly'&&!g.annotate)
      shadowTxt(c,`⛵ ${b.skipper}`,p.x,p.y-sc*2.05,13,'#e8f8ff');}
  for(const wh of leg.whales||[]){const p=proj(leg,wh.x,wh.y,0);
    if(!p||p.fwd<260||p.x<-120||p.x>W+120)continue;
    const sc=clamp(120*p.s,14,86), bob=Math.sin(leg.time*1.4+wh.phase)*sc*0.05;
    c.strokeStyle='rgba(255,255,255,0.7)';c.lineWidth=2.6;
    c.beginPath();c.ellipse(p.x,p.y+sc*0.16+bob,sc*1.05,sc*0.24,0,0,7);c.stroke();
    c.fillStyle=wh.surfed?'rgba(70,130,150,0.9)':'#2b6a8a';
    c.beginPath();c.ellipse(p.x,p.y+bob,sc*0.82,sc*0.3,0,3.14,6.28);c.fill();
    c.beginPath();c.moveTo(p.x+sc*0.72,p.y+bob-sc*0.06);
    c.lineTo(p.x+sc*1.18,p.y+bob-sc*0.52);c.lineTo(p.x+sc*1.02,p.y+bob+sc*0.08);
    c.closePath();c.fill(); // fluke
    if(!wh.surfed&&sc>30){ // spout
      c.strokeStyle='rgba(230,250,255,0.9)';c.lineWidth=3;
      for(const sd of[-0.35,0,0.35]){c.beginPath();c.moveTo(p.x-sc*0.35,p.y-sc*0.26+bob);
        c.quadraticCurveTo(p.x-sc*0.35+sd*sc,p.y-sc*0.95+bob,p.x-sc*0.35+sd*sc*1.7,p.y-sc*0.4+bob);c.stroke();}
      if(g.screen==='fly'&&!g.annotate)shadowTxt(c,'🐋 SURF ME',p.x,p.y-sc*1.25,15,'#d8fff4');}}
}

function drawPlane(c,g,big=false){
  const leg=g.leg, cx=W/2, cy=(big?496:510)+Math.sin(leg.time*2.2)*4-leg.pitch*30;
  const S=big?0.92:0.82;
  if(leg.speed>62){c.strokeStyle='rgba(255,255,255,0.45)';c.lineWidth=2.6;
    for(let i=0;i<10;i++){const a=hash(i*7+Math.floor(leg.time*9))*6.28;
      const r0=250+hash(i*11)*330,len=46+hash(i*13)*80;
      const x=cx+Math.cos(a)*r0,y=cy-40+Math.sin(a)*r0*0.55;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.55);c.stroke();}}
  // Wake spray: twin rooster tails off the pontoons, stronger when low.
  const spray=clamp(1.15-leg.alt/620,0.25,1);
  for(const sd of[-1,1])for(let i=0;i<26;i++){
    const t=i/26, x=cx+sd*(58+t*150*spray)+Math.sin(leg.time*9+i*2.7)*9,
      y=cy+86+t*74*spray+Math.cos(leg.time*7+i)*6;
    c.fillStyle=`rgba(240,252,255,${(0.75-t*0.6)*spray})`;
    c.beginPath();c.arc(x,y,(5.5-t*3.4)*S+1.4,0,7);c.fill();}
  c.strokeStyle='rgba(255,255,255,0.5)';c.lineWidth=3.4;c.beginPath();
  leg.trail.forEach((tp,i)=>{const p=proj(leg,tp.x,tp.y,tp.alt);
    if(p){const x=clamp(p.x,-100,W+100),y=clamp(p.y,-60,H+60);
      i?c.lineTo(x,y):c.moveTo(x,y);}});c.stroke();
  const sh=clamp(leg.alt/950,0.14,0.85);
  c.fillStyle=`rgba(0,40,54,${0.36-sh*0.2})`;
  c.beginPath();c.ellipse(cx+leg.bank*90,cy+150+leg.alt*0.05,(250*sh+50)*S,(24*sh+7)*S,leg.bank*0.3,0,7);c.fill();
  c.save();c.translate(cx,cy);c.rotate(leg.bank*0.62);c.scale(S,S);
  const flex=Math.sin(leg.time*3)*4+Math.abs(leg.bank)*9;
  // High coral-and-cream wing on struts (seaplane, not sailplane).
  for(const s of[-1,1]){
    const gr=c.createLinearGradient(0,0,s*300,0);
    gr.addColorStop(0,'#fff3d6');gr.addColorStop(0.62,'#ffb59a');gr.addColorStop(1,'#ff6b4a');
    c.fillStyle=gr;c.beginPath();
    c.moveTo(s*16,-58);c.quadraticCurveTo(s*180,-84-flex,s*298,-62-flex);
    c.quadraticCurveTo(s*312,-44-flex,s*292,-30-flex);
    c.quadraticCurveTo(s*170,-14,s*18,-22);c.closePath();c.fill();
    c.strokeStyle='#8a3220';c.lineWidth=3;c.stroke();
    c.fillStyle='rgba(38,70,83,0.85)';for(let i=1;i<=3;i++)
      c.fillRect(s*(64+i*62)-3.4,-72-flex*(i/3),6.8,42);
    c.strokeStyle='#264653';c.lineWidth=5;
    c.beginPath();c.moveTo(s*30,6);c.lineTo(s*128,-40-flex*0.5);c.stroke();}
  // Fuselage, canopy, pilot.
  const fg=c.createLinearGradient(0,-52,0,84);
  fg.addColorStop(0,'#ffb59a');fg.addColorStop(0.5,'#ff6b4a');fg.addColorStop(1,'#c23b22');
  c.fillStyle=fg;c.beginPath();c.ellipse(0,8,36,84,0,0,7);c.fill();
  c.strokeStyle='#6e2115';c.lineWidth=3;c.stroke();
  c.fillStyle='#fff3d6';c.beginPath();c.ellipse(0,44,30,34,0,0,7);c.fill();
  c.fillStyle='#cdefff';c.beginPath();c.ellipse(0,-34,22,31,0,0,7);c.fill();
  c.strokeStyle='#264653';c.lineWidth=2.4;c.stroke();
  c.fillStyle='rgba(255,255,255,0.75)';c.beginPath();c.ellipse(-7,-45,7,13,-0.4,0,7);c.fill();
  c.fillStyle='#f2c094';c.beginPath();c.arc(0,-38,11,0,7);c.fill();
  c.fillStyle='#264653';c.beginPath();c.arc(0,-45,11.5,3.4,6.1);c.fill();
  // Prop blur disc peeking over the nose + cargo crates.
  c.strokeStyle='rgba(38,70,83,0.4)';c.lineWidth=7;
  c.beginPath();c.ellipse(0,-78,54,13,0,3.3,6.1);c.stroke();
  // Twin pontoons on struts — the silhouette that says seaplane.
  for(const s of[-1,1]){
    c.strokeStyle='#264653';c.lineWidth=6;
    c.beginPath();c.moveTo(s*22,26);c.lineTo(s*66,74);c.stroke();
    c.beginPath();c.moveTo(s*18,58);c.lineTo(s*62,80);c.stroke();
    const pg=c.createLinearGradient(0,58,0,104);
    pg.addColorStop(0,'#fff3d6');pg.addColorStop(1,'#e76f51');
    c.fillStyle=pg;c.beginPath();c.ellipse(s*70,86,19,52,s*0.1,0,7);c.fill();
    c.strokeStyle='#8a3220';c.lineWidth=3;c.stroke();
    c.fillStyle='#264653';c.fillRect(s*70-17,72,34,7);}
  for(const s of[-1,1]){c.fillStyle='#264653';c.beginPath();
    c.moveTo(s*9,66);c.lineTo(s*84,98);c.lineTo(s*88,79);c.lineTo(s*13,50);c.closePath();c.fill();}
  c.fillStyle='#ff6b4a';c.beginPath();c.moveTo(-7,60);c.lineTo(0,16);c.lineTo(7,60);c.closePath();c.fill();
  c.fillStyle='#ffd166';rr(c,-25,14,50,34,5);c.fill();
  c.strokeStyle='#9a6a00';c.lineWidth=2.2;c.stroke();
  txt(c,'MAIL',0,31,16,'#6b4a00','center',900);
  c.strokeStyle='#2ec4b6';c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(9,-32);
  c.quadraticCurveTo(50,-14+Math.sin(leg.time*7)*9,98,5+Math.sin(leg.time*7+1)*14);c.stroke();
  c.restore();
}

// Rival seaplanes in-scene: the nine racers ahead of you, drawn where their
// race progress puts them on the lane (lateral offsets keep them readable).
const RIVAL_COLORS=['#e63946','#457b9d','#2a9d8f','#f3722c','#9d4edd','#e9c46a','#00b4d8','#ef476f','#90be6d','#ff6b4a','#06d6a0'];
function drawRivals(c,g){
  const leg=g.leg;
  const sorted=[...leg.rivals].map((rv,i)=>({...rv,i}))
    .sort((a,b)=>a.prog-b.prog);
  for(const rv of sorted){
    const fwd=520+(rv.prog-(leg.myProg||0))*6500;
    if(fwd<380||fwd>3800) continue;
    const lat=(rv.i%2?1:-1)*(300+(rv.i%3)*90)+Math.sin(leg.time*0.7+rv.i*2.4)*30;
    const alt=leg.alt+((rv.i%3)-1)*85;
    const dx=Math.sin(leg.heading)*fwd+Math.cos(leg.heading)*lat;
    const dy=-Math.cos(leg.heading)*fwd+Math.sin(leg.heading)*lat;
    const q=proj(leg,leg.x+dx,leg.y+dy,alt);
    if(!q||q.x<40||q.x>W-40||q.y<70||q.y>H-120) continue;
    const span=clamp(86*q.s,20,60), bank=Math.sin(leg.time*1.3+rv.i*1.7)*0.35;
    c.save();c.translate(q.x,q.y);c.rotate(bank);
    c.fillStyle='#fff3d6';
    c.beginPath();c.moveTo(-span/2,0);c.quadraticCurveTo(0,-span*0.16,span/2,0);
    c.quadraticCurveTo(0,span*0.1,-span/2,0);c.fill();
    c.strokeStyle='rgba(20,40,60,0.7)';c.lineWidth=1.6;c.stroke();
    c.fillStyle=RIVAL_COLORS[rv.i];
    c.beginPath();c.arc(-span/2,0,span*0.055,0,7);c.arc(span/2,0,span*0.055,0,7);c.fill();
    c.beginPath();c.ellipse(0,span*0.05,span*0.06,span*0.15,0,0,7);c.fill();
    for(const sd of[-1,1]){c.fillStyle='#fff3d6';
      c.beginPath();c.ellipse(sd*span*0.22,span*0.24,span*0.045,span*0.13,0,0,7);c.fill();}
    c.fillStyle='#264653';
    c.beginPath();c.moveTo(-span*0.16,span*0.2);c.lineTo(span*0.16,span*0.2);
    c.lineTo(0,span*0.1);c.closePath();c.fill();
    c.restore();

  }
}

// Lightning gates: charged rings hanging in the air beside the
// squall fronts. Undrunk rings crackle gold with forked arcs; the
// next ring carries its name and altitude, drunk rings go quiet
// green. Drawn at the ring's own altitude so the band reads true.
function drawLightningGates(c,g,leg){
  const next=nextLightningGate(leg);
  for(const gate of leg.lightningGates||[]){
    const p=proj(leg,gate.x,gate.y,gate.alt);
    if(!p||p.fwd<180||p.x<-160||p.x>W+160)continue;
    const rad=clamp(150*p.s,16,92), isNext=gate===next;
    c.save();
    if(!gate.drunk){c.shadowColor='#ffe45e';c.shadowBlur=isNext?26:14;}
    c.strokeStyle=gate.drunk?'rgba(120,220,150,0.75)':isNext?'#ffe45e':'rgba(255,228,94,0.75)';
    c.lineWidth=clamp(7*p.s,2.4,8);
    c.beginPath();c.ellipse(p.x,p.y,rad,rad*0.82,0,0,7);c.stroke();
    c.shadowBlur=0;
    if(!gate.drunk){
      // Crackle arcs: three jittered forks reaching off the ring.
      c.strokeStyle='rgba(255,244,170,0.95)';c.lineWidth=2.6;
      for(let i=0;i<3;i++){
        const a=gate.phase+leg.time*2.6+i*2.1;
        let lx=p.x+Math.cos(a)*rad, ly=p.y+Math.sin(a)*rad*0.82;
        c.beginPath();c.moveTo(lx,ly);
        for(let j=0;j<3;j++){
          lx+=Math.cos(a)*(rad*0.22)+(hash(i*7+j+Math.floor(leg.time*6))-0.5)*rad*0.3;
          ly+=Math.sin(a)*(rad*0.18)+(hash(i*11+j*3)-0.5)*rad*0.24;
          c.lineTo(lx,ly);
        }
        c.stroke();
      }
      shadowTxt(c,'⚡',p.x,p.y,Math.min(44,rad*0.62),'#fff3a0');
    } else if(rad>24) shadowTxt(c,'✓',p.x,p.y,Math.min(30,rad*0.5),'#b9f2c8');
    c.restore();
    if(isNext&&rad>30&&g.screen==='fly'&&!g.annotate)
      shadowTxt(c,lightningGateLabel(gate,leg),p.x,p.y-rad-20,15,'#ffeeb0');
  }
}

// Photo-safari subjects: a small gazette marker over each unsnapped
// subject, and a proper camera reticle — corner brackets plus a
// focus arc — around the one currently in the lens cone. Snapped
// subjects keep a quiet green tick where the picture was taken.
function drawPhotoTargets(c,g,leg){
  const framed=framedSubject(leg);
  for(const target of leg.photoTargets||[]){
    const p=proj(leg,target.x,target.y,target.alt);
    if(!p||p.fwd<220||p.x<-90||p.x>W+90)continue;
    const sc=clamp(52*p.s,10,40);
    if(target.snapped){
      if(sc>18)shadowTxt(c,'📸✓',p.x,p.y,15,'#b9f2c8');
      continue;
    }
    const isFramed=framed&&framed.target===target;
    c.save();
    c.strokeStyle=isFramed?'#ffffff':'rgba(255,248,231,0.65)';
    c.lineWidth=isFramed?3.2:2;
    const bx=sc*1.5, by=sc*1.05, arm=sc*0.42;
    for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      c.beginPath();
      c.moveTo(p.x+sx*bx-sx*arm,p.y+sy*by);
      c.lineTo(p.x+sx*bx,p.y+sy*by);
      c.lineTo(p.x+sx*bx,p.y+sy*by-sy*arm);
      c.stroke();
    }
    if(isFramed){
      // Focus arc fills clockwise; full ring means the shutter fired.
      c.strokeStyle='#ffd166';c.lineWidth=4.5;
      c.beginPath();c.arc(p.x,p.y,sc*1.28,-Math.PI/2,-Math.PI/2+framed.frac*Math.PI*2);c.stroke();
      shadowTxt(c,`📸 ${target.caption}`,clamp(p.x,190,W-190),p.y-by-22,15,'#ffffff');
    } else if(sc>24&&g.screen==='fly'&&!g.annotate)
      shadowTxt(c,target.icon,p.x,p.y,Math.min(26,sc*0.8),'#fff8e7');
    c.restore();
  }
}

// Moving harbour: a harbour barge sailing the lane with a pitching
// deck, approach lights down the strip and a window ring that glows
// green when the deck is level enough to rendezvous, amber while
// she pitches. The hull tilts with the real pitch the engine grades.
function drawHarbour(c,g,leg){
  const harbour=leg.harbour; if(!harbour) return;
  const p=proj(leg,harbour.x,harbour.y,0);
  if(!p||p.fwd<200||p.x<-340||p.x>W+340) return;
  const sc=clamp(230*p.s,26,190);
  // Wake astern, churned white.
  c.strokeStyle='rgba(255,255,255,0.55)';c.lineWidth=Math.max(2,sc*0.03);
  for(const sd of[-1,1]){c.beginPath();c.moveTo(p.x,p.y+sc*0.16);
    c.quadraticCurveTo(p.x+sd*sc*0.7,p.y+sc*0.42,p.x+sd*sc*1.5,p.y+sc*0.55);c.stroke();}
  c.save();c.translate(p.x,p.y);c.rotate((harbour.pitch||0)*0.14);
  // Hull: long harbour barge, teal topsides, coral waterline.
  c.fillStyle='#0e4d64';c.beginPath();
  c.moveTo(-sc*1.25,-sc*0.05);c.lineTo(sc*1.25,-sc*0.05);
  c.lineTo(sc*1.02,sc*0.3);c.lineTo(-sc*1.02,sc*0.3);c.closePath();c.fill();
  c.fillStyle='#ff6b4a';c.fillRect(-sc*1.18,sc*0.16,sc*2.36,sc*0.07);
  // Deck strip with centreline dashes + edge lights.
  c.fillStyle='#264653';c.beginPath();
  c.moveTo(-sc*1.32,-sc*0.16);c.lineTo(sc*1.32,-sc*0.16);
  c.lineTo(sc*1.22,-sc*0.02);c.lineTo(-sc*1.22,-sc*0.02);c.closePath();c.fill();
  c.strokeStyle='#fff8e7';c.lineWidth=Math.max(1.6,sc*0.022);c.setLineDash([sc*0.16,sc*0.11]);
  c.beginPath();c.moveTo(-sc*1.2,-sc*0.09);c.lineTo(sc*1.2,-sc*0.09);c.stroke();c.setLineDash([]);
  for(let i=-4;i<=4;i++){const lx=i*sc*0.29;
    c.fillStyle=harbour.rendezvous?'#8be0a4':harbour.windowOpen?'#7ffce8':'#ffb703';
    c.beginPath();c.arc(lx,-sc*0.185,Math.max(2,sc*0.028),0,7);c.fill();
    c.beginPath();c.arc(lx,sc*0.005,Math.max(2,sc*0.028),0,7);c.fill();}
  // Superstructure + harbourmaster's tower + crane.
  c.fillStyle='#fff3d6';c.fillRect(sc*0.78,-sc*0.52,sc*0.34,sc*0.38);
  c.fillStyle='#e63946';c.fillRect(sc*0.78,-sc*0.52,sc*0.34,sc*0.1);
  c.fillStyle='#264653';c.fillRect(sc*0.84,-sc*0.42,sc*0.1,sc*0.12);
  c.fillRect(sc*0.98,-sc*0.42,sc*0.1,sc*0.12);
  c.strokeStyle='#264653';c.lineWidth=Math.max(2,sc*0.03);
  c.beginPath();c.moveTo(-sc*0.95,-sc*0.14);c.lineTo(-sc*0.95,-sc*0.72);
  c.lineTo(-sc*0.35,-sc*0.72);c.stroke();
  c.beginPath();c.moveTo(-sc*0.42,-sc*0.72);c.lineTo(-sc*0.42,-sc*0.44);c.stroke();
  c.fillStyle='#ffd166';c.fillRect(-sc*0.5,-sc*0.44,sc*0.16,sc*0.14);
  // Containers on deck.
  const boxCols=['#e76f51','#2a9d8f','#e9c46a','#457b9d'];
  boxCols.forEach((col,i)=>{c.fillStyle=col;
    c.fillRect(-sc*0.78+i*sc*0.34,-sc*0.34,sc*0.3,sc*0.18);});
  c.restore();
  // Approach window ring over the deck: green = fly it now.
  if(!harbour.rendezvous&&sc>34){
    c.save();
    c.shadowColor=harbour.windowOpen?'#2ec4b6':'#ffb703';c.shadowBlur=18;
    c.strokeStyle=harbour.windowOpen?'#7ffce8':'rgba(255,183,3,0.85)';
    c.lineWidth=4;c.setLineDash([12,8]);
    c.beginPath();c.ellipse(p.x,p.y-sc*0.62,sc*1.05,sc*0.34,0,0,7);c.stroke();
    c.restore();
  }
  if(sc>44&&g.screen==='fly'&&!g.annotate)
    shadowTxt(c,harbourLabel(harbour,leg),clamp(p.x,300,W-300),p.y-sc*1.12,15,
      harbour.windowOpen?'#b8fff2':'#ffe2a8');
}

// Fuel-horizon rings: teal rings at cruising height, each one a
// drink for the tank. The next ring carries its name and the fuel
// it pays; drunk rings go quiet green with a tick.
function drawFuelRings(c,g,leg){
  const next=nextFuelRing(leg);
  for(const ring of leg.fuelRings||[]){
    const p=proj(leg,ring.x,ring.y,ring.alt);
    if(!p||p.fwd<180||p.x<-150||p.x>W+150)continue;
    const rad=clamp(128*p.s,14,80), isNext=ring===next;
    c.save();
    if(!ring.drunk){c.shadowColor='#2ec4b6';c.shadowBlur=isNext?24:12;}
    c.strokeStyle=ring.drunk?'rgba(120,220,150,0.7)':isNext?'#2ee6c8':'rgba(46,196,182,0.75)';
    c.lineWidth=clamp(6.5*p.s,2.4,7.5);
    c.beginPath();c.ellipse(p.x,p.y,rad,rad*0.84,0,0,7);c.stroke();
    c.strokeStyle='rgba(255,209,102,0.85)';c.lineWidth=2.4;
    c.beginPath();c.ellipse(p.x,p.y,rad*0.82,rad*0.68,0,0,7);c.stroke();
    c.shadowBlur=0;
    if(!ring.drunk)shadowTxt(c,'⛽',p.x,p.y,Math.min(36,rad*0.55),'#d8fff4');
    else if(rad>22)shadowTxt(c,'✓',p.x,p.y,Math.min(26,rad*0.45),'#b9f2c8');
    c.restore();
    if(isNext&&rad>28&&g.screen==='fly'&&!g.annotate)
      shadowTxt(c,`⛽ ${ring.name} ${ring.alt}m · +17 FUEL`,p.x,p.y-rad-18,14.5,'#b8fff2');
  }
}

function drawHUD(c,g,stormInfo){
  const leg=g.leg, st=stats(g), cargo=CARGO[leg.route.cargo];
  const dTo=dist(leg,leg.to);
  // Top-left: ONE route chip. Top-right: ONE score/race chip. That's it.
  chip(c,16,14,440,58);
  txt(c,`ROUTE ${leg.route.id+1}/${COUNTS.routes} · ${leg.from.name} → ${leg.to.name}`,32,34,18,'#ffffff','left',900);
  const tideTxt=leg.tide?` · ${leg.tide.height>=0?'+':''}${leg.tide.height.toFixed(1)}m ${leg.tide.state}${leg.tide.shallow?' ⚠':''}`:'';
  const vip=leg.passenger?` · 🎩 ${leg.passenger.name.split(' ').slice(-1)[0]} ${moodHearts(leg.passenger.mood)}`:'';
  txt(c,`${cargo.icon} ${cargo.kg}kg · ${Math.round(dTo)} m${tideTxt}${vip}`,32,57,13.5,leg.tide&&leg.tide.shallow?'#ffb59a':'#ffe2a8');
  const place=1+leg.rivals.filter(rv=>rv.prog>leg.myProg).length;
  chip(c,W-420,14,404,58);
  txt(c,`SCORE ${g.score+leg.scoreLeg}`,W-404,34,20,'#ffd166','left',900);
  txt(c,`⚓ ${leg.buoysHit}/${leg.buoys.length} ×${Math.max(1,leg.chain)}${leg.harbourBonus?' · 🛳+'+leg.harbourBonus:''}${leg.faultBonus?' · 🛠+'+leg.faultBonus:''}${leg.fuelBonus?' · ⛽+'+leg.fuelBonus:''}`,W-32,34,15,'#ffffff','right',800);
  txt(c,`RACE ${place}${['st','nd','rd'][place-1]||'th'} of ${COUNTS.rivals+1} · ${leg.weather.name}`,W-218,57,14,'#cfe8f2','center',800);
  // Annotated action moment (cover staging): three callouts, leader lines.
  // v3 cover sells the new systems: moving harbour window, fuel ring,
  // fault call — lightning/photo/buoy stay visible in-scene.
  if(g.annotate){
    const harbour=leg.harbour;
    const ring=nextFuelRing(leg);
    const fault=activeFault(leg);
    const calls=[
      {x:28,label:harbour?`🛳 MOVING HARBOUR — DECK ${harbour.windowOpen?'LEVEL · WINDOW OPEN':'PITCHING'}`:'🛳 MOVING HARBOUR',
       p:harbour?proj(leg,harbour.x,harbour.y,60):null,fill:'rgba(4,64,74,0.94)',line:'#2ee6c8'},
      {x:470,label:ring?`⛽ FUEL RING ${ring.alt}m — EVERY RING IS FUEL +17`:'⛽ FUEL HORIZON',
       p:ring?proj(leg,ring.x,ring.y,ring.alt):null,fill:'rgba(8,32,48,0.88)',line:'#2ec4b6'},
      {x:905,label:fault?`🛠 FAULT CALL — R REPAIR · F SWAP +${150}`:'🛠 FAULT CALLS R/F',
       p:{x:W/2+150,y:430},fill:'rgba(90,18,24,0.94)',line:'#ff8c42'}];
    for(const call of calls){
      c.font=F(14.5,900); const cw=c.measureText(call.label).width+34;
      const cx0=clamp(call.x,16,W-cw-16);
      if(call.p){c.strokeStyle='rgba(255,255,255,0.85)';c.lineWidth=2;c.setLineDash([5,5]);
        c.beginPath();c.moveTo(cx0+cw/2,126);c.lineTo(call.p.x,call.p.y);c.stroke();c.setLineDash([]);
        c.fillStyle='#ffffff';c.beginPath();c.arc(call.p.x,call.p.y,4.5,0,7);c.fill();}
      chip(c,cx0,92,cw,34,call.fill,call.line);
      txt(c,call.label,cx0+cw/2,109,14.5,'#fff8e7','center',900);}
  }
  // Fault call banner: the timed R/F decision, impossible to miss.
  const faultNow=activeFault(leg);
  if(faultNow&&!g.annotate){
    const label=faultLabel(faultNow,leg);
    c.font=F(16,900);const fw=c.measureText(label).width+44;
    chip(c,W/2-fw/2,132,fw,40,'rgba(90,18,24,0.95)','#ff8c42');
    txt(c,label,W/2,152,16,'#ffe2a8','center',900);
  }
  // Centre pill: stall / flare / breeze — one at a time, only when it matters.
  if(leg.stall){chip(c,W/2-215,84,430,40,'rgba(120,20,20,0.94)','#ff6b6b');
    txt(c,'⚠ STALL — DIVE (↓) TO BUY SPEED',W/2,104,18,'#ffffff','center',900);}
  else if(leg.canLand){chip(c,W/2-250,84,500,42,'rgba(18,90,50,0.94)','#8be0a4');
    txt(c,`SPLASHDOWN! align LAGOON LANE ${String(leg.to.lane).padStart(3,'0')}° · SPACE to flare`,W/2,105,18,'#eaffef','center',900);}
  else if(leg.inBreeze&&!g.annotate){chip(c,W/2-185,84,370,38,'rgba(4,90,86,0.92)','#2ec4b6');
    txt(c,`≋ SEA-BREEZE LIFT ${leg.vario>=0?'+':''}${leg.vario.toFixed(1)} m/s — bank to climb`,W/2,103,16,'#d8fff4','center',900);}
  // Named-squall warning only when imminent (annotation covers the cover).
  if(!g.annotate&&stormInfo&&stormInfo.d<1800){const {s:stm,d}=stormInfo;
    chip(c,W-420,80,404,34,'rgba(90,18,24,0.92)','#ff8c42');
    txt(c,`⚠ ${stm.name.toUpperCase()} ${Math.round(d)} m — climb above 760 m`,W-218,97,14,'#ffd9a0','center',900);}
  // Combo popup: pops in, fades out (suppressed under annotations).
  if(leg.msgT>0&&!g.annotate){const pop=1+Math.max(0,leg.msgT-2.7)*0.9;
    c.save();c.globalAlpha=clamp(leg.msgT/0.8,0,1);
    shadowTxt(c,leg.msg,W/2,146,Math.round(31*pop),'#ffd166');c.restore();}
  // Bottom: ONE slim instrument bar — ALT/SPEED/VARIO, race ribbon, hull.
  chip(c,16,H-70,1248,54,'rgba(8,32,48,0.8)');
  const cells=[['ALT',`${Math.round(leg.alt)} m`,'#8be0a4'],
    ['SPEED',`${Math.round(leg.speed)}`,'#ffd166'],
    ['HDG',`${String(Math.round(deg(leg.heading))).padStart(3,'0')}°`,'#cfe8f2'],
    ['VARIO',`${leg.vario>=0?'+':''}${leg.vario.toFixed(1)}`,leg.vario>=0?'#8be0a4':'#ff8c42'],
    ['⛽ FUEL ⚖',`${Math.round(leg.fuel??84)}${leg.ballast===optimalTrim(leg.cargoKg)?' ✓':' !'}`,(leg.fuel??84)>32?'#2ee6c8':'#ffb703']];
  cells.forEach(([label,value,color],i)=>{const x=36+i*94;
    txt(c,label,x,H-52,11,'#9db8c4','left',800);
    txt(c,value,x,H-30,25,color,'left',900);});
  const rx0=516,rx1=806,ry=H-34;
  txt(c,leg.from.name,rx0,ry-19,12,'rgba(255,248,231,0.85)','left',700);
  txt(c,leg.to.name,rx1,ry-19,12,'#ffd166','right',900);
  c.strokeStyle='rgba(255,248,231,0.55)';c.lineWidth=3;
  c.beginPath();c.moveTo(rx0,ry);c.lineTo(rx1,ry);c.stroke();
  c.fillStyle='#ffd166';c.beginPath();c.arc(rx1,ry,6,0,7);c.fill();
  for(const rv of leg.rivals){c.fillStyle=rv.prog>leg.myProg?'#ff8c66':'#7fd1a8';
    c.beginPath();c.arc(rx0+(rx1-rx0)*clamp(rv.prog,0,1),ry,4,0,7);c.fill();}
  const mx=rx0+(rx1-rx0)*clamp(leg.myProg,0,1);
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(mx,ry-11);c.lineTo(mx+8,ry+7);c.lineTo(mx-8,ry+7);c.closePath();c.fill();
  txt(c,`HULL ${Math.max(0,Math.round(leg.hull))}/${st.hullMax} · ${g.credits}c · ${st.plane.name}`,850,H-52,13,'#ffffff','left',800);
  bar(c,850,H-40,394,12,leg.hull/st.hullMax,leg.hull>st.hullMax*0.35?'#43aa8b':'#e63946');
}

function drawScene(c,g,bigPlane=false){
  drawSky(c,g); const leg=g.leg; if(!leg) return null;
  const objs=[];
  for(const is of g.islands)objs.push({k:'is',o:is,f:dist(leg,is)});
  for(const th of [...leg.lifts].sort((a,b)=>dist(leg,a)-dist(leg,b)).slice(0,2))
    objs.push({k:'th',o:th,f:dist(leg,th)});
  for(const s of leg.squalls)objs.push({k:'st',o:s,f:dist(leg,s)});
  objs.sort((a,b)=>b.f-a.f);
  let stormInfo=null;
  for(const {k,o,f} of objs){
    if(k==='is')drawIsland(c,g,o,leg);
    else if(k==='th')drawBreeze(c,g,o,leg);
    else {const p=drawStorm(c,g,o,leg);
      if(f<2400&&(!stormInfo||f<stormInfo.d))stormInfo={s:o,d:f,p};}}
  drawRivals(c,g);
  drawLagoonLife(c,g,leg);
  drawHarbour(c,g,leg);
  if(g.screen!=='title'){ // title is hero art, no HUD clutter
    drawBuoys(c,leg);
    drawPhotoTargets(c,g,leg);
    drawLightningGates(c,g,leg);
    drawFuelRings(c,g,leg);
  }
  // Target arrow only when the water lane is off-screen.
  const tp=proj(leg,leg.to.x,leg.to.y,0);
  if(!tp||tp.x<70||tp.x>W-70){const err=angDiff(bearing(leg,leg.to),leg.heading);
    const ax=clamp(W/2+Math.sin(err)*520,80,W-80);
    c.save();c.translate(ax,196);c.rotate(err);
    c.fillStyle='#e63946';c.beginPath();c.moveTo(0,-28);c.lineTo(18,17);c.lineTo(-18,17);c.closePath();c.fill();c.restore();
    shadowTxt(c,`${leg.to.name} ${Math.round(dist(leg,leg.to))} m`,ax,240,17,'#ffffff');}
  drawPlane(c,g,bigPlane);
  return stormInfo;
}

function overlay(c,alpha=0.45){c.fillStyle=`rgba(4,26,40,${alpha})`;c.fillRect(0,0,W,H);}
function bigTitle(c,g){
  // Hero art, not a text box: scene + plane carry it, type sits on top.
  const grad=c.createLinearGradient(0,0,0,340);
  grad.addColorStop(0,'rgba(10,50,80,0.52)');grad.addColorStop(1,'rgba(10,50,80,0)');
  c.fillStyle=grad;c.fillRect(0,0,W,310);
  shadowTxt(c,'SALTWIND AIR',W/2,82,88,'#ffd166');
  shadowTxt(c,'LAND ON THE MOVING HARBOUR!',W/2,152,36,'#ffffff');
  shadowTxt(c,'Fly the pitching deck window · answer fault calls · drink fuel rings · splash down soft',W/2,192,20,'#ffe2a8','center',700);
  const counts=`${COUNTS.islands} ISLANDS · ${COUNTS.routes} ROUTES · ${COUNTS.planes} SEAPLANES · ${COUNTS.upgrades} UPGRADES · ${COUNTS.weathers} SQUALLS · ${COUNTS.rivals} RIVALS`;
  c.font=F(19,900);const cw=c.measureText(counts).width+48;
  chip(c,W/2-cw/2,216,cw,42,'rgba(8,32,48,0.82)');
  txt(c,counts,W/2,237,19,'#ffd166','center',900);
  const systems='🛳 8 MOVING HARBOURS · 🛠 12 FAULTS R/F · ⛽ 5 FUEL RINGS · ⚡ LIGHTNING · 📸 PHOTO · 🎩 12 VIP';
  c.font=F(16,900);const sw=c.measureText(systems).width+44;
  chip(c,W/2-sw/2,264,sw,36,'rgba(52,16,64,0.85)','rgba(224,170,255,0.65)');
  txt(c,systems,W/2,282,16,'#f3e8ff','center',900);
  // Medal ribbon: twelve harbour honours, icons earned, dots locked.
  const mp=medalProgress(g);
  if(mp.count>0){
    const label=`MEDALS ${mp.count}/${mp.total}  ${medalRibbon(g)}`;
    c.font=F(17,900);const mw=c.measureText(label).width+44;
    chip(c,W/2-mw/2,306,mw,36,'rgba(8,32,48,0.82)','rgba(255,209,102,0.7)');
    txt(c,label,W/2,324,17,'#ffe2a8','center',900);
  }
  btn(c,W/2-330,636,310,56,'▶  FLY ROUTE 1','start',true);
  btn(c,W/2-10,636,310,56,'CHART & HANGAR','map');
  btn(c,W-196,636,180,56,'? HOW TO FLY','help');
}
function drawMap(c,g){
  overlay(c,0.55); chip(c,36,28,1208,664,'rgba(6,36,54,0.97)','rgba(255,209,102,0.7)');
  const route=ROUTES[g.routeIdx], from=g.islands[route.from], to=g.islands[route.to];
  txt(c,'LAGOON CHART & SEAPLANE DOCK',70,62,28,'#ffd166','left',900);
  txt(c,`${g.credits} credits · score ${g.score} · route ${g.routeIdx+1}/${COUNTS.routes} · day ${g.day}`,1210,62,17,'#ffe2a8','right',800);
  chip(c,60,88,560,430,'rgba(10,77,110,0.92)','rgba(255,209,102,0.4)');
  txt(c,`${COUNTS.islands} ISLANDS · ${COUNTS.routes} ROUTES · 🛳🛠⛽ EVERY LEG`,76,106,13,'rgba(255,226,168,0.9)','left',900);
  const mx=x=>340+x/17.5, my=y=>300+y/12.5;
  c.strokeStyle='rgba(255,209,102,0.95)';c.lineWidth=3;c.setLineDash([8,6]);
  c.beginPath();c.moveTo(mx(from.x),my(from.y));c.lineTo(mx(to.x),my(to.y));c.stroke();c.setLineDash([]);
  for(const is of g.islands){const x=mx(is.x),y=my(is.y);
    c.fillStyle='rgba(64,224,208,0.4)';c.beginPath();c.ellipse(x,y,27,16,0,0,7);c.fill();
    c.fillStyle=is.color;c.beginPath();c.ellipse(x,y,20,12,0,0,7);c.fill();
    c.fillStyle='#2e7d4f';c.beginPath();c.ellipse(x,y-4,15,9,0,0,7);c.fill();
    txt(c,is.name,x,y+([20,-22,29,-31][is.id%4]),9.5,'#ffffff','center',700);}
  txt(c,`NEXT: ${route.name}`,340,482,16,'#ffffff','center',900);
  txt(c,`${CARGO[route.cargo].icon} ${CARGO[route.cargo].name} ${CARGO[route.cargo].kg}kg · ${route.buoys} buoys · ${route.squalls} squall(s) · pay ${route.pay+CARGO[route.cargo].pay}c`,340,505,14,'#cfe8f2','center');
  // Tide column for the destination lane + archipelago extremes, so
  // the splash modifier is never a surprise at touchdown.
  const destTide=tideFor(to.id,g.routeIdx);
  const extremes=tideExtremes(g.islands,g.routeIdx);
  txt(c,`🌊 ${to.name}: ${tideLine(destTide)} · splash ${destTide.splashMod>=0?'+':''}${destTide.splashMod}`
    +(destTide.shallow?` · high water in ~${hoursToHighWater(to.id,g.routeIdx)}h`:''),
    340,528,13,destTide.shallow?'#ffb59a':'#a8e6e0','center',800);
  txt(c,`shallowest ${extremes.shallowest.island.name} ${extremes.shallowest.tide.laneDepth.toFixed(1)}m`
    +` · deepest ${extremes.deepest.island.name} ${extremes.deepest.tide.laneDepth.toFixed(1)}m`
    +` · ⛵ regatta · medals ${medalProgress(g).count}/12`,
    340,630,12.5,'#9db8c4','center',700);
  txt(c,`SEAPLANES (${COUNTS.planes}) — click to buy / fly`,660,98,17,'#ffd166','left',900);
  SEAPLANES.forEach((gl,i)=>{const y=108+i*25, owned=g.ownedPlanes.includes(i);
    btn(c,660,y,548,22,`${g.plane===i?'▶ ':''}${gl.name} · cruise ${gl.cruise} · hull ${gl.hull} · ${owned?'owned':gl.cost+'c'}`,
      'plane:'+i,g.plane===i,14);});
  txt(c,`UPGRADES (${COUNTS.upgrades}) — click to fit · ${COUNTS.weathers} squalls · ${COUNTS.rivals} rivals`,660,474,16,'#ffd166','left',900);
  UPGRADES.forEach((u,i)=>{const x=660+(i%3)*188,y=494+Math.floor(i/3)*16;
    const fitted=g.upgrades.includes(i);
    txt(c,`${fitted?'✓':'·'} ${u.name} ${fitted?'':u.cost+'c'}`,x,y,10,fitted?'#8be0a4':'#cfe8f2');});
  UPGRADES.forEach((u,i)=>{const x=660+(i%3)*188,y=494+Math.floor(i/3)*16;
    buttons.push({x:x-4,y:y-8,w:184,h:16,action:'upgrade:'+i});});
  btn(c,60,540,340,58,`▶ LAUNCH ROUTE ${g.routeIdx+1}`,'launch',true);
  btn(c,420,540,200,58,'REPAIR HULL','repair');
  if(g.message)txt(c,g.message,640,630,17,'#ffe2a8','center',800);
  txt(c,'🛳 deck window + 🛠 fault calls + ⛽ fuel rings: fly brave, land soft.',340,656,13,'#ffe2a8','center',800);
}
function drawDebrief(c,g){
  const d=g.debrief; overlay(c,0.38);
  chip(c,310,76,660,548,'rgba(6,36,54,0.96)','rgba(255,209,102,0.7)');
  shadowTxt(c,'SPLASHDOWN!',560,132,42,'#8be0a4');
  txt(c,d.route.name,W/2,176,19,'#ffffff','center',800);
  // Postmark stamp.
  c.save();c.translate(898,140);c.rotate(0.32);
  c.strokeStyle='rgba(255,140,66,0.9)';c.lineWidth=3.4;
  c.beginPath();c.arc(0,0,38,0,7);c.stroke();
  c.beginPath();c.arc(0,0,30,0,7);c.stroke();
  txt(c,'SPLASHED',0,-9,13,'#ff8c42','center',900);
  txt(c,'✓',0,13,20,'#ff8c42','center',900);c.restore();
  const reg=d.regatta||{bonus:0,buzzed:0,fleet:0,wakeCrossings:0};
  const bolt=d.lightning||{drunk:0,total:3,bonus:0};
  const snap=d.photo||{taken:0,total:4,bonus:0,bestCaption:''};
  const vip=d.passenger||{name:'—',hearts:'',label:'',tip:0};
  const deck=d.harbour||{name:'—',rendezvous:false,grade:'',bonus:0};
  const flt=d.faults||{total:2,repaired:0,swapped:0,bonus:0};
  const fu=d.fuel||{drunk:0,total:5,bonus:0,fuelLeft:0,horizonBonus:0,flare:{grade:'',points:0}};
  const fresh=freshMedalLine(g);
  const rows=[[`Cargo pay (${d.cargo.icon} ${d.cargo.name})`,`${d.pay}c`],
    [`🛳 Moving harbour ${deck.name}${deck.rendezvous?' · GRADE '+deck.grade:' · missed'}`,`+${deck.bonus}`],
    [`🛠 Fault calls ${flt.repaired+flt.swapped}/${flt.total} answered (R${flt.repaired}·F${flt.swapped})`,`+${flt.bonus}`],
    [`⛽ Fuel rings ${fu.drunk}/${fu.total} · fuel home ${fu.fuelLeft} · horizon`,`+${fu.bonus+fu.horizonBonus}`],
    [`⚖ Ballast & flare grade ${fu.flare.grade}`,`+${fu.flare.points}`],
    [`⚓ Buoy slalom ${d.buoys}/${d.ringsTotal} · best chain ×${Math.max(1,d.chain)}`,`+${d.buoyScore}`],
    [`⚡ Lightning ${bolt.drunk}/${bolt.total} · 📸 photo ${snap.taken}/${snap.total}`,`+${bolt.bonus+snap.bonus}`],
    [`🎩 VIP ${vip.name} ${vip.hearts} ${vip.label} — tip`,`+${vip.tip}c`],
    [`💦 Splash${d.tide?` · tide ${d.tideMod>=0?'+':''}${d.tideMod} (${d.tide.state})`:''} · 🐋⛵ regatta ${reg.buzzed}/${reg.fleet}`,`+${(d.splash??d.smooth)+(d.whaleBonus||0)+reg.bonus}`],
    [`Rival race: place ${d.place} of ${COUNTS.rivals+1} · flight ${Math.round(d.time)}s · hull ${d.hullPct}%`,`+${d.placeBonus}c`],
    [`LEG TOTAL${fresh?' · 🏅 '+fresh:''}`,`${d.total}`],[`Credits now`,`${g.credits}c`]];
  rows.forEach(([a,b],i)=>{const last2=i>=10;
    if(i===10){c.strokeStyle='rgba(255,209,102,0.6)';c.lineWidth=2;
      c.beginPath();c.moveTo(370,198+i*24-12);c.lineTo(910,198+i*24-12);c.stroke();}
    txt(c,a,370,198+i*24,last2?19:15.5,last2?'#ffd166':'#cfe8f2','left',last2?900:700);
    txt(c,b,910,198+i*24,last2?21:16,'#ffe2a8','right',900);});
  const verdict=deck.verdict||fu.verdict||snap.bestCaption||vip.verdict;
  if(verdict)txt(c,verdict,370,198+12*24,13,'#9db8c4','left',700);
  if(g.event){chip(c,350,516,580,96,'rgba(122,74,0,0.92)','#ffb703');
    txt(c,g.event.text,W/2,538,17,'#fff3d6','center',800);
    btn(c,366,556,262,44,g.event.a,'event:0',false,15);btn(c,652,556,262,44,g.event.b,'event:1',false,15);}
  else btn(c,W/2-190,530,380,56,g.routeIdx>=COUNTS.routes-1?'FINISH CAMPAIGN':'NEXT ROUTE →','next',true);
}
function drawEnd(c,g,won){
  overlay(c,won?0.34:0.6);
  chip(c,290,130,700,440,won?'rgba(16,64,40,0.95)':'rgba(64,16,22,0.95)',won?'#8be0a4':'#ff8c42');
  txt(c,won?'POSTMASTER OF THE LAGOON!':'SEAPLANE WRECKED',W/2,200,35,won?'#ffe2a8':'#ffd9a0','center',900);
  txt(c,won?`All ${COUNTS.routes} routes splash-landed by dusk. Every deck, every guest.`
           :'The lagoon keeps the mail this time. The whales forgive you.',W/2,242,18,'#ffffff','center');
  const rows=[['Routes delivered',`${g.legsDone}/${COUNTS.routes}`],['Final score',String(g.score)],
    ['Credits',`${g.credits}c`],['Best buoy chain',`×${Math.max(1,g.bestChain)}`],
    ['🛳 Harbour rendezvous graded',`${g.deckGrades||0}`],
    ['🛠 Fault calls answered',`${g.faultsAnswered||0}`],
    ['⛽ Fuel rings drunk',`${g.fuelRingsDrunk||0}`],
    ['⚡ Lightning · 📸 photos',`${g.gatesDrunk||0} · ${g.photosTaken||0}`],
    ['🎩 VIP tips earned',`${g.tipsTotal||0}c`],
    ['Seaplane',SEAPLANES[g.plane].name],['Upgrades fitted',`${g.upgrades.length}/${COUNTS.upgrades}`]];
  rows.forEach(([a,b],i)=>{txt(c,a,420,272+i*24,15.5,'#cfe8f2');
    txt(c,b,860,272+i*24,15.5,'#ffe2a8','right',900);});
  btn(c,W/2-190,510,380,50,'FLY A NEW CAMPAIGN','restart',true);
}
function drawHelp(c){
  overlay(c,0.68);chip(c,250,66,780,588,'rgba(6,36,54,0.97)','rgba(255,209,102,0.7)');
  txt(c,'HOW TO FLY — SALTWIND AIR',W/2,110,29,'#ffd166','center',900);
  const lines=['LAND ON THE MOVING HARBOUR! Pontoons, pitching decks, mail.',
    '','← → or A/D — bank (turn). Banking in a ≋ sea-breeze column climbs.',
    '↑ / W — climb: spends speed.   ↓ / S — dive: buys speed back.',
    'SPACE — flare: bleed speed for splashdown. Too slow = STALL.',
    'R — REPAIR a fault call in flight.  F — SWAP the spare (richer, wobbly).',
    'Z / X — shift ballast fore/aft toward your cargo trim (⚖ TRIM ✓).',
    '','🛳 Fly the moving harbour deck window LOW while she is level: graded!',
    '🛠 Asymmetric faults tax your handling until you answer the call.',
    '⛽ Every fuel-horizon ring is fuel: drink 5, land rich, horizon bonus.',
    '⚓ Slalom buoy gates LOW · ⚡ thread lightning · 📸 hold photo subjects.',
    '🎩 Your VIP guest watches everything: smooth flying earns the tip.',
    '🐋 Skim a whale wake low for +140. ⛵ Buzz regatta sails for points.',
    'Cargo weight is real: heavy crates pay more, sink and turn slower.',
    'Named squalls wear your hull — climb above 760 m or detour.',
    'Fifteen rival pilots race each leg; splash first for the bonus.',
    'Splash on the TARGET lagoon lane: low, under 60 m/s, aligned.',
    'Ballast & flare are graded together — trim right, touch soft.',
    '🌊 Deep flood tide pays a splash bonus; shallow ebb docks points.',
    '','M — chart & dock (14 seaplanes, 30 upgrades) between routes.',
    'P — pause · H — this help · mouse/touch buttons work too.',
    'Deliver all 56 routes across 36 islands to win the campaign.'];
  lines.forEach((s,i)=>txt(c,s,W/2,134+i*20.5,14.5,'#ffffff','center',700));
  btn(c,W/2-130,592,260,44,'CLOSE (H)','help');
}

export function draw(c,g){
  buttons=[];
  const stormInfo=drawScene(c,g,g.screen==='title');
  if(g.screen==='fly'&&g.leg)drawHUD(c,g,stormInfo);
  if(g.screen==='title')bigTitle(c,g);
  if(g.screen==='map')drawMap(c,g);
  if(g.screen==='debrief'&&g.debrief)drawDebrief(c,g);
  if(g.screen==='win')drawEnd(c,g,true);
  if(g.screen==='lose')drawEnd(c,g,false);
  if(g.help)drawHelp(c);
  if(g.paused&&g.screen==='fly'){overlay(c,0.45);
    txt(c,'PAUSED — P to resume',W/2,H/2,40,'#ffffff','center',900);}
  return buttons;
}
