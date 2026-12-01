import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { TILE_PX } from '../../game/render/tileArt';
import { approach, onFrame } from '../../game/render/ticker';

// Share of the remaining distance covered each 1/30s frame: a step settles
// in ~4 frames, so moves read as a quick glide rather than a teleport.
const GLIDE_RATE = 0.5;
// Anything farther than this (stairs, level jump) snaps instead of sliding.
const SNAP_TILES = 3;

// Slides an absolutely-positioned element between tiles on the 30fps clock.
// Writes the transform straight to the DOM so gliding never re-renders React.
export function useGlide(ref: RefObject<HTMLElement | null>, x: number, y: number) {
  const current = useRef<{ x: number; y: number } | null>(null);
  const target = useRef({ x, y });
  target.current = { x, y };

  const apply = () => {
    const el = ref.current;
    const c = current.current;
    if (el && c) el.style.transform = `translate(${Math.round(c.x * TILE_PX)}px, ${Math.round(c.y * TILE_PX)}px)`;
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
      onFrame(() => {
        const c = current.current;
        const t = target.current;
        if (!c || (c.x === t.x && c.y === t.y)) return;
        c.x = approach(c.x, t.x, GLIDE_RATE, 0.04);
        c.y = approach(c.y, t.y, GLIDE_RATE, 0.04);
        apply();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
}
