'use client';

import {useLayoutEffect, useRef, type InputHTMLAttributes, type RefObject} from 'react';
import {censorChat} from '../lib/chat-filter';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value'> & {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
};

// The native field sits over the tiles. While composing, selecting or editing
// inside a word, reveal its actual caret instead. Never put uncensored text in
// the decorative layer, or reconstruct the submitted value from rendered tiles.
export default function CensoredWordInput({inputRef, value, ...props}: Props) {
  const cover = useRef<HTMLSpanElement>(null);
  const composing = useRef(false);
  const pressed = useRef<{x: number; y: number} | null>(null);
  const masked = censorChat(value), censored = masked !== value;

  function sync() {
    const input = inputRef.current;
    if (!input || !input.parentElement) return;
    if (cover.current) cover.current.scrollLeft = input.scrollLeft;
    const editing = composing.current || input.selectionStart !== input.value.length;
    input.parentElement.toggleAttribute('data-native-edit', editing && input === document.activeElement);
  }
  useLayoutEffect(sync, [value, censored, inputRef]);

  return <div className={'censored-word-input' + (censored ? ' is-censored' : '')}>
    <input {...props} ref={inputRef} value={value}
      onScroll={event => { props.onScroll?.(event); sync(); }}
      onSelect={event => { props.onSelect?.(event); sync(); }}
      onBlur={event => { props.onBlur?.(event); sync(); }}
      onCompositionStart={event => {
        composing.current = true;
        props.onCompositionStart?.(event);
        sync();
      }}
      onCompositionEnd={event => {
        composing.current = false;
        props.onCompositionEnd?.(event);
        sync();
      }}
      onPointerDown={event => {
        props.onPointerDown?.(event);
        const native = event.currentTarget.parentElement?.hasAttribute('data-native-edit');
        pressed.current = native || event.currentTarget.readOnly ? null : {x: event.clientX, y: event.clientY};
      }}
      onClick={event => {
        const input = event.currentTarget, down = pressed.current;
        pressed.current = null;
        if (down && event.detail === 1 && !composing.current &&
            Math.hypot(event.clientX - down.x, event.clientY - down.y) < 8) {
          // Tapping a tile places the insertion point on the tapped side of
          // that glyph. Native drag selection and double-click remain intact.
          const tiles = input.closest('.tile-workspace')?.querySelectorAll('.word-tile');
          if (tiles?.length) {
            let index = tiles.length;
            for (const [i, tile] of tiles.entries()) {
              const rect = tile.getBoundingClientRect();
              if (down.y >= rect.top && down.y <= rect.bottom && down.x <= rect.right) {
                index = i + Number(down.x > rect.left + rect.width / 2);
                break;
              }
            }
            const caret = Array.from(value).slice(0, index).join('').length;
            input.setSelectionRange(caret, caret);
          }
        }
        sync();
        props.onClick?.(event);
      }}
    />
    {censored && <span ref={cover} className="censored-word-cover" aria-hidden="true">{masked}</span>}
  </div>;
}
