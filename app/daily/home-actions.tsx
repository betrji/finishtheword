'use client';

import {useEffect,useRef,useState} from 'react';
import {Clock3,LockKeyhole,Play,RotateCcw} from 'lucide-react';
import {dailyDate,type DailyRun} from '../../lib/daily';

export function dailyAction(run:DailyRun|null|undefined,date?:string,canRetry?:boolean){
  if(!run?.finished||run.date!==date)return 'start';
  return canRetry?'retry':'locked';
}
type Action=ReturnType<typeof dailyAction>;

// The game's date changes at noon in New York, including on both DST Sundays.
export function nextReset(date:string){
  const early=Date.parse(date+'T16:00:00Z')+86400000;
  return dailyDate(early)===date?early+3600000:early;
}
export function remainingTime(ms:number){
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(n=>String(n).padStart(2,'0')).join(':');
}

export function DailyReset({date,offset,refresh}:{date:string;offset:number;refresh:()=>void}){
  const reset=nextReset(date);
  const [remaining,setRemaining]=useState(()=>reset-Date.now()-offset);
  const requested=useRef(false);
  useEffect(()=>{
    let timeout:number;
    function update(){
      const ms=reset-Date.now()-offset;
      setRemaining(ms);
      if(ms<=0){
        if(!requested.current){requested.current=true;refresh()}
        return;
      }
      timeout=window.setTimeout(update,(ms%1000||1000)+5);
    }
    update();
    return()=>window.clearTimeout(timeout);
  },[reset,offset,refresh]);
  return <p id="daily-availability" className="daily-availability">
    <strong>Come back tomorrow!</strong>
    <span title="Daily Chain resets at noon Eastern"><Clock3 size={17} aria-hidden/>
      {remaining>0?<>Resets in <b role="timer">{remainingTime(remaining)}</b></>:'Refreshing…'}
    </span>
  </p>;
}

export function DailyAction({action,busy,begin}:{action:Action;busy:boolean;begin:()=>void}){
  const locked=action==='locked';
  const [reminder,setReminder]=useState(false);
  useEffect(()=>{
    if(!reminder)return;
    const timer=window.setTimeout(()=>setReminder(false),2300);
    return()=>clearTimeout(timer);
  },[reminder]);
  const Icon=locked?LockKeyhole:action==='retry'?RotateCcw:Play;
  return <button type="button" className="atlas-start" disabled={busy}
    aria-disabled={locked||undefined} aria-describedby={locked?'daily-availability':undefined}
    onClick={()=>locked?setReminder(true):begin()}>
    <Icon size={19} fill={action==='start'?'currentColor':'none'} aria-hidden/>
    <span aria-live="polite">{locked&&reminder?'Come back tomorrow!':action==='retry'?'Play again':'Play Daily Chain'}</span>
  </button>;
}
