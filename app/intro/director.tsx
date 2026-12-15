'use client';
import {useCallback,useEffect,useLayoutEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {introInstruments} from '../../lib/sounds';
import {currentVisit,rememberIntro,type Visit} from '../../lib/awakening/visits';
import Studio from './studio';

const ready='.shell.arena-first .atlas-daily[data-stage="ready"]';

export default function Director({blocked}:{blocked:boolean}){
  const [visit,setVisit]=useState<Visit>('skip');
  const [synth,setSynth]=useState<ReturnType<typeof introInstruments>>();
  const dismiss=useCallback(()=>setVisit('skip'),[]);

  useLayoutEffect(()=>{
    const html=document.documentElement;
    // Measure before locking scroll so the title and W land on their real targets.
    const register=()=>html.style.setProperty('--aw-offset',Math.max(0,innerWidth-html.clientWidth)+'px');
    register();
    delete html.dataset.awPending;
    if(document.querySelector(ready)){
      const cut=currentVisit();
      if(cut!=='skip')delete html.dataset.intro;
      setVisit(cut);
    }
    return()=>{html.style.removeProperty('--aw-offset')};
  },[]);

  useLayoutEffect(()=>{
    if(blocked){dismiss();return}
    if(visit!=='skip')return;
    const html=document.documentElement;
    html.dataset.awReplay='true';
    function replay(){
      if(!document.querySelector(ready))return;
      html.style.setProperty('--aw-offset',Math.max(0,innerWidth-html.clientWidth)+'px');
      window.scrollTo({top:0,behavior:'instant'});
      setSynth(introInstruments());
      setVisit('full');
    }
    window.addEventListener('ftw:intro-request',replay);
    return()=>{
      delete html.dataset.awReplay;
      window.removeEventListener('ftw:intro-request',replay);
    };
  },[visit,blocked,dismiss]);

  // A late status response can restore a game after the film has opened.
  useLayoutEffect(()=>{
    if(visit==='skip'||blocked)return;
    const daily=document.querySelector<HTMLElement>(ready);
    const root=daily?.closest<HTMLElement>('.shell');
    if(!root||!daily){dismiss();return}
    rememberIntro();
    const previous=root.inert;
    root.inert=true;
    const observer=new MutationObserver(()=>{
      if(!daily.matches(ready)||!daily.isConnected)dismiss();
    });
    observer.observe(root,{attributes:true,attributeFilter:['class'],childList:true});
    observer.observe(daily,{attributes:true,attributeFilter:['data-stage']});
    window.addEventListener('hashchange',dismiss);
    window.addEventListener('popstate',dismiss);
    return()=>{
      root.inert=previous;
      if(daily.dataset.stage!=='ready')requestAnimationFrame(()=>{
        if(document.activeElement===document.body)daily.querySelector<HTMLElement>('#daily-word,.atlas-results')?.focus({preventScroll:true});
      });
      observer.disconnect();
      window.removeEventListener('hashchange',dismiss);
      window.removeEventListener('popstate',dismiss);
    };
  },[visit,blocked,dismiss]);

  useEffect(()=>{
    if(visit!=='fade')return;
    const timer=window.setTimeout(dismiss,460);
    return()=>clearTimeout(timer);
  },[visit,dismiss]);

  if(visit==='skip'||blocked)return null;
  return createPortal(visit==='fade'?<div className="aw-curtain" aria-hidden/>:
    <Studio dismiss={dismiss} initialSynth={synth}/>,document.body);
}
