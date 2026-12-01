// Pixel-art sprites for monsters and items, built the same way as the knight
// (knightArt.ts): a small colour grid → <rect>s in an inline SVG → data URI,
// with the same auto-outline, on the same 20×20 grid so everything shares
// one pixel size and reads as one art set.
//
// Art is authored as ASCII maps — one character per pixel, looked up in a
// per-sprite palette ('.' = transparent). Each map is bottom-centred into the
// 20×20 frame, so sprites of different sizes all stand on the same ground line.

import { addOutline, buildStripSvg, toDataUri, type Grid } from './knightArt';

export const SPRITE_GRID = 20;
const OUTLINE = '#0c0d12';

type Palette = Record<string, string>;

interface SpriteDef {
  art: string[];
  palette: Palette;
  // Row (in the 20-row frame) the art's last row sits on.
  baseline: number;
  // Rows from the top of the art that move in the idle "breath" frame
  // (everything above the legs). 0 = static, single frame.
  breatheRows: number;
}

// ---------------------------------------------------------------------------
// Monsters

const GOBLIN: SpriteDef = {
  // Wiry green goblin: big ears, yellow eyes, toothy grin, ragged loincloth,
  // a short dagger held up in its right hand.
  palette: {
    G: '#6fa84a', // skin
    g: '#4a7a30', // skin shadow
    L: '#96cc6a', // skin highlight
    E: '#ffe04a', // eye
    P: '#1a1408', // pupil
    M: '#2a1410', // mouth
    T: '#f2ecd0', // teeth
    B: '#7a5230', // cloth
    b: '#523418', // cloth shadow
    D: '#d8dce4', // blade
    H: '#6a4a30', // hilt
  },
  art: [
    '......GGGG......',
    '....GGLLLLGG....',
    'g..GGGGGGGGGG..g',
    'Gg.GGGGGGGGGG.gG',
    '.GgGEEGGGGEEGgG.',
    '..gGEPGGGGPEGg..',
    '...GGGGGGGGGG...',
    '....GMTMMTMG.D..',
    '.....gGGGGg..D..',
    '...GGBBBBBBGGD..',
    '..GG.BBBBBB.GH..',
    '..Gg.bBBBBb.GG..',
    '.....GG..GG.....',
    '.....Gg..gG.....',
    '....gg....gg....',
  ],
  baseline: 18,
  breatheRows: 12,
};

const ORC: SpriteDef = {
  // Hulking orc: iron helm, red eyes, tusks, spiked pauldrons, leather harness
  // with a gold belt, and a hand-axe.
  palette: {
    O: '#b8603f', // skin
    o: '#86402a', // skin shadow
    l: '#d8845c', // skin highlight
    E: '#ff4a2a', // eye
    M: '#2a1212', // mouth
    W: '#efe6cc', // tusk
    K: '#4a4a56', // iron
    k: '#80808e', // iron highlight
    B: '#5a3c26', // leather
    b: '#3c2818', // leather shadow
    R: '#c8a432', // belt
    H: '#6a4a30', // axe handle
    A: '#c4c8d0', // axe head
    a: '#7e828c', // axe edge shadow
  },
  art: [
    '......KKKKKK........',
    '.....KkkkkkkK.......',
    '....KKKKKKKKKK...HAa',
    '....OOOOOOOOOO...HAA',
    '...oOEEOOOOEEOo..HAA',
    '...oOOOOllOOOOo..HAa',
    '...oOWMMMMMMWOo..H..',
    '....oWOOOOOOWo...H..',
    '..kKK.oOOOOo.KKk.H..',
    '.KKKOOBBBBBBOOKKKH..',
    '.OO.OOBbBBbBOO.OOH..',
    '.OO.OOBBBBBBOO.OOH..',
    '.oO..RRRRRRRR..OoH..',
    '.OO..bBBBBBBb..OO...',
    '......bb..bb........',
    '.....OOo..oOO.......',
    '....bbbb..bbbb......',
  ],
  baseline: 18,
  breatheRows: 14,
};

export const MONSTER_DEFS: Record<string, SpriteDef> = { Goblin: GOBLIN, Orc: ORC };

// ---------------------------------------------------------------------------
// Items — drawn a little smaller and sitting higher, since they float/bob.

const POTION: SpriteDef = {
  palette: {
    c: '#a07040', // cork
    G: '#d4ecf4', // glass
    g: '#86a8b8', // glass edge
    R: '#e0466e', // liquid
    r: '#a42850', // liquid shadow
    W: '#ffd6e2', // shine
  },
  art: [
    '...cccc...',
    '...gGGg...',
    '...gGGg...',
    '..gGGGGg..',
    '.gGRRRRGg.',
    'gGRRWRRRGg',
    'gRRWRRRRRg',
    'gRRRRRRRrg',
    'gRRRRRRrrg',
    '.gRRRRrrg.',
    '..gggggg..',
  ],
  baseline: 16,
  breatheRows: 0,
};

function scroll(seal: string, sealDark: string): SpriteDef {
  return {
    palette: {
      p: '#8a6838', // roll shadow
      P: '#c8a46a', // roll
      L: '#ecd6a4', // roll highlight
      S: '#ead7a8', // sheet
      k: '#9a7a4a', // writing
      X: seal,
      x: sealDark,
    },
    art: [
      '..pPPPPPPPp.',
      '.pPLLLLLLLPp',
      '..pPPPPPPPp.',
      '...SSSSSSS..',
      '...SkkkkSS..',
      '...SSSSSSS..',
      '...SkkkSSS..',
      '...SSXXxSS..',
      '...SSxXxSS..',
      '..pPPPPPPPp.',
      '.pPLLLLLLLPp',
      '..pPPPPPPPp.',
    ],
    baseline: 16,
    breatheRows: 0,
  };
}

const SWORD: SpriteDef = {
  palette: {
    L: '#f0f2f6', // blade light
    l: '#b8bcc8', // blade mid
    D: '#767a86', // blade edge
    G: '#d4ae3a', // guard
    h: '#6a4a30', // grip
    P: '#e0be4a', // pommel
  },
  art: [
    '..........LL',
    '.........LlD',
    '........LlD.',
    '.......LlD..',
    '......LlD...',
    '..G..LlD....',
    '...GLlD.....',
    '....GG......',
    '...h.G......',
    '..h...G.....',
    '.h..........',
    'P...........',
  ],
  baseline: 16,
  breatheRows: 0,
};

const ARMOR: SpriteDef = {
  palette: {
    B: '#8a5a32', // leather
    b: '#5e3a1e', // leather shadow
    L: '#b8885a', // highlight
    s: '#e0c090', // stitching
    G: '#c8a432', // buckle belt
  },
  art: [
    '..bB....Bb..',
    '.bBBb..bBBb.',
    'bBBBBBBBBBBb',
    'bBLBBBBBBLBb',
    '.bBBBssBBBb.',
    '..bBBssBBb..',
    '..bBBBBBBb..',
    '..bGGGGGGb..',
    '..bBBBBBBb..',
    '..bbbbbbbb..',
  ],
  baseline: 16,
  breatheRows: 0,
};

export const ITEM_DEFS: Record<string, SpriteDef> = {
  'Healing Potion': POTION,
  'Strength Scroll': scroll('#d23a2a', '#8a1e16'),
  'Warding Scroll': scroll('#3a7ad2', '#1e4a8a'),
  'Iron Sword': SWORD,
  'Leather Armor': ARMOR,
};

// ---------------------------------------------------------------------------
// Rendering

function placeArt(def: SpriteDef, shiftRows = 0): Grid {
  const grid: Grid = Array.from({ length: SPRITE_GRID }, () => Array.from({ length: SPRITE_GRID }, () => null));
  const h = def.art.length;
  const w = def.art[0].length;
  const top = def.baseline - h + 1;
  const left = Math.floor((SPRITE_GRID - w) / 2);
  // Breath frame: draw the legs first, then the upper body one row lower on
  // top of them, so the body squashes down onto planted feet.
  const order = [...def.art.keys()].sort((a, b) => {
    const aUpper = a < def.breatheRows ? 1 : 0;
    const bUpper = b < def.breatheRows ? 1 : 0;
    return aUpper - bUpper || a - b;
  });
  for (const r of order) {
    const dy = shiftRows && r < def.breatheRows ? shiftRows : 0;
    const row = def.art[r];
    for (let c = 0; c < w; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      const color = def.palette[ch];
      if (!color) throw new Error(`spriteArt: no palette entry for '${ch}'`);
      const y = top + r + dy;
      const x = left + c;
      if (y >= 0 && y < SPRITE_GRID && x >= 0 && x < SPRITE_GRID) grid[y][x] = color;
    }
  }
  addOutline(grid, OUTLINE);
  return grid;
}

export interface SpriteStrip {
  uri: string;
  frames: number;
}

function buildStrip(def: SpriteDef): SpriteStrip {
  const frames = def.breatheRows > 0 ? [placeArt(def), placeArt(def, 1)] : [placeArt(def)];
  return { uri: toDataUri(buildStripSvg(frames, SPRITE_GRID, SPRITE_GRID)), frames: frames.length };
}

function buildAll(defs: Record<string, SpriteDef>): Record<string, SpriteStrip> {
  return Object.fromEntries(Object.entries(defs).map(([name, def]) => [name, buildStrip(def)]));
}

// Built once at module load, like the knight strips.
const MONSTER_STRIPS = buildAll(MONSTER_DEFS);
const ITEM_STRIPS = buildAll(ITEM_DEFS);

export function monsterSprite(name: string): SpriteStrip | undefined {
  return MONSTER_STRIPS[name];
}

export function itemSprite(name: string): SpriteStrip | undefined {
  return ITEM_STRIPS[name];
}
