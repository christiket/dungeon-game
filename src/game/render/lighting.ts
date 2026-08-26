// Per-tile light falloff: a pure function of player position + torch list,
// recomputed via useMemo on state change (this is turn-based, not a render
// loop). Only meaningful for currently-visible tiles — fog-of-war itself is
// untouched, this just decides how brightly a *visible* tile is lit.

import type { Position } from '../types';
import type { Torch } from './torches';

export interface TileLight {
  // Opacity of a black overlay: 0 = fully lit, near MAX_SHADOW_ALPHA = barely lit.
  shadowAlpha: number;
  // Opacity of a screen-blended color overlay from the nearest torch, for
  // warm (or whatever-hue) light bleeding into the tile near a flame.
  glowAlpha: number;
  glowColor: string;
}

const PLAYER_LIGHT_RADIUS = 5;
const TORCH_LIGHT_RADIUS = 4;
const MAX_SHADOW_ALPHA = 0.78;
const MAX_GLOW_ALPHA = 0.4;
const DEFAULT_GLOW_COLOR = '255,150,60';

function falloff(dist: number, radius: number): number {
  return Math.max(0, 1 - dist / radius);
}

export function computeTileLight(x: number, y: number, playerPos: Position, torches: Torch[]): TileLight {
  const distToPlayer = Math.hypot(x - playerPos.x, y - playerPos.y);
  const playerBrightness = falloff(distToPlayer, PLAYER_LIGHT_RADIUS);

  let torchBrightness = 0;
  let glowColor = DEFAULT_GLOW_COLOR;
  for (const torch of torches) {
    const dist = Math.hypot(x - torch.x, y - torch.y);
    const brightness = falloff(dist, TORCH_LIGHT_RADIUS);
    if (brightness > torchBrightness) {
      torchBrightness = brightness;
      glowColor = torch.color.glow;
    }
  }

  const brightness = Math.max(playerBrightness, torchBrightness);
  return {
    shadowAlpha: (1 - brightness) * MAX_SHADOW_ALPHA,
    glowAlpha: torchBrightness * MAX_GLOW_ALPHA,
    glowColor,
  };
}
