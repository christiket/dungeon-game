import { useEffect } from 'react';
import { useGameDispatch, useGameState } from '../context/GameContext';

const DIRECTIONS: Record<string, { dx: number; dy: number }> = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
};

export function useKeyboardInput(): void {
  const state = useGameState();
  const dispatch = useGameDispatch();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (state.status !== 'playing') return;

      const direction = DIRECTIONS[event.key] ?? DIRECTIONS[event.key.toLowerCase()];
      if (direction) {
        event.preventDefault();
        dispatch({ type: 'MOVE_PLAYER', direction });
        return;
      }

      if (event.key === '>' || event.key === 'Enter') {
        event.preventDefault();
        dispatch({ type: 'DESCEND' });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.status, dispatch]);
}
