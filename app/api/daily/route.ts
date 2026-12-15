import {chainBucket,recordChainEnd} from '../../../lib/daily-analytics';
import {dailyComparison,latestFirstRun} from '../../../lib/daily-comparison';
import {env} from 'cloudflare:workers';
import words from '../../../data/words.json';
import languages from '../../../data/word-languages.json';
import {reconnectDaily,dailyDate,dailyLetter,newDaily,playDaily,tickDaily,type Language,type DailyRun} from '../../../lib/daily';
import {isAdministratorProfile,enablePlayStreak,recordPlayDay,playStreakSummary,type RankedProfile,type State} from '../../../lib/game';
const headers={'Cache-Control':'private, no-store'};
const languageBits = {en:1,es:2,de:4};
function validDailyWord(word: string, language: Language) {
 let low = 0, high = words.length - 1;
 while (low <= high) {
  const middle = (low + high) >>> 1;
  const entry = words[middle];
  if (entry === word) return (Number(languages[middle]) & languageBits[language]) !== 0;
  if (entry < word) low = middle + 1;
  else high = middle - 1;
 }
 return false;
}
function finalizeAttempt(state: State, profile: RankedProfile, run: DailyRun) {
 // A successful run earns streak credit on the day of the 12th word. This
 // also avoids granting a second day when bonus play crosses midnight UTC.
 recordPlayDay(profile,run.goalReachedAt ?? run.finished);
 recordChainEnd(state.dailyChainAnalytics,run);
}
export async function POST(req:Request){
 const fail=(error:string,status=400)=>Response.json({error},{status,headers});
 if(req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin)return fail('Same-origin requests only.',403);
 try{
  const raw=await req.text();if(raw.length>1024)return fail('Request too large.',413);const input=JSON.parse(raw);
  if(!['status','start','word','finish','streak','retry'].includes(input.action)||!['en','es','de'].includes(input.language))return fail('Choose a language and action.');
  const token=req.headers.get('cookie')?.match(/(?:^|; )arena_player=([a-f0-9-]+)/)?.[1]||req.headers.get('X-Arena-Session')||'';
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(token))return fail('Choose a player name first.',401);
  for(let retry=0;retry<12;retry++){
   const row=await env.DB!.prepare("SELECT revision,data FROM arena WHERE id='lobby'").first<{revision:number,data:string}>();if(!row)return fail('Choose a player name first.',401);
   const state:State=JSON.parse(row.data),profile=state.profiles?.[token];if(!profile||profile.agent)return fail('Choose a player name first.',401);
   if(profile.ban)return fail('This player profile has been banned by the administrator.',403);
   const now=Date.now(),language=input.language as Language,date=dailyDate(now);
   const unlimited=isAdministratorProfile(state,profile);
   profile.daily??={};
   let run=profile.daily[language];
   let message='';
   let dirty=false;

   if(run && !run.finished && now>=run.deadline){
    tickDaily(run,now);
    if(run.date===date || run.completed) finalizeAttempt(state,profile,run);
    dirty=true;
   }

   // Let a session that spans noon finish on its original clock. Subsequent
   // fresh visits and starts get today's challenge with a fresh attempt budget.
   if(run?.finished && run.date!==date && (input.action==='start' || run.id!==input.runId)){
    run=undefined;
   }
   const canRetry=()=>!run || (run.date===date && (unlimited || (run.runNumber??1)<2));
   if(input.action==='retry'){
    if(!canRetry())return fail('Both daily runs are used. Try again after noon Eastern.',403);
    if(!run?.finished||run.id!==input.runId)return fail('Refresh your result before retrying.',409);
   }

   if(input.action==='streak'){
    if(typeof input.enabled!=='boolean')return fail('Choose whether to enable your play streak.');
    enablePlayStreak(profile,input.enabled);
    if(run?.goalReachedAt || (run?.finished && run.date===date))recordPlayDay(profile,run.goalReachedAt ?? run.finished);
    dirty=true;
   }

   if((input.action==='start'&&!run)||input.action==='retry'){
    if(state.queue.some(p=>p.id===token)||state.matches.some(m=>m.winner===null&&m.players.some(p=>p.id===token)))return fail('Finish your current match or leave the queue first.',409);
    const runNumber=run?(run.runNumber??1)+1:1;
    const previousFirst=latestFirstRun(profile.daily[language],now);
    run=profile.daily[language]={...newDaily(language,now,input.countdown===true),runNumber};
    if(!unlimited){
     if(previousFirst)run.previousFirst=previousFirst;
     const tracking=state.dailyChainAnalytics??={since:now,days:{}};
     const {bucket,counts}=chainBucket(tracking,date,language);
     counts.starts++;
     if(input.action==='retry')counts.retries++;
     if(profile.dailyAnalyticsDate!==date){bucket.players++;profile.dailyAnalyticsDate=date;}
     run.analyticsTracked=true;
     const cutoff=new Date(Date.parse(date)-89*86400000).toISOString().slice(0,10);
     for(const day of Object.keys(tracking.days))if(day<cutoff)delete tracking.days[day];
    }
    dirty=true;
   }

   if(input.action==='word'||input.action==='finish'){
    if(!run || (input.runId!==undefined && input.runId!==run.id)){
     return fail('This attempt changed. Refresh your chain.',409);
    }
    if(run.finished){
     if(input.action==='word')message='This daily attempt is complete.';
    }else if(input.action==='word' && input.wordCount!==undefined && input.wordCount!==run.words.length){
     message='The chain changed. Check the starting letter.';
    }else{
     reconnectDaily(run,now);
     const hadGoal=run.completed;
     if(input.action==='finish')run.finished=now;
     else message=playDaily(run,String(input.word||''),w=>validDailyWord(w,language),input.deadline,now);
     if(!hadGoal && run.completed)recordPlayDay(profile,now);
     if(run.finished)finalizeAttempt(state,profile,run);
     dirty=true;
    }
   }

   // Polls are read-only unless they settle an expired attempt. Guard the
   // run, streak and all analytics with the same optimistic revision check.
   if(dirty){
    const updated=await env.DB!.prepare("UPDATE arena SET data=?,revision=revision+1 WHERE id='lobby' AND revision=?").bind(JSON.stringify(state),row.revision).run();
    if(!updated.meta.changes)continue;
   }
   const comparison=run?.finished?dailyComparison(state,token,run,now):undefined;
   const visibleRun=run?.previousFirst?{...run,previousFirst:undefined}:run;
   return Response.json({canRetry:canRetry(),playStreak:playStreakSummary(profile,now),run:visibleRun||null,date,letter:dailyLetter(date,language),now,message,comparison},{headers});
  }return fail('Daily challenge is busy. Please retry.',503);
 }catch{return fail('Could not reach the daily challenge. Try again.',503)}
}
