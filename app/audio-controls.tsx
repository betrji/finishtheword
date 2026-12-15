'use client';

import { Music2, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { defaultLevels, interactionSound, previewMusic, readMix, setAudioSwitches, setMix, unlockAudio } from '../lib/sounds';
import type { Channel, Levels } from '../lib/instruments';

type Motion = 'system' | 'full' | 'reduced';
type Atmosphere = 'normal' | 'low';

type AudioProps = {
  sound: boolean;
  music: boolean;
  toggleSound: () => void;
  toggleMusic: () => void;
  motion?: Motion;
  onMotionChange?: (value: Motion) => void;
};

const channels = [
  { key: 'master', label: 'Master', icon: Volume2 },
  { key: 'music', label: 'Music', icon: Music2 },
  { key: 'effects', label: 'Effects', icon: Volume2 },
] as const;

function saveVisualSetting(key: 'motion' | 'effects', value: Motion | Atmosphere) {
  document.documentElement.dataset[key] = value;
  try { localStorage.setItem('arena-' + key, value); } catch { /* Keep the preference for this page. */ }
}

export default function AudioControls({ sound, music, toggleSound, toggleMusic, motion, onMotionChange }: AudioProps) {
  const [levels, setLevels] = useState(defaultLevels);
  const [open, setOpen] = useState(false);
  const [localMotion, setLocalMotion] = useState<Motion>('system');
  const [atmosphere, setAtmosphere] = useState<Atmosphere>('normal');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => setLevels(readMix()), []);
  useEffect(() => setAudioSwitches(music, sound), [music, sound]);

  useEffect(() => {
    if (!sound) return;
    function onClick(event: MouseEvent) {
      const control = event.target instanceof Element && event.target.closest('button, summary');
      if (!control || control.closest('.audio-controls, form') || control.matches(':disabled')) return;
      unlockAudio();
      interactionSound();
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [sound]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function update(next: Levels) {
    setLevels(next);
    setMix(next);
  }

  const enabled = { master: !levels.muted, music, effects: sound };
  function toggle(channel: Channel) {
    unlockAudio();
    if (channel === 'master') update({ ...levels, muted: !levels.muted });
    if (channel === 'music') toggleMusic();
    if (channel === 'effects') toggleSound();
  }

  function preview(channel: Channel) {
    if (music && (channel === 'music' || (channel === 'master' && !sound))) previewMusic();
    else if (sound && channel !== 'music') interactionSound();
  }

  const audible = enabled.master && levels.master > 0 && ((music && levels.music > 0) || (sound && levels.effects > 0));
  const Icon = audible ? Volume2 : VolumeX;

  return <div className="audio-controls" ref={root} onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  }}>
    <button type="button" ref={trigger} className="audio-trigger" aria-label="Audio settings" title="Audio and visual settings"
      aria-expanded={open} aria-controls={id} onClick={() => {
        unlockAudio();
        if (!open) {
          const saved = document.documentElement.dataset;
          setLocalMotion(saved.motion === 'full' || saved.motion === 'reduced' ? saved.motion : 'system');
          setAtmosphere(saved.effects === 'low' ? 'low' : 'normal');
        }
        setOpen(value => !value);
        if (sound) interactionSound();
      }}>
      <Icon aria-hidden="true" size={20} strokeWidth={1.8}/>
    </button>
    {open && <div className="audio-mixer" role="group" aria-label="Audio settings" id={id}>
      <div className="audio-heading">
        <strong>Sound &amp; motion</strong>
        <button type="button" aria-label="Close audio settings" onClick={close}><X aria-hidden="true" size={18}/></button>
      </div>
      {channels.map(({ key, label, icon: ChannelIcon }) => {
        const name = key === 'master' ? 'all audio' : label.toLowerCase();
        const action = (enabled[key] ? 'Mute ' : 'Enable ') + name;
        return <div key={key} className="audio-channel">
          <button type="button" title={action} aria-label={action} aria-pressed={enabled[key]} onClick={() => toggle(key)}>
            {enabled[key] ? <ChannelIcon size={18} aria-hidden="true"/> : <VolumeX size={18} aria-hidden="true"/>}
          </button>
          <label>
            <span>{label}<span>{levels[key]}%</span></span>
            <input type="range" aria-label={label + ' volume'} aria-valuetext={levels[key] + '%'} min={0} max={100}
              value={levels[key]} onChange={event => {
                unlockAudio();
                const value = event.currentTarget.valueAsNumber;
                update({ ...levels, [key]: value, muted: key === 'master' && value ? false : levels.muted });
                if (value && key !== 'master' && !enabled[key]) toggle(key);
              }}
              onPointerUp={() => preview(key)}
              onKeyUp={event => { if (event.key.startsWith('Arrow')) preview(key); }}/>
          </label>
        </div>;
      })}
      <div className="visual-options">
        <label>
          Motion
          <select value={motion ?? localMotion} aria-describedby={id + '-auto'} onChange={event => {
            const value = event.currentTarget.value as Motion;
            if (onMotionChange) onMotionChange(value);
            else {
              setLocalMotion(value);
              saveVisualSetting('motion', value);
            }
          }}>
            <option value="system">Auto</option>
            <option value="full">Full</option>
            <option value="reduced">Reduced</option>
          </select>
        </label>
        <label>
          Atmosphere
          <select value={atmosphere} onChange={event => {
            const value = event.currentTarget.value as Atmosphere;
            setAtmosphere(value);
            saveVisualSetting('effects', value);
          }}>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </label>
        <small id={id + '-auto'}>Auto follows your device settings.</small>
        {typeof document!=='undefined' && document.documentElement?.dataset?.awReplay && document.querySelector('.shell.arena-first .atlas-daily[data-stage="ready"]') &&
          <button type="button" className="aw-replay" onClick={()=>{
            close();
            window.dispatchEvent(new Event('ftw:intro-request'));
          }}>Replay introduction</button>}
      </div>
    </div>}
  </div>;
}
