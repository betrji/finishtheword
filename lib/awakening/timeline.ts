export const scenes = [
  ['The stillness',0,1.25],['The descent',1.5,2.38],['First connection',3,3.7],
  ['The awakening',4.5,5.78],['Frisson',6.5,7.32],['The reveal',8,9.15]
] as const;
export const duration=10, hold=6.5, release=6.7;
export const chime=(i:number)=>4.74 + (hold-.05-4.74)*i/11;
export const cueFor=(t:number)=>scenes.reduce((index,scene,i)=>t>=scene[1]?i:index,0);
export const clamp=(x:number)=>Math.min(1,Math.max(0,x));
export const mix=(a:number,b:number,f:number)=>a+(b-a)*f;
export const smooth=(a:number,b:number,t:number)=>{const n=clamp((t-a)/(b-a));return n*n*(3-2*n)};
export const bell=(x:number)=>Math.exp(-x*x);
export const tau=Math.PI*2;
export function rng(seed:number) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
export const defaultShot={night:false,density:1,bloom:1,pan:0,tilt:0,zoom:1};
export type Shot=typeof defaultShot;
export type Registration={x:number,y:number,unit:number};
export type Scene=Shot & {
  time:number,waveAge:number,dolly:number,wind:number,sun:number,day:number,gate:number,earth:number,
  width:number,height:number,scale:number,x:number,y:number,z:number,lens:number,
  logo:Registration,ratio:number,quality:number
};
// Match the running clock's position and speed at the far end of the ramp.
// The near end rests at zero velocity. This stays deterministic when seeking.
function fromRest(seconds:number,ramp:number){
  if(seconds<=0)return 0;
  if(seconds>=ramp)return seconds;
  const u=seconds/ramp;
  return seconds*u*(2-u);
}

// Ambient motion stays on the score clock, even during the musical rest.
export function sample(time:number,width:number,height:number,shot:Shot,quality:number,logo:Registration):Scene {
  // Only the outward wave starts from rest on the downbeat.
  const waveAge=fromRest(time-release,.32);
  const gate=smooth(7.85,9.45,time);
  const drift=smooth(1.3,3.36,time), pull=smooth(4.34,5.58,time);
  const sun=smooth(release,7.97,time);
  // Overlap the pullback with the last lights so the camera is already
  // moving across the scene marker. Reach the original framing at 7.97.
  const dolly=mix(smooth(5.48,7.97,time),sun,.66);
  const day=smooth(1.65,2.94,time), earth=smooth(2.26,3.15,time);
  const scale=Math.min(width/1.24,height),ratio=width/height;
  const lens=scale*(.97+.16*drift-.25*pull)*(1+(shot.zoom-1)*(1-gate));
  return {...shot,time,waveAge,dolly,wind:time+.18*sun,sun,gate,day,earth,scale,width,height,ratio,quality,logo,
    x:(1-gate)*(shot.pan + (1-drift)*.56 - .28*Math.sin(drift*Math.PI) + .12*Math.sin(time*1.6)*(1-pull)),
    y:1.08+(1-drift)*8.8+.66*pull+.1*dolly+shot.tilt*(1-gate),
    z:9.2-8*drift+4.2*pull+.78*dolly+.28*gate,lens};
}
export function project(s:Scene,x:number,y:number,z:number) {
  const d=s.z-z;
  const f=s.lens/Math.max(.08,d);
  return {x:s.width/2+f*(x-s.x),y:s.height*.52+f*(s.y-y),f,d};
}
