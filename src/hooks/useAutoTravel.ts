import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameDispatch, useGameState } from '../context/GameContext';
import { findPath, isTravelable, nextExploreGoal } from '../game/pathfinding';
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

// Known items on the floor, for auto-explore to pick up on the way.
export function knownItems(state: GameState): Set<string> {
  return new Set(
    Object.values(state.entities)
      .filter((e) => e.groundItem && state.visibility[e.pos.y]?.[e.pos.x] !== 'unseen')
      .map((e) => `${e.pos.x},${e.pos.y}`),
  );
}

// Where auto-explore would head next from here, or null when done.
export function exploreGoal(state: GameState, skip: ReadonlySet<string> = new Set()): Position | null {
  const player = state.entities[state.playerId];
  return nextExploreGoal(state.dungeon, state.visibility, player.pos, blockedByMonsters(state), knownItems(state), skip);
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

// Click-to-travel, plus auto-explore. Walks the player toward `target` one
// turn at a time and stops on its own when anything worth reacting to
// happens: taking damage, a new monster coming into view, arriving, the route
// closing, or any key press. Exploring keeps picking the next unexplored edge
// (or known item) as each one is reached, until the floor is done.
export function useAutoTravel() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const [target, setTarget] = useState<Position | null>(null);
  const [exploring, setExploring] = useState(false);
  const watchRef = useRef<Watch | null>(null);
  const lastStepAt = useRef(0);
  // Explore edges we reached that didn't reveal anything new.
  const skipRef = useRef(new Set<string>());

  const stop = useCallback(() => {
    watchRef.current = null;
    setTarget(null);
    setExploring(false);
  }, []);

  const begin = useCallback(() => {
    const player = state.entities[state.playerId];
    watchRef.current = {
      hp: player.health?.hp ?? 0,
      depth: state.depth,
      seenMonsters: visibleMonsterIds(state),
    };
  }, [state]);

  const travelTo = useCallback(
    (pos: Position) => {
      const player = state.entities[state.playerId];
      if (state.status !== 'playing' || player.action === 'dead') return;
      if (!isTravelable(state.dungeon, state.visibility, pos.x, pos.y)) return;
      if (player.pos.x === pos.x && player.pos.y === pos.y) return;
      begin();
      setExploring(false);
      setTarget(pos);
    },
    [state, begin],
  );

  const explore = useCallback(() => {
    const player = state.entities[state.playerId];
    if (state.status !== 'playing' || player.action === 'dead') return;
    skipRef.current = new Set();
    const goal = exploreGoal(state);
    if (!goal) return;
    begin();
    setExploring(true);
    setTarget(goal);
  }, [state, begin]);

  // Any key cancels travel (arrow keys then move manually as usual), except
  // X, which toggles exploring itself.
  useEffect(() => {
    if (!target) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'x') stop();
    };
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

    let goal = target;
    if (exploring) {
      const here = `${player.pos.x},${player.pos.y}`;
      // Standing on an edge that's still an edge: it hides nothing, skip it.
      if (player.pos.x === target.x && player.pos.y === target.y) skipRef.current.add(here);
      const next = exploreGoal(state, skipRef.current);
      if (!next) return stop();
      if (next.x !== target.x || next.y !== target.y) {
        setTarget(next);
        return;
      }
      goal = next;
    }

    if (player.pos.x === goal.x && player.pos.y === goal.y) return stop();

    const path = findPath(state.dungeon, state.visibility, player.pos, goal, blockedByMonsters(state));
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
  }, [state, target, exploring, dispatch, stop]);

  return { target, exploring, travelTo, explore, stop };
}
