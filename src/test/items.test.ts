import { describe, expect, it } from 'vitest';
import { FUSE_STEP, ITEM_TEMPLATES, addItemToPlayer, mergeDuplicates, consumeItem, displayName, instantiateItem } from '../game/items';
import { getAttack, getDefense } from '../game/combat';
import { gameReducer, MONSTER_DROP_CHANCE } from '../game/reducer';
import { ITEM_SPAWN_MULTIPLIER } from '../game/spawn';
import type { Entity, GameState } from '../game/types';

const template = (name: string) => ITEM_TEMPLATES.find((t) => t.name === name)!;
const make = (name: string) => instantiateItem(template(name));

function player(overrides: Partial<Entity> = {}): Entity {
  return {
    id: 'player',
    pos: { x: 0, y: 0 },
    glyph: '@',
    color: '#fff',
    name: 'You',
    isPlayer: true,
    health: { hp: 10, maxHp: 30 },
    combat: { attack: 5, defense: 2 },
    inventory: [],
    equipment: {},
    ...overrides,
  };
}

describe('stacking consumables', () => {
  it('stacks a duplicate potion into one slot', () => {
    let p = addItemToPlayer(player(), make('Healing Potion')).player;
    const result = addItemToPlayer(p, make('Healing Potion'));
    p = result.player;
    expect(p.inventory).toHaveLength(1);
    expect(p.inventory![0].count).toBe(2);
    expect(result.tone).toBe('stack');
    expect(result.text).toBe('Healing Potion ×2');
  });

  it('keeps different consumables in separate slots', () => {
    let p = addItemToPlayer(player(), make('Strength Scroll')).player;
    p = addItemToPlayer(p, make('Warding Scroll')).player;
    expect(p.inventory).toHaveLength(2);
  });

  it('using one from a stack keeps the rest', () => {
    let p = addItemToPlayer(player(), make('Healing Potion')).player;
    p = addItemToPlayer(p, make('Healing Potion')).player;
    const state = { entities: { player: p }, playerId: 'player', log: [] } as unknown as GameState;
    const after = consumeItem(state, p.inventory![0].id);
    const left = after.entities.player;
    expect(left.inventory![0].count).toBe(1);
    expect(left.health!.hp).toBe(25);
    const empty = consumeItem(after, left.inventory![0].id).entities.player;
    expect(empty.inventory).toHaveLength(0);
  });
});

describe('fusing gear', () => {
  it('fuses a duplicate sword in the bag into +1 with a higher bonus', () => {
    let p = addItemToPlayer(player(), make('Iron Sword')).player;
    const result = addItemToPlayer(p, make('Iron Sword'));
    p = result.player;
    expect(p.inventory).toHaveLength(1);
    expect(p.inventory![0].fuseLevel).toBe(1);
    expect(p.inventory![0].attackBonus).toBe(template('Iron Sword').attackBonus! + FUSE_STEP.weapon);
    expect(result.tone).toBe('fuse');
    expect(displayName(p.inventory![0])).toBe('Iron Sword +1');
  });

  it('fuses straight into equipped gear and raises the stat immediately', () => {
    const sword = make('Iron Sword');
    const armor = make('Leather Armor');
    let p = player({ equipment: { weapon: sword, armor } });
    const atk = getAttack(p);
    const def = getDefense(p);
    p = addItemToPlayer(p, make('Iron Sword')).player;
    p = addItemToPlayer(p, make('Iron Sword')).player;
    p = addItemToPlayer(p, make('Leather Armor')).player;
    expect(p.inventory).toHaveLength(0);
    expect(p.equipment!.weapon!.fuseLevel).toBe(2);
    expect(getAttack(p)).toBe(atk + 2 * FUSE_STEP.weapon);
    expect(getDefense(p)).toBe(def + FUSE_STEP.armor);
  });
});

describe('merging duplicates already in the bag', () => {
  it('folds four loose swords into the equipped sword', () => {
    const p = player({
      equipment: { weapon: make('Iron Sword') },
      inventory: [make('Healing Potion'), make('Iron Sword'), make('Iron Sword'), make('Iron Sword'), make('Iron Sword')],
    });
    const atk = getAttack(p);
    const merged = mergeDuplicates(p);
    expect(merged.inventory!.map((i) => i.name)).toEqual(['Healing Potion']);
    expect(merged.equipment!.weapon!.fuseLevel).toBe(4);
    expect(getAttack(merged)).toBe(atk + 4 * FUSE_STEP.weapon);
  });

  it('fuses loose swords together when none is equipped, keeping their levels', () => {
    const plus2 = { ...make('Iron Sword'), fuseLevel: 2 };
    const merged = mergeDuplicates(player({ inventory: [make('Iron Sword'), plus2] }));
    expect(merged.inventory).toHaveLength(1);
    expect(merged.inventory![0].fuseLevel).toBe(3);
  });

  it('sums duplicate potions and leaves a clean bag untouched', () => {
    const merged = mergeDuplicates(player({ inventory: [make('Healing Potion'), { ...make('Healing Potion'), count: 2 }] }));
    expect(merged.inventory).toHaveLength(1);
    expect(merged.inventory![0].count).toBe(3);
    const clean = player({ inventory: [make('Healing Potion'), make('Iron Sword')] });
    expect(mergeDuplicates(clean)).toBe(clean);
  });

  it('merges a save with duplicates as soon as it is loaded', () => {
    const base = gameReducer({} as GameState, { type: 'NEW_GAME', seed: 3 });
    const pl = base.entities[base.playerId];
    const dirty = { ...base, entities: { ...base.entities, [pl.id]: { ...pl, inventory: [make('Iron Sword'), make('Iron Sword')] } } };
    const loaded = gameReducer(base, { type: 'LOAD_STATE', state: dirty });
    expect(loaded.entities[pl.id].inventory).toHaveLength(1);
  });
});

describe('loot tuning', () => {
  it('boosts floor items by 25% and gives monsters a drop chance', () => {
    expect(ITEM_SPAWN_MULTIPLIER).toBe(1.25);
    expect(MONSTER_DROP_CHANCE).toBeGreaterThan(0);
  });

  it('spawns more items per floor on average', () => {
    let total = 0;
    const runs = 40;
    for (let seed = 1; seed <= runs; seed++) {
      const s = gameReducer({} as GameState, { type: 'NEW_GAME', seed });
      total += Object.values(s.entities).filter((e) => e.groundItem).length;
    }
    // Old range was 2–4 (avg 3); boosted range is 3–5 (avg ~3.9).
    expect(total / runs).toBeGreaterThan(3.4);
  });
});

describe('monster loot drops', () => {
  it('drops an item on roughly a quarter of kills, on the monster tile', () => {
    const base = gameReducer({} as GameState, { type: 'NEW_GAME', seed: 7 });
    const p = base.entities[base.playerId];
    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
    const dir = dirs.find(({ dx, dy }) => base.dungeon.tiles[p.pos.y + dy][p.pos.x + dx].type !== 'wall')!;
    const at = { x: p.pos.x + dir.dx, y: p.pos.y + dir.dy };
    const others = Object.fromEntries(
      Object.entries(base.entities).filter(([, e]) => e.isPlayer || (!e.health && !(e.pos.x === at.x && e.pos.y === at.y))),
    );

    let drops = 0;
    const runs = 200;
    for (let turns = 0; turns < runs; turns++) {
      const monster: Entity = {
        id: 'm',
        pos: at,
        glyph: 'g',
        color: '#0f0',
        name: 'Goblin',
        health: { hp: 1, maxHp: 1 },
        combat: { attack: 0, defense: 0 },
        xpValue: 1,
      };
      const state: GameState = { ...base, turns, entities: { ...others, m: monster } };
      const after = gameReducer(state, { type: 'MOVE_PLAYER', direction: dir });
      expect(after.entities.m).toBeUndefined();
      const drop = Object.values(after.entities).find((e) => e.id === 'drop-m');
      if (drop) {
        drops++;
        expect(drop.pos).toEqual(at);
        expect(drop.groundItem).toBeDefined();
      }
    }
    const rate = drops / runs;
    expect(rate).toBeGreaterThan(MONSTER_DROP_CHANCE - 0.1);
    expect(rate).toBeLessThan(MONSTER_DROP_CHANCE + 0.1);
  });
});
