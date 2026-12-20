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
  click(){ tone(740,0.08,'triangle',0.07); },
  win(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.5,'sine',0.12),i*140)); },
  lose(){ [392,330,262,196].forEach((f,i)=>setTimeout(()=>tone(f,0.55,'triangle',0.12),i*170)); },
};
export function audioMute(){ muted=!muted; if(windGain) windGain.gain.value=0; return muted; }
