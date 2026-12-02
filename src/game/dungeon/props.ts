// Room set dressing: turns bare BSP boxes into places worth walking into.
//
// Each room on a floor gets a theme — a guardian hall lined with statues, a
// shrine that grants a blessing, a fountain that heals, a storeroom with a
// chest, a pillared hall, an overgrown room — and corridors get the odd bit
// of rubble or moss. Big props block movement (not sight), so they also
// change how rooms are walked; every placement is checked so the floor stays
// fully connected.
//
// Generated once with the floor and stored in DungeonLevel.props, so it's
// saved with the run and the interactive pieces remember being used.

import type { DungeonLevel, Prop, PropKind, Room } from '../types';
import { Rng } from '../rng';
import { getDepthTier } from '../depthTier';

const BLOCKING: ReadonlySet<PropKind> = new Set([
  'statue',
  'shrine',
  'brazier',
  'fountain',
  'chest',
  'pillar',
  'urn',
  'tree',
  'mushroom',
  'pool',
  'cocoon',
  'log',
  'altar',
  'pew',
  'candelabra',
  'bookshelf',
  'lectern',
  'sarcophagus',
  'mirror',
  'knot',
  'monolith',
  'lava',
  'anvil',
  'pact',
  'cage',
  'spire',
  'throne',
  'rack',
  'armorStand',
  'table',
  'gargoyle',
]);
export const INTERACTIVE: ReadonlySet<PropKind> = new Set([
  'shrine',
  'fountain',
  'chest',
  'tree',
  'cocoon',
  'altar',
  'lectern',
  'sarcophagus',
  'mirror',
  'knot',
  'anvil',
  'pact',
  'cage',
  'throne',
  'rack',
  'armorStand',
]);

export function propBlocks(kind: PropKind): boolean {
  return BLOCKING.has(kind);
}

// --- Queries (used by movement, pathfinding, AI, spawning) -----------------

const blockedCache = new WeakMap<Prop[], Map<string, Prop>>();

function blockingIndex(dungeon: DungeonLevel): Map<string, Prop> {
  const props = dungeon.props;
  if (!props) return new Map();
  let index = blockedCache.get(props);
  if (!index) {
    // A cut-open cocoon is just a husk on the floor.
    const solid = props.filter((p) => BLOCKING.has(p.kind) && !(p.kind === 'cocoon' && p.used));
    index = new Map(solid.map((p) => [`${p.x},${p.y}`, p]));
    blockedCache.set(props, index);
  }
  return index;
}

// The solid prop standing on this tile, if any.
export function blockingPropAt(dungeon: DungeonLevel, x: number, y: number): Prop | undefined {
  return blockingIndex(dungeon).get(`${x},${y}`);
}

export function blockingPropKeys(dungeon: DungeonLevel): Set<string> {
  return new Set(blockingIndex(dungeon).keys());
}

export function replaceProp(dungeon: DungeonLevel, prop: Prop): DungeonLevel {
  return { ...dungeon, props: (dungeon.props ?? []).map((p) => (p.id === prop.id ? prop : p)) };
}

// --- Generation --------------------------------------------------------------

type Theme =
  | 'shrine'
  | 'fountain'
  | 'storeroom'
  | 'guardians'
  | 'pillars'
  | 'overgrown'
  | 'plain'
  | 'heartTree'
  | 'grove'
  | 'bog'
  | 'nest'
  | 'rootHall'
  | 'chancel'
  | 'nave'
  | 'scriptorium'
  | 'library'
  | 'crypt'
  | 'votive'
  | 'knotRoom'
  | 'mirrors'
  | 'henge'
  | 'opart'
  | 'rifted'
  | 'forge'
  | 'pactRoom'
  | 'prison'
  | 'magma'
  | 'spires'
  | 'scorched'
  | 'throneRoom'
  | 'armory'
  | 'banquet'
  | 'gallery'
  | 'treasury'
  | 'dusty';

const DECAL_KINDS: PropKind[] = [
  'moss',
  'grass',
  'fern',
  'flowers',
  'rubble',
  'bones',
  'crystal',
  'shrooms',
  'reeds',
  'web',
  'roots',
  'fireflies',
  'carpet',
  'candles',
  'papers',
  'lightshaft',
  'thread',
  'checker',
  'rift',
  'shard',
  'vent',
  'chains',
  'embers',
  'scorch',
  'gold',
  'goblet',
];

class Placer {
  props: Prop[] = [];
  private taken = new Set<string>(); // any prop
  private solid = new Set<string>(); // blocking props
  private floorCount: number;
  private dungeon: DungeonLevel;
  private rng: Rng;

  constructor(dungeon: DungeonLevel, rng: Rng) {
    this.dungeon = dungeon;
    this.rng = rng;
    let n = 0;
    for (const row of dungeon.tiles) for (const t of row) if (t.type !== 'wall') n++;
    this.floorCount = n;
  }

  private isFloor(x: number, y: number) {
    return this.dungeon.tiles[y]?.[x]?.type === 'floor';
  }

  private isReserved(x: number, y: number) {
    const { playerStart: s, stairsDown: d } = this.dungeon;
    // Keep the start, the stairs and the tiles around them clear.
    return Math.abs(x - s.x) + Math.abs(y - s.y) <= 1 || Math.abs(x - d.x) + Math.abs(y - d.y) <= 1;
  }

  // Every walkable tile still reachable from the start with `extra` blocked too?
  private staysConnected(extra: string): boolean {
    const { dungeon } = this;
    const start = dungeon.playerStart;
    const seen = new Set([`${start.x},${start.y}`]);
    const stack = [start];
    while (stack.length) {
      const p = stack.pop()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = p.x + dx;
        const y = p.y + dy;
        const k = `${x},${y}`;
        if (seen.has(k) || k === extra || this.solid.has(k)) continue;
        if (dungeon.tiles[y]?.[x] === undefined || dungeon.tiles[y][x].type === 'wall') continue;
        seen.add(k);
        stack.push({ x, y });
      }
    }
    return seen.size === this.floorCount - this.solid.size - 1;
  }

  add(kind: PropKind, x: number, y: number, variant = this.rng.nextInt(0, 7)): boolean {
    const k = `${x},${y}`;
    if (kind === 'banner' || kind === 'window' || kind === 'tapestry') {
      if (this.dungeon.tiles[y]?.[x]?.type !== 'wall' || this.taken.has(k)) return false;
    } else {
      if (!this.isFloor(x, y) || this.taken.has(k) || this.isReserved(x, y)) return false;
      if (BLOCKING.has(kind) && !this.staysConnected(k)) return false;
    }
    this.taken.add(k);
    if (BLOCKING.has(kind)) this.solid.add(k);
    this.props.push({ id: `prop-${this.props.length}`, kind, x, y, variant });
    return true;
  }

  // The red thread wins over any decal already on its tile.
  addThread(x: number, y: number, mask: number) {
    const k = `${x},${y}`;
    if (this.solid.has(k) || this.dungeon.tiles[y][x].type === 'stairsDown') return;
    this.props = this.props.filter((p) => !(p.x === x && p.y === y && DECAL_KINDS.includes(p.kind)));
    this.taken.add(k);
    this.props.push({ id: `prop-t${x}-${y}`, kind: 'thread', x, y, variant: mask });
  }

  // Ground decals sprinkled over a room's tiles, favouring the edges.
  scatter(room: Room, kinds: PropKind[], chance: number, edgeBias = 2) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        const edge = x === room.x || y === room.y || x === room.x + room.w - 1 || y === room.y + room.h - 1;
        if (this.rng.next() < chance * (edge ? edgeBias : 1)) this.add(this.rng.pick(kinds), x, y);
      }
    }
  }
}

// A tile right inside the room next to a corridor mouth: keep it free so
// solid props never plug a doorway.
function isDoorway(dungeon: DungeonLevel, room: Room, x: number, y: number): boolean {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx;
    const ny = y + dy;
    const inside = nx >= room.x && nx < room.x + room.w && ny >= room.y && ny < room.y + room.h;
    if (!inside && dungeon.tiles[ny]?.[nx] && dungeon.tiles[ny][nx].type !== 'wall') return true;
  }
  return false;
}

function center(room: Room) {
  return { x: Math.floor(room.x + room.w / 2), y: Math.floor(room.y + room.h / 2) };
}

// Banners hang on the wall above a room's top edge (torches take the corners).
function hangBanners(placer: Placer, dungeon: DungeonLevel, room: Room, xs: number[]) {
  for (const x of xs) {
    if (x <= room.x + 1 || x >= room.x + room.w - 2) continue;
    if (dungeon.tiles[room.y]?.[x]?.type === 'floor') placer.add('banner', x, room.y - 1);
  }
}

function dressShrine(placer: Placer, room: Room, rng: Rng) {
  const c = center(room);
  // Against the far (top) wall, like an altar, with braziers either side.
  const y = room.y;
  if (!placer.add('shrine', c.x, y, rng.nextInt(0, 1))) placer.add('shrine', c.x, c.y, rng.nextInt(0, 1));
  placer.add('brazier', c.x - 2, y);
  placer.add('brazier', c.x + 2, y);
  placer.add('brazier', c.x - 2, Math.min(room.y + room.h - 1, y + 2));
  placer.add('brazier', c.x + 2, Math.min(room.y + room.h - 1, y + 2));
  placer.scatter(room, ['moss', 'flowers', 'grass'], 0.12);
}

function dressFountain(placer: Placer, room: Room) {
  const c = center(room);
  if (!placer.add('fountain', c.x, c.y)) placer.add('fountain', c.x - 1, c.y - 1);
  placer.scatter(room, ['moss', 'moss', 'flowers', 'grass', 'fern'], 0.14);
}

function dressStoreroom(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const corners = [
    { x: room.x, y: room.y },
    { x: room.x + room.w - 1, y: room.y },
    { x: room.x, y: room.y + room.h - 1 },
    { x: room.x + room.w - 1, y: room.y + room.h - 1 },
  ].filter((p) => !isDoorway(dungeon, room, p.x, p.y));
  const shuffled = corners.sort(() => rng.next() - 0.5);
  // The chest sits along the top wall; urns crowd the corners.
  const chestX = room.x + 1 + rng.nextInt(0, Math.max(0, room.w - 3));
  if (!placer.add('chest', chestX, room.y)) {
    const spot = shuffled.shift();
    if (spot) placer.add('chest', spot.x, spot.y);
  }
  for (const spot of shuffled.slice(0, rng.nextInt(1, 3))) placer.add('urn', spot.x, spot.y);
  placer.scatter(room, ['rubble', 'bones', 'rubble'], 0.06);
}

function dressGuardians(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const statues: Array<[number, number]> = [];
  if (room.h >= room.w) {
    for (let y = room.y + 1; y < room.y + room.h - 1; y += 2) {
      statues.push([room.x, y], [room.x + room.w - 1, y]);
    }
  } else {
    for (let x = room.x + 1; x < room.x + room.w - 1; x += 2) {
      statues.push([x, room.y], [x, room.y + room.h - 1]);
    }
    hangBanners(
      placer,
      dungeon,
      room,
      statues.filter(([, y]) => y === room.y).map(([x]) => x + 1),
    );
  }
  for (const [x, y] of statues) if (!isDoorway(dungeon, room, x, y)) placer.add('statue', x, y, x < center(room).x ? 0 : 1);
  if (room.h >= room.w) hangBanners(placer, dungeon, room, [center(room).x]);
  placer.scatter(room, ['rubble', 'moss'], 0.05);
}

function dressPillars(placer: Placer, dungeon: DungeonLevel, room: Room) {
  for (let y = room.y + 1; y < room.y + room.h - 1; y += 3) {
    for (let x = room.x + 1; x < room.x + room.w - 1; x += 3) {
      if (!isDoorway(dungeon, room, x, y)) placer.add('pillar', x, y);
    }
  }
  placer.scatter(room, ['moss', 'grass', 'rubble'], 0.08);
}

function dressOvergrown(placer: Placer, room: Room) {
  placer.scatter(room, ['moss', 'moss', 'grass', 'grass', 'fern', 'flowers', 'crystal'], 0.16, 2.2);
}

function dressPlain(placer: Placer, room: Room) {
  placer.scatter(room, ['rubble', 'bones', 'moss', 'grass'], 0.05);
}

// --- The Hollow (floor 2): a buried grove the roots have taken back ---------

function interior(room: Room, rng: Rng) {
  return {
    x: room.x + 1 + rng.nextInt(0, Math.max(0, room.w - 3)),
    y: room.y + 1 + rng.nextInt(0, Math.max(0, room.h - 3)),
  };
}

// An ancient tree whose glowing fruit raises max HP, roots spreading out.
function dressHeartTree(placer: Placer, room: Room) {
  const c = center(room);
  if (!placer.add('tree', c.x, c.y)) placer.add('tree', c.x, c.y - 1);
  for (let y = c.y - 2; y <= c.y + 2; y++) {
    for (let x = c.x - 2; x <= c.x + 2; x++) {
      if (Math.abs(x - c.x) + Math.abs(y - c.y) <= 2) placer.add('roots', x, y);
    }
  }
  placer.scatter(room, ['shrooms', 'fireflies', 'moss', 'grass', 'fern'], 0.1);
}

// Giant glowing mushrooms; they light the room.
function dressGrove(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const count = Math.min(4, 1 + Math.floor((room.w * room.h) / 14));
  for (let i = 0, tries = 0; i < count && tries < 20; tries++) {
    const p = interior(room, rng);
    if (!isDoorway(dungeon, room, p.x, p.y) && placer.add('mushroom', p.x, p.y)) i++;
  }
  placer.scatter(room, ['shrooms', 'shrooms', 'moss', 'fireflies'], 0.13);
}

// A murky pool in the middle of the room: walk around it.
function dressBog(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const c = center(room);
  const w = Math.min(4, room.w - 3);
  const h = Math.min(3, room.h - 3);
  const x0 = c.x - Math.floor(w / 2);
  const y0 = c.y - Math.floor(h / 2);
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      // Nibble the corners so it reads as a pond, not a box.
      const corner = (x === x0 || x === x0 + w - 1) && (y === y0 || y === y0 + h - 1);
      if (corner && rng.nextBool(0.6)) continue;
      if (!isDoorway(dungeon, room, x, y)) placer.add('pool', x, y);
    }
  }
  for (let y = y0 - 1; y <= y0 + h; y++) {
    for (let x = x0 - 1; x <= x0 + w; x++) if (rng.nextBool(0.35)) placer.add('reeds', x, y);
  }
  placer.scatter(room, ['moss', 'grass', 'fireflies'], 0.08);
}

// Webbed corners and silk cocoons: cut one open for loot... or an ambush.
function dressNest(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const corners: Array<[number, number, number]> = [
    [room.x, room.y, 0],
    [room.x + room.w - 1, room.y, 1],
    [room.x, room.y + room.h - 1, 2],
    [room.x + room.w - 1, room.y + room.h - 1, 3],
  ];
  for (const [x, y, v] of corners) placer.add('web', x, y, v);
  const count = rng.nextInt(1, Math.min(3, Math.floor(room.w / 2)));
  for (let i = 0, tries = 0; i < count && tries < 20; tries++) {
    const p = interior(room, rng);
    if (!isDoorway(dungeon, room, p.x, p.y) && placer.add('cocoon', p.x, p.y)) i++;
  }
  placer.scatter(room, ['bones', 'web', 'rubble'], 0.06);
}

// Roots heaving up through the floor and fallen, mossy logs.
function dressRootHall(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  for (let i = 0, tries = 0; i < rng.nextInt(1, 2) && tries < 20; tries++) {
    const p = interior(room, rng);
    if (!isDoorway(dungeon, room, p.x, p.y) && placer.add('log', p.x, p.y)) i++;
  }
  placer.scatter(room, ['roots', 'roots', 'moss', 'shrooms'], 0.18, 1.5);
}

function dressHollowOvergrown(placer: Placer, room: Room) {
  placer.scatter(room, ['moss', 'grass', 'fern', 'shrooms', 'fireflies', 'roots'], 0.17, 2);
}

// --- The Nave (floor 3): a cathedral abandoned mid-service -------------------

// A carpet runner down one column (vertical) of the room.
function layCarpet(placer: Placer, room: Room, x: number, fromY: number) {
  for (let y = fromY; y < room.y + room.h; y++) placer.add('carpet', x, y, 0);
}

// Stained glass on the wall above the room, throwing coloured light below.
function glaze(placer: Placer, dungeon: DungeonLevel, room: Room, xs: number[]) {
  for (const x of xs) {
    // Torches hang one tile in from each corner; keep the glass clear of them.
    if (x <= room.x + 1 || x >= room.x + room.w - 2 || dungeon.tiles[room.y]?.[x]?.type !== 'floor') continue;
    if (placer.add('window', x, room.y - 1, x)) {
      for (let dy = 0; dy < 3; dy++) placer.add('lightshaft', x + Math.floor(dy / 2), room.y + dy, x + dy);
    }
  }
}

// The altar: pray for a blessing (+2 defense, +5 max HP). It wants the middle of the far
// wall, but a corridor often enters right there, so it slides along the wall
// (or into the room) until it finds a spot that blocks nothing.
function dressChancel(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  const spots = [0, -1, 1, -2, 2].flatMap((dx) => [
    { x: c.x + dx, y: room.y },
    { x: c.x + dx, y: room.y + 1 },
  ]);
  const at = spots.find((p) => p.x > room.x && p.x < room.x + room.w - 1 && !isDoorway(dungeon, room, p.x, p.y) && placer.add('altar', p.x, p.y));
  if (!at) return dressVotive(placer, dungeon, room);
  glaze(placer, dungeon, room, [at.x - 2, at.x + 2]);
  placer.add('candelabra', at.x - 1, at.y);
  placer.add('candelabra', at.x + 1, at.y);
  layCarpet(placer, room, at.x, at.y + 1);
  placer.scatter(room, ['candles', 'papers'], 0.05);
}

// Rows of pews either side of a carpeted aisle.
function dressNave(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const aisle = center(room).x;
  glaze(placer, dungeon, room, [aisle - 3, aisle, aisle + 3]);
  for (let y = room.y + 2; y < room.y + room.h - 1; y += 2) {
    for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
      if (x !== aisle && !isDoorway(dungeon, room, x, y)) placer.add('pew', x, y);
    }
  }
  layCarpet(placer, room, aisle, room.y);
  placer.scatter(room, ['papers', 'candles'], 0.04);
}

// Shelves along the walls, pages everywhere; `withLectern` puts the tome in.
function dressScriptorium(placer: Placer, dungeon: DungeonLevel, room: Room, withLectern: boolean) {
  for (let x = room.x; x < room.x + room.w; x++) {
    if (!isDoorway(dungeon, room, x, room.y)) placer.add('bookshelf', x, room.y);
  }
  if (room.h >= 6) {
    for (let y = room.y + 2; y < room.y + room.h - 1; y += 2) {
      if (!isDoorway(dungeon, room, room.x, y)) placer.add('bookshelf', room.x, y);
      if (!isDoorway(dungeon, room, room.x + room.w - 1, y)) placer.add('bookshelf', room.x + room.w - 1, y);
    }
  }
  if (withLectern) {
    const c = center(room);
    if (!placer.add('lectern', c.x, c.y)) placer.add('lectern', c.x, c.y + 1);
    placer.add('candles', c.x + 1, c.y);
  }
  placer.scatter(room, ['papers', 'papers', 'candles'], 0.12);
}

// Sarcophagi in a row, candles and old bones.
function dressCrypt(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  for (let x = room.x + 1; x < room.x + room.w - 1; x += 2) {
    if (!isDoorway(dungeon, room, x, c.y)) placer.add('sarcophagus', x, c.y);
  }
  placer.scatter(room, ['candles', 'bones', 'candles', 'rubble'], 0.1);
}

function dressVotive(placer: Placer, dungeon: DungeonLevel, room: Room) {
  for (const [x, y] of [
    [room.x, room.y],
    [room.x + room.w - 1, room.y],
  ]) {
    if (!isDoorway(dungeon, room, x, y)) placer.add('candelabra', x, y);
  }
  placer.scatter(room, ['candles', 'candles', 'papers'], 0.16, 2.4);
}

// --- The Coil (floor 4): a place that forgot itself ------------------------

function dressKnotRoom(placer: Placer, room: Room) {
  const c = center(room);
  if (!placer.add('knot', c.x, c.y)) placer.add('knot', c.x, c.y - 1);
  placer.scatter(room, ['shard', 'rift'], 0.06);
}

function dressMirrorRoom(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  for (const dx of [0, -1, 1, -2, 2]) {
    if (!isDoorway(dungeon, room, c.x + dx, room.y) && placer.add('mirror', c.x + dx, room.y)) break;
  }
  placer.scatter(room, ['shard', 'checker'], 0.05);
}

// A ring of rune-cut monoliths around a crack of white light.
function dressHenge(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  placer.add('rift', c.x, c.y);
  for (const [dx, dy] of [
    [-2, -2],
    [0, -2],
    [2, -2],
    [-2, 0],
    [2, 0],
    [-2, 2],
    [0, 2],
    [2, 2],
  ]) {
    if (!isDoorway(dungeon, room, c.x + dx, c.y + dy)) placer.add('monolith', c.x + dx, c.y + dy);
  }
  placer.scatter(room, ['shard'], 0.05);
}

// Black-and-white checkerboard floor with shards hanging in the air.
function dressOpArt(placer: Placer, room: Room) {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) placer.add('checker', x, y, (x + y) % 2);
  }
  placer.scatter(room, ['shard'], 0.08);
}

// Lay a red thread from near the start to the Knot, along the walking route.
function spinThread(placer: Placer, dungeon: DungeonLevel) {
  const knot = placer.props.find((p) => p.kind === 'knot');
  if (!knot) return;
  const solid = new Set(placer.props.filter((p) => propBlocks(p.kind)).map((p) => `${p.x},${p.y}`));
  const start = dungeon.playerStart;
  const prev = new Map<string, string | null>([[`${start.x},${start.y}`, null]]);
  const queue = [start];
  let end: string | null = null;
  for (let i = 0; i < queue.length && !end; i++) {
    const p = queue[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = p.x + dx;
      const y = p.y + dy;
      const k = `${x},${y}`;
      if (prev.has(k) || dungeon.tiles[y]?.[x]?.type === undefined || dungeon.tiles[y][x].type === 'wall') continue;
      if (x === knot.x && y === knot.y) {
        end = `${p.x},${p.y}`;
        break;
      }
      if (solid.has(k)) continue;
      prev.set(k, `${p.x},${p.y}`);
      queue.push({ x, y });
    }
  }
  const path: Array<{ x: number; y: number }> = [];
  for (let k = end; k; k = prev.get(k) ?? null) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
  }
  path.push({ x: knot.x, y: knot.y });
  // Each piece remembers which neighbours it joins (N=1, E=2, S=4, W=8).
  const dir = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    b.y < a.y ? 1 : b.x > a.x ? 2 : b.y > a.y ? 4 : 8;
  for (let i = 0; i < path.length - 1; i++) {
    let mask = dir(path[i], path[i + 1]);
    if (i > 0) mask |= dir(path[i], path[i - 1]);
    placer.addThread(path[i].x, path[i].y, mask);
  }
}

// Link mirrors in pairs: step into one, come out of its twin.
function pairMirrors(placer: Placer) {
  const mirrors = placer.props.filter((p) => p.kind === 'mirror');
  for (let i = 0; i + 1 < mirrors.length; i += 2) {
    const [a, b] = [mirrors[i], mirrors[i + 1]];
    a.link = { x: b.x, y: b.y };
    b.link = { x: a.x, y: a.y };
    a.variant = b.variant = i / 2;
  }
}

// --- The Abyss (floor 5): the world's underside, cracking open over fire -----

// The forge: temper your gear on the anvil, by the light of a vent.
function dressForge(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, -1],
  ]) {
    if (!isDoorway(dungeon, room, c.x + dx, c.y + dy) && placer.add('anvil', c.x + dx, c.y + dy)) break;
  }
  placer.add('vent', c.x - 2, c.y);
  placer.add('vent', c.x + 2, c.y);
  placer.scatter(room, ['embers', 'scorch', 'chains'], 0.12);
}

// The pact stone against the far wall, ringed by scorch marks.
function dressPactRoom(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  for (const dx of [0, -1, 1, -2, 2]) {
    if (!isDoorway(dungeon, room, c.x + dx, room.y) && placer.add('pact', c.x + dx, room.y)) break;
  }
  placer.scatter(room, ['scorch', 'scorch', 'embers', 'bones'], 0.14);
}

// Cages along the walls, each holding a soul.
function dressPrison(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const spots: Array<[number, number]> = [];
  for (let x = room.x; x < room.x + room.w; x += 2) spots.push([x, room.y]);
  for (const [x, y] of spots.slice(0, rng.nextInt(1, 3))) {
    if (!isDoorway(dungeon, room, x, y)) placer.add('cage', x, y);
  }
  placer.scatter(room, ['chains', 'chains', 'bones', 'scorch'], 0.12);
}

// A fissure of magma wandering across the room.
function dressMagma(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const horizontal = room.w >= room.h;
  if (horizontal) {
    let y = room.y + 1 + rng.nextInt(0, Math.max(0, room.h - 3));
    for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
      if (!isDoorway(dungeon, room, x, y)) placer.add('lava', x, y);
      if (rng.nextBool(0.3)) {
        const ny = Math.max(room.y + 1, Math.min(room.y + room.h - 2, y + (rng.nextBool() ? 1 : -1)));
        if (ny !== y && !isDoorway(dungeon, room, x, ny)) placer.add('lava', x, ny);
        y = ny;
      }
    }
  } else {
    let x = room.x + 1 + rng.nextInt(0, Math.max(0, room.w - 3));
    for (let y = room.y + 1; y < room.y + room.h - 1; y++) {
      if (!isDoorway(dungeon, room, x, y)) placer.add('lava', x, y);
      if (rng.nextBool(0.3)) {
        const nx = Math.max(room.x + 1, Math.min(room.x + room.w - 2, x + (rng.nextBool() ? 1 : -1)));
        if (nx !== x && !isDoorway(dungeon, room, nx, y)) placer.add('lava', nx, y);
        x = nx;
      }
    }
  }
  placer.scatter(room, ['embers', 'scorch', 'vent'], 0.1);
}

function dressSpires(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const count = Math.min(5, 1 + Math.floor((room.w * room.h) / 12));
  for (let i = 0, tries = 0; i < count && tries < 30; tries++) {
    const p = interior(room, rng);
    if (!isDoorway(dungeon, room, p.x, p.y) && placer.add('spire', p.x, p.y)) i++;
  }
  placer.scatter(room, ['embers', 'scorch'], 0.08);
}

// --- The Forsaken Keep (floor 6): a fallen king's hall, still guarded --------

function wallHang(placer: Placer, dungeon: DungeonLevel, room: Room, kind: PropKind, xs: number[]) {
  for (const x of xs) {
    if (x <= room.x + 1 || x >= room.x + room.w - 2 || dungeon.tiles[room.y]?.[x]?.type !== 'floor') continue;
    placer.add(kind, x, room.y - 1, x);
  }
}

// The throne on the far wall, a carpet to it, gargoyles keeping watch.
function dressThroneRoom(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  const spots = [0, -1, 1, -2, 2].flatMap((dx) => [
    { x: c.x + dx, y: room.y },
    { x: c.x + dx, y: room.y + 1 },
  ]);
  const at = spots.find((p) => p.x > room.x && p.x < room.x + room.w - 1 && !isDoorway(dungeon, room, p.x, p.y) && placer.add('throne', p.x, p.y));
  if (!at) return dressGallery(placer, dungeon, room);
  wallHang(placer, dungeon, room, 'tapestry', [at.x - 2, at.x + 2]);
  placer.add('gargoyle', at.x - 1, at.y + 1);
  placer.add('gargoyle', at.x + 1, at.y + 1);
  layCarpet(placer, room, at.x, at.y + 1);
  placer.scatter(room, ['gold', 'rubble'], 0.05);
}

// Weapon racks and armour stands along the top wall, one item each.
function dressArmory(placer: Placer, dungeon: DungeonLevel, room: Room) {
  let i = 0;
  for (let x = room.x; x < room.x + room.w; x++) {
    if (isDoorway(dungeon, room, x, room.y)) continue;
    if (placer.add(i % 2 === 0 ? 'rack' : 'armorStand', x, room.y)) i++;
    if (i >= 3) break;
    x++;
  }
  wallHang(placer, dungeon, room, 'banner', [center(room).x]);
  placer.scatter(room, ['rubble', 'bones'], 0.06);
}

// A long feast table down the middle, left to rot.
function dressBanquet(placer: Placer, dungeon: DungeonLevel, room: Room) {
  const c = center(room);
  for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
    if (!isDoorway(dungeon, room, x, c.y)) placer.add('table', x, c.y, x);
  }
  placer.add('candelabra', room.x, room.y);
  placer.add('candelabra', room.x + room.w - 1, room.y);
  wallHang(placer, dungeon, room, 'tapestry', [c.x]);
  placer.scatter(room, ['goblet', 'bones', 'goblet'], 0.1);
}

function dressGallery(placer: Placer, dungeon: DungeonLevel, room: Room) {
  for (let x = room.x + 1; x < room.x + room.w - 1; x += 2) {
    if (!isDoorway(dungeon, room, x, room.y)) placer.add('gargoyle', x, room.y, x);
    if (room.h >= 5 && !isDoorway(dungeon, room, x, room.y + room.h - 1)) placer.add('gargoyle', x, room.y + room.h - 1, x + 1);
  }
  placer.scatter(room, ['web', 'rubble'], 0.06);
}

function dressTreasury(placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) {
  const chestX = room.x + 1 + rng.nextInt(0, Math.max(0, room.w - 3));
  if (!isDoorway(dungeon, room, chestX, room.y)) placer.add('chest', chestX, room.y);
  for (const [x, y] of [
    [room.x, room.y + room.h - 1],
    [room.x + room.w - 1, room.y + room.h - 1],
  ]) {
    if (!isDoorway(dungeon, room, x, y)) placer.add('urn', x, y);
  }
  placer.scatter(room, ['gold', 'gold', 'goblet'], 0.22, 1.6);
}

interface FloorRecipe {
  // Themes claimed in order: [theme, fits room?, how many].
  claims: Array<[Theme, (r: Room) => boolean, number]>;
  dress: (theme: Theme, placer: Placer, dungeon: DungeonLevel, room: Room, rng: Rng) => void;
  corridor: PropKind[];
  // Floor-wide touches once every room is dressed.
  finish?: (placer: Placer, dungeon: DungeonLevel) => void;
}

const OUTER_HALLS: FloorRecipe = {
  claims: [
    ['shrine', (r) => r.w >= 5 && r.h >= 4, 1],
    ['fountain', (r) => r.w >= 4 && r.h >= 4, 1],
    ['storeroom', (r) => r.w >= 4 && r.h >= 3, 2],
    ['guardians', (r) => Math.max(r.w, r.h) >= 6 && Math.min(r.w, r.h) >= 4, 2],
    ['pillars', (r) => r.w >= 7 && r.h >= 7, 1],
    ['overgrown', () => true, 3],
  ],
  dress(theme, placer, dungeon, room, rng) {
    switch (theme) {
      case 'shrine':
        return dressShrine(placer, room, rng);
      case 'fountain':
        return dressFountain(placer, room);
      case 'storeroom':
        return dressStoreroom(placer, dungeon, room, rng);
      case 'guardians':
        return dressGuardians(placer, dungeon, room);
      case 'pillars':
        return dressPillars(placer, dungeon, room);
      case 'overgrown':
        return dressOvergrown(placer, room);
      default:
        return dressPlain(placer, room);
    }
  },
  corridor: ['moss', 'moss', 'rubble', 'grass'],
};

const THE_HOLLOW: FloorRecipe = {
  claims: [
    ['heartTree', (r) => r.w >= 5 && r.h >= 5, 1],
    ['bog', (r) => r.w >= 6 && r.h >= 5, 1],
    ['nest', (r) => r.w >= 4 && r.h >= 4, 2],
    ['grove', (r) => r.w >= 4 && r.h >= 4, 2],
    ['rootHall', (r) => r.w >= 4 && r.h >= 3, 2],
    ['overgrown', () => true, 4],
  ],
  dress(theme, placer, dungeon, room, rng) {
    switch (theme) {
      case 'heartTree':
        return dressHeartTree(placer, room);
      case 'grove':
        return dressGrove(placer, dungeon, room, rng);
      case 'bog':
        return dressBog(placer, dungeon, room, rng);
      case 'nest':
        return dressNest(placer, dungeon, room, rng);
      case 'rootHall':
        return dressRootHall(placer, dungeon, room, rng);
      case 'overgrown':
        return dressHollowOvergrown(placer, room);
      default:
        return placer.scatter(room, ['moss', 'roots', 'shrooms', 'grass'], 0.08);
    }
  },
  corridor: ['roots', 'moss', 'shrooms', 'moss', 'fireflies'],
};

const THE_NAVE: FloorRecipe = {
  claims: [
    ['chancel', (r) => r.w >= 5 && r.h >= 4, 1],
    ['scriptorium', (r) => r.w >= 5 && r.h >= 4, 1],
    ['nave', (r) => r.w >= 6 && r.h >= 6, 2],
    ['crypt', (r) => r.w >= 5 && r.h >= 3, 2],
    ['library', (r) => r.w >= 4 && r.h >= 4, 1],
    ['votive', () => true, 3],
  ],
  dress(theme, placer, dungeon, room) {
    switch (theme) {
      case 'chancel':
        return dressChancel(placer, dungeon, room);
      case 'nave':
        return dressNave(placer, dungeon, room);
      case 'scriptorium':
        return dressScriptorium(placer, dungeon, room, true);
      case 'library':
        return dressScriptorium(placer, dungeon, room, false);
      case 'crypt':
        return dressCrypt(placer, dungeon, room);
      case 'votive':
        return dressVotive(placer, dungeon, room);
      default:
        return placer.scatter(room, ['papers', 'candles', 'rubble'], 0.05);
    }
  },
  corridor: ['papers', 'rubble', 'candles', 'papers'],
};

const THE_COIL: FloorRecipe = {
  claims: [
    ['knotRoom', (r) => r.w >= 4 && r.h >= 4, 1],
    ['mirrors', (r) => r.w >= 4, 4],
    ['henge', (r) => r.w >= 6 && r.h >= 6, 1],
    ['opart', (r) => r.w >= 4 && r.h >= 4, 2],
    ['rifted', () => true, 4],
  ],
  dress(theme, placer, dungeon, room) {
    switch (theme) {
      case 'knotRoom':
        return dressKnotRoom(placer, room);
      case 'mirrors':
        return dressMirrorRoom(placer, dungeon, room);
      case 'henge':
        return dressHenge(placer, dungeon, room);
      case 'opart':
        return dressOpArt(placer, room);
      case 'rifted':
        return placer.scatter(room, ['rift', 'shard', 'shard'], 0.07);
      default:
        return placer.scatter(room, ['shard', 'rubble'], 0.04);
    }
  },
  corridor: ['shard', 'rubble', 'rift'],
  finish(placer, dungeon) {
    pairMirrors(placer);
    spinThread(placer, dungeon);
  },
};

const THE_ABYSS: FloorRecipe = {
  claims: [
    ['forge', (r) => r.w >= 5 && r.h >= 4, 1],
    ['pactRoom', (r) => r.w >= 4 && r.h >= 4, 1],
    ['prison', (r) => r.w >= 4 && r.h >= 3, 2],
    ['magma', (r) => r.w >= 5 && r.h >= 5, 2],
    ['spires', (r) => r.w >= 4 && r.h >= 4, 2],
    ['scorched', () => true, 4],
  ],
  dress(theme, placer, dungeon, room, rng) {
    switch (theme) {
      case 'forge':
        return dressForge(placer, dungeon, room);
      case 'pactRoom':
        return dressPactRoom(placer, dungeon, room);
      case 'prison':
        return dressPrison(placer, dungeon, room, rng);
      case 'magma':
        return dressMagma(placer, dungeon, room, rng);
      case 'spires':
        return dressSpires(placer, dungeon, room, rng);
      case 'scorched':
        return placer.scatter(room, ['embers', 'scorch', 'vent', 'chains'], 0.1);
      default:
        return placer.scatter(room, ['scorch', 'embers'], 0.05);
    }
  },
  corridor: ['embers', 'scorch', 'chains', 'embers'],
};

const THE_KEEP: FloorRecipe = {
  claims: [
    ['throneRoom', (r) => r.w >= 5 && r.h >= 5, 1],
    ['armory', (r) => r.w >= 5 && r.h >= 3, 1],
    ['treasury', (r) => r.w >= 4 && r.h >= 4, 1],
    ['banquet', (r) => r.w >= 6 && r.h >= 4, 2],
    ['gallery', (r) => r.w >= 5 && r.h >= 3, 2],
    ['dusty', () => true, 4],
  ],
  dress(theme, placer, dungeon, room, rng) {
    switch (theme) {
      case 'throneRoom':
        return dressThroneRoom(placer, dungeon, room);
      case 'armory':
        return dressArmory(placer, dungeon, room);
      case 'treasury':
        return dressTreasury(placer, dungeon, room, rng);
      case 'banquet':
        return dressBanquet(placer, dungeon, room);
      case 'gallery':
        return dressGallery(placer, dungeon, room);
      default:
        return placer.scatter(room, ['web', 'rubble', 'bones'], 0.06);
    }
  },
  corridor: ['web', 'rubble', 'bones', 'rubble'],
};

// Every floor's recipe, by tier.
const RECIPES: Record<number, FloorRecipe> = { 0: OUTER_HALLS, 1: THE_HOLLOW, 2: THE_NAVE, 3: THE_COIL, 4: THE_ABYSS, 5: THE_KEEP };

export function generateProps(dungeon: DungeonLevel, seed: number, depth: number): Prop[] {
  const recipe = RECIPES[getDepthTier(depth)];
  if (!recipe) return [];
  // Own stream, so dressing never shifts where monsters and items spawn.
  const rng = new Rng(seed * 31 + depth * 7919 + 4242);
  const placer = new Placer(dungeon, rng);

  const rooms = dungeon.rooms.map((room, index) => ({ room, index }));
  const startRoom = rooms[0];
  const pool = rooms.slice(1).sort(() => rng.next() - 0.5);
  const themes = new Map<number, Theme>();

  // Rare, rewarding rooms are claimed first, then the looks.
  for (const [theme, fits, count] of recipe.claims) {
    let left = count;
    for (const { room, index } of pool) {
      if (left <= 0) break;
      if (themes.has(index) || !fits(room)) continue;
      themes.set(index, theme);
      left--;
    }
  }

  for (const { room, index } of [...rooms.slice(1), startRoom]) {
    const theme = index === startRoom.index ? 'plain' : (themes.get(index) ?? 'plain');
    recipe.dress(theme, placer, dungeon, room, rng);
  }

  recipe.finish?.(placer, dungeon);

  // Corridors: the odd bit of dressing.
  const inRoom = (x: number, y: number) =>
    dungeon.rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (let y = 0; y < dungeon.height; y++) {
    for (let x = 0; x < dungeon.width; x++) {
      if (dungeon.tiles[y][x].type !== 'floor' || inRoom(x, y)) continue;
      if (rng.next() < 0.07) placer.add(rng.pick(recipe.corridor), x, y);
    }
  }

  return placer.props;
}

export function isDecal(kind: PropKind): boolean {
  return DECAL_KINDS.includes(kind);
}
