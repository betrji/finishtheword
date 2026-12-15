import fs from 'node:fs';
import assert from 'node:assert/strict';
import Module, {createRequire} from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
Module._extensions['.ts'] = (m, file) => {
  const compilerOptions = {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2023};
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions}).outputText, file);
};

// Exercise the real score scheduler against a deterministic audio clock.
// Record scheduled attacks instead of requiring speakers or a browser.
let now = 0;
const tasks = new Set(), ticks = [], brushes = [];
globalThis.document = {hidden:false};
globalThis.performance = {now:() => now};
globalThis.setInterval = fn => { tasks.add(fn); return fn; };
globalThis.clearInterval = fn => tasks.delete(fn);
globalThis.setTimeout = fn => fn();
globalThis.AudioContext = class {
  state = 'running';
  get currentTime() { return now / 1000; }
  addEventListener() {}
  createGain() {
    return {
      context:this, gain:{cancelScheduledValues(){}, setTargetAtTime(){}},
      connect(target) { this.target = target; }, disconnect() {}
    };
  }
};
require('../lib/instruments.ts').Instruments = class {
  constructor(ac) { this.ac = ac; }
  music = 'music';
  effects = 'effects';
  levels() {}
  tone() {}
  pulse() {}
  tick(bus, at, note, level, accent) {
    ticks.push({target:bus.target, ms:Math.round(at * 1000), note, level, accent});
  }
  brush(bus, at, hz) {
    if (hz === 2500) brushes.push(Math.round(at * 1000));
  }
};
const audio = require('../lib/sounds.ts');
audio.unlockAudio();
assert.equal(audio.breathPeriodMs, 4000);

function run(music, effects, bonus = false) {
  audio.setAudioSwitches(music, effects);
  ticks.length = brushes.length = 0;
  const end = bonus ? 22000 : 20000;
  for (now = 0; now <= end; now += 20) {
    const deadline = bonus && now >= 16200 ? end : 20000;
    if (now % 100 === 0) audio.syncDailyMusic(100, now, deadline - now, 0, 2, music, effects);
    if (now % 40 === 0) for (const task of tasks) task();
    assert.equal(tasks.size, Number((music || effects) && now < end));
  }
  audio.stopDailyMusic();
}

for (const [music, effects] of [[true,true], [false,true], [true,false]]) {
  run(music, effects);
  assert.ok(ticks.every(t => t.target === (music ? 'music' : 'effects')));
  const accents = ticks.filter(t => t.accent);
  // The existing GO cue supplies the first downbeat when effects are enabled.
  assert.deepEqual(accents.map(t => t.ms), Array.from({length:20}, (_,i) => i * 1000).slice(+effects));
  assert.deepEqual(ticks.filter(t => !t.accent).map(t => t.ms), Array.from({length:10}, (_,i) => 10500 + 1000*i));
  assert.deepEqual(brushes, [17250,17750,18250,18750,19250,19750]);
  const level = ms => accents.find(t => t.ms === ms).level;
  assert.ok(level(9000) < level(10000) && level(10000) < level(15000) && level(15000) < level(17000));
}
run(false,false);
assert.equal(ticks.length, 0);
run(true,true,true);
assert.deepEqual(brushes, [19250,19750,20250,20750,21250,21750]);
assert.ok(ticks.find(t => t.ms === 17000).level < ticks.find(t => t.ms === 16000).level);
assert.equal(ticks.filter(t => t.accent).length, 21);
console.log('PASS: second boundaries, single-route audio, 10/5/3-second cues and time bonus relief.');
