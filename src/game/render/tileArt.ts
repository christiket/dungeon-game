// Shared tile pixel size — every tile in the grid (floor, wall footprint,
// entities, decor) is sized against this. Actual tile art lives in
// obliqueTileset.ts, which builds one full oblique tile set per depth tier.

const ART_GRID = 8;
const PIXEL_SCALE = 3;
export const TILE_PX = ART_GRID * PIXEL_SCALE;
