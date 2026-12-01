import { describe, expect, it } from 'vitest';
import { ITEM_DEFS, MONSTER_DEFS, SPRITE_GRID, itemSprite, monsterSprite } from '../game/render/spriteArt';
import { ITEM_TEMPLATES } from '../game/items';

const ALL = { ...MONSTER_DEFS, ...ITEM_DEFS };

describe('sprite art', () => {
  it.each(Object.entries(ALL))('%s is a well-formed pixel map', (_name, def) => {
    const width = def.art[0].length;
    for (const row of def.art) expect(row).toHaveLength(width);
    // Fits the shared grid with room for the 1px outline.
    expect(width).toBeLessThanOrEqual(SPRITE_GRID);
    expect(def.art.length).toBeLessThanOrEqual(def.baseline + 1);
    for (const row of def.art) for (const ch of row) if (ch !== '.') expect(def.palette[ch]).toBeDefined();
  });

  it('has art for every item that can spawn', () => {
    for (const t of ITEM_TEMPLATES) expect(itemSprite(t.name)).toBeDefined();
  });

  it('gives monsters a two-frame idle', () => {
    expect(monsterSprite('Goblin')?.frames).toBe(2);
    expect(monsterSprite('Orc')?.frames).toBe(2);
  });
});
