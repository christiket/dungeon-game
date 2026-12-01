import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { TILE_PX } from '../../game/render/tileArt';
import type { Position } from '../../game/types';
import './Footsteps.css';

interface Puff {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  // Alternate left/right foot so a straight walk leaves a slight zig-zag.
  side: 1 | -1;
}

const MAX_PUFFS = 14;

// Small fog puffs with a few crisp pixel specks, kicked up on the tile the
// player just left and drifting opposite to the direction of travel. Tracks
// the player's position itself, so it works the same for keyboard moves and
// click-to-travel. Teleports (new level, level jump) are skipped.
export function FootstepLayer({ playerPos, depth }: { playerPos: Position; depth: number }) {
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const prev = useRef<{ pos: Position; depth: number } | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    const last = prev.current;
    prev.current = { pos: playerPos, depth };
    if (!last || last.depth !== depth) {
      setPuffs([]);
      return;
    }
    const dx = playerPos.x - last.pos.x;
    const dy = playerPos.y - last.pos.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;

    const id = nextId.current++;
    setPuffs((list) => [
      ...list.slice(-(MAX_PUFFS - 1)),
      { id, x: last.pos.x, y: last.pos.y, dx, dy, side: id % 2 === 0 ? 1 : -1 },
    ]);
  }, [playerPos, depth]);

  const remove = (id: number) => setPuffs((list) => list.filter((p) => p.id !== id));

  return (
    <div className="footstep-layer">
      {puffs.map((p) => (
        <div
          key={p.id}
          className="footstep"
          style={
            {
              left: p.x * TILE_PX,
              top: p.y * TILE_PX,
              width: TILE_PX,
              height: TILE_PX,
              // Kick direction: opposite to travel, in px.
              '--kx': `${-p.dx * 6}px`,
              '--ky': `${-p.dy * 6}px`,
              // Side offset perpendicular to travel, for the left/right foot.
              '--sx': `${p.dy * p.side * 3}px`,
              '--sy': `${-p.dx * p.side * 2}px`,
            } as CSSProperties
          }
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) remove(p.id);
          }}
        >
          <span className="footstep-fog" />
          <span className="footstep-speck footstep-speck-a" />
          <span className="footstep-speck footstep-speck-b" />
          <span className="footstep-speck footstep-speck-c" />
          <span className="footstep-speck footstep-speck-d" />
          <span className="footstep-speck footstep-speck-e" />
        </div>
      ))}
    </div>
  );
}
