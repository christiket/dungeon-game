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

const BLOCKING: ReadonlySet<PropKind> = new Set(['statue', 'shrine', 'brazier', 'fountain', 'chest', 'pillar', 'urn']);
export const INTERACTIVE: ReadonlySet<PropKind> = new Set(['shrine', 'fountain', 'chest']);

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
    index = new Map(props.filter((p) => BLOCKING.has(p.kind)).map((p) => [`${p.x},${p.y}`, p]));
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

type Theme = 'shrine' | 'fountain' | 'storeroom' | 'guardians' | 'pillars' | 'overgrown' | 'plain';

const DECAL_KINDS: PropKind[] = ['moss', 'grass', 'fern', 'flowers', 'rubble', 'bones', 'crystal'];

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
    if (kind === 'banner') {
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

// Floors that get dressed so far (tier index). Floor 1 first; the rest stay
// bare until this has been tried out.
const DRESSED_TIERS = new Set([0]);

export function generateProps(dungeon: DungeonLevel, seed: number, depth: number): Prop[] {
  if (!DRESSED_TIERS.has(getDepthTier(depth))) return [];
  // Own stream, so dressing never shifts where monsters and items spawn.
  const rng = new Rng(seed * 31 + depth * 7919 + 4242);
  const placer = new Placer(dungeon, rng);

  const rooms = dungeon.rooms.map((room, index) => ({ room, index }));
  const startRoom = rooms[0];
  const pool = rooms.slice(1).sort(() => rng.next() - 0.5);
  const themes = new Map<number, Theme>();

  const claim = (theme: Theme, fits: (r: Room) => boolean, count: number) => {
    for (const { room, index } of pool) {
      if (count <= 0) return;
      if (themes.has(index) || !fits(room)) continue;
      themes.set(index, theme);
      count--;
    }
  };

  // Rare, rewarding rooms first, then the looks.
  claim('shrine', (r) => r.w >= 5 && r.h >= 4, 1);
  claim('fountain', (r) => r.w >= 4 && r.h >= 4, 1);
  claim('storeroom', (r) => r.w >= 4 && r.h >= 3, 2);
  claim('guardians', (r) => Math.max(r.w, r.h) >= 6 && Math.min(r.w, r.h) >= 4, 2);
  claim('pillars', (r) => r.w >= 7 && r.h >= 7, 1);
  claim('overgrown', () => true, 3);

  for (const { room, index } of [...rooms.slice(1), startRoom]) {
    const theme = index === startRoom.index ? 'plain' : (themes.get(index) ?? 'plain');
    switch (theme) {
      case 'shrine':
        dressShrine(placer, room, rng);
        break;
      case 'fountain':
        dressFountain(placer, room);
        break;
      case 'storeroom':
        dressStoreroom(placer, dungeon, room, rng);
        break;
      case 'guardians':
        dressGuardians(placer, dungeon, room);
        break;
      case 'pillars':
        dressPillars(placer, dungeon, room);
        break;
      case 'overgrown':
        dressOvergrown(placer, room);
        break;
      default:
        dressPlain(placer, room);
    }
  }

  // Corridors: the odd patch of moss or a few stones.
  const inRoom = (x: number, y: number) =>
    dungeon.rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (let y = 0; y < dungeon.height; y++) {
    for (let x = 0; x < dungeon.width; x++) {
      if (dungeon.tiles[y][x].type !== 'floor' || inRoom(x, y)) continue;
      if (rng.next() < 0.06) placer.add(rng.pick(['moss', 'moss', 'rubble', 'grass']), x, y);
    }
  }

  return placer.props;
}

export function isDecal(kind: PropKind): boolean {
  return DECAL_KINDS.includes(kind);
}
