'use client';

import {useEffect, useRef} from 'react';
import {dailyReleaseMs} from '../lib/daily-cadence';
import {dailyGoal} from '../lib/daily';
import {breathPeriodMs, getBeatPhase} from '../lib/sounds';

const beat = breathPeriodMs / 8;
const tau = Math.PI * 2;
const clamp = (n:number)=>Math.min(1,Math.max(0,n));

// Finish just the two outgoing washes before the first menu paint. Theme
// changes and the next game's sky reveal keep their usual transition times.
export function finishBackdropReturn() {
  const scene = document.querySelector('.atlas-landscape');
  if (!scene?.getAnimations) return;
  for (const animation of scene.getAnimations({subtree:true})) {
    if (!('transitionProperty' in animation)) continue;
    const target = (animation.effect as KeyframeEffect|null)?.target;
    if (target?.parentElement !== scene) continue;
    if ((target.matches('div') && animation.transitionProperty === 'opacity') ||
        (target.matches('.atlas-atmosphere') && animation.transitionProperty === 'background-color')) {
      animation.finish();
    }
  }
}

// One small painted texture per hue, reused for near and distant lights.
function lamp(color:string) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext('2d')!;
  const glow = ctx.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ffffef');
  glow.addColorStop(.11,'#fffbdc');
  glow.addColorStop(.17,color+'ac');
  glow.addColorStop(.36,color+'53');
  glow.addColorStop(1,color+'00');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,64,64);
  return sprite;
}

// Layout routes and the embedded game share one backdrop. Sample only the
// committed score, never draft text, and keep the paint loop outside React.
export default function Atmosphere() {
  const layer = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas = layer.current!;
    const scene = canvas.parentElement!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const lamps = [lamp('#ffc649'),lamp('#f5ff84'),lamp('#93e9ff')];
    const lights = Array.from({length:112},()=>({
      x:Math.random(), y:Math.random(), depth:Math.random(),
      phase:Math.random()*tau, speed:.72+Math.random()*.58
    }));
    let width=0, height=0, capacity=0, prevTime=0, frame=0, wind=0;
    let targetX=0, targetY=0, x=0, y=0;
    let daily:HTMLElement|null=null, timer:HTMLElement|null=null;
    let nextScan=0, stage='', count=0, energy=0, urgency=0, dusk=0;
    let word=-Infinity, release=-Infinity, swell=0;
    let focalX=.5,focalY=.46;

    function locateHeart(){
      const point=daily?.querySelectorAll('.ascent-point')[4];
      if(!point)return;
      const art=point.getBoundingClientRect(), bounds=canvas.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return;
      focalX=(art.left+art.width/2-bounds.left)/bounds.width;
      focalY=(art.top+art.height/2-bounds.top)/bounds.height;
    }

    function pointer(e:PointerEvent) {
      if (e.pointerType !== 'mouse' || !frame) return;
      targetX = (.5-e.clientX/width)*Math.min(9,width*.011);
      targetY = (.5-e.clientY/height)*Math.min(7,height*.011);
    }
    function center() {targetX=targetY=0}

    function sample(now:number) {
      if (daily && !daily.isConnected) {
        daily=timer=null;
        stage=''; count=nextScan=0;
        energy=dusk=swell=0;
        word=release=-Infinity;
      }
      if (now>=nextScan) {
        nextScan=now+300;
        daily ??= document.querySelector('.atlas-daily');
        if (!timer?.isConnected) timer=daily?.querySelector('.daily-time-track') ?? null;
        const seconds = Number(timer?.getAttribute('aria-valuenow') ?? 20);
        urgency = clamp(1-seconds/7.5);
      }
      if (!daily) return;
      const data = daily.dataset;
      const next = Number(data.count ?? 0);
      const result = data.stage==='result';
      if (stage==='playing' && next>count) {
        locateHeart();
        word=now;
        if (next%dailyGoal===0) {
          // A quarter-beat of stillness matches the resolution in acceptedSound.
          release=now+beat/4;
          swell=1;
        } else if (next===1 || next%3===0) {
          release=now+beat/4;
          swell=next===1?.36:.4+Math.min(next,12)*.034;
        }
      }
      if (stage==='playing' && result) {
        // Release the light on the closing chord, even for one word.
        locateHeart();
        release=now+dailyReleaseMs(next);
        swell=data.won==='true' ? (data.perfect==='true' ? 1.4 : 1.16) : .52+.035*next;
      }
      if ((stage==='result'&&!result)||(!result && data.stage!=='playing')) word=release=-Infinity;
      if (stage!=='ready' && data.stage==='ready') energy=dusk=swell=0;
      count=next;
      stage=data.stage ?? '';
    }

    function draw(now:number) {
      const dt = Math.min(65,now-prevTime);
      prevTime=now;
      sample(now);
      const playing = stage==='playing';
      const won = stage==='result' && daily?.dataset.won==='true';
      const pressure = playing ? urgency : 0;
      const progress = clamp(count/dailyGoal);
      const settled = stage==='result';
      const phase = getBeatPhase();
      const breath = .5-.5*Math.cos(phase*tau/8);
      const pulse = .5+.5*Math.cos(phase*tau);
      const response = Math.exp(-Math.max(0,now-word)/310);
      const pause = now<release && now>release-beat/2;
      const duration = (swell>1?6:4)*beat;
      const rising = clamp((now-release)/duration);
      const wave = Math.sin(rising*Math.PI)*swell;
      const brightness = settled ? (won ? .86 : .32+.37*progress) : progress;
      energy += (brightness-energy)*(1-Math.exp(-dt/850));
      dusk += ((count>dailyGoal?1:0)-dusk)*(1-Math.exp(-dt/1600));
      wind += dt*.001*(pause ? .05 : 1 + .55*energy + .25*pressure + .85*wave);

      if (Math.abs(x-targetX)+Math.abs(y-targetY)>.01) {
        const ease = 1-Math.exp(-dt/330);
        x+=(targetX-x)*ease; y+=(targetY-y)*ease;
        scene.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
      }

      const c=ctx!;
      c.clearRect(0,0,width,height);
      const horizon=height*focalY, origin=width*focalX;
      const spread=Math.hypot(width*.51,height*.55);

      // Two planes of drifting pollen rise out of the grass. As the field
      // dissolves, these very same lights drift up into the night sky.
      for (let i=0;i<capacity;i++) {
        const p=lights[i];
        const angle=wind*p.speed+p.phase;
        const strength=clamp((.51+energy*.47+wave*.42-i/capacity)*6);
        if (!strength) break;
        const shimmer=.5+.5*Math.sin(angle*1.36+Math.sin(angle*.57));
        const twinkle=.22+.57*shimmer*shimmer+.13*breath+.07*pressure*pulse;
        const depth=p.depth;
        const size=(9+depth*20)*(1+.2*response+.42*wave);
        const drift=p.y*(.44+.45*(1-depth));
        const px=p.x*width + Math.cos(angle*.39)*42 + x*depth*3 + Math.sin(angle*.91)*13;
        const py=height*(.97-drift-(.27+.25*depth)*dusk)
          + Math.sin(angle*.65)*24 + y*depth*2 - wave*depth*46;
        c.globalAlpha=twinkle*strength*(pause ? .25 : 1);
        c.drawImage(lamps[dusk>depth ? 2 : i%2],px-size/2,py-size/2,size,size);
      }

      // Expanding arcs pick up the engraved solar dial. Perfect runs release
      // an extra outer ring, then all the lights ease back into the meadow.
      if (rising>0 && rising<1) {
        const rings = swell>1 ? 3 : swell===1 ? 2 : 1;
        c.strokeStyle='#fff2a5';
        for (let j=0;j<rings;j++) {
          const t=clamp((rising-.12*j)/(1-.12*j));
          if (!t) continue;
          const r=spread*(.07+(1-(1-t)**2)*.82*swell);
          c.globalAlpha=.36*Math.sin(t*Math.PI);
          c.beginPath();
          c.arc(origin,horizon,r,0,tau);
          c.stroke();
          for (let k=0;k<36;k++) {
            const angle=(k+j/2)*tau/36;
            const size=k%3?14:28;
            c.drawImage(lamps[j===2?2:0],origin+Math.cos(angle)*r-size/2,horizon+Math.sin(angle)*r-size/2,size,size);
          }
        }
      }
      frame=requestAnimationFrame(draw);
    }

    function configure() {
      cancelAnimationFrame(frame);
      frame=0;
      const {motion,effects}=document.documentElement.dataset;
      const stop=motion==='reduced' || (motion!=='full' && media.matches) || effects==='low';
      if (stop || document.hidden || !width || !height) {
        scene.style.removeProperty('transform');
        center(); x=y=0;
        ctx!.clearRect(0,0,width,height);
        return;
      }
      prevTime=performance.now();
      frame=requestAnimationFrame(draw);
    }

    const resize=new ResizeObserver(([entry])=>{
      ({width,height}=entry.contentRect);
      if (width && height) {
        // The texture is deliberately soft. Cap the transparent surface even
        // on high-density displays, leaving the pixel budget for the game.
        const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(1250000/(width*height)));
        canvas.width=Math.ceil(width*scale);
        canvas.height=Math.ceil(height*scale);
        ctx.setTransform(scale,0,0,scale,0,0);
        capacity=Math.min(lights.length,Math.max(40,Math.round(width*height/12000)));
      }
      configure();
    });
    resize.observe(canvas);
    const preferences=new MutationObserver(configure);
    preferences.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion','data-effects']});
    media.addEventListener('change',configure);
    document.addEventListener('visibilitychange',configure);
    window.addEventListener('pointermove',pointer,{passive:true});
    document.addEventListener('pointerleave',center);
    return ()=>{
      cancelAnimationFrame(frame);
      scene.style.removeProperty('transform');
      resize.disconnect();
      preferences.disconnect();
      media.removeEventListener('change',configure);
      document.removeEventListener('visibilitychange',configure);
      window.removeEventListener('pointermove',pointer);
      document.removeEventListener('pointerleave',center);
    };
  },[]);
  return <canvas ref={layer} className="atlas-atmosphere" aria-hidden="true"/>;
}
