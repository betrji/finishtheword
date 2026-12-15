import type {Instruments} from '../instruments';
import {chime, duration, release} from './timeline';
import {hall} from './hall';

type Voice = NonNullable<Parameters<Instruments['tone']>[5]>;
const ascent = [50,54,57,59,62,64,66,69,71,74,76,78];
const theme = [66,69,74]; // F♯, A, D on the three words, then on the title.

/** One cancellable take, locked to the audio clock. All cues and envelope
 * durations are in film seconds, so changing speed preserves pitch and phrasing. */
export function startScore(synth: Instruments, from: number, speed: number, night: boolean): () => void {
  if (!(speed > 0) || from >= duration) return () => {};
  const origin = synth.ac.currentTime;
  const passage = synth.passage('music', hall);
  const out = passage.bus;
  const at = (cue: number) => origin + Math.max(0, cue-from)/speed;

  function note(cue: number, pitch: number, length: number, gain: number,
                voice: Voice = 'felt', pan = 0, attack = .012) {
    // Scene markers never gate a voice. The twelfth light in particular
    // needs its entire release across the breath before the wave.
    const end = Math.min(cue+length, duration);
    const remaining = (end-Math.max(from,cue))/speed;
    if (remaining < .012) return;
    const held = voice==='bow' || voice==='vowel' || voice==='horn' || voice==='sine';
    if (from > cue) {
      if (!held) return; // Don't replay a past strike when seeking.
      gain *= Math.min(.84, (end-from)/length * 1.4);
      attack = .085;
    }
    const shape = held ? 'swell' : voice==='bell' ? 'ring' : 'strike';
    synth.tone(out,pitch,at(cue),remaining,gain,voice,pan,Math.min(remaining*.42,attack/speed),shape);
  }

  function air(cue: number, hz: number, length: number, gain: number, pan: number) {
    if (cue >= from) synth.brush(out,at(cue),hz,Math.min(1.8,length/speed),gain,pan);
  }

  function drum(cue: number, level: number) {
    if (cue >= from) synth.pulse(out,at(cue),level);
  }

  // Stillness. A single harmonic rises out of the star field. The answer
  // is far across the stereo field, leaving space for the piano.
  note(.04,54,2.14,.021,'bow',-.48,.82);
  note(.22,59,1.86,.019,'vowel',.46,.64);
  note(.68,81,2.24,.061,'bell',-.16,.009);
  note(.76,66,2.05,.084,'felt',.08);
  note(1.055,81,1.68,.016,'bell',.65);
  note(1.27,47,1.85,.067,'sine',0,.29);

  // Descent. Open the low register in two steps as the field comes into view.
  drum(1.5,.058);
  note(1.5,35,1.72,.055,'bow',-.18,.18);
  note(1.51,54,1.78,.039,'bow',-.57,.37);
  note(1.75,62,1.74,.038,'vowel',.52,.45);
  air(1.56,820,1.36,.048,-.5);
  air(2.05,1900,1.24,.039,.65);
  note(2.25,76,1.55,.056,'felt',-.39);
  note(2.5,43,1.93,.092);
  note(2.55,55,1.71,.052,'bow',-.56,.28);
  note(2.68,59,1.85,.044,'vowel',.6,.41);
  note(2.75,69,1.2,.044,'felt',.36);

  // WIND → DEW → WORD. The three piano notes get a quiet cello answer
  // on the offbeats, picking up the rhythm that leads into the climb.
  theme.forEach((pitch,i) => {
    note(3+i*.5,pitch,1.7,.099+i*.006,'felt',(i-1)*.24);
    note(3.25+i*.5,[50,54,57][i],.53,.05+i*.006,'bow',i%2?.35:-.35,.074);
  });
  drum(3,.074);
  note(3,31,1.25,.077,'sine',0,.084);
  note(3.34,86,1.04,.032,'bell',.25);
  note(3.64,81,.98,.029,'bell',-.33);
  note(3.88,45,1.16,.048,'horn',-.22,.26);
  note(4,38,1.02,.081,'sine',0,.086);
  note(4,50,1.88,.087);
  note(4.14,78,1.21,.038,'bell',.37);

  // Twelve lights. Accents every third note bind the percussion to the
  // on-screen ascent. Bowed Gmaj9 opens to suspended A under the last six.
  drum(4.5,.114);
  note(4.5,31,1.35,.106,'sine',0,.075);
  note(4.48,55,1.46,.05,'bow',-.65,.34);
  note(4.5,59,1.66,.054,'vowel',.6,.43);
  note(chime(5),33,1.16,.092,'sine',0,.096);
  note(chime(5),52,1.25,.050,'bow',.68,.25);
  note(chime(6),57,1.16,.049,'vowel',-.72,.34);
  note(chime(7),45,.95,.045,'horn',-.23,.32);
  air(chime(5),1570,1.02,.052,-.35);
  air(chime(7),3300,.68,.032,.5);
  ascent.slice(0,-1).forEach((pitch,i) => {
    const cue = chime(i);
    const pan = (i%2 ? 1 : -1)*(.15+Math.min(i,9)*.037);
    if (i%3===0) {
      const bass = i<6 ? 43 : 45;
      note(cue,bass,.45,.051+i*.003,'bow',-.14,.067);
      if (i>0) drum(cue,.065+.006*i);
    }
    note(cue,pitch,i<8?1.02:.84,.068+.003*i,i<8?'felt':'bell',pan,.008);
    if (i>=5) note(cue,pitch-12,.76,.043,'felt',-pan);
  });

  // Leave the space between the last light and the downbeat free of new
  // attacks. F♯ is common to D major and B minor, so it can ring through both.
  const last = ascent.length-1;
  const gateway = chime(last);
  note(gateway,ascent[last],1.88,.099,'bell',.13,.012);
  note(gateway,ascent[last]-12,1.63,.047,'bow',-.43,.18);
  note(gateway,ascent[last]-24,1.3,.031,'vowel',.5,.24);

  // Wave. A centered low drum and octave give way to wide horns, strings
  // and a rising choir. The upper voices stay shared between day and night.
  const root = night ? 35 : 38;
  drum(release,night?.145:.183);
  air(release,1630,1.58,.073,.14);
  air(release+.23,3680,1.43,.045,-.75);
  note(release,root,2.06,.127,'sine',0,.084);
  note(release,root+12,2.15,.122);
  note(release,50,2.51,.077,'horn',-.51,.155);
  note(release,57,2.42,.064,'horn',.47,.21);
  note(release,54,2.9,.063,'vowel',.87,.43);
  note(release+.04,57,2.87,.059,'bow',.68,.37);
  note(release+.08,62,2.91,.067,'vowel',-.79,.52);
  note(release+.19,69,1.69,.04,'bow',-.64,.51);
  note(release+.3,night?64:66,2.25,.045,'bow',.76,.55);
  const spray = night ? [71,74,78,81,88] : [74,78,81,86,90];
  spray.forEach((pitch,i)=>note(release+i*.143,pitch,1.62,.089-i*.011,i<2?'felt':'bell',i*.41-.82));
  drum(release+.58,.079);
  note(release+.58,45,.82,.069,'felt',.05);
  // A falling answer to the ascent carries the light back down to the word.
  note(release+.86,76,.86,.042,'felt',.37);
  note(release+1.075,74,.84,.051,'felt',-.3);

  // The reveal. A softer second downbeat, then the opening theme one last
  // time. Resolve the night bass to D too, and leave the final tile alone.
  note(8,38,1.94,.082,'sine',0,.15);
  note(8,50,1.92,.06,'bow',-.32,.29);
  theme.forEach((pitch,i)=>note(8+i*.415,pitch,1.84,.093-i*.009,'felt',.32-i*.32));
  note(8.33,62,1.65,.041,'vowel',-.47,.31);
  note(8.57,76,1.18,.031,'bell',.43);
  note(8.83,57,1.13,.055,'felt',.1);
  note(9.21,81,.76,.039,'bell',-.47);
  note(9.38,86,.59,.035,'bell',.49);
  return passage.release;
}
