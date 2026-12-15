import { beatSeconds, Instruments, type Levels, type Passage } from './instruments';
import { dailyLeadInMs, dailyNoteMs, dailyReleaseMs } from './daily-cadence';

export const breathPeriodMs = beatSeconds * 8 * 1000;
export const defaultLevels: Levels = { master: 85, music: 68, effects: 78, muted: false };
const mixerKey = 'ftw-audio-mix';
let mix: Levels | undefined;
let musicOn = true;
let effectsOn = true;
let instruments: Instruments | undefined;

export function readMix(): Levels {
  if (mix) return mix;
  const levels = { ...defaultLevels };
  try {
    const stored = JSON.parse(localStorage.getItem(mixerKey) || '{}');
    for (const key of ['master', 'music', 'effects'] as const) {
      if (Number.isFinite(stored[key])) levels[key] = Math.max(0, Math.min(100, stored[key]));
    }
    levels.muted = stored.muted === true;
  } catch { /* A storage restriction still permits a session mix. */ }
  mix = levels;
  return levels;
}

export function setMix(levels: Levels) {
  mix = levels;
  try { localStorage.setItem(mixerKey, JSON.stringify(levels)); } catch {}
  instruments?.levels(levels, musicOn, effectsOn);
  reconcileTransport();
}

export function setAudioSwitches(music: boolean, effects: boolean) {
  musicOn = music;
  effectsOn = effects;
  instruments?.levels(readMix(), musicOn, effectsOn);
  reconcileTransport();
}

// The intro may try during mount. Browsers can defer resume until a gesture.
export function unlockAudio() {
  try {
    if (!instruments) {
      const ac = new AudioContext({ latencyHint: 'interactive' });
      instruments = new Instruments(ac);
      instruments.levels(readMix(), musicOn, effectsOn);
      ac.addEventListener('statechange', reconcileTransport);
    }
    const { ac } = instruments;
    if (ac.state !== 'running') void ac.resume().catch(() => {});
    else reconcileTransport();
  } catch { /* Audio is optional on this device. */ }
}

// The intro shares the music bus, volume controls and master limiter.
// A suspended context is usable only after it reports that it is running.
export function introInstruments() {
  const levels = readMix();
  if (!musicOn || levels.muted || !levels.master || !levels.music) return;
  unlockAudio();
  return instruments;
}

// Ten measures fit one unextended Daily Chain. A common D major / B minor
// palette connects the opening motif to the brighter inversion after word 12.
const meadow = [
  [35, 54, 57, 62, 73], [31, 55, 59, 62, 69],
  [30, 54, 57, 62, 76], [33, 52, 57, 62, 71],
  [35, 54, 57, 62, 76], [31, 55, 59, 62, 73],
  [28, 52, 55, 62, 71], [33, 52, 57, 61, 74],
];
const beyond = [
  [26, 54, 57, 64, 73], [25, 52, 57, 61, 71],
  [35, 54, 59, 62, 76], [31, 55, 59, 64, 74],
  [30, 54, 57, 62, 76], [28, 55, 59, 62, 78],
  [31, 55, 59, 64, 69], [33, 52, 57, 62, 71],
];

type Session = {
  start: number;
  origin: number;
  pressure: number;
  words: number;
  hearts: number;
  enabled: boolean;
} & ({ mode: 'match' } | { mode: 'daily'; duration: number; timerSound: boolean; bonusAt: number });
let session: Session | undefined;
let transport: { bus: GainNode; interval: ReturnType<typeof setInterval>; nextStep: number; music: boolean } | undefined;

export function getBeatPhase() {
  return Math.max(0, performance.now() - (session?.origin ?? 0)) / (beatSeconds * 1000);
}

function harmony(beat: number) {
  const cosmic = session?.mode === 'daily' && session.words > 12;
  const bar = Math.floor(beat / 4) % meadow.length;
  return (cosmic ? beyond : meadow)[bar];
}

function scheduleEighth(synth: Instruments, game: Session, out: GainNode, step: number, when: number) {
  const index = step % 8;
  const chord = harmony(step / 2);
  const [bass, low, middle, high, shine] = chord;
  const daily = game.mode === 'daily';
  const sky = daily && game.words > 12;
  const progress = Math.min(1, game.words / (daily ? 12 : 24));
  const energy = Math.min(1, progress + game.pressure * .35);
  const width = sky ? .86 : .54;
  const bar = Math.floor(step / 8);
  if (index === 0) {
    synth.tone(out, low, when, 3.3, .049, 'bow', -width, .46);
    synth.tone(out, high, when, 3.5, .04, 'sine', width, .55);
    synth.brush(out, when, 1200, 1.65, .024, bar % 2 ? -.47 : .47);
    if (energy >= .15) synth.tone(out, bass, when, 3, .107, 'sine', 0, .075);
    if (energy >= .44) synth.tone(out, middle, when, 3.6, .03, 'vowel', width, .54);
    if (energy >= .73) synth.tone(out, shine - 12, when, 3.24, .036, 'vowel', -width, .49);
  }

  // Piano outlines the same three-note figure on alternating measures.
  if (index === 0 || index === 3 || (index === 6 && energy > .15)) {
    const motif = bar % 2 ? [shine, middle + 12, high + 12] : [low + 12, high + 12, shine];
    const tone = index === 0 ? motif[0] : index === 3 ? motif[1] : motif[2];
    synth.tone(out, tone, when, 1.58, .067 - index * .004, 'felt', index === 3 ? .3 : -.25);
  }
  if (!daily && energy >= .25 && index % (energy < .65 ? 4 : 2) === 0) {
    synth.pulse(out, when, .061 + .054 * energy);
  }
  if (energy >= .44 && index % 4 === 2) {
    synth.brush(out, when, 1760, .22, .061);
    synth.tone(out, bass + 12, when, .46, .05, 'felt');
  }
  if (energy >= .62 && index % 2 === 1) {
    const pan = index % 4 === 1 ? width : -width;
    const note = [middle, high, low, shine - 12][(index - 1) / 2];
    synth.tone(out, note + 12, when, .65, .036, 'bell', pan);
    synth.brush(out, when, 4400, .1, .025 + game.pressure * .015, pan);
  }
  if (sky && index % 2 === 0) {
    synth.tone(out, [high, middle, low, middle][index / 2] + 24, when, 1.13, .024, 'bell', width * Math.sin(step));
  }
}

// One clock, sent through the score or, with music off, through effects.
// Evaluate urgency at the scheduled strike, including newly earned seconds.
function scheduleClock(synth: Instruments, out: GainNode, step: number, when: number,
                       left: number, sinceBonus: number) {
  const subdivision = step % 4;
  if (subdivision === 0) {
    const [, , , high] = harmony(step / 2);
    const level = left > 10 ? .105 : left > 5 ? .135 : left > 3 ? .16 : .19;
    // Let the bonus flourish through without interrupting the underlying beat.
    const gain = level * (1 - .38 * Math.exp(-Math.max(0, sinceBonus) / 375));
    synth.tick(out, when, high + 12, gain, true);
    synth.pulse(out, when, gain);
    if (left <= 5) synth.tone(out, high + 24, when, .36, gain * .41, 'bell', 0, .005);
  } else if (subdivision === 2 && left <= 10) {
    const middle = harmony(step / 2)[2];
    synth.tick(out, when, middle + 12, left > 5 ? .06 : .093, false);
    if (left <= 5) synth.pulse(out, when, .105);
  } else if (left <= 3) {
    synth.brush(out, when, 2500, .137, .104, subdivision === 1 ? -.29 : .29);
  }
}

function schedule() {
  if (!instruments || !transport || !session) return;
  const eighth = beatSeconds / 2;
  const phase = (performance.now() - session.origin) / (eighth * 1000);
  // After waking from a background tab, skip elapsed notes rather than
  // replaying them all on the next frame.
  transport.nextStep = Math.max(transport.nextStep, Math.ceil(phase - .24));
  while ((transport.nextStep - phase) * eighth < .12) {
    const when = instruments.ac.currentTime + Math.max(0, transport.nextStep - phase) * eighth;
    const step = transport.nextStep++;
    if (session.mode === 'daily') {
      const elapsed = step * eighth * 1000;
      const left = (session.duration - elapsed) / 1000;
      if (left <= 0) return;
      // GO already has its own downbeat when sound effects are enabled.
      if (step || !session.timerSound || !ready()) {
        scheduleClock(instruments, transport.bus, step, when, left, elapsed - session.bonusAt);
      }
    }
    if (transport.music) scheduleEighth(instruments, session, transport.bus, step, when);
  }
}

function fadeTransport() {
  if (!transport) return;
  const { bus, interval } = transport;
  clearInterval(interval);
  const now = bus.context.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setTargetAtTime(0, now, .032);
  setTimeout(() => bus.disconnect(), 225);
  transport = undefined;
}

function reconcileTransport() {
  const levels = readMix();
  const music = !!(session?.enabled && levels.music && musicOn);
  const timer = session?.mode === 'daily' && session.timerSound && effectsOn && levels.effects;
  if (!instruments || instruments.ac.state !== 'running' || (!music && !timer) ||
      levels.muted || !levels.master || document.hidden) {
    fadeTransport();
    return;
  }
  if (transport?.music === music) return;
  const nextStep = transport?.nextStep ?? 0;
  fadeTransport();
  const bus = instruments.ac.createGain();
  bus.connect(music ? instruments.music : instruments.effects);
  transport = { bus, interval: setInterval(schedule, 40), nextStep, music };
  schedule();
}

function hush(duration: number) {
  if (!transport?.music) return;
  const { bus } = transport;
  const now = bus.context.currentTime;
  const gain = bus.gain;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(.08, now, .035);
  gain.setTargetAtTime(1, now + duration, .19);
}

export function setBattleMusic(enabled: boolean, pressure = 0, words = 0) {
  if (!enabled) {
    if (session?.mode === 'match') {
      session = undefined;
      fadeTransport();
    }
    return;
  }
  if (session?.mode !== 'match') stopDailyEnding();
  const origin = session?.mode === 'match' ? session.origin : performance.now();
  session = { mode: 'match', start: 0, origin, pressure, words, hearts: 2, enabled };
  reconcileTransport();
}

export function syncDailyMusic(start: number, elapsed: number, remaining: number, words: number,
                               hearts: number, music: boolean, sound: boolean) {
  const duration = elapsed + remaining;
  const origin = performance.now() - elapsed;
  if (session?.mode !== 'daily' || session.start !== start) {
    stopDailyEnding();
    fadeTransport();
    session = { mode: 'daily', start, origin, duration, timerSound: sound, bonusAt: -Infinity,
                words, hearts, enabled: music, pressure: 0 };
  }
  if (hearts < session.hearts) {
    hush(.43);
    if (sound) phrase([57, 62], .07, .63, .045);
  }
  if (session.words < 12 && words >= 12) hush(.22);
  if (session.words <= 12 && words > 12 && instruments && transport?.music) {
    const time = instruments.ac.currentTime;
    instruments.tone(transport.bus, 62, time, 3.2, .055, 'vowel', -.91, .28);
    instruments.tone(transport.bus, 69, time, 3.4, .051, 'bow', .91, .4);
  }
  session.hearts = hearts;
  session.words = words;
  if (duration > session.duration && remaining > 0) session.bonusAt = elapsed;
  session.duration = duration;
  session.origin = origin;
  session.pressure = Math.max(0, 1 - remaining / 10000);
  session.enabled = music && remaining > 0;
  session.timerSound = sound && remaining > 0;
  reconcileTransport();
}

export function stopDailyMusic() {
  if (session?.mode !== 'daily') return;
  session = undefined;
  fadeTransport();
}

function ready() {
  if (!instruments || instruments.ac.state !== 'running' || document.hidden) return;
  const levels = readMix();
  if (effectsOn && !levels.muted && levels.master && levels.effects) return instruments;
}

let keyIndex = 0;
export function typingSound(remote = false) {
  const synth = ready();
  if (!synth) return;
  const chord = harmony(getBeatPhase());
  const degree = [1, 2, 3, 2, 4, 3, 2, 1][keyIndex++ % 8];
  synth.key(chord[degree] + (remote ? 0 : 12), remote);
}

export function interactionSound() {
  const synth = ready();
  if (!synth) return;
  const now = synth.ac.currentTime;
  synth.tone(synth.effects, 69, now, .125, .031, 'felt');
  synth.brush(synth.effects, now, 1800, .055, .018);
}

let lastAudition = -1;
export function previewMusic() {
  const synth = instruments;
  if (!synth || synth.ac.state !== 'running' || transport || !musicOn) return;
  const now = synth.ac.currentTime;
  if (now - lastAudition < .5) return;
  lastAudition = now;
  synth.tone(synth.music, 54, now, 1.6, .065, 'bow', -.45, .3);
  synth.tone(synth.music, 69, now, 1.4, .067, 'felt');
  synth.tone(synth.music, 74, now + beatSeconds / 4, 1.2, .056, 'bell', .38);
}

function phrase(notes: number[], spacing: number, length: number, level: number, delay = 0) {
  const synth = ready();
  if (!synth) return;
  const start = synth.ac.currentTime + delay;
  for (const [i, note] of notes.entries()) {
    const pan = i % 2 === 0 ? -.24 : .24;
    synth.tone(synth.effects, note, start + i * spacing, length, level, i === 0 ? 'felt' : 'bell', pan);
  }
}

function resolution(delay: number) {
  const synth = ready();
  if (!synth) return;
  const time = synth.ac.currentTime + delay;
  synth.tone(synth.effects, 38, time, 2.7, .125, 'sine', 0, .065);
  synth.tone(synth.effects, 54, time, 2.8, .065, 'bow', -.69, .26);
  synth.tone(synth.effects, 57, time, 2.9, .05, 'vowel', .72, .4);
  phrase([62, 69, 74, 78, 81, 88], beatSeconds / 6, 1.94, .082, delay);
}

let unlock: Passage | undefined;
let ending: Passage | undefined;

function musicReady() {
  if (!instruments || instruments.ac.state !== 'running' || document.hidden) return;
  const levels = readMix();
  if (musicOn && !levels.muted && levels.master && levels.music) return instruments;
}

// The same pentatonic climb returns in the closing melody. Each earned
// point has its own pitch. Bonuses ornament that phrase instead of adding
// another independent fanfare.
const ascent = [50, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78];
// Audition one step of the climb without starting the transport or awarding a word.
export function chakraChime(index: number) {
  const synth = ready();
  if (!synth || ascent[index] === undefined) return;
  const now = synth.ac.currentTime;
  synth.tone(synth.effects, ascent[index], now, .82, .047, 'felt');
  synth.tone(synth.effects, ascent[index]+12, now+.055, .69, .016, 'bell', .18);
}

function unlockSound(count: number, bonus: number) {
  const effects = ready();
  const synth = effects ?? musicReady();
  if (!synth) return;
  unlock?.release();
  unlock = synth.passage(effects ? 'effects' : 'music');
  const out = unlock.bus;
  const now = synth.ac.currentTime;
  const level = effects ? .092 : .066;
  const index = count > 12 ? 6 + (count - 13) % 5 : Math.max(0, count - 1);
  const lead = ascent[index];
  const pan = count % 2 ? -.32 : .32;
  synth.tone(out, lead, now, .96, level, 'felt', pan);
  if (count === 12) {
    synth.tone(out, 38, now + .16, 1.9, .114, 'sine', 0, .055);
    synth.tone(out, 57, now + .16, 1.93, .055, 'vowel', -.72, .27);
    synth.tone(out, 66, now + .16, 1.82, .05, 'bow', .72, .23);
    synth.tone(out, 81, now + .16, 1.55, level, 'bell', -pan);
    synth.tone(out, 86, now + .32, 1.83, level * .8, 'bell', pan);
    return;
  }
  const answer = ascent[index + 1];
  synth.tone(out, answer, now + .09, .79, level * .78, 'bell', -pan);
  if (count >= 3) synth.tone(out, lead - 12, now, 1.1, level * .5, 'felt');
  if (count >= 7) synth.tone(out, answer - 12, now + .08, 1.32, level * .37, 'vowel', pan, .22);
  if (bonus > 0) synth.tone(out, lead + 12, now + .17, .68, level * .57, 'bell', pan);
  if (bonus > 1) synth.tone(out, answer + 12, now + .23, .78, level * .48, 'bell', -pan);
}

export function acceptedSound(bonusSeconds = 0, dailyWords?: number) {
  if (dailyWords !== undefined) return unlockSound(dailyWords, bonusSeconds);
  const chord = harmony(getBeatPhase());
  const degree = (session?.words ?? 0) % 3 + 1;
  const note = chord[degree] + 12;
  phrase([note, chord[4]], .065, .75, .081);
  if (bonusSeconds === 1) phrase([chord[3] + 12], 0, .84, .064, .125);
  if (bonusSeconds === 2) phrase([chord[2] + 12, chord[3] + 12, chord[4] + 12], .065, .99, .071, .12);
}

export function rejectedSound() {
  phrase([62, 61], .087, .32, .061);
}

function lifeSound() {
  const synth = ready();
  if (!synth) return;
  synth.pulse(synth.effects, synth.ac.currentTime, .14);
  phrase([57, 54, 47], .091, .95, .08);
}

export function explosionSound() {
  hush(.43);
  lifeSound();
}

export function timeWarningSound() {
  phrase([69, 69], beatSeconds / 4, .28, .079);
}

export function rematchCountdownSound(seconds: number) {
  if (seconds < 1 || seconds > 3) return;
  phrase(seconds === 1 ? [69, 74] : [seconds === 2 ? 66 : 62], .09, .4, .065);
}

export function dailyStartSound(go: boolean) {
  stopDailyEnding();
  const synth = ready();
  if (!synth) return;
  synth.pulse(synth.effects, synth.ac.currentTime, go ? .13 : .087);
  phrase(go ? [62, 69, 78] : [69], .058, .48, .076);
}

export function dailyResultSound(won: boolean, delay = 0) {
  if (!won) phrase([69, 66, 64, 59, 62], beatSeconds / 4, 1.5, .087, delay);
  else resolution(delay);
}

export function stopDailyEnding() {
  unlock?.release();
  ending?.release();
  unlock = ending = undefined;
}

function ripple(synth: Instruments, out: GainNode, time: number, notes: number[],
                spacing: number | ((i: number) => number), level: number, width: number) {
  notes.forEach((note, i) => {
    const pan = width * (2 * i / Math.max(1, notes.length - 1) - 1);
    const offset = typeof spacing === 'number' ? i * spacing : spacing(i);
    synth.tone(out, note, time + offset, .94, level, i % 2 ? 'bell' : 'felt', pan);
  });
}

// Even a first try with zero words gets the complete Gmaj7 → D(add9)
// cadence. Replay one note per point between the call and the answer.
function meadowEnding(synth: Instruments, out: GainNode, origin: number, words: number) {
  const time = origin + dailyLeadInMs / 1000;
  const reply = origin + dailyReleaseMs(words) / 1000;
  const width = .32 + .04 * words;
  synth.tone(out, 43, time, reply - time + .55, .097, 'felt');
  synth.tone(out, 54, time, reply - time + .48, .044, 'bow', -width, .21);
  ripple(synth, out, time, [55, 59, 62], .1875, .092, width);
  ripple(synth, out, origin, ascent.slice(0, words), i => dailyNoteMs(i, words) / 1000, .063, width);
  synth.tone(out, 38, reply, 2.8, .121, 'sine', 0, .066);
  synth.tone(out, 57, reply, 2.65, .057, 'bow', width, .28);
  ripple(synth, out, reply, [62, 64, 66, 69, 74], .14, .084, width);
  if (words >= 3) synth.tone(out, 54, reply, 2.68, .052, 'bow', -width, .24);
  if (words >= 6) synth.tone(out, 62, reply, 2.97, .044, 'vowel', .55, .41);
  if (words >= 9) ripple(synth, out, reply + .84, [78, 81], .25, .053, .82);
}

function victoryEnding(synth: Instruments, out: GainNode, origin: number, words: number) {
  // A climbing two-chord fanfare. Let the suspended A open into a beat of
  // air before the full choir and low D land across the stereo field.
  const time = origin + dailyLeadInMs / 1000;
  synth.pulse(out, time, .138);
  synth.tone(out, 31, time, 1.55, .141, 'sine', 0, .054);
  synth.tone(out, 55, time, 1.43, .076, 'bow', -.58, .23);
  synth.tone(out, 59, time, 1.57, .061, 'vowel', .58, .32);
  ripple(synth, out, origin, [50, 54, 59, 62, 69], i => dailyNoteMs(i, words) / 1000, .099, .58);
  synth.brush(out, time + .82, 1780, 1.14, .056);
  synth.tone(out, 33, time + 1, 1.2, .13, 'sine', 0, .055);
  synth.tone(out, 57, time + 1, 1.12, .082, 'bow', .72, .25);
  synth.tone(out, 62, time + 1, .81, .053, 'vowel', -.72, .24);
  ripple(synth, out, origin, [57, 62, 64, 69, 73, 76], i => dailyNoteMs(i + 5, words) / 1000, .102, .74);

  const release = origin + dailyReleaseMs(words) / 1000;
  synth.pulse(out, release, .164);
  synth.brush(out, release, 2220, 1.74, .055);
  synth.tone(out, 38, release, 4.13, .157, 'sine', 0, .084);
  synth.tone(out, 50, release, 3.9, .085, 'bow', -.81, .26);
  synth.tone(out, 54, release, 4.1, .075, 'vowel', .88, .45);
  synth.tone(out, 57, release, 3.8, .052, 'bow', .65, .31);
  synth.tone(out, 62, release, 4.16, .069, 'vowel', -.91, .48);
  ripple(synth, out, release, [74, 78, 81, 86], .25, .097, .92);
  ripple(synth, out, release + 1.25, [69, 76, 78, 81, 86], .1875, .057, -.8);
  if (words > 12) ripple(synth, out, release + 2.25, [81, 86, 90], .16, .036, .94);
}

export function playDailyEnding(words: number) {
  stopDailyEnding();
  const music = musicReady();
  const synth = music ?? ready();
  if (!synth) return;
  ending = synth.passage(music ? 'music' : 'effects');
  const time = synth.ac.currentTime;
  if (!music) {
    // Effects-only players get a compact, bright acknowledgement.
    const notes = words >= 12 ? [62, 66, 69, 74, 81, 86] : [57, 62, 66, 69];
    ripple(synth, ending.bus, time + dailyLeadInMs / 1000, notes, .104, .088, .44);
  } else if (words >= 12) {
    victoryEnding(synth, ending.bus, time, words);
  } else {
    meadowEnding(synth, ending.bus, time, words);
  }
}
