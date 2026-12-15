'use client';

import {memo,useLayoutEffect,useRef,useState} from 'react';
import {breathPeriodMs} from '../../lib/sounds';

// From the knees to the crown. Each taper has its own rise speed and curl.
// Roots sit inside the silhouette, so even the outside tips grow out of the body.
const tracks=[
  // x, y, height, half width, outward drift, first light
  [195,595,132,19,56,1],
  [154,570,204,24,61,1],
  [105,549,172,17,56,2],
  [77,522,233,24,82,3],
  [59,461,176,16,64,4],
  [55,385,204,21,52,5],
  [39,323,154,14,38,6],
  [29,244,152,16,31,7],
  [14,194,121,10,14,9]
];
const plumes=[-1,1].flatMap(side=>tracks.map(([x,y,h,w,drift,threshold],i)=>{
  const seed=2.39*i+side*1.97;
  return {x:side*x,y,h:h*(1+.094*Math.sin(seed)),w,drift,threshold,side,seed};
}));
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const n=(v:number)=>Math.round(v*10)/10;
const {sin,cos,PI}=Math;

// Sample a travelling wave at successively higher points. The heat moves up
// through the silhouette, while a much slower crosswind links the two sides.
export function flameShape(time:number,seed:number,side:number,drift:number,width:number,height:number){
  const phase=time*(3.1+.44*cos(seed))+seed;
  const wind=side*(sin(time*1.18)+.38*sin(time*2.6+.5));
  const lift=1+.092*sin(phase-4.2)+.055*cos(phase*1.72-3.1);
  const base=drift*.57+width*.23*sin(phase);
  const middle=drift*.99+width*(.42*sin(phase-2.5)+.22*wind);
  const neck=drift*1.03+width*(.86*sin(phase-4.3)+.24*cos(phase*1.64-4.9)+.34*wind);
  const tip=drift*.87+width*(.98*sin(phase-6.1)+.28*cos(phase*1.64-7.3)+.69*wind);
  const w=width*(.94+.18*sin(phase-1.6));
  const fork=drift+width*(.95+.32*cos(phase-3.2)+.35*wind);
  const branch=.687+.111*cos(phase-3.4)+.065*cos(2.3*seed);
  const curl=w*(.97*sin(phase-5.1)+.52*cos(phase*1.7-6.2));
  const split=sin(seed*1.85)>.06;
  function point(x:number,rise:number){return n(x)+' '+n(-height*rise)}
  // Unequal left/right curves, a split tongue and a hairline on the hot side.
  const outer='M'+point(-w,0)+
    'C'+point(base-w,.11)+' '+point(middle-w*1.32,.26)+' '+point(middle-w*.84,.46)+
    'C'+point(neck-w*.47,.65)+' '+point(tip-w*.47+curl,lift-.13)+' '+point(tip,lift)+
    'C'+point(tip-w*.13+curl,lift-.14)+' '+point(neck+w*.9,.69)+' '+point(middle+w*.29,.45)+
    (split?'C'+point(fork,.54)+' '+point(fork+w*.45,branch-.06)+' '+point(fork,branch)+
      'C'+point(fork+w*1.14,branch-.19)+' '+point(base+w*1.58,.19):'C'+point(middle+w*1.1,.29)+' '+point(base+w,.13))+' '+point(.84*w,0)+'Z';
  const inner='M'+point(-w*.38,.01)+
    'C'+point(base-w*.3,.13)+' '+point(middle-w*.95,.31)+' '+point(middle-w*.45,.48)+
    'Q'+point(neck-w*.12,.65)+' '+point(tip,.82*lift)+
    'C'+point(neck+w*.63,.62)+' '+point(middle-w*.02,.57)+' '+point(middle,.34)+
    (split?'Q'+point(fork-w*.07,.46)+' '+point(fork,.82*branch)+
      'C'+point(fork+w*.15,.39)+' '+point(base+w*1.2,.18):'Q'+point(base+w*.95,.16))+' '+point(w*.54,.01)+'Z';
  const core='M'+point(0,.05)+'Q'+point(base+w,.24)+' '+point(middle-w*.35,.57*lift)+
    'Q'+point(middle-w*.72,.36)+' '+point(0,.05)+'Z';
  const thread='M'+point(base-w*.46,.21)+'C'+point(middle-w*2,.43)+' '+point(neck-w*.45,.53)+' '+point(tip-w*.45,.83*lift);
  const ribbon='M'+point(base+w*.2,.13)+'C'+point(fork+w*2.1,.39)+' '+point(fork-w*.7,.56)+' '+point(fork+curl,.76+.11*sin(phase-4))+
    'C'+point(fork-w*1.16,.57)+' '+point(fork+w*1.4,.4)+' '+point(base+w*.2,.13)+'Z';
  return [outer,inner,core,thread,ribbon];
}

type Plume=typeof plumes[number];
function paint(p:Plume,t:number,level:number,surge:number){
  const rise=p.threshold===1?1:clamp((level-p.threshold+1.18)/2.3);
  const energy=level/12;
  const breath=sin(t*2000*PI/breathPeriodMs+p.y*.006);
  const scale=(.72+.28*energy)*(.63+.37*rise)+surge*.08+.034*breath;
  const opacity=rise*(.81+.17*energy);
  return {opacity,paths:opacity?flameShape(t,p.seed,p.side,p.drift,p.w*(.69+.31*energy),p.h*scale):[]};
}

// Sparks fade into and out of the current at both ends of the cycle.
function sparks(t:number,level:number){
  let flecks='',glints='';
  for(let i=0;i<42;i++){
    const p=plumes[i%plumes.length];
    const gain=clamp((level-p.threshold+1)/2);
    if(!gain)continue;
    const a=(t*(.26+.12*(1+sin(i*17)))+i*.618)%1;
    const r=sin(a*PI)*gain*(1.2+.67*cos(i*11));
    const x=n(p.x+p.side*(p.drift+15*sin(3*a+i)+a*11)+8*sin(5*a+t*1.6+i));
    const y=n(p.y-p.h*(.24+.96*a)*(.77+.23*level/12));
    flecks+='M'+x+' '+y+'l'+n(r)+' '+n(1.8*r)+' '+n(-r)+' '+n(1.8*r)+' '+n(-r)+' '+n(-1.8*r)+'Z';
    if(i%4===1)glints+='M'+x+' '+y+'v'+n(4*r)+'m'+n(-1.8*r)+' '+n(-2*r)+'h'+n(3.6*r);
  }
  return [flecks,glints];
}


export default memo(function Flame({id,level,reduce}:{id:string;level:number;reduce:()=>boolean}){
  const root=useRef<SVGGElement>(null);
  // Keep React's initial artwork stable while the drawing loop interpolates
  // later levels. A new unlock must never flash the target shape for a frame.
  const [still]=useState(()=>plumes.map(p=>paint(p,0,level,0)));
  const target=useRef(level);
  useLayoutEffect(()=>{target.current=level},[level]);
  useLayoutEffect(()=>{
    const group=root.current!;
    const layers=Array.from(group.querySelectorAll<SVGGElement>('[data-plume]'),g=>({g,paths:g.querySelectorAll('path')}));
    const dust=group.querySelectorAll<SVGPathElement>('[data-spark]');
    let raf=0,visible=true,time=0,previous=0,energy=target.current,surge=0,impulse=0,last=energy;
    function draw(){
      for(let i=0;i<plumes.length;i++){
        const p=plumes[i],{g,paths}=layers[i];
        const frame=paint(p,time,energy,surge);
        const opacity=frame.opacity.toFixed(3);
        if(g.getAttribute('opacity')!==opacity)g.setAttribute('opacity',opacity);
        for(let j=0;j<frame.paths.length;j++)paths[j].setAttribute('d',frame.paths[j]);
      }
      sparks(time,energy).forEach((d,i)=>dust[i].setAttribute('d',d));
    }
    function frame(now:number){
      const dt=previous?Math.min(.064,(now-previous)/1000):0;
      previous=now;
      if(last!==target.current){
        if(target.current>last)impulse=1;
        last=target.current;
      }
      impulse*=Math.exp(-dt*3.7);
      surge+=(impulse-surge)*(1-Math.exp(-dt*18));
      energy+=(target.current-energy)*(1-Math.exp(-dt*6));
      time+=dt*(1+.22*surge);
      draw();
      raf=requestAnimationFrame(frame);
    }
    function sync(){
      cancelAnimationFrame(raf);previous=0;
      if(document.hidden||!visible)return;
      if(reduce()){energy=target.current;surge=impulse=0;draw();return}
      raf=requestAnimationFrame(frame);
    }
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const settings=new MutationObserver(sync);
    settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion','data-effects']});
    settings.observe(group,{attributes:true,attributeFilter:['data-level']});
    const bounds=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;sync();
    });
    bounds?.observe(group.ownerSVGElement!);
    document.addEventListener('visibilitychange',sync);
    motion.addEventListener('change',sync);
    sync();
    return()=>{
      cancelAnimationFrame(raf);bounds?.disconnect();settings.disconnect();
      document.removeEventListener('visibilitychange',sync);
      motion.removeEventListener('change',sync);
    };
  },[reduce]);

  return <g ref={root} data-level={level}>
    <defs>
      <linearGradient id={id+'-corona'} x2="0" y2="1">
        <stop stopColor="#ff799d" stopOpacity=".42"/>
        <stop offset=".18" stopColor="#ff7465" stopOpacity=".84"/>
        <stop offset=".47" stopColor="#ff9a33" stopOpacity=".91"/>
        <stop offset=".78" stopColor="#ffc94c" stopOpacity=".67"/>
        <stop offset="1" stopColor="#ffde89" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id={id+'-gold'} x2="0" y2="1">
        <stop stopColor="#ffc35c"/>
        <stop offset=".45" stopColor="#ffe774"/>
        <stop offset=".74" stopColor="#fff6b6"/>
        <stop offset="1" stopColor="#fff4a7" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id={id+'-ivory'} x2="0" y2="1">
        <stop stopColor="#ffffff" stopOpacity=".73"/>
        <stop offset=".53" stopColor="#fffdeb"/>
        <stop offset="1" stopColor="#fff8c9" stopOpacity="0"/>
      </linearGradient>
      <radialGradient id={id+'-warmth'}>
        <stop stopColor="#ffdc6b" stopOpacity=".78"/>
        <stop offset=".56" stopColor="#ffb943" stopOpacity=".39"/>
        <stop offset="1" stopColor="#ff9372" stopOpacity="0"/>
      </radialGradient>
    </defs>
    {plumes.map((p,i)=><g key={i} data-plume="" opacity={still[i].opacity}
      transform={'translate('+p.x+' '+p.y+') scale('+p.side+' 1)'}>
      <ellipse cx={p.drift*.77} cy={-p.h*.36} rx={p.w*3} ry={p.h*.6} fill={'url(#'+id+'-warmth)'}/>
      <path d={still[i].paths[0]} fill={'url(#'+id+'-corona)'}/>
      <path d={still[i].paths[1]} fill={'url(#'+id+'-gold)'}/>
      <path d={still[i].paths[2]} fill={'url(#'+id+'-ivory)'}/>
      <path d={still[i].paths[3]} fill="none" stroke="#fff8c5" strokeWidth="1.25" strokeLinecap="round" opacity=".78"/>
      <path d={still[i].paths[4]} fill={'url(#'+id+'-corona)'} opacity=".73"/>
    </g>)}
    <path data-spark="" fill="#ffbf55" stroke="#fffbd6" strokeWidth="1.2"/>
    <path data-spark="" fill="none" stroke="#fffbe2" strokeWidth="1.35"/>
  </g>;
});
