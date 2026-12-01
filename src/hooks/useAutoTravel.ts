import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameDispatch, useGameState } from '../context/GameContext';
import { findPath, isTravelable } from '../game/pathfinding';
import { blockingPropAt } from '../game/dungeon/props';
import type { Entity, GameState, Position } from '../game/types';

// Time between auto-travel steps. Each step is an ordinary MOVE_PLAYER, so
// monsters still take their turns and pickups/combat behave exactly as if
// the player had pressed the arrow keys.
const STEP_MS = 55;

export function monstersOf(state: GameState): Entity[] {
  return Object.values(state.entities).filter((e) => !e.isPlayer && e.health);
}

export function blockedByMonsters(state: GameState): Set<string> {
  return new Set(monstersOf(state).map((m) => `${m.pos.x},${m.pos.y}`));
}

function visibleMonsterIds(state: GameState): Set<string> {
  return new Set(
    monstersOf(state)
      .filter((m) => state.visibility[m.pos.y]?.[m.pos.x] === 'visible')
      .map((m) => m.id),
  );
}

interface Watch {
  hp: number;
  depth: number;
  seenMonsters: Set<string>;
}

// Click-to-travel. Walks the player toward `target` one turn at a time and
// stops on its own when anything worth reacting to happens: taking damage, a
// new monster coming into view, arriving, the route closing, or any key press.
export function useAutoTravel() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const [target, setTarget] = useState<Position | null>(null);
  const watchRef = useRef<Watch | null>(null);
  const lastStepAt = useRef(0);

  const stop = useCallback(() => {
    watchRef.current = null;
    setTarget(null);
  }, []);

  const travelTo = useCallback(
    (pos: Position) => {
      const player = state.entities[state.playerId];
      if (state.status !== 'playing' || player.action === 'dead') return;
      if (!isTravelable(state.dungeon, state.visibility, pos.x, pos.y)) return;
      if (player.pos.x === pos.x && player.pos.y === pos.y) return;
      watchRef.current = {
        hp: player.health?.hp ?? 0,
        depth: state.depth,
        seenMonsters: visibleMonsterIds(state),
      };
      setTarget(pos);
    },
    [state],
  );

  // Any key cancels travel (arrow keys then move manually as usual).
  useEffect(() => {
    if (!target) return;
    const onKey = () => stop();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, stop]);

  useEffect(() => {
    const watch = watchRef.current;
    if (!target || !watch) return;

    const player = state.entities[state.playerId];
    const hp = player.health?.hp ?? 0;
    if (state.status !== 'playing' || player.action === 'dead' || state.depth !== watch.depth) return stop();
    if (hp < watch.hp) return stop();
    watch.hp = hp;

    const visible = visibleMonsterIds(state);
    for (const id of visible) if (!watch.seenMonsters.has(id)) return stop();

    if (player.pos.x === target.x && player.pos.y === target.y) return stop();

    const path = findPath(state.dungeon, state.visibility, player.pos, target, blockedByMonsters(state));
    if (!path || path.length === 0) return stop();

    const next = path[0];
    // Clicking a monster walks up to it and attacks once, then stops; same
    // for a solid prop (a chest, a shrine): walk up, use it, stop.
    const attacking =
      monstersOf(state).some((m) => m.pos.x === next.x && m.pos.y === next.y) ||
      Boolean(blockingPropAt(state.dungeon, next.x, next.y));

    // Pace from when the previous step fired, not from when this render
    // finished, so render time doesn't stretch the interval past STEP_MS.
    const delay = Math.max(0, lastStepAt.current + STEP_MS - performance.now());
    const timer = window.setTimeout(() => {
      lastStepAt.current = performance.now();
      dispatch({ type: 'MOVE_PLAYER', direction: { dx: next.x - player.pos.x, dy: next.y - player.pos.y } });
      if (attacking) stop();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [state, target, dispatch, stop]);

  return { target, travelTo, stop };
}
