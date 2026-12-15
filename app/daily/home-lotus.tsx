'use client';

import {useEffect,useId,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
import {chakraChime,unlockAudio} from '../../lib/sounds';
import Ascent from './ascent';
import {chakras} from './chakras';
import {Seal} from './reward';

// Symbolic meanings in the order of the game's ascent.
export const meanings = {
  'Earth Star': ['Grounding', 'The point beneath your feet. Feel the weight of your body and the earth holding you up.'],
  Root: ['Safety & belonging', 'The roots you put down in a place, a routine, or a person who feels like home.'],
  Sacral: ['Creativity & feeling', 'The impulse to make something, follow a feeling, or play just for the joy of it.'],
  'Solar Plexus': ['Confidence & will', 'The courage to make a choice and trust yourself to take the next step.'],
  Heart: ['Love & compassion', 'The space you make for someone else’s feelings, and the kindness you offer yourself.'],
  Throat: ['Honest expression', 'The freedom to say what you mean and the patience to listen for an answer.'],
  'Third Eye': ['Intuition & insight', 'The quiet moment when you sense a pattern before you can put it into words.'],
  Crown: ['Spiritual connection', 'The stillness of feeling part of something larger than yourself.'],
  'Soul Star': ['Purpose', 'The thread connecting what you care about, the choices you make, and who you’re becoming.'],
  Universal: ['Shared humanity', 'The feeling of recognition when a stranger puts your own experience into words.'],
  Galactic: ['Perspective & wonder', 'The shift in perspective when you look up at the stars and imagine the scale of it all.'],
  'Divine Gateway': ['Unity', 'At the top of the chain, the twelve lights become one. A symbol of being fully present and connected.'],
} satisfies Record<typeof chakras[number]['name'], [string,string]>;

const total=chakras.length;
const wrap=(i:number)=>(i+total)%total;

// Mirror the SVG's xMidYMid meet fit. Adjacent targets meet halfway, even
// where the points above the crown are close together on a small screen.
export function targetBounds(i:number) {
  const {y}=chakras[i];
  const top=(y+(chakras[i+1]?.y ?? 0))/2;
  const bottom=(y+(chakras[i-1]?.y ?? 690))/2;
  return {top,bottom};
}

export default function HomeLotus({sound}:{sound:boolean}){
  const holder=useRef<HTMLDivElement>(null);
  const buttons=useRef<(HTMLButtonElement|null)[]>([]);
  const note=useId(),hint=useId();
  const [cursor,setCursor]=useState(4);
  const [hover,setHover]=useState<number|null>(null);
  const [focus,setFocus]=useState<number|null>(null);
  const [selected,setSelected]=useState<number|null>(null);
  const [visited,setVisited]=useState(false);
  const highlight=hover ?? focus;
  const point=selected===null ? null : chakras[selected];

  function explore(i:number) {
    setSelected(i);
    setCursor(i);
    setVisited(true);
    if(sound){unlockAudio();chakraChime(i)}
  }
  function dismiss(){
    setSelected(null);
    buttons.current[cursor]?.focus({preventScroll:true});
  }

  useEffect(()=>{
    if(selected===null)return;
    const trigger=buttons.current[selected];
    function outside(event:Event){
      // On phones the explanation takes up space. Let a tap on Play reach
      // its target before removing that space and moving the controls.
      if(event.type==='focusin' && !(event.target as Element).matches(':focus-visible'))return;
      if(!holder.current?.contains(event.target as Node))setSelected(null);
    }
    function escape(event:globalThis.KeyboardEvent){
      if(event.key==='Escape'){
        setSelected(null);
        trigger?.focus({preventScroll:true});
      }
    }
    document.addEventListener('click',outside,true);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('click',outside,true);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[selected]);

  function navigate(event:KeyboardEvent){
    const moves:Record<string,number>={
      ArrowUp:wrap(cursor+1),ArrowRight:wrap(cursor+1),ArrowDown:wrap(cursor-1),ArrowLeft:wrap(cursor-1),
      Home:0,End:total-1,
    };
    const next=moves[event.key];
    if(next===undefined||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    setHover(null);
    setCursor(next);
    buttons.current[next]?.focus({preventScroll:true});
    if(selected!==null && next!==selected)explore(next);
  }

  return <div className="lotus-home" ref={holder} data-open={!!point} onKeyDown={navigate}>
    <Ascent count={0} active={false} preview={selected===null ? (visited?0:undefined) : selected+1}
      highlight={highlight===null ? undefined : highlight+1}/>
    <span className="sr-only" id={hint}>Use the arrow keys to explore all 12 chakras. Press Enter for a meaning and Escape to close.</span>
    <div className="lotus-axis" role="toolbar" aria-label="Explore the chakras" aria-orientation="vertical" aria-describedby={hint}>
      {chakras.map(({name,color,y},i)=>{
        const {top,bottom}=targetBounds(i);
        return <button key={name} type="button" ref={el=>{buttons.current[i]=el}}
          className="lotus-point" tabIndex={cursor===i?0:-1}
          style={{top:top/690*100+'%',height:(bottom-top)/690*100+'%',
            '--center':(y-top)/(bottom-top)*100+'%','--tone':color} as CSSProperties}
          aria-label={name+' chakra'} aria-expanded={selected===i}
          aria-controls={selected===i?note:undefined} aria-describedby={selected===i?note+'-text':undefined}
          onPointerEnter={e=>{if(e.pointerType!=='touch')setHover(i)}}
          onPointerLeave={()=>setHover(null)}
          onFocus={e=>{setCursor(i);if(e.currentTarget.matches(':focus-visible'))setFocus(i)}}
          onBlur={()=>setFocus(null)}
          onClick={()=>selected===i?setSelected(null):explore(i)}>
          {highlight===i && selected!==i && <span aria-hidden="true" className="lotus-label">{name}</span>}
        </button>;
      })}
    </div>
    {point && selected!==null && <section id={note} className="lotus-note" aria-label="Chakra meaning"
      style={{'--tone':point.color} as CSSProperties}>
      <button className="lotus-close" type="button" aria-label="Close chakra meaning" onClick={dismiss}><X size={18}/></button>
      <div id={note+'-text'} aria-live="polite" aria-atomic="true">
        <div key={point.name} className="lotus-reading">
          <div className="lotus-title">
            <Seal index={selected}/>
            <div><span>Chakra {String(selected+1).padStart(2,'0')} / {total}</span>
              <h2>{point.name}</h2></div>
          </div>
          <strong>{meanings[point.name][0]}</strong>
          <p>{meanings[point.name][1]}</p>
        </div>
      </div>
      <div className="lotus-steps">
        <button type="button" aria-label="Previous chakra" onClick={()=>explore(wrap(selected-1))}><ChevronLeft size={17}/>Previous</button>
        <span aria-hidden="true"/>
        <button type="button" aria-label="Next chakra" onClick={()=>explore(wrap(selected+1))}>Next<ChevronRight size={17}/></button>
      </div>
    </section>}
  </div>;
}
