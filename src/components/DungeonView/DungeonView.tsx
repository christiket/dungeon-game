import { useMemo, type CSSProperties } from 'react';
import { useGameState } from '../../context/GameContext';
import { getDepthTier } from '../../game/depthTier';
import { TILE_PX } from '../../game/render/tileArt';
import { computeTorches } from '../../game/render/torches';
import { computeSkulls } from '../../game/render/skulls';
import { computeTileLight } from '../../game/render/lighting';
import { Tile } from './Tile';
import { Torch } from './Torch';
import { Skull } from './Skull';
import { EntityLayer } from './EntityLayer';
import { TravelLayer } from './TravelLayer';
import { FootstepLayer } from './FootstepLayer';
import './DungeonView.css';

export function DungeonView() {
  const { dungeon, visibility, entities, depth, playerId, lastHit, lastPickup } = useGameState();
  const tier = getDepthTier(depth);
  const player = entities[playerId];
  const torches = useMemo(() => computeTorches(dungeon, depth), [dungeon, depth]);
  const skulls = useMemo(() => computeSkulls(dungeon, depth), [dungeon, depth]);

  const vignetteX = ((player.pos.x + 0.5) / dungeon.width) * 100;
  const vignetteY = ((player.pos.y + 0.5) / dungeon.height) * 100;

  return (
    <div
      className={`dungeon-view dungeon-tier-${tier}`}
      style={{ '--vignette-x': `${vignetteX}%`, '--vignette-y': `${vignetteY}%` } as CSSProperties}
    >
      <div
        className="dungeon-grid"
        style={{
          gridTemplateColumns: `repeat(${dungeon.width}, ${TILE_PX}px)`,
          gridTemplateRows: `repeat(${dungeon.height}, ${TILE_PX}px)`,
        }}
      >
        {dungeon.tiles.map((row, y) =>
          row.map((tile, x) => {
            const vis = visibility[y][x];
            const light = vis === 'visible' ? computeTileLight(x, y, player.pos, torches) : undefined;
            const floorN = dungeon.tiles[y - 1]?.[x]?.type === 'floor';
            const floorS = dungeon.tiles[y + 1]?.[x]?.type === 'floor';
            const floorE = dungeon.tiles[y]?.[x + 1]?.type === 'floor';
            const floorW = dungeon.tiles[y]?.[x - 1]?.type === 'floor';
            const edgeShadow = tile.type === 'wall' && floorS;
            return (
              <Tile
                key={`${x}-${y}`}
                tile={tile}
                visibility={vis}
                x={x}
                y={y}
                tier={tier}
                light={light}
                edgeShadow={edgeShadow}
                floorN={floorN}
                floorS={floorS}
                floorE={floorE}
                floorW={floorW}
              />
            );
          }),
        )}
      </div>
      <div className="decor-layer" style={{ width: dungeon.width * TILE_PX, height: dungeon.height * TILE_PX }}>
        {skulls.map((skull) => (
          <Skull key={`skull-${skull.x}-${skull.y}`} skull={skull} visibility={visibility[skull.y][skull.x]} />
        ))}
        {torches.map((torch) => (
          <Torch key={`torch-${torch.x}-${torch.y}`} torch={torch} visibility={visibility[torch.y][torch.x]} />
        ))}
      </div>
      <FootstepLayer playerPos={player.pos} depth={depth} />
      <div className="entity-layer" style={{ width: dungeon.width * TILE_PX, height: dungeon.height * TILE_PX }}>
        <EntityLayer entities={entities} visibility={visibility} playerPos={player.pos} torches={torches} lastHit={lastHit} lastPickup={lastPickup} />
      </div>
      <TravelLayer />
    </div>
  );
}
