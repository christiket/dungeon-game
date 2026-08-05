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

function applyItemEffect(state: GameState, item: Item, targetId: string): GameState {
  const target = state.entities[targetId];
  if (!target || !item.effect) return state;

  let updatedTarget = target;
  const log = [...state.log];

  switch (item.effect.kind) {
    case 'heal': {
      if (target.health) {
        const newHp = Math.min(target.health.maxHp, target.health.hp + item.effect.amount);
        log.push(`${target.name} heals for ${newHp - target.health.hp} HP.`);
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
    log: [...state.log, `You equip the ${item.name}.`],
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

  const playerWithoutItem: Entity = {
    ...player,
    inventory: player.inventory!.filter((i) => i.id !== itemId),
  };
  const stateAfterRemoval: GameState = {
    ...state,
    entities: { ...state.entities, [player.id]: playerWithoutItem },
  };
  return applyItemEffect(stateAfterRemoval, item, player.id);
}
