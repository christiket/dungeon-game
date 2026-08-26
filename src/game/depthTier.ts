// Single source of truth for how depth maps to a theme tier. Both the
// renderer (tile palettes, torch colors, skull density) and the game logic
// (monster scaling, the win condition) read from this so a level's number
// and its mood can never drift out of sync.
//
// One tier per level — six levels, six distinct dungeons.

export const MAX_DEPTH = 6;
export const TIER_SIZE = 1;
export const TIER_COUNT = 6;

export const TIER_NAMES = ['Outer Halls', 'The Hollow', 'The Nave', 'The Coil', 'The Abyss', 'The Forsaken Keep'];

export function getDepthTier(depth: number): number {
  return Math.min(TIER_COUNT - 1, Math.floor((depth - 1) / TIER_SIZE));
}

export function getTierName(depth: number): string {
  return TIER_NAMES[getDepthTier(depth)];
}
