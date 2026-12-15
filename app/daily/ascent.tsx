'use client';

import {memo, useEffect, useId, useLayoutEffect, useRef, type CSSProperties} from 'react';
import {breathPeriodMs, getBeatPhase} from '../../lib/sounds';

import Mudra from './mudra';
import Flame from './flame';
import {heart, chakras} from './chakras';

const last = chakras.length;
const star = 'M0 -13 Q1 -1 9 0 Q1 1 0 13 Q-1 1 -9 0 Q-1 -1 0 -13Z';

function polar(angle:number, radius:number) {
  return [Math.sin(angle) * radius, -Math.cos(angle) * radius].map(n=>n.toFixed(2)).join(' ');
}

// Etched marks are batched into paths so the game only animates a few layers.
const rays = Array.from({length:144}, (_,i)=>{
  const angle = Math.PI * i / 72;
  const length = (i % 3 === 0 ? 216 : 180) + Math.cos(angle * 12) * 12;
  return `M${polar(angle - 0.013, 54)} L${polar(angle, length)} L${polar(angle + 0.013, 54)}Z`;
}).join(' ');
const scaleMarks = Array.from({length:180}, (_,i)=>{
  const angle = Math.PI * i / 90;
  return `M${polar(angle, i % 5 ? 246 : 240)} L${polar(angle, 250)}`;
}).join(' ');

function flower(petals:number) {
  const arc = Math.PI / petals;
  return Array.from({length:petals}, (_,i)=>{
    const angle = i * 2 * arc;
    return `M${polar(angle-arc,9)} Q${polar(angle-arc,14)} ${polar(angle,17)}
      Q${polar(angle+arc,14)} ${polar(angle+arc,9)} Z`;
  }).join(' ');
}
const blossoms = chakras.map(chakra=>flower(chakra.petals));

const SolarDial = memo(function SolarDial() {
  return <g transform="translate(0 291)" fill="none" stroke="#fff1bb">
    <path d={rays} className="ascent-rays" stroke="none" fill="#fff3cc" opacity=".39"/>
    <circle r="181" opacity=".52"/>
    <circle r="234" opacity=".77" strokeWidth="1.6"/>
    <path d={scaleMarks} opacity=".68" strokeWidth="1.6"/>
    <circle r="254" opacity=".94" strokeWidth="1.3"/>
    <circle r="270" opacity=".66" strokeDasharray="1 8" strokeLinecap="round" strokeWidth="2"/>
    <g className="ascent-zodiac">
    {Array.from({length:12}, (_,i)=>
      <g key={i} transform={`rotate(${15+i*30})`}>
        <path d="M-61 -226 Q-28 -230 0 -265 Q28 -230 61 -226 Q20 -228 0 -216 Q-20 -228 -61 -226Z" opacity=".57"/>
        <path d={star} fill="#fff9d9" transform="translate(0 -254)" stroke="none"/>
      </g>
    )}
    </g>
    <g className="ascent-constellation" stroke="none" fill="#fff9d9">
      <circle r="292" fill="none"/>
      {[0,120,240].map(a=><g key={a} transform={`rotate(${a})`}>
        <path d="M0 -272 A272 272 0 0 0 -151 -226 A268 268 0 0 1 0 -268Z" opacity=".82"/>
        <path d={star} transform="translate(0 -270) scale(1.2)"/>
        <circle cx="-23" cy="-269" r="3.6"/>
        <circle cx="-38" cy="-267" r="2.2"/>
      </g>)}
    </g>
  </g>;
});

// The same orbit is painted on both sides of the figure. Each half shares
// the same clock and path length so the comet disappears behind the body,
// then emerges in front of the opposite hand with its tail still in view.
const Orbit = memo(function Orbit({near}:{near:boolean}) {
  const arc = near ? 'M252 0 A252 62 0 0 1 -252 0' : 'M-252 0 A252 62 0 0 1 252 0';
  return <g transform="translate(0 408) rotate(-16)" fill="none" strokeLinecap="round">
    <path d={arc} stroke="#ffe694" strokeWidth="1.3" opacity={near ? .56 : .87}/>
    <g className={near?'ascent-orbit ascent-near':'ascent-orbit'}>
      <path d={arc} pathLength="50" stroke="#ffdf81" strokeWidth="5" opacity=".45" strokeDasharray="15 85"/>
      <path d={arc} pathLength="50" stroke="#fffbdb" strokeWidth="2.5" strokeDasharray=".1 2 .1 2 .1 1.4 .1 1.3 .1 1 6.8 85"/>
      <path d={arc} pathLength="50" stroke="#ffd267" strokeWidth="20" opacity=".24" strokeDasharray="0 14.6 .4 85"/>
      <path d={arc} pathLength="50" stroke="#fffde8" strokeWidth="9" strokeDasharray="0 14.6 .4 85"/>
    </g>
  </g>;
});

// Trace the stems from each palm through the etched upper arm. An inhalation
// gathers light at the heart. The next current carries it beyond the crown.
const branch = 'M208 503 Q202 525 179 512 C156 493 154 483 138 474 C109 455 98 434 98 408 C96 353 87 348 68 332 C52 324 50 359 0 366';
const crest = 'M0 367 Q64 323 25 281 C43 245 76 134 0 130';
const HandLight = memo(function HandLight({id}:{id:string}) {
  return <g fill="none" strokeLinecap="round">
    {[1,-1].map(side=><g key={side} transform={`scale(${side} 1)`}>
      <g className="ascent-current">
        <path d={branch} pathLength="100" stroke="#ffda77" strokeWidth="10" strokeOpacity=".17" strokeDasharray="20 180"/>
        <path d={branch} pathLength="100" stroke="#fff3ac" strokeWidth="2.4" strokeDasharray=".1 2 .1 2 .2 1.5 14.1 180"/>
        <path d={branch} pathLength="100" stroke="#fffbe0" strokeWidth="6" strokeDasharray="0 19 1 180"/>
      </g>
      <g className="ascent-current ascent-return">
        <path d={crest} pathLength="100" stroke="#ffd87c" strokeWidth="8" strokeOpacity=".16" strokeDasharray="22 178"/>
        <path d={crest} pathLength="100" stroke="#fffbc9" strokeWidth="2.2" strokeDasharray=".1 2 .1 2 .2 1.5 14.1 180"/>
      </g>
      <g transform="translate(209 505)">
        <circle r="22" fill={`url(#${id}-light)`} opacity=".72"/>
        <path d={star} transform="scale(.74)" fill="#fffaad"/>
        <g className="ascent-incense" fill="#fff7bf">
          <path d={star} transform="translate(-8 -18) scale(.52)"/>
          <circle cx="3" cy="-32" r="2.4"/><circle cx="8" cy="-8" r="1.7"/>
        </g>
        <g className="ascent-incense ascent-second" fill="#ffdd8a">
          <circle cy="-14" r="3"/><circle cx="-4" cy="-4" r="1.7"/>
          <path d={star} transform="translate(5 -34) scale(.48)"/>
        </g>
      </g>
    </g>)}
  </g>;
});

function reducedMotion() {
  const {motion, effects} = document.documentElement.dataset;
  return effects === 'low' || motion === 'reduced' || (motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// A quadratic through each pair of points. Trim the final arc exactly at its
// moving head, keeping even fast submissions on one continuous gold thread.
function serpentAt(progress:number) {
  let y = 655, x = 0;
  let path = `M0 ${y}`;
  for (let i = 0; i < progress; i++) {
    const target = chakras[i].y;
    const width = (i % 2 ? 1 : -1) * (i > 7 ? 23 : 34);
    const t = Math.min(1,progress-i);
    x = 4 * width * t * (1-t);
    path += ` Q${2*width*t} ${y+(target-y)*t/2} ${x} ${y+(target-y)*t}`;
    y += (target-y)*t;
  }
  return {path, head:`translate(${x} ${y})`};
}

function Serpent({level,id}:{level:number,id:string}) {
  const body = useRef<SVGPathElement>(null);
  const head = useRef<SVGGElement>(null);
  const target = level > 0 && level < last ? level + .5 : level;
  const position = useRef(target);
  const resting = serpentAt(target);
  useLayoutEffect(()=>{
    const start = position.current;
    function draw(value:number) {
      position.current = value;
      const pose = serpentAt(value);
      body.current?.setAttribute('d',pose.path);
      head.current?.setAttribute('transform',pose.head);
    }
    if (target <= start || target-start > 1.5 || reducedMotion()) {
      draw(target);
      return;
    }
    const started = performance.now();
    let frame = 0;
    function advance(now:number) {
      const t = Math.max(0,Math.min(1,(now-started)/440));
      draw(start + (target-start)*t*t*(3-2*t));
      if (t<1) frame = requestAnimationFrame(advance);
    }
    draw(start);
    frame = requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[target]);

  return <g strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={level>0 ? 1 : 0}>
    <defs><path ref={body} id={id} d={resting.path}/></defs>
    <use href={`#${id}`} stroke="#623317" strokeWidth="8"/>
    <use href={`#${id}`} stroke="#f2a63f" strokeWidth="6"/>
    <use href={`#${id}`} stroke="#fff1a6" strokeWidth="3"/>
    <g ref={head} transform={resting.head}>
      <path d="M0 8 C-2 2 -11 -1 -6 -9 Q0 -16 6 -9 C11 -1 2 2 0 8Z"
        stroke="#633617" strokeWidth="1.3" fill="#ffcd56"/>
      <path d="M-3 -6 L0 -3 L3 -6" stroke="#774220" strokeWidth="1.8"/>
    </g>
  </g>;
}

// Keep one source image mounted while the menu, game and results exchange
// their SVGs. A pose change should only move limbs, never reload the torso.
export function LotusArt() {
  return <svg aria-hidden="true" focusable="false" width="0" height="0" style={{position:'absolute'}}>
    <defs><image id="ftw-lotus" href="/lotus.webp" x="-227" y="170" width="454" height="454"/></defs>
  </svg>;
}

type AscentProps = {
  count:number;
  active:boolean;
  // Home previews move the hands and light a single jewel, never the score.
  preview?:number;
  highlight?:number;
};
export default memo(function Ascent({count,active,preview,highlight}:AscentProps) {
  const id = useId();
  const figure = useRef<SVGGElement>(null);
  const level = Math.min(count,last);
  const light = level / last;
  const current = chakras[level-1];

  useEffect(()=>{
    if (!figure.current?.getAnimations) return;
    // Synchronize the two halves of each current without rerendering on beats.
    function align() {
      if (document.hidden || reducedMotion()) return;
      const phase = (getBeatPhase() % 8) * breathPeriodMs / 8;
      for (const flow of figure.current?.querySelectorAll('.ascent-current') ?? []) {
        for (const animation of flow.getAnimations()) animation.currentTime = phase;
      }
    }
    const frame = requestAnimationFrame(align);
    document.addEventListener('visibilitychange',align);
    return ()=>{
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',align);
    };
  },[active]);

  return <div className="daily-ascent" data-transcendent={count>last}
    style={{'--breath':breathPeriodMs+'ms'} as CSSProperties}>
    <svg className="ascent-art" viewBox="-294 0 588 690" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id+'-sun'}>
          <stop stopColor="#fffbe0"/>
          <stop offset=".42" stopColor="#ffda65" stopOpacity=".8"/>
          <stop offset=".74" stopColor="#ffc259" stopOpacity=".43"/>
          <stop offset="1" stopColor="#ffbd67" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id={id+'-shadow'}>
          <stop stopColor="#103b2c" stopOpacity=".77"/>
          <stop offset="1" stopColor="#103b2c" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id={id+'-light'}>
          <stop stopColor="#ffffee"/>
          <stop offset=".35" stopColor="#fffcbe" stopOpacity=".68"/>
          <stop offset="1" stopColor="#fff4a7" stopOpacity="0"/>
        </radialGradient>
      </defs>

      <ellipse cx="0" cy="613" rx="238" ry="42" fill={`url(#${id}-shadow)`}/>
      <g stroke="#fff1b1" strokeWidth="1.5" fill="none" opacity=".8">
        <ellipse cy="602" rx="236" ry="35"/>
        <ellipse cy="602" rx="256" ry="40" strokeDasharray="1 8" strokeLinecap="round"/>
        <ellipse className="ascent-wake" cy="602" rx="246" ry="43"/>
        <ellipse className="ascent-wake ascent-second" cy="602" rx="246" ry="43"/>
      </g>
      <g className="ascent-lift">
        <g ref={figure}>
          <g className="ascent-aura" style={{transform:`scale(${.82 + light*.45})`, opacity:.67 + light*.33}}>
            <circle cy="287" r="258" fill={`url(#${id}-sun)`}/>
          </g>
          <SolarDial/>
          <Orbit near={false}/>
          <g className="ascent-fire" style={{opacity:level>0?1:0}}>
            {level>0 && <Flame id={id} level={level} reduce={reducedMotion}/>}
          </g>
          {current ? <Mudra id={id} level={level} active={active} reduce={reducedMotion}/> : <>
            <g className="ascent-rest">
              <use href="#ftw-lotus" opacity=".92"/>
              <HandLight id={id}/>
            </g>
            {preview!==undefined && <g className="ascent-gesture">
              <Mudra id={id} level={preview} active={preview>0} reduce={reducedMotion}/>
            </g>}
          </>}
          <Orbit near/>
          <path d={serpentAt(last).path} fill="none" stroke="#fff0a5" strokeWidth="2" opacity=".8"/>
          <Serpent id={id+'-serpent'} level={level}/>
          {chakras.map(({name,color,y},i)=>
            <g key={name} transform={`translate(0 ${y})`} className="ascent-point" data-lit={i<level} data-current={i===level-1}
              data-highlight={highlight===i+1||undefined} data-chosen={preview===i+1||undefined}>
              {preview===i+1 && <g className="lotus-bloom" fill="none">
                <circle className="ascent-ripple" stroke={color} strokeWidth="2" r="22"/>
                <path d={blossoms[i]} className="ascent-burst" stroke="#fff7c3" strokeWidth="1.4"/>
              </g>}
              <circle r="47" fill={`url(#${id}-light)`} className="ascent-radiance"/>
              <g className="ascent-jewel" stroke="#fff6c7">
                <path d={blossoms[i]} fill={color} strokeWidth="1"/>
                <circle r="10" fill={color} strokeWidth="1.7"/>
                <path d={star} transform="scale(.6)" stroke="none" fill="#fffce7"/>
              </g>
            </g>
          )}
          {active && current &&
            <g key={count} transform={`translate(0 ${count>last ? heart.y : current.y})`}>
              <circle className="ascent-ripple" r="23" stroke="#fff8c8" fill="none" strokeWidth="1.4"/>
              <path className="ascent-burst" d={blossoms[level-1]} stroke={current.color} strokeWidth="1.6" fill="none"/>
              {Array.from({length:6}, (_,index)=>
                <g key={index} transform={`rotate(${index*60+count*17})`}>
                  <path className="ascent-spark" d={star} fill="#fff8d6" style={{animationDelay:`${(index%2)*75}ms`}}/>
                </g>
              )}
            </g>
          }
        </g>
      </g>
    </svg>
    {current && <span className="ascent-name" role="status">{current.name}</span>}
  </div>;
});
