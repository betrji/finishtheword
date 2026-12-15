'use client';
import {DailyAction,DailyReset,dailyAction} from './home-actions';
import {WordDraft,useWordDraft} from '../word-draft';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {finishBackdropReturn} from '../atmosphere';
import HomeLotus from './home-lotus';
import {FloatingEntry,LetterHandoff} from './letter-handoff';
import Ascent,{LotusArt} from './ascent';
import ScoreComparison,{type Comparison} from './comparison';
import {chakras} from './chakras';
import {AwardTrail,dailyAchievement,PoseGallery,Unlock} from './reward';
import AudioControls from '../audio-controls';
import SiteBrand from '../site-brand';
import {BookOpen, ChevronDown, Globe2, Heart, RotateCcw, UsersRound, X, ArrowLeft} from 'lucide-react';
import {useDailyCountdown,DailyStartCue} from './start-cue';
import DailyTimer from './timer';
import {ArenaRequests} from '../../lib/arena-requests';
import {unlockAudio,previewMusic,typingSound,acceptedSound,rejectedSound,playDailyEnding,stopDailyEnding} from '../../lib/sounds';
import PlayStreak from '../play-streak';
import ThemeToggle from '../theme-toggle';
import ConnectionStatus from '../connection-status';
import ResultCard from '../result-card';
import WordMeaning from '../word-meaning';
import MatchFeedback from '../match-feedback';
import {dailyGoal,timeBonusSeconds,type DailyRun,type Language} from '../../lib/daily';
import QuickPractice from './quick-practice';
type DailyData={comparison?:Comparison;canRetry?:boolean,playStreak?:import('../../lib/game').DailyPlayStreak,run:DailyRun|null,date:string,letter:string,now:number,message?:string};
export default function DailyChallenge({embedded=false,menuVisit=0,sound:providedSound,music:providedMusic,onProfile}:{menuVisit?:number,onProfile?:(name:string,sessionId:string)=>void,embedded?:boolean,sound?:boolean,music?:boolean}={}){
 const [localSound,setLocalSound]=useState(true),[localMusic,setLocalMusic]=useState(true),[exploding,setExploding]=useState(false);const sound=providedSound??localSound,music=providedMusic??localMusic;const exploded=useRef('');
 useEffect(()=>{try{setLocalSound(localStorage.getItem('arena-sound')!=='off');setLocalMusic(localStorage.getItem('arena-music')!=='off')}catch{}},[]);
 const [bonus,setBonus]=useState<{seconds:number;index:number}|null>(null);
 useEffect(()=>{
  if(!bonus)return;
  const hide=window.setTimeout(()=>setBonus(null),1650);
  return ()=>window.clearTimeout(hide);
 },[bonus]);
 const [checkingWord,setCheckingWord]=useState(false);
 const [began,setBegan]=useState(false),[warmCount,setWarmCount]=useState(0);
 const rules=useRef<HTMLDialogElement>(null);
 const [practice,setPractice]=useState(false);
 const [choosingName,setChoosingName]=useState(false);
 useEffect(()=>{try{setPractice(!localStorage.getItem('ftw-daily-practice'));}catch{}},[]);
 const [language,setLanguage]=useState<Language>('en'),[data,setData]=useState<DailyData|null>(null),[name,setName]=useState(''),[needsName,setNeedsName]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
 const lane=useRef(new ArenaRequests());const refresh=useRef(()=>{});const [expired,setExpired]=useState(false);const [accepted,setAccepted]=useState(0);const lastSuccess=useRef(0);const session=useRef(''),lock=useRef(false),submitting=useRef(false),field=useRef<HTMLInputElement>(null),offset=useRef(0),generation=useRef(0);
 useEffect(()=>stopDailyEnding,[language]);
 // Polls can restore a finished run. Show its score only on completion or
 // when requested, and let the logo dismiss it without discarding the run.
 const [result,setResult]=useState<{id:string;menu:number}|null>(null);
 const activeAudioRun=useRef<string|null>(null);
 const draft=useWordDraft(),setWord=draft.write;
 async function act(action:string,extra:{enabled?:boolean,runId?:string}={}){
  const word=draft.read();
  if(action==='word'&&(submitting.current||busy||expired||!word.trim()||!data?.run||data.run.finished||Date.now()+offset.current<data.run.started))return;
  if(action==='word'){submitting.current=true;setCheckingWord(true);setFeedback('');}
  if(action==='start'||action==='retry'){stopDailyEnding();if(sound||music)unlockAudio()}
  if(action!=='status')setBusy(true);
  const gen=generation.current,submitted=word;if(action==='word')setWord('');
  try{
   const d=await lane.current.run(action,async signal=>{
    try{session.current=localStorage.getItem('arena-session')||session.current}catch{}
    const r=await fetch('/api/daily',{method:'POST',headers:{'Content-Type':'application/json','X-Arena-Session':session.current},body:JSON.stringify({action,language,countdown:true,word:submitted,deadline:data?.run?.deadline,runId:action==="start"?undefined:data?.run?.id,wordCount:action==="word"?data?.run?.words.length:undefined,...extra}),signal});
    const payload=await r.json() as DailyData & {error?:string};
    if(r.status===401){if(action==="start")setChoosingName(true);lastSuccess.current=Date.now();setNeedsName(true);setData(null);return null;}
    if(!r.ok)throw Error(payload.error||'Connection interrupted.');return payload;
   });
   if(gen!==generation.current)return;
   if(!d){if(action==='word')setWord(current=>current||submitted);return;}
   if(d.run?.finished){
    if(activeAudioRun.current===d.run.id){
     playDailyEnding(d.run.words.length);
     setResult({id:d.run.id,menu:menuVisit});
    }
    activeAudioRun.current=null;
   }else activeAudioRun.current=d.run?.id??null;
   lastSuccess.current=Date.now();offset.current=d.now-Date.now();setData(d);setNeedsName(false);setError('');
   if(action==='start'||action==='retry'){setExpired(false);setExploding(false);setAccepted(0);setBonus(null);setWord('');}
   if(action!=='status')setFeedback(d.message||'');
   if(action==='word'&&d.message){setWord(current=>current||submitted);if(sound&&!d.run?.finished)rejectedSound();}
   if(action==='word'&&!d.message&&d.run){
    if(!d.run.finished&&d.run.deadline>d.now)setExpired(false);
    const earned=timeBonusSeconds(d.run.words.at(-1)||'');
    if(earned)setBonus({seconds:earned,index:d.run.words.length});
    setAccepted(n=>n+1);
    if(!d.run.finished)acceptedSound(earned,d.run.words.length);
   }
  }catch(e){if(action==='word'&&gen===generation.current)setWord(current=>current||submitted);if(gen===generation.current&&action!=='status')setError((e as Error).message)}
  finally{if(action!=='status')setBusy(false);if(action==='word'){submitting.current=false;setCheckingWord(false);field.current?.focus({preventScroll:true})}}
 }
 refresh.current=()=>void act('status');

 useEffect(()=>{try{session.current=localStorage.getItem('arena-session')||'';setName(localStorage.getItem('arena-name')||'');const lang=new URLSearchParams(location.search).get('lang');if(lang==='en'||lang==='es'||lang==='de')setLanguage(lang)}catch{}},[]);
 useEffect(()=>{generation.current++;setExpired(false);setData(null);setWord('');setFeedback('');refresh.current();const timer=setInterval(()=>{if(!document.hidden)refresh.current()},5000);return()=>clearInterval(timer)},[language]);
 useEffect(()=>{const resume=()=>{if(!document.hidden)refresh.current()};document.addEventListener('visibilitychange',resume);return()=>document.removeEventListener('visibilitychange',resume)},[]);
 async function saveName(){if(lock.current||!name.trim())return;if(sound||music)unlockAudio();try{session.current=localStorage.getItem('arena-session')||session.current}catch{}setBusy(true);lock.current=true;try{const r=await fetch('/api/arena',{method:'POST',headers:{'Content-Type':'application/json',...(session.current?{'X-Arena-Session':session.current}:{})},body:JSON.stringify({action:'profile',name:name.trim()})});const d=await r.json() as {sessionId:string,profile:{name:string},error?:string};if(!r.ok)throw Error(d.error||'Connection interrupted.');session.current=d.sessionId;try{localStorage.setItem('arena-session',d.sessionId);localStorage.setItem('arena-name',d.profile.name)}catch{}onProfile?.(d.profile.name,d.sessionId);setName(d.profile.name);setNeedsName(false);setError('');await act('start');}catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false);}}
 const saved=data?.run;
 const showResult=!embedded||(result?.id===saved?.id&&result?.menu===menuVisit);
 const run=saved?.finished&&!showResult?null:saved,active=!!run&&!run.finished;
 const action=dailyAction(saved,data?.date,data?.canRetry);
 useEffect(()=>{if(embedded)stopDailyEnding()},[menuVisit,embedded]);
 const cue=useDailyCountdown(active?run.started:undefined,offset.current,sound);
 const staging=active&&Date.now()+offset.current<run.started;
 function expire(){setExpired(true);if(run&&exploded.current!==run.id){exploded.current=run.id;setExploding(true)}refresh.current();}
 useEffect(()=>{if(!exploding)return;const t=setTimeout(()=>setExploding(false),900);return()=>clearTimeout(t)},[exploding]);
 useEffect(()=>{if(active)field.current?.focus({preventScroll:true})},[active,staging]);
 function startDaily(){
  if(busy)return;
  const automaticGuest=/^Guest [a-f0-9]{8}$/i.test(name);
  if(needsName||!session.current||!name.trim()||automaticGuest){
   if(automaticGuest)setName('');
   setChoosingName(true);
   return;
  }
  void act('start');
 }
 const showPractice=began&&practice&&!run&&!choosingName;
 useEffect(()=>{
  if(run){setChoosingName(false);setBegan(false)}
  if(saved&&practice){
   try{localStorage.setItem('ftw-daily-practice','1');}catch{}
   setPractice(false);
  }
 },[run,saved,practice]);
 const bonusPopup=bonus&&<span key={bonus.index} className="clock-reward" data-seconds={bonus.seconds} role="status">
   <span className="sr-only">{bonus.seconds} {bonus.seconds===1?'second':'seconds'} added</span>
   <span className="clock-grant" aria-hidden>+{bonus.seconds}<small>s</small></span>
   <span className="clock-gain" aria-hidden/>
 </span>;
 const count=run?.words.length??(showPractice?warmCount:0);
 const stage=active?'playing':run?.finished?'result':showPractice?'practice':choosingName?'name':'ready';
 const dayRoot=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(stage==='ready')return;
  const root=dayRoot.current;
  const viewport=window.visualViewport;
  if(!root)return;
  // A browser may center the native input after focus, moving the clock
  // above the visible area. Correct only on entry/resize, never on scroll.
  let pending=0;
  function frameGame(){
    if(!active||!field.current||field.current!==document.activeElement)return;
    cancelAnimationFrame(pending);
    pending=requestAnimationFrame(()=>{
      if(viewport && viewport.scale!==1)return;
      const poster=root?.querySelector<HTMLElement>('.atlas-poster');
      if(!poster)return;
      const rect=poster.getBoundingClientRect();
      const top=viewport?.offsetTop??0;
      const height=viewport?.height??window.innerHeight;
      if(rect.height<=height+1&&(rect.top<top-1||rect.bottom>top+height+1)){
        // Keep the original masthead in frame whenever it fits.
        const y=window.scrollY+rect.top-top;
        window.scrollTo({top:y+rect.height<=height+1?0:y,behavior:'instant'});
      }
    });
  }
  function resize(){
    if(!viewport||!root||viewport.scale!==1)return;
    root.style.setProperty('--day-vh',viewport.height+'px');
    root.dataset.typing=String(viewport.height<510 && viewport.width<860);
    frameGame();
  }
  resize();
  viewport?.addEventListener('resize',resize);
  if(active||choosingName||showPractice||stage==='result')window.scrollTo?.(0,0);
  if(run?.finished&&document.activeElement===document.body)root.querySelector<HTMLElement>('.atlas-results')?.focus({preventScroll:true});
  const input=field.current;
  input?.addEventListener('focus',frameGame);
  input?.addEventListener('input',frameGame);
  input?.form?.addEventListener('submit',frameGame);
  return ()=>{
    cancelAnimationFrame(pending);
    input?.removeEventListener('focus',frameGame);
    input?.removeEventListener('input',frameGame);
    input?.form?.removeEventListener('submit',frameGame);
    viewport?.removeEventListener('resize',resize);
  };
 },[stage,run?.id]);
 const ready=stage==='ready';
 useLayoutEffect(()=>{
  if(ready && embedded && menuVisit>0)finishBackdropReturn();
 },[ready,embedded,menuVisit]);
 function begin(){
  if(busy||action==='locked')return;
  if(action==='retry'&&saved){void act('retry',{runId:saved.id});return}
  if(music||sound)unlockAudio();
  if(practice){if(music)previewMusic();setWarmCount(0);setBegan(true)}
  else startDaily();
 }
 function toggle(channel:'music'|'sound'){
  const enabled=channel==='music'?!music:!sound;
  if(channel==='music')setLocalMusic(enabled);else setLocalSound(enabled);
  try{localStorage.setItem('arena-'+channel,enabled?'on':'off')}catch{}
 }
 const languagePicker=<label className="atlas-language"><Globe2 size={18} aria-hidden/>
    <select aria-label="Language" disabled={busy||active} value={language} onChange={e=>{setLanguage(e.target.value as Language);setChoosingName(false);setBegan(false);setAccepted(0)}}>
     <option value="en">English</option><option value="es">Español</option><option value="de">Deutsch</option>
    </select><ChevronDown size={15} aria-hidden/></label>;
 const statusError=error&&<p className="atlas-alert" role="alert">{error} <button onClick={()=>void act('status')}>Reconnect</button></p>;
 return <section ref={dayRoot} data-count={count} data-won={run?.completed??false} data-perfect={!!run?.completed&&run.hearts===2} className={'atlas-daily '+(embedded?'':'daily-standalone')} data-stage={stage} data-cosmic={count>dailyGoal}>
  {!embedded&&<header className="atlas-day-header"><SiteBrand href={'/?lang='+language}/><a href={'/?lang='+language}>Main menu</a><ThemeToggle/>
   <AudioControls sound={sound} music={music} toggleSound={()=>toggle('sound')} toggleMusic={()=>toggle('music')}/></header>}
  <LotusArt/>
  <ConnectionStatus lastSuccess={lastSuccess} onRetry={()=>void act('status')}/>
  {!run?.finished?<div className="atlas-poster">
   <div className="atlas-heading">
    <h1 className={active?"sr-only":undefined}>{showPractice?'Warm-up':<><span>Daily</span> <em>Chain</em></>}</h1>
    {ready&&(action==='locked'&&data?
      <DailyReset key={data.date} date={data.date} offset={offset.current} refresh={refresh.current}/>:
      <p>Link <strong>12 words</strong> in <strong>20 seconds.</strong> <span>{action==='retry'&&saved&&(saved.runNumber??1)===1?'One run left today.':'How far can you go?'}</span></p>)}
    {choosingName&&<p>Choose a name to start today’s chain.</p>}
    {showPractice&&<p>Two words to try. No timer.</p>}
    {active&&<div className="star-stats" data-starting={staging}>
     <div className="star-score" role="status">
      <b key={count}>{run.completed?count+' words':count+' / '+dailyGoal}</b>
      <span>{run.completed?'Goal reached!':'Words linked'}</span>
     </div>
     <div className="dial-mount">
      <DailyTimer key={run.id} cue={cue} words={count} hearts={run.hearts} deadline={run.deadline} duration={run.deadline-run.started} offset={offset.current} sound={sound} music={music} onExpire={expire}/>
      {bonusPopup}
     </div>
     <div className="star-fortune">
      <div className="atlas-lives" aria-label={run.hearts+' lives'} key={run.hearts}>{[1,2].map(i=><Heart key={i} aria-hidden size={29} fill={run.hearts>=i?'currentColor':'none'}/>)}</div>
      <span>{run.attempts} {run.attempts===1?'try':'tries'} left</span>
     </div>
    </div>}
   </div>
   <div className="atlas-sky">
    {ready && embedded ? <HomeLotus key={menuVisit} sound={sound}/> : <Ascent count={count} active={active&&!staging}/>}
    {active&&<Unlock count={count}/>}
    {active&&<DailyStartCue cue={cue}/>}
    {active&&exploding&&<div className="daily-explosion" aria-hidden="true">✹</div>}
   </div>
   <div className="atlas-dock">
   {statusError}
   {ready?<><div className="atlas-actions">
    <DailyAction key={action} action={action} busy={busy} begin={begin}/>
    <a className="atlas-multi" href={embedded?'#multiplayer':'/#multiplayer'} aria-label="Play with friends · Multiplayer"><UsersRound size={23} aria-hidden/>Multiplayer</a>
   </div>
   <div className="atlas-options">{languagePicker}<button type="button" onClick={()=>rules.current?.showModal()}><BookOpen size={18} aria-hidden/>How to play</button>
     {saved?.finished&&saved.date===data?.date&&<button className="view-daily-result" type="button" disabled={busy} onClick={()=>{
       setResult({id:saved.id,menu:menuVisit});
       requestAnimationFrame(()=>dayRoot.current?.querySelector<HTMLElement>('.atlas-results')?.focus({preventScroll:true}));
     }}>View result</button>}
   </div>
   <dialog ref={rules} aria-labelledby="daily-help" className="atlas-plate atlas-help" onClick={e=>{if(e.target===rules.current)rules.current.close()}}>
    <div><button aria-label="Close rules" onClick={()=>rules.current?.close()}><X size={22}/></button>
    <h2 id="daily-help">How to play</h2>
    <p>Start with the letter shown. Your next word begins with the last letter of the one you just played.</p>
    <p className="atlas-example">Sun → Night → Tide</p>
    <p>Link 12 different words to win. Each one lights a point on the figure. Go past 12 to open the galaxy and keep scoring.</p>
    <p>The clock starts at 20 seconds. Earn <b>+1s</b> with 6–8 letters and <b>+2s</b> with 9 or more.</p>
    <p>Five misses in a row cost a life. You get two lives and two runs per language each day. The clock keeps running if you leave. Resets at noon Eastern.</p>
    <button className="primary" disabled={busy} onClick={()=>{rules.current?.close();begin()}}>{action==='locked'?'Come back tomorrow!':action==='retry'?'Play again':'Play Daily Chain'}</button></div>
   </dialog></>:showPractice?<QuickPractice sound={sound} busy={busy} onProgress={setWarmCount} onPlay={startDaily} onSkip={startDaily}/>:choosingName?
   <form onSubmit={e=>{e.preventDefault();void saveName()}} className="atlas-name">
    <label htmlFor="daily-name">Player name</label>
    <div className="atlas-entry"><input id="daily-name" value={name} onChange={e=>setName(e.target.value)} maxLength={18} placeholder="Your name" autoComplete="nickname" required/>
    <button className="primary" disabled={busy||!name.trim()}>{busy?'Saving…':'Save and play'}</button></div>
   </form>:active?<section className="atlas-game" data-invalid={!!feedback} data-countdown={staging}>
    <LetterHandoff key={accepted} animate={accepted>0} previous={run.words.at(-1)} letter={run.letter}/>
    <WordDraft draft={draft}>{word=><FloatingEntry inputRef={field} id="daily-word" label="Your word" letter={run.letter}
      staging={staging} value={word} disabled={busy||expired} message={feedback} checking={checkingWord}
      onChange={value=>{if(sound&&value!==word){unlockAudio();typingSound()}setWord(value);if(feedback)setFeedback('')}}
      onLink={()=>void act('word')}>
       {expired?'Time’s up':!word?<><span className="tap-hint">Tap to type · </span>Include {run.letter.toUpperCase()} as your first letter</>:<><span className="key-hint">Press Enter to link</span><span className="tap-hint">Tap the arrow to link</span></>}
    </FloatingEntry>}</WordDraft>
    <details className="sky-exit"><summary>Finish</summary><button className="secondary" onClick={()=>void act('finish')} disabled={busy}>Finish and save result</button></details>
   </section>:null}
   {(choosingName||showPractice)&&<button className="atlas-back" onClick={()=>{setChoosingName(false);setBegan(false);setError('')}} disabled={busy}><ArrowLeft size={16}/>Back to menu</button>}
   </div>
  </div>:<div key={run.id} className="daily-finale">
   {count>0&&<PoseGallery count={count} sound={sound}/>}
   <div tabIndex={-1} className="atlas-results atlas-plate" aria-label={dailyAchievement(count)}>
   {statusError}
   <ResultCard comparison={data?.comparison&&<ScoreComparison comparison={data.comparison} words={run.words}
     language={language} firstRun={(run.runNumber??1)===1} currentDay={run.date===data.date}/>}
    award={count>0?<AwardTrail count={count}/>:undefined} nextPlay={run.date!==data?.date||data?.canRetry&&!needsName?
    <div className="daily-again">
     <button type="button" className="primary replay-chain" disabled={busy}
       onClick={run.date!==data?.date?startDaily:()=>void act('retry',{runId:run.id})}>
      <RotateCcw aria-hidden strokeWidth={2.4} size={22}/>
      {busy?'Starting…':run.date!==data?.date?'Play today’s chain':'Play again'}
     </button>
     {run.date===data?.date&&count>0&&<p>{run.completed?'Can you beat '+count+' words?':'Next unlock · '+chakras[count].name}</p>}
    </div>:<p className="daily-reset">New chain at noon Eastern.</p>}
    elapsedMs={Math.max(0,(run.finished||run.deadline)-run.started)} goalElapsedMs={run.goalReachedAt?run.goalReachedAt-run.started:undefined} solved={run.completed}
    dailyStreak={data?.playStreak?.enabled?data.playStreak.count:undefined} language={language} title={'Daily Chain · '+run.date+' · '+language.toUpperCase()}
    outcome={dailyAchievement(count)} count={count} finalWord={run.words.at(-1)||''}
    longestWord={run.words.reduce((a,b)=>b.length>a.length?b:a,'')} url={'https://finishtheword.com/daily?lang='+language}/>
   <div className="atlas-retry">
    <a className="secondary" href={embedded?'#multiplayer':'/#multiplayer'}>Multiplayer</a>{languagePicker}
   </div>
   <MatchFeedback key={run.id} matchId={run.id} sessionId={session.current}/>
   </div>
  </div>}
  {data&&!needsName&&!showPractice&&(!choosingName||run)&&<div className="atlas-streak"><PlayStreak compact value={data.playStreak} busy={busy} onToggle={enabled=>void act('streak',{enabled})}/></div>}
  {run&&(!run.finished||!data?.comparison)&&!!run.words.length&&<section className="daily-trail atlas-plate"><h2>Your chain</h2><p className="word-learning-hint">{active?'Tap to explore a word. The clock keeps running.':'Tap a word to explore its meaning.'}</p>
   <ol>{run.words.map(w=><li key={run.id+':'+w}><WordMeaning word={w} language={language} live={active}/></li>)}</ol>
  </section>}
 </section>;
}
