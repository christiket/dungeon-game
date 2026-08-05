import { describe, expect, it } from 'vitest';
import { Rng } from '../game/rng';
import { generateDungeon } from '../game/dungeon/generateBsp';
import { countFloorTiles, floodFillReachable } from '../game/dungeon/reachability';

describe('generateDungeon', () => {
  it('produces a fully connected dungeon for many seeds', () => {
    for (let seed = 0; seed < 25; seed++) {
      const dungeon = generateDungeon(50, 30, new Rng(seed));
      const reachable = floodFillReachable(dungeon, dungeon.playerStart);
      const totalFloorTiles = countFloorTiles(dungeon);

      expect(reachable.size).toBe(totalFloorTiles);
    }
  });

  it('places the stairs down on a reachable floor tile', () => {
    const dungeon = generateDungeon(50, 30, new Rng(42));
    const reachable = floodFillReachable(dungeon, dungeon.playerStart);
    const stairsKey = `${dungeon.stairsDown.x},${dungeon.stairsDown.y}`;

    expect(reachable.has(stairsKey)).toBe(true);
    expect(dungeon.tiles[dungeon.stairsDown.y][dungeon.stairsDown.x].type).toBe('stairsDown');
  });

  it('is deterministic for a given seed', () => {
    const a = generateDungeon(50, 30, new Rng(7));
    const b = generateDungeon(50, 30, new Rng(7));

    expect(a.playerStart).toEqual(b.playerStart);
    expect(a.stairsDown).toEqual(b.stairsDown);
    expect(a.tiles).toEqual(b.tiles);
  });
});
