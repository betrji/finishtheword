// Original instruments shared by the score and gestures. Only the browser's
// audio clock schedules notes. The UI never needs a frame or timer per voice.
// Two beats per second keep the score on the timer even after whole-second bonuses.
export const beatSeconds = 60 / 120;
export type Channel = 'master' | 'music' | 'effects';
export type Levels = Record<Channel, number> & { muted: boolean };
export type Passage = { bus: GainNode; release: () => void };
type Timbre = 'felt' | 'bell' | 'vowel' | 'bow' | 'wood' | 'sine' | 'horn';
type Articulation = 'swell' | 'ring' | 'strike';
type Ambience = (ac: AudioContext, input: GainNode, output: GainNode) => void;

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

function harmonics(ac: AudioContext, amplitudes: number[]) {
  return ac.createPeriodicWave(new Float32Array(amplitudes.length), Float32Array.from(amplitudes));
}

function room(ac: AudioContext, out: AudioNode) {
  // A dotted-eighth reflection on one side, fading out on the other.
  const echo = ac.createDelay(1);
  echo.delayTime.value = beatSeconds * .75;
  const filter = ac.createBiquadFilter();
  filter.frequency.value = 3000;
  const reflection = ac.createGain();
  reflection.gain.value = .19;
  const left = ac.createStereoPanner();
  const right = ac.createStereoPanner();
  left.pan.value = -.64;
  right.pan.value = .64;
  const second = ac.createDelay(1);
  second.delayTime.value = beatSeconds / 2;
  const tail = ac.createGain();
  tail.gain.value = .6;
  echo.connect(filter).connect(reflection).connect(left).connect(out);
  reflection.connect(second).connect(tail).connect(right).connect(out);
  return echo;
}

export class Instruments {
  readonly music: GainNode;
  readonly effects: GainNode;
  private readonly master: GainNode;
  private readonly waves: Record<Exclude<Timbre, 'sine'>, PeriodicWave>;
  private readonly noise: AudioBuffer;
  private readonly musicEcho: DelayNode;
  private readonly effectsEcho: DelayNode;
  private readonly passages = new WeakMap<AudioNode, Set<AudioScheduledSourceNode>>();
  private lastKey = -1;

  constructor(readonly ac: AudioContext) {
    this.master = ac.createGain();
    this.effects = ac.createGain();
    this.music = ac.createGain();
    this.musicEcho = room(ac, this.music);
    this.effectsEcho = room(ac, this.effects);
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -15;
    limiter.knee.value = 10;
    limiter.ratio.value = 6;
    limiter.attack.value = .004;
    limiter.release.value = .22;
    this.music.connect(limiter);
    this.effects.connect(limiter);
    limiter.connect(this.master).connect(ac.destination);

    // Sparse piano harmonics, a struck glass upper partial, bowed strings,
    // and alternating formant peaks for an airy vowel in the middle register.
    this.waves = {
      felt: harmonics(ac, [0, 1, .32, .2, .09, .035, .025, .01]),
      bell: harmonics(ac, [0, 1, .12, .018, .09, .02, .012]),
      wood: harmonics(ac, [0, 1, .16, .49, .075, .15, .026]),
      horn: harmonics(ac, [0, .62, 1, .55, .27, .18, .075, .025]),
      bow: harmonics(ac, [0, 1, .44, .26, .19, .1, .09, .06, .05, .03]),
      vowel: harmonics(ac, [0, .7, .92, .34, .17, .048, .024, .14, .17, .09, .024]),
    };
    this.noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 1.8), ac.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  levels(settings: Levels, music: boolean, sound: boolean) {
    const now = this.ac.currentTime;
    this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.master / 100, now, .013);
    this.music.gain.setTargetAtTime(music ? settings.music / 100 : 0, now, .015);
    this.effects.gain.setTargetAtTime(sound ? settings.effects / 100 : 0, now, .009);
  }

  // An unlock or ending can be interrupted by another word or a replay.
  // Its dry voices stay together so no delayed note bypasses the fade.
  passage(channel: 'effects' | 'music', ambience?: Ambience): Passage {
    const bus = this.ac.createGain();
    const sources = new Set<AudioScheduledSourceNode>();
    this.passages.set(bus, sources);
    // Put both the reflections and the direct voices behind one stop fader.
    const mix = ambience ? this.ac.createGain() : bus;
    if (ambience) {
      bus.connect(mix);
      ambience(this.ac, bus, mix);
    }
    mix.connect(this[channel]);
    return {
      bus,
      release: () => {
        const now = this.ac.currentTime;
        mix.gain.setTargetAtTime(0, now, .014);
        for (const voice of sources) voice.stop(now + .085);
        setTimeout(() => {
          bus.disconnect();
          if (mix !== bus) mix.disconnect();
        }, 100);
      },
    };
  }

  // Decay each voice to silence, and explicitly release its nodes. Noise
  // shares a single immutable buffer. Panning is per voice, before echoes.
  private play(source: AudioScheduledSourceNode, out: AudioNode, time: number, length: number,
               level: number, attack: number, position: number, filter?: BiquadFilterNode, shape?: Articulation) {
    const gain = this.ac.createGain();
    const pan = this.ac.createStereoPanner();
    pan.pan.value = position;
    const release = time + length;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    // The film can run at 0.25–2×. Express phrasing in fractions of a note
    // so a fast string swell never turns into a percussive pluck.
    if (shape === 'swell') {
      gain.gain.linearRampToValueAtTime(level * .87, time + length * .57);
      gain.gain.linearRampToValueAtTime(level * .14, time + length * .86);
    } else if (shape === 'ring') {
      gain.gain.exponentialRampToValueAtTime(level * .2, time + attack + (length - attack) * .34);
      gain.gain.exponentialRampToValueAtTime(level * .035, time + attack + (length - attack) * .73);
    } else if (!shape && attack >= .2) {
      gain.gain.linearRampToValueAtTime(level * .73, time + length * .65);
    }
    gain.gain.exponentialRampToValueAtTime(.000015, release);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(pan).connect(out);
    const passage = this.passages.get(out);
    passage?.add(source);
    if (!passage && length > .4 && attack < .2) {
      pan.connect(out === this.effects ? this.effectsEcho : this.musicEcho);
    }
    source.start(time);
    source.stop(release + .01);
    source.onended = () => {
      passage?.delete(source);
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
  }

  tone(out: AudioNode, note: number, time: number, duration: number, gain: number,
       timbre: Timbre = 'felt', pan = 0, attack = .012, shape?: Articulation) {
    const osc = this.ac.createOscillator();
    osc.frequency.value = hz(note);
    if (timbre !== 'sine') osc.setPeriodicWave(this.waves[timbre]);
    if (timbre === 'bow' || timbre === 'vowel') {
      osc.detune.setValueAtTime(pan * 8 - 4, time);
      osc.detune.linearRampToValueAtTime(pan * 5 + 3, time + duration * .55);
      osc.detune.linearRampToValueAtTime(-pan * 7, time + duration);
    }
    if (timbre === 'horn') {
      osc.detune.setValueAtTime(-17, time);
      osc.detune.linearRampToValueAtTime(3 + pan * 4, time + attack);
      osc.detune.linearRampToValueAtTime(0, time + duration);
    }
    this.play(osc, out, time, duration, gain, attack, pan, undefined, shape);
  }

  brush(out: AudioNode, time: number, hz: number, duration: number, level: number, pan = 0) {
    const noise = this.ac.createBufferSource();
    noise.buffer = this.noise;
    const filter = this.ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .9;
    filter.frequency.value = hz;
    this.play(noise, out, time, duration, level, duration > .5 ? .4 : .004, pan, filter);
  }

  pulse(out: AudioNode, time: number, level: number) {
    const drum = this.ac.createOscillator();
    drum.frequency.setValueAtTime(128, time);
    drum.frequency.exponentialRampToValueAtTime(46, time + .14);
    this.play(drum, out, time, .38, level, .006, 0);
  }

  // A short wooden click with a pitched center. Keeping both components dry
  // leaves the space between ticks intact, even on a phone with little bass.
  tick(out: AudioNode, time: number, note: number, level: number, accent: boolean) {
    this.tone(out, note, time, accent ? .34 : .21, level, 'wood', 0, .003);
    this.brush(out, time, accent ? 2350 : 1640, .075, level * .54);
  }

  key(note: number, remote: boolean) {
    const now = this.ac.currentTime;
    if (now - this.lastKey < (remote ? .095 : .043)) return;
    this.lastKey = now;
    const level = (remote ? .018 : .039) * (.84 + Math.random() * .16);
    this.tone(this.effects, note, now, .22, level, 'felt', remote ? .28 : -.09, .004);
    this.brush(this.effects, now, 1500 + Math.random() * 600, .06, level * .5);
  }
}
