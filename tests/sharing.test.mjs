import fs from 'node:fs';
import Module,{createRequire} from 'node:module';
import assert from 'node:assert/strict';
import ts from 'typescript';
const require=createRequire(import.meta.url);
for(const ext of ['.ts','.tsx'])Module._extensions[ext]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2023,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);
const React=require('react'),original={useState:React.useState,useRef:React.useRef,useEffect:React.useEffect},telemetry=require('../lib/telemetry.ts'),events=[];
telemetry.trackEvent=name=>events.push(name);
const ResultCard=require('../app/result-card.tsx').default,{resultText,resultRows}=require('../app/result-card.tsx');
const daily={
 title:'Daily chain · 2026-12-11 · EN',outcome:'Goal reached!',count:15,
 solved:true,elapsedMs:23000,goalElapsedMs:18500,dailyStreak:2,
 finalWord:'',longestWord:'',url:'https://finishtheword.com/daily?lang=en'
};
const dailyText=resultText(daily);
assert(dailyText.includes('15 words · 3 beyond the goal'));
assert(dailyText.includes('12 in 18.50s · 23.00s played'));
assert(dailyText.includes('2-day streak'));
assert(!dailyText.includes('15/12'));
assert(dailyText.endsWith(daily.url));
const huge=resultText({...daily,count:1000});
assert(huge.includes('1000 words'));
assert(huge.length<280);
assert.equal(huge.split('🟩').length-1,12);
const legacy=resultText({...daily,count:12,goalElapsedMs:undefined});
assert(legacy.includes('Solved 12/12 words'));
assert(legacy.includes('12 in 23.00s'));
const attempt=resultText({...daily,count:11,solved:false,goalElapsedMs:undefined});
assert(attempt.includes('Linked 11/12 words'));
assert(attempt.includes('23.00s played'));
assert(!attempt.includes('12 in'));
const markup=require('react-dom/server').renderToStaticMarkup(React.createElement(ResultCard,daily));
assert(markup.includes('Words linked</span><b>15</b>'));
assert(markup.includes('Time played</span><b>23.00s</b>'));
assert(markup.includes('12 in 18.50s'));
console.log('PASS: uncapped Daily Chain results and bounded captions show the actual time to goal and total time, including historical wins.');
let state=[],refs=[],cursor=0,refCursor=0;
React.useState=initial=>{const i=cursor++;if(!(i in state))state[i]=initial;return[state[i],value=>state[i]=value]};
React.useRef=initial=>refs[refCursor++]??={current:initial};
React.useEffect=fn=>fn();
const props={title:'Finish the Word',outcome:'You won!',finalWord:'eagle',longestWord:'education',longestLabel:'Your longest word',count:5,detail:'You played 2',match:{you:0,winner:0,playerCount:2,practice:false,words:[{word:'apple',player:1},{word:'ear',player:0},{word:'rose',player:1},{word:'education',player:0},{word:'eagle',player:1}]}};
const nodes=node=>!node||typeof node!=='object'?[]:[node,...React.Children.toArray(node.props?.children).flatMap(nodes)];
const render=(details=props)=>{cursor=0;refCursor=0;return ResultCard(details)};
const button=(kind='copy-result')=>{render();return nodes(render()).find(n=>n.type==='button'&&n.props.className.includes(kind))};
const flush=async()=>{await Promise.resolve();await Promise.resolve()};
const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
const navigatorIs=value=>Object.defineProperty(globalThis,'navigator',{configurable:true,value});
try{
 let release,calls=0;
 navigatorIs({share:async data=>{calls++;assert.equal(data.text,resultText(props));await new Promise(resolve=>release=resolve)}});
 assert(button().props.className.includes('is-inviting'));
 button('share-result').props.onClick();button().props.onClick();assert.equal(calls,1);assert(button().props.disabled);assert.equal(events.length,0);
 release();await flush();assert.equal(button().props.disabled,false);assert.equal(state[0],'Shared.');assert.deepEqual(events,['result_share']);assert(!button().props.className.includes('is-inviting'));
 navigatorIs({share:async()=>{throw Object.assign(new Error('Canceled'),{name:'AbortError'})}});
 button('share-result').props.onClick();await flush();assert.equal(state[0],'Sharing canceled.');assert.equal(events.length,1);
 let copied='';navigatorIs({clipboard:{writeText:async text=>{copied=text}},share:()=>{throw Error('Copy must not open the share sheet')}});
 button().props.onClick();await flush();assert.equal(copied,resultText(props));assert(state[0].startsWith('Copied!'));assert.equal(events.length,2);assert(copied.includes('Your longest word: education'));assert(copied.endsWith('https://finishtheword.com/?from=result'));assert(copied.includes('⬜🟩⬜🟩⬜'));
 navigatorIs({clipboard:{writeText:async()=>{throw Error('Denied')}}});
 button().props.onClick();await flush();assert(state[0].includes('copy your result below'));const fallback=nodes(render()).find(n=>n.type==='textarea');assert(fallback.props.readOnly);assert.equal(fallback.props.value,resultText(props));let selected=false;fallback.props.onFocus({currentTarget:{select(){selected=true}}});assert(selected);assert.equal(events.length,2);assert.equal(button().props.disabled,false);assert.equal(button('share-result'),undefined);
 assert.deepEqual(resultRows({...props.match,words:[]}),[]);
 const long={...props.match,playerCount:5,words:Array.from({length:41},(_,i)=>({word:'word'+i,player:i%5}))};
 const rows=resultRows(long);assert.equal(rows.length,3);assert(rows.every(row=>Array.from(row).length===8));assert.equal(rows.join('').split('🟩').length-1,long.words.slice(-24).filter(w=>w.player===0).length);
 assert(resultText({...props,match:long}).includes('Last 24 moves'));assert(!resultText({...props,match:{...props.match,practice:true}}).includes('I got the last word!'));
 assert(!resultText({...props,finalWord:'shit',longestWord:'shit'}).includes('shit'));
 const canvas={getContext:()=>ctx,toBlob:done=>done(new Blob(['test']))},painted=[];
 const ctx={canvas,fillText:text=>painted.push(text),fillRect(){},drawImage(){},beginPath(){},arc(){},stroke(){},fill(){}};
 let background='',caption='';
 globalThis.Image=class {naturalWidth=1672;naturalHeight=941;async decode(){background=this.src}};
 globalThis.document={createElement:()=>canvas};
 try {
  navigatorIs({canShare:()=>true,share:async data=>{caption=data.text}});
  nodes(render(daily)).find(n=>n.props?.className==='instagram-result').props.onClick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(background,'/galaxy.webp');
  assert.equal(caption,dailyText);
  assert(painted.includes('15'));
  assert(painted.includes('12 in 18.50s · 23.00s played'));
  assert.equal(events.length,3);
 } finally {delete globalThis.document;delete globalThis.Image}
 console.log('PASS: explicit copy even with native sharing, native-share success/cancellation, one in-flight action, honest bounded 2–5-player emoji chains, practice distinction, censorship, selectable fallback, pulse stops after success, and analytics only after successful sharing.');
}finally{Object.assign(React,original);if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator}
