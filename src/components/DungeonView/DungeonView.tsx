import { useMemo, useRef } from 'react';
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
import { PropLayer } from './PropLayer';
import { propLights } from '../../game/render/torches';
import { TravelLayer } from './TravelLayer';
import { FootstepLayer } from './FootstepLayer';
import { useGlide } from './useGlide';
import './DungeonView.css';

export function DungeonView() {
  const { dungeon, visibility, entities, depth, playerId, lastHit, lastPickup } = useGameState();
  const tier = getDepthTier(depth);
  const player = entities[playerId];
  const torches = useMemo(() => computeTorches(dungeon, depth), [dungeon, depth]);
  const skulls = useMemo(() => computeSkulls(dungeon, depth), [dungeon, depth]);
  // Braziers and an unused shrine light their rooms like torches do.
  const lights = useMemo(() => [...torches, ...propLights(dungeon.props ?? [])], [torches, dungeon.props]);

  return (
    <div className={`dungeon-view dungeon-tier-${tier}`}>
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
            const light = vis === 'visible' ? computeTileLight(x, y, player.pos, lights) : undefined;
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
      <div className="decor-layer" style={{ width: dungeon.width * TILE_PX, height: dungeon.height * TILE_PX }}>
        <PropLayer props={dungeon.props ?? []} visibility={visibility} playerPos={player.pos} lights={lights} />
      </div>
      <FootstepLayer playerPos={player.pos} depth={depth} />
      <div className="entity-layer" style={{ width: dungeon.width * TILE_PX, height: dungeon.height * TILE_PX }}>
        <EntityLayer entities={entities} visibility={visibility} playerPos={player.pos} torches={lights} lastHit={lastHit} lastPickup={lastPickup} />
      </div>
      <PlayerLight x={player.pos.x} y={player.pos.y} width={dungeon.width} height={dungeon.height} />
      <TravelLayer />
    </div>
  );
}

// Matches .dungeon-view padding.
const PAD = 12;

// The light pool around the knight. Twice the map's size so it covers the
// whole floor from anywhere, centred on the knight and gliding with them.
function PlayerLight({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGlide(ref, x, y);
  const w = (width * TILE_PX + PAD * 2) * 2;
  const h = (height * TILE_PX + PAD * 2) * 2;
  return (
    <div className="vignette-clip" aria-hidden="true">
      <div
        ref={ref}
        className="vignette-light"
        style={{ width: w, height: h, left: PAD + TILE_PX / 2 - w / 2, top: PAD + TILE_PX / 2 - h / 2 }}
      />
    </div>
  );
}
