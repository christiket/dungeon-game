import { useGameDispatch, useGameState } from '../../context/GameContext';

export function GameWonScreen() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const player = state.entities[state.playerId];

  return (
    <div className="game-over-screen game-won-screen">
      <h1>You Escaped</h1>
      <p>
        {player.name} clawed their way out of the Forsaken Keep at level {player.level?.level}, in {state.turns}{' '}
        turns.
      </p>
      <button onClick={() => dispatch({ type: 'RETURN_TO_MENU' })}>Return to Menu</button>
    </div>
  );
}
