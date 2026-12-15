'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ALargeSmall,MessageCircle,Waypoints,X} from 'lucide-react';
import {useDialogFocus} from './dialog-focus';

type Tool = 'trail' | 'letters' | 'chat';
const labels = {trail:'Word trail', letters:'Alphabet', chat:'Chat'};

export default function ArenaTools({count, letters, trail, alphabet, actionDue, children}:{
  count?:number, letters?:number, trail:ReactNode, alphabet:ReactNode, actionDue:boolean, children:(onMessage:()=>void)=>ReactNode
}) {
  const [open,setOpen]=useState<Tool|null>(null);
  const [narrow,setNarrow]=useState(false);
  const [unread,setUnread]=useState(false);
  const pane=useRef<HTMLElement>(null);
  const lastButton=useRef<HTMLButtonElement|null>(null);
  const wasDue=useRef(actionDue);
  const hasGame=count!==undefined;
  const modal=narrow&&!!open;
  function close() {
    setOpen(null);
    const trigger=lastButton.current;
    trigger?.focus({preventScroll:true});
    if(!matchMedia('(pointer: coarse)').matches) requestAnimationFrame(()=>{
      if(!trigger?.isConnected||document.activeElement!==trigger)return;
      trigger.closest('.arena')?.querySelector<HTMLInputElement>('.tile-edit-form input:enabled:not([readonly])')?.focus({preventScroll:true});
    });
  }
  useDialogFocus(pane,close,modal);
  useEffect(()=>{
    if(actionDue&&!wasDue.current&&modal) close();
    wasDue.current=actionDue;
  },[actionDue,modal]);
  useEffect(()=>{
    const small=matchMedia('(max-width: 1079px)');
    const changed=()=>setNarrow(small.matches);
    changed();
    small.addEventListener('change',changed);
    return ()=>small.removeEventListener('change',changed);
  },[]);
  useEffect(()=>{
    if(!open || modal)return;
    const escape=(event:KeyboardEvent)=>{
      if(event.target instanceof Element&&event.target.closest('[data-word-meaning][open]'))return;
      if(event.key==='Escape'&&!event.defaultPrevented&&!document.querySelector('[role=dialog]')){
        event.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown',escape,true);
    return ()=>window.removeEventListener('keydown',escape,true);
  },[open,modal]);
  function onMessage(){
    if(open!=='chat')setUnread(true);
  }
  function toggle(tool:Tool,icon:ReactNode,value?:string){
    return <button type="button" aria-expanded={open===tool} aria-controls="match-panel"
      onClick={event=>{
        lastButton.current=event.currentTarget;
        if(tool==='chat')setUnread(false);
        if(tool===open)close();else setOpen(tool);
      }}>
      {icon}<span>{labels[tool]}</span>{value&&<b>{value}</b>}
      {tool==='chat'&&unread&&<i><span className="sr-only">New messages</span></i>}
    </button>;
  }
  return <>
    <div className="match-tools" role="group" aria-label="Match tools">
      {hasGame&&toggle('trail',<Waypoints size={19}/>,String(count))}
      {hasGame&&toggle('letters',<ALargeSmall size={21}/>,letters+'/26')}
      {toggle('chat',<MessageCircle size={18}/>)}
    </div>
    {modal&&<div aria-hidden className="match-shade" onClick={close}/>}
    <aside className="arena-side" id="match-panel" ref={pane} hidden={!open}
      aria-label={open?labels[open]:'Match tools'} role={modal?'dialog':'region'} aria-modal={modal||undefined}>
      <div className="tool-heading">
        <h2>{open&&labels[open]}</h2>
        <button type="button" aria-label="Close panel" onClick={close}><X size={20}/></button>
      </div>
      <div className="match-sidebar" hidden={open!=='letters'}>{alphabet}</div>
      <div className="match-sidebar" hidden={open!=='trail'}>{trail}</div>
      <div className="match-chat" hidden={open!=='chat'}>{children(onMessage)}</div>
    </aside>
  </>;
}
