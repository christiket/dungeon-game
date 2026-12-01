import type { DungeonLevel, Entity, Position } from './types';
import type { Rng } from './rng';
import { createId } from './id';
import { ITEM_TEMPLATES, instantiateItem } from './items';
import { getDepthTier } from './depthTier';

// Difficulty multiplier per level. Level 1 is deliberately soft — it's meant
// for building up a build, not surviving one — and it climbs sharply by the
// final level.
const TIER_BASE_SCALE = [0.85, 1.3, 1.9, 2.4, 2.9, 3.4];

export const ITEM_SPAWN_MULTIPLIER = 1.25;

function difficultyScale(depth: number): number {
  return TIER_BASE_SCALE[getDepthTier(depth)];
}

interface MonsterTemplate {
  name: string;
  glyph: string;
  color: string;
  hp: number;
  attack: number;
  defense: number;
  sightRadius: number;
  xpValue: number;
}

const MONSTER_TEMPLATES: MonsterTemplate[] = [
  { name: 'Goblin', glyph: 'g', color: '#8fbf60', hp: 8, attack: 3, defense: 1, sightRadius: 6, xpValue: 10 },
  { name: 'Orc', glyph: 'o', color: '#c25b3f', hp: 14, attack: 5, defense: 2, sightRadius: 6, xpValue: 20 },
];

function randomFloorTile(dungeon: DungeonLevel, rng: Rng, occupied: Set<string>): Position {
  for (let attempt = 0; attempt < 500; attempt++) {
    const room = rng.pick(dungeon.rooms);
    const x = rng.nextInt(room.x, room.x + room.w - 1);
    const y = rng.nextInt(room.y, room.y + room.h - 1);
    const key = `${x},${y}`;
    if (!occupied.has(key) && dungeon.tiles[y][x].type === 'floor') {
      return { x, y };
    }
  }
  return { ...dungeon.playerStart };
}

export function spawnMonsters(
  dungeon: DungeonLevel,
  rng: Rng,
  depth: number,
  occupied: Set<string>,
): Entity[] {
  const count = Math.min(2 + depth, 10);
  const entities: Entity[] = [];
  const scale = difficultyScale(depth);

  for (let i = 0; i < count; i++) {
    const templateIndex = rng.nextInt(0, Math.min(MONSTER_TEMPLATES.length - 1, Math.floor(depth / 2)));
    const template = MONSTER_TEMPLATES[templateIndex];
    const pos = randomFloorTile(dungeon, rng, occupied);
    occupied.add(`${pos.x},${pos.y}`);

    entities.push({
      id: createId('monster'),
      pos,
      glyph: template.glyph,
      color: template.color,
      name: template.name,
      health: { hp: Math.round(template.hp * scale), maxHp: Math.round(template.hp * scale) },
      combat: { attack: Math.round(template.attack * scale), defense: Math.round(template.defense * scale) },
      ai: { behavior: 'idle', sightRadius: template.sightRadius },
      xpValue: Math.round(template.xpValue * scale),
    });
  }

  return entities;
}

// A single monster of the first template (a goblin), scaled to the floor —
// e.g. bursting out of a cocoon.
export function spawnAmbusher(depth: number, pos: Position, id: string): Entity {
  const template = MONSTER_TEMPLATES[0];
  const scale = difficultyScale(depth);
  return {
    id,
    pos,
    glyph: template.glyph,
    color: template.color,
    name: template.name,
    health: { hp: Math.round(template.hp * scale), maxHp: Math.round(template.hp * scale) },
    combat: { attack: Math.round(template.attack * scale), defense: Math.round(template.defense * scale) },
    // Already awake and hunting.
    ai: { behavior: 'chasing', sightRadius: template.sightRadius },
    xpValue: Math.round(template.xpValue * scale),
  };
}

export function spawnItems(
  dungeon: DungeonLevel,
  rng: Rng,
  occupied: Set<string>,
): Entity[] {
  // Base 2–4 items per floor, boosted 25% (→ 3–5) so exploring pays off.
  const count = Math.round(rng.nextInt(2, 4) * ITEM_SPAWN_MULTIPLIER);
  const entities: Entity[] = [];

  for (let i = 0; i < count; i++) {
    const item = instantiateItem(rng.pick(ITEM_TEMPLATES));
    const pos = randomFloorTile(dungeon, rng, occupied);
    occupied.add(`${pos.x},${pos.y}`);

    entities.push({
      id: createId('grounditem'),
      pos,
      glyph: item.glyph,
      color: item.color,
      name: item.name,
      groundItem: item,
    });
  }

  return entities;
}
