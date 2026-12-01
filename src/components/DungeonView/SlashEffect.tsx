import type { CSSProperties } from 'react';
import { TILE_PX } from '../../game/render/tileArt';
import type { HitEvent } from '../../game/types';
import './Slash.css';

// One slash spans 3×3 tiles centred on the target so the blade can overshoot
// the monster's tile a little, which is what makes it read as a swing.
const SPAN = 3;

// Geometry in a 100×100 box: a crescent from top-right (78,10) to
// bottom-left (18,88). Two quadratic curves share the endpoints, so the
// blade tapers to points at both ends and is thickest in the middle.
const BLADE = 'M78 10 Q93 63 18 88 Q71 52 78 10 Z';
// Spine of the blade — the mask strokes along this, top to bottom, so the
// blade is revealed (and then retracted) along its length.
const SPINE = 'M78 10 Q82 58 18 88';
// Thin speed streaks trailing just outside the blade's curve.
const STREAKS = ['M88 30 Q90 62 50 84', 'M94 44 Q92 70 64 86'];
// Short spark rays bursting from the point of impact.
// Rays start just off the blade and shoot outward, mostly away from its
// outer (convex) side so they aren't hidden under it.
const SPARKS = [
  { x1: 66, y1: 46, x2: 86, y2: 30 },
  { x1: 70, y1: 58, x2: 94, y2: 58 },
  { x1: 62, y1: 66, x2: 78, y2: 84 },
  { x1: 46, y1: 48, x2: 34, y2: 34 },
  { x1: 74, y1: 52, x2: 84, y2: 46 },
];

function Blade({ id, variant }: { id: string; variant: 'a' | 'b' }) {
  return (
    <g className={`slash-blade slash-blade-${variant}`}>
      <defs>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <path className="slash-sweep" d={SPINE} pathLength={100} />
        </mask>
        <filter id={`${id}-glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <g mask={`url(#${id}-mask)`}>
        <path className="slash-glow" d={BLADE} filter={`url(#${id}-glow)`} />
        {/* Cyan rim peeking out on the inner edge, under the white core. */}
        <path className="slash-rim" d={BLADE} transform="translate(-3.5 -2)" />
        <path className="slash-core" d={BLADE} />
      </g>
      {STREAKS.map((d, i) => (
        <path key={i} className="slash-streak" d={d} pathLength={100} style={{ animationDelay: `${40 + i * 30}ms` }} />
      ))}
    </g>
  );
}

// Plays once per hit (the parent re-keys it). Alternate hits mirror the
// swing so repeated attacks don't look copy-pasted; killing blows add a
// second, crossing slash.
export function SlashEffect({ hit }: { hit: HitEvent }) {
  const id = `slash-${hit.key}`;
  const mirrored = hit.key % 2 === 0;
  const style: CSSProperties = {
    left: (hit.pos.x - (SPAN - 1) / 2) * TILE_PX,
    top: (hit.pos.y - (SPAN - 1) / 2) * TILE_PX,
    width: SPAN * TILE_PX,
    height: SPAN * TILE_PX,
  };

  return (
    <svg
      className={`slash${hit.killed ? ' is-kill' : ''}`}
      style={style}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <g transform={mirrored ? 'translate(100 0) scale(-1 1)' : undefined}>
        <Blade id={`${id}-a`} variant="a" />
        {hit.killed && (
          <g transform="translate(100 0) scale(-1 1)">
            <Blade id={`${id}-b`} variant="b" />
          </g>
        )}
        <g className="slash-sparks">
          {SPARKS.map((s, i) => (
            <line key={i} {...s} pathLength={100} style={{ animationDelay: `${70 + i * 15}ms` }} />
          ))}
        </g>
      </g>
    </svg>
  );
}
