import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { TILE_PX } from '../../game/render/tileArt';
import { onTick } from '../../game/render/ticker';

// Walking speed in tiles/second. A single step takes ~0.12s; when steps come
// faster than that (auto-travel), speed scales with how far behind the
// sprite is, so long trips move at one even pace instead of surging per tile.
const MIN_SPEED = 8;
const CATCH_UP = 10;
// Anything farther than this (stairs, level jump) snaps instead of sliding.
const SNAP_TILES = 3;

// Slides an absolutely-positioned element between tiles, every display frame.
// Writes the transform straight to the DOM so gliding never re-renders React.
export function useGlide(ref: RefObject<HTMLElement | null>, x: number, y: number) {
  const current = useRef<{ x: number; y: number } | null>(null);
  const target = useRef({ x, y });
  target.current = { x, y };

  const apply = () => {
    const el = ref.current;
    const c = current.current;
    if (el && c) el.style.transform = `translate(${(c.x * TILE_PX).toFixed(2)}px, ${(c.y * TILE_PX).toFixed(2)}px)`;
  };

  useLayoutEffect(() => {
    const c = current.current;
    if (!c || Math.abs(c.x - x) > SNAP_TILES || Math.abs(c.y - y) > SNAP_TILES) {
      current.current = { x, y };
      apply();
    }
  });

  useEffect(
    () =>
      onTick((dt) => {
        const c = current.current;
        const t = target.current;
        if (!c || (c.x === t.x && c.y === t.y)) return;
        const dx = t.x - c.x;
        const dy = t.y - c.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.max(MIN_SPEED, dist * CATCH_UP) * dt;
        if (step >= dist) {
          c.x = t.x;
          c.y = t.y;
        } else {
          c.x += (dx / dist) * step;
          c.y += (dy / dist) * step;
        }
        apply();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
}
