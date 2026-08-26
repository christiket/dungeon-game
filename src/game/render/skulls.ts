// Skull props: a visible, escalating signal that a floor is getting more
// dangerous. Absent on the safe entrance tier, then increasingly common —
// and increasingly likely to have glowing eyes — the deeper the run goes.
// Like torches, this is a pure rendering decoration derived from the
// dungeon layout, not something stored in game state.

import type { DungeonLevel } from '../types';
import { getDepthTier } from '../depthTier';

export interface Skull {
  x: number;
  y: number;
  seed: number;
  eyeGlow?: string; // rgb triple; absent = plain hollow sockets
}

// Chance an eligible room gets a skull prop, by tier.
const TIER_DENSITY = [0, 0.3, 0.5, 0.65, 0.85, 0.9];
const TIER_EYE_GLOW: (string | undefined)[] = [
  undefined,
  undefined,
  undefined,
  '225,225,235',
  '180,110,240',
  '200,50,40',
];

function hash(x: number, y: number): number {
  const h = (x * 668265263 + y * 374761393) ^ (y * 2246822519);
  return Math.abs(h);
}

export function computeSkulls(dungeon: DungeonLevel, depth: number): Skull[] {
  const tier = getDepthTier(depth);
  const density = TIER_DENSITY[tier];
  if (density <= 0) return [];

  const skulls: Skull[] = [];
  dungeon.rooms.forEach((room, roomIndex) => {
    if (room.w < 3 || room.h < 3) return;
    if ((hash(roomIndex, room.x) % 1000) / 1000 > density) return;

    const x = room.x + 1 + (hash(room.x, room.y) % Math.max(1, room.w - 2));
    const y = room.y + 1 + (hash(room.y, room.x) % Math.max(1, room.h - 2));
    const tile = dungeon.tiles[y]?.[x];
    if (!tile || tile.type !== 'floor') return;
    if (x === dungeon.playerStart.x && y === dungeon.playerStart.y) return;
    if (x === dungeon.stairsDown.x && y === dungeon.stairsDown.y) return;

    skulls.push({ x, y, seed: hash(x, y), eyeGlow: TIER_EYE_GLOW[tier] });
  });

  return skulls;
}
