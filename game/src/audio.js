// WebAudio synth: wind, vario beeps, buoy chimes, landing thump. No assets.
// Everything is oscillators + one filtered noise loop for the wind; the
// context is created lazily on first user gesture (autoplay policy).
let ctx=null, windGain=null, muted=false;
export function audioInit(){
  if(ctx) { ctx.resume?.(); return; }
  try{
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    // Pinkish noise: white noise through a one-pole lowpass, looped.
    const len=ctx.sampleRate*2, buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const d=buf.getChannelData(0); let last=0;
    for(let i=0;i<len;i++){ const w=Math.random()*2-1; last=(last+0.02*w)/1.02; d[i]=last*3.2; }
    const src=ctx.createBufferSource(); src.buffer=buf; src.loop=true;
    const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=520; f.Q.value=0.6;
    windGain=ctx.createGain(); windGain.gain.value=0.0;
    src.connect(f).connect(windGain).connect(ctx.destination); src.start();
  }catch(e){ ctx=null; }
}
// Wind loudness follows airspeed; vario is reserved for beep pitch later.
export function audioWind(speed,vario){
  if(!ctx||muted) return;
  windGain.gain.setTargetAtTime(Math.min(0.16,0.02+speed/600),ctx.currentTime,0.2);
}
// One enveloped oscillator blip; slide bends pitch over the duration.
function tone(freq,dur,type='sine',vol=0.12,slide=0){
  if(!ctx||muted) return;
  const o=ctx.createOscillator(), g=ctx.createGain(), t=ctx.currentTime;
  o.type=type; o.frequency.setValueAtTime(freq,t);
  if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,freq+slide),t+dur);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t+dur+0.02);
}
export const sfx={
  // Buoy chime rises with the chain, so a long slalom sings upward.
  buoy(chain){ tone(660+chain*90,0.28,'sine',0.14); tone(990+chain*90,0.34,'sine',0.08); },
  breeze(){ tone(440,0.5,'sine',0.07,330); },
  land(){ tone(120,0.35,'triangle',0.2,-50); tone(523,0.4,'sine',0.1); tone(784,0.55,'sine',0.1); },
  crash(){ tone(90,0.6,'sawtooth',0.16,-40); },
  coin(){ tone(1180,0.16,'square',0.05); tone(1560,0.24,'square',0.05); },
  squall(){ tone(70,0.8,'sawtooth',0.1,30); },
  // Lightning gate: a crackle-zap that climbs with the gate chain.
  lightning(chain){ tone(1800+chain*300,0.22,'sawtooth',0.09,-1200);
    tone(2400+chain*300,0.3,'square',0.05,-1600); },
  // Photo shutter: two dry clicks, then the gazette coin chime.
  photo(){ tone(2100,0.05,'square',0.08); setTimeout(()=>tone(1500,0.06,'square',0.08),70);
    setTimeout(()=>tone(1320,0.2,'sine',0.07),150); },
  // VIP mood threshold: a little cabin-service bell, up or down.
  passenger(happy){ tone(happy?1560:520,0.3,'sine',0.09,happy?240:-160); },
  // Moving harbour rendezvous: a ship's horn, two proud notes.
  harbour(){ tone(196,0.55,'triangle',0.16); setTimeout(()=>tone(147,0.7,'triangle',0.16),180); },
  // Fault call: an insistent two-tone creak alarm.
  fault(){ tone(880,0.14,'square',0.07); setTimeout(()=>tone(659,0.18,'square',0.07),150); },
  // Repair/swap answered: wrench clinks resolving upward.
  repair(){ tone(1244,0.1,'square',0.07); setTimeout(()=>tone(1864,0.16,'square',0.07),90); },
  // Fuel ring drunk: a glug-glug arpeggio into the tank.
  fuel(chain){ tone(392+chain*60,0.16,'sine',0.11,180);
    setTimeout(()=>tone(587+chain*60,0.2,'sine',0.11,220),110); },
  // Ballast in trim: one soft wooden thunk.
  ballast(){ tone(262,0.18,'triangle',0.12,-60); },
  click(){ tone(740,0.08,'triangle',0.07); },
  win(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.5,'sine',0.12),i*140)); },
  lose(){ [392,330,262,196].forEach((f,i)=>setTimeout(()=>tone(f,0.55,'triangle',0.12),i*170)); },
};
export function audioMute(){ muted=!muted; if(windGain) windGain.gain.value=0; return muted; }
