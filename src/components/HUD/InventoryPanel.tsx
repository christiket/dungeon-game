import { useGameDispatch, useGameState } from '../../context/GameContext';

export function InventoryPanel() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const player = state.entities[state.playerId];

  return (
    <div className="inventory-panel">
      <h2>Inventory</h2>
      {!player.inventory || player.inventory.length === 0 ? (
        <p>Empty</p>
      ) : (
        <ul>
          {player.inventory.map((item) => (
            <li key={item.id}>
              <span style={{ color: item.color }}>{item.glyph}</span> {item.name}{' '}
              <button onClick={() => dispatch({ type: 'USE_ITEM', itemId: item.id })}>
                {item.kind === 'weapon' || item.kind === 'armor' ? 'Equip' : 'Use'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="equipment">
        <div>Weapon: {player.equipment?.weapon?.name ?? 'none'}</div>
        <div>Armor: {player.equipment?.armor?.name ?? 'none'}</div>
      </div>
    </div>
  );
}
