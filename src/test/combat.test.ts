import { describe, expect, it } from 'vitest';
import { Rng } from '../game/rng';
import { calculateDamage, getAttack, getDefense } from '../game/combat';
import type { Entity } from '../game/types';

function makeEntity(overrides: Partial<Entity> = {}): Entity {
  return {
    id: 'test',
    pos: { x: 0, y: 0 },
    glyph: '@',
    color: '#fff',
    name: 'Test',
    combat: { attack: 5, defense: 2 },
    ...overrides,
  };
}

describe('getAttack / getDefense', () => {
  it('adds equipped weapon/armor bonuses to base stats', () => {
    const entity = makeEntity({
      equipment: {
        weapon: { id: 'w', name: 'Sword', glyph: '/', color: '#fff', kind: 'weapon', attackBonus: 3 },
        armor: { id: 'a', name: 'Mail', glyph: '[', color: '#fff', kind: 'armor', defenseBonus: 4 },
      },
    });

    expect(getAttack(entity)).toBe(8);
    expect(getDefense(entity)).toBe(6);
  });

  it('falls back to 0 when combat stats are missing', () => {
    const entity = makeEntity({ combat: undefined });
    expect(getAttack(entity)).toBe(0);
    expect(getDefense(entity)).toBe(0);
  });
});

describe('calculateDamage', () => {
  it('never deals less than 1 damage even against high defense', () => {
    const attacker = makeEntity({ combat: { attack: 1, defense: 0 } });
    const defender = makeEntity({ combat: { attack: 0, defense: 100 } });
    const rng = new Rng(1);

    for (let i = 0; i < 20; i++) {
      expect(calculateDamage(attacker, defender, rng)).toBeGreaterThanOrEqual(1);
    }
  });

  it('is deterministic for a given rng seed', () => {
    const attacker = makeEntity({ combat: { attack: 10, defense: 0 } });
    const defender = makeEntity({ combat: { attack: 0, defense: 3 } });

    const damageA = calculateDamage(attacker, defender, new Rng(99));
    const damageB = calculateDamage(attacker, defender, new Rng(99));

    expect(damageA).toBe(damageB);
  });
});
