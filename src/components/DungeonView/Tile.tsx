import type { Tile as TileData, Visibility } from '../../game/types';

interface TileProps {
  tile: TileData;
  visibility: Visibility;
  glyph?: string;
  color?: string;
}

const TILE_CHARS: Record<TileData['type'], string> = {
  wall: '#',
  floor: '.',
  stairsDown: '>',
};

export function Tile({ tile, visibility, glyph, color }: TileProps) {
  if (visibility === 'unseen') {
    return <span className="tile tile-unseen" />;
  }

  const showEntity = visibility === 'visible' && Boolean(glyph);
  const displayGlyph = showEntity ? glyph : TILE_CHARS[tile.type];

  return (
    <span
      className={`tile tile-${visibility}`}
      style={showEntity && color ? { color } : undefined}
    >
      {displayGlyph}
    </span>
  );
}
