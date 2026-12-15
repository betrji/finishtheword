import fs from 'node:fs';import Module,{createRequire} from 'node:module';import ts from 'typescript';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
const require=createRequire(import.meta.url);
for(const ext of ['.ts','.tsx'])Module._extensions[ext]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2023,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);
const daily=require('../lib/daily.ts'),game=require('../lib/game.ts'),now=Date.UTC(2026,9,15,12);
for (const [instant, expected] of [
 ['2026-01-01T16:59:59.999Z', '2025-12-31'],
 ['2026-01-01T17:00:00.000Z', '2026-01-01'],
 ['2026-07-01T15:59:59.999Z', '2026-06-30'],
 ['2026-07-01T16:00:00.000Z', '2026-07-01'],
]) assert.equal(daily.dailyDate(Date.parse(instant)), expected);
for(const lang of ['en','es','de']){const a=daily.newDaily(lang,now),b=daily.newDaily(lang,now+60000);assert.equal(a.letter,b.letter);assert.equal(a.date,b.date);assert.equal(a.hearts,2);assert.equal(a.deadline-now,20000);assert.equal(a.attempts,5);assert(!a.completed);}
for(const [word,seconds] of [['apple',0],['turtle',1],['orchard',1],['elephant',1],['pineapple',2]]){
 const trial=daily.newDaily('en',now),deadline=trial.deadline;
 trial.letter=word[0];
 assert.equal(daily.playDaily(trial,word,()=>true,deadline,now+100),'');
 assert.equal(trial.deadline,deadline+seconds*1000);
}
let run=daily.newDaily('en',now);run.letter='a';assert.equal(daily.playDaily(run,'Ápple',w=>w==='apple',run.deadline,now+100),'');assert.equal(run.letter,'e');assert.equal(run.words[0],'apple');run.letter='a';const deadline=run.deadline;assert(daily.playDaily(run,'apple',()=>true,deadline,now+200).includes('Already'));assert.equal(run.deadline,deadline);assert.equal(run.attempts,4);assert(daily.playDaily(run,'air',()=>true,deadline-1,now+200).includes('changed'));assert.equal(run.attempts,4);daily.tickDaily(run,deadline);assert.equal(run.hearts,0);daily.tickDaily(run,run.deadline);assert(run.finished);assert.equal(run.hearts,0);
run=daily.newDaily('en',now);
for(let i=0;i<12;i++){
 run.letter='a';
 assert.equal(daily.playDaily(run,'answer'+i,()=>true,run.deadline,now+i*100),'');
}
assert(run.completed);
assert.equal(run.finished,undefined);
assert.equal(run.goalReachedAt,now+1100);
assert.equal(run.words.length,12);
const atGoal=structuredClone(run);
const goalDeadline=run.deadline;
run.letter='p';
assert.equal(daily.playDaily(run,'pineapple',()=>true,run.deadline,goalDeadline-1),'');
assert.equal(run.deadline,goalDeadline+2000);
assert.equal(run.letter,'e');
assert.equal(daily.playDaily(run,'elephant',()=>true,run.deadline,goalDeadline+1000),'');
assert.equal(run.deadline,goalDeadline+3000);
assert.equal(run.words.length,14);
assert.equal(run.goalReachedAt,atGoal.goalReachedAt);
daily.tickDaily(run,run.deadline);
assert.equal(run.finished,goalDeadline+3000);
assert(run.completed);
assert.match(daily.playDaily(run,'tea',()=>true,run.deadline,run.deadline),/complete/);
assert.equal(run.words.length,14);
for(let i=0;i<10;i++) daily.playDaily(atGoal,'wrong',()=>false,atGoal.deadline,now+1500);
assert.equal(atGoal.hearts,0);
assert.equal(atGoal.finished,now+1500);
assert(atGoal.completed,'Using both lives after the goal must not undo the win');
const words=require('../data/words.json'),bits=require('../data/word-languages.json');assert.equal(bits.length,words.length);for(const [w,bit] of [['apple',1],['arbol',2],['haus',4]])assert(Number(bits[words.indexOf(w)])&bit,w);
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0000_majestic_leader.sql','utf8'));
const binding={prepare(sql){return{bind(...args){return{async run(){return{meta:{changes:Number(db.prepare(sql).run(...args).changes)}}},async first(){return db.prepare(sql).get(...args)}}},async first(){return db.prepare(sql).get()}}}};
const orig=Module._load;Module._load=function(id,...args){if(id==='cloudflare:workers')return{env:{DB:binding}};return orig.call(this,id,...args)};
const {POST}=require('../app/api/daily/route.ts');Module._load=orig;
const id=crypto.randomUUID();const state={queue:[],matches:[],profiles:{[id]:{name:'Daily player',rating:1000,wins:0,losses:0}}};db.prepare("INSERT OR REPLACE INTO arena (id,data,revision) VALUES ('lobby',?,0)").run(JSON.stringify(state));
const req=(action,extra={},token=id,origin='https://test')=>POST(new Request('https://test/api/daily',{method:'POST',headers:{'Content-Type':'application/json','X-Arena-Session':token,origin},body:JSON.stringify({action,language:'en',...extra})}));
assert.equal((await req('start',{},'')).status,401);assert.equal((await req('start',{},id,'https://elsewhere')).status,403);assert.equal((await req('start',{language:'fr'})).status,400);
const first=await (await req('start')).json(),second=await (await req('start')).json();assert.equal(first.run.id,second.run.id);assert.equal(first.run.deadline,second.run.deadline);
const word=words.find((w,i)=>w.startsWith(first.run.letter)&&w.length===6&&(Number(bits[i])&1));const accepted=await (await req('word',{word,deadline:first.run.deadline,hearts:999})).json();assert.equal(accepted.run.deadline,first.run.deadline+1000);assert.equal(accepted.run.words[0],word);assert.equal(accepted.run.hearts,2);
const finished=await (await req('finish')).json();assert(finished.run.finished);assert.equal((await (await req('start')).json()).run.id,finished.run.id);const stored=JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data);assert.equal(stored.profiles[id].rating,1000);assert(!JSON.stringify(game.publicProfile(stored.profiles[id])).includes('daily'));
const es=await (await req('start',{language:'es'})).json();assert.notEqual(es.run.id,first.run.id);assert.equal(es.run.language,'es');
console.log('PASS: equal daily conditions by language/date, clocks, attempts, repeated/stale answers, persisted single attempts, language dictionaries, authorization, forged-value rejection and no Elo effect.');

const resumed=daily.newDaily('en',now);resumed.deadline=now+5000;daily.reconnectDaily(resumed,now+6000);assert.equal(resumed.deadline,now+5000);assert(!resumed.reconnectUsed);daily.reconnectDaily(resumed,now+12000);assert.equal(resumed.deadline,now+5000);console.log('PASS: daily reconnect never extends the countdown.');

const lateState=JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data),lateRun=lateState.profiles[id].daily.es;lateRun.deadline=Date.now()-1;lateRun.lastSeen=Date.now();db.prepare("UPDATE arena SET data=? WHERE id='lobby'").run(JSON.stringify(lateState));const staleAnswer=await (await req('word',{language:'es',word:'arbol',deadline:lateRun.deadline})).json();assert(staleAnswer.message.includes('complete'));assert.equal(staleAnswer.run.hearts,0);assert.equal(staleAnswer.run.words.length,0);console.log('PASS: daily reconnect adjustment never turns a timed-out submission into a new-turn answer.');

run=daily.newDaily('en',now);const fixed=run.deadline;run.letter='a';daily.playDaily(run,'apple',()=>true,fixed,now+1000);assert.equal(run.deadline,fixed);for(let i=0;i<5;i++)daily.playDaily(run,'invalid',()=>false,fixed,now+2000);assert.equal(run.hearts,1);assert.equal(run.deadline,fixed);daily.tickDaily(run,fixed);assert.equal(run.finished,fixed);assert(!run.completed);console.log('PASS: accepted words and lost lives never reset the 20-second clock.');

const beforeIdlePoll=db.prepare("SELECT revision FROM arena WHERE id='lobby'").get().revision;await req('status');assert.equal(db.prepare("SELECT revision FROM arena WHERE id='lobby'").get().revision,beforeIdlePoll,'Finished daily status must not write shared game state');
const fresh=await (await req('start',{language:'de'})).json();const beforeActivePoll=db.prepare("SELECT revision FROM arena WHERE id='lobby'").get().revision;for(let i=0;i<5;i++)await req('status',{language:'de'});assert.equal(db.prepare("SELECT revision FROM arena WHERE id='lobby'").get().revision,beforeActivePoll,'Active daily polls must not compete with word writes');console.log('PASS: idle and active daily status polls perform zero shared-state writes.');

const secondRun=await (await req('retry',{runId:finished.run.id})).json();
assert.equal(secondRun.run.runNumber,2);
assert.equal(secondRun.canRetry,false);
assert.notEqual(secondRun.run.id,finished.run.id);
const secondFinished=await (await req('finish')).json();
assert.equal((await req('retry',{runId:secondFinished.run.id})).status,403);
const adminState=JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data);
adminState.profiles[id].name='vecaid';
adminState.profiles[id].publicId=crypto.randomUUID();
db.prepare("UPDATE arena SET data=? WHERE id='lobby'").run(JSON.stringify(adminState));
assert.equal((await req('retry',{runId:secondFinished.run.id})).status,403,'The name alone grants no unlimited access');
adminState.administrator={ownerUserId:'owner',publicId:adminState.profiles[id].publicId};
db.prepare("UPDATE arena SET data=? WHERE id='lobby'").run(JSON.stringify(adminState));
const replay=await (await req('retry',{runId:secondFinished.run.id})).json();
assert.equal(replay.canRetry,true);
assert.notEqual(replay.run.id,secondFinished.run.id);
assert.deepEqual(replay.run.words,[]);
assert.equal(replay.run.deadline-replay.run.started,20000);
assert.equal((await req('retry',{runId:finished.run.id})).status,409);
const replayFinished=await (await req('finish')).json();
assert.equal((await req('retry',{runId:replayFinished.run.id})).status,200);
console.log('PASS: two runs per language, with unlimited retries for the linked vecaid administrator.');

const staged=daily.newDaily('en',now,true);
assert.equal(staged.started,now+3000);
assert.equal(staged.deadline-staged.started,20000);
const readyWord=staged.letter+'word';
assert.equal(daily.playDaily(staged,readyWord,()=>true,staged.deadline,staged.started-1),'Wait for GO.');
assert.equal(staged.attempts,5);
assert.equal(staged.words.length,0);
assert.equal(daily.playDaily(staged,readyWord,()=>true,staged.deadline,staged.started),'');
console.log('PASS: countdown blocks early submissions and preserves 20 seconds from GO.');


const {dailyChainReport}=require('../lib/daily-analytics.ts');
const chainTracking=JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data).dailyChainAnalytics;
const chainReport=dailyChainReport(chainTracking,7,Date.now());
assert.equal(chainReport.recent[0].players,1,'One player across languages and retries');
assert.equal(chainReport.totals.starts,4,'Linked admin runs do not inflate public totals');
assert.equal(chainReport.totals.retries,1);
assert.equal(chainReport.totals.ended,3,'Each recorded result counts once');
assert.equal(chainReport.byLanguage.find(row=>row.language==='en').starts,2);
assert.equal(chainReport.byLanguage.find(row=>row.language==='es').starts,1);
console.log('PASS: Daily Chain reports deduplicate players and results and exclude admin runs.');

const bonusRun=daily.newDaily('en',now);
bonusRun.letter='p';
const originalDeadline=bonusRun.deadline;
for(const [word,bonus] of [['paper',0],['runner',1000],['rainbow',2000],['watchdog',3000]]){
 assert.equal(daily.playDaily(bonusRun,word,()=>true,bonusRun.deadline,now+500),'');
 assert.equal(bonusRun.deadline,originalDeadline+bonus);
}
assert.ok(daily.playDaily(bonusRun,'garbage',()=>false,bonusRun.deadline,now+600));
assert.equal(bonusRun.deadline,originalDeadline+3000);

// Play through the production endpoint across the noon boundary. Use actual
// dictionary entries so the post-goal bonus and validation paths both run.
const realClock=Date.now;
let simulated=Date.parse('2026-12-11T16:59:47Z');
Date.now=()=>simulated;
try{
 const player=crypto.randomUUID();
 const read=()=>JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data);
 db.prepare("UPDATE arena SET data=? WHERE id='lobby'").run(JSON.stringify({
  queue:[],matches:[],profiles:{[player]:{name:'Challenger',rating:1000,wins:0,losses:0}}
 }));
 async function action(type,body={}){
  const response=await req(type,body,player);
  assert.equal(response.status,200);
  return response.json();
 }
 await action('streak',{enabled:true});
 let current=(await action('start')).run;
 let runId=current.id;
 const chain=words.filter((w,i)=>w.endsWith('e') && w.length>=9 && (Number(bits[i])&1));
 const firstWord=chain.find(w=>w.startsWith(current.letter));
 const following=chain.filter(w=>w.startsWith('e') && w!==firstWord);
 async function link(word){
  const payload={word,deadline:current.deadline,runId,wordCount:current.words.length};
  simulated+=1000;
  const next=await action('word',payload);
  assert.equal(next.message,'');
  assert.equal(next.run.words.length,current.words.length+1);
  assert.equal(next.run.deadline,current.deadline+2000);
  current=next.run;
  return payload;
 }
 await link(firstWord);
 for(const word of following.slice(0,11)) await link(word);
 assert.equal(current.completed,true);
 assert.equal(current.finished,undefined);
 assert.equal(current.goalReachedAt,simulated);
 const milestone=await action('status',{runId});
 assert.equal(milestone.playStreak.count,1);
 assert.deepEqual(milestone.run,current);
 assert.equal(read().dailyChainAnalytics.days[current.date].languages.en.ended,0);
 const lastSubmission=await link(following[11]);
 assert.notEqual(current.date,daily.dailyDate(simulated));
 assert.equal(current.words.length,13);
 assert.equal((await action('word',lastSubmission)).run.attempts,5);
 for(const word of following.slice(12,30)) await link(word);
 assert.equal(current.words.length,31);
 assert.equal(current.goalReachedAt,milestone.run.goalReachedAt);
 assert.equal((await action('status',{runId})).run.id,runId);
 const report=()=>{
  const snapshot=read();
  return dailyChainReport(snapshot.dailyChainAnalytics,7,simulated,snapshot.profiles).totals;
 };
 const finalCounts={starts:1,retries:0,ended:1,solved:1,words:31};
 assert.equal(report().ended,0);
 simulated=current.deadline;
 assert.deepEqual(report(),finalCounts,'A closed tab must not lose the solved attempt');
 assert.deepEqual(report(),finalCounts,'Reading analytics is idempotent');
 const [result,late]=await Promise.all([action('status',{runId}),action('finish',{runId})]);
 assert.equal(result.run.finished,current.deadline);
 assert.equal(late.run.completed,true);
 assert.equal(result.canRetry,false);
 assert.deepEqual(report(),finalCounts,'An expiry race must finalize once');
 assert.equal((await action('status')).run,null);
 const today=await action('start');
 assert.equal(today.run.runNumber,1);
 assert.notEqual(today.run.id,runId);
 assert.equal((await req('finish',{runId},player)).status,409,'Late finishes must not end a fresh run');
 assert.equal((await action('status')).run.finished,undefined);
 assert.equal(report().starts,2);
 assert.equal(report().solved,1);
 const abandoned=read();
 const reportAfterClose=dailyChainReport(abandoned.dailyChainAnalytics,7,today.run.deadline,abandoned.profiles);
 assert.deepEqual(reportAfterClose.totals,{...finalCounts,starts:2},'Unsolved abandoned runs count only as starts');
 // Retry the new day near UTC midnight. Credit the goal on its original
 // date, even when the player keeps linking and ends manually the next day.
 await action('finish',{runId:today.run.id});
 simulated=Date.parse('2026-12-11T23:59:47Z');
 current=(await action('retry',{runId:today.run.id})).run;
 runId=current.id;
 const opening=chain.find(word=>word.startsWith(current.letter));
 await link(opening);
 for(const word of following.filter(word=>word!==opening).slice(0,12)) await link(word);
 assert.equal(current.words.length,13);
 assert.equal(current.goalReachedAt,simulated-1000);
 const saved=await action('finish',{runId});
 assert.equal(saved.run.finished,simulated);
 assert.equal(saved.run.completed,true);
 assert.equal(saved.playStreak.count,1);
 assert.equal((await action('finish',{runId})).run.finished,simulated);
 assert.deepEqual(report(),{starts:3,retries:1,ended:3,solved:2,words:44});
 console.log('PASS: unlimited verified chains, saved goal time and streak, stale submissions, abandoned wins, concurrent expiry and noon rollover.');
}finally{
 Date.now=realClock;
}

// Comparisons use one real first score per other player and language. Mock
// completed scores in the database, then exercise reads and replacements
// through the actual route with the same optimistic writes as production.
simulated=Date.parse('2026-12-12T19:00:00Z');
Date.now=()=>simulated;
try{
 const today=daily.dailyDate(simulated),yesterday=daily.dailyDate(simulated-86400000);
 const self=crypto.randomUUID(),peer=crypto.randomUUID();
 const first=(score,extra={})=>({
  ...daily.newDaily('en',simulated-1000),runNumber:1,analyticsTracked:true,
  words:Array(score).fill('test'),finished:simulated,...extra
 });
 const player=(run,extra={})=>({name:'Private name',daily:{en:run},...extra});
 const save=profiles=>db.prepare("UPDATE arena SET data=? WHERE id='lobby'").run(JSON.stringify({
  queue:[],matches:[],administrator:{publicId:'admin',ownerUserId:'owner'},profiles
 }));
 const read=()=>JSON.parse(db.prepare("SELECT data FROM arena WHERE id='lobby'").get().data);
 async function dailyAction(token,action,extra={}){
  const response=await req(action,extra,token);
  assert.equal(response.status,200);
  return response.json();
 }
 const zero={total:0,lower:0,equal:0,bins:[]};
 const mine=first(5);
 save({[self]:player(mine)});
 assert.deepEqual((await dailyAction(self,'status')).comparison,{today:zero,overall:zero});
 save({
  [self]:player(mine),
  [peer]:player(first(0)),
  one:player(first(5)),two:player(first(5)),
  expired:player(first(31,{finished:undefined,deadline:simulated})),
  uncapped:player(first(1001)),
  previous:player(first(3,{date:yesterday})),
  retry:player(first(19,{finished:undefined,runNumber:2,previousFirst:{date:today,words:3}})),
  active:player(first(21,{finished:undefined})),
  returning:player(first(26,{finished:undefined,previousFirst:{date:yesterday,words:9}})),
  unknown:player(first(17,{runNumber:2})),untracked:player(first(7,{analyticsTracked:false})),
  admin:player(first(9),{name:'vecaid',publicId:'admin'}),banned:player(first(7),{ban:{at:1}}),
  bot:player(first(1)),agent:player(first(4),{agent:true}),
  other:{name:'Someone',daily:{es:first(8,{language:'es'})}}
 });
 const scores={
  today:{total:6,lower:2,equal:2,bins:[[0,1],[3,1],[5,2],[31,1],[1001,1]]},
  overall:{total:8,lower:3,equal:2,bins:[[0,1],[3,2],[5,2],[9,1],[31,1],[1001,1]]}
 };
 const before=read();
 const snapshot=await dailyAction(self,'status');
 assert.deepEqual(snapshot.comparison,scores);
 assert.deepEqual(read(),before,'Comparison must not settle or mutate other players’ expired runs');
 assert(!JSON.stringify(snapshot).includes('Private name'));
 const peerRetry=await dailyAction(peer,'retry',{runId:before.profiles[peer].daily.en.id});
 assert.equal(peerRetry.comparison,undefined);
 assert.equal(peerRetry.run.previousFirst,undefined);
 assert.deepEqual(read().profiles[peer].daily.en.previousFirst,{date:today,words:0});
 const candidate=words.find((word,i)=>word.startsWith(peerRetry.run.letter)&&word.length===6&&(Number(bits[i])&1));
 const answer=await dailyAction(peer,'word',{word:candidate,deadline:peerRetry.run.deadline});
 assert.equal(answer.run.words.length,1);
 assert.equal(answer.comparison,undefined);
 assert.deepEqual((await dailyAction(self,'status')).comparison,scores);
 const finishedRetry=await dailyAction(peer,'finish');
 assert.equal(finishedRetry.comparison.today.lower,0,'A retry result compares against other profiles only');
 assert.deepEqual((await dailyAction(self,'status')).comparison,scores,'Retry score never replaces the zero-word first score');
 const ownRetry=await dailyAction(self,'retry',{runId:mine.id});
 assert.equal(ownRetry.comparison,undefined);
 const ownResult=await dailyAction(self,'finish');
 assert.deepEqual(ownResult.comparison.today,{...scores.today,lower:0,equal:1},'Compare the requester’s actual retry score');
 // While the next first run is live, the previous day still supplies the
 // latest result. A new completed first run replaces it, never adding a vote.
 save({[self]:player(mine),[peer]:read().profiles[peer]});
 simulated+=86400000;
 const newDay=await dailyAction(peer,'start');
 assert.equal(newDay.run.runNumber,1);
 assert.equal(newDay.comparison,undefined);
 const observer=await dailyAction(self,'start');
 const current=await dailyAction(self,'finish',{runId:observer.run.id});
 const oldWinner={total:1,lower:0,equal:1,bins:[[0,1]]};
 assert.deepEqual(current.comparison,{today:zero,overall:oldWinner});
 const next=words.find((word,i)=>word.startsWith(newDay.run.letter)&&word.length===6&&(Number(bits[i])&1));
 const active=await dailyAction(peer,'word',{word:next,deadline:newDay.run.deadline});
 assert.equal(active.run.words.length,1);
 assert.deepEqual((await dailyAction(self,'status')).comparison.overall,oldWinner);
 simulated=active.run.deadline;
 const updated={total:1,lower:0,equal:0,bins:[[1,1]]};
 assert.deepEqual((await dailyAction(self,'status')).comparison,{today:updated,overall:updated});
 console.log('PASS: first-run comparisons handle ties, zeros, sparse high scores, exclusions, retries, live games, expiry and rollover without leaking identities.');
}finally{
 Date.now=realClock;
}
