export type EntityId = string;

export type TileType = 'wall' | 'floor' | 'stairsDown';

export interface Tile {
  type: TileType;
}

export type Visibility = 'unseen' | 'remembered' | 'visible';

export interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Position {
  x: number;
  y: number;
}

// Set dressing placed per room (see dungeon/props.ts). Big pieces block
// movement like a wall but not sight; shrines, fountains and chests react
// when bumped. Ground decals (moss, rubble...) are purely visual.
export type PropKind =
  | 'statue'
  | 'shrine'
  | 'brazier'
  | 'fountain'
  | 'chest'
  | 'pillar'
  | 'urn'
  | 'banner'
  | 'moss'
  | 'grass'
  | 'fern'
  | 'flowers'
  | 'rubble'
  | 'bones'
  | 'crystal'
  // The Hollow (floor 2)
  | 'tree'
  | 'mushroom'
  | 'shrooms'
  | 'pool'
  | 'reeds'
  | 'cocoon'
  | 'web'
  | 'roots'
  | 'log'
  | 'fireflies'
  // The Nave (floor 3)
  | 'altar'
  | 'pew'
  | 'carpet'
  | 'candelabra'
  | 'candles'
  | 'bookshelf'
  | 'lectern'
  | 'papers'
  | 'sarcophagus'
  | 'window'
  | 'lightshaft'
  // The Coil (floor 4)
  | 'mirror'
  | 'thread'
  | 'knot'
  | 'monolith'
  | 'checker'
  | 'rift'
  | 'shard'
  // The Abyss (floor 5)
  | 'lava'
  | 'anvil'
  | 'pact'
  | 'cage'
  | 'spire'
  | 'vent'
  | 'chains'
  | 'embers'
  | 'scorch'
  // The Forsaken Keep (floor 6)
  | 'throne'
  | 'tapestry'
  | 'rack'
  | 'armorStand'
  | 'table'
  | 'gargoyle'
  | 'gold'
  | 'goblet';

export interface Prop {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  // Picks an art variant / mirroring / blessing type.
  variant: number;
  // Interactive props (shrine, fountain, chest) once spent.
  used?: boolean;
  // Mirrors: where their twin stands.
  link?: Position;
}

export interface DungeonLevel {
  width: number;
  height: number;
  tiles: Tile[][];
  rooms: Room[];
  playerStart: Position;
  stairsDown: Position;
  // Missing on floors from older saves.
  props?: Prop[];
}

export interface HealthComponent {
  hp: number;
  maxHp: number;
}

export interface CombatComponent {
  attack: number;
  defense: number;
}

export type AiBehavior = 'idle' | 'chasing';

export interface AiComponent {
  behavior: AiBehavior;
  sightRadius: number;
}

export type ItemKind = 'weapon' | 'armor' | 'potion' | 'scroll';

export interface ItemEffect {
  kind: 'heal' | 'damageBoost' | 'defenseBoost';
  amount: number;
}

export interface Item {
  id: EntityId;
  name: string;
  glyph: string;
  color: string;
  kind: ItemKind;
  effect?: ItemEffect;
  attackBonus?: number;
  defenseBonus?: number;
  // Consumables (potions/scrolls): how many are stacked in this slot.
  // Missing means 1 (older saves).
  count?: number;
  // Gear (weapon/armor): how many duplicates have been fused into it.
  // Shown as "+N"; each fuse raises the item's bonus. Missing means 0.
  fuseLevel?: number;
}

export interface LevelComponent {
  level: number;
  xp: number;
  xpToNext: number;
}

export interface Equipment {
  weapon?: Item;
  armor?: Item;
}

export type Facing = 'down' | 'up' | 'left' | 'right';
export type PlayerAction = 'idle' | 'walk' | 'attack' | 'dead';

export interface Entity {
  id: EntityId;
  pos: Position;
  glyph: string;
  color: string;
  name: string;
  isPlayer?: boolean;
  health?: HealthComponent;
  combat?: CombatComponent;
  ai?: AiComponent;
  inventory?: Item[];
  equipment?: Equipment;
  level?: LevelComponent;
  xpValue?: number;
  groundItem?: Item;
  // Player-only animation state (rendering concern, kept in reducer state
  // rather than component state so it survives re-renders/remounts and
  // stays the single source of truth for what the sprite should show).
  facing?: Facing;
  action?: PlayerAction;
  animKey?: number;
}

export type GameStatus = 'menu' | 'playing' | 'dead' | 'won';

export interface RunHistoryEntry {
  seed: number;
  depthReached: number;
  turnsTaken: number;
  causeOfDeath: string;
  date: string;
}

// The player's most recent hit, for the floating damage number. `key` is
// unique per hit so the popup animation replays even for repeat damage values.
export interface HitEvent {
  key: number;
  targetId: EntityId;
  pos: Position;
  amount: number;
  killed: boolean;
}

// The most recent pickup, for the floating label over the player.
export interface PickupEvent {
  key: number;
  pos: Position;
  text: string;
  tone: 'new' | 'stack' | 'fuse' | 'heal' | 'danger';
}

export interface GameState {
  status: GameStatus;
  seed: number;
  rngState: number;
  depth: number;
  turns: number;
  dungeon: DungeonLevel;
  visibility: Visibility[][];
  entities: Record<EntityId, Entity>;
  playerId: EntityId;
  log: string[];
  lastHit?: HitEvent;
  lastPickup?: PickupEvent;
}
