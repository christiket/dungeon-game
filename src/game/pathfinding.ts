import type { DungeonLevel, Position, Visibility } from './types';

const STEPS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

const keyOf = (x: number, y: number) => `${x},${y}`;

// Whether the player could ever travel onto this tile by clicking: it must be
// non-wall and already explored (seen at least once).
export function isTravelable(dungeon: DungeonLevel, visibility: Visibility[][], x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= dungeon.width || y >= dungeon.height) return false;
  return dungeon.tiles[y][x].type !== 'wall' && visibility[y][x] !== 'unseen';
}

// Shortest 4-directional path over explored, non-wall tiles (BFS — every step
// costs one turn, so BFS is already optimal). `blocked` holds tiles to route
// around (e.g. monsters); the goal itself is always allowed so a monster can
// be targeted. Returns the steps after `from`, ending at `to`, or null.
export function findPath(
  dungeon: DungeonLevel,
  visibility: Visibility[][],
  from: Position,
  to: Position,
  blocked: ReadonlySet<string> = new Set(),
): Position[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  if (!isTravelable(dungeon, visibility, to.x, to.y)) return null;

  const goal = keyOf(to.x, to.y);
  const cameFrom = new Map<string, string | null>([[keyOf(from.x, from.y), null]]);
  const queue: Position[] = [from];

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const { dx, dy } of STEPS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const k = keyOf(nx, ny);
      if (cameFrom.has(k)) continue;
      if (!isTravelable(dungeon, visibility, nx, ny)) continue;
      if (k !== goal && blocked.has(k)) continue;
      cameFrom.set(k, keyOf(current.x, current.y));
      if (k === goal) return rebuild(cameFrom, goal);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function rebuild(cameFrom: Map<string, string | null>, goal: string): Position[] {
  const path: Position[] = [];
  let k: string | null = goal;
  while (k !== null) {
    const [x, y] = k.split(',').map(Number);
    path.push({ x, y });
    k = cameFrom.get(k) ?? null;
  }
  path.reverse();
  return path.slice(1); // drop the starting tile
}
