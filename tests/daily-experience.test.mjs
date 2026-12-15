import fs from 'node:fs';
import Module,{createRequire} from 'node:module';
import assert from 'node:assert/strict';
import ts from 'typescript';
const require=createRequire(import.meta.url);
for(const ext of ['.ts','.tsx'])Module._extensions[ext]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2023,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);
const {createElement:element}=require('react');
const {renderToStaticMarkup:render}=require('react-dom/server');
const {dailyGoal}=require('../lib/daily');
const {chakras}=require('../app/daily/chakras');
const {AwardTrail,PoseGallery,dailyAchievement}=require('../app/daily/reward');
const {FloatingEntry,LetterHandoff}=require('../app/daily/letter-handoff');
const {default:ResultCard,resultText}=require('../app/result-card');
const prompt=render(element(LetterHandoff,{letter:'s',animate:false}));
const draft=value=>render(element(FloatingEntry,{letter:'s',inputRef:{current:null},id:'daily-word',label:'Your word',value,disabled:false}));
assert.match(prompt,/Start with<\/span><strong>S/);
assert.match(draft(''),/aria-describedby="daily-prompt daily-word-hint"/);
assert.doesNotMatch(draft(''),/game-tile|placeholder=/);
assert.equal(draft('sun').match(/game-tile/g)?.length,3);
assert.equal(chakras.length,dailyGoal);
const {default:HomeLotus,meanings,targetBounds}=require('../app/daily/home-lotus');
const {default:Ascent,LotusArt}=require('../app/daily/ascent');
const home=render(element(HomeLotus,{sound:false}));
const art=render(element(LotusArt));
assert.equal(art.match(/href="\/lotus\.webp"/g)?.length,1);
assert.match(home,/href="#ftw-lotus"/);
assert.equal(chakras.length,12);
assert.deepEqual([...home.matchAll(/aria-label="([^"]+) chakra"/g)].map(m=>m[1]),chakras.map(c=>c.name));
assert.equal(home.match(/tabindex="0"/gi)?.length,1);
assert.equal(new Set(chakras.map(c=>meanings[c.name][0])).size,12);
const poses=new Set();
for(const [i,c] of chakras.entries()){
  const count=i+1;
  const [theme,meaning]=meanings[c.name];
  assert.ok(theme.trim() && meaning.trim(),c.name);
  const {top,bottom}=targetBounds(i);
  assert.ok(top>=0 && top<c.y && c.y<bottom && bottom<=690,c.name);
  if(i)assert.equal(bottom,targetBounds(i-1).top,'adjacent hit areas share one edge');
  const preview=render(element(Ascent,{count:0,active:false,preview:count}));
  assert.ok(preview.includes('data-mudra="'+count+'"'));
  assert.equal(preview.match(/data-chosen="true"/g)?.length,1);
  assert.match(preview,/href="#ftw-lotus" clip-path=/);
  assert.doesNotMatch(preview,/lotus\.webp/);
  assert.doesNotMatch(preview,/data-lit="true"|data-current="true"|data-plume=/);
  const markup=render(element(PoseGallery,{count,sound:false}));
  const playing=render(element(Ascent,{count,active:true}));
  assert.doesNotMatch(markup+playing,/lotus-point|lotus-note|data-chosen="true"/);
  assert.equal(playing.match(/data-lit="true"/g)?.length,count);
  assert.match(markup,new RegExp('data-mudra="'+count+'"'));
  assert.equal(markup.includes('Next unlocked pose'),count>1);
  assert.ok(markup.includes(c.name));
  const hand=markup.match(/data-part="hand" transform="([^"]+)"/);
  assert.ok(hand);
  poses.add(hand[1]);
}
assert.equal(poses.size,dailyGoal);
console.log('PASS: all twelve home targets, meanings and preview poses stay independent of earned progress.');
for(const count of [0,1,7,11,12,13,999]){
  const outcome=dailyAchievement(count);
  const details={title:'Daily Chain',count,outcome,solved:count>=12,elapsedMs:20000,finalWord:'',longestWord:'',
    award:count>0?element(AwardTrail,{count}):null,nextPlay:element('button',null,'Play again')};
  const sheet=render(element(ResultCard,details));
  assert.ok(sheet.includes(outcome));
  assert.ok(sheet.indexOf('Play again')>sheet.indexOf('Words linked') && sheet.indexOf('Play again')<sheet.indexOf('Copy result'));
  assert.ok(sheet.includes('More ways to share'));
  assert.equal(sheet.match(/data-earned="true"/g)?.length??0,Math.min(count,dailyGoal));
  if(count>0)assert.ok(resultText(details).includes(outcome));
  if(count<12)assert.doesNotMatch(outcome,/lost|goal reached|all 12|galaxy/i);
}
console.log('PASS: separate cue and empty draft, unique hand positions, earned pose gallery, replay above sharing and uncapped score.');
const {default:ScoreComparison,terrain}=require('../app/daily/comparison');
const sample={total:12,lower:10,equal:1,bins:[[0,2],[2,8],[3,1],[16,1]]};
const empty={total:0,lower:0,equal:0,bins:[]};
function compare(today,overall=today){
  return render(element(ScoreComparison,{words:['tree','empire','evergreen'],language:'en',comparison:{today,overall},currentDay:true,firstRun:false}));
}
const chart=compare(sample);
assert.ok(chart.includes('Ahead of 83%'));
assert.ok(chart.includes('10 scored lower · 1 tied'));
assert.ok(chart.includes('Your retry vs. first runs on this English chain'));
assert.ok(chart.includes('+3s earned'));
assert.ok(chart.includes('2 of 12 other players reached 3 words'));
assert.ok(compare(empty,sample).includes('each player’s latest English first run'));
assert.ok(compare(empty).includes('Waiting for other English scores'));
assert.doesNotMatch(compare(empty),/score-hills|scored lower|Ahead of/);
const huge=terrain([[2,5],[100005,1]],7777);
assert.ok(huge.path.length<1200);
assert.ok(huge.xAt(7777)>0 && huge.xAt(100005)<=100);
assert.ok(huge.yAt(2)<huge.yAt(100005) && huge.yAt(4)===100);
assert.ok(terrain([],0).end===12);
console.log('PASS: accurate peer chart, log, bonus sum, no invented players and bounded chart generation.');

const {DailyAction,DailyReset,dailyAction,nextReset,remainingTime}=require('../app/daily/home-actions');
const day='2026-12-13';
const saved={id:'first',finished:123,date:day,runNumber:1};
assert.equal(dailyAction(null,day,true),'start');
assert.equal(dailyAction(saved,day,true),'retry');
assert.equal(dailyAction({...saved,runNumber:2},day,false),'locked');
assert.equal(dailyAction({...saved,runNumber:2},day,true),'retry');
assert.equal(dailyAction(saved,'2026-12-14',false),'start');
assert.equal(dailyAction({...saved,finished:undefined},day,false),'start');
for(const [date,iso] of [
  ['2026-03-07','2026-03-08T16:00:00Z'],
  ['2026-10-31','2026-11-01T17:00:00Z'],
  ['2026-12-31','2027-01-01T17:00:00Z']
])assert.equal(nextReset(date),Date.parse(iso));
assert.equal(remainingTime(1),'00:00:01');
assert.equal(remainingTime(3600000*24+1000),'24:00:01');
assert.equal(remainingTime(-50),'00:00:00');
const actionMarkup=action=>render(element(DailyAction,{action,busy:false,begin:()=>{}}));
assert.match(actionMarkup('start'),/Play Daily Chain/);
assert.match(actionMarkup('retry'),/Play again/);
assert.match(actionMarkup('locked'),/aria-disabled="true"/);
assert.match(actionMarkup('locked'),/aria-describedby="daily-availability"/);
const clock=render(element(DailyReset,{date:day,offset:Date.parse('2026-12-14T15:04:56Z')-Date.now(),refresh:()=>{}}));
assert.match(clock,/Come back tomorrow!/);
assert.match(clock,/01:55:04/);
console.log('PASS: Daily home buttons, timer, unlimited administrator and daylight-saving reset boundaries.');

const {flameShape}=require('../app/daily/flame');
const frame=t=>flameShape(t,1.97,1,46,23,191);
assert.notDeepEqual(frame(0),frame(.23));
assert.notDeepEqual(frame(1),flameShape(1,-1.97,-1,46,23,191));
let lastFrame;
for(let tick=0;tick<720;tick++){
  const paths=frame(tick/60);
  assert.equal(paths.length,5);
  const points=paths.join(' ').match(/-?\d+(?:\.\d+)?/g).map(Number);
  assert.ok(!paths.some(d=>/NaN|Infinity|undefined/.test(d)));
  if(lastFrame)assert.ok(points.every((v,i)=>Math.abs(lastFrame[i]-v)<4),'flame should flow continuously');
  lastFrame=points;
}
const fire=render(element(PoseGallery,{count:12,sound:false}));
assert.equal(fire.match(/data-plume=/g)?.length,18);
assert.equal(fire.match(/data-spark=/g)?.length,2);
console.log('PASS: smooth, asymmetric, layered flame geometry across 720 frames.');

const {finishBackdropReturn}=require('../app/atmosphere');
const finished=[];
const scene={getAnimations:()=>[
  transition('div','opacity'),transition('.atlas-atmosphere','background-color'),
  transition('div','transform'),transition('div','opacity',{}),{finish:()=>finished.push('unrelated')},
]};
function transition(selector,transitionProperty,parentElement=scene){
  return {transitionProperty,effect:{target:{parentElement,matches:s=>s===selector}},
    finish:()=>finished.push(transitionProperty)};
}
const originalDocument=globalThis.document;
try{
  globalThis.document={querySelector:selector=>selector==='.atlas-landscape'?scene:null};
  finishBackdropReturn();
  assert.deepEqual(finished,['opacity','background-color']);
}finally{
  if(originalDocument===undefined)delete globalThis.document;
  else globalThis.document=originalDocument;
}
console.log('PASS: returning home settles only the galaxy and atmosphere fades.');
