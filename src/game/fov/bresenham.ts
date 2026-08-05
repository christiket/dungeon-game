import type { DungeonLevel, Position, Visibility } from '../types';

function isWall(dungeon: DungeonLevel, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= dungeon.width || y >= dungeon.height) return true;
  return dungeon.tiles[y][x].type === 'wall';
}

function bresenhamLine(x0: number, y0: number, x1: number, y1: number): Position[] {
  const points: Position[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;

  while (true) {
    points.push({ x, y });
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }

  return points;
}

// Walks the line between two points and checks every tile in between (but not
// the endpoints themselves) for a wall. Simple and easy to reason about, at
// the cost of some minor asymmetry vs. true shadowcasting at longer ranges.
export function hasLineOfSight(dungeon: DungeonLevel, from: Position, to: Position): boolean {
  const line = bresenhamLine(from.x, from.y, to.x, to.y);
  for (let i = 1; i < line.length - 1; i++) {
    if (isWall(dungeon, line[i].x, line[i].y)) return false;
  }
  return true;
}

// Recomputes the visibility grid from scratch each call: previously-visible
// tiles fade to "remembered", then every tile within radius+line-of-sight of
// the origin becomes "visible". Cheap enough at roguelike map sizes that no
// incremental/cached update is needed.
export function computeVisibility(
  dungeon: DungeonLevel,
  origin: Position,
  radius: number,
  previous: Visibility[][],
): Visibility[][] {
  const result: Visibility[][] = previous.map((row) =>
    row.map((cell) => (cell === 'visible' ? 'remembered' : cell)),
  );

  const minY = Math.max(0, origin.y - radius);
  const maxY = Math.min(dungeon.height - 1, origin.y + radius);
  const minX = Math.max(0, origin.x - radius);
  const maxX = Math.min(dungeon.width - 1, origin.x + radius);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - origin.x;
      const dy = y - origin.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (hasLineOfSight(dungeon, origin, { x, y })) {
        result[y][x] = 'visible';
      }
    }
  }

  return result;
}

export function createUnseenGrid(width: number, height: number): Visibility[][] {
  return Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'unseen' as Visibility),
  );
}
