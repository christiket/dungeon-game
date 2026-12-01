import { useEffect, useState } from 'react';
import { loadRunHistory } from '../../game/persistence';
import { getTierName } from '../../game/depthTier';
import type { RunHistoryEntry } from '../../game/types';
import { SplashScene } from './SplashScene';
import { useSplashKeys } from './splashKeys';

interface HistoryScreenProps {
  onBack: () => void;
}

export function HistoryScreen({ onBack }: HistoryScreenProps) {
  const [history, setHistory] = useState<RunHistoryEntry[]>([]);
  useSplashKeys(onBack, onBack);

  useEffect(() => {
    setHistory(loadRunHistory());
  }, []);

  return (
    <SplashScene mood="title" tier={0}>
      <p className="splash-eyebrow">Chronicle of the fallen</p>
      <h1 className="splash-title" style={{ fontSize: 'clamp(2.4rem, 7vw, 4rem)' }}>
        RUN HISTORY
      </h1>

      <div className="splash-panel">
        {history.length === 0 ? (
          <p className="splash-empty">No runs recorded yet. The dungeon awaits.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Outcome</th>
                <th>Depth</th>
                <th>Turns</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {[...history].reverse().map((entry, index) => {
                const escaped = entry.causeOfDeath === 'Escaped the dungeon';
                return (
                  <tr key={index}>
                    <td>
                      <span className={`run-badge ${escaped ? 'is-escaped' : 'is-slain'}`}>
                        {escaped ? 'Escaped' : 'Slain'}
                      </span>
                    </td>
                    <td className="num">
                      {entry.depthReached} · {getTierName(entry.depthReached)}
                    </td>
                    <td className="num">{entry.turnsTaken}</td>
                    <td>{new Date(entry.date).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="splash-actions">
        <button className="splash-btn" onClick={onBack}>
          Back <kbd>ESC</kbd>
        </button>
      </div>
    </SplashScene>
  );
}
