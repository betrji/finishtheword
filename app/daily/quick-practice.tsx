'use client';

import {useState,useRef} from 'react';
import {acceptedSound,unlockAudio,typingSound} from '../../lib/sounds';

import {FloatingEntry} from './letter-handoff';
import {timeBonusSeconds} from '../../lib/daily';

export default function QuickPractice({sound,busy,onPlay,onSkip,onProgress}:{
  onProgress:(count:number)=>void;sound:boolean;busy:boolean;onPlay:()=>void;onSkip:()=>void;
}) {
  const [words,setWords]=useState<string[]>([]);
  const [draft,setDraft]=useState('');
  const [hint,setHint]=useState('');
  const field=useRef<HTMLInputElement>(null);
  const letter=words.length?'E':'T';
  const example=words.length?'EVERGREEN':'TURTLE';
  const won=words.length===2;

  function submit(raw:string) {
    const word=raw.trim().toUpperCase();
    if(word!==example){
      setHint(`For this warm-up, try ${example}.`);
      return;
    }
    if(sound){unlockAudio();acceptedSound(timeBonusSeconds(word),words.length+1);}
    setWords([...words,word]);
    onProgress(words.length+1);
    setDraft('');
    setHint('');
    field.current?.focus({preventScroll:true});
  }

  return <section className="atlas-practice" aria-label="Quick practice">
    {won?<div className="daily-practice-win">
      <h2 role="status">Chain complete! <strong className="warm-earned" data-seconds="2">+2s</strong></h2>
      <p>You earned 2 more seconds. In the daily game, reach 12 to win and keep going for a higher score.</p>
      <button className="primary" disabled={busy} onClick={onPlay}>Play Daily Chain</button>
    </div>:<>
      <div className="daily-practice-prompt" key={letter}>
        <h2 aria-live="polite">Type {example}{words.length>0&&<strong className="warm-earned">+1s</strong>}</h2>
      </div>
      <FloatingEntry inputRef={field} id="practice-word" label="Practice word" letter={letter} submitLabel="Link"
        value={draft} disabled={false} message={hint} onLink={()=>submit(draft)}
        onChange={value=>{if(sound&&value!==draft){unlockAudio();typingSound()}setHint('');setDraft(value)}}>
       {words.length?"TURTLE ends in E. Link EVERGREEN for 2 more seconds.":"Type TURTLE and press Enter to earn a second."}
      </FloatingEntry>
      <button type="button" className="daily-practice-text" onClick={()=>submit(example)}>Use {example}</button>
    </>}
    {!won&&<button type="button" className="daily-practice-text" disabled={busy} onClick={onSkip}>Skip practice</button>}
  </section>;
}
