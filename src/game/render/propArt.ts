// Pixel art for room set dressing (see dungeon/props.ts). Same pipeline and
// pixel size as the knight and monsters — ASCII colour maps → <rect> SVG →
// data URI, with the shared auto-outline — so props sit in the same art set.
//
// Tall props (statues, pillars, the shrine) are taller than a tile and stand
// on the bottom of their tile, overflowing upward like the walls do.

import { Rng } from '../rng';
import { addOutline, buildStripSvg, toDataUri, type Grid } from './knightArt';
import { TILE_PX } from './tileArt';
import type { PropKind } from '../types';

// Art pixels per tile, and screen px per art pixel (matches knightArt).
const GRID = 20;
export const ART_PX = TILE_PX / GRID;
const OUTLINE = '#0c0d12';

type Palette = Record<string, string>;

export interface PropSprite {
  uri: string;
  frames: number;
  // One frame, in screen px.
  width: number;
  height: number;
  // How far the art's base sits above the tile's bottom edge, in screen px.
  lift: number;
}

function gridFrom(rows: string[], palette: Palette): Grid {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((row) =>
    Array.from({ length: w }, (_, c) => {
      const ch = row[c] ?? '.';
      if (ch === '.') return null;
      const color = palette[ch];
      if (!color) throw new Error(`propArt: no palette entry for '${ch}'`);
      return color;
    }),
  );
}

function blank(w: number, h: number): Grid {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => null));
}

// Pastes `src` into `dst` at (x, y), skipping transparent pixels.
function stamp(dst: Grid, src: Grid, x: number, y: number) {
  src.forEach((row, r) =>
    row.forEach((color, c) => {
      if (color && dst[y + r] && x + c >= 0 && x + c < dst[0].length) dst[y + r][x + c] = color;
    }),
  );
}

function sprite(frames: Grid[], { outline = true, lift = 0 } = {}): PropSprite {
  if (outline) frames.forEach((f) => addOutline(f, OUTLINE));
  const w = frames[0][0].length;
  const h = frames[0].length;
  return {
    uri: toDataUri(buildStripSvg(frames, w, h)),
    frames: frames.length,
    width: w * ART_PX,
    height: h * ART_PX,
    lift: lift * ART_PX,
  };
}

function mirror(grid: Grid): Grid {
  return grid.map((row) => [...row].reverse());
}

// --- Stone ----------------------------------------------------------------

// Statue stone: a touch lighter and cooler than the Outer Halls masonry so
// carved pieces read against the floor.
const STONE: Palette = {
  H: '#e2ded2',
  S: '#bdb8aa',
  s: '#96917f',
  d: '#6f6a5c',
  D: '#4c483e',
  E: '#2a2722',
  m: '#4f6a32',
  M: '#7b9a46',
  F: '#e89ab8',
};

// Guardian: a stone knight resting both hands on a sword planted point-down.
const STATUE_ART = [
  '......HSSs......',
  '.....HSSSSs.....',
  '....HSSSSSSd....',
  '....SSSSSSsd....',
  '....SEEEEEEd....',
  '....SSSESSsd....',
  '.....dssssd.....',
  '..HSSSSSSSSSsd..',
  '.HSSSSSSSSSSSsd.',
  '.SSsSSSSSSSSsSd.',
  '.SS.SSSSSSSs.Sd.',
  '.Ss.HHHHHHHs.sd.',
  '.Ss.SSSHSSSs.sd.',
  '.SS.dSSHSSsd.Sd.',
  '..s.SSSHSSSs.d..',
  '....SSsHsSSs....',
  '....SsSHSsSs....',
  '....SSsHsSsd....',
  '....SSSHSSsd....',
  '....SSsHsSsd....',
  '....dSSHSSdd....',
  '....SS.H.Ssd....',
  '....SS.s.Ssd....',
  '...HSSs.sSSsd...',
  '.dsSSSSSSSSSSsd.',
  '.HSSSSSSSSSSSSd.',
  '.SsSSmSSSSSsSSd.',
  '.ssssMmmsssssmd.',
  '.dddmmddddddMmd.',
];

function statue(variant: number): PropSprite {
  const art = gridFrom(STATUE_ART, STONE);
  const frame = blank(18, art.length + 1);
  stamp(frame, art, 1, 0);
  return sprite([variant % 2 ? mirror(frame) : frame], { lift: 1 });
}

// Shrine: a robed figure praying under a golden halo, on a mossy two-step
// plinth with a few flowers. Unused: the halo burns bright; spent: it dims.
const SHRINE_FIGURE = [
  '.........HSSs.........',
  '........HSSSSs........',
  '.......HSSffSsd.......',
  '.......SSffffSd.......',
  '.......SSfEEfsd.......',
  '.......SsffffSd.......',
  '........ssffsd........',
  '......HSSSssSSsd......',
  '.....HSSSSSSSSSsd.....',
  '.....SSSSSHHSSSsd.....',
  '.....SSsSHHHHSsSd.....',
  '.....SSsSSHHSSsSd.....',
  '.....SSsSSSSSSsSd.....',
  '....HSSsSSSSSSssSd....',
  '....SSSsSSSsSSsSsd....',
  '....SSsSSSSsSSSsSd....',
  '....SSsSSSsSSSSssd....',
  '...HSSsSSSSsSSSsSsd...',
  '...SSSsSSSsSSSSsSSd...',
  '...SSsSSSSsSSSSssSd...',
  '..HSSsSSSSsSSSSsSSsd..',
  '..dSSSSSSSSSSSSSSSdd..',
  '.HSSSSSSSSSSSSSSSSSSd.',
  '.SSSFSSSSSSSSSSSSFSsd.',
  '.dsssssssssssssssssdd.',
  'HSSSSSSSSSSSSSSSSSSSSd',
  'SSSSmSSSSSSSSSSSSmSSsd',
  'SsMmmssssFsssssssmMmsd',
  'ddmddddddddddddddmdddd',
];

function shrine(used: boolean): PropSprite {
  const palette = { ...STONE, f: '#d6d0c0' };
  const figure = gridFrom(SHRINE_FIGURE, palette);
  const w = figure[0].length;
  const top = 4;
  const frame = blank(w, figure.length + top + 1);
  // Halo: a ring behind the head.
  const ring = used ? ['#8a7a4a', '#6a5a34'] : ['#ffe27a', '#d8a23a'];
  const cx = 10.5;
  const cy = top + 4;
  for (let y = 0; y < frame.length; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.05);
      if (d > 5.2 && d < 6.6) frame[y][x] = d < 5.9 ? ring[0] : ring[1];
    }
  }
  stamp(frame, figure, 0, top);
  return sprite([frame], { lift: 0 });
}

// --- Fire -------------------------------------------------------------------

const FLAME_FRAMES = [
  ['.....R......', '....ROR..R..', '...ROOR.RR..', '..ROOWORRO..', '..ROWWWOOR..', '.ROOWWWWOR..', '.ROWWWWWOOR.', '.RRWWWWWWRR.'],
  ['......R.....', '..R..ROR....', '..RR.ROOR...', '..ROROWOOR..', '..ROOWWWOR..', '..ROWWWWOOR.', '.ROOWWWWWOR.', '.RRWWWWWWRR.'],
  ['............', '.....RR.....', '....ROR.....', '...ROWOR.R..', '..ROWWWORR..', '..ROWWWWOR..', '.ROOWWWWWOR.', '.RRWWWWWWRR.'],
];

const BRAZIER_BASE = [
  '.IiGGGGGGGGiI.',
  '..IIIIIIIIII..',
  '..iIIIIIIIIi..',
  '....iIIIIi....',
  '.....SSSd.....',
  '.....SsSd.....',
  '.....SsSd.....',
  '....HSSSSd....',
  '...HSSSSSSd...',
  '...dddddddd...',
];

// Blue spirit-fire, as in a shrine.
const SPIRIT_FIRE = { W: '#eafcff', O: '#6fd6f0', R: '#2a7fb0' };

function brazier(): PropSprite {
  const palette = { ...STONE, I: '#4a4a55', i: '#2f2f38', G: '#9ae8ff', ...SPIRIT_FIRE };
  const base = gridFrom(BRAZIER_BASE, palette);
  const frames = FLAME_FRAMES.map((flame) => {
    const frame = blank(16, flame.length + base.length);
    stamp(frame, gridFrom(flame, palette), 2, 0);
    stamp(frame, base, 1, flame.length);
    return frame;
  });
  return sprite(frames, { lift: 1 });
}

// --- Water --------------------------------------------------------------------

function fountain(used: boolean): PropSprite {
  const water = used ? ['#2a4650', '#1f343c', '#3a5a64'] : ['#3fb6c8', '#2a8aa0', '#bff4fa'];
  const frames = [0, 1, 2].map((phase) => {
    const g = blank(20, 22);
    const cx = 9.5;
    // Basin: an oval rim around a pool, seen from a little above.
    for (let y = 9; y < 22; y++) {
      for (let x = 0; x < 20; x++) {
        const nx = (x - cx) / 9.5;
        const rimTop = (y - 13) / 4.2;
        const inOval = nx * nx + rimTop * rimTop <= 1;
        const inPool = ((x - cx) / 7.6) ** 2 + ((y - 13) / 2.9) ** 2 <= 1;
        if (y >= 13 && y < 20 && Math.abs(nx) <= 1) {
          // Basin wall below the rim.
          g[y][x] = x < 3 ? STONE.s : x > 16 ? STONE.d : y > 17 ? STONE.d : STONE.S;
        }
        if (inOval) g[y][x] = y < 12 ? STONE.H : STONE.S;
        if (inPool && !used) g[y][x] = water[0];
        if (inPool && used) g[y][x] = water[1];
      }
    }
    // Ripples drift across the pool.
    for (const [rx, ry] of [
      [5, 12],
      [11, 14],
      [8, 13],
    ]) {
      const x = rx + phase * 2;
      if (g[ry]?.[x] === water[0]) g[ry][x] = water[2];
      if (g[ry]?.[x + 1] === water[0]) g[ry][x + 1] = water[2];
    }
    // Spout column and its falling water.
    for (let y = 3; y < 13; y++) {
      g[y][9] = STONE.H;
      g[y][10] = STONE.s;
    }
    g[2][9] = STONE.S;
    g[2][10] = STONE.d;
    if (!used) {
      const drops = [
        [8, 4 + phase],
        [11, 5 + ((phase + 1) % 3)],
        [7, 7 + phase],
        [12, 8 + ((phase + 2) % 3)],
      ];
      for (const [x, y] of drops) g[y][x] = water[2];
    }
    // Moss creeping up the basin.
    g[19][2] = STONE.m;
    g[18][3] = STONE.M;
    g[19][15] = STONE.m;
    return g;
  });
  return sprite(used ? [frames[0]] : frames, { lift: 0 });
}

// --- Loot -----------------------------------------------------------------------

const WOOD = { B: '#9a6a3a', b: '#5e3a1e', L: '#c08a52', I: '#4a4650', i: '#7a7682', G: '#ffd04a', g: '#b8862a', d: '#1a1210' };

function chest(used: boolean): PropSprite {
  const closed = [
    '..bBBBBBBBBBBb..',
    '.bBLLLLLLLLLLBb.',
    '.iBBBBBBBBBBBBi.',
    '.IIIIIIGGIIIIII.',
    '.bBBBBBGgBBBBBb.',
    '.bBBBBBBBBBBBBb.',
    '.iBBBBBBBBBBBBi.',
    '.IIIIIIIIIIIIII.',
    '.bbbbbbbbbbbbbb.',
  ];
  const open = [
    '.bBBBBBBBBBBBBb.',
    '.bLLLLLLLLLLLLb.',
    '.bbbbbbbbbbbbbb.',
    '.IddddddddddddI.',
    '.IddGdddddgdddI.',
    '.IIIIIIIIIIIIII.',
    '.bBBBBBBBBBBBBb.',
    '.iBBBBBBBBBBBBi.',
    '.IIIIIIIIIIIIII.',
    '.bbbbbbbbbbbbbb.',
  ];
  const art = gridFrom(used ? open : closed, WOOD);
  const frame = blank(18, 16);
  stamp(frame, art, 1, frame.length - art.length - 1);
  return sprite([frame]);
}

function urn(variant: number): PropSprite {
  const palette = { C: '#b0623e', c: '#7a3a22', L: '#d88a62', P: '#3a2418', Y: '#d8b45a' };
  const art = gridFrom(
    [
      '...cCCCc...',
      '...PPPPP...',
      '....cCc....',
      '..cCCCCCc..',
      '.cCLCCCCCc.',
      'cCLYYYYYYCc',
      'cCLPYPYPYCc',
      'cCLCCCCCCCc',
      '.cCLCCCCCc.',
      '..cCCCCCc..',
      '...ccccc...',
    ],
    palette,
  );
  const frame = blank(15, 16);
  stamp(frame, art, 2, frame.length - art.length - 1);
  return sprite([variant % 2 ? mirror(frame) : frame]);
}

// --- Architecture -------------------------------------------------------------------

function pillar(variant: number): PropSprite {
  const rng = new Rng(9000 + variant);
  const w = 14;
  const h = 40;
  const g = blank(w, h);
  const shaft = [STONE.H, STONE.S, STONE.S, STONE.S, STONE.s, STONE.s, STONE.d, STONE.D];
  // Capital and base: wider slabs.
  for (const [y0, y1] of [
    [0, 3],
    [h - 4, h - 1],
  ]) {
    for (let y = y0; y <= y1; y++) {
      for (let x = 0; x < w; x++) g[y][x] = y === y0 ? STONE.H : x < 2 ? STONE.S : x > w - 3 ? STONE.d : STONE.s;
    }
  }
  for (let y = 4; y < h - 4; y++) {
    for (let i = 0; i < shaft.length; i++) g[y][3 + i] = shaft[i];
    // Fluting: faint vertical grooves.
    g[y][5] = STONE.s;
    g[y][8] = STONE.d;
  }
  // A crack.
  let cx = 4 + rng.nextInt(0, 3);
  for (let y = 10 + rng.nextInt(0, 6); y < 22; y++) {
    g[y][cx] = STONE.E;
    if (rng.nextBool(0.4)) cx = Math.min(10, Math.max(3, cx + (rng.nextBool() ? 1 : -1)));
  }
  // Vines climbing from the base.
  let vx = 3 + rng.nextInt(0, 7);
  for (let y = h - 5; y > h - 5 - rng.nextInt(10, 22); y--) {
    g[y][vx] = rng.nextBool(0.3) ? STONE.M : STONE.m;
    if (rng.nextBool(0.25) && g[y][vx + 1] !== undefined) g[y][vx + 1] = STONE.M;
    if (rng.nextBool(0.35)) vx = Math.min(10, Math.max(3, vx + (rng.nextBool() ? 1 : -1)));
  }
  for (let x = 1; x < w - 1; x++) if (rng.nextBool(0.45)) g[h - 4][x] = rng.nextBool() ? STONE.m : STONE.M;
  const frame = blank(w + 2, h + 1);
  stamp(frame, g, 1, 0);
  return sprite([frame], { lift: 1 });
}

function banner(variant: number): PropSprite {
  const palette = {
    R: variant % 2 ? '#2f5d9a' : '#9a2f2f',
    r: variant % 2 ? '#1e3c66' : '#661e1e',
    Y: '#e8c45a',
    y: '#a8842a',
    I: '#3a3640',
  };
  const art = gridFrom(
    [
      'IIIIIIIIIIII',
      '.RRRRRRRRRr.',
      '.RRRRRRRRRr.',
      '.RRRRYYRRRr.',
      '.RRRYyyYRRr.',
      '.RRYyRRyYRr.',
      '.RRRYyyYRRr.',
      '.RRRRYYRRRr.',
      '.RRRRyyRRRr.',
      '.RRRRRRRRRr.',
      '.RRRRRRRRRr.',
      '.RRRRRRRRRr.',
      '.RRRR.RRRRr.',
      '.RRR...RRr..',
      '.RR.....Rr..',
    ],
    palette,
  );
  const frame = blank(14, 17);
  stamp(frame, art, 1, 1);
  return sprite([frame]);
}

// --- Ground decals (no outline: they lie flat on the floor) --------------------------

function mossPatch(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  const blobs = rng.nextInt(2, 4);
  for (let b = 0; b < blobs; b++) {
    const cx = rng.nextInt(4, 15);
    const cy = rng.nextInt(4, 15);
    const r = rng.nextInt(2, 5);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const d = Math.hypot(x - cx, y - cy) + rng.next() * 1.4;
        if (d < r) g[y][x] = d < r * 0.45 ? 'rgba(126,160,70,0.85)' : 'rgba(80,110,48,0.75)';
      }
    }
  }
  return sprite([g], { outline: false });
}

function grassTuft(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  const tufts = rng.nextInt(2, 4);
  for (let t = 0; t < tufts; t++) {
    const bx = rng.nextInt(3, 16);
    const by = rng.nextInt(8, 18);
    for (let blade = -2; blade <= 2; blade++) {
      const height = rng.nextInt(2, 5) - Math.abs(blade);
      for (let i = 0; i < height; i++) {
        const x = bx + blade + (i > 1 ? Math.sign(blade) : 0);
        if (g[by - i]?.[x] !== undefined) g[by - i][x] = i === height - 1 ? '#a8c860' : '#5f8a36';
      }
    }
  }
  return sprite([g], { outline: false });
}

function fern(variant: number): PropSprite {
  const palette = { G: '#6fa048', g: '#3f6a2a', L: '#9ac862' };
  const art = gridFrom(
    [
      '.......L.......',
      '..L....G....L..',
      '...G..GLG..G...',
      'L...G.GGG.G...L',
      '.G...GGLGG...G.',
      '..GG..GGG..GG..',
      '...gGG.G.GGg...',
      '.....gGGGg.....',
      '......ggg......',
    ],
    palette,
  );
  const frame = blank(GRID, GRID);
  stamp(frame, art, 2, 9);
  return sprite([variant % 2 ? mirror(frame) : frame]);
}

function flowers(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  const colors = ['#f0a0c0', '#ffe2ee', '#e8d070'];
  for (let i = 0; i < rng.nextInt(3, 6); i++) {
    const x = rng.nextInt(3, 16);
    const y = rng.nextInt(5, 17);
    const c = rng.pick(colors);
    g[y][x] = c;
    g[y - 1][x] = c;
    g[y][x - 1] = c;
    g[y][x + 1] = c;
    g[y + 1][x] = '#4f7a30';
  }
  return sprite([g], { outline: false });
}

function rubble(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  for (let i = 0; i < rng.nextInt(3, 6); i++) {
    const x = rng.nextInt(3, 15);
    const y = rng.nextInt(6, 16);
    const w = rng.nextInt(1, 3);
    const h = rng.nextInt(1, 2);
    for (let yy = y; yy <= y + h; yy++) for (let xx = x; xx <= x + w; xx++) g[yy][xx] = yy === y ? '#a8a292' : '#7a7466';
    for (let xx = x; xx <= x + w; xx++) g[y + h + 1][xx] = 'rgba(0,0,0,0.35)';
  }
  return sprite([g], { outline: false });
}

function bones(variant: number): PropSprite {
  const palette = { W: '#e0d8c4', w: '#a8a08c' };
  const art = gridFrom(
    [
      '.W.......W....',
      'WWw.....WWw...',
      '.wWWWWWWWw....',
      '..w.....wWw...',
      '.......W.wWW..',
      '..WW....w..wWW',
      '.WwwW......WWw',
      '.WwWw.........',
      '..ww..........',
    ],
    palette,
  );
  const frame = blank(GRID, GRID);
  stamp(frame, art, 3, 7);
  return sprite([variant % 2 ? mirror(frame) : frame]);
}

function crystal(variant: number): PropSprite {
  const palette = { P: '#b98af0', p: '#7a4ac0', L: '#efe0ff', D: '#4a2a80' };
  const art = gridFrom(
    [
      '....L.....',
      '...LP.....',
      '...LPp..L.',
      '...LPp.LP.',
      '.L.LPp.LPp',
      'LP.LPpDLPp',
      'LPpLPpDLPp',
      'DDpDDDDDDD',
    ],
    palette,
  );
  const frame = blank(GRID, GRID);
  stamp(frame, art, 5, 10);
  return sprite([variant % 2 ? mirror(frame) : frame]);
}


// --- The Hollow (floor 2) ---------------------------------------------------------------

const BARK = { H: '#9a7c50', S: '#6b5434', s: '#4a3a22', d: '#2e2414', E: '#120c06' };
const LEAF = ['#86b04a', '#5f8a36', '#3f6a2a', '#2c4e1f'];

function disc(g: Grid, cx: number, cy: number, rx: number, ry: number, paint: (x: number, y: number, d: number) => string | null) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (d <= 1 && g[y]?.[x] !== undefined) {
        const c = paint(x, y, d);
        if (c) g[y][x] = c;
      }
    }
  }
}

// The heart-tree: gnarled trunk, roots clawing the floor, a dark canopy hung
// with glowing fruit (gone once eaten).
function heartTree(used: boolean): PropSprite {
  const rng = new Rng(4040);
  const w = 46;
  const h = 62;
  const g = blank(w, h);
  const cx = 23;
  // Roots fanning out along the floor.
  for (const dir of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      let x = cx + dir * 3;
      let y = h - 4 - r;
      for (let i = 0; i < 14 + r * 3; i++) {
        x += dir;
        if (rng.nextBool(0.35)) y += rng.nextBool() ? 1 : 0;
        if (g[y]?.[x] !== undefined) g[y][x] = i % 4 === 0 ? BARK.H : BARK.S;
        if (g[y + 1]?.[x] !== undefined) g[y + 1][x] = BARK.d;
      }
    }
  }
  // Trunk, flaring at the base.
  for (let y = 22; y < h - 3; y++) {
    const half = 4 + Math.max(0, (y - (h - 14)) * 0.6);
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const t = (x - (cx - half)) / (half * 2);
      g[y][x] = t < 0.18 ? BARK.H : t < 0.55 ? BARK.S : t < 0.85 ? BARK.s : BARK.d;
      if ((x + y * 3) % 7 === 0) g[y][x] = BARK.s;
    }
  }
  // A hollow knot in the trunk.
  disc(g, cx + 1, 40, 2, 3, (_, __, d) => (d > 0.7 ? BARK.d : BARK.E));
  // Branches.
  for (const dir of [-1, 1]) {
    let x = cx + dir * 2;
    for (let y = 26; y > 14; y--) {
      x += dir * (y % 2);
      g[y][x] = BARK.S;
      g[y][x + dir] = BARK.s;
    }
  }
  // Canopy clumps, lit from the top-left.
  const clumps: Array<[number, number, number, number]> = [
    [cx, 12, 13, 10],
    [cx - 11, 17, 9, 7],
    [cx + 11, 17, 9, 7],
    [cx - 5, 6, 8, 6],
    [cx + 6, 7, 8, 6],
  ];
  for (const [x0, y0, rx, ry] of clumps) {
    disc(g, x0, y0, rx, ry, (x, y, d) => {
      const lit = (x - x0) / rx + (y - y0) / ry;
      const n = (x * 7 + y * 13) % 5;
      if (d > 0.85) return LEAF[3];
      if (lit < -0.6 && n > 1) return LEAF[0];
      if (lit < 0.2) return n === 0 ? LEAF[2] : LEAF[1];
      return n === 0 ? LEAF[3] : LEAF[2];
    });
  }
  // Hanging vines.
  for (const vx of [cx - 13, cx - 6, cx + 4, cx + 12]) {
    for (let y = 20; y < 20 + 4 + (vx % 5); y++) if (g[y]?.[vx] !== undefined) g[y][vx] = LEAF[2];
  }
  // Moss on the trunk.
  for (let i = 0; i < 18; i++) {
    const y = rng.nextInt(30, h - 5);
    const x = rng.nextInt(cx - 4, cx + 4);
    g[y][x] = rng.nextBool() ? STONE.m : STONE.M;
  }
  if (!used) {
    for (const [fx, fy] of [
      [cx - 9, 19],
      [cx + 3, 21],
      [cx + 12, 20],
      [cx - 3, 15],
    ]) {
      disc(g, fx, fy, 1.6, 1.6, (_, __, d) => (d < 0.5 ? '#f4ffd0' : '#b8f060'));
      g[fy - 2][fx] = BARK.s;
    }
  }
  return sprite([g], { lift: 0 });
}

const SHROOM_COLORS = [
  { cap: ['#8ff0e0', '#3fb6a8', '#2a7f78', '#1a5450'], spot: '#e8fff8' },
  { cap: ['#d8b8ff', '#9a6ad8', '#6a3ab0', '#3e2070'], spot: '#fff0ff' },
];

function bigMushroom(variant: number): PropSprite {
  const c = SHROOM_COLORS[variant % 2];
  const g = blank(20, 28);
  // Stem.
  for (let y = 13; y < 27; y++) {
    const half = y > 23 ? 3 : 2;
    for (let x = 10 - half; x <= 9 + half; x++) g[y][x] = x <= 8 ? '#efe8d4' : x <= 10 ? '#d8d0b8' : '#a8a088';
  }
  // Cap, with gills underneath.
  disc(g, 9.5, 9, 9.4, 6.5, (x, y, d) => {
    if (y > 11) return y === 12 ? c.cap[3] : null;
    const lit = (x - 9.5) / 9.4 + (y - 9) / 6.5;
    if (d > 0.88) return c.cap[3];
    return lit < -0.7 ? c.cap[0] : lit < 0.3 ? c.cap[1] : c.cap[2];
  });
  for (const [x, y] of [
    [5, 6],
    [6, 6],
    [11, 5],
    [12, 5],
    [14, 8],
    [8, 9],
    [3, 9],
  ])
    g[y][x] = c.spot;
  return sprite([g], { lift: 0 });
}

function smallShrooms(seed: number): PropSprite {
  const rng = new Rng(seed);
  const c = SHROOM_COLORS[seed % 2];
  const g = blank(GRID, GRID);
  for (let i = 0; i < rng.nextInt(2, 4); i++) {
    const x = rng.nextInt(3, 15);
    const y = rng.nextInt(9, 17);
    const tall = rng.nextInt(1, 3);
    for (let k = 1; k <= tall; k++) g[y - k + 1][x] = '#d8d0b8';
    g[y - tall][x - 1] = c.cap[1];
    g[y - tall][x] = c.cap[0];
    g[y - tall][x + 1] = c.cap[2];
    g[y - tall - 1][x] = c.cap[1];
  }
  return sprite([g], { outline: false });
}

const WATER = { deep: '#1f3e34', mid: '#2f5a4a', lite: '#6fa890', rim: '#4d6b3f', rimDark: '#31402a' };

// One tile of bog water; `mask` bits mark which sides continue as water
// (1 = N, 2 = E, 4 = S, 8 = W), so the shore only shows on the outside.
function poolTile(mask: number): PropSprite {
  const frames = [0, 1].map((phase) => {
    const g = blank(GRID, GRID);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) g[y][x] = (x * 3 + y * 5 + phase * 4) % 23 === 0 ? WATER.lite : (x + y) % 9 === 0 ? WATER.deep : WATER.mid;
    }
    const shore = (cond: boolean, fill: (i: number) => void) => cond && Array.from({ length: GRID }, (_, i) => fill(i));
    shore(!(mask & 1), (i) => {
      g[0][i] = WATER.rim;
      g[1][i] = WATER.rimDark;
    });
    shore(!(mask & 4), (i) => {
      g[GRID - 1][i] = WATER.rim;
      g[GRID - 2][i] = i % 3 ? WATER.deep : WATER.rimDark;
    });
    shore(!(mask & 8), (i) => {
      g[i][0] = WATER.rim;
      g[i][1] = WATER.rimDark;
    });
    shore(!(mask & 2), (i) => {
      g[i][GRID - 1] = WATER.rim;
      g[i][GRID - 2] = WATER.rimDark;
    });
    // A lily pad (and sometimes a pink flower).
    if (mask % 3 === 0) {
      disc(g, 8 + phase * 0.5, 9, 3, 2.2, (x, y) => (x === 8 && y < 9 ? null : '#5f8a36'));
      if (mask % 2 === 0) g[8][9] = '#f0a0c0';
    }
    return g;
  });
  return sprite(frames, { outline: false });
}

function reeds(variant: number): PropSprite {
  const rng = new Rng(1200 + variant);
  const g = blank(GRID, GRID);
  for (let i = 0; i < rng.nextInt(3, 5); i++) {
    const x = rng.nextInt(3, 16);
    const base = rng.nextInt(15, 19);
    const height = rng.nextInt(7, 12);
    for (let y = base; y > base - height; y--) g[y][x] = y < base - height + 4 && i % 2 === 0 ? '#7a5230' : '#6f9a40';
  }
  return sprite([g]);
}

// A silk cocoon that twitches now and then; once cut, a torn husk.
function cocoon(used: boolean): PropSprite {
  const silk = ['#f0ece0', '#c8c2b4', '#8a8478', '#5a554c'];
  const frames = (used ? [0] : [0, 0, 0, 1]).map((twitch) => {
    const g = blank(18, 24);
    if (used) {
      disc(g, 9, 19, 7, 3.5, (x, _y, d) => (d < 0.45 ? '#2a2620' : x < 8 ? silk[1] : silk[2]));
      for (const [x, y] of [
        [3, 15],
        [4, 14],
        [14, 15],
        [13, 13],
        [9, 15],
      ])
        g[y][x] = silk[1];
      return g;
    }
    disc(g, 9 + twitch * 0.6, 12, 5.5, 9.5, (x, y) => {
      const lit = (x - 9) / 5.5 + (y - 12) / 9.5;
      const band = (y + Math.round(x * 0.4)) % 4 === 0;
      return band ? silk[2] : lit < -0.5 ? silk[0] : lit < 0.4 ? silk[1] : silk[2];
    });
    // Strands anchoring it to the floor.
    for (const [x, y] of [
      [2, 21],
      [3, 20],
      [15, 21],
      [14, 20],
      [1, 22],
      [16, 22],
    ])
      g[y][x] = silk[1];
    return g;
  });
  return sprite(frames, { lift: 0 });
}

// Corner web; variant picks the corner (0 TL, 1 TR, 2 BL, 3 BR).
function web(variant: number): PropSprite {
  const g = blank(GRID, GRID);
  const thread = 'rgba(230, 230, 225, 0.55)';
  for (let a = 0; a <= 4; a++) {
    const ang = (a / 4) * (Math.PI / 2);
    for (let r = 0; r < 19; r++) {
      const x = Math.round(Math.cos(ang) * r);
      const y = Math.round(Math.sin(ang) * r);
      if (g[y]?.[x] !== undefined) g[y][x] = thread;
    }
  }
  for (const r of [5, 9, 13, 17]) {
    for (let t = 0; t <= 24; t++) {
      const ang = (t / 24) * (Math.PI / 2);
      const x = Math.round(Math.cos(ang) * r);
      const y = Math.round(Math.sin(ang) * r);
      if (g[y]?.[x] !== undefined) g[y][x] = thread;
    }
  }
  let out = g;
  if (variant & 1) out = mirror(out);
  if (variant & 2) out = [...out].reverse();
  return sprite([out], { outline: false });
}

function roots(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  for (let r = 0; r < rng.nextInt(1, 2); r++) {
    let y = rng.nextInt(4, 15);
    const dir = rng.nextBool() ? 1 : -1;
    for (let i = 0; i < GRID; i++) {
      const x = dir > 0 ? i : GRID - 1 - i;
      if (rng.nextBool(0.3)) y = Math.max(2, Math.min(17, y + (rng.nextBool() ? 1 : -1)));
      g[y][x] = i % 5 === 0 ? BARK.H : BARK.S;
      g[y + 1][x] = BARK.d;
      if (rng.nextBool(0.12)) g[y - 1][x] = BARK.s;
    }
  }
  return sprite([g], { outline: false });
}

function fallenLog(variant: number): PropSprite {
  const g = blank(28, 16);
  for (let y = 5; y < 14; y++) {
    for (let x = 1; x < 25; x++) {
      const t = (y - 5) / 9;
      g[y][x] = t < 0.2 ? BARK.H : t < 0.6 ? BARK.S : t < 0.85 ? BARK.s : BARK.d;
      if ((x * 5 + y) % 11 === 0) g[y][x] = BARK.s;
    }
  }
  // Cut end showing rings.
  disc(g, 24.5, 9, 2.8, 4.4, (_, __, d) => (d < 0.35 ? '#a88a5a' : d < 0.7 ? '#c8a870' : BARK.s));
  // Moss along the top and a sprouting fern.
  for (let x = 2; x < 22; x++) if ((x + variant) % 3) g[5][x] = (x + variant) % 4 ? STONE.m : STONE.M;
  for (const [x, y] of [
    [8, 4],
    [9, 3],
    [10, 4],
    [7, 3],
  ])
    g[y][x] = LEAF[1];
  return sprite([variant % 2 ? mirror(g) : g]);
}

function fireflies(seed: number): PropSprite {
  const rng = new Rng(seed);
  const dots = Array.from({ length: 3 }, () => ({ x: rng.nextInt(3, 16), y: rng.nextInt(2, 14), dx: rng.nextBool() ? 1 : -1 }));
  const frames = [0, 1, 2, 3].map((f) => {
    const g = blank(GRID, GRID);
    dots.forEach((d, i) => {
      if ((f + i) % 4 === 3) return; // blink off
      const x = d.x + d.dx * Math.round(Math.sin((f / 4) * Math.PI * 2 + i) * 1.5);
      const y = d.y + Math.round(Math.cos((f / 4) * Math.PI * 2 + i));
      g[y][x] = '#f4ff9a';
      if (g[y][x + 1] !== undefined) g[y][x + 1] = 'rgba(200, 240, 100, 0.45)';
    });
    return g;
  });
  return sprite(frames, { outline: false });
}


// --- The Nave (floor 3) ------------------------------------------------------------------

const NAVE = { H: '#ece6be', S: '#dcd6a8', s: '#a8a078', d: '#8c8560', D: '#5c5640', E: '#3a3626' };
const OAK = { H: '#a07a4c', S: '#7a5634', s: '#5a3c22', d: '#3a2414' };
const CLOTH = { R: '#a02c2c', r: '#6a1a1a', l: '#c84a3a', G: '#e8c45a', g: '#a8842a' };
const WAX = ['#f4ecd0', '#d8cca8'];
const FLAME = [
  ['#fff6c8', '#ffd25a', '#e0702a'],
  ['#fffbe0', '#ffe066', '#e88a3a'],
];

function rect(g: Grid, x: number, y: number, w: number, h: number, color: string | ((x: number, y: number) => string | null)) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (g[yy]?.[xx] === undefined) continue;
      const c = typeof color === 'string' ? color : color(xx, yy);
      if (c) g[yy][xx] = c;
    }
  }
}

function flame(g: Grid, x: number, y: number, frame: number) {
  const [core, mid, outer] = FLAME[frame % 2];
  rect(g, x, y + 1, 1, 2, mid);
  g[y + 2][x] = core;
  g[y + (frame % 2)][x] = outer;
}

// Stone altar under a red cloth with a gold cross; an open tome glows on top
// until it has been prayed at.
function altar(used: boolean): PropSprite {
  const g = blank(26, 22);
  rect(g, 1, 8, 24, 13, (x, y) => (y === 8 ? NAVE.H : x < 3 ? NAVE.S : x > 22 ? NAVE.d : y > 18 ? NAVE.d : NAVE.s));
  rect(g, 1, 6, 24, 2, NAVE.H);
  // Cloth over the top and draped down the front.
  rect(g, 8, 6, 10, 12, (x, y) => (y === 17 || x === 8 || x === 17 ? CLOTH.G : y < 8 ? CLOTH.l : CLOTH.R));
  rect(g, 12, 9, 2, 6, CLOTH.G);
  rect(g, 10, 11, 6, 2, CLOTH.G);
  if (used) {
    rect(g, 10, 4, 6, 2, OAK.s);
    rect(g, 10, 4, 6, 1, OAK.H);
  } else {
    rect(g, 9, 2, 8, 4, (x, y) => (x === 12 || x === 13 ? '#c8b890' : y === 2 ? '#fffbe8' : (x + y) % 3 ? '#f4ecd0' : '#b8a878'));
  }
  return sprite([g]);
}

// A wooden pew. `mask`: 1 = another pew to the left, 2 = to the right, so a
// row reads as one long bench with end panels only at its ends.
function pew(mask: number): PropSprite {
  const g = blank(GRID, 18);
  const left = !(mask & 1);
  const right = !(mask & 2);
  rect(g, 0, 3, GRID, 6, (x, y) => (y === 3 ? OAK.H : y === 8 ? OAK.d : (x + y) % 7 ? OAK.S : OAK.s));
  rect(g, 0, 10, GRID, 3, (_, y) => (y === 10 ? OAK.H : OAK.s));
  rect(g, 0, 13, GRID, 1, OAK.d);
  if (left) rect(g, 0, 2, 2, 15, (x) => (x === 0 ? OAK.H : OAK.s));
  if (right) rect(g, GRID - 2, 2, 2, 15, (x) => (x === GRID - 1 ? OAK.d : OAK.s));
  for (const x of [5, 14]) rect(g, x, 14, 1, 3, OAK.d);
  const frame = g;
  if (left && right) addOutline(frame, OUTLINE);
  else {
    // Outline the top and bottom only, so joined pews don't show seams.
    for (let x = 0; x < GRID; x++) {
      frame[1][x] = frame[1][x] ?? OUTLINE;
      frame[17][x] = frame[17][x] ?? OUTLINE;
    }
  }
  return sprite([frame], { outline: false });
}

// Red runner with gold edging, laid along the aisle.
function carpet(): PropSprite {
  const g = blank(GRID, GRID);
  rect(g, 3, 0, 14, GRID, (x, y) => {
    if (x === 3 || x === 16) return CLOTH.G;
    if (x === 4 || x === 15) return CLOTH.r;
    if ((y % 10 === 4 || y % 10 === 5) && (x === 9 || x === 10)) return CLOTH.G;
    if (y % 10 === 4 && (x === 8 || x === 11)) return CLOTH.g;
    return (x + y) % 11 === 0 ? CLOTH.r : CLOTH.R;
  });
  return sprite([g], { outline: false });
}

function candelabra(): PropSprite {
  const iron = ['#6a6250', '#3a3428', '#2a2620'];
  const frames = [0, 1].map((f) => {
    const g = blank(15, 32);
    rect(g, 6, 11, 2, 17, (x) => (x === 6 ? iron[0] : iron[1]));
    rect(g, 1, 10, 13, 2, (_, y) => (y === 10 ? iron[0] : iron[1]));
    for (const x of [1, 6, 12]) rect(g, x, 11, 2, 1, iron[2]);
    rect(g, 3, 28, 9, 2, iron[1]);
    rect(g, 4, 27, 7, 1, iron[0]);
    for (const [x, frameShift] of [
      [1, 0],
      [6, 1],
      [12, 0],
    ]) {
      rect(g, x, 6, 2, 4, (xx) => (xx === x ? WAX[0] : WAX[1]));
      flame(g, x, 2, f + frameShift);
    }
    return g;
  });
  return sprite(frames);
}

function candleCluster(seed: number): PropSprite {
  const rng = new Rng(seed);
  const spots = Array.from({ length: rng.nextInt(3, 5) }, () => ({ x: rng.nextInt(3, 15), y: rng.nextInt(10, 17), h: rng.nextInt(2, 5), f: rng.nextInt(0, 1) }));
  const frames = [0, 1].map((f) => {
    const g = blank(GRID, GRID);
    for (const c of spots) {
      rect(g, c.x - 1, c.y + 1, 3, 1, WAX[1]);
      rect(g, c.x, c.y - c.h + 1, 1, c.h, WAX[0]);
      flame(g, c.x, c.y - c.h - 2, f + c.f);
    }
    return g;
  });
  return sprite(frames);
}

function bookshelf(variant: number): PropSprite {
  const rng = new Rng(1300 + variant);
  const spines = ['#8a2a2a', '#2a4a8a', '#3a6a3a', '#8a6a2a', '#5a2a6a', '#c8b890', '#6a3a1a'];
  const g = blank(GRID, 36);
  rect(g, 0, 0, GRID, 36, (x, y) => (y < 3 ? (y === 0 ? OAK.H : OAK.S) : x < 2 ? OAK.S : x > 17 ? OAK.s : OAK.d));
  for (const top of [4, 12, 20, 28]) {
    rect(g, 2, top + 6, 16, 1, OAK.H);
    rect(g, 2, top + 7, 16, 1, OAK.s);
    let x = 2;
    while (x < 18) {
      const w = rng.nextInt(1, 2);
      const h = rng.nextInt(4, 6);
      const color = rng.pick(spines);
      if (rng.nextBool(0.12)) {
        x += 1;
        continue;
      }
      rect(g, x, top + 6 - h, Math.min(w, 18 - x), h, color);
      if (h > 4) g[top + 6 - h + 1][x] = '#e8c45a';
      x += w;
    }
  }
  return sprite([g], { lift: 0 });
}

function lectern(used: boolean): PropSprite {
  const g = blank(16, 26);
  rect(g, 6, 9, 4, 13, (x) => (x === 6 ? OAK.H : x === 9 ? OAK.d : OAK.S));
  rect(g, 3, 22, 10, 2, (_, y) => (y === 22 ? OAK.S : OAK.d));
  // Slanted desk.
  for (let i = 0; i < 4; i++) rect(g, 1 + i, 5 + i, 14 - i * 2, 1, i === 0 ? OAK.H : OAK.S);
  if (!used) {
    rect(g, 2, 1, 12, 5, (x, y) => (x === 7 || x === 8 ? '#c8b890' : y === 1 ? '#fffbe8' : (x + y) % 3 ? '#f4ecd0' : '#a89868'));
    rect(g, 7, 5, 2, 3, CLOTH.R); // bookmark ribbon
  }
  return sprite([g]);
}

function papers(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  for (let i = 0; i < rng.nextInt(2, 4); i++) {
    const x = rng.nextInt(2, 12);
    const y = rng.nextInt(3, 13);
    const w = rng.nextInt(4, 6);
    const h = rng.nextInt(4, 5);
    rect(g, x, y, w, h, (xx, yy) => (yy === y + h - 1 ? '#a89868' : yy % 2 === 0 && xx > x && xx < x + w - 1 ? '#8a8060' : '#ece2c4'));
  }
  return sprite([g], { outline: false });
}

function sarcophagus(used: boolean): PropSprite {
  const g = blank(GRID, 24);
  // Coffin body.
  rect(g, 1, 9, 18, 13, (x, y) => (x < 3 ? NAVE.S : x > 16 ? NAVE.D : y > 19 ? NAVE.D : NAVE.s));
  rect(g, 3, 14, 14, 1, NAVE.d);
  const lidX = used ? 5 : 1;
  if (used) rect(g, 2, 7, 12, 4, '#141008');
  // Lid with a carved figure in relief.
  rect(g, lidX, 3, 18, 7, (x, y) => (y === 3 ? NAVE.H : x === lidX || y === 9 ? NAVE.d : NAVE.S));
  const cx = lidX + 9;
  rect(g, cx - 1, 4, 2, 2, NAVE.H);
  rect(g, cx - 3, 6, 6, 2, NAVE.s);
  rect(g, cx - 1, 6, 2, 3, NAVE.H);
  return sprite([g.map((row) => row.slice(0, GRID))]);
}

const GLASS = ['#c83a3a', '#3a6ac8', '#e8c45a', '#3a9a5a', '#9a4ac8'];

// Stained-glass lancet window, set in the wall.
function stainedWindow(variant: number): PropSprite {
  const w = 12;
  const h = 22;
  const g = blank(w, h);
  const lead = '#1a1612';
  for (let y = 0; y < h; y++) {
    // Pointed arch: narrower towards the top.
    const half = y < 6 ? Math.max(1, Math.round((y / 6) * 5.5)) : 5.5;
    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x - 5.5);
      if (dx > half + 0.5) continue;
      if (dx > half - 0.5 || y === h - 1) g[y][x] = NAVE.H;
      else if (x === 5 || x === 6 || y % 5 === 0) g[y][x] = lead;
      else g[y][x] = GLASS[(Math.floor(y / 5) + (x < 6 ? 0 : 1) + variant) % GLASS.length];
    }
  }
  // Rose at the top.
  g[3][5] = GLASS[(variant + 2) % GLASS.length];
  g[3][6] = GLASS[(variant + 2) % GLASS.length];
  return sprite([g]);
}

// Coloured light falling from a window: a soft diagonal band on the floor.
function lightshaft(variant: number): PropSprite {
  const g = blank(GRID, GRID);
  const hues = ['255, 120, 110', '120, 160, 255', '255, 220, 120', '140, 230, 160'];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const band = x - y * 0.5;
      if (band > 2 && band < 15) {
        const hue = hues[(Math.floor((band - 2) / 4) + variant) % hues.length];
        g[y][x] = `rgba(${hue}, ${0.16 + ((x + y) % 3) * 0.03})`;
      }
    }
  }
  return sprite([g], { outline: false });
}


// --- The Coil (floor 4) -----------------------------------------------------------------

const MONO = ['#ffffff', '#e4e4ea', '#c9c9d0', '#8f8f97', '#5a5a60', '#3a3a40', '#222226', '#111114'];
const THREAD = ['#ff4a4a', '#c81e1e', '#8a1010'];

// A tall silver mirror. Twins share a mark on the crest (circle / diamond)
// so you can tell which mirrors are linked. The glint slides across.
function standingMirror(pair: number): PropSprite {
  const w = 16;
  const h = 34;
  const frames = [0, 1, 2, 3].map((f) => {
    const g = blank(w, h);
    for (let y = 2; y < h - 2; y++) {
      const top = y < 7 ? Math.round(Math.sqrt(Math.max(0, 25 - (7 - y) ** 2)) + 1.5) : 7;
      for (let x = 8 - top; x < 8 + top; x++) {
        const edge = x === 8 - top || x === 8 + top - 1 || y === h - 3 || (y < 7 && (g[y - 1]?.[x] ?? null) === null);
        if (edge) g[y][x] = x < 8 ? MONO[1] : MONO[3];
        else {
          // Glass: dark, with a soft vertical gradient.
          g[y][x] = y < 12 ? MONO[5] : y < 22 ? MONO[6] : MONO[7];
        }
      }
    }
    // Inner frame line.
    for (let y = 8; y < h - 4; y++) {
      g[y][2] = MONO[2];
      g[y][13] = MONO[4];
    }
    // Glint: a diagonal streak that slides down the glass.
    for (let i = 0; i < 6; i++) {
      const y = 9 + f * 4 + i;
      const x = 4 + i;
      if (g[y]?.[x] && g[y][x] !== MONO[2]) g[y][x] = i < 2 ? MONO[0] : MONO[3];
      if (g[y]?.[x + 1] && i % 2 === 0) g[y][x + 1] = MONO[4];
    }
    // Feet.
    g[h - 2][4] = MONO[3];
    g[h - 2][11] = MONO[3];
    // Pair mark on the crest.
    if (pair % 2 === 0) {
      g[0][7] = THREAD[0];
      g[0][8] = THREAD[0];
      g[1][7] = THREAD[1];
      g[1][8] = THREAD[1];
    } else {
      g[0][7] = MONO[0];
      g[1][6] = MONO[0];
      g[1][9] = MONO[0];
      g[0][8] = MONO[0];
    }
    return g;
  });
  return sprite(frames, { lift: 0 });
}

// One tile of the red thread; `mask` joins it to N=1, E=2, S=4, W=8.
function thread(mask: number): PropSprite {
  const g = blank(GRID, GRID);
  const c = 10;
  const wobble = (i: number) => (Math.sin(i * 0.9 + mask) > 0.6 ? 1 : 0);
  // Two pixels wide: bright red with a darker edge, so it reads at a glance.
  const line = (x: number, y: number, vertical: boolean) => {
    if (g[y]?.[x] === undefined) return;
    g[y][x] = THREAD[0];
    const [ex, ey] = vertical ? [x + 1, y] : [x, y + 1];
    if (g[ey]?.[ex] !== undefined && g[ey][ex] !== THREAD[0]) g[ey][ex] = THREAD[1];
  };
  if (mask & 1) for (let y = 0; y <= c; y++) line(c + wobble(y), y, true);
  if (mask & 4) for (let y = c; y < GRID; y++) line(c + wobble(y), y, true);
  if (mask & 8) for (let x = 0; x <= c; x++) line(x, c + wobble(x), false);
  if (mask & 2) for (let x = c; x < GRID; x++) line(x, c + wobble(x), false);
  return sprite([g], { outline: false });
}

// White pedestal holding a tangled red knot (just a loose end once untied).
function knot(used: boolean): PropSprite {
  const g = blank(18, 26);
  rect(g, 4, 12, 10, 11, (x, y) => (y === 12 ? MONO[0] : x < 6 ? MONO[1] : x > 11 ? MONO[3] : MONO[2]));
  rect(g, 2, 22, 14, 3, (_, y) => (y === 22 ? MONO[1] : MONO[3]));
  rect(g, 3, 10, 12, 2, MONO[1]);
  if (used) {
    for (let x = 5; x < 15; x++) g[9 + (x % 2)][x] = THREAD[1];
    g[10][15] = THREAD[1];
    g[11][16] = THREAD[2];
  } else {
    disc(g, 9, 5.5, 4.5, 4.5, (x, y, d) => {
      const loop = (Math.round(x * 1.3 + y) % 3 === 0) !== (Math.round(x - y * 1.2) % 4 === 0);
      if (d > 0.85) return THREAD[2];
      return loop ? THREAD[0] : THREAD[1];
    });
    g[3][7] = '#ffb0b0';
    g[2][8] = '#ffd0d0';
    // A loose end trailing off the pedestal.
    for (let y = 10; y < 22; y++) g[y][14 + (y % 3 === 0 ? 1 : 0)] = THREAD[1];
  }
  return sprite([g], { lift: 0 });
}

const RUNES = [
  ['..X..', '.X.X.', 'X...X', '.X.X.', '..X..'],
  ['XXXXX', '..X..', '.X.X.', 'X...X', 'XXXXX'],
  ['X...X', '.X.X.', '..X..', '..X..', '..X..'],
  ['.XXX.', 'X...X', 'X.X.X', 'X...X', '.XXX.'],
];

// Black monolith cut with a glowing white rune.
function monolith(variant: number): PropSprite {
  const w = 14;
  const h = 38;
  const g = blank(w, h);
  for (let y = 2; y < h - 1; y++) {
    const inset = y < 4 ? 4 - y + 2 : 0;
    for (let x = 1 + inset; x < w - 1 - inset; x++) {
      g[y][x] = x === 1 + inset ? MONO[5] : x === w - 2 - inset ? MONO[7] : y === 2 || (y < 5 && inset) ? MONO[4] : MONO[6];
    }
  }
  const rune = RUNES[variant % RUNES.length];
  rune.forEach((row, ry) =>
    [...row].forEach((ch, rx) => {
      if (ch === 'X') g[12 + ry * 2][4 + rx] = MONO[0];
      if (ch === 'X' && ry < 4) g[13 + ry * 2][4 + rx] = MONO[2];
    }),
  );
  return sprite([g], { lift: 0 });
}

function checker(phase: number): PropSprite {
  const g = blank(GRID, GRID);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const on = (Math.floor(x / 10) + Math.floor(y / 10) + phase) % 2 === 0;
      g[y][x] = on ? 'rgba(235, 235, 240, 0.78)' : 'rgba(12, 12, 16, 0.82)';
    }
  }
  return sprite([g], { outline: false });
}

// A crack in the floor with white light leaking through; flickers.
function rift(seed: number): PropSprite {
  const rng = new Rng(seed);
  const pts: Array<[number, number]> = [];
  let x = rng.nextInt(2, 5);
  let y = rng.nextInt(6, 12);
  while (x < GRID - 2) {
    pts.push([x, y]);
    x += 1;
    if (rng.nextBool(0.45)) y = Math.max(3, Math.min(16, y + (rng.nextBool() ? 1 : -1)));
  }
  const frames = [0, 1].map((f) => {
    const g = blank(GRID, GRID);
    for (const [px, py] of pts) {
      g[py][px] = f ? MONO[0] : MONO[1];
      if (g[py - 1]?.[px] === null) g[py - 1][px] = 'rgba(255, 255, 255, 0.35)';
      if (g[py + 1]?.[px] === null) g[py + 1][px] = 'rgba(255, 255, 255, 0.2)';
    }
    if (f) for (const [px, py] of pts.filter((_, i) => i % 4 === 1)) if (g[py - 2]) g[py - 2][px] = 'rgba(255,255,255,0.6)';
    return g;
  });
  return sprite(frames, { outline: false });
}

// A white shard floating in the air, bobbing over its shadow.
function shard(variant: number): PropSprite {
  const frames = [0, 1, 2, 1].map((bob) => {
    const g = blank(GRID, GRID);
    const cx = 9 + (variant % 3);
    const top = 3 + bob;
    for (let i = 0; i < 5; i++) {
      for (let dx = -i; dx <= i; dx++) g[top + i][cx + dx] = dx < 0 ? MONO[0] : MONO[2];
    }
    for (let i = 0; i < 4; i++) {
      for (let dx = -(3 - i); dx <= 3 - i; dx++) g[top + 5 + i][cx + dx] = dx < 0 ? MONO[2] : MONO[4];
    }
    // Shadow on the floor.
    for (let dx = -2; dx <= 2; dx++) g[17][cx + dx] = 'rgba(0, 0, 0, 0.35)';
    return g;
  });
  return sprite(frames, { outline: false });
}


// --- The Abyss (floor 5) ----------------------------------------------------------------

const MAGMA = ['#fff3b0', '#ffc94a', '#ff8a2a', '#d8401f', '#7a1e12', '#2a0e10'];
const OBSIDIAN = ['#c9a0e0', '#8a5ab0', '#5a3080', '#3a1e58', '#1e0e30'];
const SOUL = ['#f4e0ff', '#c890ff', '#8a4ae0'];
const IRON = ['#9478a0', '#5a4560', '#3a2a40', '#1e141f'];

// One tile of a magma fissure; `mask` joins it to neighbours (N=1 E=2 S=4
// W=8) so a run of tiles reads as one river with a crust only on the banks.
function lavaTile(mask: number): PropSprite {
  const frames = [0, 1, 2].map((f) => {
    const g = blank(GRID, GRID);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const n = (x * 7 + y * 11 + f * 5) % 17;
        g[y][x] = n === 0 ? MAGMA[0] : n < 4 ? MAGMA[1] : n < 11 ? MAGMA[2] : MAGMA[3];
      }
    }
    // Slow-moving crust plates.
    for (const [px, py] of [
      [4 + f, 5],
      [12 - f, 13],
    ])
      rect(g, px, py, 3, 2, MAGMA[4]);
    const bank = (fill: (i: number) => void) => Array.from({ length: GRID }, (_, i) => fill(i));
    if (!(mask & 1)) bank((i) => ((g[0][i] = MAGMA[5]), (g[1][i] = MAGMA[4])));
    if (!(mask & 4)) bank((i) => ((g[GRID - 1][i] = MAGMA[5]), (g[GRID - 2][i] = MAGMA[4])));
    if (!(mask & 8)) bank((i) => ((g[i][0] = MAGMA[5]), (g[i][1] = MAGMA[4])));
    if (!(mask & 2)) bank((i) => ((g[i][GRID - 1] = MAGMA[5]), (g[i][GRID - 2] = MAGMA[4])));
    return g;
  });
  return sprite(frames, { outline: false });
}

// Black anvil on a stump, a white-hot ingot on top throwing sparks; the
// ingot cools to grey once used.
function anvil(used: boolean): PropSprite {
  const frames = (used ? [0] : [0, 1, 2]).map((f) => {
    const g = blank(GRID, 22);
    // Stump.
    rect(g, 6, 14, 8, 7, (x, y) => (y === 14 ? '#6b4058' : x < 8 ? '#4a2e3a' : '#2e1c24'));
    // Anvil body: horn to the left, heel to the right.
    rect(g, 2, 9, 16, 2, (_, y) => (y === 9 ? IRON[0] : IRON[1]));
    rect(g, 1, 9, 1, 1, IRON[1]);
    rect(g, 7, 11, 6, 3, IRON[2]);
    rect(g, 5, 13, 10, 1, IRON[1]);
    // Ingot.
    rect(g, 8, 7, 5, 2, used ? ['#8a8490', '#5a5660'][0] : MAGMA[1]);
    if (!used) {
      g[7][9] = MAGMA[0];
      const sparks = [
        [7, 5],
        [13, 4],
        [10, 2],
        [5, 3],
        [15, 6],
      ];
      sparks.forEach(([x, y], i) => {
        if ((i + f) % 3 !== 0) g[y - (f % 2)][x] = i % 2 ? MAGMA[0] : MAGMA[1];
      });
    }
    return g;
  });
  return sprite(frames);
}

// Black obelisk with a burning violet sigil (a cold, cracked red once the
// pact is made).
function pactStone(used: boolean): PropSprite {
  const g = blank(16, 36);
  for (let y = 2; y < 34; y++) {
    const inset = y < 6 ? 6 - y : 0;
    for (let x = 2 + inset; x < 14 - inset; x++) {
      g[y][x] = x === 2 + inset ? OBSIDIAN[3] : x === 13 - inset ? '#0a0610' : OBSIDIAN[4];
    }
  }
  rect(g, 1, 33, 14, 2, OBSIDIAN[3]);
  const glow = used ? ['#8a2a2a', '#5a1a1a'] : [SOUL[0], SOUL[1]];
  // Sigil: a ring with an eye.
  disc(g, 8, 15, 4.2, 4.2, (_, __, d) => (d > 0.78 ? glow[1] : null));
  rect(g, 6, 15, 5, 1, glow[0]);
  g[14][8] = glow[0];
  g[16][8] = glow[0];
  g[15][8] = used ? '#2a0a0a' : '#ffffff';
  // Runes down the shaft.
  for (const y of [22, 25, 28]) {
    g[y][7] = glow[1];
    g[y][8] = glow[0];
  }
  if (used) for (let y = 10; y < 30; y += 2) g[y][9 + (y % 4 === 0 ? 1 : 0)] = '#5a1a1a';
  return sprite([g], { lift: 0 });
}

// An iron cage with a soul drifting inside; open and empty once freed.
function soulCage(used: boolean): PropSprite {
  const frames = (used ? [0] : [0, 1, 2, 1]).map((bob) => {
    const g = blank(18, 30);
    rect(g, 2, 26, 14, 3, (_, y) => (y === 26 ? IRON[0] : IRON[2]));
    // Dome top and ring.
    disc(g, 9, 6, 6.5, 4, (_, y, d) => (y > 6 ? null : d > 0.7 ? IRON[1] : null));
    g[1][9] = IRON[0];
    g[0][9] = IRON[1];
    // Bars.
    for (const x of [3, 6, 9, 12, 15]) {
      if (used && x === 15) continue;
      rect(g, x, 6, 1, 20, x < 9 ? IRON[0] : IRON[1]);
    }
    rect(g, 3, 6, 13, 1, IRON[0]);
    rect(g, 3, 16, 13, 1, IRON[1]);
    if (used) {
      // The door hangs open.
      rect(g, 16, 8, 1, 16, IRON[1]);
    } else {
      // Wisp: a bright core with a trailing tail.
      disc(g, 9, 13 - bob * 0.6, 2.6, 3, (_, __, d) => (d < 0.4 ? SOUL[0] : d < 0.8 ? SOUL[1] : SOUL[2]));
      g[Math.round(17 - bob * 0.6)][9] = SOUL[2];
      g[Math.round(18 - bob * 0.6)][8 + (bob % 2)] = SOUL[2];
      for (const x of [3, 6, 9, 12, 15]) {
        for (let y = 9; y < 18; y++) if (g[y][x] === SOUL[1] || g[y][x] === SOUL[2] || g[y][x] === SOUL[0]) g[y][x] = IRON[0];
      }
    }
    return g;
  });
  return sprite(frames, { lift: 0 });
}

// A jagged cluster of violet obsidian growing out of the floor.
function spire(variant: number): PropSprite {
  const rng = new Rng(1700 + variant);
  const g = blank(18, 36);
  const shards = [
    { x: 8, h: rng.nextInt(26, 32), w: 4 },
    { x: 4, h: rng.nextInt(12, 18), w: 3 },
    { x: 13, h: rng.nextInt(14, 20), w: 3 },
  ];
  for (const sh of shards) {
    const base = 34;
    for (let i = 0; i < sh.h; i++) {
      const y = base - i;
      const half = Math.max(0, Math.round(sh.w * (1 - i / sh.h)));
      for (let x = sh.x - half; x <= sh.x + half; x++) {
        if (g[y]?.[x] === undefined) continue;
        g[y][x] = x < sh.x ? OBSIDIAN[1] : x === sh.x ? OBSIDIAN[0] : OBSIDIAN[2];
      }
    }
  }
  rect(g, 2, 34, 14, 1, OBSIDIAN[3]);
  return sprite([g], { lift: 0 });
}

// A crack venting rising sparks.
function vent(seed: number): PropSprite {
  const rng = new Rng(seed);
  const sparks = Array.from({ length: 4 }, () => ({ x: rng.nextInt(6, 13), y: rng.nextInt(2, 12) }));
  const frames = [0, 1, 2].map((f) => {
    const g = blank(GRID, GRID);
    disc(g, 10, 15, 5, 2.4, (_, __, d) => (d < 0.45 ? MAGMA[1] : d < 0.75 ? MAGMA[3] : MAGMA[5]));
    sparks.forEach((sp, i) => {
      const y = (sp.y - f * 3 + 20) % 13;
      if (g[y]?.[sp.x] !== undefined) g[y][sp.x] = i % 2 ? MAGMA[0] : MAGMA[1];
    });
    return g;
  });
  return sprite(frames, { outline: false });
}

function chains(variant: number): PropSprite {
  const g = blank(GRID, GRID);
  let x = 2;
  let y = 6 + (variant % 3) * 2;
  for (let i = 0; i < 6; i++) {
    const horiz = i % 2 === 0;
    rect(g, x, y, horiz ? 3 : 2, horiz ? 2 : 3, IRON[0]);
    if (horiz) g[y][x + 1] = IRON[3];
    x += horiz ? 2 : 2;
    y += i % 3 === 2 ? 1 : 0;
  }
  return sprite([variant % 2 ? mirror(g) : g]);
}

function embers(seed: number): PropSprite {
  const rng = new Rng(seed);
  const pts = Array.from({ length: rng.nextInt(4, 7) }, () => ({ x: rng.nextInt(2, 17), y: rng.nextInt(3, 17), c: rng.nextInt(0, 2) }));
  const frames = [0, 1].map((f) => {
    const g = blank(GRID, GRID);
    for (const p of pts) {
      g[p.y][p.x] = MAGMA[(p.c + f) % 3 + 1];
      if (p.c === 0) g[p.y][p.x + 1] = MAGMA[4];
    }
    return g;
  });
  return sprite(frames, { outline: false });
}

function scorch(seed: number): PropSprite {
  const rng = new Rng(seed);
  const g = blank(GRID, GRID);
  const cx = rng.nextInt(7, 12);
  const cy = rng.nextInt(7, 12);
  disc(g, cx, cy, rng.nextInt(5, 8), rng.nextInt(4, 6), (x, y, d) =>
    d < 0.5 ? 'rgba(10, 4, 8, 0.55)' : (x + y) % 3 && d < 0.95 ? 'rgba(10, 4, 8, 0.3)' : null,
  );
  return sprite([g], { outline: false });
}


// --- The Forsaken Keep (floor 6) ----------------------------------------------------------

const GILT = ['#fff0a0', '#e8c45a', '#a8842a', '#6a4e18'];
const EBONY = ['#5a3e2a', '#3a2418', '#24150c', '#140a04'];
const VELVET = ['#c83a4a', '#8a1e2e', '#5a0e1a'];
const KEEP_STONE = ['#8a8090', '#6a6070', '#4a4250', '#2e2834'];
const STEEL = ['#e8ecf4', '#b8c0cc', '#7a8290', '#4a505c'];

// The Forsaken throne: a towering ebony back with a gilded pointed crest and
// a velvet seat. The crown waits on the seat until taken.
function throne(used: boolean): PropSprite {
  const w = 24;
  const h = 42;
  const g = blank(w, h);
  // High back, pointed like the keep's arches.
  for (let y = 0; y < 30; y++) {
    const half = y < 8 ? Math.round((y / 8) * 9) : 9;
    for (let x = 12 - half; x < 12 + half; x++) {
      const edge = x === 12 - half || x === 11 + half;
      g[y][x] = edge ? GILT[2] : y < 8 ? GILT[1] : x < 12 ? EBONY[1] : EBONY[2];
    }
  }
  // Velvet panel inside the back.
  rect(g, 6, 11, 12, 16, (x, y) => (x === 6 || x === 17 || y === 11 ? GILT[2] : (x + y) % 5 ? VELVET[1] : VELVET[2]));
  g[2][11] = GILT[0];
  g[2][12] = GILT[0];
  // Arms and seat.
  rect(g, 1, 24, 4, 14, (x) => (x === 1 ? EBONY[0] : EBONY[1]));
  rect(g, 19, 24, 4, 14, (x) => (x === 22 ? EBONY[3] : EBONY[2]));
  rect(g, 1, 23, 4, 2, GILT[1]);
  rect(g, 19, 23, 4, 2, GILT[2]);
  rect(g, 5, 29, 14, 4, (_, y) => (y === 29 ? VELVET[0] : VELVET[1]));
  rect(g, 5, 33, 14, 6, (x) => (x < 7 ? EBONY[0] : EBONY[2]));
  rect(g, 3, 39, 18, 2, KEEP_STONE[1]);
  if (!used) {
    // The crown on the seat.
    rect(g, 8, 26, 8, 3, GILT[1]);
    for (const x of [8, 11, 15]) rect(g, x, 24, 1, 2, GILT[1]);
    g[23][11] = GILT[0];
    g[27][11] = VELVET[0];
    g[27][12] = VELVET[0];
    g[26][9] = GILT[0];
  }
  return sprite([g], { lift: 0 });
}

function tapestry(variant: number): PropSprite {
  const base = variant % 2 ? ['#4a2a6a', '#2e1a44'] : ['#6a1e2e', '#44121e'];
  const g = blank(14, 24);
  rect(g, 0, 1, 14, 1, EBONY[0]);
  rect(g, 1, 2, 12, 18, (x, y) => (x === 1 || x === 12 || y === 2 ? GILT[2] : x > 9 ? base[1] : base[0]));
  // Crown emblem.
  rect(g, 4, 9, 6, 2, GILT[1]);
  for (const x of [4, 6, 7, 9]) g[8][x] = GILT[1];
  g[7][6] = GILT[0];
  rect(g, 6, 12, 2, 4, GILT[2]);
  // Tassels.
  for (const x of [2, 5, 8, 11]) {
    g[20][x] = GILT[1];
    g[21][x] = GILT[2];
  }
  return sprite([g]);
}

// A rack of swords (empty once you've taken one).
function weaponRack(used: boolean): PropSprite {
  const g = blank(18, 30);
  rect(g, 1, 6, 2, 22, (x) => (x === 1 ? EBONY[0] : EBONY[1]));
  rect(g, 15, 6, 2, 22, EBONY[2]);
  rect(g, 1, 8, 16, 2, (_, y) => (y === 8 ? EBONY[0] : EBONY[2]));
  rect(g, 1, 22, 16, 2, (_, y) => (y === 22 ? EBONY[0] : EBONY[2]));
  rect(g, 0, 27, 18, 2, EBONY[1]);
  const blades = used ? [12] : [5, 9, 12];
  for (const x of blades) {
    rect(g, x, 3, 1, 20, STEEL[1]);
    g[3][x] = STEEL[0];
    rect(g, x - 1, 22, 3, 1, GILT[2]);
    rect(g, x, 23, 1, 3, EBONY[1]);
    g[26][x] = GILT[1];
  }
  if (used) g[3][12] = STEEL[3];
  return sprite([g], { lift: 0 });
}

// A wooden stand wearing a cuirass and helm (bare once taken).
function armorStand(used: boolean): PropSprite {
  const g = blank(16, 32);
  rect(g, 7, 4, 2, 26, (x) => (x === 7 ? EBONY[0] : EBONY[2]));
  rect(g, 2, 10, 12, 2, EBONY[1]);
  rect(g, 3, 29, 10, 2, EBONY[1]);
  if (!used) {
    // Helm.
    disc(g, 8, 4.5, 3.5, 3.5, (x, y, d) => (d > 0.85 ? STEEL[3] : y === 4 && x > 5 && x < 11 ? '#1a1a20' : x < 8 ? STEEL[1] : STEEL[2]));
    // Cuirass.
    rect(g, 3, 10, 10, 11, (x, y) => (y === 10 ? '#c8986a' : x < 6 ? '#a87a4a' : x > 10 ? '#5e3a1e' : '#8a5a32'));
    rect(g, 3, 17, 10, 1, GILT[2]);
    rect(g, 1, 10, 2, 5, '#8a5a32');
    rect(g, 13, 10, 2, 5, '#5e3a1e');
  }
  return sprite([g], { lift: 0 });
}

// One segment of the long feast table; `mask` bits: 1 = table to the left,
// 2 = to the right, so a row reads as one table. Food varies by tile.
function feastTable(mask: number, x: number): PropSprite {
  const g = blank(GRID, 18);
  const left = !(mask & 1);
  const right = !(mask & 2);
  rect(g, 0, 4, GRID, 7, (_, y) => (y === 4 ? '#e8e0cc' : y < 9 ? '#d0c4a8' : '#a89878'));
  rect(g, 0, 11, GRID, 3, (_, y) => (y === 11 ? EBONY[0] : EBONY[2]));
  if (left) rect(g, 1, 11, 2, 6, EBONY[1]);
  if (right) rect(g, GRID - 3, 11, 2, 6, EBONY[2]);
  // Rotting feast.
  const dish = x % 3;
  disc(g, 10, 6.5, 3.6, 1.8, (_, __, d) => (d > 0.7 ? '#c8c8d0' : dish === 0 ? '#7a4a2a' : dish === 1 ? '#6a7a3a' : '#5a2a4a'));
  if (dish === 0) {
    rect(g, 3, 2, 2, 4, GILT[1]);
    g[2][3] = GILT[0];
  } else if (dish === 1) {
    rect(g, 15, 3, 1, 3, WAX[0]);
    g[2][15] = '#ffd25a';
  }
  if (left && right) addOutline(g, OUTLINE);
  else
    for (let xx = 0; xx < GRID; xx++) {
      g[3][xx] = g[3][xx] ?? OUTLINE;
      g[14][xx] = g[14][xx] ?? OUTLINE;
    }
  return sprite([g], { outline: false });
}

// A crouching stone gargoyle on a plinth; its eyes burn red.
function gargoyle(variant: number): PropSprite {
  const s0 = KEEP_STONE;
  const g = gridFrom(
    [
      '..d.........d...',
      '.dSd.......dSd..',
      '.dSSd.HSs.dSSd..',
      '..dSSHSSSsSSd...',
      '...dSSSSSSSd....',
      '...SSEsSEsSs....',
      '...dSSSSSSsd....',
      '....dSMMMSd.....',
      '...HSSSSSSSsd...',
      '..HSSsSSSsSSsd..',
      '..SSd.SSS.dSsd..',
      '..Ssd.SsS.dssd..',
      '..dSSSSSSSSSdd..',
      '...dSSd.dSSd....',
      '.HSSSSSSSSSSSSd.',
      '.SSSSSSSSSSSSSd.',
      '.sssssssssssssd.',
      '.dddddddddddddd.',
    ],
    { H: '#b0a8b8', S: s0[0], s: s0[1], d: s0[2], E: '#ff3a2a', M: s0[3] },
  );
  const frame = blank(18, 22);
  stamp(frame, g, 1, 3);
  return sprite([variant % 2 ? mirror(frame) : frame], { lift: 0 });
}

function goldPile(seed: number): PropSprite {
  const rng = new Rng(seed);
  const coins = Array.from({ length: rng.nextInt(8, 14) }, () => ({ x: rng.nextInt(4, 15), y: rng.nextInt(9, 16) }));
  const frames = [0, 1].map((f) => {
    const g = blank(GRID, GRID);
    disc(g, 10, 14, 6.5, 3, (x, y) => ((x + y) % 3 ? GILT[2] : GILT[3]));
    coins.forEach((c, i) => {
      g[c.y][c.x] = GILT[1];
      g[c.y][c.x + 1] = GILT[2];
      if ((i + f) % 5 === 0) g[c.y - 1][c.x] = GILT[0];
    });
    return g;
  });
  return sprite(frames, { outline: false });
}

function goblet(variant: number): PropSprite {
  const g = blank(GRID, GRID);
  // Spilled wine.
  disc(g, 11, 14, 4.5, 2, () => 'rgba(110, 16, 30, 0.75)');
  // Tipped goblet.
  rect(g, 4, 11, 5, 3, GILT[1]);
  g[11][4] = GILT[0];
  rect(g, 9, 12, 3, 1, GILT[2]);
  rect(g, 12, 11, 1, 3, GILT[2]);
  return sprite([variant % 2 ? mirror(g) : g]);
}

// --- Lookup -----------------------------------------------------------------------------

const VARIANTS = 4;

const cache = new Map<string, PropSprite>();

function build(kind: PropKind, variant: number, used: boolean): PropSprite {
  switch (kind) {
    case 'statue':
      return statue(variant);
    case 'shrine':
      return shrine(used);
    case 'brazier':
      return brazier();
    case 'fountain':
      return fountain(used);
    case 'chest':
      return chest(used);
    case 'urn':
      return urn(variant);
    case 'pillar':
      return pillar(variant);
    case 'banner':
      return banner(variant);
    case 'moss':
      return mossPatch(500 + variant);
    case 'grass':
      return grassTuft(600 + variant);
    case 'fern':
      return fern(variant);
    case 'flowers':
      return flowers(700 + variant);
    case 'rubble':
      return rubble(800 + variant);
    case 'bones':
      return bones(variant);
    case 'crystal':
      return crystal(variant);
    case 'tree':
      return heartTree(used);
    case 'mushroom':
      return bigMushroom(variant);
    case 'shrooms':
      return smallShrooms(900 + variant);
    case 'pool':
      return poolTile(variant);
    case 'reeds':
      return reeds(variant);
    case 'cocoon':
      return cocoon(used);
    case 'web':
      return web(variant);
    case 'roots':
      return roots(1000 + variant);
    case 'log':
      return fallenLog(variant);
    case 'fireflies':
      return fireflies(1100 + variant);
    case 'altar':
      return altar(used);
    case 'pew':
      return pew(variant);
    case 'carpet':
      return carpet();
    case 'candelabra':
      return candelabra();
    case 'candles':
      return candleCluster(1400 + variant);
    case 'bookshelf':
      return bookshelf(variant);
    case 'lectern':
      return lectern(used);
    case 'papers':
      return papers(1500 + variant);
    case 'sarcophagus':
      return sarcophagus(used);
    case 'window':
      return stainedWindow(variant);
    case 'lightshaft':
      return lightshaft(variant);
    case 'mirror':
      return standingMirror(variant);
    case 'thread':
      return thread(variant);
    case 'knot':
      return knot(used);
    case 'monolith':
      return monolith(variant);
    case 'checker':
      return checker(variant);
    case 'rift':
      return rift(1600 + variant);
    case 'shard':
      return shard(variant);
    case 'lava':
      return lavaTile(variant);
    case 'anvil':
      return anvil(used);
    case 'pact':
      return pactStone(used);
    case 'cage':
      return soulCage(used);
    case 'spire':
      return spire(variant);
    case 'vent':
      return vent(1800 + variant);
    case 'chains':
      return chains(variant);
    case 'embers':
      return embers(1900 + variant);
    case 'scorch':
      return scorch(2000 + variant);
    case 'throne':
      return throne(used);
    case 'tapestry':
      return tapestry(variant);
    case 'rack':
      return weaponRack(used);
    case 'armorStand':
      return armorStand(used);
    case 'table':
      // Low 2 bits join the row; the rest pick the dish.
      return feastTable(variant & 3, variant >> 2);
    case 'gargoyle':
      return gargoyle(variant);
    case 'gold':
      return goldPile(2100 + variant);
    case 'goblet':
      return goblet(variant);
  }
}

// Built lazily and cached: a few dozen small SVGs per floor.
export function propSprite(kind: PropKind, variant: number, used = false): PropSprite {
  // Pools, lava, pews and the thread pick their art from a neighbour mask.
  const v =
    kind === 'pool' || kind === 'pew' || kind === 'thread' || kind === 'lava' ? variant : kind === 'table' ? variant % 12 : variant % VARIANTS;
  const key = `${kind}:${v}:${used ? 1 : 0}`;
  let s = cache.get(key);
  if (!s) {
    s = build(kind, v, used);
    cache.set(key, s);
  }
  return s;
}
