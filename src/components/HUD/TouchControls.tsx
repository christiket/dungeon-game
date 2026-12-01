import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useGameState } from '../../context/GameContext';
import { StairsIcon } from './Icons';

type Dir = 'up' | 'down' | 'left' | 'right';

const KEY: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

// Holding the pad walks: one step at once, then a step every REPEAT_MS after
// a short pause, about the pace the knight glides from tile to tile.
const FIRST_REPEAT_MS = 220;
const REPEAT_MS = 130;
// Touches this close to the centre (as a fraction of the pad's radius) do
// nothing, so a resting thumb doesn't walk.
const DEAD_ZONE = 0.22;

// The pad drives the game through the same key events as the keyboard, so
// it moves, attacks, and cancels auto-travel exactly like the arrow keys.
function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

function dirFrom(event: PointerEvent<HTMLElement>): Dir | null {
  const rect = event.currentTarget.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  if (Math.hypot(dx, dy) < (rect.width / 2) * DEAD_ZONE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

// On-screen controls for touch screens: a d-pad you can press and slide
// your thumb around (it follows the thumb's direction, like a joystick),
// and a stairs button that appears while you stand on the way down.
export function TouchControls() {
  const state = useGameState();
  const player = state.entities[state.playerId];
  const onStairs = state.dungeon.tiles[player.pos.y]?.[player.pos.x]?.type === 'stairsDown';
  const [dir, setDir] = useState<Dir | null>(null);
  const timer = useRef<number | undefined>(undefined);

  // Restart the walk loop whenever the held direction changes.
  useEffect(() => {
    if (!dir) return;
    press(KEY[dir]);
    let delay = FIRST_REPEAT_MS;
    const tick = () => {
      press(KEY[dir]);
      delay = REPEAT_MS;
      timer.current = window.setTimeout(tick, delay);
    };
    timer.current = window.setTimeout(tick, delay);
    return () => window.clearTimeout(timer.current);
  }, [dir]);

  const update = (event: PointerEvent<HTMLElement>) => {
    const next = dirFrom(event);
    if (next !== dir) setDir(next);
  };

  return (
    <>
      <div
        className={`touch-pad${dir ? ` is-${dir}` : ''}`}
        role="group"
        aria-label="Move"
        onPointerDown={(event) => {
          // Keep getting moves while the thumb slides off the pad.
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Not a live pointer (synthetic event); direction still works.
          }
          update(event);
        }}
        onPointerMove={(event) => {
          if (dir || event.currentTarget.hasPointerCapture(event.pointerId)) update(event);
        }}
        onPointerUp={() => setDir(null)}
        onPointerCancel={() => setDir(null)}
        onContextMenu={(event) => event.preventDefault()}
      >
        {(['up', 'right', 'down', 'left'] as const).map((d) => (
          <span key={d} className={`touch-pad-arrow is-${d}`} aria-hidden="true" />
        ))}
        <span className="touch-pad-nub" aria-hidden="true" />
      </div>
      {onStairs && (
        <button className="touch-stairs" onClick={() => press('Enter')} aria-label="Take the stairs down">
          <StairsIcon size={22} />
          <span>Descend</span>
        </button>
      )}
    </>
  );
}
