'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {censorChat} from '../lib/chat-filter';
import {Check,ChevronDown,Copy,Share2} from 'lucide-react';
import WordMeaning from './word-meaning';
import {dailyGoal,type Language} from '../lib/daily';
import {trackEvent} from '../lib/telemetry';
type MatchChain={you:number,winner:number|null,playerCount:number,practice:boolean,words:{word:string,player:number}[]};
export type ResultDetails={
 title:string;outcome:string;finalWord:string;longestWord:string;longestLabel?:string;count:number;
 detail?:string;url?:string;language?:Language;match?:MatchChain;
 elapsedMs?:number;goalElapsedMs?:number;solved?:boolean;dailyStreak?:number;
};
const seconds=(ms:number)=>(ms/1000).toFixed(2)+'s';
function goalTime(r:ResultDetails){
 // Older wins ended at the goal and only stored the final time.
 const elapsed=r.goalElapsedMs??(r.count===dailyGoal?r.elapsedMs:undefined);
 return r.solved&&elapsed!==undefined?`${dailyGoal} in ${seconds(elapsed)}`:'';
}
function dailyTiming(r:ResultDetails) {
 const goal=goalTime(r);
 const separateTime=r.goalElapsedMs!==undefined && r.goalElapsedMs!==r.elapsedMs;
 const total=r.elapsedMs!==undefined&&(!goal || separateTime)?`${seconds(r.elapsedMs)} played`:'';
 return [goal,total].filter(Boolean).join(' · ');
}
export function resultRows(match:MatchChain){
 const moves=match.words.slice(-24).map(word=>word.player===match.you?'🟩':'⬜');
 return Array.from({length:Math.ceil(moves.length/8)},(_,i)=>moves.slice(i*8,i*8+8).join(''));
}
export function resultText(r:ResultDetails){
 if(r.elapsedMs!==undefined){
  const filled=Math.min(dailyGoal,r.count),extra=r.count-filled;
  const score=extra?`${r.count} words · ${extra} beyond the goal`:`${r.solved?'Solved':'Linked'} ${filled}/${dailyGoal} words`;
  const grid='🟩'.repeat(filled)+'⬜'.repeat(dailyGoal-filled);
  return [r.title,r.count?r.outcome:'',score,dailyTiming(r),r.dailyStreak!==undefined?`🔥 ${r.dailyStreak}-day streak`:'',
   grid,'Can you beat my chain?',r.url||'https://finishtheword.com/daily'].filter(Boolean).join('\n');
 }
 const match=r.match,rows=match?resultRows(match):[];
 const outcome=match&&match.winner===match.you?`${match.practice?'Practice win':'I got the last word!'} · ${match.playerCount} players`:r.outcome;
 const chain=rows.length?`\n${rows.join('\n')}\n🟩 My words · ⬜ ${match!.practice?'Bot':'Rivals'}${match!.words.length>24?' · Last 24 moves':''}\n`:'';
 return `${r.title}\n${outcome} · ${r.count} ${r.count===1?'word':'words'}${chain}\nFinal word: ${censorChat(r.finalWord)||'—'}\n${r.longestLabel||'Longest word'}: ${censorChat(r.longestWord)||'—'}${r.detail?'\n'+r.detail:''}\nCan you get the last word? Play with me:\n${r.url||'https://finishtheword.com/?from=result'}`;
}

async function paintResult(c:CanvasRenderingContext2D,r:ResultDetails){
 const ink='#102e35',ivory='#fff8e6',gold='#f7c654';
 const {width,height}=c.canvas,cx=width/2,cy=615;
 c.fillStyle=ink;c.fillRect(0,0,width,height);
 // Embed the same scenery as the run. A failed image fetch still leaves a
 // usable, high-contrast result with the full score and both times.
 const scene=new Image();
 scene.src=r.match||r.count>dailyGoal?'/galaxy.webp':'/meadow.webp';
 try {
  await scene.decode();
  const w=scene.naturalWidth*height/scene.naturalHeight;
  c.drawImage(scene,(width-w)/2,0,w,height);
  c.fillStyle='rgba(9, 32, 40, .66)';c.fillRect(0,0,width,height);
 } catch {}
 const circle=(x:number,y:number,radius:number)=>{
  c.beginPath();c.arc(x,y,radius,0,2*Math.PI);
 };
 c.strokeStyle=gold;c.lineWidth=2;
 circle(cx,cy,273);c.stroke();
 circle(cx,cy,251);c.stroke();
 if(!r.match){
  for(let i=0;i<dailyGoal;i++){
   const angle=i*2*Math.PI/dailyGoal;
   circle(cx+273*Math.sin(angle),cy-273*Math.cos(angle),12);
   c.fillStyle=i<r.count?gold:ink;c.fill();c.stroke();
  }
 }
 c.textAlign='center';
 c.fillStyle=gold;c.font='bold 31px sans-serif';c.fillText('FINISH THE WORD',cx,114);
 c.fillStyle=ivory;c.font='bold 82px Georgia';c.fillText(r.match?'The last word':'Daily Chain',cx,220);
 c.font='30px sans-serif';c.fillText(r.title.replace(/^Daily chain · /i,''),cx,282,920);
 c.font='bold 186px Georgia';c.fillText(String(r.count),cx,652,420);
 c.font='30px sans-serif';c.fillText(r.count===1?'WORD LINKED':'WORDS LINKED',cx,728);
 if(!r.match&&r.count){c.font='italic 46px Georgia';c.fillText(r.outcome,cx,918,920)}
 c.font='39px sans-serif';c.fillText(r.match?r.outcome:dailyTiming(r),cx,986,920);
 if(r.dailyStreak!==undefined){
  c.font='34px sans-serif';c.fillText(`${r.dailyStreak}-day streak`,cx,1052);
 }
 c.font='italic 56px Georgia';c.fillText(r.match?'Can you get the last word?':'Can you beat my chain?',cx,1170,920);
 c.fillStyle=gold;c.font='36px sans-serif';c.fillText('finishtheword.com',cx,1254);
}
export default function ResultCard(props:ResultDetails & {nextPlay?:ReactNode;award?:ReactNode;comparison?:ReactNode}){
 const [notice,setNotice]=useState(''),[sharing,setSharing]=useState(false),[copied,setCopied]=useState(false),[nativeShare,setNativeShare]=useState(false),[fallback,setFallback]=useState(''),[shared,setShared]=useState(false),[inviting,setInviting]=useState(false),lock=useRef(false),copyButton=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>setNativeShare(typeof navigator.share==='function'),[]);
 const victory=!!props.match&&!props.match.practice&&props.match.winner===props.match.you;
 useEffect(()=>{
  if(!victory||shared)return;
  if(typeof IntersectionObserver==='undefined'){setInviting(true);return;}
  if(!copyButton.current)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setInviting(true);observer.disconnect();}},{threshold:.6});
  observer.observe(copyButton.current);return()=>observer.disconnect();
 },[victory,shared]);
 const moves=props.match?.words.slice(-24)??[];
 async function share(copy=false){
  if(lock.current)return;lock.current=true;setSharing(true);setNotice('');setFallback('');
  const text=resultText(props),native=!copy&&typeof navigator.share==='function';
  try{
   if(native)await navigator.share({title:props.title,text});else await navigator.clipboard.writeText(text);
   trackEvent('result_share');if(!native)setCopied(true);setShared(true);setNotice(native?'Shared.':'Copied! Paste it into a post or send it to a friend.');
  }catch(e){if((e as Error).name==='AbortError')setNotice('Sharing canceled.');else{setNotice('Select and copy your result below.');setFallback(text);}}
  finally{lock.current=false;setSharing(false);}
 }
 async function shareImage(){
  if(lock.current)return;lock.current=true;setSharing(true);
  try{
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;const c=canvas.getContext('2d');if(!c)throw Error('Image unavailable');
   await paintResult(c,props);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image unavailable')),'image/png'));const file=new File([blob],'finish-the-word-result.png',{type:'image/png'});
   if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:props.title,text:resultText(props)});setNotice('Choose Instagram or another app from your share sheet.');}
   else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);setNotice('Image downloaded. Add it to an Instagram post or Story. Use Copy result for your caption.');}
   trackEvent('result_share');
  }catch(e){setNotice((e as Error).name==='AbortError'?'Sharing canceled.':'Could not create the image. Use Copy result instead.');}finally{lock.current=false;setSharing(false)}
 }
 const socialText=resultText(props),shareUrl=props.url||'https://finishtheword.com/';
 const platforms=<div className="result-socials" aria-label="Share to social platforms"><a target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(socialText)}`} onClick={()=>trackEvent('result_share')}>X / Twitter</a><button className="instagram-result" disabled={sharing} onClick={()=>void shareImage()}>Instagram · image</button><a target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(socialText)}`}>WhatsApp</a><a target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}>Facebook</a><a target="_blank" rel="noopener noreferrer" href={`https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(props.title+' · '+props.count+' words')}`}>Reddit</a>
   {props.elapsedMs!==undefined&&<a target="_blank" rel="noopener noreferrer"
    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
    onClick={()=>{trackEvent('result_share');setNotice('Use Copy result to paste your score and time into the LinkedIn post.')}}>LinkedIn</a>}
  </div>;
 return <section className="result-card" aria-label="Result card">
  <span className="result-card-title">{props.title}</span><h3>{victory?'Flex on your friends.':props.outcome}</h3>
  {props.elapsedMs!==undefined&&<>
   {props.award}
   <div className="daily-result-stats">
    <div><span>Words linked</span><b>{props.count}</b></div>
    <div><span>Time played</span><b>{seconds(props.elapsedMs)}</b></div>
   </div>
   {(goalTime(props)||props.dailyStreak!==undefined)&&<small>{[goalTime(props),props.dailyStreak!==undefined?`${props.dailyStreak}-day streak`:''].filter(Boolean).join(' · ')}</small>}
  </>}
  {props.nextPlay}
  {props.comparison}
  {!props.nextPlay&&<p className="result-share-intro">Copy your word chain. Challenge someone to beat you.</p>}
  {props.match&&moves.length>0&&<div className="result-chain" role="img" aria-label={`${moves.length} recent moves by ${moves.map(move=>move.player===props.match!.you?'you':props.match!.practice?'bot':'rival').join(', ')}`}>
   <svg width={30*Math.min(8,moves.length)} height={30*Math.ceil(moves.length/8)} aria-hidden="true">
    {moves.map((move,i)=><g key={i} transform={`translate(${15+30*(i%8)},${15+30*Math.floor(i/8)})`}>
     <circle r="10" fill="none" stroke="currentColor" strokeWidth="1.5"/>
     {move.player===props.match!.you&&<circle r="6.5" fill="currentColor"/>}
    </g>)}
   </svg>
   <small aria-hidden="true">Filled · you   Open · {props.match.practice?'bot':'rivals'}{props.match.words.length>24?' · Last 24 moves':''}</small>
  </div>}
  <div className="result-share-actions"><button ref={copyButton} className={`${props.nextPlay?'secondary':'primary'} copy-result ${victory&&!shared&&inviting?'is-inviting':''}`} disabled={sharing} onClick={()=>void share(true)}>{copied?<Check size={19}/>:<Copy size={19}/>} {copied?'Copied!':'Copy result'}</button>{nativeShare&&<button className="secondary share-result" disabled={sharing} onClick={()=>void share()} aria-label="Share result"><Share2 size={18}/><span>Share</span></button>}</div>
  {props.nextPlay||props.match?<details className="daily-share-more"><summary>More ways to share <ChevronDown aria-hidden size={16}/></summary>{platforms}</details>:platforms}
  <small className="result-notice" role="status">{notice}</small>
  {fallback&&<label className="result-copy-fallback">Your result<textarea aria-label="Result to copy" readOnly rows={8} value={fallback} onFocus={event=>event.currentTarget.select()}/></label>}
  <dl><div><dt>Final word</dt><dd>{props.finalWord?<WordMeaning word={props.finalWord} language={props.language}/>: '—'}</dd></div><div><dt>{props.longestLabel||'Longest word'}</dt><dd>{props.longestWord?<WordMeaning word={props.longestWord} language={props.language}/>: '—'}</dd></div></dl>
  {(props.finalWord||props.longestWord)&&<p className="word-learning-hint">Tap a word to explore its meaning.</p>}
  {props.match?<p>{props.count} {props.count===1?'word':'words'} · You played {props.match.words.filter(w=>w.player===props.match!.you).length}</p>:props.detail&&<p>{props.detail}</p>}
 </section>;
}
