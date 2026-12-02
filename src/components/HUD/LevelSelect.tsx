import { useEffect, useRef, useState } from 'react';
import { useGameDispatch, useGameState } from '../../context/GameContext';
import { getTierName, MAX_DEPTH } from '../../game/depthTier';
import { HourglassIcon, StairsIcon } from './Icons';

const LEVELS = Array.from({ length: MAX_DEPTH }, (_, i) => i + 1);

// Location card: where you are, how deep, and the level-jump pips. On phones
// it shrinks to a "name n/6" pill; tapping the pill opens the pips.
export function LevelSelect() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  // Close the phone picker when tapping anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [open]);

  return (
    <section ref={ref} className={`hud-panel hud-location${open ? ' is-open' : ''}`} aria-label="Location">
      <button
        type="button"
        className="hud-location-head"
        aria-expanded={open}
        aria-label={`${getTierName(state.depth)}, depth ${state.depth} of ${MAX_DEPTH}. Change floor`}
        onClick={(event) => {
          setOpen((o) => !o);
          event.currentTarget.blur();
        }}
      >
        <StairsIcon size={16} className="hud-icon-depth" />
        <span className="hud-location-name">{getTierName(state.depth)}</span>
        {/* Compact layout (phones) shows just this instead of the pips. */}
        <span className="hud-location-depth">
          {state.depth}/{MAX_DEPTH}
        </span>
        <span className="hud-location-caret" aria-hidden="true" />
      </button>
      <div className="hud-depth-pips" role="group" aria-label="Jump to level">
        {LEVELS.map((depth) => (
          <button
            key={depth}
            className={`hud-pip${depth === state.depth ? ' is-active' : ''}${depth < state.depth ? ' is-past' : ''}`}
            title={`Depth ${depth} — ${getTierName(depth)}`}
            aria-label={`Jump to depth ${depth}, ${getTierName(depth)}`}
            aria-pressed={depth === state.depth}
            onClick={(event) => {
              dispatch({ type: 'JUMP_TO_LEVEL', depth });
              setOpen(false);
              // Don't leave focus on the pip, or Enter would press it again.
              event.currentTarget.blur();
            }}
          >
            {depth}
          </button>
        ))}
      </div>
      <div className="hud-location-meta">
        <span>
          Depth {state.depth} / {MAX_DEPTH}
        </span>
        <span className="hud-turns" title="Turns taken">
          <HourglassIcon size={12} />
          {state.turns}
        </span>
      </div>
    </section>
  );
}
