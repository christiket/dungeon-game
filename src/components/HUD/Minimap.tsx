import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useGameState } from '../../context/GameContext';
import { TILE_PX } from '../../game/render/tileArt';
import { MAP_PADDING, frameFor } from '../../game/render/camera';
import { useCameraMode } from '../cameraMode';
import { nearestReachable } from '../../game/pathfinding';
import { blockedByMonsters } from '../../hooks/useAutoTravel';
import { requestTravel, useTravelTarget } from '../../hooks/travelChannel';
import type { Position, PropKind } from '../../game/types';
import { propBlocks } from '../../game/dungeon/props';

// Pixels per tile on the minimap.
const CELL = 4;

const COLORS = {
  wallSeen: '#3b3848',
  wallLit: '#6a6580',
  floorSeen: '#24222e',
  floorLit: '#4a4658',
  stairs: '#f2c14e',
  monster: '#ff5468',
  item: '#7fd7ff',
  player: '#ffffff',
  view: 'rgba(255, 255, 255, 0.35)',
  aim: 'rgba(255, 255, 255, 0.85)',
  obstacle: '#5a5668',
  spent: '#55515f',
  target: '#f2c14e',
};

const PROP_MARKERS: Partial<Record<PropKind, string>> = {
  shrine: '#ffd76a',
  fountain: '#5fd8f0',
  chest: '#ff9a3c',
  tree: '#b8f060',
  cocoon: '#e8e4d8',
  altar: '#fff0b0',
  lectern: '#c8a0ff',
  sarcophagus: '#d8c8a0',
  knot: '#ff4a4a',
  mirror: '#c9c9ff',
  anvil: '#ffb04a',
  pact: '#c890ff',
  cage: '#e0c0ff',
  throne: '#ffd76a',
  rack: '#b8c0cc',
  armorStand: '#b8885a',
};

// Whole-floor overview: everything you've explored, what you can see right
// now, the stairs once found, and a box showing the camera's current view.
export function Minimap() {
  const state = useGameState();
  const { dungeon, visibility, entities, playerId } = state;
  const mode = useCameraMode();
  const target = useTravelTarget();
  const [hover, setHover] = useState<Position | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const width = dungeon.width * CELL;
  const height = dungeon.height * CELL;
  const player = entities[playerId];

  // Where a click right now would actually send you.
  const aim = useMemo(
    () => (hover ? nearestReachable(dungeon, visibility, player.pos, hover, blockedByMonsters(state)) : null),
    [hover, dungeon, visibility, player.pos, state],
  );

  const tileAt = (event: MouseEvent<HTMLCanvasElement>): Position => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(dungeon.width - 1, Math.floor(((event.clientX - rect.left) / rect.width) * dungeon.width))),
      y: Math.max(0, Math.min(dungeon.height - 1, Math.floor(((event.clientY - rect.top) / rect.height) * dungeon.height))),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (let y = 0; y < dungeon.height; y++) {
      for (let x = 0; x < dungeon.width; x++) {
        const vis = visibility[y][x];
        if (vis === 'unseen') continue;
        const lit = vis === 'visible';
        const type = dungeon.tiles[y][x].type;
        if (type === 'wall') {
          // Only draw walls that border floor, so rooms read as outlines.
          const edge = [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ].some(([dx, dy]) => dungeon.tiles[y + dy]?.[x + dx]?.type !== 'wall' && dungeon.tiles[y + dy]?.[x + dx]);
          if (!edge) continue;
          ctx.fillStyle = lit ? COLORS.wallLit : COLORS.wallSeen;
        } else {
          ctx.fillStyle = lit ? COLORS.floorLit : COLORS.floorSeen;
        }
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        if (type === 'stairsDown') {
          ctx.fillStyle = COLORS.stairs;
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }
    }

    // Set dressing once seen: obstacles as solid blocks, and the places worth
    // a detour (shrine, fountain, chest) as bright markers until used.
    for (const p of dungeon.props ?? []) {
      if (visibility[p.y]?.[p.x] === 'unseen') continue;
      const marker = PROP_MARKERS[p.kind];
      if (p.kind === 'pool' || p.kind === 'lava') {
        ctx.fillStyle = p.kind === 'lava' ? '#ff7a2a' : '#2f6a5a';
        ctx.fillRect(p.x * CELL, p.y * CELL, CELL, CELL);
      } else if (p.kind === 'thread') {
        // The red thread shows as a faint trail on the map too.
        ctx.fillStyle = 'rgba(255, 74, 74, 0.6)';
        ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2);
      } else if (p.kind === 'cocoon' && p.used) {
        continue;
      } else if (marker) {
        ctx.fillStyle = p.used ? COLORS.spent : marker;
        ctx.fillRect(p.x * CELL - 0.5, p.y * CELL - 0.5, CELL + 1, CELL + 1);
      } else if (propBlocks(p.kind)) {
        ctx.fillStyle = COLORS.obstacle;
        ctx.fillRect(p.x * CELL + 0.5, p.y * CELL + 0.5, CELL - 1, CELL - 1);
      }
    }

    for (const e of Object.values(entities)) {
      if (e.isPlayer || visibility[e.pos.y]?.[e.pos.x] !== 'visible') continue;
      ctx.fillStyle = e.groundItem ? COLORS.item : COLORS.monster;
      const inset = e.groundItem ? 1 : 0.5;
      ctx.fillRect(e.pos.x * CELL + inset, e.pos.y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
    }

    // The camera's current view, in map tiles.
    const { tx, ty, zoom } = frameFor('follow', viewport, dungeon, { x: player.pos.x, y: player.pos.y });
    const toCell = (px: number) => ((px - MAP_PADDING) / TILE_PX) * CELL;
    const left = toCell(-tx / zoom);
    const top = toCell(-ty / zoom);
    const right = toCell((viewport.w - tx) / zoom);
    const bottom = toCell((viewport.h - ty) / zoom);
    ctx.strokeStyle = COLORS.view;
    ctx.lineWidth = 1;
    const l = Math.max(0.5, left);
    const t = Math.max(0.5, top);
    ctx.strokeRect(l, t, Math.min(width - 0.5, right) - l, Math.min(height - 0.5, bottom) - t);

    const outline = (p: Position, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x * CELL - 1.5, p.y * CELL - 1.5, CELL + 3, CELL + 3);
    };
    if (target) {
      ctx.fillStyle = COLORS.target;
      ctx.fillRect(target.x * CELL + 1, target.y * CELL + 1, CELL - 2, CELL - 2);
      outline(target, COLORS.target);
    }
    if (aim && !target) outline(aim, COLORS.aim);

    // Player last, with a soft glow so it's easy to find.
    const px = player.pos.x * CELL + CELL / 2;
    const py = player.pos.y * CELL + CELL / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(px, py, CELL * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.player;
    ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
  }, [dungeon, visibility, entities, player.pos.x, player.pos.y, width, height, viewport, mode, target, aim]);

  // The full-map camera already shows everything.
  if (mode === 'fixed') return null;

  return (
    <section className="hud-panel hud-minimap" aria-label="Minimap">
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        title="Click to travel there"
        onMouseMove={(event) => {
          const t = tileAt(event);
          if (!hover || hover.x !== t.x || hover.y !== t.y) setHover(t);
        }}
        onMouseLeave={() => setHover(null)}
        onClick={(event) => requestTravel(tileAt(event))}
      />
    </section>
  );
}
