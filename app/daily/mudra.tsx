'use client';

import {memo, useLayoutEffect, useRef} from 'react';
import {chakras,heart} from './chakras';

// A planar shoulder, elbow and wrist chain. Angles are continuous through
// the turn at the lap. Only rigid rotations, never stretching the limbs.
// The last three channels fan the fingers, meet the thumb and fold the tips.
type Pose = [number,number,number,number,number,number];
const poses:Pose[]=[
  [10,46,92,.16,1,0],        // resting
  [18,18,146,.42,0,.16],     // ground
  [25,-47,254,.14,0,.32],    // bowl
  [39,-69,281,.68,1,0],      // seed
  [38,-99,293,.95,0,.06],    // sun
  [5,-130,350,0,0,.05],      // prayer
  [54,-87,258,.12,1,.54],    // enclosed circle
  [63,-35,210,.27,0,.86],    // paired fingers
  [50,27,102,.86,0,.1],      // unfurl
  [25,146,12,.5,1,0],        // upright circles
  [98,138,37,1,0,0],         // open arms
  [128,185,-12,.15,1,.18],   // gateway
  [158,230,-52,.08,0,0],     // arch
];
const rad = Math.PI/180;
const gem = 'M0 -9 Q1 -1 6 0 Q1 1 0 9 Q-1 1 -6 0 Q-1 -1 0 -9Z';

// Trace the two pads separately. The index bends back at the last joint
// and rests against the thumb, with a small opening above the web.
function pinchOutline(spread:number,ring:number) {
  const x=10+spread*10, tx=17+spread*10, ty=-25+spread*4;
  const edge=(y:number)=>12.6+(y-23)*spread*10/24;
  const point=(a:number,b:number,c:number,d:number)=>
    (a+(c-a)*ring)+' '+(b+(d-b)*ring);
  const index=`M5.8 -24
    C${point(6+spread*3,-34,6.6,-28)} ${point(x-4-spread*1.5,-41,8,-34)} ${point(x-2.6,-47,11.4,-36.4)}
    C${point(x-2.4,-49,13.6,-38)} ${point(x-1.6,-50.5,16.9,-39.8)} ${point(x,-50.5,18.7,-39.8)}
    C${point(x+1.8,-50.5,21,-40)} ${point(x+2.9+spread*.5,-49,24.6,-38)} ${point(x+2.6,-47,25.6,-36.1)}
    C${point(edge(45),-45,26.7,-34.4)} ${point(edge(41),-41,25.4,-32.2)} ${point(edge(40),-40,23.5,-32.4)}
    C${point(edge(39),-39,21.7,-32.6)} ${point(edge(37),-37,20.4,-34.9)} ${point(edge(36),-36,18.7,-34.4)}
    C${point(edge(35),-35,17.5,-34)} ${point(edge(34),-34,15.6,-32.8)} ${point(edge(32),-32,14.9,-31.2)}
    Q${point(edge(26),-26,13,-27)} 13.4 -22`;
  const thumb=`M13.4 -22
    C${point(13.5,-17,14.6,-20)} ${point(14+spread*3,-17.5,18.5,-21.2)} ${point(14+spread*5,-19,20,-23.3)}
    Q${point(tx-3.5-spread,ty+2,22.5,-26.4)} ${point(tx-3,ty,21.9,-30.3)}
    C${point(tx-3,ty-3,21.5,-32.3)} ${point(tx-.6,ty-4,22.9,-33.4)} ${point(tx+1,ty-3,24.5,-33.4)}
    C${point(tx+3,ty-2,26.6,-33.4)} ${point(tx+3.2,ty-.5,27.4,-31)} ${point(tx+3,ty+1,27.9,-28.1)}
    C${point(tx+2,-17,28.5,-23.3)} ${point(19+spread*5,-14,25.9,-18.6)} ${point(16+spread*2,-11,22.6,-14.4)}
    C${point(13,-8,19,-9.9)} ${point(11,-4,11,-5.8)} 8 4`;
  return index+' '+thumb;
}

function skeleton(p:Pose) {
  const [upper,lower,angle,spread,ring,curl]=p;
  const ex=81+107*Math.sin(upper*rad), ey=337+107*Math.cos(upper*rad);
  const wx=ex+91*Math.sin(lower*rad), wy=ey+91*Math.cos(lower*rad);
  const fingers = [-10,-3.6,3].map((x,i)=>{
    const y=[-20,-22,-24][i];
    const reach=[18,24,26][i]*(1-curl*(i===2 ? .12 : 1-.56*ring));
    const outward=spread*[-11,-4,2][i]-ring*[1.5,1.6,2][i];
    return 'M'+x+' '+y+' q'+(outward*.6-2*ring)+' '+(-reach*.58-2)+' '+(outward-curl*2)+' '+(-reach);
  }).join(' ');
  return {
    upper:'translate(81 337) rotate('+(-upper)+')',
    lower:'translate('+ex+' '+ey+') rotate('+(-lower)+')',
    hand:'translate('+wx+' '+wy+') rotate('+angle+')',
    fingers, pinch:pinchOutline(spread,ring),
    branch:'M'+wx+' '+wy+' L'+ex+' '+ey+' Q82 345 79 335 Q51 323 0 366',
    wx,wy,
  };
}

const Ink = memo(function Ink({id}:{id:string}) {
  return <defs>
    {/* Retain the head, chest, seated legs and feet. The wrist cutouts at
        either knee are closed with a continuation of the engraved cloth. */}
    <clipPath id={id+'-seated'}>
      <path d="M-86 150 H86 V330 L68 366 Q69 411 56 440 Q47 476 80 518
        L146 523 L191 542 H225 V630 H-225 V542 H-191 L-146 523 L-80 518
        Q-47 476 -56 440 Q-69 411 -68 366 L-86 330Z"/>
    </clipPath>
    <linearGradient id={id+'-indigo'}>
      <stop stopColor="#021d24"/>
      <stop offset=".28" stopColor="#052d32"/>
      <stop offset=".64" stopColor="#06444a"/>
      <stop offset=".86" stopColor="#1c6362"/>
      <stop offset=".98" stopColor="#66968a"/>
      <stop offset="1" stopColor="#e3c585"/>
    </linearGradient>
    <radialGradient id={id+'-cap'} cx=".56" cy=".55" r=".55">
      <stop stopColor="#073739"/>
      <stop offset="1" stopColor="#0b5759"/>
    </radialGradient>
    <radialGradient id={id+'-palm'} gradientUnits="userSpaceOnUse" cx="11" cy="-12" r="25">
      <stop stopColor="#1b6261"/>
      <stop offset=".55" stopColor="#06444a"/>
      <stop offset="1" stopColor="#052d32"/>
    </radialGradient>
    <path id={id+'-leaf'} d="M0 0 Q-2 -9 9 -13 Q10 -4 0 0Z M1 -2 L7 -11" strokeWidth=".5" stroke="#e6d9a8" fill="#bfaf77"/>
    <g id={id+'-vine'} fill="none" stroke="#efd69d">
      <path d="M-2 98 C15 57 -17 54 0 15 M-4 53 Q-4 40 -12 39 M4 77 Q3 59 13 55" strokeWidth="1.2"/>
      <use href={'#'+id+'-leaf'} transform="translate(-4 54) scale(.93)"/>
      <use href={'#'+id+'-leaf'} transform="translate(3 79) scale(-1 1)"/>
      <use href={'#'+id+'-leaf'} transform="translate(-2 31) scale(.86)"/>
      <use href={'#'+id+'-leaf'} transform="translate(1 92) scale(-.65 .65)"/>
      <g transform="translate(-3 36) scale(.7)">
        {[0,60,120,180,240,300].map(n=>
          <path key={n} transform={'rotate('+n+')'} d="M0 0 Q-7 -6 0 -11 Q7 -6 0 0Z" fill="#d6bd81" strokeWidth=".45"/>)}
        <circle r="3" fill="#9d7534"/>
      </g>
      <path d="M10 32 L12 40 L13 49 M-8 71 L-11 62 M8 11 L11 17" strokeWidth="2" strokeDasharray=".1 5"/>
    </g>
    <g id={id+'-knee'}>
      <path d="M124 522 Q171 516 196 541 L181 547 Q158 530 124 522" fill="#125055"/>
      <path d="M123 522 Q168 514 196 541 M141 524 Q174 525 191 541" stroke="#d1c492" fill="none"/>
    </g>
  </defs>;
});

const upperShape='M-16 5 C-10 -17 18 -24 22 6 Q23 19 19 35 C16 62 20 72 14 103 A14 14 0 0 1 -14 110 C-20 74 -22 62 -18 38Z';
const lowerShape='M-13 3 Q-10 -14 5 -12 Q17 -10 18 13 C18 38 12 50 9 90 Q2 97 -9 90 C-8 57 -26 36 -13 3Z';
const palm='M-9 4 C-10 -7 -16 -12 -13 -22 Q-4 -29 11 -25 L13.4 -22 L8 4Z';
const hatch = Array.from({length:7},(_,i)=>'M'+(10+i)+' 15 q-2 16 -1 24 t-4 30').join(' ');

const Bicep = memo(function Bicep({id}:{id:string}) {
  return <>
    <path d={upperShape} fill={'url(#'+id+'-indigo)'}/>
    <path d="M14 -8 Q20 -4 22 8 Q23 20 19 35 C16 62 20 72 14 103"
      fill="none" stroke="#eed69b" strokeWidth="1.45"/>
    <path d="M-14 15 Q1 -21 19 4 M-11 11 Q2 -8 14 3" fill="none" stroke="#e9cf99" strokeWidth=".65" opacity=".44"/>
    <path d={hatch} fill="none" stroke="#f9e8ac" strokeWidth=".32" opacity=".6"/>
    <use href={'#'+id+'-vine'}/>
  </>;
});
const Forearm = memo(function Forearm({id}:{id:string}) {
  return <>
    <path d={lowerShape} fill={'url(#'+id+'-indigo)'}/>
    <path d="M-14 4 C-25 35 -9 58 -9 90 M8 -10 Q16 -6 18 13 C18 38 12 50 9 90"
      fill="none" stroke="#dfc98b" strokeWidth="1.25"/>
    <path d={hatch} transform="scale(.92 .8)" fill="none" stroke="#e6d8a0" opacity=".66" strokeWidth=".32"/>
    <use href={'#'+id+'-vine'} transform="translate(0 -7) scale(-.84 .9)"/>
    <path d="M-9 83 Q0 87 10 83 M-9 86 Q0 90 10 86" stroke="#e5d6a0" fill="none"/>
  </>;
});

// Register both sides to a single pose. Update only the affected transforms
// and moving strokes, even when another word arrives mid-gesture.
export default function Mudra({id,level,active,reduce}:{id:string,level:number,active:boolean,reduce:()=>boolean}) {
  const arm=useRef<SVGGElement>(null);
  const current=useRef<Pose>(poses[active ? 0 : level]);
  const {color,y}=chakras[level-1] ?? heart;
  const pose=skeleton(poses[level]);
  useLayoutEffect(()=>{
    const rig=arm.current!;
    const from=current.current;
    const to=poses[level];
    const start=performance.now();
    const parts=['upper','lower','hand'] as const;
    const links=parts.map(name=>rig.querySelector('[data-part='+name+']')!);
    const digits=rig.querySelectorAll('[data-digits]');
    const pinch=rig.querySelector('[data-pinch]')!;
    const lines=rig.querySelectorAll('[data-flow]');
    const echo=rig.querySelector('.ascent-echo');
    let frame=0;
    function draw(p:Pose) {
      current.current=p;
      const joint=skeleton(p);
      links.forEach((link,i)=>link.setAttribute('transform',joint[parts[i]]));
      for (const d of digits) d.setAttribute('d',joint.fingers);
      pinch.setAttribute('d',joint.pinch);
      for (const d of lines) d.setAttribute('d',joint.branch);
      echo?.setAttribute('d','M'+joint.wx+' '+joint.wy+' Q257 '+((joint.wy+y)/2-60)+' 0 '+y);
    }
    if (from===to || reduce()) {
      draw(to);
      return;
    }
    function move(now:number) {
      const t=Math.min(1,Math.max(0,(now-start)/520));
      if(t>=1) return draw(to);
      const values=from.map((n,i)=>{
        const u=Math.min(1,Math.max(0,(t-i*.017)/.91));
        return n+(to[i]-n)*u*u*(3-2*u);
      });
      draw(values as Pose);
      frame=requestAnimationFrame(move);
    }
    draw(from);
    frame=requestAnimationFrame(move);
    return ()=>cancelAnimationFrame(frame);
  },[level,reduce,y]);

  return <g data-mudra={level} strokeLinejoin="round" strokeLinecap="round">
    <Ink id={id}/>
    <use href="#ftw-lotus" clipPath={'url(#'+id+'-seated)'}/>
    <use href={'#'+id+'-knee'}/><use href={'#'+id+'-knee'} transform="scale(-1 1)"/>
    <g id={id+'-arm'} ref={arm}>
      <path d="M65 318 Q89 309 97 332 Q99 342 87 346 Q71 353 68 366Z" fill={'url(#'+id+'-cap)'}/>
      <g data-part="upper" transform={pose.upper}><Bicep id={id}/></g>
      <g data-part="lower" transform={pose.lower}><Forearm id={id}/></g>
      <g data-part="hand" transform={pose.hand}>
        <path data-digits="" d={pose.fingers} stroke="#e0c891" strokeWidth="7" fill="none"/>
        <path data-digits="" d={pose.fingers} stroke="#06353a" strokeWidth="5" fill="none"/>
        <path d={palm} fill={'url(#'+id+'-palm)'}/>
        <path d="M-9 4 C-10 -7 -16 -12 -13 -22" fill="none" stroke="#ebd095"/>
        <path data-pinch="" d={pose.pinch} fill={'url(#'+id+'-palm)'} stroke="#e0c891" strokeWidth="1.15"/>
        <path d={gem} transform="translate(0 -13) scale(.67)" fill="#fff2b2"/>
        <circle cy="-16" r="29" fill={'url(#'+id+'-light)'} opacity=".32"/>
        <g className="ascent-incense" fill="#fff7bf">
          <path d={gem} transform="translate(-8 -38) scale(.62)"/>
          <circle cx="3" cy="-62" r="2.4"/><circle cx="8" cy="-48" r="1.7"/>
        </g>
      </g>
      <g className="ascent-current" fill="none">
        <path data-flow="" d={pose.branch} pathLength="100" stroke="#ffda77" strokeWidth="9" strokeOpacity=".17" strokeDasharray="20 180"/>
        <path data-flow="" d={pose.branch} pathLength="100" stroke="#fff3ac" strokeWidth="2.4" strokeDasharray=".1 2 .1 2 .2 1.5 14.1 180"/>
      </g>
      <g className="ascent-current ascent-return" fill="none">
        <path d="M0 367 Q64 323 25 281 C43 245 76 134 0 130" pathLength="100" stroke="#ffedc5" strokeWidth="2.2" strokeDasharray=".1 2 .1 2 .2 1.5 14.1 180"/>
      </g>
      {active && <path key={level} className="ascent-echo" fill="none" stroke={color} strokeWidth="4" pathLength="100"
        strokeDasharray="27 100" d={'M'+pose.wx+' '+pose.wy+' Q257 '+((pose.wy+y)/2-60)+' 0 '+y}/>}
    </g>
    <use href={'#'+id+'-arm'} transform="scale(-1 1)"/>
  </g>;
}
