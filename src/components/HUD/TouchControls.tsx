import { useEffect, useMemo, useState, type PointerEvent } from 'react';
import { useGameDispatch, useGameState } from '../../context/GameContext';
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
const DEAD_ZONE = 14;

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

// Tiny pixel icons from rows of '#' (filled) and '.', at a whole 2 screen px
// per pixel so they stay crisp.
function PixelIcon({ rows, scale = 2 }: { rows: string[]; scale?: number }) {
  const cells: Array<[number, number]> = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && cells.push([x, y])));
  return (
    <svg
      width={rows[0].length * scale}
      height={rows.length * scale}
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {cells.map(([x, y]) => (
        <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}

const COMPASS = ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'];
const STOP = ['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......'];
const STAIRS = ['##.....', '.#.....', '.###...', '...#...', '...###.', '.....#.', '.....##'];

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

// Pixel-art d-pad, drawn on a 32x32 grid and shown at exactly 5 screen px
// per art pixel (160px) so every edge stays crisp. Each arm has a dark
// outline, a lit top edge, a shaded bottom edge and a pixel arrow; the held
// arm sinks and its arrow lights up gold.
const PAD_PX = 160;
const ARM: Record<Dir, { x: number; y: number; w: number; h: number; arrow: Array<[number, number, number]> }> = {
  // Thick arms (12 art px wide) for a big tap area; small 2-row arrows.
  // arrow rows: [x, y, width] in art pixels
  up: { x: 10, y: 2, w: 12, h: 8, arrow: [[15, 5, 2], [14, 6, 4]] },
  down: { x: 10, y: 22, w: 12, h: 8, arrow: [[14, 25, 4], [15, 26, 2]] },
  left: { x: 2, y: 10, w: 8, h: 12, arrow: [[5, 15, 1], [6, 14, 1]] },
  right: { x: 22, y: 10, w: 8, h: 12, arrow: [[26, 15, 1], [25, 14, 1]] },
};

function PadArt({ held }: { held: Dir | null }) {
  return (
    <svg width={PAD_PX} height={PAD_PX} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true">
      {/* Drop shadow, then the outlined cross. */}
      <rect x="10" y="2" width="14" height="30" className="pad-shadow" />
      <rect x="2" y="10" width="30" height="14" className="pad-shadow" />
      <rect x="9" y="1" width="14" height="30" className="pad-outline" />
      <rect x="1" y="9" width="30" height="14" className="pad-outline" />
      {/* Hub. */}
      <rect x="10" y="10" width="12" height="12" className="pad-body" />
      <rect x="14" y="14" width="4" height="4" className="pad-hub" />
      {(Object.keys(ARM) as Dir[]).map((d) => {
        const a = ARM[d];
        const down = held === d;
        // A held arm sinks one art pixel and loses its highlight.
        const sink = down ? 1 : 0;
        return (
          <g key={d} className={`pad-arm${down ? ' is-held' : ''}`}>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} className="pad-body" />
            {!down && <rect x={a.x} y={a.y} width={a.w} height="1" className="pad-light" />}
            <rect x={a.x} y={a.y + a.h - 1} width={a.w} height="1" className="pad-dark" />
            {d === 'left' || d === 'right'
              ? a.arrow.map(([x, y, w], i) => (
                  <rect key={i} x={x} y={y + sink} width={w} height={2 + i * 2} className="pad-arrow" />
                ))
              : a.arrow.map(([x, y, w], i) => <rect key={i} x={x} y={y + sink} width={w} height="1" className="pad-arrow" />)}
          </g>
        );
      })}
    </svg>
  );
}

// A held, centre-bottom d-pad: press an arm to step, hold to keep walking,
// slide your thumb to turn. It stays put; it never follows the thumb.
function DPad() {
  const [dir, setDir] = useState<Dir | null>(null);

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
    setDir(dirOf(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2)));
  };

  return (
    <div
      className="touch-pad"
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
      onPointerUp={() => setDir(null)}
      onPointerCancel={() => setDir(null)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <PadArt held={dir} />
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
            <PixelIcon rows={exploring ? STOP : COMPASS} />
            <span>{exploring ? 'Stop' : 'Explore'}</span>
          </button>
        )}
        {onStairs ? (
          <button className="touch-action is-stairs" onClick={() => press('Enter')} aria-label="Take the stairs down">
            <PixelIcon rows={STAIRS} />
            <span>Descend</span>
          </button>
        ) : (
          stairsKnown && (
            <button className="touch-action" onClick={() => requestTravel(stairs!)} aria-label="Walk to the stairs">
              <PixelIcon rows={STAIRS} />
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
