import { useState, type CSSProperties } from 'react';
import { TILE_PX } from '../../game/render/tileArt';
import type { HitEvent, Position } from '../../game/types';
import './Slash.css';

// A scythe-like crescent swung around the knight: the arc is centred on the
// attacker and its thick belly cuts through the target, tapering to two
// hooked points behind. Drawn in a local frame where the knight sits at the
// origin, the target lies along +x, and one tile is 20 units.
const SPAN = 6; // tiles covered by the SVG, centred on the knight
const UNIT = 20; // SVG units per tile

interface Circle {
  cx: number; // centre on the x axis
  r: number;
}

// Crescent between two circles whose centres lie on the x axis: outer edge
// along `a` through +x, inner edge along `b`. Both edges meet at the two
// points where the circles cross, so the shape tapers to sharp tips.
function crescent(a: Circle, b: Circle): string {
  const x = (a.r * a.r - b.r * b.r + b.cx * b.cx - a.cx * a.cx) / (2 * (b.cx - a.cx));
  const y = Math.sqrt(a.r * a.r - (x - a.cx) ** 2);
  const spanOf = (c: Circle) => {
    const angle = Math.atan2(y, x - c.cx);
    return (2 * angle * 180) / Math.PI;
  };
  const f = (n: number) => n.toFixed(2);
  const largeA = spanOf(a) > 180 ? 1 : 0;
  const largeB = spanOf(b) > 180 ? 1 : 0;
  return (
    `M${f(x)} ${f(-y)} ` +
    `A${a.r} ${a.r} 0 ${largeA} 1 ${f(x)} ${f(y)} ` +
    `A${b.r} ${b.r} 0 ${largeB} 0 ${f(x)} ${f(-y)} Z`
  );
}

// Arc along a circle centred on the origin, from angle `from` to `to` (deg,
// clockwise on screen).
function arc(r: number, from: number, to: number, cx = 0): string {
  const p = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  };
  const large = to - from > 180 ? 1 : 0;
  return `M${p(from)} A${r} ${r} 0 ${large} 1 ${p(to)}`;
}

// The blade, layered like a painted FX sheet: a soft glow, the pale body,
// a darker chipped band along the inner edge, and a hot white cutting edge.
const BODY = crescent({ cx: 0, r: 27 }, { cx: -12, r: 24 });
const SHADE = crescent({ cx: -7, r: 24.6 }, { cx: -12, r: 24 });
const EDGE = crescent({ cx: 0, r: 27 }, { cx: -3.5, r: 25.8 });
// Ragged flecks in the shaded band: an irregular dash pattern on an arc.
const CHIPS = arc(24.4, -96, 96, -10.2);
// The mask strokes along this spine, tip to tip, to wipe the blade in.
const SPINE = arc(22, -112, 112, -2);
// Wind trails just outside the blade, shorter than it.
const WISPS = [arc(31, -70, 60), arc(34.5, -35, 35), arc(29.5, 20, 95)];

// 4-point glint where the blade bites.
const STAR = 'M0 -9 L1.6 -1.6 L9 0 L1.6 1.6 L0 9 L-1.6 1.6 L-9 0 L-1.6 -1.6 Z';

// Chips of whatever got hit, thrown outward from the impact point:
// [angle (deg), distance, size, rotation]
const SHARDS: Array<[number, number, number, number]> = [
  [-62, 22, 2.6, 20],
  [-30, 26, 2, 70],
  [-8, 30, 3, -15],
  [16, 24, 2.2, 45],
  [40, 28, 2.8, -60],
  [68, 20, 1.8, 10],
];

// Plays once per hit (the parent re-keys it). Alternate hits swing the other
// way round so repeated attacks don't look copy-pasted; killing blows are
// bigger, gold-tinted and throw more debris.
export function SlashEffect({ hit, from }: { hit: HitEvent; from: Position }) {
  // Pin the swing to where the knight stood when it struck, even if it moves
  // on before the effect finishes.
  const [origin] = useState(from);
  const id = `slash-${hit.key}`;
  const dx = hit.pos.x - origin.x;
  const dy = hit.pos.y - origin.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Diagonal targets sit further away, so the arc grows to still reach them.
  const reach = Math.max(1, Math.hypot(dx, dy));
  const flip = hit.key % 2 === 0 ? -1 : 1;

  const style: CSSProperties = {
    left: (origin.x - (SPAN - 1) / 2) * TILE_PX,
    top: (origin.y - (SPAN - 1) / 2) * TILE_PX,
    width: SPAN * TILE_PX,
    height: SPAN * TILE_PX,
  };
  const half = (SPAN * UNIT) / 2;
  const impact = UNIT * 1.2;

  return (
    <svg
      className={`slash${hit.killed ? ' is-kill' : ''}`}
      style={style}
      viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x={-half} y={-half} width={half * 2} height={half * 2}>
          <path className="slash-sweep" d={SPINE} pathLength={100} />
        </mask>
        <clipPath id={`${id}-clip`}>
          <path d={BODY} />
        </clipPath>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
      </defs>
      <g transform={`rotate(${angle.toFixed(1)}) scale(${reach.toFixed(3)} ${(reach * flip).toFixed(3)})`}>
        <g className="slash-blade" mask={`url(#${id}-mask)`}>
          <path className="slash-glow" d={BODY} filter={`url(#${id}-glow)`} />
          <path className="slash-body" d={BODY} />
          <g clipPath={`url(#${id}-clip)`}>
            <path className="slash-shade" d={SHADE} />
            <path className="slash-chips" d={CHIPS} />
          </g>
          <path className="slash-edge" d={EDGE} />
        </g>
        {WISPS.map((d, i) => (
          <path key={i} className="slash-wisp" d={d} pathLength={100} style={{ animationDelay: `${30 + i * 35}ms` }} />
        ))}
        <g transform={`translate(${impact} 0)`}>
          {SHARDS.map(([a, dist, size, rot], i) => {
            const t = (a * Math.PI) / 180;
            const s = hit.killed ? size * 1.3 : size;
            return (
              <path
                key={i}
                className="slash-shard"
                d={`M${-s} ${s * 0.6} L${s * 1.2} 0 L${-s * 0.4} ${-s}Z`}
                style={
                  {
                    '--tx': `${(Math.cos(t) * dist).toFixed(1)}px`,
                    '--ty': `${(Math.sin(t) * dist).toFixed(1)}px`,
                    '--rot': `${rot * 4}deg`,
                    animationDelay: `${90 + (i % 3) * 20}ms`,
                  } as CSSProperties
                }
              />
            );
          })}
        </g>
      </g>
      {/* The glint stays upright whatever the swing direction. */}
      <g transform={`translate(${(Math.cos((angle * Math.PI) / 180) * impact * reach).toFixed(1)} ${(Math.sin((angle * Math.PI) / 180) * impact * reach).toFixed(1)})`}>
        <path className="slash-star" d={STAR} />
      </g>
    </svg>
  );
}
