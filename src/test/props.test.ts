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

  it('leaves deeper floors bare for now', () => {
    const s = gameReducer(newGame(3), { type: 'JUMP_TO_LEVEL', depth: 2 });
    expect(s.dungeon.props ?? []).toHaveLength(0);
  });

  it('has art for every prop kind', () => {
    const kinds: PropKind[] = ['statue', 'shrine', 'brazier', 'fountain', 'chest', 'pillar', 'urn', 'banner', 'moss', 'grass', 'fern', 'flowers', 'rubble', 'bones', 'crystal'];
    for (const kind of kinds) {
      for (const used of [false, true]) {
        const art = propSprite(kind, 1, used);
        expect(art.uri.startsWith('data:image/svg+xml')).toBe(true);
        expect(art.width).toBeGreaterThan(0);
      }
    }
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

  it('a chest spills loot next to it', () => {
    const { after } = bump('chest');
    const loot = Object.values(after.entities).filter((e) => e.groundItem);
    const bagged = after.entities[after.playerId].inventory!.length;
    expect(loot.length + bagged).toBeGreaterThan(0);
    expect(after.dungeon.props![0].used).toBe(true);
  });
});
