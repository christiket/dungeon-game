// Decorative wall torches: purely a rendering concern, derived from the
// dungeon layout rather than stored in game state. Placement is a
// deterministic function of room position; color is restricted per depth
// tier so early floors burn with ordinary fire and deeper floors burn with
// increasingly unnatural light.

import type { DungeonLevel, Prop } from '../types';
import { getDepthTier } from '../depthTier';

export interface TorchColor {
  id: string;
  core: string;
  mid: string;
  outer: string;
  glow: string;
}

export const TORCH_COLORS: Record<string, TorchColor> = {
  blaze: { id: 'blaze', core: '#fff0d6', mid: '#ff8a3c', outer: '#d8401f', glow: '255,110,50' },
  ember: { id: 'ember', core: '#fff3d0', mid: '#ffb454', outer: '#ff5a2e', glow: '255,140,60' },
  candle: { id: 'candle', core: '#fffbe0', mid: '#ffe066', outer: '#e0a53a', glow: '255,220,110' },
  venom: { id: 'venom', core: '#eafccb', mid: '#7bdc6a', outer: '#1f8f5a', glow: '90,220,120' },
  frost: { id: 'frost', core: '#e8fbff', mid: '#5ec9e0', outer: '#1f6f8f', glow: '70,190,220' },
  arcane: { id: 'arcane', core: '#f6e4ff', mid: '#b26bf0', outer: '#6a2ea8', glow: '170,90,230' },
  voidwhite: { id: 'voidwhite', core: '#ffffff', mid: '#e2e2ea', outer: '#8f8f98', glow: '220,220,230' },
};

// Which flame colors are allowed to appear at each depth tier, weighted by
// repeating an entry (array-length hashing, so a repeated id just shows up
// more often). Ordinary warm fire near the surface gives way to sickly
// green foxfire as nature reclaims the halls, then softens back to warm
// candlelight in the quiet cathedral hall, then a colorless white flame in
// the abstract non-place, then warm natural fire again against unnatural
// violet stone — and finally, past all of that, back to ordinary warm
// torchlight in the ancient keep at the very bottom.
const TIER_PALETTES: TorchColor[][] = [
  [TORCH_COLORS.blaze, TORCH_COLORS.ember, TORCH_COLORS.candle],
  [TORCH_COLORS.venom, TORCH_COLORS.venom, TORCH_COLORS.ember, TORCH_COLORS.candle],
  [TORCH_COLORS.candle, TORCH_COLORS.candle, TORCH_COLORS.ember, TORCH_COLORS.blaze],
  [TORCH_COLORS.voidwhite, TORCH_COLORS.voidwhite, TORCH_COLORS.voidwhite, TORCH_COLORS.frost],
  [TORCH_COLORS.ember, TORCH_COLORS.ember, TORCH_COLORS.blaze, TORCH_COLORS.candle],
  [TORCH_COLORS.ember, TORCH_COLORS.ember, TORCH_COLORS.blaze, TORCH_COLORS.candle],
];

export interface Torch {
  x: number;
  y: number;
  color: TorchColor;
  seed: number;
}

function hash(x: number, y: number): number {
  const h = (x * 374761393 + y * 668265263) ^ (x * 2246822519);
  return Math.abs(h);
}

export function computeTorches(dungeon: DungeonLevel, depth: number): Torch[] {
  const palette = TIER_PALETTES[getDepthTier(depth)];
  const torches: Torch[] = [];
  dungeon.rooms.forEach((room, roomIndex) => {
    if (room.w < 4 || room.h < 3) return;
    const wallY = room.y - 1;
    if (wallY < 0) return;
    const candidates = [room.x + 1, room.x + room.w - 2];
    candidates.forEach((x, i) => {
      const tile = dungeon.tiles[wallY]?.[x];
      if (!tile || tile.type !== 'wall') return;
      const colorIndex = hash(roomIndex + i + 1, wallY) % palette.length;
      torches.push({ x, y: wallY, color: palette[colorIndex], seed: hash(x, wallY) });
    });
  });
  return torches;
}

// Light given off by set dressing: shrine braziers burn with blue spirit
// fire, and a shrine's halo glows gold until it has been used.
export function propLights(props: Prop[]): Torch[] {
  const lights: Torch[] = [];
  for (const p of props) {
    if (p.kind === 'brazier') lights.push({ x: p.x, y: p.y, color: TORCH_COLORS.frost, seed: p.x * 31 + p.y });
    if (p.kind === 'shrine' && !p.used) lights.push({ x: p.x, y: p.y, color: TORCH_COLORS.candle, seed: p.x * 31 + p.y });
  }
  return lights;
}
