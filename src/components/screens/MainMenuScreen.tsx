import { useGameDispatch } from '../../context/GameContext';

interface MainMenuScreenProps {
  onShowHistory: () => void;
}

export function MainMenuScreen({ onShowHistory }: MainMenuScreenProps) {
  const dispatch = useGameDispatch();

  function startNewGame() {
    const seed = Math.floor(Math.random() * 2 ** 31);
    dispatch({ type: 'NEW_GAME', seed });
  }

  return (
    <div className="menu-screen">
      <h1>Descent</h1>
      <p>
        A procedurally generated dungeon crawl. Six levels down, each its own mood. Every run is permadeath.
      </p>
      <div className="menu-buttons">
        <button onClick={startNewGame}>New Game</button>
        <button onClick={onShowHistory}>Run History</button>
      </div>
      <div className="controls-help">
        <p>Arrow keys or WASD to move. Walk into a monster to attack it.</p>
        <p>Stand on the stairs (&gt;) and press Enter to descend.</p>
      </div>
    </div>
  );
}
