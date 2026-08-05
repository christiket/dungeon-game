import type { DungeonLevel, Entity } from './types';
import { hasLineOfSight } from './fov/bresenham';

function manhattanDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Greedy step toward the player: returns candidate moves in preference order
// (best axis first, other axis as a fallback) so the caller can try each one
// until it finds a walkable, unoccupied tile. Mutates monster.ai.behavior as
// a side effect of noticing the player, mirroring a simple idle -> chasing FSM.
export function decideMonsterMove(
  monster: Entity,
  player: Entity,
  dungeon: DungeonLevel,
): Array<{ dx: number; dy: number }> {
  if (!monster.ai) return [];

  const canSeePlayer =
    manhattanDistance(monster.pos, player.pos) <= monster.ai.sightRadius &&
    hasLineOfSight(dungeon, monster.pos, player.pos);

  if (canSeePlayer) {
    monster.ai.behavior = 'chasing';
  }

  if (monster.ai.behavior !== 'chasing') return [];

  const diffX = player.pos.x - monster.pos.x;
  const diffY = player.pos.y - monster.pos.y;
  if (diffX === 0 && diffY === 0) return [];

  const dx = Math.sign(diffX);
  const dy = Math.sign(diffY);
  const primary = Math.abs(diffX) >= Math.abs(diffY) ? { dx, dy: 0 } : { dx: 0, dy };
  const secondary = primary.dx !== 0 ? { dx: 0, dy } : { dx, dy: 0 };

  return dy === 0 && dx === 0 ? [] : [primary, secondary].filter((m) => m.dx !== 0 || m.dy !== 0);
}
