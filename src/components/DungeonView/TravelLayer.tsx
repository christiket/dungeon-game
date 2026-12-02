import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { useGameState } from '../../context/GameContext';
import { findPath, isTravelable, nearestReachable } from '../../game/pathfinding';
import { TILE_PX } from '../../game/render/tileArt';
import type { Position } from '../../game/types';
import { blockedByMonsters, useAutoTravel } from '../../hooks/useAutoTravel';
import {
  publishExploring,
  publishTravelTarget,
  useExploreRequests,
  useTravelRequests,
} from '../../hooks/travelChannel';

// Transparent layer over the map that turns clicks/taps into click-to-travel,
// and draws the hover route preview and the active destination marker. It
// owns its own hover state so mouse movement never re-renders the tile grid.
export function TravelLayer() {
  const state = useGameState();
  const { target, exploring, travelTo, explore, stop } = useAutoTravel();
  const [hover, setHover] = useState<Position | null>(null);
  const { dungeon, visibility } = state;
  const player = state.entities[state.playerId];

  // Minimap clicks are rough, so snap them to the nearest tile we can reach.
  useTravelRequests(
    useCallback(
      (pos: Position) => {
        const spot = nearestReachable(dungeon, visibility, player.pos, pos, blockedByMonsters(state));
        if (spot) travelTo(spot);
      },
      [dungeon, visibility, player.pos, state, travelTo],
    ),
  );

  // Explore button (HUD) and the X key both toggle auto-explore.
  const toggleExplore = useCallback(() => (exploring ? stop() : explore()), [exploring, stop, explore]);
  useExploreRequests(toggleExplore);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'x') toggleExplore();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleExplore]);

  useEffect(() => publishTravelTarget(target), [target]);
  useEffect(() => publishExploring(exploring), [exploring]);
  useEffect(
    () => () => {
      publishTravelTarget(null);
      publishExploring(false);
    },
    [],
  );

  // A tap into the dark or onto a wall still heads that way: snap it to the
  // nearest reachable tile, like the minimap does.
  const goTo = (pos: Position) => {
    if (isTravelable(dungeon, visibility, pos.x, pos.y)) return travelTo(pos);
    const spot = nearestReachable(dungeon, visibility, player.pos, pos, blockedByMonsters(state));
    if (spot) travelTo(spot);
  };

  const tileAt = (event: MouseEvent<HTMLDivElement>): Position => {
    // getBoundingClientRect includes the camera's zoom/pan transform, so dividing
    // by the rendered size maps screen pixels back to tile coordinates.
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.floor(((event.clientX - rect.left) / rect.width) * dungeon.width),
      y: Math.floor(((event.clientY - rect.top) / rect.height) * dungeon.height),
    };
  };

  const hoverValid = hover !== null && isTravelable(dungeon, visibility, hover.x, hover.y);
  const isSelf = hover !== null && hover.x === player.pos.x && hover.y === player.pos.y;

  // Only preview while idle — during travel the marker already shows where
  // you're headed, and recomputing on every step would just flicker.
  const preview = useMemo(() => {
    if (!hover || !hoverValid || isSelf || target) return null;
    return findPath(dungeon, visibility, player.pos, hover, blockedByMonsters(state));
  }, [hover, hoverValid, isSelf, target, dungeon, visibility, player.pos, state]);

  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    const t = tileAt(event);
    if (!hover || hover.x !== t.x || hover.y !== t.y) setHover(t);
  };

  const box = (p: Position) => ({ left: p.x * TILE_PX, top: p.y * TILE_PX, width: TILE_PX, height: TILE_PX });

  return (
    <div
      className={`travel-layer${hoverValid && !isSelf ? ' is-travelable' : ''}`}
      style={{ width: dungeon.width * TILE_PX, height: dungeon.height * TILE_PX }}
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
      onClick={(event) => goTo(tileAt(event))}
    >
      {preview?.slice(0, -1).map((p) => (
        <div key={`${p.x},${p.y}`} className="travel-dot" style={box(p)} />
      ))}
      {hover && hoverValid && !isSelf && !target && (
        <div className={`travel-hover${preview ? '' : ' is-unreachable'}`} style={box(hover)} />
      )}
      {target && <div key={`${target.x},${target.y}`} className="travel-target" style={box(target)} />}
    </div>
  );
}
