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
  }
}

// Built lazily and cached: a few dozen small SVGs per floor.
export function propSprite(kind: PropKind, variant: number, used = false): PropSprite {
  const v = variant % VARIANTS;
  const key = `${kind}:${v}:${used ? 1 : 0}`;
  let s = cache.get(key);
  if (!s) {
    s = build(kind, v, used);
    cache.set(key, s);
  }
  return s;
}
