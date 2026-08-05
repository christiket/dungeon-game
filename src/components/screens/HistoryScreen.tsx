import { useEffect, useState } from 'react';
import { loadRunHistory } from '../../game/persistence';
import type { RunHistoryEntry } from '../../game/types';

interface HistoryScreenProps {
  onBack: () => void;
}

export function HistoryScreen({ onBack }: HistoryScreenProps) {
  const [history, setHistory] = useState<RunHistoryEntry[]>([]);

  useEffect(() => {
    setHistory(loadRunHistory());
  }, []);

  return (
    <div className="history-screen">
      <h1>Run History</h1>
      {history.length === 0 ? (
        <p>No runs recorded yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Depth</th>
              <th>Turns</th>
              <th>Cause</th>
            </tr>
          </thead>
          <tbody>
            {[...history].reverse().map((entry, index) => (
              <tr key={index}>
                <td>{new Date(entry.date).toLocaleString()}</td>
                <td>{entry.depthReached}</td>
                <td>{entry.turnsTaken}</td>
                <td>{entry.causeOfDeath}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button onClick={onBack}>Back</button>
    </div>
  );
}
