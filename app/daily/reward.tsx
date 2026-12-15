'use client';

import {useState, type CSSProperties} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {chakras} from './chakras';
import Ascent from './ascent';
import {dailyNoteMs,dailyReleaseMs} from '../../lib/daily-cadence';
import {interactionSound} from '../../lib/sounds';

const total=chakras.length;
const rank=(count:number)=>Math.min(count,total);
const star='M0 -10 Q1 -1 7 0 Q1 1 0 10 Q-1 1 -7 0 Q-1 -1 0 -10Z';

export function dailyAchievement(count:number){
  if(count>total)return 'Into the galaxy!';
  if(count===total)return 'All 12 unlocked!';
  return count>0?chakras[count-1].name+' unlocked':'A fresh start';
}

// The same engraved petals and colour sequence appear in play and on the
// score sheet. Their silhouettes remain readable without colour or motion.
export function Seal({index}:{index:number}){
  const {petals,color}=chakras[index];
  return <svg className="award-seal" viewBox="-29 -29 58 58" aria-hidden="true">
    <circle r="27" stroke="#ffe5a2" strokeWidth="1" fill="#0a303d"/>
    <circle r="24" stroke="#f6c567" strokeDasharray="1 3.19" strokeWidth="2" fill="none"/>
    <g className="award-petals" fill={color} stroke="#fff2be" strokeWidth=".9">
      {Array.from({length:petals},(_,j)=><path key={j} transform={'rotate('+360*j/petals+')'} d="M0 -22 Q14 -9 0 -3 Q-14 -9 0 -22Z"/>)}
    </g>
    <circle r="11" fill="#082c39" stroke="#fff1bf" strokeWidth="1.25"/>
    <path d={star} fill="#ffedae"/>
  </svg>;
}

export function Unlock({count,review=false}:{count:number; review?:boolean}){
  if(!count)return null;
  const index=rank(count)-1;
  const beyond=count>total;
  return <div className="ascent-award" key={count} aria-hidden="true"
    style={{'--award':chakras[index].color} as CSSProperties}>
    <Seal index={index}/>
    <div>
      <span>{beyond?'Beyond the goal':review?'Chakra '+rank(count):'Chakra '+rank(count)+' unlocked'}</span>
      <strong>{beyond?'Galaxy +'+(count-total):chakras[index].name}</strong>
    </div>
  </div>;
}

export function AwardTrail({count}:{count:number}){
  const level=rank(count);
  return <div className="award-trail" role="img" aria-label={level+' of '+total+' chakras unlocked'}>
    {chakras.map(({color,name},i)=>
      <span key={name} data-earned={i<level} data-peak={level===i+1}
        style={{'--delay':dailyNoteMs(i,count)+'ms'} as CSSProperties}>
        {level===i+1?<Seal index={i}/>:<svg viewBox="-13 -13 26 26" aria-hidden="true">
          <circle r="10.3" stroke="currentColor" fill={i<level?color:'var(--atlas-surface)'} strokeWidth="1.5"/>
          {i<level&&<path d={star} fill="#0c2d35" transform="scale(.81)"/>}
        </svg>}
      </span>)}
  </div>;
}

// Revisit only the poses earned in this chain. Browsing never re-awards a
// point, changes the elapsed time, or changes the achievement being shared.
export function PoseGallery({count,sound}:{count:number;sound:boolean}){
  const end=rank(count);
  const [pose,setPose]=useState(end);
  const change=(step:number)=>{
    if(sound)interactionSound();
    setPose(value=>1+(value-1+end+step)%end);
  };
  return <section className="pose-gallery" aria-label="Your unlocked poses">
    <div aria-hidden="true" className="pose-flare" style={{animationDelay:dailyReleaseMs(count)+'ms'}}/>
    <div className="pose-frame"><Ascent count={pose===total?count:pose} active={false}/></div>
    <Unlock count={pose} review/>
    {end>1&&<>
      <button type="button" aria-label="Previous unlocked pose" onClick={()=>change(-1)}><ChevronLeft aria-hidden size={25}/></button>
      <button type="button" aria-label="Next unlocked pose" onClick={()=>change(1)}><ChevronRight aria-hidden size={25}/></button>
    </>}
  </section>;
}
