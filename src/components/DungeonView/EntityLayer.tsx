import { useRef, type ReactNode } from 'react';
import type { Entity, HitEvent, PickupEvent, Position, Visibility } from '../../game/types';
import type { Torch } from '../../game/render/torches';
import { TILE_PX } from '../../game/render/tileArt';
import { computeTileLight } from '../../game/render/lighting';
import { KnightSprite } from './KnightSprite';
import { TileLightOverlay } from './TileLightOverlay';
import { SlashEffect } from './SlashEffect';
import { GroundItemSprite, MonsterSprite } from './Sprites';
import { itemSprite, monsterSprite } from '../../game/render/spriteArt';
import { useGlide } from './useGlide';

// Stable small number from an entity id, used to desync idle animations.
function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

// A tile-sized slot that glides to its entity's tile instead of jumping.
function EntitySlot({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGlide(ref, x, y);
  return (
    <div ref={ref} className="entity-slot" style={{ left: 0, top: 0, width: TILE_PX, height: TILE_PX }}>
      {children}
    </div>
  );
}

interface EntityLayerProps {
  entities: Record<string, Entity>;
  visibility: Visibility[][];
  playerPos: Position;
  torches: Torch[];
  lastHit?: HitEvent;
  lastPickup?: PickupEvent;
}

// Entities live in their own layer, painted after the whole tile grid (and
// after torches/skulls), so they always render in front of everything —
// including the tall wall faces in the oblique tier, which visually
// overflow upward into the row above them. That's the "simple height, no
// occlusion" behavior: characters never get visually covered by a wall or
// prop regardless of position. Depth-sorted walk-behind-tall-objects would
// need this layer to interleave with the grid by row instead — a bigger
// change to revisit if the simple version doesn't look right.
export function EntityLayer({ entities, visibility, playerPos, torches, lastHit, lastPickup }: EntityLayerProps) {
  return (
    <>
      {Object.values(entities).map((entity) => {
        const vis = visibility[entity.pos.y]?.[entity.pos.x];
        if (vis !== 'visible') return null;
        const light = computeTileLight(entity.pos.x, entity.pos.y, playerPos, torches);

        return (
          <EntitySlot key={entity.id} x={entity.pos.x} y={entity.pos.y}>
            {entity.isPlayer ? (
              <KnightSprite
                facing={entity.facing ?? 'down'}
                action={entity.action ?? 'idle'}
                animKey={entity.animKey ?? 0}
              />
            ) : (
              <div
                // Re-keying on each hit restarts the flash animation.
                key={lastHit?.targetId === entity.id ? `hit-${lastHit.key}` : 'idle'}
                className={`entity-art${lastHit?.targetId === entity.id ? ' entity-hit' : ''}`}
              >
                {entity.groundItem && itemSprite(entity.groundItem.name) ? (
                  <GroundItemSprite name={entity.groundItem.name} seed={hashId(entity.id)} />
                ) : !entity.groundItem && monsterSprite(entity.name) ? (
                  <MonsterSprite name={entity.name} faceLeft={playerPos.x < entity.pos.x} />
                ) : (
                  // No art for this one yet — fall back to its glyph.
                  <span className="tile-glyph" style={entity.color ? { color: entity.color } : undefined}>
                    {entity.glyph}
                  </span>
                )}
              </div>
            )}
            <TileLightOverlay light={light} />
          </EntitySlot>
        );
      })}
      {lastPickup?.tone === 'fuse' && (
        <div
          key={`burst-${lastPickup.key}`}
          className="fuse-burst"
          style={{ left: lastPickup.pos.x * TILE_PX, top: lastPickup.pos.y * TILE_PX, width: TILE_PX, height: TILE_PX }}
        />
      )}
      {lastPickup && (
        <div
          key={`pickup-${lastPickup.key}`}
          className={`pickup-popup is-${lastPickup.tone}`}
          style={{
            left: (lastPickup.pos.x - 2) * TILE_PX,
            top: lastPickup.pos.y * TILE_PX,
            width: TILE_PX * 5,
            height: TILE_PX,
          }}
          aria-hidden="true"
        >
          {lastPickup.text}
        </div>
      )}
      {lastHit && (
        <div
          key={`impact-${lastHit.key}`}
          className={`impact-flash${lastHit.killed ? ' is-kill' : ''}`}
          style={{ left: lastHit.pos.x * TILE_PX, top: lastHit.pos.y * TILE_PX, width: TILE_PX, height: TILE_PX }}
          aria-hidden="true"
        />
      )}
      {lastHit && <SlashEffect key={`slash-${lastHit.key}`} hit={lastHit} />}
      {lastHit && (
        <div
          key={`dmg-${lastHit.key}`}
          className={`damage-popup${lastHit.killed ? ' is-kill' : ''}`}
          style={{ left: lastHit.pos.x * TILE_PX, top: lastHit.pos.y * TILE_PX, width: TILE_PX, height: TILE_PX }}
          aria-hidden="true"
        >
          {lastHit.amount}
        </div>
      )}
    </>
  );
}
