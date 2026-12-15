'use client';

import {useId,useState,type CSSProperties} from 'react';
import {ChevronDown} from 'lucide-react';
import {dailyGoal,timeBonusSeconds,type Language} from '../../lib/daily';
import type {FirstRunStats} from '../../lib/daily-comparison';
import WordMeaning from '../word-meaning';
import {chakras} from './chakras';

export type Comparison={today:FirstRunStats;overall:FirstRunStats};
const languages={en:'English',es:'Spanish',de:'German'};
const pointName=(n:number)=>n>dailyGoal?'Galaxy +'+(n-dailyGoal):chakras[n-1]?.name;
const people=(n:number)=>n===1?'1 player':n.toLocaleString('en-US')+' players';
const wordsAt=(n:number)=>n===1?'1 word':n+' words';
const fraction=(n:number,total:number)=>n>0&&n*100<total?'<1%':Math.floor(100*n/total)+'%';

// Each measured integer gets its exact height. Between points we ease
// horizontally to avoid overshoots. Insert zero neighbours around gaps,
// keeping even an exceptionally long chain independent of the axis length.
export function terrain(bins:FirstRunStats['bins'],score:number) {
  const max=Math.max(dailyGoal,score,bins.at(-1)?.[0]??0);
  const tick=Math.max(3,Math.ceil(max/4));
  const end=tick*4;
  const values=new Map(bins);
  const peak=bins.reduce((high,[,frequency])=>Math.max(high,frequency),1);
  const stops=new Set([0,end,score]);
  for(const [x] of bins){
    stops.add(Math.max(0,x-1));stops.add(x);stops.add(Math.min(end,x+1));
  }
  const xAt=(value:number)=>value/end*100;
  const yAt=(value:number)=>100-90*(values.get(value)??0)/peak;
  const points=[...stops].sort((a,b)=>a-b);
  let path='M0 '+yAt(0);
  for(let i=1;i<points.length;i++){
    const from=points[i-1],to=points[i],mid=(xAt(from)+xAt(to))/2;
    path+=' C'+mid+' '+yAt(from)+' '+mid+' '+yAt(to)+' '+xAt(to)+' '+yAt(to);
  }
  return {peak,values,end,tick,path,xAt,yAt};
}

function Distribution({stats,score}:{stats:FirstRunStats;score:number}){
  const paint=useId();
  const [seek,setSeek]=useState<number|null>(null);
  const {values,end,tick,path,xAt,yAt}=terrain(stats.bins,score);
  const position=(n:number)=>({left:xAt(n)+'%',top:yAt(n)+'%'} as CSSProperties);
  const n=seek??score;
  const label=wordsAt(n)+' · '+people(values.get(n)??0);
  return <div className="score-landscape">
    <div className="score-hills">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={paint} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".43"/>
          <stop offset="1" stopColor="currentColor" stopOpacity=".04"/>
        </linearGradient></defs>
        {[.25,.5,.75].map(f=><path key={f} d={'M'+100*f+' 0 V100'} stroke="currentColor" opacity=".28" strokeDasharray="2 4" vectorEffect="non-scaling-stroke"/>)}
        <path d={path+' L100 100 H0Z'} fill={'url(#'+paint+')'}/>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.25" vectorEffect="non-scaling-stroke"/>
      </svg>
      <div className="score-pin" style={position(score)} aria-hidden="true"><i/></div>
      {seek!==null&&<div className="score-pin score-probe" style={position(n)} aria-hidden="true"><i/></div>}
      <span className="score-caption" aria-hidden="true" style={{left:xAt(n)+'%',transform:'translateX(-'+xAt(n)+'%)'}}>
        {seek===null?'You · '+wordsAt(score):label}
      </span>
      {[0,1,2,3,4].map(i=><span className="score-scale" key={i} style={{left:(25*i)+'%'}} data-goal={i*tick===dailyGoal} aria-hidden="true">{i*tick}</span>)}
      <input type="range" aria-label="Explore player scores by word count" min="0" max={end} step="1"
        aria-valuetext={label} value={n} onChange={e=>setSeek(Number(e.target.value))}
        onPointerMove={e=>{
          if(e.pointerType!=='mouse')return;
          const box=e.currentTarget.getBoundingClientRect();
          setSeek(Math.max(0,Math.min(end,Math.round((e.clientX-box.left)*end/box.width))));
        }}
        onPointerLeave={e=>{if(e.pointerType==='mouse')setSeek(null)}} onBlur={()=>setSeek(null)}
        onKeyDown={e=>{if(e.key==='Escape')setSeek(null)}}/>
    </div>
  </div>;
}

function WordLog({words,stats,language}:{words:string[];stats:FirstRunStats;language:Language}){
  const bonus=words.reduce((sum,w)=>sum+timeBonusSeconds(w),0);
  const frequencies=new Map(stats.bins);
  let reached=stats.total;
  return <details className="ascent-log">
    <summary>Your chain <span>{bonus?'+'+bonus+'s earned':wordsAt(words.length)}</span><ChevronDown size={17} aria-hidden/></summary>
    <div className="log-labels"><span>Word</span><span>Unlock</span>{stats.total>0&&<span>Reached by</span>}</div>
    <ol>{words.map((word,i)=>{
      const extra=timeBonusSeconds(word);
      reached-=frequencies.get(i)??0;
      const prevalence=stats.total>0?(stats.total<10?reached+' of '+stats.total:fraction(reached,stats.total)):'';
      return <li key={i}>
        <div className="log-word"><WordMeaning word={word} language={language}/>{extra>0&&<span>+{extra}s</span>}</div>
        <div className="log-point"><i aria-hidden style={{background:chakras[Math.min(i,dailyGoal-1)].color}}/>{pointName(i+1)}</div>
        {stats.total>0&&<span aria-label={reached+' of '+stats.total+' other players reached '+wordsAt(i+1)}>{prevalence}</span>}
      </li>;
    })}</ol>
  </details>;
}

export default function ScoreComparison({comparison,words,language,firstRun,currentDay}:{
  comparison:Comparison;words:string[];language:Language;firstRun:boolean;currentDay:boolean;
}){
  const [scope,setScope]=useState<'today'|'overall'>(comparison.today.total||!comparison.overall.total?'today':'overall');
  const stats=comparison[scope];
  const {total,lower,equal}=stats;
  const title=!total?'Player scores':equal&&lower+equal===total?'Tied for first':
    !lower?'Player scores':total<10?'Ahead of '+lower+' of '+total:'Ahead of '+fraction(lower,total);
  const subject=languages[language];
  const context=scope==='today'?'first runs on this '+subject+' chain':'each player’s latest '+subject+' first run';
  return <section className="score-compare" aria-label="Player comparison">
    <div className="compare-head">
      <h4 aria-live="polite">{title}</h4>
      <div role="group" aria-label="Compare scores">
        <button type="button" aria-pressed={scope==='today'} onClick={()=>setScope('today')}>{currentDay?'Today':'That day'}</button>
        <button type="button" aria-pressed={scope==='overall'} onClick={()=>setScope('overall')}>Overall</button>
      </div>
    </div>
    {total>0?<><Distribution key={scope} stats={stats} score={words.length}/>
      <div className="compare-summary">
        <b>{people(total)}{lower>0&&' · '+lower+' scored lower'}{equal>0&&' · '+equal+' tied with you'}</b>
        <span>{firstRun?'Compared with ':'Your retry vs. '}{context}</span>
      </div></>:<div className="compare-summary empty">
        <b>{wordsAt(words.length)} linked</b>
        <span>Waiting for other {subject} scores{scope==='today'?' on this chain':''}.</span>
      </div>}
    {words.length>0&&<WordLog words={words} stats={stats} language={language}/>}
  </section>;
}
