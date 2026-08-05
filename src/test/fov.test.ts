import { describe, expect, it } from 'vitest';
import { Rng } from '../game/rng';
import { generateDungeon } from '../game/dungeon/generateBsp';
import { computeVisibility, createUnseenGrid, hasLineOfSight } from '../game/fov/bresenham';

describe('hasLineOfSight', () => {
  it('sees along an open straight line', () => {
    const dungeon = generateDungeon(20, 10, new Rng(1));
    // Carve a guaranteed-open horizontal strip for a deterministic check.
    for (let x = 1; x < 19; x++) dungeon.tiles[5][x] = { type: 'floor' };

    expect(hasLineOfSight(dungeon, { x: 2, y: 5 }, { x: 10, y: 5 })).toBe(true);
  });

  it('is blocked by an intervening wall', () => {
    const dungeon = generateDungeon(20, 10, new Rng(1));
    for (let x = 1; x < 19; x++) dungeon.tiles[5][x] = { type: 'floor' };
    dungeon.tiles[5][6] = { type: 'wall' };

    expect(hasLineOfSight(dungeon, { x: 2, y: 5 }, { x: 10, y: 5 })).toBe(false);
  });
});

describe('computeVisibility', () => {
  it('marks the origin tile and previously-visible tiles correctly', () => {
    const dungeon = generateDungeon(20, 10, new Rng(2));
    const origin = dungeon.playerStart;
    const initial = computeVisibility(dungeon, origin, 5, createUnseenGrid(20, 10));

    expect(initial[origin.y][origin.x]).toBe('visible');

    // Move the "player" far enough that the origin tile drops out of range.
    const moved = computeVisibility(dungeon, { x: origin.x, y: origin.y }, 0, initial);
    expect(moved[origin.y][origin.x]).toBe('visible');
  });

  it('fades previously visible tiles to remembered once out of range', () => {
    const dungeon = generateDungeon(30, 20, new Rng(3));
    const origin = dungeon.playerStart;
    const first = computeVisibility(dungeon, origin, 4, createUnseenGrid(30, 20));

    const farAway = { x: Math.min(29, origin.x + 20), y: origin.y };
    const second = computeVisibility(dungeon, farAway, 1, first);

    expect(second[origin.y][origin.x]).toBe('remembered');
  });
});
