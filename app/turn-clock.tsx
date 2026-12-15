'use client';
import {memo,useEffect,useRef,useState} from 'react';
import {timeWarningSound} from '../lib/sounds';
import type {ReconnectPause} from '../lib/game';

type ClockProps = {
  deadline:number;
  duration:number;
  offset:number;
  sound:boolean;
  bomb?:boolean;
  reconnect?:ReconnectPause;
};

// Both the disappearing arc and the travelling ember use the same turn
// fraction. A paused reconnect freezes both without an independent CSS clock.
function FuseDial({fraction}:{fraction:number}) {
  const spent=1-fraction;
  const fuseX=38*spent**2+72*spent*fraction+62*fraction**2;
  const fuseY=30*spent**2+8*spent*fraction+8*fraction**2;
  return <>
    <svg className="animated-fuse" viewBox="0 0 64 32" aria-hidden="true">
      <path className="fuse-spent" d="M38 30 Q36 4 62 8"/>
      <path className="fuse-rope" d="M38 30 Q36 4 62 8" pathLength="1" strokeDasharray={`${fraction} 1`}/>
      {fraction>0&&<g className="fuse-tip" style={{transform:`translate(${fuseX}px,${fuseY}px)`}}>
        <circle className="fuse-glow" r="7"/>
        <circle className="fuse-flame" r="3"/>
        <circle className="fuse-ember" r="1.5"/>
        <circle className="fuse-ember ember-two" r="1"/>
        <circle className="fuse-ember ember-three" r="1"/>
      </g>}
    </svg>
    <svg className="fuse-dial" viewBox="0 0 112 112" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="56" cy="56" r="54" strokeWidth="1" opacity=".65"/>
      <circle cx="56" cy="56" r="49" strokeWidth="5" opacity=".17"/>
      <circle className="fuse-arc" cx="56" cy="56" r="49" pathLength="1" strokeWidth="5" strokeLinecap="round"
        strokeDasharray="1" strokeDashoffset={spent} transform="rotate(-90 56 56)" opacity={fraction>0?1:0}/>
      <circle cx="56" cy="56" r="42" pathLength="60" strokeDasharray=".19 .81" strokeWidth="3" opacity=".72"/>
      <circle cx="56" cy="56" r="41" pathLength="12" strokeDasharray=".054 .946" strokeWidth="5" opacity=".9"/>
      <path d="M56 18Q57 24 61 25Q57 26 56 32Q55 26 51 25Q55 24 56 18Z M50 86H62L56 88Z" fill="currentColor" stroke="none"/>
      {fraction>0&&<circle className="fuse-hand" cx="56" cy="7" r="3.2" stroke="none" fill="#fff9da"
        style={{transform:'rotate('+fraction*360+'deg)'}}/>}
    </svg>
  </>;
}

const TurnClock=memo(function TurnClock({deadline,duration,offset,sound,bomb=true,reconnect}:ClockProps) {
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),100);
    return()=>clearInterval(timer);
  },[deadline]);
  const remaining=reconnect&&now+offset<reconnect.until?reconnect.remaining:deadline-now-offset;
  const seconds=Math.max(0,Math.min(duration,remaining)/1000);
  const fraction=duration>0?seconds/(duration/1000):0;
  const warned=useRef(0);
  useEffect(()=>{
    if(seconds>0&&seconds<=3&&warned.current!==deadline){
      warned.current=deadline;
      if(sound)timeWarningSound();
    }
  },[seconds,deadline,sound]);
  return <div className={'clock-display '+(bomb?'bomb-timer ':'')+(seconds<4?'clock-warning bomb-danger':'')}
    role="progressbar" aria-label="Time remaining" aria-live="off" aria-valuemin={0} aria-valuemax={duration/1000}
    aria-valuenow={Number(seconds.toFixed(1))} aria-valuetext={`${seconds.toFixed(1)} seconds remaining`}>
    {bomb?<>
      <FuseDial fraction={fraction}/>
      <div className="bomb-body"><span>{seconds.toFixed(1)}<small>s</small></span></div>
    </>:<>
      <div className="clock-digits">{seconds.toFixed(1)}<small>sec</small></div>
      <div className="clock-bar" aria-hidden="true"><i style={{transform:`scaleX(${fraction})`}}/></div>
    </>}
  </div>;
});
export default TurnClock;
