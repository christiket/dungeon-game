import { useGameState } from '../../context/GameContext';

// Rough tone per message so the log reads at a glance: red = you got hurt,
// amber = your offense, green = buffs/healing, blue = loot and gear.
function tone(message: string): string {
  if (/hits you|have died/i.test(message)) return 'is-danger';
  if (/^You hit|dies\.|reach level/i.test(message)) return 'is-attack';
  if (/heals|increases/i.test(message)) return 'is-good';
  if (/pick up|equip/i.test(message)) return 'is-loot';
  return '';
}

export function MessageLog() {
  const state = useGameState();
  const recent = state.log.slice(-5);
  const offset = state.log.length - recent.length;

  return (
    <section className="hud-log" aria-label="Message log" aria-live="polite">
      <ul>
        {recent.map((message, index) => (
          <li
            key={offset + index}
            className={tone(message)}
            style={{ opacity: 0.4 + (0.6 * (index + 1)) / recent.length }}
          >
            {message}
          </li>
        ))}
      </ul>
    </section>
  );
}
