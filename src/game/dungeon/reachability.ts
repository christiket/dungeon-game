import type { DungeonLevel, Position } from '../types';

// Flood-fill from a starting tile over all non-wall tiles. Used to verify the
// BSP generator's connectivity guarantee (every floor tile reachable from start).
export function floodFillReachable(dungeon: DungeonLevel, start: Position): Set<string> {
  const visited = new Set<string>();
  const stack: Position[] = [start];

  while (stack.length > 0) {
    const pos = stack.pop() as Position;
    const key = `${pos.x},${pos.y}`;
    if (visited.has(key)) continue;
    if (pos.x < 0 || pos.y < 0 || pos.x >= dungeon.width || pos.y >= dungeon.height) continue;
    if (dungeon.tiles[pos.y][pos.x].type === 'wall') continue;

    visited.add(key);
    stack.push({ x: pos.x + 1, y: pos.y });
    stack.push({ x: pos.x - 1, y: pos.y });
    stack.push({ x: pos.x, y: pos.y + 1 });
    stack.push({ x: pos.x, y: pos.y - 1 });
  }

  return visited;
}

export function countFloorTiles(dungeon: DungeonLevel): number {
  let count = 0;
  for (const row of dungeon.tiles) {
    for (const tile of row) {
      if (tile.type !== 'wall') count += 1;
    }
  }
  return count;
}
