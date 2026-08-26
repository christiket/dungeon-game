import { useGameDispatch, useGameState } from '../../context/GameContext';
import { getTierName, MAX_DEPTH } from '../../game/depthTier';

const LEVELS = Array.from({ length: MAX_DEPTH }, (_, i) => i + 1);

export function LevelSelect() {
  const state = useGameState();
  const dispatch = useGameDispatch();

  return (
    <div className="level-select">
      <h2>Level</h2>
      <div className="level-select-buttons">
        {LEVELS.map((depth) => (
          <button
            key={depth}
            className={depth === state.depth ? 'level-active' : ''}
            title={getTierName(depth)}
            onClick={() => dispatch({ type: 'JUMP_TO_LEVEL', depth })}
          >
            {depth}
          </button>
        ))}
      </div>
      <div className="level-select-name">{getTierName(state.depth)}</div>
    </div>
  );
}
