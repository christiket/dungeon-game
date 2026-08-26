// The oblique/2.5D tileset: neutral stone base, warm wood doors, a proper
// (if simplified) autotile set. Same technique as everywhere else in this
// codebase — a small pixel grid rendered as <rect> elements into an inline
// SVG, encoded as a data URI — pushed as far as flat-color rects reasonably
// go toward a painted reference.
//
// One full tile set is built per depth tier (see depthTier.ts), mirroring
// tileArt.ts's old per-tier palette approach: same wall/floor/stairs shapes
// and autotiling everywhere, but each tier's material and mood come from a
// swapped-out palette rather than a different generator.
//
// Doors and the open archway are generated too (per the original reference)
// but NOT wired into live gameplay — the game's TileType only has
// 'wall' | 'floor' | 'stairsDown', and extending that is a game-logic change
// outside this rendering experiment's scope. They stay available per-tier,
// unused until/unless that's wanted.

import { Rng } from '../rng';
import { TIER_COUNT } from '../depthTier';

const ART_GRID_W = 16;
const ART_GRID_H_FLOOR = 16;
const ART_GRID_H_TALL = 26; // ~1.625 ratio, matching the wall-height convention already established
const PIXEL = 1.5; // TILE_PX(24) / 16

export const FLOOR_PX = ART_GRID_W * PIXEL; // 24
export const TALL_PX_W = ART_GRID_W * PIXEL; // 24
export const TALL_PX_H = ART_GRID_H_TALL * PIXEL; // 39

type Cell = string | null;
type Grid = Cell[][];

function emptyGrid(w: number, h: number, fill: Cell = null): Grid {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function fillRect(grid: Grid, x: number, y: number, w: number, h: number, color: Cell) {
  const gh = grid.length;
  const gw = grid[0].length;
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      if (row >= 0 && row < gh && col >= 0 && col < gw) grid[row][col] = color;
    }
  }
}

function speckle(rng: Rng, grid: Grid, stops: { chance: number; color: string }[]) {
  for (const row of grid) {
    for (let col = 0; col < row.length; col++) {
      const roll = rng.next();
      let acc = 0;
      for (const stop of stops) {
        acc += stop.chance;
        if (roll < acc) {
          row[col] = stop.color;
          break;
        }
      }
    }
  }
}

function buildSvg(grid: Grid, w: number, h: number): string {
  let rects = '';
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) {
      const color = grid[row][col];
      if (!color) continue;
      rects += `<rect x="${col * PIXEL}" y="${row * PIXEL}" width="${PIXEL}" height="${PIXEL}" fill="${color}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * PIXEL}" height="${h * PIXEL}" shape-rendering="crispEdges">${rects}</svg>`;
}

function toDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// --- Palette ----------------------------------------------------------------
// One palette per depth tier — same shapes/autotiling everywhere, but each
// tier's stone, mortar and accent colors carry its own identity (mirroring
// tileArt.ts's old StonePalette-per-tier approach).

export interface ObliquePalette {
  stoneLight: string;
  stoneMid: string;
  stoneMid2: string;
  stoneDark: string;
  mortar: string;
  crack: string;
  woodBase: string;
  woodDark: string;
  woodLight: string;
  metal: string;
  metalLight: string;
  void: string;
  stepHilite: string;
}

// Tier 0 — Outer Halls: the reference-matched neutral grey/tan masonry.
const OUTER_HALLS: ObliquePalette = {
  stoneLight: '#c9c2b0',
  stoneMid: '#9c9585',
  stoneMid2: '#88816f',
  stoneDark: '#6b6558',
  mortar: '#3a362e',
  crack: '#242019',
  woodBase: '#6b4a2e',
  woodDark: '#4a3220',
  woodLight: '#8a6440',
  metal: '#5a5650',
  metalLight: '#9a9488',
  void: '#0c0b0a',
  stepHilite: '#2e2a24',
};

// Tier 1 — The Hollow: moss and root-rot green stone.
const THE_HOLLOW: ObliquePalette = {
  stoneLight: '#8fae6e',
  stoneMid: '#5c7a48',
  stoneMid2: '#4d6b3f',
  stoneDark: '#31402a',
  mortar: '#1c2417',
  crack: '#121a11',
  woodBase: '#4a3a22',
  woodDark: '#2e2414',
  woodLight: '#6b5430',
  metal: '#4a5642',
  metalLight: '#7a8a68',
  void: '#0a100a',
  stepHilite: '#2a3a1e',
};

// Tier 2 — The Nave: muted olive-cream stone, warm candlelight.
const THE_NAVE: ObliquePalette = {
  stoneLight: '#dcd6a8',
  stoneMid: '#a8a078',
  stoneMid2: '#8c8560',
  stoneDark: '#5c5640',
  mortar: '#3a3626',
  crack: '#231f16',
  woodBase: '#6b4a2e',
  woodDark: '#4a3220',
  woodLight: '#8a6440',
  metal: '#6a6250',
  metalLight: '#c9bf94',
  void: '#150f0a',
  stepHilite: '#4a4530',
};

// Tier 3 — The Coil: colorless, stark. One thin red thread survives here.
const THE_COIL: ObliquePalette = {
  stoneLight: '#e4e4ea',
  stoneMid: '#8f8f97',
  stoneMid2: '#6b6b72',
  stoneDark: '#3a3a40',
  mortar: '#17171c',
  crack: '#8a1a1a',
  woodBase: '#3a3a40',
  woodDark: '#222226',
  woodLight: '#8f8f97',
  metal: '#5a5a60',
  metalLight: '#c9c9d0',
  void: '#050506',
  stepHilite: '#4a4a52',
};

// Tier 4 — The Abyss: deep violet stone, warm ember bleeding through it.
const THE_ABYSS: ObliquePalette = {
  stoneLight: '#a878b0',
  stoneMid: '#6b3a6e',
  stoneMid2: '#5a3060',
  stoneDark: '#3d2554',
  mortar: '#221530',
  crack: '#160e1f',
  woodBase: '#4a2e3a',
  woodDark: '#2e1c24',
  woodLight: '#6b4058',
  metal: '#5a4560',
  metalLight: '#9478a0',
  void: '#0e0814',
  stepHilite: '#c9702e',
};

// Tier 5, The Forsaken Keep, does not use this brick/masonry palette family
// at all — it gets its own gothic generator further down (pointed arches,
// tracery, gargoyles) instead of a recolor. See GOTHIC_PALETTE.

const BRICK_PALETTES: ObliquePalette[] = [OUTER_HALLS, THE_HOLLOW, THE_NAVE, THE_COIL, THE_ABYSS];

// --- Floor --------------------------------------------------------------------

function makeFloorGrid(seed: number, palette: ObliquePalette, cracked: boolean): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_FLOOR, palette.stoneMid);
  speckle(rng, grid, [
    { chance: 0.1, color: palette.stoneLight },
    { chance: 0.12, color: palette.stoneDark },
    { chance: 0.04, color: palette.stoneMid2 },
  ]);
  // 2x2 flagstone division, like the reference's slab grout lines
  fillRect(grid, 0, 8, ART_GRID_W, 1, palette.mortar);
  fillRect(grid, 8, 0, 1, ART_GRID_H_FLOOR, palette.mortar);
  // thin outer border grout
  for (let i = 0; i < ART_GRID_W; i++) {
    grid[0][i] = palette.mortar;
    grid[ART_GRID_H_FLOOR - 1][i] = palette.mortar;
    grid[i][0] = palette.mortar;
    grid[i][ART_GRID_W - 1] = palette.mortar;
  }
  if (cracked) {
    let col = rng.nextInt(4, 11);
    for (let row = 1; row < ART_GRID_H_FLOOR - 1; row++) {
      grid[row][col] = palette.crack;
      col = Math.min(14, Math.max(1, col + rng.nextInt(-1, 1)));
    }
  }
  return grid;
}

// --- Wall base (shared by straight/corner/tjunction/endcap) -----------------

function makeWallBase(seed: number, palette: ObliquePalette): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_TALL, palette.stoneDark);
  speckle(rng, grid, [
    { chance: 0.08, color: palette.stoneMid },
    { chance: 0.1, color: palette.mortar },
  ]);
  // coping band, top ~4 rows
  fillRect(grid, 0, 0, ART_GRID_W, 4, palette.stoneLight);
  fillRect(grid, 0, 4, ART_GRID_W, 1, palette.mortar);
  // brick courses below the coping
  for (let row = 5; row < ART_GRID_H_TALL; row++) {
    if ((row - 5) % 4 === 3) fillRect(grid, 0, row, ART_GRID_W, 1, palette.mortar);
  }
  for (let row = 5; row < ART_GRID_H_TALL; row++) {
    if ((row - 5) % 4 === 3) continue;
    const course = Math.floor((row - 5) / 4);
    const joint = course % 2 === 0 ? 4 : 11;
    grid[row][joint] = palette.mortar;
  }
  return grid;
}

function makeWallStraight(seed: number, palette: ObliquePalette): Grid {
  return makeWallBase(seed, palette);
}

// A centered, narrower strip of the same brick face with a soft shadow
// falloff on either side — used for a corridor's SIDE wall (floor to the
// east/west, not north/south). Without this, a wall running north-south
// and one running east-west render identically, and the map loses the
// visual cue for which way a corridor actually runs.
const SIDE_STRIP_START = 5;
const SIDE_STRIP_END = 11; // exclusive — 6 of 16 columns filled (~37%)
const SIDE_SHADOW = 'rgba(0,0,0,0.35)';

function narrowToSideStrip(base: Grid): Grid {
  const narrowed = base.map((row) => [...row]);
  for (let row = 0; row < base.length; row++) {
    for (let col = 0; col < base[0].length; col++) {
      if (col >= SIDE_STRIP_START && col < SIDE_STRIP_END) continue;
      const atEdge = col === SIDE_STRIP_START - 1 || col === SIDE_STRIP_END;
      narrowed[row][col] = atEdge ? SIDE_SHADOW : null;
    }
  }
  return narrowed;
}

function makeWallSide(seed: number, palette: ObliquePalette): Grid {
  return narrowToSideStrip(makeWallBase(seed, palette));
}

function makeWallDamaged(seed: number, palette: ObliquePalette): Grid {
  const rng = new Rng(seed);
  const grid = makeWallBase(seed, palette);
  let col = rng.nextInt(3, 12);
  for (let row = 5; row < ART_GRID_H_TALL - 1; row++) {
    grid[row][col] = palette.crack;
    col = Math.min(14, Math.max(1, col + rng.nextInt(-1, 1)));
  }
  return grid;
}

// A diagonal mortar seam over the base wall texture, suggesting two wall
// faces folding at an angle — a simplified stand-in for a true angled
// corner silhouette. `mirrored` flips which way the fold leans, giving two
// usable corner orientations from one generator.
function makeWallCorner(seed: number, palette: ObliquePalette, mirrored: boolean): Grid {
  const grid = makeWallBase(seed, palette);
  for (let row = 0; row < ART_GRID_H_TALL; row++) {
    const t = row / (ART_GRID_H_TALL - 1);
    const seamCol = Math.round((mirrored ? 1 - t : t) * (ART_GRID_W - 4)) + 2;
    grid[row][seamCol] = palette.mortar;
    if (seamCol + 1 < ART_GRID_W) grid[row][seamCol + 1] = palette.mortar;
  }
  return grid;
}

// A narrower vertical brick stub centered on the wall, suggesting a
// perpendicular wall joining here.
function makeWallTJunction(seed: number, palette: ObliquePalette): Grid {
  const grid = makeWallBase(seed, palette);
  fillRect(grid, 6, 0, 4, 2, palette.stoneLight);
  fillRect(grid, 6, 2, 1, ART_GRID_H_TALL - 2, palette.mortar);
  fillRect(grid, 9, 2, 1, ART_GRID_H_TALL - 2, palette.mortar);
  return grid;
}

// The wall visually steps down on one side, suggesting it terminates here.
function makeWallEndcap(seed: number, palette: ObliquePalette): Grid {
  const grid = makeWallBase(seed, palette);
  for (let row = 8; row < ART_GRID_H_TALL; row++) {
    for (let col = 9; col < ART_GRID_W; col++) {
      grid[row][col] = null;
    }
  }
  fillRect(grid, 9, 7, ART_GRID_W - 9, 1, palette.mortar);
  return grid;
}

// --- Doors / archway (preview-only — no TileType slot for these yet) --------

function makeArchFrame(seed: number, palette: ObliquePalette): Grid {
  const grid = makeWallBase(seed, palette);
  // arch opening, stepped taper for a rounded top
  const archRows: Array<[number, number]> = [
    [5, 2],
    [4, 4],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
    [3, 6],
  ];
  archRows.forEach(([xOff, w], i) => {
    fillRect(grid, xOff, 6 + i, w, 1, palette.void);
  });
  return grid;
}

function makeDoor(seed: number, palette: ObliquePalette, locked: boolean): Grid {
  const grid = makeArchFrame(seed, palette);
  // wood panel filling the opening
  fillRect(grid, 4, 8, 8, 16, palette.woodBase);
  for (let row = 8; row < 24; row += 3) {
    fillRect(grid, 4, row, 8, 1, palette.woodDark);
  }
  fillRect(grid, 4, 8, 1, 16, palette.woodLight);
  if (locked) {
    fillRect(grid, 7, 14, 2, 2, palette.metal);
    fillRect(grid, 7, 16, 1, 2, palette.metal);
  } else {
    fillRect(grid, 9, 15, 1, 2, palette.metalLight);
  }
  return grid;
}

function makeArchwayOpen(seed: number, palette: ObliquePalette): Grid {
  const grid = makeArchFrame(seed, palette);
  fillRect(grid, 4, 8, 8, 17, palette.void);
  return grid;
}

// --- Stairs (floor-level canvas, not the tall wall canvas) ------------------

function makeStairs(seed: number, palette: ObliquePalette): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_FLOOR, palette.void);
  for (let row = 1; row < ART_GRID_H_FLOOR; row += 2) {
    const inset = Math.floor(row / 2);
    fillRect(grid, inset, row, ART_GRID_W - inset * 2, 1, palette.stepHilite);
  }
  speckle(rng, grid, [{ chance: 0.06, color: palette.stoneDark }]);
  return grid;
}

// --- Gothic tileset (Tier 5, The Forsaken Keep) -----------------------------
// A distinct shape language, not just a recolor: pointed lancet-arch blind
// windows with tracery instead of plain brick courses, fluted pilasters,
// gargoyles at corners/junctions, a quatrefoil floor inlay. Reference: a
// dark stone gothic dungeon tileset with gold-inlaid clover floor tiles,
// arched stained-stone walls, and carved gargoyle corners.

interface GothicPalette {
  stoneDark: string;
  stoneMid: string;
  stoneMid2: string;
  stoneLight: string;
  mortar: string;
  crack: string;
  gold: string;
  goldLight: string;
  iron: string;
  ironLight: string;
  eyeGlow: string;
  woodBase: string;
  woodDark: string;
  woodLight: string;
  metal: string;
  metalLight: string;
  void: string;
  stepHilite: string;
}

const GOTHIC_PALETTE: GothicPalette = {
  stoneDark: '#171519',
  stoneMid: '#241f26',
  stoneMid2: '#2f2830',
  stoneLight: '#453b45',
  mortar: '#0a0810',
  crack: '#050308',
  gold: '#8a6a2e',
  goldLight: '#c9a352',
  iron: '#1c1a20',
  ironLight: '#3e3844',
  eyeGlow: '#c8322a',
  woodBase: '#241509',
  woodDark: '#150b04',
  woodLight: '#3a2410',
  metal: '#4a4650',
  metalLight: '#8a8490',
  void: '#020103',
  stepHilite: '#2e2418',
};

// A pointed (lancet) arch, tapering to a point at the top instead of the
// brick tileset's rounded taper — the single biggest silhouette difference
// between "masonry corridor" and "gothic chapel."
const POINTED_ARCH_ROWS: Array<[number, number]> = [
  [7, 2],
  [6, 4],
  [6, 4],
  [5, 6],
  [5, 6],
  [4, 8],
  [4, 8],
];
const POINTED_ARCH_ROW_START = 5;
const POINTED_ARCH_BODY_TOP = POINTED_ARCH_ROW_START + POINTED_ARCH_ROWS.length; // 12

function paintPointedArch(grid: Grid, color: string) {
  POINTED_ARCH_ROWS.forEach(([xOff, w], i) => fillRect(grid, xOff, POINTED_ARCH_ROW_START + i, w, 1, color));
  fillRect(grid, 4, POINTED_ARCH_BODY_TOP, 8, ART_GRID_H_TALL - 4 - POINTED_ARCH_BODY_TOP, color);
}

// A small diamond ring — cheap stand-in for a carved rosette/quatrefoil at
// this resolution; `holeColor` should match whatever it's painted over so
// the ring reads as cut into that surface.
function paintRosette(grid: Grid, cx: number, cy: number, outerR: number, innerR: number, ringColor: string, holeColor: string) {
  const top = Math.floor(cy - outerR);
  const bottom = Math.ceil(cy + outerR);
  const left = Math.floor(cx - outerR);
  const right = Math.ceil(cx + outerR);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      if (row < 0 || row >= grid.length || col < 0 || col >= grid[0].length) continue;
      const dist = Math.abs(col + 0.5 - cx) + Math.abs(row + 0.5 - cy);
      if (dist <= outerR) grid[row][col] = dist <= innerR ? holeColor : ringColor;
    }
  }
}

// A squat gargoyle silhouette — wide head mass, angular horn tips, glowing
// red eyes — echoing the same "dark shape + glowing eye dots" language the
// game's skull decorations already use for this tier.
function paintGargoyle(grid: Grid, top: number, left: number, palette: GothicPalette) {
  fillRect(grid, left, top + 1, 8, 4, palette.iron);
  grid[top][left + 1] = palette.ironLight;
  grid[top][left + 6] = palette.ironLight;
  grid[top + 2][left + 2] = palette.eyeGlow;
  grid[top + 2][left + 5] = palette.eyeGlow;
  fillRect(grid, left + 3, top + 5, 2, 1, palette.iron);
}

function makeGothicFloorGrid(seed: number, palette: GothicPalette, cracked: boolean): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_FLOOR, palette.stoneMid);
  speckle(rng, grid, [
    { chance: 0.08, color: palette.stoneDark },
    { chance: 0.06, color: palette.stoneMid2 },
  ]);
  // thin gold inlay border, inset from the edge
  fillRect(grid, 1, 1, ART_GRID_W - 2, 1, palette.gold);
  fillRect(grid, 1, ART_GRID_H_FLOOR - 2, ART_GRID_W - 2, 1, palette.gold);
  fillRect(grid, 1, 1, 1, ART_GRID_H_FLOOR - 2, palette.gold);
  fillRect(grid, ART_GRID_W - 2, 1, 1, ART_GRID_H_FLOOR - 2, palette.gold);
  // a gold quatrefoil cross inlaid at the center, tips chamfered to a point
  fillRect(grid, 6, 3, 4, 10, palette.gold);
  fillRect(grid, 3, 6, 10, 4, palette.gold);
  grid[3][6] = palette.stoneDark;
  grid[3][9] = palette.stoneDark;
  grid[12][6] = palette.stoneDark;
  grid[12][9] = palette.stoneDark;
  grid[6][3] = palette.stoneDark;
  grid[9][3] = palette.stoneDark;
  grid[6][12] = palette.stoneDark;
  grid[9][12] = palette.stoneDark;
  fillRect(grid, 7, 7, 2, 2, palette.stoneDark);
  if (cracked) {
    let col = rng.nextInt(4, 11);
    for (let row = 1; row < ART_GRID_H_FLOOR - 1; row++) {
      grid[row][col] = palette.crack;
      col = Math.min(14, Math.max(1, col + rng.nextInt(-1, 1)));
    }
  }
  return grid;
}

function makeGothicWallBase(seed: number, palette: GothicPalette): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_TALL, palette.stoneDark);
  speckle(rng, grid, [
    { chance: 0.06, color: palette.stoneMid },
    { chance: 0.05, color: palette.stoneMid2 },
  ]);

  // coping band with small medallion dots
  fillRect(grid, 0, 0, ART_GRID_W, 3, palette.stoneLight);
  fillRect(grid, 0, 3, ART_GRID_W, 1, palette.mortar);
  for (const col of [2, 6, 9, 13]) grid[1][col] = palette.goldLight;

  // fluted pilasters flanking the lancet recess
  for (let row = 4; row < ART_GRID_H_TALL - 4; row++) {
    grid[row][0] = palette.stoneLight;
    grid[row][1] = palette.stoneMid2;
    grid[row][2] = palette.stoneLight;
    grid[row][3] = palette.stoneMid2;
    grid[row][12] = palette.stoneMid2;
    grid[row][13] = palette.stoneLight;
    grid[row][14] = palette.stoneMid2;
    grid[row][15] = palette.stoneLight;
  }

  // the blind lancet-arch recess itself, plus tracery over it
  paintPointedArch(grid, palette.mortar);
  const traceryHeight = ART_GRID_H_TALL - 4 - (POINTED_ARCH_BODY_TOP + 1);
  fillRect(grid, 7, POINTED_ARCH_BODY_TOP + 1, 1, traceryHeight, palette.stoneMid2);
  fillRect(grid, 8, POINTED_ARCH_BODY_TOP + 1, 1, traceryHeight, palette.stoneMid2);
  fillRect(grid, 4, 17, 8, 1, palette.stoneMid2);
  paintRosette(grid, 7.5, 8, 2.2, 1, palette.goldLight, palette.mortar);

  // base / kick plate
  fillRect(grid, 0, ART_GRID_H_TALL - 4, ART_GRID_W, 1, palette.goldLight);
  fillRect(grid, 0, ART_GRID_H_TALL - 3, ART_GRID_W, 3, palette.stoneMid2);

  return grid;
}

function makeGothicWallSide(seed: number, palette: GothicPalette): Grid {
  return narrowToSideStrip(makeGothicWallBase(seed, palette));
}

function makeGothicWallDamaged(seed: number, palette: GothicPalette): Grid {
  const rng = new Rng(seed);
  const grid = makeGothicWallBase(seed, palette);
  let col = rng.nextInt(0, 2); // crack through a pilaster, not the recess
  for (let row = 4; row < ART_GRID_H_TALL - 4; row++) {
    grid[row][col] = palette.crack;
    col = Math.min(3, Math.max(0, col + rng.nextInt(-1, 1)));
  }
  return grid;
}

function makeGothicWallCorner(seed: number, palette: GothicPalette, mirrored: boolean): Grid {
  const grid = makeGothicWallBase(seed, palette);
  for (let row = 0; row < ART_GRID_H_TALL; row++) {
    const t = row / (ART_GRID_H_TALL - 1);
    const seamCol = Math.round((mirrored ? 1 - t : t) * (ART_GRID_W - 4)) + 2;
    grid[row][seamCol] = palette.mortar;
    if (seamCol + 1 < ART_GRID_W) grid[row][seamCol + 1] = palette.mortar;
  }
  paintGargoyle(grid, 1, 4, palette);
  return grid;
}

function makeGothicWallTJunction(seed: number, palette: GothicPalette): Grid {
  const grid = makeGothicWallBase(seed, palette);
  fillRect(grid, 6, 0, 4, 2, palette.stoneLight);
  fillRect(grid, 6, 2, 1, ART_GRID_H_TALL - 2, palette.mortar);
  fillRect(grid, 9, 2, 1, ART_GRID_H_TALL - 2, palette.mortar);
  paintGargoyle(grid, 1, 4, palette);
  return grid;
}

function makeGothicWallEndcap(seed: number, palette: GothicPalette): Grid {
  const grid = makeGothicWallBase(seed, palette);
  for (let row = 8; row < ART_GRID_H_TALL; row++) {
    for (let col = 9; col < ART_GRID_W; col++) {
      grid[row][col] = null;
    }
  }
  fillRect(grid, 9, 7, ART_GRID_W - 9, 1, palette.mortar);
  paintGargoyle(grid, 1, 1, palette);
  return grid;
}

function makeGothicDoor(seed: number, palette: GothicPalette, locked: boolean): Grid {
  const grid = makeGothicWallBase(seed, palette);
  paintPointedArch(grid, palette.woodBase);
  fillRect(grid, 4, POINTED_ARCH_BODY_TOP, 1, ART_GRID_H_TALL - 4 - POINTED_ARCH_BODY_TOP, palette.woodLight);
  fillRect(grid, 6, POINTED_ARCH_BODY_TOP, 1, ART_GRID_H_TALL - 4 - POINTED_ARCH_BODY_TOP, palette.woodDark);
  for (const row of [14, 17, 20]) {
    fillRect(grid, 4, row, 8, 1, palette.iron);
    for (const col of [5, 8, 10]) grid[row][col] = palette.metalLight;
  }
  if (locked) {
    fillRect(grid, 7, 16, 2, 2, palette.metal);
    grid[17][8] = palette.void;
  } else {
    grid[16][10] = palette.metalLight;
    grid[17][10] = palette.metalLight;
    grid[16][9] = palette.metal;
    grid[18][9] = palette.metal;
  }
  return grid;
}

function makeGothicArchwayOpen(seed: number, palette: GothicPalette): Grid {
  const grid = makeGothicWallBase(seed, palette);
  paintPointedArch(grid, palette.void);
  return grid;
}

function makeGothicStairs(seed: number, palette: GothicPalette): Grid {
  const rng = new Rng(seed);
  const grid = emptyGrid(ART_GRID_W, ART_GRID_H_FLOOR, palette.void);
  for (let row = 1; row < ART_GRID_H_FLOOR; row += 2) {
    const inset = Math.floor(row / 2);
    fillRect(grid, inset, row, ART_GRID_W - inset * 2, 1, palette.stepHilite);
  }
  speckle(rng, grid, [{ chance: 0.05, color: palette.stoneDark }]);
  // pointed-arch mouth at the top of the stairwell
  fillRect(grid, 6, 0, 4, 1, palette.stoneLight);
  fillRect(grid, 5, 1, 6, 1, palette.stoneLight);
  return grid;
}

function buildGothicTileSet(seedBase: number, palette: GothicPalette): ObliqueTileSet {
  return {
    floor: [
      toDataUri(buildSvg(makeGothicFloorGrid(seedBase + 1, palette, false), ART_GRID_W, ART_GRID_H_FLOOR)),
      toDataUri(buildSvg(makeGothicFloorGrid(seedBase + 2, palette, false), ART_GRID_W, ART_GRID_H_FLOOR)),
    ],
    floorCracked: toDataUri(buildSvg(makeGothicFloorGrid(seedBase + 3, palette, true), ART_GRID_W, ART_GRID_H_FLOOR)),
    stairs: toDataUri(buildSvg(makeGothicStairs(seedBase + 100, palette), ART_GRID_W, ART_GRID_H_FLOOR)),
    wallStraight: [
      toDataUri(buildSvg(makeGothicWallBase(seedBase + 201, palette), ART_GRID_W, ART_GRID_H_TALL)),
      toDataUri(buildSvg(makeGothicWallBase(seedBase + 202, palette), ART_GRID_W, ART_GRID_H_TALL)),
    ],
    wallSide: [
      toDataUri(buildSvg(makeGothicWallSide(seedBase + 211, palette), ART_GRID_W, ART_GRID_H_TALL)),
      toDataUri(buildSvg(makeGothicWallSide(seedBase + 212, palette), ART_GRID_W, ART_GRID_H_TALL)),
    ],
    wallDamaged: toDataUri(buildSvg(makeGothicWallDamaged(seedBase + 203, palette), ART_GRID_W, ART_GRID_H_TALL)),
    wallCorner: toDataUri(buildSvg(makeGothicWallCorner(seedBase + 301, palette, false), ART_GRID_W, ART_GRID_H_TALL)),
    wallCornerMirrored: toDataUri(buildSvg(makeGothicWallCorner(seedBase + 301, palette, true), ART_GRID_W, ART_GRID_H_TALL)),
    wallTJunction: toDataUri(buildSvg(makeGothicWallTJunction(seedBase + 401, palette), ART_GRID_W, ART_GRID_H_TALL)),
    wallEndcap: toDataUri(buildSvg(makeGothicWallEndcap(seedBase + 501, palette), ART_GRID_W, ART_GRID_H_TALL)),
    doorClosed: toDataUri(buildSvg(makeGothicDoor(seedBase + 601, palette, false), ART_GRID_W, ART_GRID_H_TALL)),
    doorLocked: toDataUri(buildSvg(makeGothicDoor(seedBase + 602, palette, true), ART_GRID_W, ART_GRID_H_TALL)),
    archwayOpen: toDataUri(buildSvg(makeGothicArchwayOpen(seedBase + 701, palette), ART_GRID_W, ART_GRID_H_TALL)),
  };
}

// --- Build + export -----------------------------------------------------------

export interface ObliqueTileSet {
  floor: string[];
  floorCracked: string;
  stairs: string;
  wallStraight: string[];
  wallSide: string[];
  wallDamaged: string;
  wallCorner: string;
  wallCornerMirrored: string;
  wallTJunction: string;
  wallEndcap: string;
  // Preview-only — see file header.
  doorClosed: string;
  doorLocked: string;
  archwayOpen: string;
}

function buildObliqueTileSet(seedBase: number, palette: ObliquePalette): ObliqueTileSet {
  return {
    floor: [
      toDataUri(buildSvg(makeFloorGrid(seedBase + 1, palette, false), ART_GRID_W, ART_GRID_H_FLOOR)),
      toDataUri(buildSvg(makeFloorGrid(seedBase + 2, palette, false), ART_GRID_W, ART_GRID_H_FLOOR)),
    ],
    floorCracked: toDataUri(buildSvg(makeFloorGrid(seedBase + 3, palette, true), ART_GRID_W, ART_GRID_H_FLOOR)),
    stairs: toDataUri(buildSvg(makeStairs(seedBase + 100, palette), ART_GRID_W, ART_GRID_H_FLOOR)),
    wallStraight: [
      toDataUri(buildSvg(makeWallStraight(seedBase + 201, palette), ART_GRID_W, ART_GRID_H_TALL)),
      toDataUri(buildSvg(makeWallStraight(seedBase + 202, palette), ART_GRID_W, ART_GRID_H_TALL)),
    ],
    wallSide: [
      toDataUri(buildSvg(makeWallSide(seedBase + 211, palette), ART_GRID_W, ART_GRID_H_TALL)),
      toDataUri(buildSvg(makeWallSide(seedBase + 212, palette), ART_GRID_W, ART_GRID_H_TALL)),
    ],
    wallDamaged: toDataUri(buildSvg(makeWallDamaged(seedBase + 203, palette), ART_GRID_W, ART_GRID_H_TALL)),
    wallCorner: toDataUri(buildSvg(makeWallCorner(seedBase + 301, palette, false), ART_GRID_W, ART_GRID_H_TALL)),
    wallCornerMirrored: toDataUri(buildSvg(makeWallCorner(seedBase + 301, palette, true), ART_GRID_W, ART_GRID_H_TALL)),
    wallTJunction: toDataUri(buildSvg(makeWallTJunction(seedBase + 401, palette), ART_GRID_W, ART_GRID_H_TALL)),
    wallEndcap: toDataUri(buildSvg(makeWallEndcap(seedBase + 501, palette), ART_GRID_W, ART_GRID_H_TALL)),
    doorClosed: toDataUri(buildSvg(makeDoor(seedBase + 601, palette, false), ART_GRID_W, ART_GRID_H_TALL)),
    doorLocked: toDataUri(buildSvg(makeDoor(seedBase + 602, palette, true), ART_GRID_W, ART_GRID_H_TALL)),
    archwayOpen: toDataUri(buildSvg(makeArchwayOpen(seedBase + 701, palette), ART_GRID_W, ART_GRID_H_TALL)),
  };
}

export const OBLIQUE_TILE_SETS: ObliqueTileSet[] = [
  ...BRICK_PALETTES.map((palette, tier) => buildObliqueTileSet(7000 + tier * 100, palette)),
  buildGothicTileSet(7500, GOTHIC_PALETTE),
];

if (OBLIQUE_TILE_SETS.length !== TIER_COUNT) {
  throw new Error('OBLIQUE_TILE_SETS must have one entry per depth tier');
}

function hash(x: number, y: number): number {
  return Math.abs((x * 374761393 + y * 668265263) ^ (x * 2246822519));
}

export function floorTexture(tier: number, x: number, y: number): string {
  const set = OBLIQUE_TILE_SETS[tier];
  return set.floor[hash(x, y) % set.floor.length];
}

export function stairsTexture(tier: number): string {
  return OBLIQUE_TILE_SETS[tier].stairs;
}

// Simplified autotile: distinguishes "straight" (horizontal boundary),
// "side" (vertical/corridor boundary), and "adjacent-pair corner" — see
// file header re: full rotation/T-junction not being wired live.
// floorN/S/E/W = whether that neighboring tile is floor.
export function wallTexture(
  tier: number,
  x: number,
  y: number,
  floorN: boolean,
  floorS: boolean,
  floorE: boolean,
  floorW: boolean,
): string {
  const set = OBLIQUE_TILE_SETS[tier];
  const isCornerNE = (floorN && floorE) || (floorS && floorE);
  const isCornerNW = (floorN && floorW) || (floorS && floorW);
  if (isCornerNE && !isCornerNW) return set.wallCorner;
  if (isCornerNW && !isCornerNE) return set.wallCornerMirrored;

  // Floor only to the side (not above/below) — this is a corridor's side
  // wall, not a room's top/bottom boundary — gets the narrower side-facing
  // strip so the map keeps a visible cue for which way it runs.
  const horizontalOpen = floorN || floorS;
  const verticalOpen = floorE || floorW;
  if (verticalOpen && !horizontalOpen) {
    return set.wallSide[hash(x, y) % set.wallSide.length];
  }
  return set.wallStraight[hash(x, y) % set.wallStraight.length];
}
