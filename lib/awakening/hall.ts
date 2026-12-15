import {rng} from './timeline';

// Short stereo room for The Awakening. Reuse its impulse across takes and
// scrubs. The direct signal stays on the passage even without convolution.
const rooms = new WeakMap<AudioContext, AudioBuffer>();
function impulse(ac: AudioContext) {
  const cached = rooms.get(ac);
  if (cached) return cached;
  const rate = ac.sampleRate;
  const buffer = ac.createBuffer(2, Math.ceil(1.65 * rate), rate);
  const random = rng(4921);
  const decay = Math.exp(-4.7 / rate);
  for (let ear = 0; ear < 2; ear++) {
    const samples = buffer.getChannelData(ear);
    // Offset the first wall reflections. A diffuse tail follows the attack,
    // with roughly constant energy across different output sample rates.
    samples[Math.round(rate * (.023 + ear * .009))] = .10;
    samples[Math.round(rate * (.065 - ear * .014))] = -.068;
    let gain = .24 * Math.sqrt(3 * (1 - decay * decay));
    for (let i = Math.ceil(rate * .042); i < samples.length; i++) {
      samples[i] += (2 * random() - 1) * gain;
      gain *= decay;
    }
  }
  rooms.set(ac, buffer);
  return buffer;
}

export function hall(ac: AudioContext, input: GainNode, output: GainNode) {
  if (!ac.createConvolver) return;
  const room = ac.createConvolver();
  room.normalize = false;
  room.buffer = impulse(ac);
  const send = ac.createBiquadFilter();
  send.channelCount = 1;
  send.channelCountMode = 'explicit';
  send.type = 'highpass';
  send.frequency.value = 175;
  const warmth = ac.createBiquadFilter();
  warmth.frequency.value = 3900;
  input.connect(send).connect(warmth).connect(room).connect(output);
}
