import { useEffect, useMemo, useState, type PointerEvent } from 'react';
import { useGameDispatch, useGameState } from '../../context/GameContext';
import { StairsIcon } from './Icons';
import { Badge, ItemArt } from './InventoryPanel';
import { describe } from './itemText';
import { exploreGoal } from '../../hooks/useAutoTravel';
import { requestExplore, requestTravel, useExploring } from '../../hooks/travelChannel';
import { displayName, stackCount } from '../../game/items';
import type { GameState, Item, Position } from '../../game/types';

type Dir = 'up' | 'down' | 'left' | 'right';

const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

// Holding the pad walks: one step at once, then a step every REPEAT_MS after
// a short pause, about the pace the knight glides from tile to tile.
const FIRST_REPEAT_MS = 220;
const REPEAT_MS = 130;
// Within this distance of the pad's centre nothing is held.
const DEAD_ZONE = 12;
// How far the knob leans out (px).
const KNOB_REACH = 18;

// The pad drives the game through the same key events as the keyboard, so
// it moves, attacks, and cancels auto-travel exactly like the arrow keys.
function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

function dirOf(dx: number, dy: number): Dir | null {
  if (Math.hypot(dx, dy) < DEAD_ZONE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

function CompassIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="10" cy="10" r="8" />
      <path d="M13 7l-2 4-4 2 2-4z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="4" y="4" width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  );
}

function stairsOf(dungeon: GameState['dungeon']): Position | null {
  const { tiles } = dungeon;
  for (let y = 0; y < tiles.length; y++)
    for (let x = 0; x < tiles[y].length; x++) if (tiles[y][x].type === 'stairsDown') return { x, y };
  return null;
}

// Equipped gear: shown (with its +N) but not pressable.
function GearChip({ item, kind }: { item?: Item; kind: 'weapon' | 'armor' }) {
  if (!item) return null;
  const label = kind === 'weapon' ? 'Weapon' : 'Armor';
  return (
    <div
      className={`touch-item is-gear${(item.fuseLevel ?? 0) > 0 ? ' is-fused' : ''}`}
      style={{ color: item.color }}
      role="img"
      aria-label={`${label}: ${displayName(item)}, ${describe(item)}`}
    >
      <ItemArt item={item} size={34} />
      <Badge item={item} />
    </div>
  );
}

// A held, centre-bottom d-pad: press an arrow to step, hold to keep
// walking, slide your thumb to turn. It stays put; it never follows the
// thumb around the screen.
function DPad() {
  const [dir, setDir] = useState<Dir | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  // Restart the walk loop whenever the held direction changes.
  useEffect(() => {
    if (!dir) return;
    press(KEY[dir]);
    let timer = 0;
    const tick = () => {
      press(KEY[dir]);
      timer = window.setTimeout(tick, REPEAT_MS);
    };
    timer = window.setTimeout(tick, FIRST_REPEAT_MS);
    return () => window.clearTimeout(timer);
  }, [dir]);

  const steer = (event: PointerEvent<HTMLDivElement>) => {
    const r = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (r.left + r.width / 2);
    const dy = event.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(d, KNOB_REACH) / d;
    setKnob({ x: dx * k, y: dy * k });
    setDir(dirOf(dx, dy));
  };
  const release = () => {
    setDir(null);
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div
      className={`touch-pad${dir ? ` is-held is-${dir}` : ''}`}
      role="group"
      aria-label="Move"
      onPointerDown={(event) => {
        // Keep getting moves while the thumb slides off the pad.
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Not a live pointer (synthetic event); direction still works.
        }
        steer(event);
      }}
      onPointerMove={(event) => {
        // Only while pressed (a hovering mouse doesn't steer).
        if (dir || event.currentTarget.hasPointerCapture(event.pointerId)) steer(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
    >
      {(['up', 'right', 'down', 'left'] as const).map((d) => (
        <span key={d} className={`touch-pad-arrow is-${d}`} aria-hidden="true" />
      ))}
      <span className="touch-pad-nub" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} aria-hidden="true" />
    </div>
  );
}

// On-screen controls for touch screens: the d-pad pinned at bottom centre,
// and one column on the right with everything you press: Explore, Stairs
// (Descend when you're on them), your items, and your equipped gear.
export function TouchControls() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const player = state.entities[state.playerId];
  const onStairs = state.dungeon.tiles[player.pos.y]?.[player.pos.x]?.type === 'stairsDown';
  const stairs = useMemo(() => stairsOf(state.dungeon), [state.dungeon]);
  const stairsKnown = !!stairs && state.visibility[stairs.y]?.[stairs.x] !== 'unseen';
  const exploring = useExploring();
  const canExplore = useMemo(() => exploreGoal(state) !== null, [state]);
  const inventory = player.inventory ?? [];

  return (
    <>
      <DPad />
      <div className="touch-actions">
        {(exploring || canExplore) && (
          <button
            className={`touch-action${exploring ? ' is-active' : ''}`}
            onClick={() => requestExplore()}
            aria-label={exploring ? 'Stop exploring' : 'Explore: walk to the nearest unexplored area'}
          >
            {exploring ? <StopIcon /> : <CompassIcon />}
            <span>{exploring ? 'Stop' : 'Explore'}</span>
          </button>
        )}
        {onStairs ? (
          <button className="touch-action is-stairs" onClick={() => press('Enter')} aria-label="Take the stairs down">
            <StairsIcon size={20} />
            <span>Descend</span>
          </button>
        ) : (
          stairsKnown && (
            <button className="touch-action" onClick={() => requestTravel(stairs!)} aria-label="Walk to the stairs">
              <StairsIcon size={20} />
              <span>Stairs</span>
            </button>
          )
        )}
        {inventory.length > 0 && <span className="touch-divider" aria-hidden="true" />}
        {inventory.map((item) => (
          <button
            key={item.id}
            className={`touch-item${(item.fuseLevel ?? 0) > 0 ? ' is-fused' : ''}`}
            style={{ color: item.color }}
            onClick={() => dispatch({ type: 'USE_ITEM', itemId: item.id })}
            aria-label={`${item.kind === 'weapon' || item.kind === 'armor' ? 'Equip' : 'Use'} ${displayName(item)}${
              stackCount(item) > 1 ? `, ${stackCount(item)} left` : ''
            }: ${describe(item)}`}
          >
            <ItemArt item={item} size={34} />
            <Badge item={item} />
          </button>
        ))}
        {(player.equipment?.weapon || player.equipment?.armor) && <span className="touch-divider" aria-hidden="true" />}
        <GearChip item={player.equipment?.weapon} kind="weapon" />
        <GearChip item={player.equipment?.armor} kind="armor" />
      </div>
    </>
  );
}
