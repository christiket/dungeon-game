import { useGameState } from '../../context/GameContext';
import { getAttack, getDefense } from '../../game/combat';
import { HeartIcon, ShieldIcon, StarIcon, SwordIcon } from './Icons';

function Bar({ value, max, variant }: { value: number; max: number; variant: 'hp' | 'xp' }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const low = variant === 'hp' && pct <= 30;
  return (
    <div className={`hud-bar hud-bar-${variant}${low ? ' hud-bar-low' : ''}`}>
      <div className="hud-bar-fill" style={{ width: `${pct}%` }} />
      <span className="hud-bar-text">
        {value} / {max}
      </span>
    </div>
  );
}

export function StatsPanel() {
  const state = useGameState();
  const player = state.entities[state.playerId];
  const hp = player.health?.hp ?? 0;
  const maxHp = player.health?.maxHp ?? 0;
  const lvl = player.level;

  return (
    <section className="hud-panel hud-stats" aria-label="Player stats">
      <div className="hud-level-badge" title={`Level ${lvl?.level ?? 1}`}>
        <span className="hud-level-label">LV</span>
        <span className="hud-level-value">{lvl?.level ?? 1}</span>
      </div>
      <div className="hud-stats-body">
        <div className="hud-bar-row" title="Health">
          <HeartIcon className="hud-icon-hp" size={16} />
          <Bar value={hp} max={maxHp} variant="hp" />
        </div>
        <div className="hud-bar-row" title="Experience to next level">
          <StarIcon className="hud-icon-xp" size={16} />
          <Bar value={lvl?.xp ?? 0} max={lvl?.xpToNext ?? 0} variant="xp" />
        </div>
        <div className="hud-chips">
          <span className="hud-chip" title="Attack">
            <SwordIcon size={14} className="hud-icon-atk" />
            {getAttack(player)}
          </span>
          <span className="hud-chip" title="Defense">
            <ShieldIcon size={14} className="hud-icon-def" />
            {getDefense(player)}
          </span>
        </div>
      </div>
    </section>
  );
}
