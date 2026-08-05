import { useGameState } from '../../context/GameContext';
import { Tile } from './Tile';
import './DungeonView.css';

export function DungeonView() {
  const { dungeon, visibility, entities } = useGameState();

  function entityAt(x: number, y: number) {
    return Object.values(entities).find((e) => e.pos.x === x && e.pos.y === y);
  }

  return (
    <div
      className="dungeon-view"
      style={{
        gridTemplateColumns: `repeat(${dungeon.width}, 1ch)`,
        gridTemplateRows: `repeat(${dungeon.height}, 1.2em)`,
      }}
    >
      {dungeon.tiles.map((row, y) =>
        row.map((tile, x) => {
          const vis = visibility[y][x];
          const entity = vis === 'visible' ? entityAt(x, y) : undefined;
          return (
            <Tile key={`${x}-${y}`} tile={tile} visibility={vis} glyph={entity?.glyph} color={entity?.color} />
          );
        }),
      )}
    </div>
  );
}
