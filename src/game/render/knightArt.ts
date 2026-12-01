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
// Chibi plate knight: an oversized, sphere-shaded steel helm with visor slits
// and a curling red plume, a flowing red cape, a silver breastplate with a
// red belt band, a kite shield and a short sword. Steel uses a 5-step ramp lit
// from the top-left so the armour reads as polished metal, not flat grey.

const STEEL = ['#f4f7fb', '#c9d2dc', '#9aa6b4', '#6c7786', '#454d5a'];
const VISOR = '#161a22';
const PLUME = '#c8342c';
const PLUME_DARK = '#7e1a1a';
const PLUME_LIGHT = '#f0705a';
const CAPE = '#a8221e';
const CAPE_DARK = '#6a1212';
const CAPE_LIGHT = '#d4463c';
const BELT = '#c42a2a';
const BELT_DARK = '#7e1616';
const BUCKLE = '#e2bc4a';
const SWORD_BLADE = '#e8edf4';
const SWORD_EDGE = '#9aa4b2';
const SWORD_GUARD = '#d4ae3a';
const SWORD_HILT = '#6a4a30';
const BOOT = '#2a2f38';
const GROUND_SHADOW = 'rgba(0,0,0,0.35)';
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
  capeFlutter: number; // -1..1, swings the cape hem while moving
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
  capeFlutter: 0,
};

function put(grid: Grid, x: number, y: number, color: string) {
  if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) grid[y][x] = color;
}

// Sphere shading: light from the top-left-front. Returns a steel ramp index
// (0 = specular highlight … 4 = deep shadow) for a point on an ellipse,
// given its normalised offset from the centre.
function sphereTone(nx: number, ny: number): number {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const d = nx * -0.52 + ny * -0.6 + nz * 0.6;
  if (d > 0.9) return 0;
  if (d > 0.62) return 1;
  if (d > 0.3) return 2;
  if (d > 0.02) return 3;
  return 4;
}

// Fills an ellipse centred on (cx, cy) with sphere-shaded steel.
function steelEllipse(grid: Grid, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      put(grid, x, y, STEEL[sphereTone(nx, ny)]);
    }
  }
}

// A box of steel shaded like a slightly rounded plate: lit left/top edge,
// shadowed right/bottom edge, a bright stripe a third of the way in.
function steelBox(grid: Grid, x0: number, y0: number, w: number, h: number) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const fx = (x - x0 + 0.5) / w;
      let tone = 2;
      if (fx < 0.2) tone = 1;
      if (fx > 0.3 && fx < 0.45) tone = 1;
      if (fx > 0.78) tone = 3;
      if (y === y0 + h - 1) tone = Math.min(4, tone + 1);
      put(grid, x, y, STEEL[tone]);
    }
  }
}

// Cape as horizontal spans [y, x, width] per row. Folds are vertical
// drapes on fixed columns (every 3rd column from the cape's own anchor), so
// they line up row to row instead of forming a checkerboard; the leading
// edge catches the light.
function capeRows(grid: Grid, rows: Array<[number, number, number]>) {
  const anchor = Math.min(...rows.map(([, x]) => x));
  for (const [y, x0, w] of rows) {
    for (let x = x0; x < x0 + w; x++) {
      const fold = (x - anchor) % 3;
      const color = x === x0 ? CAPE_LIGHT : x === x0 + w - 1 ? CAPE_DARK : fold === 2 ? CAPE_DARK : CAPE;
      put(grid, x, y, color);
    }
  }
}

function drawPlume(grid: Grid, hx: number, topY: number, facing: Pose['facing']) {
  // A tall horsehair crest that curls back over the helm. topY is two rows
  // above the helm's top edge; the plume's root overlaps the crown.
  if (facing === 'left') {
    const px: Array<[number, number, string]> = [
      [hx - 1, topY + 2, PLUME],
      [hx, topY + 2, PLUME],
      [hx - 1, topY + 1, PLUME_LIGHT],
      [hx, topY + 1, PLUME],
      [hx + 1, topY + 1, PLUME],
      [hx, topY, PLUME_LIGHT],
      [hx + 1, topY, PLUME],
      [hx + 2, topY, PLUME_DARK],
      [hx + 2, topY + 1, PLUME_DARK],
      [hx + 3, topY + 1, PLUME_DARK],
      [hx + 3, topY + 2, PLUME_DARK],
    ];
    for (const [x, y, c] of px) put(grid, x, y, c);
    return;
  }
  const px: Array<[number, number, string]> = [
    [hx - 1, topY + 2, PLUME_LIGHT],
    [hx, topY + 2, PLUME],
    [hx - 1, topY + 1, PLUME_LIGHT],
    [hx, topY + 1, PLUME],
    [hx, topY, PLUME],
    [hx + 1, topY, PLUME_DARK],
    [hx + 1, topY + 1, PLUME_DARK],
  ];
  if (facing === 'up') px.push([hx - 2, topY + 2, PLUME], [hx - 1, topY, PLUME_LIGHT], [hx + 1, topY + 2, PLUME_DARK]);
  for (const [x, y, c] of px) put(grid, x, y, c);
}

function drawKiteShield(grid: Grid, x0: number, y0: number) {
  // 5 wide, 7 tall, pointed at the bottom. Rim + shaded face + centre rib.
  const rows: Array<[number, number]> = [
    [0, 5],
    [0, 5],
    [0, 5],
    [0, 5],
    [1, 3],
    [1, 3],
    [2, 1],
  ];
  rows.forEach(([dx, w], i) => {
    for (let x = x0 + dx; x < x0 + dx + w; x++) {
      const edge = x === x0 + dx || x === x0 + dx + w - 1 || i === 0;
      let color = edge ? STEEL[3] : STEEL[1];
      if (!edge && x === x0 + 2) color = STEEL[0];
      if (!edge && x > x0 + 2) color = STEEL[2];
      put(grid, x, y0 + i, color);
    }
  });
  put(grid, x0 + 2, y0 + 2, BELT); // red boss
}

function drawSword(grid: Grid, pose: Pose, hx: number, bodyY: number, isProfile: boolean) {
  if (isProfile) {
    const len = 7 + pose.swordExtend;
    const row = bodyY + 2 - Math.round(pose.swordRaise);
    for (let i = 0; i < len; i++) put(grid, hx - 8 - pose.swordExtend + i, row, i === 0 ? SWORD_EDGE : SWORD_BLADE);
    put(grid, hx - 2, row - 1, SWORD_GUARD);
    put(grid, hx - 2, row + 1, SWORD_GUARD);
    put(grid, hx - 1, row, SWORD_HILT);
    put(grid, hx, row, SWORD_HILT);
    return;
  }
  const len = 5 + pose.swordExtend;
  const x = hx - 8;
  const top = bodyY - 2 - Math.round(pose.swordRaise);
  for (let i = 0; i < len; i++) put(grid, x, top + i, i === 0 ? SWORD_EDGE : SWORD_BLADE);
  put(grid, x - 1, top + len, SWORD_GUARD);
  put(grid, x, top + len, SWORD_GUARD);
  put(grid, x + 1, top + len, SWORD_GUARD);
  put(grid, x, top + len + 1, SWORD_HILT);
}

function drawLegs(grid: Grid, pose: Pose, hx: number, legY: number, isProfile: boolean) {
  const liftL = pose.frontLeg === 'L' ? 1 : 0;
  const liftR = pose.frontLeg === 'R' ? 1 : 0;
  if (isProfile) {
    // Stride: front/back legs swing apart along x.
    const swing = pose.frontLeg === 'none' ? 0 : 1;
    const front = hx - 3 - swing;
    const back = hx + swing;
    for (const [x, lift] of [
      [back, liftR],
      [front, liftL],
    ] as const) {
      put(grid, x, legY - lift, STEEL[2]);
      put(grid, x + 1, legY - lift, STEEL[3]);
      put(grid, x, legY + 1 - lift, STEEL[3]);
      put(grid, x + 1, legY + 1 - lift, STEEL[3]);
      put(grid, x - 1, legY + 2 - lift, BOOT);
      put(grid, x, legY + 2 - lift, BOOT);
      put(grid, x + 1, legY + 2 - lift, BOOT);
    }
  } else {
    for (const [x, lift] of [
      [hx - 3, liftL],
      [hx + 1, liftR],
    ] as const) {
      put(grid, x, legY - lift, STEEL[1]);
      put(grid, x + 1, legY - lift, STEEL[3]);
      put(grid, x, legY + 1 - lift, STEEL[2]);
      put(grid, x + 1, legY + 1 - lift, STEEL[3]);
      put(grid, x, legY + 2 - lift, BOOT);
      put(grid, x + 1, legY + 2 - lift, BOOT);
    }
  }
  for (let x = hx - 5; x <= hx + 4; x++) if (!grid[legY + 3]?.[x]) put(grid, x, legY + 3, GROUND_SHADOW);
}

// Front ('down') shows visor slits; back ('up') shows a plain helm and the
// cape covering the body; profile ('left') shows the visor on the leading
// side with the cape streaming behind.
function drawFrame(width: number, pose: Pose): Grid {
  const grid = emptyGrid(width, GRID_H);
  const cx = BODY_ANCHOR_X;
  const dropY = Math.min(pose.collapse, 3);
  const shear = pose.tilt;

  if (pose.collapse < 4) {
    const hx = cx + shear;
    // While collapsing, the head slumps further than the body so the figure
    // folds down instead of sinking off the bottom of the frame.
    const headY = 2 + pose.headDY + dropY; // helm occupies headY .. headY+8
    const bodyY = 11 + Math.min(pose.torsoDY + dropY, 2);
    const isBack = pose.facing === 'up';
    const isProfile = pose.facing === 'left';
    const flutter = Math.round(pose.capeFlutter);

    // 1) Cape (behind everything else).
    if (isProfile) {
      capeRows(grid, [
        [bodyY, hx + 1, 3],
        [bodyY + 1, hx + 1, 4],
        [bodyY + 2, hx + 2, 4 + Math.max(0, flutter)],
        [bodyY + 3, hx + 2, 5 + flutter],
        [bodyY + 4, hx + 3, 4 + flutter],
        [bodyY + 5, hx + 4, 3 + flutter],
        [bodyY + 6, hx + 5, 2 + Math.max(0, flutter)],
      ]);
    } else if (!isBack) {
      // Hangs from the shoulders and flares out past the body, showing
      // behind the legs at the hem.
      capeRows(grid, [
        [bodyY + 1, hx - 6, 12],
        [bodyY + 2, hx - 7, 14],
        [bodyY + 3, hx - 7 + Math.min(0, flutter), 14 + Math.abs(flutter)],
        [bodyY + 4, hx - 8 + Math.min(0, flutter), 16 + Math.abs(flutter)],
        [bodyY + 5, hx - 8, 16],
        [bodyY + 6, hx - 7, 14],
      ]);
    }

    // 2) Shield on the off-hand side, behind the body from the back.
    if (!isProfile && isBack) drawKiteShield(grid, hx + 3 + Math.round(pose.shieldDX), bodyY);

    // 3) Body.
    if (isProfile) {
      steelBox(grid, hx - 4, bodyY, 6, 3);
      for (let x = hx - 4; x < hx + 2; x++) put(grid, x, bodyY + 3, x === hx - 2 ? BUCKLE : BELT);
      steelBox(grid, hx - 4, bodyY + 4, 6, 1);
    } else {
      steelBox(grid, hx - 6, bodyY, 12, 1); // pauldrons
      steelBox(grid, hx - 4, bodyY + 1, 8, 2); // breastplate
      for (let x = hx - 4; x < hx + 4; x++) put(grid, x, bodyY + 3, BELT);
      for (let x = hx - 4; x < hx + 4; x++) put(grid, x, bodyY + 4, x === hx - 4 || x === hx + 3 ? BELT_DARK : STEEL[3]);
      if (!isBack) put(grid, hx - 1, bodyY + 3, BUCKLE);
    }
    if (isBack) {
      // Cape drapes over the back from the shoulders down.
      capeRows(grid, [
        [bodyY, hx - 5, 10],
        [bodyY + 1, hx - 5, 10],
        [bodyY + 2, hx - 6, 12],
        [bodyY + 3, hx - 6, 12],
        [bodyY + 4, hx - 7 + Math.min(0, flutter), 14 + Math.abs(flutter)],
        [bodyY + 5, hx - 7, 14],
        [bodyY + 6, hx - 6, 12],
      ]);
    }

    // 4) Legs.
    if (pose.collapse === 0) drawLegs(grid, pose, hx, bodyY + 5, isProfile);

    // 5) Sword (main hand) and, from the front, the shield (off hand).
    drawSword(grid, pose, hx, bodyY, isProfile);
    if (!isProfile && !isBack) drawKiteShield(grid, hx + 3 + Math.round(pose.shieldDX), bodyY);

    // 6) Helm — drawn last so the big chibi head sits in front.
    const helmCX = hx + (isProfile ? -0.5 : 0) + pose.headDX;
    steelEllipse(grid, helmCX, headY + 4.5, 7, 4.6);
    if (isBack) {
      for (let y = headY + 1; y < headY + 8; y++) put(grid, hx - 1, y, STEEL[1]); // crest ridge
    } else if (isProfile) {
      for (let x = hx - 7; x < hx - 1; x++) put(grid, x, headY + 4, VISOR);
      for (let x = hx - 6; x < hx - 2; x++) put(grid, x, headY + 6, VISOR);
      for (let y = headY + 2; y < headY + 8; y++) put(grid, hx, y, STEEL[3]); // faceplate seam
    } else {
      for (let x = hx - 5; x < hx + 5; x++) if (x !== hx - 1) put(grid, x, headY + 4, VISOR);
      for (let x = hx - 4; x < hx + 4; x++) if (x !== hx - 1) put(grid, x, headY + 6, VISOR);
      for (let y = headY + 1; y < headY + 8; y++) {
        if (grid[y]?.[hx - 1] && grid[y][hx - 1] !== VISOR) put(grid, hx - 1, y, STEEL[1]); // centre ridge
      }
    }
    drawPlume(grid, hx, headY - 2, pose.facing);
  } else {
    // Settled: lying face-down on the spread cape, helm to the right,
    // sword dropped beside — held indefinitely.
    capeRows(grid, [
      [14, cx - 8, 10],
      [15, cx - 9, 12],
      [16, cx - 9, 13],
      [17, cx - 8, 11],
    ]);
    steelBox(grid, cx - 6, 14, 7, 3);
    for (let y = 14; y < 17; y++) put(grid, cx - 3, y, BELT);
    for (const y of [15, 16]) {
      put(grid, cx - 9, y, STEEL[2]);
      put(grid, cx - 8, y, STEEL[3]);
      put(grid, cx - 10, y, BOOT);
    }
    steelEllipse(grid, cx + 4, 14.5, 4.5, 3.8);
    for (let y = 13; y < 17; y++) put(grid, cx + 6, y, VISOR);
    put(grid, cx + 8, 12, PLUME);
    put(grid, cx + 9, 13, PLUME_DARK);
    for (let x = cx - 5; x < cx + 2; x++) put(grid, x, 18, x === cx + 1 ? SWORD_HILT : SWORD_BLADE);
  }

  addOutline(grid, OUTLINE);
  return grid;
}

function pose(facing: Pose['facing'], overrides: Partial<Pose>): Pose {
  return { facing, ...REST_POSE, ...overrides };
}

function idlePoses(facing: Pose['facing']): Pose[] {
  return [pose(facing, {}), pose(facing, { headDY: -1, torsoDY: -1, capeFlutter: 0 })];
}

function walkPoses(facing: Pose['facing']): Pose[] {
  return [
    pose(facing, { frontLeg: 'L', legSpread: 2, capeFlutter: 1 }),
    pose(facing, { torsoDY: -1, shieldDX: 1, capeFlutter: 0 }),
    pose(facing, { frontLeg: 'R', legSpread: 2, capeFlutter: -1 }),
    pose(facing, { torsoDY: -1, shieldDX: -1, capeFlutter: 0 }),
  ];
}

function attackPoses(facing: Pose['facing']): Pose[] {
  // swordExtend magnitudes are smaller than they were on the old thin
  // silhouette — the sword now has real width/a hilt, so less extension
  // reads just as clearly as a thrust without risking clipping the grid.
  return [
    pose(facing, { swordRaise: 2, torsoDY: 1, shieldDX: -1 }), // wind-up
    pose(facing, { swordExtend: 3, torsoDY: -1, shieldDX: 1, capeFlutter: 1 }), // thrust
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
