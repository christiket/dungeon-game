import type { Item } from '../../game/types';

// One-line summary of what an item does, for tooltips and labels.
export function describe(item: Item): string {
  if (item.attackBonus) return `+${item.attackBonus} attack`;
  if (item.defenseBonus) return `+${item.defenseBonus} defense`;
  switch (item.effect?.kind) {
    case 'heal':
      return `Restores ${item.effect.amount} HP`;
    case 'damageBoost':
      return `Permanently +${item.effect.amount} attack`;
    case 'defenseBoost':
      return `Permanently +${item.effect.amount} defense`;
    default:
      return '';
  }
}
