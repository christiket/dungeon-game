import { useGameDispatch, useGameState } from '../../context/GameContext';
import type { Item } from '../../game/types';
import { displayName, isGear, stackCount } from '../../game/items';
import { ArmorIcon, ItemKindIcon, SwordIcon } from './Icons';
import { ItemIcon } from '../DungeonView/Sprites';
import { itemSprite } from '../../game/render/spriteArt';

// Pixel art when the item has it, otherwise the generic kind icon.
function ItemArt({ item, size }: { item: Item; size: number }) {
  return itemSprite(item.name) ? <ItemIcon name={item.name} size={size} /> : <ItemKindIcon kind={item.kind} size={size * 0.6} />;
}

export const HOTBAR_SLOTS = 8;

// Corner badge: "+N" for fused gear, "×N" for stacked consumables.
function Badge({ item }: { item: Item }) {
  if (isGear(item)) {
    const level = item.fuseLevel ?? 0;
    return level > 0 ? <span className="hud-slot-badge is-fuse">+{level}</span> : null;
  }
  const count = stackCount(item);
  return count > 1 ? <span className="hud-slot-badge is-stack">×{count}</span> : null;
}

function describe(item: Item): string {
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

function EquipSlot({ item, kind }: { item?: Item; kind: 'weapon' | 'armor' }) {
  const Fallback = kind === 'weapon' ? SwordIcon : ArmorIcon;
  const label = kind === 'weapon' ? 'Weapon' : 'Armor';
  return (
    <div
      className={`hud-slot hud-slot-equip${item ? '' : ' is-empty'}${(item?.fuseLevel ?? 0) > 0 ? ' is-fused' : ''}`}
      title={item ? `${label}: ${displayName(item)} (${describe(item)})` : `${label}: none equipped`}
      style={item ? { color: item.color } : undefined}
    >
      {item ? <ItemArt item={item} size={40} /> : <Fallback size={20} />}
      {item && <Badge item={item} />}
      <span className="hud-slot-tag">{kind === 'weapon' ? 'WPN' : 'ARM'}</span>
    </div>
  );
}

// Bottom hotbar: equipped gear on the left, then numbered backpack slots.
// Number keys 1–8 use the matching slot (see useKeyboardInput).
export function InventoryPanel() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const player = state.entities[state.playerId];
  const inventory = player.inventory ?? [];
  const slots = Array.from({ length: HOTBAR_SLOTS }, (_, i) => inventory[i]);

  return (
    <section className="hud-panel hud-hotbar" aria-label="Inventory">
      <div className="hud-hotbar-group">
        <EquipSlot item={player.equipment?.weapon} kind="weapon" />
        <EquipSlot item={player.equipment?.armor} kind="armor" />
      </div>
      <div className="hud-hotbar-divider" />
      <div className="hud-hotbar-group">
        {slots.map((item, i) =>
          item ? (
            <button
              key={item.id}
              className={`hud-slot${(item.fuseLevel ?? 0) > 0 ? ' is-fused' : ''}`}
              style={{ color: item.color }}
              title={`${displayName(item)}${stackCount(item) > 1 ? ` ×${stackCount(item)}` : ''} — ${describe(item)}\n${
                item.kind === 'weapon' || item.kind === 'armor' ? 'Click to equip' : 'Click to use'
              } (${i + 1})`}
              aria-label={`${displayName(item)}${stackCount(item) > 1 ? `, ${stackCount(item)} stacked` : ''}, slot ${i + 1}`}
              onClick={() => dispatch({ type: 'USE_ITEM', itemId: item.id })}
            >
              <ItemArt item={item} size={40} />
              <span className="hud-slot-key">{i + 1}</span>
              <Badge item={item} />
            </button>
          ) : (
            <div key={`empty-${i}`} className="hud-slot is-empty" aria-hidden="true">
              <span className="hud-slot-key">{i + 1}</span>
            </div>
          ),
        )}
      </div>
      {inventory.length > HOTBAR_SLOTS && (
        <span className="hud-hotbar-overflow">+{inventory.length - HOTBAR_SLOTS}</span>
      )}
    </section>
  );
}
