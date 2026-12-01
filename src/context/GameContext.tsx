import { createContext, useContext, useReducer, useEffect, useRef, type ReactNode, type Dispatch } from 'react';
import { gameReducer, createInitialState, normalizeItems } from '../game/reducer';
import type { GameState } from '../game/types';
import type { GameAction } from '../game/actions';
import { loadGame, saveGame, clearSavedGame, saveRunToHistory } from '../game/persistence';

// Two contexts, not one: components that only dispatch (e.g. a menu button)
// never re-render when game state changes, because dispatch's identity is
// stable across renders while state's isn't.
const GameStateContext = createContext<GameState | null>(null);
const GameDispatchContext = createContext<Dispatch<GameAction> | null>(null);

function initState(): GameState {
  const saved = loadGame();
  return saved ? normalizeItems(saved) : createInitialState();
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, initState);

  // Guards against recording the same run outcome twice. Needed because the
  // reducer itself must stay pure (React Strict Mode double-invokes it in
  // development, which would otherwise double-write history); a ref persists
  // across that double-invocation so this still only fires once per run.
  const recordedEndRef = useRef(false);

  useEffect(() => {
    if (state.status === 'playing') {
      saveGame(state);
      recordedEndRef.current = false;
    } else if (state.status === 'menu') {
      clearSavedGame();
      recordedEndRef.current = false;
    } else if (state.status === 'dead' || state.status === 'won') {
      clearSavedGame();
      if (!recordedEndRef.current) {
        recordedEndRef.current = true;
        saveRunToHistory({
          seed: state.seed,
          depthReached: state.depth,
          turnsTaken: state.turns,
          causeOfDeath: state.status === 'won' ? 'Escaped the dungeon' : 'Slain in the dungeon',
          date: new Date().toISOString(),
        });
      }
    }
  }, [state]);

  return (
    <GameStateContext.Provider value={state}>
      <GameDispatchContext.Provider value={dispatch}>{children}</GameDispatchContext.Provider>
    </GameStateContext.Provider>
  );
}

export function useGameState(): GameState {
  const context = useContext(GameStateContext);
  if (!context) throw new Error('useGameState must be used within a GameProvider');
  return context;
}

export function useGameDispatch(): Dispatch<GameAction> {
  const context = useContext(GameDispatchContext);
  if (!context) throw new Error('useGameDispatch must be used within a GameProvider');
  return context;
}
