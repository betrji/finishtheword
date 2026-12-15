'use client';

import {memo, useEffect, useRef, type CSSProperties} from 'react';
import type {CasualPower} from '../lib/casual-power';
import {getBeatPhase, breathPeriodMs} from '../lib/sounds';

type BoardState = {
  hearts: number[];
  you: number;
  turn: number;
  turnStartsAt?: number;
  prefix?: string;
  letter: string;
  letterChoice?: unknown;
  winner: number | null;
  words: {word: string; player: number}[];
  casualPower?: CasualPower;
};

// The caller supplies the already moderated text, never a raw draft.
export const LinkedWord = memo(function LinkedWord({word}: {word: string}) {
  const letters = Array.from(word);
  return <span className="atlas-linked-word"><span className="sr-only">{word}</span>
    {letters.map((letter, index) => <i key={index} aria-hidden="true"
      style={{animationDelay: Math.min(13, 92 / letters.length) * index + 'ms'}}>{letter}</i>)}
  </span>;
});

function motionLevel() {
  const {motion, effects} = document.documentElement.dataset;
  if (document.hidden || motion === 'reduced' ||
      (motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return 0;
  return effects === 'low' ? 1 : 2;
}

function center(node: Element, rect: DOMRect) {
  const box = node.getBoundingClientRect();
  return {x: box.left + box.width / 2 - rect.left, y: box.top + box.height / 2 - rect.top};
}

function seat(board: HTMLElement, player: number, match: BoardState) {
  if (match.hearts.length > 2) return board.querySelectorAll<HTMLElement>('.table-seat')[player];
  return board.querySelector<HTMLElement>(match.you === player ? '.player-left' : '.player-right');
}

const beat = breathPeriodMs / 8;
const settle = 'cubic-bezier(.18,.67,.31,1)';
const pulse = [{scale: '1'}, {scale: '1.045', offset: .35}, {scale: '1'}];

// Carry the accepted final letter to the next prompt, never into a player's
// empty draft. Incoming typing cancels the decorative flight immediately.
function handoff(board: HTMLElement, layer: HTMLElement, match: BoardState, full: boolean) {
  const receiver = seat(board, match.turn, match);
  const last = match.words.at(-1);
  const prompt = board.querySelector<HTMLElement>('.arena-required');
  if (!last || !prompt) return;
  receiver?.querySelector('.character-token')?.animate(pulse, {duration: beat / 2, easing: settle});
  if (!full || board.querySelector('.word-tile-rack .word-tile')) return;

  const source = board.querySelector<HTMLElement>('.atlas-linked-word > i:last-child');
  const letter = (match.prefix || match.letter).toUpperCase();
  const sender = seat(board, last.player, match);
  // A bonus prefix or hidden/masked source should never reveal a different letter.
  if (!source || source.textContent?.toUpperCase() !== letter) return;
  const from = source.offsetWidth ? source : sender;
  if (!from) return;
  const rect = layer.getBoundingClientRect();
  const a = center(from, rect), b = center(prompt, rect);
  const arc = sender && receiver && center(sender, rect).x > center(receiver, rect).x ? -1 : 1;
  // Pass beside the timer so the countdown remains readable throughout.
  const shift = Math.min(94, rect.width * .21) * arc;
  const glyph = layer.querySelector<HTMLElement>('.atlas-pass')!;
  glyph.textContent = letter;
  const fly = (x: number, y: number, scale: number) =>
    `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${scale})`;
  glyph.getAnimations().forEach(animation => animation.cancel());
  glyph.animate([
    {transform: fly(a.x, a.y, .5), opacity: 0},
    {transform: fly(a.x + shift * .5, a.y - 8, .78), opacity: 1, offset: .2},
    {transform: fly(b.x + shift, (a.y + b.y) / 2, .95), opacity: 1, offset: .52},
    {transform: fly(b.x + shift * .6, b.y + 5, 1.11), opacity: .82, offset: .76},
    {transform: fly(b.x, b.y, .96), opacity: 1, offset: .9},
    {transform: fly(b.x, b.y, 1), opacity: 0},
  ], {duration: beat * .45, delay: 80, easing: 'cubic-bezier(.32,.05,.24,1)'});
  prompt.animate(pulse, {duration: 165, delay: beat * .45, easing: settle});
  const trail = board.closest('.arena-layout')?.querySelector('.word-list > .word-meaning:first-child');
  trail?.animate([{opacity: .5, translate: '0 -4px'}, {opacity: 1, translate: '0 0'}],
    {duration: 190, delay: 90, easing: settle});
}

// Local drafts live in a separate external store. Observe only direct tile changes,
// so deleting, pasting and receiving remote updates do not rerender the whole arena.
function observeRack(rack: Element, layer: HTMLElement) {
  const observer = new MutationObserver(records => {
    if (motionLevel() !== 2) return;
    const tile = rack.querySelector('.word-tile:last-child');
    if (!tile) return;
    layer.querySelector('.atlas-pass')?.getAnimations().forEach(animation => animation.cancel());
    const added = records.some(change => change.addedNodes.length);
    if (added) {
      tile.previousElementSibling?.animate([{translate: '-1.5px 0'}, {translate: '0 0'}], {duration: 95, easing: settle});
    } else {
      tile.animate([{scale: '.95', translate: '2px 0'}, {scale: '1', translate: '0 0'}], {duration: 100, easing: settle});
    }
  });
  observer.observe(rack, {childList: true});
  return observer;
}

function applyPower(board: HTMLElement, layer: HTMLElement, match: BoardState) {
  const power = match.casualPower?.applied;
  if (!power || power.player !== match.turn) return;
  const {attempt, extraTime, lessTime} = power.effects;
  const target = board.querySelector('.bomb-timer');
  if (attempt) board.querySelector('.attempt-meter')?.animate(
    [{opacity: .55, translate: '-3px 0'}, {opacity: 1, translate: '0 0'}], {duration: 260, easing: settle});
  if (!target || (!extraTime && !lessTime)) return;
  const time = layer.querySelector<HTMLElement>('.atlas-power-time')!;
  const rect = layer.getBoundingClientRect();
  const {x, y} = center(target, rect);
  const positive = extraTime && !lessTime;
  time.textContent = positive ? '+3s' : extraTime ? '±0s' : '−3s';
  time.dataset.good = String(positive);
  time.style.left = Math.min(x + target.getBoundingClientRect().width / 2 + 6, rect.width - 46) + 'px';
  time.style.top = y - 26 + 'px';
  target.animate(pulse, {duration: 270, easing: settle});
  time.getAnimations().forEach(animation => animation.cancel());
  time.animate([
    {opacity: 0, translate: `0 ${positive ? 22 : -14}px`},
    {opacity: 1, translate: '0 0', offset: .3},
    {opacity: 1, translate: '0 0', offset: .68},
    {opacity: 0, translate: `0 ${positive ? -14 : 14}px`},
  ], {duration: beat * 1.4, easing: 'ease-out'});
}

export default function ArenaMotion({match}: {match: BoardState}) {
  const layer = useRef<HTMLDivElement>(null);
  const lastCount = useRef(match.words.length);
  const count = match.words.length;
  const playing = match.winner === null && !match.letterChoice;
  const living = match.hearts.filter(v => v > 0).length;
  const finish = match.winner === null ? '' : match.winner === match.you ? 'win' : 'loss';
  const power = match.casualPower?.applied;
  const powerTurn = playing && power ? match.turnStartsAt : undefined;
  const previousPowerTurn = useRef(powerTurn);

  useEffect(() => {
    const board = layer.current?.parentElement;
    if (!board) return;
    board.style.setProperty('--arena-phase', '-' + (getBeatPhase() % 8) * beat + 'ms');
    board.style.setProperty('--arena-breath', breathPeriodMs + 'ms');
    return () => {
      board.style.removeProperty('--arena-phase');
      board.style.removeProperty('--arena-breath');
    };
  }, []);

  useEffect(() => {
    const root = layer.current, rack = root?.parentElement?.querySelector('.word-tile-rack');
    if (!playing || !root || !rack || !Element.prototype.animate) return;
    const listener = observeRack(rack, root);
    return () => listener.disconnect();
  }, [playing]);

  // Poll snapshots change identity even when gameplay hasn't changed. Only score
  // and turn transitions merit an animation, never reconnects or initial hydration.
  useEffect(() => {
    const root = layer.current, board = root?.parentElement;
    const advanced = count === lastCount.current + 1;
    const gainedPower = powerTurn && powerTurn !== previousPowerTurn.current;
    lastCount.current = count;
    previousPowerTurn.current = powerTurn;
    if (!root || !board || !playing || !Element.prototype.animate || (!advanced && !gainedPower)) return;
    const level = motionLevel();
    if (!level) return;
    if (advanced) handoff(board, root, match, level === 2);
    if (gainedPower) applyPower(board, root, match);
  }, [count, playing, powerTurn, match]);

  return <div ref={layer} aria-hidden="true" className="atlas-field" data-final={living === 2}
    data-finish={finish} style={{'--sky-energy': Math.min(.33, .06 + count * .013 +
      (match.hearts.length - living) * .04)} as CSSProperties}>
    <div className="atlas-starlight"/>
    {count > 0 && <div key={count} className="atlas-ripple"/>}
    <span className="atlas-pass"/>
    <span className="atlas-power-time"/>
  </div>;
}
