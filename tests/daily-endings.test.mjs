import fs from 'node:fs';
import assert from 'node:assert/strict';
import Module, {createRequire} from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
Module._extensions['.ts'] = (m, file) => {
  const compilerOptions = {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2023};
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions}).outputText, file);
};

// Keep the real instruments and envelopes. Inspect the source schedules
// and connections without relying on audio hardware or a wall clock.
const voices = [], gains = [];
let now = 0;
function check(...values) { for (const v of values) assert.ok(Number.isFinite(v)); }
function param() {
  return {
    setValueAtTime:check, linearRampToValueAtTime:check, exponentialRampToValueAtTime:check,
    setTargetAtTime:check, cancelScheduledValues:check
  };
}
function node() {
  return {
    outputs:[], frequency:param(), detune:param(), gain:param(), pan:{}, delayTime:{}, Q:{},
    ratio:{}, knee:{}, threshold:{}, attack:{}, release:{},
    connect(other) { this.outputs.push(other); return other; },
    disconnect() { this.outputs.length = 0; },
    setPeriodicWave() {},
    start(at) { check(at); this.at = at; voices.push(this); },
    stop(end) { check(end); this.end = end; }
  };
}
globalThis.document = {hidden:false};
globalThis.setTimeout = fn => fn();
globalThis.AudioContext = class {
  state = 'running';
  get currentTime() { return now; }
  destination = node();
  sampleRate = 48000;
  createGain() { const gain = node(); gains.push(gain); return gain; }
  createDelay = node;
  createStereoPanner = node;
  createBiquadFilter = node;
  createOscillator = node;
  createBufferSource = node;
  createDynamicsCompressor = node;
  createPeriodicWave() { return {}; }
  createBuffer() { return {getChannelData:() => new Float32Array(100)}; }
  addEventListener() {}
};
const audio = require('../lib/sounds.ts');
const {dailyNoteMs, dailyReleaseMs} = require('../lib/daily-cadence.ts');
audio.unlockAudio();
const [, effects, music] = gains;
const pitch = v => Math.round(69 + 12 * Math.log2(v.frequency.value / 440));
function play(words) {
  voices.length = 0;
  audio.playDailyEnding(words);
  return voices.filter(v => v.frequency.value);
}
function checkBus(output) {
  assert.ok(voices.length > 0);
  for (const voice of voices) {
    let source = voice;
    while (source !== output) {
      assert.equal(source.outputs.length, 1, 'no direct echo or other path can bypass cancellation');
      source = source.outputs[0];
    }
  }
}

function checkChoreography(notes, count) {
  for (let i = 0; i < Math.min(count, 12); i++) {
    assert.ok(notes.some(n => Math.abs(n.at * 1000 - dailyNoteMs(i, count)) < .01));
  }
  assert.ok(notes.some(n => pitch(n) === 38 && Math.abs(n.at * 1000 - dailyReleaseMs(count)) < .01));
}
let previous = 0;
for (let count = 0; count < 12; count++) {
  const notes = play(count);
  assert.ok(notes.length > previous);
  checkChoreography(notes, count);
  const reply = notes.filter(n => n.at * 1000 >= dailyReleaseMs(count) - .01 && pitch(n) >= 62);
  assert.deepEqual(reply.slice(0, 5).map(pitch), [62,64,66,69,74]);
  previous = notes.length;
  checkBus(music);
}
const win = play(12);
checkChoreography(win, 12);
assert.ok(win.some(v => pitch(v) === 38 && Math.abs(v.at - 2.62) < .001));
assert.ok(!win.some(v => v.at > 2 && v.at < 2.6));
assert.ok(win.some(v => v.end > 6.5));
assert.ok(play(17).length > win.length);
checkBus(music);
now = .2;
audio.stopDailyEnding();
assert.ok(voices.every(v => v.end < .29), 'replay also stops the scheduled victory resolution');
for (const v of voices) v.onended();

const leads = new Set();
for (let i = 1; i <= 12; i++) {
  voices.length = 0;
  audio.acceptedSound(2,i);
  leads.add(pitch(voices[0]));
  checkBus(effects);
  assert.ok(voices.length <= 6, 'a bonus cannot stack multiple flourishes');
}
assert.equal(leads.size,12);
audio.setAudioSwitches(false,true);
assert.equal(play(0).length,4);
assert.equal(play(12).length,6);
checkBus(effects);
audio.setAudioSwitches(true,false);
voices.length = 0;
audio.acceptedSound(1,3);
checkBus(music);
assert.ok(play(12).length > 6);
checkBus(music);
audio.setMix({...audio.defaultLevels, muted:true});
assert.equal(play(12).length,0);
audio.setMix(audio.defaultLevels);
audio.setAudioSwitches(false,false);
assert.equal(play(6).length,0);
audio.setAudioSwitches(true,true);
audio.dailyResultSound(false);
assert.deepEqual(voices.map(pitch),[69,66,64,59,62], 'multiplayer outcome is unchanged');
console.log('PASS: all twelve unlocks, cadence growth, victory, cancellation, mute and effect-only routing.');
