import type { Entity } from './types';
import type { Rng } from './rng';

export function getAttack(entity: Entity): number {
  const base = entity.combat?.attack ?? 0;
  const weaponBonus = entity.equipment?.weapon?.attackBonus ?? 0;
  return base + weaponBonus;
}

export function getDefense(entity: Entity): number {
  const base = entity.combat?.defense ?? 0;
  const armorBonus = entity.equipment?.armor?.defenseBonus ?? 0;
  return base + armorBonus;
}

// A hit always deals at least 1 damage, with a small random swing so combat
// isn't perfectly predictable.
export function calculateDamage(attacker: Entity, defender: Entity, rng: Rng): number {
  const variance = rng.nextInt(-1, 2);
  const raw = getAttack(attacker) - getDefense(defender) + variance;
  return Math.max(1, raw);
}
