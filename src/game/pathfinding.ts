import type { DungeonLevel, Position, Visibility } from './types';
import { blockingPropAt } from './dungeon/props';

const STEPS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

const keyOf = (x: number, y: number) => `${x},${y}`;

// Whether the player could ever travel onto this tile by clicking: it must be
// non-wall and already explored (seen at least once). Solid props count —
// clicking a chest or shrine walks up to it and uses it.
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
      if (k !== goal && (blocked.has(k) || blockingPropAt(dungeon, nx, ny))) continue;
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

// For rough clicks (the minimap): the explored tile the player can actually
// walk to that lies closest to `near`. Clicking into a wall, a gap or fog
// still sends you to the nearest reachable spot in that direction. Ties go
// to the tile with the shorter walk. Returns null if nowhere else is reachable.
export function nearestReachable(
  dungeon: DungeonLevel,
  visibility: Visibility[][],
  from: Position,
  near: Position,
  blocked: ReadonlySet<string> = new Set(),
): Position | null {
  const seen = new Set([keyOf(from.x, from.y)]);
  const queue: Position[] = [from];
  let best: Position | null = null;
  let bestDist = Infinity;

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (head > 0) {
      const d = (current.x - near.x) ** 2 + (current.y - near.y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = current;
      }
    }
    for (const { dx, dy } of STEPS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const k = keyOf(nx, ny);
      if (seen.has(k) || blocked.has(k) || blockingPropAt(dungeon, nx, ny) || !isTravelable(dungeon, visibility, nx, ny))
        continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return best;
}

// Auto-explore: the nearest place worth walking to, by walking distance.
// That's a known item lying on the floor, or the edge of the map you've
// seen (an explored tile next to one you haven't). `skip` holds edges that
// turned out not to open anything up, so explore doesn't keep returning to
// them. Returns null once the whole reachable floor is explored.
export function nextExploreGoal(
  dungeon: DungeonLevel,
  visibility: Visibility[][],
  from: Position,
  blocked: ReadonlySet<string> = new Set(),
  items: ReadonlySet<string> = new Set(),
  skip: ReadonlySet<string> = new Set(),
): Position | null {
  const isFrontier = (x: number, y: number) =>
    STEPS.some(({ dx, dy }) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < dungeon.width && ny < dungeon.height && visibility[ny][nx] === 'unseen';
    });

  const seen = new Set([keyOf(from.x, from.y)]);
  const queue: Position[] = [from];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (head > 0) {
      const k = keyOf(current.x, current.y);
      if (items.has(k) || (!skip.has(k) && isFrontier(current.x, current.y))) return current;
    }
    for (const { dx, dy } of STEPS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const k = keyOf(nx, ny);
      if (seen.has(k) || blocked.has(k) || blockingPropAt(dungeon, nx, ny) || !isTravelable(dungeon, visibility, nx, ny))
        continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
