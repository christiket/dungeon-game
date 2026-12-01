import { memo } from 'react';
import type { Tile as TileData, Visibility } from '../../game/types';
import type { TileLight } from '../../game/render/lighting';
import { TALL_PX_H, floorTexture, wallTexture, stairsTexture } from '../../game/render/obliqueTileset';
import { TileLightOverlay } from './TileLightOverlay';

interface TileProps {
  tile: TileData;
  visibility: Visibility;
  x: number;
  y: number;
  tier: number;
  light?: TileLight;
  edgeShadow?: boolean;
  // Which cardinal neighbors are floor — used to pick straight vs. side vs.
  // corner wall art.
  floorN?: boolean;
  floorS?: boolean;
  floorE?: boolean;
  floorW?: boolean;
}

function TileImpl({ tile, visibility, x, y, tier, light, edgeShadow, floorN, floorS, floorE, floorW }: TileProps) {
  if (visibility === 'unseen') {
    return <div className="tile tile-unseen" />;
  }

  const isTallWall = tile.type === 'wall';

  let background: string;
  if (isTallWall) {
    background = wallTexture(tier, x, y, Boolean(floorN), Boolean(floorS), Boolean(floorE), Boolean(floorW));
  } else if (tile.type === 'stairsDown') {
    background = stairsTexture(tier);
  } else {
    background = floorTexture(tier, x, y);
  }

  return (
    <div
      className={`tile tile-${visibility}${edgeShadow ? ' tile-edge-shadow' : ''}${isTallWall ? ' tile-wall-tall' : ''}`}
      style={{
        backgroundImage: `url("${background}")`,
        ...(isTallWall ? { height: TALL_PX_H, alignSelf: 'end' as const } : undefined),
      }}
    >
      <TileLightOverlay light={light} />
    </div>
  );
}

// The grid has ~1,500 tiles and every player step re-renders DungeonView, but
// only the handful near the player actually change (visibility/light). Skipping
// the rest keeps each step cheap, which is what lets click-to-travel run fast.
// `light` is a fresh object per render, so compare it by value.
export const Tile = memo(TileImpl, (a, b) => {
  const la = a.light;
  const lb = b.light;
  const sameLight =
    la === lb ||
    (la !== undefined &&
      lb !== undefined &&
      la.shadowAlpha === lb.shadowAlpha &&
      la.glowAlpha === lb.glowAlpha &&
      la.glowColor === lb.glowColor);
  return (
    sameLight &&
    a.tile === b.tile &&
    a.visibility === b.visibility &&
    a.x === b.x &&
    a.y === b.y &&
    a.tier === b.tier &&
    a.edgeShadow === b.edgeShadow &&
    a.floorN === b.floorN &&
    a.floorS === b.floorS &&
    a.floorE === b.floorE &&
    a.floorW === b.floorW
  );
});
