import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  const effects = useHitEffects(lastHit, playerPos);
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
      {effects.map(({ id, hit, from }) => (
        <HitEffects key={id} hit={hit} from={from} />
      ))}
    </>
  );
}

// How long a hit's effects stay mounted: long enough for the slowest one
// (the damage number) to finish, however soon the next move comes.
const EFFECT_MS = 1000;
// Rapid attacks overlap; beyond this many, the oldest are dropped.
const MAX_EFFECTS = 6;

interface ActiveHit {
  id: number;
  hit: HitEvent;
  from: Position;
}

// Every new hit gets its own slash/flash/number that plays to the end on its
// own clock, instead of being torn down by the next step or swing.
function useHitEffects(lastHit: HitEvent | undefined, playerPos: Position): ActiveHit[] {
  const [effects, setEffects] = useState<ActiveHit[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Set<number>());
  // A hit already in the state on first render (e.g. a loaded save) is old news.
  const initial = useRef(lastHit);
  const pos = useRef(playerPos);
  pos.current = playerPos;

  useEffect(() => {
    if (!lastHit || lastHit === initial.current) return;
    const entry = { id: nextId.current++, hit: lastHit, from: { ...pos.current } };
    setEffects((list) => [...list, entry].slice(-MAX_EFFECTS));
    // Not cleared when the next hit re-runs this effect: earlier hits must
    // still finish on their own clock. Only unmounting cancels them.
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setEffects((list) => list.filter((e) => e.id !== entry.id));
    }, EFFECT_MS);
    timers.current.add(timer);
  }, [lastHit]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  return effects;
}

function HitEffects({ hit, from }: { hit: HitEvent; from: Position }) {
  const tile = { left: hit.pos.x * TILE_PX, top: hit.pos.y * TILE_PX, width: TILE_PX, height: TILE_PX };
  return (
    <>
      <div className={`impact-flash${hit.killed ? ' is-kill' : ''}`} style={tile} aria-hidden="true" />
      <SlashEffect hit={hit} from={from} />
      <div className={`damage-popup${hit.killed ? ' is-kill' : ''}`} style={tile} aria-hidden="true">
        {hit.amount}
      </div>
    </>
  );
}
