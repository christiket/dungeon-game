// Procedurally-drawn knight sprite: the same technique as tileArt.ts (a
// small pixel grid rendered as <rect> elements into an inline SVG, encoded
// as a data URI) applied to a multi-frame horizontal strip instead of a
// single tile. Every strip is built once at module load into a frozen
// lookup — knightStrip()/knightFacing() are pure map reads, never
// re-encoded at render time.
//
// Art is only generated for 'down', 'up', and 'left'. 'right' is derived by
// mirroring 'left' at render time (see KnightSprite.tsx) — this halves the
// art surface and is why every pose here treats the sword/shield sides as
// fixed local-space choices rather than facing-aware.

import { TILE_PX } from './tileArt';
import type { Facing, PlayerAction } from '../types';

export type { Facing };
// Re-exported under the name this module's own API uses throughout.
export type PlayerState = PlayerAction;

export const KNIGHT_FRAMES: Record<PlayerState, number> = { idle: 2, walk: 4, attack: 4, dead: 5 };

// Internal pixel-grid resolution: finer than tileArt's 8x8 (a character
// needs more shape fidelity than a floor speckle), but still a small
// integer grid rendered with crisp edges — chunky, not smooth. 20x20 gives
// enough room to fit a helmet grille, pauldrons, a shield, and a sword
// distinctly instead of just a silhouette blob.
const GRID_H = 20;
const PIXEL = TILE_PX / GRID_H; // constant art-pixel size (real px) across every state
const BODY_ANCHOR_X = 10; // fixed local-space center column, same for every state

// Attack frames get a wider canvas than a tile so the sword can extend past
// the tile edge without bleeding into the neighboring frame's art in the
// same strip. This is the standard fix for "the animation overflows its
// cell" in a horizontal sprite sheet — widen that frame's own slot — rather
// than widening the CSS clip window, which would just peek into whatever's
// drawn in the adjacent frame's slot.
const GRID_W: Record<PlayerState, number> = {
  idle: GRID_H,
  walk: GRID_H,
  attack: Math.round(GRID_H * 1.5),
  dead: GRID_H,
};

export const KNIGHT_FRAME_PX: Record<PlayerState, number> = {
  idle: GRID_W.idle * PIXEL,
  walk: GRID_W.walk * PIXEL,
  attack: GRID_W.attack * PIXEL,
  dead: GRID_W.dead * PIXEL,
};

export type Cell = string | null;
export type Grid = Cell[][];

function emptyGrid(w: number, h: number): Grid {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => null as Cell));
}

function fillRect(grid: Grid, x: number, y: number, w: number, h: number, color: string) {
  const gh = grid.length;
  const gw = grid[0].length;
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      if (row >= 0 && row < gh && col >= 0 && col < gw) grid[row][col] = color;
    }
  }
}

// Dilates a 1px outline around whatever silhouette has already been drawn —
// applied once per finished frame instead of authored by hand per pose.
// Without it the knight disappears into unlit tiles.
export function addOutline(grid: Grid, outlineColor: string) {
  const h = grid.length;
  const w = grid[0].length;
  const additions: Array<[number, number]> = [];
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      if (grid[row][col]) continue;
      const touchesFilled = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1],
      ].some(([r, c]) => r >= 0 && r < h && c >= 0 && c < w && grid[r][c]);
      if (touchesFilled) additions.push([row, col]);
    }
  }
  for (const [row, col] of additions) grid[row][col] = outlineColor;
}

export function buildStripSvg(frames: Grid[], frameW: number, frameH: number): string {
  let rects = '';
  frames.forEach((grid, frameIndex) => {
    const originX = frameIndex * frameW * PIXEL;
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const color = grid[row][col];
        if (!color) continue;
        rects += `<rect x="${originX + col * PIXEL}" y="${row * PIXEL}" width="${PIXEL}" height="${PIXEL}" fill="${color}"/>`;
      }
    }
  });
  const totalW = frameW * PIXEL * frames.length;
  const totalH = frameH * PIXEL;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" shape-rendering="crispEdges">${rects}</svg>`;
}

export function toDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// --- Palette -------------------------------------------------------------
// Chibi armored knight, matching a reference sheet: steel helmet + a red
// plume, a portcullis-style visor grille, a red tabard, a gold belt, a
// round shield, and a sword — not just a silhouette blob.

const STEEL_HILITE = '#8a8a9a';
const STEEL_BASE = '#6a6a7a';
const STEEL_SHADOW = '#4a4a5a';
const VISOR_SLIT = '#2a2a30';
const RED_PLUME = '#a83232';
const RED_TABARD = '#8a2a2a';
const GOLD_BELT = '#c8a432';
const SHIELD_RIM = '#a07840';
const SHIELD_FACE = '#c09860';
const SWORD_BLADE = '#d8d8e0';
const SWORD_HILT = '#6a4a30';
const LEG_COLOR = '#3a3a4a';
const GROUND_SHADOW = 'rgba(0,0,0,0.35)';
const WARM_RIM = '#e8a24a';
const OUTLINE = '#0c0d12';

// --- Pose-based part placement --------------------------------------------
// One small parametric drawing function instead of hand-authored literal
// grids per frame, matching how tileArt.ts builds tiles from a handful of
// composable helpers rather than static arrays.

interface Pose {
  facing: 'down' | 'up' | 'left';
  headDY: number;
  headDX: number;
  torsoDY: number;
  frontLeg: 'L' | 'R' | 'none';
  legSpread: number;
  shieldDX: number;
  swordExtend: number;
  swordRaise: number;
  collapse: number; // 0 standing .. 4 fully sprawled (dead sequence only)
  tilt: number;
}

const REST_POSE: Omit<Pose, 'facing'> = {
  headDY: 0,
  headDX: 0,
  torsoDY: 0,
  frontLeg: 'none',
  legSpread: 0,
  shieldDX: 0,
  swordExtend: 0,
  swordRaise: 0,
  collapse: 0,
  tilt: 0,
};

// Helmet dome, as a stack of rows of increasing-then-decreasing width —
// [xOffsetFromCenter, width] per row, cheaper than authoring per-pixel
// curves and easy to re-tune.
const DOME_ROWS: Array<[number, number]> = [
  [-3, 6],
  [-5, 10],
  [-6, 12],
  [-7, 14],
  [-7, 14], // visor band row (drawn over, below)
  [-7, 14],
  [-6, 12],
  [-5, 10],
  [-5, 10],
];

// Chibi armored knight: a wide rounded dome helmet with a red plume and a
// visor grille, a squat armored torso with a red tabard and gold belt, a
// round shield (screen-right) and sword (screen-left), and short legs.
// 'down' shows the front grille; 'up' shows a plain helmet back with a
// larger plume and a full cape instead of a tabard stripe; 'left' shows the
// helmet in profile (a plain dark visor band) with the sword drawn as a
// horizontal blade extending outward instead of hanging at the side.
function drawFrame(width: number, pose: Pose): Grid {
  const grid = emptyGrid(width, GRID_H);
  const cx = BODY_ANCHOR_X;
  const dropY = Math.min(pose.collapse, 3);
  const shear = pose.tilt;

  if (pose.collapse < 4) {
    const hx = cx + shear;
    const headY = 1 + pose.headDY + dropY;
    const bodyY = 10 + pose.torsoDY + dropY;
    const isBack = pose.facing === 'up';
    const isProfile = pose.facing === 'left';

    // Plume — bigger when seen from behind.
    if (isBack) {
      fillRect(grid, hx - 1, headY - 3, 3, 3, RED_PLUME);
    } else {
      fillRect(grid, hx - 1, headY - 2, 2, 2, RED_PLUME);
    }

    // Helmet dome.
    DOME_ROWS.forEach(([xOff, w], i) => {
      fillRect(grid, hx + xOff, headY + i, w, 1, STEEL_BASE);
    });
    fillRect(grid, hx - 6, headY + 1, 4, 3, STEEL_HILITE); // top-left rim highlight

    // Visor: a full grille facing the viewer, a plain dark band in
    // profile, nothing (solid dome) from behind.
    if (!isBack) {
      if (isProfile) {
        fillRect(grid, hx - 7, headY + 4, 14, 3, VISOR_SLIT);
      } else {
        fillRect(grid, hx - 5, headY + 4, 10, 3, VISOR_SLIT);
        [hx - 3, hx, hx + 3].forEach((barX) => fillRect(grid, barX, headY + 4, 1, 3, OUTLINE));
      }
    }

    // Body: pauldrons wider than the torso, a chest highlight split by a
    // red tabard stripe (a full cape when seen from behind), a gold belt.
    fillRect(grid, hx - 6, bodyY, 12, 1, STEEL_SHADOW);
    fillRect(grid, hx - 5, bodyY + 1, 10, 4, STEEL_BASE);
    fillRect(grid, hx - 1, bodyY + 1, 2, 4, STEEL_HILITE);
    if (isBack) {
      fillRect(grid, hx - 4, bodyY + 1, 8, 4, RED_TABARD);
    } else {
      fillRect(grid, hx, bodyY + 1, 1, 4, RED_TABARD);
    }
    fillRect(grid, hx - 5, bodyY + 5, 10, 1, GOLD_BELT);

    // Shield, screen-right; sword, screen-left. Same sides for every base
    // facing — turning 180° (front/back) doesn't swap which hand holds
    // which, and 'left' matches the reference sheet's "side left" panel
    // directly (its mirror, 'right', naturally ends up sword-right).
    const shieldX = hx + 5 + Math.round(pose.shieldDX);
    fillRect(grid, shieldX + 1, bodyY + 1, 3, 1, SHIELD_RIM);
    fillRect(grid, shieldX, bodyY + 2, 5, 3, SHIELD_RIM);
    fillRect(grid, shieldX + 1, bodyY + 2, 3, 3, SHIELD_FACE);
    fillRect(grid, shieldX + 1, bodyY + 5, 3, 1, SHIELD_RIM);

    if (isProfile) {
      const swordLen = 7 + pose.swordExtend;
      const swordRow = bodyY + 2 - Math.round(pose.swordRaise);
      fillRect(grid, hx - 8 - pose.swordExtend, swordRow, swordLen, 1, SWORD_BLADE);
      fillRect(grid, hx - 2, swordRow, 2, 1, SWORD_HILT);
    } else {
      const swordLen = 5 + pose.swordExtend;
      const swordX = hx - 8;
      const swordY = bodyY - Math.round(pose.swordRaise);
      fillRect(grid, swordX, swordY, 1, swordLen, SWORD_BLADE);
      fillRect(grid, swordX - 1, swordY + swordLen, 2, 1, SWORD_HILT);
    }

    // Legs: short stubby blocks with a soft ground shadow beneath.
    if (pose.collapse === 0) {
      const legY = bodyY + 6;
      const stepL = pose.frontLeg === 'L' ? -1 : pose.frontLeg === 'R' ? 1 : 0;
      const stepR = pose.frontLeg === 'R' ? -1 : pose.frontLeg === 'L' ? 1 : 0;
      fillRect(grid, hx - 5 + stepL, legY, 4, 3, LEG_COLOR);
      fillRect(grid, hx + 1 + stepR, legY, 4, 3, LEG_COLOR);
      fillRect(grid, hx - 6, legY + 3, 12, 1, GROUND_SHADOW);
    }
  } else {
    // settled: a low, wide sprawled mound with the shield fallen beside it
    fillRect(grid, cx - 8 + shear, 15, 16, 3, STEEL_SHADOW);
    fillRect(grid, cx - 4 + shear, 13, 8, 3, STEEL_BASE);
    fillRect(grid, cx + 4 + shear, 14, 5, 4, SHIELD_RIM);
    fillRect(grid, cx - 9 + shear, 16, 2, 1, LEG_COLOR);
  }

  // Warm rim accent on a fixed screen-edge so the sprite reads as lit by
  // the scene rather than pasted on top of it.
  for (let row = 0; row < GRID_H; row++) {
    const edge = width - 1;
    if (grid[row][edge]) grid[row][edge] = WARM_RIM;
  }

  addOutline(grid, OUTLINE);
  return grid;
}

function pose(facing: Pose['facing'], overrides: Partial<Pose>): Pose {
  return { facing, ...REST_POSE, ...overrides };
}

function idlePoses(facing: Pose['facing']): Pose[] {
  return [pose(facing, {}), pose(facing, { headDY: -1, torsoDY: -1 })];
}

function walkPoses(facing: Pose['facing']): Pose[] {
  return [
    pose(facing, { frontLeg: 'L', legSpread: 2 }),
    pose(facing, { torsoDY: -1, shieldDX: 1 }),
    pose(facing, { frontLeg: 'R', legSpread: 2 }),
    pose(facing, { torsoDY: -1, shieldDX: -1 }),
  ];
}

function attackPoses(facing: Pose['facing']): Pose[] {
  // swordExtend magnitudes are smaller than they were on the old thin
  // silhouette — the sword now has real width/a hilt, so less extension
  // reads just as clearly as a thrust without risking clipping the grid.
  return [
    pose(facing, { swordRaise: 2, torsoDY: 1, shieldDX: -1 }), // wind-up
    pose(facing, { swordExtend: 3, torsoDY: -1, shieldDX: 1 }), // thrust
    pose(facing, { swordExtend: 1, swordRaise: -1 }), // follow-through
    pose(facing, {}), // recover
  ];
}

function deadPoses(facing: Pose['facing']): Pose[] {
  // tilt is capped at 2 — the wide chibi helmet (12 cols on a 16-wide grid)
  // has less horizontal headroom to shear before clipping the grid edge
  // than the old narrow silhouette did.
  return [
    pose(facing, { collapse: 0, tilt: 1, torsoDY: 1 }), // stagger
    pose(facing, { collapse: 1, tilt: 2, torsoDY: 2 }), // knee
    pose(facing, { collapse: 2, tilt: 2 }), // fall
    pose(facing, { collapse: 3, tilt: 2 }), // sprawl
    pose(facing, { collapse: 4 }), // settled — held indefinitely
  ];
}

const POSE_BUILDERS: Record<PlayerState, (facing: Pose['facing']) => Pose[]> = {
  idle: idlePoses,
  walk: walkPoses,
  attack: attackPoses,
  dead: deadPoses,
};

const BASE_FACINGS: Array<'down' | 'up' | 'left'> = ['down', 'up', 'left'];

function buildAllStrips(): Record<PlayerState, Record<'down' | 'up' | 'left', string>> {
  const result = {} as Record<PlayerState, Record<'down' | 'up' | 'left', string>>;
  for (const state of Object.keys(KNIGHT_FRAMES) as PlayerState[]) {
    const frameW = GRID_W[state];
    const perFacing = {} as Record<'down' | 'up' | 'left', string>;
    for (const facing of BASE_FACINGS) {
      const poses = POSE_BUILDERS[state](facing);
      const frames = poses.map((p) => drawFrame(frameW, p));
      perFacing[facing] = toDataUri(buildStripSvg(frames, frameW, GRID_H));
    }
    result[state] = perFacing;
  }
  return result;
}

const STRIPS = buildAllStrips();

export function knightStrip(state: PlayerState, facing: 'down' | 'up' | 'left'): string {
  return STRIPS[state][facing];
}

export interface KnightFacingResult {
  uri: string;
  mirrored: boolean;
}

export function knightFacing(state: PlayerState, facing: Facing): KnightFacingResult {
  if (facing === 'right') return { uri: STRIPS[state].left, mirrored: true };
  return { uri: STRIPS[state][facing], mirrored: false };
}
