import { describe, expect, it } from 'vitest';
import { findPath, nearestReachable } from '../game/pathfinding';
import type { DungeonLevel, Visibility } from '../game/types';

// Builds a tiny dungeon from an ASCII map: '#' wall, '.' floor, '?' floor that
// hasn't been explored yet.
function fromAscii(rows: string[]): { dungeon: DungeonLevel; visibility: Visibility[][] } {
  const tiles = rows.map((row) => [...row].map((c) => ({ type: c === '#' ? ('wall' as const) : ('floor' as const) })));
  const visibility = rows.map((row) => [...row].map((c) => (c === '?' ? 'unseen' : 'remembered') as Visibility));
  const dungeon: DungeonLevel = {
    width: rows[0].length,
    height: rows.length,
    tiles,
    rooms: [],
    playerStart: { x: 1, y: 1 },
    stairsDown: { x: 1, y: 1 },
  };
  return { dungeon, visibility };
}

describe('findPath', () => {
  it('finds the shortest route around walls', () => {
    const { dungeon, visibility } = fromAscii([
      '#######',
      '#.#...#',
      '#.#.#.#',
      '#...#.#',
      '#######',
    ]);
    const path = findPath(dungeon, visibility, { x: 1, y: 1 }, { x: 5, y: 3 });
    expect(path).not.toBeNull();
    expect(path!.at(-1)).toEqual({ x: 5, y: 3 });
    expect(path).toHaveLength(10);
    // Every step is one orthogonal move.
    let prev = { x: 1, y: 1 };
    for (const p of path!) {
      expect(Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y)).toBe(1);
      prev = p;
    }
  });

  it('never routes through unexplored tiles', () => {
    const { dungeon, visibility } = fromAscii([
      '#####',
      '#.?.#',
      '#####',
    ]);
    expect(findPath(dungeon, visibility, { x: 1, y: 1 }, { x: 3, y: 1 })).toBeNull();
  });

  it('routes around blocked tiles but may end on one', () => {
    const { dungeon, visibility } = fromAscii([
      '#####',
      '#...#',
      '#...#',
      '#####',
    ]);
    const blocked = new Set(['2,1']);
    const around = findPath(dungeon, visibility, { x: 1, y: 1 }, { x: 3, y: 1 }, blocked)!;
    expect(around.some((p) => p.x === 2 && p.y === 1)).toBe(false);
    expect(findPath(dungeon, visibility, { x: 1, y: 1 }, { x: 2, y: 1 }, blocked)).toEqual([{ x: 2, y: 1 }]);
  });

  it('rejects walls as destinations', () => {
    const { dungeon, visibility } = fromAscii(['###', '#.#', '###']);
    expect(findPath(dungeon, visibility, { x: 1, y: 1 }, { x: 0, y: 0 })).toBeNull();
  });
});

describe('nearestReachable', () => {
  const { dungeon, visibility } = fromAscii([
    '#########',
    '#...#...#',
    '#...#...#',
    '#.......#',
    '#####?###',
    '#???????#',
    '#########',
  ]);

  it('snaps a click on a wall to the closest walkable tile', () => {
    expect(nearestReachable(dungeon, visibility, { x: 1, y: 1 }, { x: 4, y: 1 })).toEqual({ x: 3, y: 1 });
  });

  it('heads toward unexplored areas by stopping at the explored edge', () => {
    expect(nearestReachable(dungeon, visibility, { x: 1, y: 1 }, { x: 7, y: 5 })).toEqual({ x: 7, y: 3 });
  });

  it('skips blocked tiles and returns null when boxed in', () => {
    const blocked = new Set(['2,1', '1,2']);
    expect(nearestReachable(dungeon, visibility, { x: 1, y: 1 }, { x: 2, y: 1 }, blocked)).toBeNull();
  });
});

describe('auto-explore', () => {
  it('walks a whole floor, finding the stairs and picking up every item', async () => {
    const { gameReducer } = await import('../game/reducer');
    const { nextExploreGoal } = await import('../game/pathfinding');
    type S = import('../game/types').GameState;
    for (const seed of [3, 11, 27]) {
      let state = gameReducer({} as S, { type: 'NEW_GAME', seed });
      // A peaceful floor: no monsters, just the layout and the loot.
      state = {
        ...state,
        entities: Object.fromEntries(Object.entries(state.entities).filter(([, e]) => e.isPlayer || e.groundItem)),
      };
      const skip = new Set<string>();
      for (let step = 0; step < 4000; step++) {
        const player = state.entities[state.playerId];
        const items = new Set(
          Object.values(state.entities)
            .filter((e) => e.groundItem && state.visibility[e.pos.y][e.pos.x] !== 'unseen')
            .map((e) => `${e.pos.x},${e.pos.y}`),
        );
        const goal = nextExploreGoal(state.dungeon, state.visibility, player.pos, new Set(), items, skip);
        if (!goal) break;
        const path = findPath(state.dungeon, state.visibility, player.pos, goal)!;
        const next = path[0];
        state = gameReducer(state, { type: 'MOVE_PLAYER', direction: { dx: next.x - player.pos.x, dy: next.y - player.pos.y } });
        const now = state.entities[state.playerId].pos;
        if (now.x === goal.x && now.y === goal.y) skip.add(`${now.x},${now.y}`);
      }
      const stairs = state.dungeon.tiles.flatMap((row, y) => row.map((t, x) => ({ t, x, y }))).find((c) => c.t.type === 'stairsDown')!;
      expect(state.visibility[stairs.y][stairs.x]).not.toBe('unseen');
      expect(Object.values(state.entities).filter((e) => e.groundItem)).toHaveLength(0);
    }
  });
});
