import { useGameDispatch, useGameState } from '../../context/GameContext';
import { getTierName, MAX_DEPTH } from '../../game/depthTier';
import { HourglassIcon, StairsIcon } from './Icons';

const LEVELS = Array.from({ length: MAX_DEPTH }, (_, i) => i + 1);

// Location card: where you are, how deep, and the level-jump pips.
export function LevelSelect() {
  const state = useGameState();
  const dispatch = useGameDispatch();

  return (
    <section className="hud-panel hud-location" aria-label="Location">
      <div className="hud-location-head">
        <StairsIcon size={16} className="hud-icon-depth" />
        <span className="hud-location-name">{getTierName(state.depth)}</span>
        {/* Compact layout (phones) shows just this instead of the pips. */}
        <span className="hud-location-depth">
          {state.depth}/{MAX_DEPTH}
        </span>
      </div>
      <div className="hud-depth-pips" role="group" aria-label="Jump to level">
        {LEVELS.map((depth) => (
          <button
            key={depth}
            className={`hud-pip${depth === state.depth ? ' is-active' : ''}${depth < state.depth ? ' is-past' : ''}`}
            title={`Depth ${depth} — ${getTierName(depth)}`}
            aria-label={`Jump to depth ${depth}, ${getTierName(depth)}`}
            aria-pressed={depth === state.depth}
            onClick={() => dispatch({ type: 'JUMP_TO_LEVEL', depth })}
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
