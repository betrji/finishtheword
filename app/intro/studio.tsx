'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Play,Pause,Volume2,VolumeX,SkipForward} from 'lucide-react';
import Tile from '../tile';
import {introInstruments,readMix} from '../../lib/sounds';
import type {Engine} from '../../lib/awakening/engine';
import type {startScore} from '../../lib/awakening/score';
import {defaultShot,duration,hold,release} from '../../lib/awakening/timeline';

type Props={dismiss:()=>void,initialSynth:ReturnType<typeof introInstruments>};
export default function Studio({dismiss,initialSynth}:Props){
  const surface=useRef<HTMLCanvasElement>(null),sky=useRef<HTMLCanvasElement>(null);
  const typeLayer=useRef<HTMLCanvasElement>(null),tile=useRef<HTMLDivElement>(null);
  const player=useRef<{engine:Engine,score:typeof startScore}|null>(null);
  const film=useRef<HTMLDivElement>(null);
  const [ready,setReady]=useState(false);
  const [paused,setPaused]=useState(false);
  const [visible,setVisible]=useState(!document.hidden);
  const playing=visible&&!paused;
  const [audioAllowed]=useState(()=>{
    const levels=readMix();
    let music=true;
    try{music=localStorage.getItem('arena-music')!=='off'}catch{}
    return music&&!levels.muted&&!!levels.music&&!!levels.master;
  });
  const [enabled,setEnabled]=useState(audioAllowed);
  const [running,setRunning]=useState(false);
  const synth=useRef(initialSynth);
  const sound=enabled&&running;
  // Autoplay permission can arrive after the first frame. Never queue music
  // on a suspended clock or wait for resume() before starting the visuals.
  useLayoutEffect(()=>{
    if(!audioAllowed)return;
    const instruments=synth.current??introInstruments();
    if(!instruments)return;
    synth.current=instruments;
    const ac=instruments.ac;
    const sync=()=>setRunning(ac.state==='running');
    sync();
    ac.addEventListener('statechange',sync);
    return()=>ac.removeEventListener('statechange',sync);
  },[audioAllowed]);
  useEffect(()=>{
    const sync=()=>setVisible(!document.hidden);
    document.addEventListener('visibilitychange',sync);
    return()=>document.removeEventListener('visibilitychange',sync);
  },[]);
  const [shot]=useState(()=>({...defaultShot,night:document.documentElement.dataset.theme==='dark'}));
  const pos=useRef(0);
  const finish=useCallback(()=>{
    const keyboard=film.current?.contains(document.activeElement);
    dismiss();
    if(keyboard)requestAnimationFrame(()=>document.querySelector<HTMLElement>('.atlas-start')?.focus({preventScroll:true}));
  },[dismiss]);
  useLayoutEffect(()=>{
    film.current?.focus({preventScroll:true});
    let gone=false;
    const timer=window.setTimeout(dismiss,6000);
    // Never load the renderer or arrange the score on an unrelated game route.
    Promise.all([import('../../lib/awakening/engine'),import('../../lib/awakening/score')])
      .then(async ([visuals,music])=>{
        if(gone)return;
        const art=await visuals.artwork();
        if(gone)return;
        const e=new visuals.Engine(surface.current!,sky.current!,art,typeLayer.current!,tile.current!);
        player.current={engine:e,score:music.startScore};
        e.resize();e.paint(0,shot);
        clearTimeout(timer);
        setReady(true);
      }).catch(()=>{if(!gone)dismiss()});
    return()=>{
      gone=true;clearTimeout(timer);player.current?.engine.dispose();player.current=null;
    };
  },[dismiss,shot]);

  function toggle(){
    if(!ready)return;
    if(paused&&enabled)introInstruments();
    setPaused(!paused);
  }
  function toggleAudio(){
    if(!sound)introInstruments();
    setEnabled(!sound);
  }
  useLayoutEffect(()=>{
    if(!ready||!player.current)return;
    const {engine:e,score}=player.current;
    e.moving=playing;
    const draw=()=>e.paint(pos.current,shot);
    const resize=()=>{try{e.resize();draw()}catch{dismiss()}};
    resize();
    const bounds=new ResizeObserver(resize);
    for(const element of document.querySelectorAll('.atlas-sky,.atlas-heading'))bounds.observe(element);
    let disposed=false;
    document.fonts.ready.then(()=>{if(!disposed)resize()});
    const start=performance.now(),base=pos.current;
    let raf=0,update=start,f=0;
    const ac=playing&&sound?synth.current?.ac:undefined;
    const downbeat=ac?.currentTime??0;
    let silence:(()=>void)|undefined;
    if(ac?.state==='running'&&synth.current){
      try{silence=score(synth.current,base,1,shot.night)}catch{queueMicrotask(()=>setEnabled(false))}
    }
    function frame(now:number){
      const elapsed=ac?.state==='running'?ac.currentTime-downbeat:(now-start)/1000;
      const t=Math.max(pos.current,base+Math.max(0,elapsed));
      if(t>=duration){finish();return}
      pos.current=t;f++;
      try{
        if(now-update>500){
          const measured=Math.round(1000*f/(now-update));
          // Keep both the resolution and particle set stable across the release.
          if((t<hold-.3||t>release+1.2)&&measured<36&&e.quality>.225){
            e.quality=Math.max(.22,e.quality*(measured<21?.52:.79));
            e.resize();
          }
          f=0;update=now;
        }
        draw();
      }catch{dismiss();return}
      raf=requestAnimationFrame(frame);
    }
    if(playing)raf=requestAnimationFrame(frame);
    window.addEventListener('resize',resize);
    return ()=>{
      disposed=true;silence?.();bounds.disconnect();cancelAnimationFrame(raf);
      window.removeEventListener('resize',resize);
    };
  },[ready,playing,sound,shot,finish,dismiss]);

  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.defaultPrevented)return;
      if(e.key==='Escape'){e.preventDefault();finish();return}
      if(e.target instanceof Element&&e.target.closest('input,select,button,a'))return;
      if(e.code==='Space'){e.preventDefault();toggle()}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  });
  const voice=sound?'Mute introduction':'Enable audio';
  return <div className="aw-film" ref={film} role="dialog" aria-modal="true" aria-label="The Awakening" tabIndex={-1}>
    <div className="aw-stage" aria-hidden="true"><canvas ref={sky}/><canvas ref={surface}/></div>
    <canvas className="aw-type" ref={typeLayer} aria-hidden="true"/><div ref={tile} className="aw-tile" aria-hidden="true"><Tile letter="W" className="logo-tile"/></div>
    <p className="aw-sound-cue" data-playing={ready}>
      Sound on for the best experience <span aria-hidden="true">🔊</span>
    </p>
    <form className="aw-studio" onSubmit={e=>e.preventDefault()} aria-label="Introduction controls">
      <div className="aw-corner">
        {ready&&<button type="button" className="aw-icon" onClick={toggle} aria-label={playing?'Pause introduction':'Resume introduction'}>
          {playing?<Pause size={18}/>:<Play size={18}/>}
        </button>}
        {audioAllowed&&<button type="button" className="aw-icon" onClick={toggleAudio} aria-label={voice} title={voice}
          onPointerDown={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Enter'||event.code==='Space')event.stopPropagation()}}>
          {sound?<Volume2 size={18}/>:<VolumeX size={18}/>}
        </button>}
        <button type="button" onClick={finish} className="aw-skip">Skip intro <SkipForward size={16}/></button>
      </div>
    </form>
  </div>;
}
