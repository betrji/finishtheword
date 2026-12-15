'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {stopDailyMusic, syncDailyMusic} from '../../lib/sounds';

type TimerProps = {
  deadline: number;
  duration: number;
  offset: number;
  words: number;
  hearts: number;
  sound: boolean;
  music: boolean;
  cue: number;
  onExpire: () => void;
};

// Both the lead-in and the clock use server time. The dial travels in the
// last half second of the countdown, reserving no extra time before typing.
export default function DailyTimer({deadline,duration,offset,words,hearts,sound,music,cue,onExpire}:TimerProps) {
  const [now,setNow]=useState(Date.now);
  const face=useRef<HTMLDivElement>(null);
  const expired=useRef(0), callback=useRef(onExpire);
  callback.current=onExpire;
  const start=deadline-duration;

  useLayoutEffect(()=>{
    const node=face.current,sky=node?.closest('.atlas-poster')?.querySelector('.atlas-sky');
    if(!node?.animate||!sky)return;
    const {motion,effects}=document.documentElement.dataset;
    const lead=start-Date.now()-offset;
    if(lead<620||effects==='low'||motion==='reduced'||(motion!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
    const rect=node.getBoundingClientRect(), space=sky.getBoundingClientRect();
    const zoom=Math.min(2.3,Math.max(1.35,space.height*.72/rect.width),window.innerWidth*.62/rect.width);
    const wide=space.right<=rect.left+1;
    // Move up into the sky on narrow screens. On desktop the large dial
    // opens between the figure and the controls before settling by the word.
    const dx=wide?Math.max(-rect.left*.3,window.innerWidth/2-rect.left-rect.width/2):0;
    const dy=wide?Math.min(space.height*.16,100):Math.min(0,space.top+space.height*.56-rect.top-rect.height/2);

    const float='translate('+dx+'px,'+dy+'px) scale('+zoom+')';
    const dock=node.animate([
      {transform:float,offset:0},
      {transform:float,offset:1-560/lead,easing:'cubic-bezier(.22,.72,.2,1)'},
      {transform:'translateY(-2px) scale(.98)',offset:1-85/lead},
      {transform:'none'}
    ],{duration:lead,fill:'backwards'});
    const viewport=window.visualViewport;
    const height=viewport?.height??window.innerHeight;
    // A scrollbar disappearing on replay shouldn't cancel the approach.
    const resize=()=>{if(viewport&&Math.abs(viewport.height-height)>32)dock.cancel()};
    viewport?.addEventListener('resize',resize);
    return ()=>{dock.cancel();viewport?.removeEventListener('resize',resize)};
  },[start,offset]);

  useEffect(()=>{
    function tick() {
      const current=Date.now();
      const remaining=Math.max(0,deadline-current-offset);
      setNow(current);
      if(current+offset<start)return;
      syncDailyMusic(start,current+offset-start,remaining,words,hearts,music,sound);
      if(!remaining&&expired.current!==deadline){
        expired.current=deadline;
        callback.current();
      }
    }
    tick();
    const timer=setInterval(tick,100);
    document.addEventListener('visibilitychange',tick);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',tick);
    };
  },[start,deadline,offset,words,hearts,music,sound]);
  useEffect(()=>stopDailyMusic,[]);

  const ms=Math.max(0,Math.min(duration,deadline-now-offset));
  const lead=start-now-offset;
  const ready=lead>560;
  const seconds=Math.ceil(ms/100)/10;
  const phase=seconds<=3?'final':seconds<=5?'urgent':seconds<=10?'closing':'open';
  const count=ready?(cue>0?cue:Math.ceil(lead/1000)):0;
  const fraction=ms/duration;
  return <div ref={face} className="star-clock daily-time-track" data-phase={phase} data-ready={ready}
    role="progressbar" aria-label="Time remaining" aria-valuemin={0} aria-valuemax={duration/1000}
    aria-valuenow={seconds} aria-valuetext={seconds.toFixed(1)+' seconds'}>
    <svg viewBox="0 0 112 112" aria-hidden="true">
      <circle className="clock-gold" cx="56" cy="56" r="54" fill="none" strokeWidth="1" opacity=".65"/>
      <circle cx="56" cy="56" r="49" stroke="currentColor" opacity=".22" fill="none" strokeWidth="5"/>
      <circle className="star-arc" cx="56" cy="56" r="49" fill="none" pathLength="1" strokeWidth="5" strokeLinecap="round"
        strokeDasharray="1" strokeDashoffset={1-fraction} transform="rotate(-90 56 56)"/>
      <circle className="clock-gold" cx="56" cy="56" r="42" fill="none" pathLength="60" strokeDasharray=".19 .81" strokeWidth="3" opacity=".72"/>
      <circle className="clock-hand" cx="56" cy="7" r="3.2" fill="#fff9da" style={{transform:'rotate('+fraction*360+'deg)'}}/>
      {lead<=0&&<circle key={Math.ceil(ms/1000)} className="clock-tick" cx="56" cy="56" r="54" fill="none" strokeWidth="2"/>}
    </svg>
    <b key={count}>{count||seconds.toFixed(1)}</b>
    <small>{ready?'GET READY':'SEC'}</small>
  </div>;
}
