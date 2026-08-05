import { useGameState } from '../../context/GameContext';

export function MessageLog() {
  const state = useGameState();
  const recent = state.log.slice(-6);

  return (
    <div className="message-log">
      <h2>Log</h2>
      <ul>
        {recent.map((message, index) => (
          <li key={index}>{message}</li>
        ))}
      </ul>
    </div>
  );
}
