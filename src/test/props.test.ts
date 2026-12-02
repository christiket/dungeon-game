import { describe, expect, it } from 'vitest';
import { gameReducer } from '../game/reducer';
import { blockingPropAt, propBlocks } from '../game/dungeon/props';
import { propSprite } from '../game/render/propArt';
import type { GameState, Prop, PropKind } from '../game/types';

const newGame = (seed: number) => gameReducer({} as GameState, { type: 'NEW_GAME', seed });

function reachable(state: GameState): Set<string> {
  const { dungeon } = state;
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
      if (seen.has(k) || dungeon.tiles[y]?.[x] === undefined || dungeon.tiles[y][x].type === 'wall') continue;
      if (blockingPropAt(dungeon, x, y)) continue;
      seen.add(k);
      stack.push({ x, y });
    }
  }
  return seen;
}

describe('floor 1 set dressing', () => {
  it('dresses rooms without ever cutting off part of the floor', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed);
      const props = s.dungeon.props ?? [];
      expect(props.length).toBeGreaterThan(10);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
      expect(open.has(`${s.dungeon.stairsDown.x},${s.dungeon.stairsDown.y}`)).toBe(true);
    }
  });

  it('usually has a shrine, a fountain and a chest to find', () => {
    const found = { shrine: 0, fountain: 0, chest: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const kinds = new Set((newGame(seed).dungeon.props ?? []).map((p) => p.kind));
      for (const k of ['shrine', 'fountain', 'chest'] as const) if (kinds.has(k)) found[k]++;
    }
    expect(found.shrine).toBeGreaterThan(30);
    expect(found.fountain).toBeGreaterThan(30);
    expect(found.chest).toBeGreaterThan(30);
  });

  it('never spawns monsters or items inside solid props', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newGame(seed);
      for (const e of Object.values(s.entities)) expect(blockingPropAt(s.dungeon, e.pos.x, e.pos.y)).toBeUndefined();
    }
  });

  it('dresses every floor', () => {
    for (let depth = 1; depth <= 6; depth++) {
      const s = gameReducer(newGame(3), { type: 'JUMP_TO_LEVEL', depth });
      expect((s.dungeon.props ?? []).length).toBeGreaterThan(10);
    }
  });

  it('has art for every prop kind', () => {
    const kinds: PropKind[] = [
      'statue', 'shrine', 'brazier', 'fountain', 'chest', 'pillar', 'urn', 'banner', 'moss', 'grass', 'fern', 'flowers', 'rubble', 'bones', 'crystal',
      'tree', 'mushroom', 'shrooms', 'pool', 'reeds', 'cocoon', 'web', 'roots', 'log', 'fireflies',
      'altar', 'pew', 'carpet', 'candelabra', 'candles', 'bookshelf', 'lectern', 'papers', 'sarcophagus', 'window', 'lightshaft',
      'mirror', 'thread', 'knot', 'monolith', 'checker', 'rift', 'shard',
      'lava', 'anvil', 'pact', 'cage', 'spire', 'vent', 'chains', 'embers', 'scorch',
      'throne', 'tapestry', 'rack', 'armorStand', 'table', 'gargoyle', 'gold', 'goblet',
    ];
    for (const kind of kinds) {
      for (const used of [false, true]) {
        const art = propSprite(kind, 1, used);
        expect(art.uri.startsWith('data:image/svg+xml')).toBe(true);
        expect(art.width).toBeGreaterThan(0);
      }
    }
  });
});

describe('floor 2 (The Hollow) set dressing', () => {
  const floor2 = (seed: number) => gameReducer(newGame(seed), { type: 'JUMP_TO_LEVEL', depth: 2 });

  it('keeps the whole floor connected', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor2(seed);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
    }
  });

  it('grows its own things, not floor 1 pieces', () => {
    const found = { tree: 0, pool: 0, cocoon: 0, mushroom: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const kinds = new Set((floor2(seed).dungeon.props ?? []).map((p) => p.kind));
      expect(kinds.has('statue') || kinds.has('shrine')).toBe(false);
      for (const k of ['tree', 'pool', 'cocoon', 'mushroom'] as const) if (kinds.has(k)) found[k]++;
    }
    expect(found.tree).toBeGreaterThan(30);
    expect(found.pool).toBeGreaterThan(25);
    expect(found.cocoon).toBeGreaterThan(30);
    expect(found.mushroom).toBeGreaterThan(30);
  });
});

describe('floor 3 (The Nave) set dressing', () => {
  const floor3 = (seed: number) => gameReducer(newGame(seed), { type: 'JUMP_TO_LEVEL', depth: 3 });

  it('keeps the whole floor connected, pews and all', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor3(seed);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
    }
  });

  it('is a cathedral: altar, tome, crypts and pews', () => {
    const found = { altar: 0, lectern: 0, sarcophagus: 0, pew: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const kinds = new Set((floor3(seed).dungeon.props ?? []).map((p) => p.kind));
      expect(kinds.has('tree') || kinds.has('statue')).toBe(false);
      for (const k of ['altar', 'lectern', 'sarcophagus', 'pew'] as const) if (kinds.has(k)) found[k]++;
    }
    expect(found.altar).toBeGreaterThan(30);
    expect(found.lectern).toBeGreaterThan(30);
    expect(found.sarcophagus).toBeGreaterThan(30);
    expect(found.pew).toBeGreaterThan(20);
  });
});

describe('floor 4 (The Coil) set dressing', () => {
  const floor4 = (seed: number) => gameReducer(newGame(seed), { type: 'JUMP_TO_LEVEL', depth: 4 });

  it('keeps the whole floor connected', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor4(seed);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
    }
  });

  it('lays an unbroken red thread from the start to the Knot', () => {
    let withKnot = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor4(seed);
      const props = s.dungeon.props ?? [];
      const knot = props.find((p) => p.kind === 'knot');
      if (!knot) continue;
      withKnot++;
      const thread = new Set(props.filter((p) => p.kind === 'thread').map((p) => `${p.x},${p.y}`));
      // Walk the thread from the knot back towards the start.
      const seen = new Set<string>();
      const stack = [[knot.x, knot.y]];
      while (stack.length) {
        const [x, y] = stack.pop()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const k = `${x + dx},${y + dy}`;
          if (thread.has(k) && !seen.has(k)) {
            seen.add(k);
            stack.push([x + dx, y + dy]);
          }
        }
      }
      expect(seen.size).toBeGreaterThan(0);
      const st = s.dungeon.playerStart;
      const nearStart = [...seen].some((k) => {
        const [x, y] = k.split(',').map(Number);
        return Math.abs(x - st.x) + Math.abs(y - st.y) <= 2;
      });
      expect(nearStart).toBe(true);
    }
    expect(withKnot).toBeGreaterThan(30);
  });

  it('links mirrors in pairs', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const mirrors = (floor4(seed).dungeon.props ?? []).filter((p) => p.kind === 'mirror' && p.link);
      for (const m of mirrors) {
        const twin = mirrors.find((o) => o.x === m.link!.x && o.y === m.link!.y)!;
        expect(twin.link).toEqual({ x: m.x, y: m.y });
      }
    }
  });
});

describe('floor 5 (The Abyss) set dressing', () => {
  const floor5 = (seed: number) => gameReducer(newGame(seed), { type: 'JUMP_TO_LEVEL', depth: 5 });

  it('keeps the whole floor connected around the magma', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor5(seed);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
    }
  });

  it('has a forge, a pact stone, soul cages and magma', () => {
    const found = { anvil: 0, pact: 0, cage: 0, lava: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const kinds = new Set((floor5(seed).dungeon.props ?? []).map((p) => p.kind));
      for (const k of ['anvil', 'pact', 'cage', 'lava'] as const) if (kinds.has(k)) found[k]++;
    }
    expect(found.anvil).toBeGreaterThan(30);
    expect(found.pact).toBeGreaterThan(30);
    expect(found.cage).toBeGreaterThan(30);
    expect(found.lava).toBeGreaterThan(25);
  });
});

describe('floor 6 (The Forsaken Keep) set dressing', () => {
  const floor6 = (seed: number) => gameReducer(newGame(seed), { type: 'JUMP_TO_LEVEL', depth: 6 });

  it('keeps the whole floor connected', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = floor6(seed);
      const open = reachable(s);
      let walkable = 0;
      s.dungeon.tiles.forEach((row, y) =>
        row.forEach((t, x) => {
          if (t.type !== 'wall' && !blockingPropAt(s.dungeon, x, y)) walkable++;
        }),
      );
      expect(open.size).toBe(walkable);
    }
  });

  it('has a throne, an armory and a feast', () => {
    const found = { throne: 0, rack: 0, table: 0, gargoyle: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const kinds = new Set((floor6(seed).dungeon.props ?? []).map((p) => p.kind));
      for (const k of ['throne', 'rack', 'table', 'gargoyle'] as const) if (kinds.has(k)) found[k]++;
    }
    expect(found.throne).toBeGreaterThan(35);
    expect(found.rack).toBeGreaterThan(30);
    expect(found.table).toBeGreaterThan(20);
    expect(found.gargoyle).toBeGreaterThan(35);
  });
});

// Puts `kind` right of the player on an open tile and bumps into it.
function bump(kind: PropKind, tweak: (s: GameState) => GameState = (s) => s, variant = 0) {
  const base = newGame(11);
  const player = base.entities[base.playerId];
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  const dir = dirs.find(({ dx, dy }) => base.dungeon.tiles[player.pos.y + dy][player.pos.x + dx].type === 'floor')!;
  const at = { x: player.pos.x + dir.dx, y: player.pos.y + dir.dy };
  const prop: Prop = { id: 'test-prop', kind, x: at.x, y: at.y, variant };
  // Only the player, so no monster turn interferes.
  const state = tweak({
    ...base,
    dungeon: { ...base.dungeon, props: [prop] },
    entities: { [player.id]: player },
  });
  const after = gameReducer(state, { type: 'MOVE_PLAYER', direction: dir });
  return { before: state, after, at };
}

describe('bumping props', () => {
  it('statues block the way', () => {
    const { before, after } = bump('statue');
    expect(propBlocks('statue')).toBe(true);
    expect(after.entities[after.playerId].pos).toEqual(before.entities[before.playerId].pos);
  });

  it('a fountain heals once', () => {
    const hurt = (s: GameState) => {
      const p = s.entities[s.playerId];
      return { ...s, entities: { ...s.entities, [p.id]: { ...p, health: { hp: 5, maxHp: 30 } } } };
    };
    const { after } = bump('fountain', hurt);
    expect(after.entities[after.playerId].health!.hp).toBe(30);
    expect(after.dungeon.props![0].used).toBe(true);
    expect(after.lastPickup?.tone).toBe('heal');
  });

  it('a shrine grants +1 attack (or defense) and is then spent', () => {
    const atk = bump('shrine', undefined, 0);
    const p0 = atk.before.entities[atk.before.playerId];
    expect(atk.after.entities[atk.after.playerId].combat!.attack).toBe(p0.combat!.attack + 1);
    const def = bump('shrine', undefined, 1);
    expect(def.after.entities[def.after.playerId].combat!.defense).toBe(p0.combat!.defense + 1);
    const again = gameReducer(atk.after, {
      type: 'MOVE_PLAYER',
      direction: { dx: atk.at.x - atk.after.entities.player.pos.x, dy: atk.at.y - atk.after.entities.player.pos.y },
    });
    expect(again.entities[again.playerId].combat!.attack).toBe(p0.combat!.attack + 1);
  });

  it('the heart-tree grants +5 max HP once', () => {
    const { before, after } = bump('tree');
    const was = before.entities[before.playerId].health!.maxHp;
    expect(after.entities[after.playerId].health!.maxHp).toBe(was + 5);
    expect(after.dungeon.props![0].used).toBe(true);
  });

  it('a cocoon holds either loot or a goblin, then is just a husk', () => {
    const outcomes = new Set<string>();
    for (let turns = 0; turns < 30; turns++) {
      const { after, at } = bump('cocoon', (s) => ({ ...s, turns }));
      expect(blockingPropAt(after.dungeon, at.x, at.y)).toBeUndefined();
      const here = Object.values(after.entities).filter((e) => !e.isPlayer);
      if (here.some((e) => e.groundItem)) outcomes.add('loot');
      if (here.some((e) => e.health)) outcomes.add('ambush');
    }
    expect(outcomes).toEqual(new Set(['loot', 'ambush']));
  });

  it('praying at the altar blesses you: +2 defense, +5 max HP, full heal', () => {
    const { before, after } = bump('altar');
    const was = before.entities[before.playerId];
    const now = after.entities[after.playerId];
    expect(now.combat!.defense).toBe(was.combat!.defense + 2);
    expect(now.health!.maxHp).toBe(was.health!.maxHp + 5);
    expect(now.health!.hp).toBe(now.health!.maxHp);
    // No longer reveals the map.
    expect(after.visibility.flat().some((v) => v === 'unseen')).toBe(true);
    expect(after.dungeon.props![0].used).toBe(true);
  });

  it('reading the tome levels you up', () => {
    const { before, after } = bump('lectern');
    expect(after.entities[after.playerId].level!.level).toBe(before.entities[before.playerId].level!.level + 1);
  });

  it('a sarcophagus gives up relics', () => {
    const { after } = bump('sarcophagus');
    const loot = Object.values(after.entities).filter((e) => e.groundItem);
    expect(loot.length + after.entities[after.playerId].inventory!.length).toBeGreaterThan(0);
    expect(after.lastPickup?.text).toBe('Relics!');
  });

  it('untying the Knot gives +1 attack and +1 defense', () => {
    const { before, after } = bump('knot');
    const was = before.entities[before.playerId].combat!;
    expect(after.entities[after.playerId].combat).toEqual({ attack: was.attack + 1, defense: was.defense + 1 });
  });

  it('a mirror steps you out beside its twin', () => {
    const base = newGame(11);
    // Find a far-off open tile with open floor below it for the twin.
    let twin = { x: 0, y: 0 };
    outer: for (let y = base.dungeon.height - 2; y > 0; y--) {
      for (let x = base.dungeon.width - 2; x > 0; x--) {
        if (base.dungeon.tiles[y][x].type === 'floor' && base.dungeon.tiles[y + 1][x].type === 'floor') {
          twin = { x, y };
          break outer;
        }
      }
    }
    const { after } = bump('mirror', (s) => {
      const props = s.dungeon.props!.map((p) => ({ ...p, link: twin }));
      return { ...s, dungeon: { ...s.dungeon, props: [...props, { id: 'twin', kind: 'mirror', x: twin.x, y: twin.y, variant: 0 }] } };
    });
    const pos = after.entities[after.playerId].pos;
    expect(Math.abs(pos.x - twin.x) + Math.abs(pos.y - twin.y)).toBe(1);
  });

  it('the anvil tempers the equipped weapon by one fuse level', () => {
    const armed = (s: GameState) => {
      const p = s.entities[s.playerId];
      const sword = { id: 'sw', name: 'Iron Sword', glyph: '/', color: '#fff', kind: 'weapon' as const, attackBonus: 3 };
      return { ...s, entities: { ...s.entities, [p.id]: { ...p, equipment: { weapon: sword } } } };
    };
    const { after } = bump('anvil', armed);
    expect(after.entities[after.playerId].equipment!.weapon!.fuseLevel).toBe(1);
    const bare = bump('anvil');
    expect(bare.after.dungeon.props![0].used).toBeFalsy();
  });

  it('the pact trades 5 max HP for 2 attack', () => {
    const { before, after } = bump('pact');
    const b = before.entities[before.playerId];
    const a = after.entities[after.playerId];
    expect(a.combat!.attack).toBe(b.combat!.attack + 2);
    expect(a.health!.maxHp).toBe(b.health!.maxHp - 5);
  });

  it('freeing a soul gives XP and is one-time', () => {
    const { before, after } = bump('cage');
    expect(after.entities[after.playerId].level!.xp).toBeGreaterThan(before.entities[before.playerId].level!.xp);
    expect(after.dungeon.props![0].used).toBe(true);
  });

  it('taking the crown gives +2/+2 and wakes every monster', () => {
    const withSleeper = (s: GameState) => ({
      ...s,
      entities: {
        ...s.entities,
        sleeper: {
          id: 'sleeper',
          pos: { x: 1, y: 1 },
          glyph: 'o',
          color: '#f00',
          name: 'Orc',
          health: { hp: 50, maxHp: 50 },
          combat: { attack: 1, defense: 1 },
          ai: { behavior: 'idle' as const, sightRadius: 1 },
        },
      },
    });
    const { before, after } = bump('throne', withSleeper);
    const was = before.entities[before.playerId].combat!;
    expect(after.entities[after.playerId].combat).toEqual({ attack: was.attack + 2, defense: was.defense + 2 });
    expect(after.entities.sleeper.ai!.behavior).toBe('chasing');
  });

  it('weapon racks and armour stands give one item each', () => {
    const rack = bump('rack');
    const sword = Object.values(rack.after.entities).find((e) => e.groundItem)?.name ?? rack.after.entities.player.inventory![0]?.name;
    expect(sword).toBe('Iron Sword');
    const stand = bump('armorStand');
    const armor = Object.values(stand.after.entities).find((e) => e.groundItem)?.name ?? stand.after.entities.player.inventory![0]?.name;
    expect(armor).toBe('Leather Armor');
  });

  it('a chest spills loot next to it', () => {
    const { after } = bump('chest');
    const loot = Object.values(after.entities).filter((e) => e.groundItem);
    const bagged = after.entities[after.playerId].inventory!.length;
    expect(loot.length + bagged).toBeGreaterThan(0);
    expect(after.dungeon.props![0].used).toBe(true);
  });
});
