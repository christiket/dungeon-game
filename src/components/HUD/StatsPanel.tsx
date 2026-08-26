import { useGameState } from '../../context/GameContext';
import { getAttack, getDefense } from '../../game/combat';
import { getTierName, MAX_DEPTH } from '../../game/depthTier';

export function StatsPanel() {
  const state = useGameState();
  const player = state.entities[state.playerId];

  return (
    <div className="stats-panel">
      <h2>Stats</h2>
      <div>HP: {player.health?.hp} / {player.health?.maxHp}</div>
      <div>Level: {player.level?.level} (XP {player.level?.xp}/{player.level?.xpToNext})</div>
      <div>Attack: {getAttack(player)}</div>
      <div>Defense: {getDefense(player)}</div>
      <div>
        Depth: {state.depth} / {MAX_DEPTH} — {getTierName(state.depth)}
      </div>
      <div>Turns: {state.turns}</div>
    </div>
  );
}
