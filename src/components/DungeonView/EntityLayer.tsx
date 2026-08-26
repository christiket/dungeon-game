import type { Entity, Position, Visibility } from '../../game/types';
import type { Torch } from '../../game/render/torches';
import { TILE_PX } from '../../game/render/tileArt';
import { computeTileLight } from '../../game/render/lighting';
import { KnightSprite } from './KnightSprite';
import { TileLightOverlay } from './TileLightOverlay';

interface EntityLayerProps {
  entities: Record<string, Entity>;
  visibility: Visibility[][];
  playerPos: Position;
  torches: Torch[];
}

// Entities live in their own layer, painted after the whole tile grid (and
// after torches/skulls), so they always render in front of everything —
// including the tall wall faces in the oblique tier, which visually
// overflow upward into the row above them. That's the "simple height, no
// occlusion" behavior: characters never get visually covered by a wall or
// prop regardless of position. Depth-sorted walk-behind-tall-objects would
// need this layer to interleave with the grid by row instead — a bigger
// change to revisit if the simple version doesn't look right.
export function EntityLayer({ entities, visibility, playerPos, torches }: EntityLayerProps) {
  return (
    <>
      {Object.values(entities).map((entity) => {
        const vis = visibility[entity.pos.y]?.[entity.pos.x];
        if (vis !== 'visible') return null;
        const light = computeTileLight(entity.pos.x, entity.pos.y, playerPos, torches);

        return (
          <div
            key={entity.id}
            className="entity-slot"
            style={{ left: entity.pos.x * TILE_PX, top: entity.pos.y * TILE_PX, width: TILE_PX, height: TILE_PX }}
          >
            {entity.isPlayer ? (
              <KnightSprite
                facing={entity.facing ?? 'down'}
                action={entity.action ?? 'idle'}
                animKey={entity.animKey ?? 0}
              />
            ) : (
              <span className="tile-glyph" style={entity.color ? { color: entity.color } : undefined}>
                {entity.glyph}
              </span>
            )}
            <TileLightOverlay light={light} />
          </div>
        );
      })}
    </>
  );
}
