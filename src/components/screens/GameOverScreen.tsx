import { useGameDispatch, useGameState } from '../../context/GameContext';

export function GameOverScreen() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const player = state.entities[state.playerId];

  return (
    <div className="game-over-screen">
      <h1>You Died</h1>
      <p>
        {player.name} reached depth {state.depth} at level {player.level?.level}, in {state.turns} turns.
      </p>
      <button onClick={() => dispatch({ type: 'RETURN_TO_MENU' })}>Return to Menu</button>
    </div>
  );
}
