'use client';

import {memo, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import {CornerDownLeft} from 'lucide-react';
import {censorChat} from '../../lib/chat-filter';
import Tile from '../tile';

function allowsMotion(){
  const {motion,effects}=document.documentElement.dataset;
  return effects!=='low' && (motion==='full'||(motion!=='reduced'&&!matchMedia('(prefers-reduced-motion: reduce)').matches));
}

// No cloned input, focus changes or delays. The decorative letter flies from
// the word's last glyph to the next prompt, always outside the editable rack.
export const LetterHandoff=memo(function LetterHandoff({previous='',letter,animate}:{
  previous?:string;letter:string;animate:boolean
}){
  const landing=useRef<HTMLElement>(null),origin=useRef<HTMLElement>(null);
  const text=Array.from(censorChat(previous));
  const linked=previous.at(-1)?.toUpperCase()===letter.toUpperCase();
  useLayoutEffect(()=>{
    if(!animate||!linked||!allowsMotion())return;
    const source=origin.current,target=landing.current;
    if(!source||!target?.animate)return;
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
    const dx=(a.x+a.width/2)-(b.x+b.width/2),dy=(a.y+a.height/2)-(b.y+b.height/2);
    const flight=target.animate([
      {transform:'translate('+dx+'px,'+dy+'px) scale(.62)',opacity:.2},
      {transform:'translate('+(dx*.41)+'px,'+(dy-16)+'px) scale(1.12)',opacity:1,offset:.53},
      {transform:'translate(0,0) scale(1)',opacity:0}
    ],{duration:265,delay:64,easing:'cubic-bezier(.2,.63,.35,1)'});
    return ()=>flight.cancel();
  },[letter,previous,linked,animate]);

  return <div id="daily-prompt" role="status" aria-atomic="true" className="atlas-prompt" data-linked={!!previous&&linked&&animate}>
    {text.length>0&&<><b aria-label={text.join('')}>
       {text.map((glyph,i)=><i key={i} aria-hidden ref={i===text.length-1?origin:null}
         style={{'--relay-delay':Math.round(88*i/text.length)+'ms'} as CSSProperties}>{glyph}</i>)}
    </b> → </>}
    <span>Start with</span>
    <strong>{letter.toUpperCase()}<i ref={landing} aria-hidden className="letter-flight">{letter.toUpperCase()}</i></strong>
  </div>;
});

type EntryProps={
  inputRef:RefObject<HTMLInputElement|null>;
  id:string; label:string; letter:string; value:string; disabled:boolean;
  onChange:(value:string)=>void; onLink:()=>void;
  message?:string; staging?:boolean; checking?:boolean; submitLabel?:string;
  children?:ReactNode;
};

// Retain native text entry, composition, selection and keyboard submission.
// Only the decorative rack is windowed, never the actual word or its score.
export function FloatingEntry({inputRef,id,label,letter,value,disabled,onChange,onLink,message,staging,checking,submitLabel='Link word',children}:EntryProps){
  const [selection,setSelection]=useState([0,0]);
  const visible=censorChat(value);
  const length=visible.length;
  const caret=Math.min(selection[1],length);
  const [capacity,setCapacity]=useState(18);
  useLayoutEffect(()=>{
    // Keep letters readable in a narrow browser, including with the keyboard up.
    const resize=()=>setCapacity(Math.max(9,Math.min(18,Math.floor((window.innerWidth-105)/21))));
    resize();
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[]);
  const start=Math.max(0, Math.min(length-capacity,caret-capacity+2));
  const shown=visible.slice(start,start+capacity);
  function select(input:HTMLInputElement){
    const a=input.selectionStart??length,b=input.selectionEnd??length;
    setSelection(old=>old[0]===a&&old[1]===b?old:[a,b]);
  }
  const composing=useRef(false);
  const pointer=useRef<{x:number;y:number}|null>(null);
  const fitted=Math.max(5,shown.length+1+Number(start>0));
  return <form className="sky-entry" autoComplete="off" onSubmit={e=>{e.preventDefault();if(!staging&&!disabled&&!composing.current&&value.trim())onLink()}}>
    <label htmlFor={id} className="sr-only">{label}</label>
    <div className="sky-tap" data-empty={!length}>
      <input ref={inputRef} id={id} aria-invalid={!!message} aria-describedby={(id==='daily-word'?'daily-prompt ':'')+id+'-hint'} type="text" enterKeyHint="go" autoComplete="off"
        autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={id==='daily-word'?60:24} value={value}
        onPointerDown={e=>{pointer.current={x:e.clientX,y:e.clientY}}}
        onClick={e=>{
          const down=pointer.current;
          pointer.current=null;
          if(!down||e.detail!==1||composing.current||Math.hypot(down.x-e.clientX,down.y-e.clientY)>8)return;
          const field=e.currentTarget;
          const tiles=field.parentElement?.querySelectorAll<HTMLElement>('.sky-slot');
          if(!tiles?.length)return;
          let index=start;
          for(const tile of tiles){
            const bounds=tile.getBoundingClientRect();
            if(down.x<=bounds.left+bounds.width/2)break;
            index++;
          }
          field.setSelectionRange(Math.min(index,length),Math.min(index,length));
          select(field);
        }}
        onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}}
        onChange={e=>{if(!staging){select(e.currentTarget);onChange(e.target.value)}}} onSelect={e=>select(e.currentTarget)}
        onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||composing.current))e.preventDefault()}}/>
      <div className="sky-tiles" aria-hidden style={{'--chars':fitted} as CSSProperties}>
        {start>0&&<span>…</span>}
        {Array.from(shown).map((glyph,i)=>{
            const j=i+start;
            return <span key={j+glyph} className="sky-slot" data-selected={j>=selection[0]&&j<selection[1]}
              data-caret={caret===j&&selection[0]===selection[1]} data-error={j===0&&glyph.toLowerCase()!==letter.toLowerCase()}>
              <Tile letter={glyph}/>
            </span>
          })}
        {start+shown.length<length?<span>…</span>:<span key={length} className="sky-cursor" data-active={caret===length}/>}
      </div>
    </div>
    <button className="sky-send" type="submit" title={submitLabel} aria-label={submitLabel} disabled={staging||disabled||!value.trim()}><CornerDownLeft aria-hidden size={23}/></button>
    <div className="sky-instruction" role="status" id={id+'-hint'}>{message||(checking?'Checking…':children)}</div>
  </form>
}
