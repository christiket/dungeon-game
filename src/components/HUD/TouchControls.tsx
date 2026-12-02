import { useEffect, useMemo, useRef, useState } from 'react';
import { useGameState } from '../../context/GameContext';
import { StairsIcon } from './Icons';
import { exploreGoal } from '../../hooks/useAutoTravel';
import { requestExplore, requestTravel, useExploring } from '../../hooks/travelChannel';
import type { GameState } from '../../game/types';

type Dir = 'up' | 'down' | 'left' | 'right';
interface Point {
  x: number;
  y: number;
}

const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

// Pad size (keep in sync with .touch-pad in Hud.css).
const PAD = 112;
// Holding the pad walks: one step at once, then a step every REPEAT_MS after
// a short pause, about the pace the knight glides from tile to tile.
const FIRST_REPEAT_MS = 220;
const REPEAT_MS = 130;
// Thumb travel (px) from the touch-down point before a drag counts as
// steering; shorter touches stay plain taps (tap-to-travel on the map).
const DRAG_START = 14;
// Within this distance of the pad's centre nothing is held.
const DEAD_ZONE = 12;
// How far the knob leans out (px).
const KNOB_REACH = 18;
const STORE = 'descent:pad';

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

// Keep the whole pad on screen.
function clamp(p: Point): Point {
  const m = PAD / 2 + 8;
  return {
    x: Math.min(window.innerWidth - m, Math.max(m, p.x)),
    y: Math.min(window.innerHeight - m, Math.max(m, p.y)),
  };
}

function defaultRest(): Point {
  // Bottom-left, above the hotbar.
  return clamp({ x: PAD / 2 + 16, y: window.innerHeight - PAD / 2 - 96 });
}

function loadRest(): Point {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Point | null;
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return clamp(saved);
  } catch {
    // Storage blocked or garbled: fall back to the default spot.
  }
  return defaultRest();
}

function saveRest(p: Point) {
  try {
    localStorage.setItem(STORE, JSON.stringify(p));
  } catch {
    // Not fatal; the pad just won't remember its spot.
  }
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

function stairsOf(dungeon: GameState['dungeon']): Point | null {
  const { tiles } = dungeon;
  for (let y = 0; y < tiles.length; y++)
    for (let x = 0; x < tiles[y].length; x++) if (tiles[y][x].type === 'stairsDown') return { x, y };
  return null;
}

// A floating thumbstick for touch screens. Put a thumb down anywhere on the
// dungeon (left or right hand, high or low) and drag: the pad appears under
// it and walks that way; it then rests where you left it. A quick tap on the
// map without dragging still travels there. The pad itself can be tapped or
// held too. On the right: Explore walks to the nearest unexplored area (again
// and again, until something shows up), and Stairs walks to the way down once
// you've seen it, then turns into Descend when you're on it.
export function TouchControls() {
  const state = useGameState();
  const player = state.entities[state.playerId];
  const onStairs = state.dungeon.tiles[player.pos.y]?.[player.pos.x]?.type === 'stairsDown';
  const stairs = useMemo(() => stairsOf(state.dungeon), [state.dungeon]);
  const stairsKnown = !!stairs && state.visibility[stairs.y]?.[stairs.x] !== 'unseen';
  const exploring = useExploring();
  const canExplore = useMemo(() => exploreGoal(state) !== null, [state]);

  const [rest, setRest] = useState<Point>(loadRest);
  // Where the pad is drawn right now (the rest spot, or under a thumb).
  const [center, setCenter] = useState<Point | null>(null);
  const [knob, setKnob] = useState<Point>({ x: 0, y: 0 });
  const [dir, setDir] = useState<Dir | null>(null);
  const padRef = useRef<HTMLDivElement>(null);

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

  // Re-fit the rest spot when the screen rotates or resizes.
  useEffect(() => {
    const onResize = () => setRest((r) => clamp(r));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    // One touch steers at a time.
    let touch: { id: number; origin: Point; steering: boolean } | null = null;
    let swallowClick = false;

    const steer = (p: Point, origin: Point) => {
      const dx = p.x - origin.x;
      const dy = p.y - origin.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(d, KNOB_REACH) / d;
      setKnob({ x: dx * k, y: dy * k });
      setDir(dirOf(dx, dy));
    };

    const onDown = (e: PointerEvent) => {
      if (touch) return;
      const target = e.target as Element | null;
      const onPad = !!padRef.current?.contains(target);
      // A mouse can use the pad, but dragging the map stays a touch thing.
      if (e.pointerType === 'mouse' && !onPad) return;
      // Only the dungeon itself (or the pad) starts steering, never the HUD.
      if (!onPad && !target?.closest('.camera-view')) return;
      const p = { x: e.clientX, y: e.clientY };
      if (onPad) {
        // Pressing the pad steers from its centre straight away, so tapping
        // an arrow takes one step.
        const r = padRef.current!.getBoundingClientRect();
        const origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        touch = { id: e.pointerId, origin, steering: true };
        setCenter(origin);
        steer(p, origin);
      } else {
        touch = { id: e.pointerId, origin: clamp(p), steering: false };
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return;
      const p = { x: e.clientX, y: e.clientY };
      if (!touch.steering) {
        if (Math.hypot(p.x - touch.origin.x, p.y - touch.origin.y) < DRAG_START) return;
        // It's a drag: the pad jumps under the thumb.
        touch.steering = true;
        setCenter(touch.origin);
      }
      steer(p, touch.origin);
    };

    const onUp = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return;
      if (touch.steering) {
        // The pad stays where it was last used.
        setRest(touch.origin);
        saveRest(touch.origin);
        // A drag on the map isn't a tap-to-travel.
        swallowClick = true;
        window.setTimeout(() => (swallowClick = false), 400);
      }
      touch = null;
      setCenter(null);
      setDir(null);
      setKnob({ x: 0, y: 0 });
    };

    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('click', onClick, true);
    };
  }, []);

  const at = center ?? rest;
  return (
    <>
      <div
        ref={padRef}
        className={`touch-pad${center ? ' is-held' : ''}${dir ? ` is-${dir}` : ''}`}
        style={{ left: at.x - PAD / 2, top: at.y - PAD / 2 }}
        role="group"
        aria-label="Move: drag anywhere on the dungeon"
        onContextMenu={(event) => event.preventDefault()}
      >
        {(['up', 'right', 'down', 'left'] as const).map((d) => (
          <span key={d} className={`touch-pad-arrow is-${d}`} aria-hidden="true" />
        ))}
        <span
          className="touch-pad-nub"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          aria-hidden="true"
        />
      </div>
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
            <button
              className="touch-action"
              onClick={() => requestTravel(stairs!)}
              aria-label="Walk to the stairs"
            >
              <StairsIcon size={20} />
              <span>Stairs</span>
            </button>
          )
        )}
      </div>
    </>
  );
}
