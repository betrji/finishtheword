'use client';
import {clientId} from '../lib/client-id';
import {useEffect,useRef,useState} from 'react';
import AdminBadge from './admin-badge';
import PlayerSafety from './player-safety';
type Message={admin?:boolean,id:string,at:number,publicId:string,name:string,agent:boolean,text:string};
type BoardData={messages:Message[],};
type BoardProps={onMessage?:()=>void,sessionId:string|null,profileId?:string,roomChannel?:string,matchId?:string,saveProfile:()=>void};
// Room changes reset the channel and draft before the new context can be used.
export default function CommunityBoard(props:BoardProps){return <ChatBoard key={props.roomChannel||props.matchId||'public'} {...props}/>}
function ChatBoard({onMessage,sessionId,profileId,roomChannel,matchId,saveProfile}:BoardProps){
 const [safety,setSafety]=useState<{id:string,name:string}|undefined>(),[refresh,setRefresh]=useState(0),[blocking,setBlocking]=useState(false);
 const [channel,setChannel]=useState(roomChannel||(matchId?`match:${matchId}`:'lobby')),[data,setData]=useState<BoardData>({messages:[]}),[draft,setDraft]=useState(''),[error,setError]=useState(''),[sending,setSending]=useState(false),[muted,setMuted]=useState<string[]>([]),[ready,setReady]=useState(false);
 const list=useRef<HTMLDivElement>(null),nearBottom=useRef(true),generation=useRef(0),pending=useRef<{text:string,id:string}|null>(null),sendingRef=useRef(false);
 const channels=[{id:'lobby',label:'Public lobby'},...(roomChannel?[{id:roomChannel,label:'Room'}]:[]),...(matchId?[{id:`match:${matchId}`,label:'Match'}]:[])];
 const selected=channels.some(c=>c.id===channel)?channel:(roomChannel||'lobby');
 useEffect(()=>{try{setMuted(JSON.parse(localStorage.getItem('arena-muted')||'[]'))}catch{}},[]);
 useEffect(()=>{const gen=++generation.current;let stopped=false,reading=false,controller:AbortController|undefined;setData({messages:[]});setReady(false);setError('');nearBottom.current=true;
  const read=async()=>{if(sendingRef.current||reading||document.hidden)return;reading=true;controller=new AbortController();try{const r=await fetch('/api/community',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(sessionId?{'X-Arena-Session':sessionId}:{})},body:JSON.stringify({action:'read',channel:selected}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});const body=await r.json() as BoardData & {error?:string};if(!r.ok)throw Error(body.error||'Board unavailable.');if(!stopped&&gen===generation.current&&!sendingRef.current){setData(body);setReady(true);setError('')}}catch(e){if(!stopped&&(e as Error).name!=='AbortError')setError((e as Error).message)}finally{reading=false}};
  void read();const timer=setInterval(read,2500);document.addEventListener('visibilitychange',read);return()=>{stopped=true;clearInterval(timer);controller?.abort();document.removeEventListener('visibilitychange',read)};
 },[selected,sessionId,refresh]);
 // Establish a baseline after the initial fetch, including empty channels.
 const newest=useRef<string|undefined>(undefined);
 const visible=data.messages.filter(m=>!muted.includes(m.publicId));
 useEffect(()=>{
  if(!ready){newest.current=undefined;return}
  const id=data.messages.at(-1)?.id||'';
  if(newest.current!==undefined&&id&&newest.current!==id){
   const last=data.messages.at(-1);
   if(last&&last.publicId!==profileId&&!muted.includes(last.publicId))onMessage?.();
  }
  newest.current=id;
 },[ready,data.messages,profileId,muted,onMessage]);
 useEffect(()=>{if(nearBottom.current&&list.current)list.current.scrollTop=list.current.scrollHeight},[data.messages,muted]);
 useEffect(()=>{
  const node=list.current;
  if(!node||typeof ResizeObserver==='undefined')return;
  const resize=new ResizeObserver(()=>{if(nearBottom.current)node.scrollTop=node.scrollHeight});
  resize.observe(node);return()=>resize.disconnect();
 },[]);
 function mute(id:string){const next=muted.includes(id)?muted.filter(x=>x!==id):[...muted,id];setMuted(next);try{localStorage.setItem('arena-muted',JSON.stringify(next))}catch{}}
 async function blockPlayer(){if(!safety||blocking)return;setBlocking(true);try{const r=await fetch('/api/social',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(sessionId?{'X-Arena-Session':sessionId}:{})},body:JSON.stringify({action:'block',targetId:safety.id})}),body=await r.json() as {error?:string};if(!r.ok)throw Error(body.error||'Could not block this player.');setSafety(undefined);setRefresh(n=>n+1)}catch(e){setError((e as Error).message)}finally{setBlocking(false)}}
 async function send(){if(!draft.trim()||sendingRef.current)return;const text=draft.trim(),gen=generation.current;const id=pending.current?.text===text?pending.current.id:clientId();pending.current={text,id};sendingRef.current=true;setSending(true);setError('');try{const r=await fetch('/api/community',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(sessionId?{'X-Arena-Session':sessionId}:{})},body:JSON.stringify({action:'send',channel:selected,text,clientId:id}),signal:AbortSignal.timeout(10000)});const body=await r.json() as BoardData & {error?:string};if(!r.ok)throw Error(body.error||'Message failed.');if(gen===generation.current){nearBottom.current=true;setData(body);setDraft('');pending.current=null}}catch(e){if(gen===generation.current)setError((e as Error).message)}finally{sendingRef.current=false;setSending(false)}}
 return <section className="community-board panel" aria-label="Player messaging"><div className="community-heading"><div><h2>Chat</h2></div></div><div className="board-channels" role="group" aria-label="Chat channel">{channels.map(c=><button key={c.id} disabled={sending} aria-pressed={selected===c.id} className={selected===c.id?'chosen':''} onClick={()=>{if(c.id!==selected){setChannel(c.id);setDraft('');pending.current=null;setData({messages:[]});setReady(false);setError('')}}}>{c.label}</button>)}<span>{selected==='lobby'?'Public · visible to everyone':selected===roomChannel?'Private · room members only':'Match participants only'}</span></div><div className="community-messages" ref={list} onScroll={()=>{const el=list.current;if(el)nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<60}} role="log" aria-label={`${channels.find(c=>c.id===selected)?.label||'Lobby'} messages`} aria-live="polite" aria-relevant="additions">{visible.map(m=><article key={m.id}><div><b>{m.name}</b><AdminBadge admin={m.admin}/>{!m.admin&&<span className="sender-kind">PLAYER</span>}<time dateTime={new Date(m.at).toISOString()}>{new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time>{m.publicId!==profileId&&<><button onClick={()=>mute(m.publicId)} aria-label={`Mute ${m.name}`}>Mute chat</button>{profileId&&<button aria-label={`Block or report ${m.name}`} onClick={()=>setSafety({id:m.publicId,name:m.name})}>Block / report</button>}</>}</div><p>{m.text}</p></article>)}{!visible.length&&<p className="community-empty">{ready?'A good place for “good luck” and “one more?” Start the conversation.':'Loading the board…'}</p>}</div>{muted.length>0&&<button className="text-button" onClick={()=>{setMuted([]);try{localStorage.removeItem('arena-muted')}catch{}}}>Unmute all ({muted.length})</button>}{safety&&<div className="chat-safety"><b>{safety.name}</b><button className="text-button" onClick={()=>setSafety(undefined)}>Close player controls</button><PlayerSafety key={safety.id} sessionId={sessionId} targetId={safety.id} blocked={false} busy={blocking} onBlock={blockPlayer}/></div>}{profileId?<form className="community-compose" onSubmit={e=>{e.preventDefault();void send()}}><input aria-label={selected==='lobby'?'Public lobby message':selected===roomChannel?'Private room message':'Match message'} placeholder={selected==='lobby'?'Message the public lobby…':selected===roomChannel?'Message your room…':'Message match participants…'} maxLength={280} value={draft} disabled={sending} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&e.nativeEvent.isComposing)e.preventDefault()}}/><button className="primary" disabled={sending||!draft.trim()}>Send</button></form>:<button className="secondary" onClick={saveProfile}>Save your player name to chat</button>}{error&&<p className="error" role="alert">{error}</p>}<p className="board-note">Mute hides chat on this browser. Manage blocked players in Community → Friends. 280 characters · Profanity and slurs are filtered. Be kind. Don’t share secrets. Recent messages only; match chat stays available while the match is retained.</p></section>
}
