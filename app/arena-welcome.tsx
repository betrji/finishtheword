 'use client';
import type {ReactNode} from 'react';
import {BookOpen} from 'lucide-react';
import Mascot from './character-token';
import DailyChallenge from './daily/play';
import type {Avatar} from '../lib/avatar';
export default function ArenaWelcome({avatar,name,setup,menuVisit,onCustomize,onTutorial,onRules,sound,music,onProfile}:{menuVisit?:number,onProfile:(name:string,sessionId:string)=>void,sound:boolean,music:boolean,avatar:Avatar,name:string,setup:ReactNode,onCustomize:()=>void,onTutorial:()=>void,onRules:()=>void}){
 return <section className="arena-welcome" aria-label="Play Finish the Word">
 <DailyChallenge embedded menuVisit={menuVisit} onProfile={onProfile} sound={sound} music={music}/>
 <section className="welcome-desk" id="multiplayer" aria-labelledby="multiplayer-title"><div className="multiplayer-heading"><div><span className="mini-label">2–5 players · Live word chains</span><h2 id="multiplayer-title">Who gets the last word?</h2></div><button className="multiplayer-avatar" onClick={onCustomize} aria-label="Customize your avatar"><Mascot avatar={avatar}/><span>{name.trim()||'Your look'}</span></button></div>{setup}<button className="welcome-tutorial" onClick={onTutorial}><BookOpen size={19}/><span><b>First time? Play a guided round.</b><small>Learn by playing. Skip whenever you like.</small></span></button><button className="text-button" onClick={onRules}>Multiplayer rules</button></section>
 </section>
}
