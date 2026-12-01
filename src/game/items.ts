import type { Entity, GameState, Item } from './types';
import { createId } from './id';

export const ITEM_TEMPLATES: Array<Omit<Item, 'id'>> = [
  { name: 'Healing Potion', glyph: '!', color: '#e05a8a', kind: 'potion', effect: { kind: 'heal', amount: 15 } },
  { name: 'Strength Scroll', glyph: '?', color: '#e0c95a', kind: 'scroll', effect: { kind: 'damageBoost', amount: 2 } },
  { name: 'Warding Scroll', glyph: '?', color: '#7fb0e0', kind: 'scroll', effect: { kind: 'defenseBoost', amount: 2 } },
  { name: 'Iron Sword', glyph: '/', color: '#b0b0c0', kind: 'weapon', attackBonus: 3 },
  { name: 'Leather Armor', glyph: '[', color: '#a0784a', kind: 'armor', defenseBonus: 2 },
];

export function instantiateItem(template: Omit<Item, 'id'>): Item {
  return { ...template, id: createId('item') };
}

// --- Stacking & fusing -----------------------------------------------------
// Duplicates never take a second slot:
//  - consumables (potions/scrolls) stack: "Healing Potion ×3"
//  - gear (weapon/armor) fuses into the copy you already own, equipped or
//    not, raising its bonus: "Iron Sword +2"

// Bonus added per fuse, by gear kind.
export const FUSE_STEP = { weapon: 2, armor: 1 } as const;

export function isGear(item: Item): boolean {
  return item.kind === 'weapon' || item.kind === 'armor';
}

export function stackCount(item: Item): number {
  return item.count ?? 1;
}

// "Iron Sword +2" / "Healing Potion" — the name players see.
export function displayName(item: Item): string {
  const level = item.fuseLevel ?? 0;
  return level > 0 ? `${item.name} +${level}` : item.name;
}

// One fuse level (also used by the Abyss forge to temper gear).
export function fuse(item: Item): Item {
  const level = (item.fuseLevel ?? 0) + 1;
  if (item.kind === 'weapon') return { ...item, fuseLevel: level, attackBonus: (item.attackBonus ?? 0) + FUSE_STEP.weapon };
  return { ...item, fuseLevel: level, defenseBonus: (item.defenseBonus ?? 0) + FUSE_STEP.armor };
}

export interface PickupResult {
  player: Entity;
  text: string;
  tone: 'new' | 'stack' | 'fuse';
}

// Adds `item` to the player, stacking or fusing it into an existing copy
// (matched by name) when there is one.
export function addItemToPlayer(player: Entity, item: Item): PickupResult {
  const inventory = player.inventory ?? [];

  if (isGear(item)) {
    const slot = item.kind === 'weapon' ? 'weapon' : 'armor';
    const equipped = player.equipment?.[slot];
    if (equipped?.name === item.name) {
      const fused = fuse(equipped);
      return {
        player: { ...player, equipment: { ...player.equipment, [slot]: fused } },
        text: `${displayName(fused)}!`,
        tone: 'fuse',
      };
    }
    const index = inventory.findIndex((i) => i.name === item.name);
    if (index >= 0) {
      const fused = fuse(inventory[index]);
      return {
        player: { ...player, inventory: inventory.map((i, n) => (n === index ? fused : i)) },
        text: `${displayName(fused)}!`,
        tone: 'fuse',
      };
    }
  } else {
    const index = inventory.findIndex((i) => i.name === item.name);
    if (index >= 0) {
      const stacked = { ...inventory[index], count: stackCount(inventory[index]) + stackCount(item) };
      return {
        player: { ...player, inventory: inventory.map((i, n) => (n === index ? stacked : i)) },
        text: `${item.name} ×${stacked.count}`,
        tone: 'stack',
      };
    }
  }

  return { player: { ...player, inventory: [...inventory, item] }, text: `+ ${item.name}`, tone: 'new' };
}

// Folds `dup` (and everything already fused into it) into `base`.
function fuseAll(base: Item, dup: Item): Item {
  let result = base;
  for (let n = 0; n < (dup.fuseLevel ?? 0) + 1; n++) result = fuse(result);
  return result;
}

// Collapses any duplicates already sitting in the bag — from old saves, or
// from swapping equipped gear back into a bag that holds another copy.
// Gear folds into the equipped copy when there is one, otherwise into the
// first copy in the bag; consumables sum their counts. Returns the same
// object when there's nothing to merge.
export function mergeDuplicates(player: Entity): Entity {
  const inventory = player.inventory;
  if (!inventory || inventory.length === 0) return player;

  let equipment = player.equipment;
  const merged: Item[] = [];
  let changed = false;

  for (const item of inventory) {
    if (isGear(item)) {
      const slot = item.kind === 'weapon' ? 'weapon' : 'armor';
      const equipped = equipment?.[slot];
      if (equipped?.name === item.name) {
        equipment = { ...equipment, [slot]: fuseAll(equipped, item) };
        changed = true;
        continue;
      }
    }
    const index = merged.findIndex((m) => m.name === item.name);
    if (index < 0) {
      merged.push(item);
      continue;
    }
    changed = true;
    merged[index] = isGear(item)
      ? fuseAll(merged[index], item)
      : { ...merged[index], count: stackCount(merged[index]) + stackCount(item) };
  }

  return changed ? { ...player, inventory: merged, equipment } : player;
}

function applyItemEffect(state: GameState, item: Item, targetId: string): GameState {
  const target = state.entities[targetId];
  if (!target || !item.effect) return state;

  let updatedTarget = target;
  const log = [...state.log];

  switch (item.effect.kind) {
    case 'heal': {
      if (target.health) {
        const newHp = Math.min(target.health.maxHp, target.health.hp + item.effect.amount);
        log.push(`${target.name} ${target.isPlayer ? 'heal' : 'heals'} for ${newHp - target.health.hp} HP.`);
        updatedTarget = { ...target, health: { ...target.health, hp: newHp } };
      }
      break;
    }
    case 'damageBoost': {
      if (target.combat) {
        log.push(`${target.name}'s attack increases by ${item.effect.amount}.`);
        updatedTarget = { ...target, combat: { ...target.combat, attack: target.combat.attack + item.effect.amount } };
      }
      break;
    }
    case 'defenseBoost': {
      if (target.combat) {
        log.push(`${target.name}'s defense increases by ${item.effect.amount}.`);
        updatedTarget = { ...target, combat: { ...target.combat, defense: target.combat.defense + item.effect.amount } };
      }
      break;
    }
  }

  return { ...state, entities: { ...state.entities, [targetId]: updatedTarget }, log };
}

export function equipItem(state: GameState, itemId: string): GameState {
  const player = state.entities[state.playerId];
  const item = player.inventory?.find((i) => i.id === itemId);
  if (!item || (item.kind !== 'weapon' && item.kind !== 'armor')) return state;

  const slot = item.kind === 'weapon' ? 'weapon' : 'armor';
  const currentlyEquipped = player.equipment?.[slot];
  const newInventory = player.inventory!.filter((i) => i.id !== itemId);
  if (currentlyEquipped) newInventory.push(currentlyEquipped);

  const updatedPlayer: Entity = {
    ...player,
    inventory: newInventory,
    equipment: { ...player.equipment, [slot]: item },
  };

  return {
    ...state,
    entities: { ...state.entities, [player.id]: updatedPlayer },
    log: [...state.log, `You equip the ${displayName(item)}.`],
  };
}

// Potions/scrolls apply their effect and are consumed; weapons/armor are
// equipped instead. Keeping effects as small data-driven functions (rather
// than a big kind-by-kind switch in the reducer) makes adding new item types
// mostly a matter of adding data, not new control flow.
export function consumeItem(state: GameState, itemId: string): GameState {
  const player = state.entities[state.playerId];
  const item = player.inventory?.find((i) => i.id === itemId);
  if (!item) return state;

  if (item.kind === 'weapon' || item.kind === 'armor') {
    return equipItem(state, itemId);
  }

  // Use one from the stack; the slot only empties when the last one is used.
  const remaining = stackCount(item) - 1;
  const playerWithoutItem: Entity = {
    ...player,
    inventory:
      remaining > 0
        ? player.inventory!.map((i) => (i.id === itemId ? { ...i, count: remaining } : i))
        : player.inventory!.filter((i) => i.id !== itemId),
  };
  const stateAfterRemoval: GameState = {
    ...state,
    entities: { ...state.entities, [player.id]: playerWithoutItem },
  };
  return applyItemEffect(stateAfterRemoval, item, player.id);
}
