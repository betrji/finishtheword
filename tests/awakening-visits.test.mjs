import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {runInNewContext} from 'node:vm';
const js=ts.transpileModule(fs.readFileSync('lib/awakening/visits.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2023}}).outputText;
const {decideVisit,currentVisit,rememberIntro}=await import('data:text/javascript,'+encodeURIComponent(js));
const visit=(path='/',reduced=false)=>decideVisit(new URL(path,'https://finishtheword.com'),reduced);

const introBootstrap=fs.readFileSync('app/layout.tsx','utf8').match(/__html:`([^`]+)`/)[1];

function tab(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}

function open(storage,{nav='navigate',path='/',motion='full',reduce=false}={}){
  const document={documentElement:{dataset:{motion}}};
  const env={document,location:new URL(path,'https://finishtheword.com'),sessionStorage:storage,matchMedia:()=>({matches:reduce})};
  Object.assign(globalThis,env);
  runInNewContext(introBootstrap,{
    ...env,window:{addEventListener(){}},
    localStorage:{getItem:key=>key==='arena-motion'?motion:null},
    performance:{getEntriesByType:()=>[{type:nav}]},setTimeout:()=>0,
  });
  return document.documentElement.dataset;
}

test('Only the first eligible visit in a tab starts the film',()=>{
  const session=tab();
  assert.equal(open(session).awPending,'');
  assert.equal(currentVisit(),'full');
  assert.equal(currentVisit(),'full');
  rememberIntro();
  assert.equal(currentVisit(),'skip');
  for(const nav of ['reload','navigate','back_forward']){
    assert.equal(open(session,{nav}).awPending,undefined);
    assert.equal(currentVisit(),'skip');
  }
  assert.equal(open(tab()).awPending,'');
  assert.equal(currentVisit(),'full');
});

test('Reloads skip the film even before it mounts or when storage is disabled',()=>{
  const session=tab();
  open(session);
  assert.equal(open(session,{nav:'reload'}).awPending,undefined);
  assert.equal(currentVisit(),'skip');
  const blocked={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
  open(blocked);
  assert.equal(currentVisit(),'full');
  rememberIntro();
  for(const nav of ['reload','back_forward']){
    assert.equal(open(blocked,{nav}).awPending,undefined);
    assert.equal(currentVisit(),'skip');
  }
});

test('Deep links and blocked launches do not consume the intro',()=>{
  const session=tab();
  assert.equal(open(session,{path:'/?room=ABCD'}).awPending,undefined);
  assert.equal(currentVisit(),'skip');
  open(session);
  assert.equal(currentVisit(),'full');
  open(session,{path:'/?utm_source=social'});
  assert.equal(currentVisit(),'full');
  assert.equal(visit('/?visit=return'),'full');
});

test('Reduced motion uses a fade on first view and skips it on refresh',()=>{
  const session=tab();
  const data=open(session,{motion:'system',reduce:true});
  assert.equal(data.awPending,undefined);
  assert.equal(currentVisit(),'fade');
  data.motion='full';
  assert.equal(currentVisit(),'full');
  data.motion='reduced';
  assert.equal(currentVisit(),'fade');
  rememberIntro();
  open(session,{motion:'reduced',nav:'reload'});
  assert.equal(currentVisit(),'skip');
});

test('Invites, gameplay and other destinations take precedence',()=>{
  for(const path of ['/arena','/daily','/cinematic-preview','/?room=ABCD','/?visit=first&watch=1','/#multiplayer','/?game=1','/?lang=es','/?view=community','/?match=5','/?invite=now','/?play=daily']){
    assert.equal(visit(path),'skip',path);
    assert.equal(visit(path,true),'skip',path);
  }
});
