import type { CSSProperties, ReactNode } from 'react';
import { OBLIQUE_TILE_SETS } from '../../game/render/obliqueTileset';
import { KNIGHT_FRAMES, KNIGHT_FRAME_PX, knightFacing } from '../../game/render/knightArt';
import { TORCH_COLORS, type TorchColor } from '../../game/render/torches';
import { TILE_PX } from '../../game/render/tileArt';
import { Torch } from '../DungeonView/Torch';
import './Splash.css';

export type SplashMood = 'title' | 'victory' | 'death';

// Fixed pseudo-random particle layout (no Math.random at render, so the
// scene is stable across re-renders).
const PARTICLES = Array.from({ length: 28 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { left: r(1) * 100, delay: -r(2) * 9, duration: 6 + r(3) * 6, size: r(4) < 0.3 ? 3 : 2, drift: (r(5) - 0.5) * 60 };
});

// A PATCH×PATCH block of mixed floor-tile variants, composed into one SVG so
// it can tile as a single background without obvious repetition.
const PATCH = 4;
const patchCache = new Map<number, string>();
function floorPatch(tier: number, variants: string[]): string {
  const cached = patchCache.get(tier);
  if (cached) return cached;
  let images = '';
  for (let y = 0; y < PATCH; y++) {
    for (let x = 0; x < PATCH; x++) {
      const v = variants[((x * 7 + y * 13 + x * y) % variants.length + variants.length) % variants.length];
      images += `<image href="${v}" x="${x * TILE_PX}" y="${y * TILE_PX}" width="${TILE_PX}" height="${TILE_PX}"/>`;
    }
  }
  const size = PATCH * TILE_PX;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${images}</svg>`;
  const uri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  patchCache.set(tier, uri);
  return uri;
}

const TORCH_FOR_MOOD: Record<SplashMood, TorchColor> = {
  title: TORCH_COLORS.ember,
  victory: TORCH_COLORS.candle,
  death: TORCH_COLORS.blaze,
};

// Full-screen top-down backdrop matching the game's own camera: the tier's
// stone floor, a pool of torchlight in the middle, drifting embers (or
// falling ash) and a heavy vignette. Screens put their content on top.
export function SplashScene({ mood, tier, children }: { mood: SplashMood; tier: number; children: ReactNode }) {
  const set = OBLIQUE_TILE_SETS[tier] ?? OBLIQUE_TILE_SETS[0];
  return (
    <div className={`splash splash--${mood}`} style={{ '--floor-px': `${PATCH * TILE_PX}px` } as CSSProperties}>
      <div className="splash-floor" style={{ backgroundImage: `url("${floorPatch(tier, set.floor)}")` }} />
      <div className="splash-light" />
      {mood === 'victory' && <div className="splash-rays" />}
      <div className="splash-particles" aria-hidden="true">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            style={
              {
                left: `${p.left}%`,
                width: p.size,
                height: p.size,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                '--drift': `${p.drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="splash-vignette" />
      <div className="splash-content">{children}</div>
    </div>
  );
}

// Big centrepiece: the knight on a little 5-tile strip of floor, flanked by
// two torches, rendered at 4× with crisp pixels. On death the knight lies
// collapsed.
export function HeroStage({ mood }: { mood: SplashMood }) {
  const torch = TORCH_FOR_MOOD[mood];
  const state = mood === 'death' ? 'dead' : 'idle';
  const { uri } = knightFacing(state, 'down');
  const frames = KNIGHT_FRAMES[state];
  const frameW = KNIGHT_FRAME_PX[state];

  const heroStyle = {
    '--frame-w': `${frameW}px`,
    '--frames': frames,
  } as CSSProperties;

  return (
    <div className="hero-stage" aria-hidden="true">
      <div className="hero-stage-inner" style={{ width: TILE_PX * 5, height: TILE_PX * 2 }}>
        <div className="hero-tile hero-torch" style={{ left: 0, top: TILE_PX }}>
          <Torch torch={{ x: 0, y: 0, color: torch, seed: 3 }} visibility="visible" />
        </div>
        <div className="hero-tile hero-torch" style={{ left: TILE_PX * 4, top: TILE_PX }}>
          <Torch torch={{ x: 0, y: 0, color: torch, seed: 517 }} visibility="visible" />
        </div>
        <div className={`hero-knight hero-knight--${state}`} style={{ left: TILE_PX * 2, top: TILE_PX }}>
          <div className="hero-knight-shadow" />
          <div className="hero-knight-clip" style={heroStyle}>
            <div className="hero-knight-strip" style={{ backgroundImage: `url("${uri}")` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

// A row of keycap hints, e.g. keys={['W','A','S','D']} label="Move".
export function KeyHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="key-hint">
      {keys.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
      <span>{label}</span>
    </span>
  );
}
