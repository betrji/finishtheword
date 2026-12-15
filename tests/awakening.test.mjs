import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import Module, {createRequire} from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
Module._extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(readFileSync(file,'utf8'), {
  compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2023}
}).outputText, file);
const {scenes, cueFor, sample, defaultShot, chime, hold, release, duration} = require('../lib/awakening/timeline.ts');
const {waveAt,figureSpace} = require('../lib/awakening/radiance.ts');
const {startScore} = require('../lib/awakening/score.ts');
const {chakras} = require('../app/daily/chakras.ts');
const close = (a,b) => Math.abs(a-b)<1e-8;

test('Scene starts and scrub targets select the right shot', () => {
  assert.deepEqual(scenes.map(s => s[1]), [0,1.5,3,4.5,6.5,8]);
  scenes.forEach(([,start,frame],i) => {
    if (i) assert.equal(cueFor(start-.001),i-1);
    assert.equal(cueFor(start),i);
    assert.equal(cueFor(frame),i);
  });
  assert.equal(cueFor(duration),scenes.length-1);
});

test('The scene marker and the musical breath never freeze or jump the camera, wind or light', () => {
  assert.ok(close(release-hold,.2));
  for (const [width,height] of [[1280,720],[390,844]]) for(const night of [false,true]) {
    const world = time => sample(time,width,height,{...defaultShot,night},1,{x:44,y:36,unit:1});
    const tracks = time => {
      const frame=world(time);
      return [frame.wind,frame.z,-figureSpace(frame).unit,waveAt(frame).ember];
    };
    for(const fps of [24,30,60,120]) {
      const dt=1/fps;
      let previous=tracks(hold-dt);
      for(let i=0;i*dt<=release-hold;i++){
        const time=hold+i*dt, current=tracks(time);
        current.forEach((value,k)=>assert.ok(value>previous[k], 'stationary track '+k+' at '+time));
        assert.equal(world(time).waveAge,0);
        previous=current;
      }
      // A single frame crossing 6.50 should have the same motion as its neighbors.
      const before=tracks(hold-dt), now=tracks(hold), after=tracks(hold+dt);
      now.forEach((value,k)=>{
        const ratio=(after[k]-value)/(value-before[k]);
        assert.ok(ratio>.84 && ratio<1.16, 'speed changed abruptly on track '+k);
      });
    }
    // Scrubbing back over the node restores the exact same shot.
    const first=world(hold);
    world(release+.5);
    assert.deepEqual(world(hold),first);
  }
});

test('Only the wave starts from rest, exactly on the downbeat',()=>{
  const at=time=>waveAt(sample(time,390,844,defaultShot,1,{x:195,y:420,unit:1}));
  assert.ok(at(chime(10)).ember>0 && at(chime(10)).ember<at(hold).ember);
  assert.equal(at(release).ember,1);
  assert.equal(at(release).radius,0);
  assert.equal(at(release).opacity,0);
  const dt=1/60;
  assert.ok(at(release+dt).radius<4);
  assert.ok(at(release+dt).opacity<.01);
  for(let i=1;i<=72;i++)assert.ok(at(release+i*dt).radius>at(release+(i-1)*dt).radius);
  assert.ok(at(release+.5).opacity>.9);
  assert.equal(at(release+.5).ember,0);
  assert.ok(close(at(8).elapsed,8-release));
});

// Capture event times on a non-zero audio clock without a browser or speakers.
function take(from, speed, night) {
  const events = [], bus = {};
  let cancelled = false;
  const time = t => 17+(t-from)/speed;
  function add(out,voice,at,length=0,pitch,shape) {
    assert.equal(out,bus);
    events.push({voice,at,end:at+length,pitch,shape});
  }
  const stop = startScore({
    ac:{currentTime:17},
    passage(channel) {
      assert.equal(channel,'music');
      return {bus,release:()=>{cancelled=true}};
    },
    tone:(out,pitch,at,length,gain,voice,pan,attack,shape)=>{
      assert.ok(gain>0 && gain<1 && Math.abs(pan)<=1);
      assert.ok(attack>0 && attack<length);
      add(out,voice,at,length,pitch,shape);
    },
    brush:(out,at,hz,length)=>add(out,'air',at,length),
    pulse:(out,at)=>add(out,'pulse',at)
  },from,speed,night);
  assert.equal(cancelled,false);
  stop();
  assert.equal(cancelled,from<duration);
  return {events,time};
}

test('The last of twelve notes rings across the scene boundary and into the wave, at all speeds', () => {
  const pitches = [50,54,57,59,62,64,66,69,71,74,76,78];
  assert.equal(pitches.length,chakras.length);
  for (const speed of [.25,.5,.75,1,1.25,1.5,2]) for (const night of [false,true]) {
    const {events,time} = take(0,speed,night);
    pitches.forEach((pitch,i) => {
      assert.ok(chime(i)<hold && (!i || chime(i)>chime(i-1)));
      assert.ok(events.some(e=>e.pitch===pitch && close(e.at,time(chime(i)))),chakras[i].name);
    });
    const bell = events.find(e=>e.voice==='bell' && e.pitch===78 && close(e.at,time(chime(11))));
    assert.equal(bell.shape,'ring');
    assert.ok(bell.end>=time(release+1), 'the final note must keep its long tail');
    assert.ok(events.every(e=>e.at<time(hold) || e.at>=time(release)), 'no fresh attack in the breath');
    assert.ok(events.every(e=>e.end<=time(duration)+1e-8));
    const chord = events.filter(e=>close(e.at,time(release)));
    assert.ok(chord.some(e=>e.voice==='pulse'));
    assert.ok(chord.some(e=>e.voice==='horn' && e.shape==='swell'));
    assert.ok(chord.some(e=>e.voice==='sine' && e.pitch===(night?35:38)));
  }
});

test('Resuming between the twelfth light and the wave keeps the harmony without restriking the bell', () => {
  for (const from of [6.49,hold,6.55,6.67]) {
    const {events,time}=take(from,1,false);
    const bed=events.filter(e=>e.at<time(release));
    assert.ok(bed.some(e=>e.pitch===66 && e.end>time(release)));
    assert.ok(bed.every(e=>e.shape==='swell' && close(e.at,time(from))));
    assert.equal(events.filter(e=>e.voice==='pulse' && close(e.at,time(release))).length,1);
  }
});

test('Seeking restores sustained voices without replaying past strikes', () => {
  const {events,time} = take(7.5,.75,true);
  const resumed = events.filter(e=>close(e.at,time(7.5)));
  assert.ok(resumed.length && resumed.every(e=>['bow','sine','vowel','horn'].includes(e.voice)));
  assert.ok(events.every(e=>e.at>=time(7.5) && e.voice!=='pulse'));
  assert.ok(events.some(e=>e.voice==='felt' && close(e.at,time(8))));
  assert.deepEqual(take(duration,1,false).events,[]);
});
