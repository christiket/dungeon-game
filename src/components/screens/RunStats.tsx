import { getAttack, getDefense } from '../../game/combat';
import { MAX_DEPTH } from '../../game/depthTier';
import type { GameState } from '../../game/types';
import { HourglassIcon, ShieldIcon, StairsIcon, StarIcon, SwordIcon } from '../HUD/Icons';

// End-of-run summary cards shared by the victory and death screens.
export function RunStats({ state }: { state: GameState }) {
  const player = state.entities[state.playerId];
  return (
    <div className="splash-stats">
      <div className="splash-stat">
        <StairsIcon size={18} />
        <span className="splash-stat-value">
          {state.depth}/{MAX_DEPTH}
        </span>
        <span className="splash-depth" aria-hidden="true">
          {Array.from({ length: MAX_DEPTH }, (_, i) => (
            <i key={i} className={i < state.depth ? 'is-reached' : ''} />
          ))}
        </span>
        <span className="splash-stat-label">Depth</span>
      </div>
      <div className="splash-stat">
        <StarIcon size={18} />
        <span className="splash-stat-value">{player.level?.level ?? 1}</span>
        <span className="splash-stat-label">Level</span>
      </div>
      <div className="splash-stat">
        <HourglassIcon size={18} />
        <span className="splash-stat-value">{state.turns}</span>
        <span className="splash-stat-label">Turns</span>
      </div>
      <div className="splash-stat">
        <span style={{ display: 'flex', gap: 6 }}>
          <SwordIcon size={18} />
          <ShieldIcon size={18} />
        </span>
        <span className="splash-stat-value">
          {getAttack(player)}
          <span style={{ opacity: 0.4 }}> / </span>
          {getDefense(player)}
        </span>
        <span className="splash-stat-label">Atk / Def</span>
      </div>
    </div>
  );
}
