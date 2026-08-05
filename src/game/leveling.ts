import type { Entity } from './types';

export function xpToNextLevel(level: number): number {
  return Math.round(10 * Math.pow(level, 1.5));
}

export function createLevelComponent() {
  return { level: 1, xp: 0, xpToNext: xpToNextLevel(1) };
}

// Applies XP, handles (possibly multiple) level-ups in one call, and bumps
// maxHp/attack/defense per level gained. Returns a new entity (never mutates).
export function grantXp(entity: Entity, amount: number): { entity: Entity; levelsGained: number } {
  if (!entity.level) return { entity, levelsGained: 0 };

  let { level, xp, xpToNext } = entity.level;
  xp += amount;
  let levelsGained = 0;
  let maxHp = entity.health?.maxHp ?? 0;
  let attack = entity.combat?.attack ?? 0;
  let defense = entity.combat?.defense ?? 0;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    xpToNext = xpToNextLevel(level);
    levelsGained += 1;
    maxHp += 5;
    attack += 1;
    defense += 1;
  }

  if (levelsGained === 0) {
    return { entity: { ...entity, level: { ...entity.level, xp } }, levelsGained: 0 };
  }

  return {
    entity: {
      ...entity,
      level: { level, xp, xpToNext },
      health: entity.health ? { hp: maxHp, maxHp } : entity.health,
      combat: entity.combat ? { attack, defense } : entity.combat,
    },
    levelsGained,
  };
}
