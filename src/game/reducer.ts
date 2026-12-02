import type { DungeonLevel, Entity, Facing, GameState, PickupEvent, Prop } from './types';
import type { GameAction, Direction } from './actions';
import { Rng } from './rng';
import { generateDungeon } from './dungeon/generateBsp';
import { INTERACTIVE, blockingPropAt, blockingPropKeys, generateProps, replaceProp } from './dungeon/props';
import { computeVisibility, createUnseenGrid } from './fov/bresenham';
import { spawnAmbusher, spawnMonsters, spawnItems } from './spawn';
import { calculateDamage } from './combat';
import { decideMonsterMove } from './ai';
import { grantXp, createLevelComponent } from './leveling';
import { ITEM_TEMPLATES, addItemToPlayer, consumeItem, displayName, equipItem, fuse, instantiateItem, mergeDuplicates } from './items';
import { MAX_DEPTH } from './depthTier';

const MAP_WIDTH = 50;
const MAP_HEIGHT = 30;
const VIEW_RADIUS = 8;
// Chance that a slain monster leaves an item behind on its tile.
export const MONSTER_DROP_CHANCE = 0.25;

function createPlayer(pos: { x: number; y: number }): Entity {
  return {
    id: 'player',
    pos,
    glyph: '@',
    color: '#ffe066',
    name: 'You',
    isPlayer: true,
    health: { hp: 30, maxHp: 30 },
    combat: { attack: 5, defense: 2 },
    inventory: [],
    equipment: {},
    level: createLevelComponent(),
    facing: 'down',
    action: 'idle',
    animKey: 0,
  };
}

function directionToFacing(direction: Direction): Facing {
  if (direction.dx > 0) return 'right';
  if (direction.dx < 0) return 'left';
  return direction.dy > 0 ? 'down' : 'up';
}

// Builds a brand-new floor. When descending, `carryOverPlayer` preserves the
// player's stats/inventory/level while relocating them to the new floor's
// start tile — only the map and its monsters/items are regenerated.
function buildLevel(seed: number, depth: number, carryOverPlayer?: Entity): GameState {
  const rng = new Rng(seed + depth * 7919);
  const bare = generateDungeon(MAP_WIDTH, MAP_HEIGHT, rng);
  const dungeon = { ...bare, props: generateProps(bare, seed, depth) };
  const player: Entity = carryOverPlayer
    ? { ...carryOverPlayer, pos: { ...dungeon.playerStart } }
    : createPlayer({ ...dungeon.playerStart });

  // Nothing spawns inside a statue or a chest.
  const occupied = new Set<string>([`${player.pos.x},${player.pos.y}`, ...blockingPropKeys(dungeon)]);
  const monsters = spawnMonsters(dungeon, rng, depth, occupied);
  const items = spawnItems(dungeon, rng, occupied);

  const entities: Record<string, Entity> = { [player.id]: player };
  for (const entity of [...monsters, ...items]) entities[entity.id] = entity;

  const visibility = computeVisibility(
    dungeon,
    player.pos,
    VIEW_RADIUS,
    createUnseenGrid(MAP_WIDTH, MAP_HEIGHT),
  );

  return {
    status: 'playing',
    seed,
    rngState: rng.state,
    depth,
    turns: 0,
    dungeon,
    visibility,
    entities,
    playerId: player.id,
    log: [depth === 1 ? 'You descend into the dungeon.' : `You descend to depth ${depth}.`],
  };
}

export function createInitialState(): GameState {
  return { ...buildLevel(1, 1), status: 'menu', log: [] };
}

function isWalkable(dungeon: DungeonLevel, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= dungeon.width || y >= dungeon.height) return false;
  return dungeon.tiles[y][x].type !== 'wall' && !blockingPropAt(dungeon, x, y);
}

function findMonsterAt(entities: Record<string, Entity>, x: number, y: number): Entity | undefined {
  return Object.values(entities).find((e) => !e.isPlayer && e.health && e.pos.x === x && e.pos.y === y);
}

function findGroundItemAt(entities: Record<string, Entity>, x: number, y: number): Entity | undefined {
  return Object.values(entities).find((e) => e.groundItem && e.pos.x === x && e.pos.y === y);
}

function resolveMonsterTurns(state: GameState): GameState {
  let entities = state.entities;
  const log = [...state.log];
  let rngCounter = state.turns * 97;

  const monsterIds = Object.values(entities)
    .filter((e) => !e.isPlayer && e.health && e.ai)
    .map((e) => e.id);

  for (const monsterId of monsterIds) {
    const monster = entities[monsterId];
    if (!monster || !monster.health || monster.health.hp <= 0) continue;

    const player = entities[state.playerId];
    if (!player.health || player.health.hp <= 0) break;

    const candidates = decideMonsterMove(monster, player, state.dungeon);

    for (const move of candidates) {
      const targetX = monster.pos.x + move.dx;
      const targetY = monster.pos.y + move.dy;

      if (targetX === player.pos.x && targetY === player.pos.y) {
        const rng = new Rng(state.rngState + rngCounter);
        rngCounter += 1;
        const damage = calculateDamage(monster, player, rng);
        log.push(`The ${monster.name} hits you for ${damage} damage.`);
        entities = {
          ...entities,
          [player.id]: { ...player, health: { ...player.health, hp: player.health.hp - damage } },
        };
        break;
      }

      if (isWalkable(state.dungeon, targetX, targetY) && !findMonsterAt(entities, targetX, targetY)) {
        entities = { ...entities, [monster.id]: { ...monster, pos: { x: targetX, y: targetY } } };
        break;
      }
    }
  }

  return { ...state, entities, log };
}

// Marks the player dead but deliberately does NOT flip `status` yet — the
// game screen swaps to GameOverScreen the instant status is 'dead' with no
// transitional frame, so status changes only once the collapse animation
// has had time to play (see FINALIZE_DEATH, dispatched by a timer in
// KnightSprite). This function only sets the animation state and blocks
// further input (via the isDying check below); it's still pure — no I/O.
function markPlayerDead(state: GameState): GameState {
  const player = state.entities[state.playerId];
  const deadPlayer: Entity = { ...player, action: 'dead', animKey: (player.animKey ?? 0) + 1 };
  return {
    ...state,
    entities: { ...state.entities, [player.id]: deadPlayer },
    log: [...state.log, 'You have died.'],
  };
}

// Pure state transition only — recording run history and clearing the save
// are I/O side effects, handled by GameProvider's effect instead. Keeping
// them out of the reducer matters because React's Strict Mode intentionally
// invokes reducers twice in development to catch impurities like this.
function finalizeDeath(state: GameState): GameState {
  return { ...state, status: 'dead' };
}

function isDying(state: GameState): boolean {
  return state.entities[state.playerId]?.action === 'dead';
}

interface PropOutcome {
  visibility?: GameState['visibility'];
  dungeon: DungeonLevel;
  entities: Record<string, Entity>;
  log: string[];
  event?: Omit<PickupEvent, 'key'>;
}

// What happens when the player walks into a solid prop. Most just block; the
// interactive ones (shrine, fountain, chest, heart-tree, cocoon) each work
// once.
function interactWithProp(state: GameState, prop: Prop, player: Entity): PropOutcome {
  const base = { dungeon: state.dungeon, entities: { ...state.entities, [player.id]: player }, log: [] as string[] };
  if (!INTERACTIVE.has(prop.kind) || prop.used) return base;
  const at = { x: prop.x, y: prop.y };
  const health = player.health!;

  if (prop.kind === 'fountain') {
    if (health.hp >= health.maxHp) {
      return { ...base, log: ['The water is cool and clear.'], event: { pos: at, text: 'HP full', tone: 'stack' } };
    }
    const healed = health.maxHp - health.hp;
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: { ...player, health: { ...health, hp: health.maxHp } } },
      log: [`You drink from the fountain and recover ${healed} HP.`],
      event: { pos: at, text: `+${healed} HP`, tone: 'heal' },
    };
  }

  if (prop.kind === 'shrine') {
    // Variant decides the boon: the warrior's shrine or the warden's.
    const attack = prop.variant % 2 === 0;
    const combat = player.combat!;
    const blessed: Entity = {
      ...player,
      health: { ...health, hp: health.maxHp },
      combat: attack ? { ...combat, attack: combat.attack + 1 } : { ...combat, defense: combat.defense + 1 },
    };
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: blessed },
      log: [`You kneel at the shrine. Blessed: +1 ${attack ? 'attack' : 'defense'}, wounds healed.`],
      event: { pos: at, text: attack ? 'Blessed! +1 ATK' : 'Blessed! +1 DEF', tone: 'fuse' },
    };
  }

  if (prop.kind === 'tree') {
    // The heart-tree's fruit: permanent +5 max HP, healed by the same.
    const grown = { maxHp: health.maxHp + 5, hp: Math.min(health.maxHp + 5, health.hp + 5) };
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: { ...player, health: grown } },
      log: ['You eat the glowing fruit of the heart-tree. Max HP +5.'],
      event: { pos: at, text: '+5 Max HP', tone: 'heal' },
    };
  }

  if (prop.kind === 'cocoon') {
    // Cut it open: usually loot, sometimes a goblin bursts out.
    const rng = new Rng(state.rngState + state.turns * 97 + 211);
    const dungeon = replaceProp(state.dungeon, { ...prop, used: true });
    if (rng.nextBool(0.4)) {
      const goblin = spawnAmbusher(state.depth, at, `ambush-${prop.id}`);
      return {
        dungeon,
        entities: { ...base.entities, [goblin.id]: goblin },
        log: ['You slash the cocoon open. A goblin bursts out!'],
        event: { pos: at, text: 'Ambush!', tone: 'danger' },
      };
    }
    const item = instantiateItem(rng.pick(ITEM_TEMPLATES));
    const drop: Entity = { id: `loot-${prop.id}`, pos: at, glyph: item.glyph, color: item.color, name: item.name, groundItem: item };
    return {
      dungeon,
      entities: { ...base.entities, [drop.id]: drop },
      log: [`You slash the cocoon open. Inside: a ${item.name}.`],
      event: { pos: at, text: 'Something inside!', tone: 'new' },
    };
  }

  if (prop.kind === 'mirror') {
    // Step through the glass and out of its twin. Reusable.
    const twin = prop.link;
    const exit = twin
      ? [
          [0, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
        ]
          .map(([dx, dy]) => ({ x: twin.x + dx, y: twin.y + dy }))
          .find((p) => isWalkable(state.dungeon, p.x, p.y) && !Object.values(state.entities).some((e) => e.pos.x === p.x && e.pos.y === p.y))
      : undefined;
    if (!exit) {
      return { ...base, log: ['Only your own reflection looks back.'], event: { pos: at, text: '...', tone: 'stack' } };
    }
    return {
      ...base,
      entities: { ...base.entities, [player.id]: { ...player, pos: exit, facing: 'down', action: 'walk' } },
      log: ['You step into the mirror... and out of another.'],
      event: { pos: exit, text: 'Through the glass', tone: 'stack' },
    };
  }

  if (prop.kind === 'knot') {
    // The one red thing left: untie it for +1 ATK, +1 DEF and a full heal.
    const combat = player.combat!;
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: {
        ...base.entities,
        [player.id]: {
          ...player,
          health: { ...health, hp: health.maxHp },
          combat: { attack: combat.attack + 1, defense: combat.defense + 1 },
        },
      },
      log: ['You untie the red knot. The thread is yours: +1 attack, +1 defense.'],
      event: { pos: at, text: '+1 ATK +1 DEF', tone: 'fuse' },
    };
  }

  if (prop.kind === 'anvil') {
    // Temper the equipped weapon (or armour): one fuse level, as if fused.
    const slot = player.equipment?.weapon ? 'weapon' : player.equipment?.armor ? 'armor' : null;
    if (!slot) {
      return { ...base, log: ['You have nothing to temper.'], event: { pos: at, text: 'Nothing to temper', tone: 'stack' } };
    }
    const tempered = fuse(player.equipment![slot]!);
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: { ...player, equipment: { ...player.equipment, [slot]: tempered } } },
      log: [`You temper your gear on the infernal anvil: ${displayName(tempered)}.`],
      event: { pos: at, text: `${displayName(tempered)}!`, tone: 'fuse' },
    };
  }

  if (prop.kind === 'pact') {
    // A blood pact: power for life. +2 attack, -5 max HP (never below 10).
    const maxHp = Math.max(10, health.maxHp - 5);
    const combat = player.combat!;
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: {
        ...base.entities,
        [player.id]: {
          ...player,
          health: { maxHp, hp: Math.min(health.hp, maxHp) },
          combat: { ...combat, attack: combat.attack + 2 },
        },
      },
      log: ['You press your hand to the sigil. Pact sealed: +2 attack, -5 max HP.'],
      event: { pos: at, text: 'Pact: +2 ATK -5 HP', tone: 'danger' },
    };
  }

  if (prop.kind === 'cage') {
    // Free the soul: it gives back half a level of XP and some health.
    const need = player.level ? player.level.xpToNext - player.level.xp : 0;
    const { entity: grateful } = grantXp(player, Math.max(1, Math.ceil(need / 2)));
    const h = grateful.health!;
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: { ...grateful, health: { ...h, hp: Math.min(h.maxHp, h.hp + 10) } } },
      log: ['You break the cage. The soul drifts free, and something of it stays with you.'],
      event: { pos: at, text: 'Soul freed!', tone: 'heal' },
    };
  }

  if (prop.kind === 'throne') {
    // The Forsaken Crown: +2 attack, +2 defense... and the keep wakes up.
    // Every monster on the floor starts hunting you.
    const combat = player.combat!;
    const woken = Object.fromEntries(
      Object.entries(base.entities).map(([id, e]) => [
        id,
        e.ai ? { ...e, ai: { ...e.ai, behavior: 'chasing' as const } } : e,
      ]),
    );
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...woken, [player.id]: { ...player, combat: { attack: combat.attack + 2, defense: combat.defense + 2 } } },
      log: ['You take the Forsaken Crown. +2 attack, +2 defense. The keep awakens!'],
      event: { pos: at, text: 'The keep awakens!', tone: 'danger' },
    };
  }

  if (prop.kind === 'altar') {
    // Prayer: the cathedral's blessing hardens you. +2 defense, +5 max HP,
    // and a full heal.
    const combat = player.combat!;
    const maxHp = health.maxHp + 5;
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: {
        ...base.entities,
        [player.id]: {
          ...player,
          health: { maxHp, hp: maxHp },
          combat: { ...combat, defense: combat.defense + 2 },
        },
      },
      log: ['You pray at the altar. Blessed: +2 defense, +5 max HP.'],
      event: { pos: at, text: 'Blessed! +2 DEF +5 HP', tone: 'heal' },
    };
  }

  if (prop.kind === 'lectern') {
    // The tome: exactly enough insight for the next level.
    const need = player.level ? player.level.xpToNext - player.level.xp : 0;
    const { entity: wiser } = grantXp(player, need);
    return {
      dungeon: replaceProp(state.dungeon, { ...prop, used: true }),
      entities: { ...base.entities, [player.id]: wiser },
      log: [`You read the old tome. Level ${wiser.level?.level ?? ''}!`],
      event: { pos: at, text: 'Insight! Level up', tone: 'fuse' },
    };
  }

  // Chest / sarcophagus / armory: items spill onto free tiles around it.
  // Sarcophagi hold relics, so they lean towards weapons and armour.
  const gearBias = prop.kind === 'sarcophagus';
  const rng = new Rng(state.rngState + state.turns * 97 + 131);
  const fixed = prop.kind === 'rack' ? 'Iron Sword' : prop.kind === 'armorStand' ? 'Leather Armor' : null;
  const count = fixed ? 1 : rng.nextInt(1, 2);
  let entities = base.entities;
  let dungeon = replaceProp(state.dungeon, { ...prop, used: true });
  const spots = [
    [0, 1],
    [-1, 0],
    [1, 0],
    [0, -1],
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]
    .map(([dx, dy]) => ({ x: prop.x + dx, y: prop.y + dy }))
    .filter(
      (p) =>
        isWalkable(dungeon, p.x, p.y) &&
        !(p.x === player.pos.x && p.y === player.pos.y) &&
        !Object.values(entities).some((e) => e.pos.x === p.x && e.pos.y === p.y),
    );
  const names: string[] = [];
  let holder = player;
  for (let i = 0; i < count; i++) {
    const gear = ITEM_TEMPLATES.filter((t) => t.kind === 'weapon' || t.kind === 'armor');
    const template = fixed
      ? ITEM_TEMPLATES.find((t) => t.name === fixed)!
      : rng.pick(gearBias && rng.nextBool(0.6) ? gear : ITEM_TEMPLATES);
    const item = instantiateItem(template);
    names.push(item.name);
    const spot = spots[i];
    if (spot) {
      const drop: Entity = { id: `loot-${prop.id}-${i}`, pos: spot, glyph: item.glyph, color: item.color, name: item.name, groundItem: item };
      entities = { ...entities, [drop.id]: drop };
    } else {
      holder = addItemToPlayer(holder, item).player;
    }
  }
  entities = { ...entities, [player.id]: holder };
  return {
    dungeon,
    entities,
    log: [
      fixed
        ? `You take the ${fixed} from the ${prop.kind === 'rack' ? 'rack' : 'stand'}.`
        : gearBias
          ? `You pry the sarcophagus open: ${names.join(', ')}.`
          : `You open the chest: ${names.join(', ')}.`,
    ],
    event: { pos: at, text: fixed ? `${fixed}!` : gearBias ? 'Relics!' : 'Chest opened!', tone: fixed ? 'new' : 'fuse' },
  };
}

function resolvePlayerMove(state: GameState, direction: Direction): GameState {
  let entities = state.entities;
  let dungeon = state.dungeon;
  let revealed: GameState['visibility'] | undefined;
  const log = [...state.log];
  const player = entities[state.playerId];
  const facing = directionToFacing(direction);
  const targetX = player.pos.x + direction.dx;
  const targetY = player.pos.y + direction.dy;

  const monster = findMonsterAt(entities, targetX, targetY);
  // Kept (like lastPickup) rather than cleared on the next step, so the hit
  // key keeps counting up and the view can let each hit's effects finish.
  let lastHit = state.lastHit;
  // Kept until the next pickup (not cleared per step) so the label can finish
  // floating up even while auto-travel keeps moving the player.
  let lastPickup = state.lastPickup;

  if (monster) {
    const rng = new Rng(state.rngState + state.turns * 97 + 50);
    const damage = calculateDamage(player, monster, rng);
    log.push(`You hit the ${monster.name} for ${damage} damage.`);
    const remainingHp = monster.health!.hp - damage;
    lastHit = {
      key: (state.lastHit?.key ?? 0) + 1,
      targetId: monster.id,
      pos: { ...monster.pos },
      amount: damage,
      killed: remainingHp <= 0,
    };
    const attackingPlayer: Entity = { ...player, facing, action: 'attack', animKey: (player.animKey ?? 0) + 1 };

    if (remainingHp <= 0) {
      log.push(`The ${monster.name} dies.`);
      const { entity: leveledPlayer, levelsGained } = grantXp(attackingPlayer, monster.xpValue ?? 0);
      if (levelsGained > 0) log.push(`You reach level ${leveledPlayer.level!.level}!`);
      const rest = { ...entities };
      delete rest[monster.id];
      entities = { ...rest, [player.id]: leveledPlayer };

      // Loot: sometimes the monster drops an item where it fell.
      const lootRng = new Rng(state.rngState + state.turns * 97 + 77);
      if (lootRng.nextBool(MONSTER_DROP_CHANCE) && !findGroundItemAt(entities, monster.pos.x, monster.pos.y)) {
        const item = instantiateItem(lootRng.pick(ITEM_TEMPLATES));
        const drop: Entity = {
          id: `drop-${monster.id}`,
          pos: { ...monster.pos },
          glyph: item.glyph,
          color: item.color,
          name: item.name,
          groundItem: item,
        };
        entities = { ...entities, [drop.id]: drop };
        log.push(`The ${monster.name} drops a ${item.name}.`);
      }
    } else {
      entities = {
        ...entities,
        [player.id]: attackingPlayer,
        [monster.id]: { ...monster, health: { ...monster.health!, hp: remainingHp } },
      };
    }
  } else if (blockingPropAt(dungeon, targetX, targetY)) {
    // Bumping a prop: shrines bless, fountains heal, chests spill loot.
    const result = interactWithProp(state, blockingPropAt(dungeon, targetX, targetY)!, { ...player, facing });
    dungeon = result.dungeon;
    entities = result.entities;
    if (result.visibility) revealed = result.visibility;
    log.push(...result.log);
    if (result.event) {
      lastPickup = { key: (state.lastPickup?.key ?? 0) + 1, ...result.event };
    }
  } else if (isWalkable(state.dungeon, targetX, targetY)) {
    let movedPlayer: Entity = { ...player, pos: { x: targetX, y: targetY }, facing, action: 'walk' };
    const groundItem = findGroundItemAt(entities, targetX, targetY);
    entities = { ...entities, [player.id]: movedPlayer };

    if (groundItem?.groundItem) {
      // Duplicates stack (consumables) or fuse (gear) instead of taking a slot.
      const pickup = addItemToPlayer(movedPlayer, groundItem.groundItem);
      movedPlayer = pickup.player;
      log.push(pickup.tone === 'fuse' ? `Fused! ${pickup.text}` : `You pick up a ${groundItem.groundItem.name}.`);
      lastPickup = {
        key: (state.lastPickup?.key ?? 0) + 1,
        pos: { x: targetX, y: targetY },
        text: pickup.text,
        tone: pickup.tone,
      };
      const rest = { ...entities };
      delete rest[groundItem.id];
      entities = { ...rest, [player.id]: movedPlayer };
    }
  } else {
    // Blocked — e.g. bumping a wall. Still turn to face that direction.
    entities = { ...entities, [player.id]: { ...player, facing } };
  }

  let nextState: GameState = {
    ...state,
    dungeon,
    entities,
    log,
    lastHit,
    lastPickup,
    turns: state.turns + 1,
    visibility: revealed ?? state.visibility,
  };
  nextState = resolveMonsterTurns(nextState);

  const currentPlayer = nextState.entities[nextState.playerId];
  if (currentPlayer.health && currentPlayer.health.hp <= 0) {
    return markPlayerDead(nextState);
  }

  const visibility = computeVisibility(nextState.dungeon, currentPlayer.pos, VIEW_RADIUS, nextState.visibility);
  return { ...nextState, visibility };
}

// Pure state transition only, mirroring handlePlayerDeath — the effectful
// bits (clearing the save, recording history) live in GameProvider's effect.
function handleVictory(state: GameState): GameState {
  return { ...state, status: 'won', log: [...state.log, 'You escape the dungeon at last.'] };
}

// Every state that comes out of the reducer has its bag tidied: no two slots
// hold the same item (see mergeDuplicates).
export function gameReducer(state: GameState, action: GameAction): GameState {
  return normalizeItems(reduce(state, action));
}

export function normalizeItems(state: GameState): GameState {
  const player = state.entities?.[state.playerId];
  if (!player) return state;
  const tidy = mergeDuplicates(player);
  return tidy === player ? state : { ...state, entities: { ...state.entities, [player.id]: tidy } };
}

function reduce(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'NEW_GAME':
      return buildLevel(action.seed, 1);

    case 'LOAD_STATE':
      return action.state;

    case 'RETURN_TO_MENU':
      return createInitialState();

    case 'MOVE_PLAYER':
      if (state.status !== 'playing' || isDying(state)) return state;
      return resolvePlayerMove(state, action.direction);

    // Fired from a timer once a walk/attack animation has had time to play
    // out. Only settles a transient state back to idle — 'dead' is terminal
    // and must never be overwritten by a stale timer.
    case 'PLAYER_SETTLE': {
      if (state.status !== 'playing') return state;
      const player = state.entities[state.playerId];
      if (player.action !== 'walk' && player.action !== 'attack') return state;
      return { ...state, entities: { ...state.entities, [player.id]: { ...player, action: 'idle' } } };
    }

    // Fired from a timer once the collapse animation has had time to play —
    // only then does the screen actually swap to GameOverScreen.
    case 'FINALIZE_DEATH':
      if (state.status !== 'playing' || !isDying(state)) return state;
      return finalizeDeath(state);

    case 'USE_ITEM':
      if (state.status !== 'playing' || isDying(state)) return state;
      return consumeItem(state, action.itemId);

    case 'EQUIP_ITEM':
      if (state.status !== 'playing' || isDying(state)) return state;
      return equipItem(state, action.itemId);

    case 'DESCEND': {
      if (state.status !== 'playing' || isDying(state)) return state;
      const player = state.entities[state.playerId];
      if (state.dungeon.tiles[player.pos.y][player.pos.x].type !== 'stairsDown') return state;
      if (state.depth >= MAX_DEPTH) return handleVictory(state);
      return buildLevel(state.seed, state.depth + 1, player);
    }

    // Free travel between levels, so any level's mood can be revisited
    // without replaying the run from scratch. Regenerates that level's
    // layout/monsters/items but carries the player's stats and inventory
    // over, same as a normal descent.
    case 'JUMP_TO_LEVEL': {
      if (state.status !== 'playing' || isDying(state)) return state;
      const depth = Math.max(1, Math.min(MAX_DEPTH, Math.round(action.depth)));
      if (depth === state.depth) return state;
      const player = state.entities[state.playerId];
      return buildLevel(state.seed, depth, player);
    }

    default:
      return state;
  }
}
