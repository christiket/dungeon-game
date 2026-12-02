// Camera framing math, shared by the follow camera and the minimap.
import { TILE_PX } from './tileArt';

// Roughly how many tiles fit across / down the screen.
const VIEW_TILES_X = 22;
const VIEW_TILES_Y = 14;
// Phones show fewer tiles, but not so few the knight fills the screen.
const PHONE_TILES_X = 11;
const PHONE_TILES_Y = 10;
const MIN_ZOOM = 2;
const PHONE_MIN_ZOOM = 1;
const MAX_ZOOM = 4;
// Matches .dungeon-view padding.
export const MAP_PADDING = 12;

// Same breakpoints as the compact HUD (Hud.css).
export function isCompact(w: number, h: number): boolean {
  return w <= 640 || h <= 520;
}

export function pickZoom(w: number, h: number): number {
  const compact = isCompact(w, h);
  const tilesX = w <= 640 ? PHONE_TILES_X : VIEW_TILES_X;
  const tilesY = h <= 520 ? PHONE_TILES_Y : VIEW_TILES_Y;
  const fit = Math.min(w / (tilesX * TILE_PX), h / (tilesY * TILE_PX));
  // Half steps keep the pixel art from shimmering at odd scales.
  return Math.max(compact ? PHONE_MIN_ZOOM : MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(fit * 2) / 2));
}

// Center on `focus` but never show past the map edge (more than `slack`
// px); if the map is smaller than the screen on an axis, center the whole
// map on that axis instead.
export function axisOffset(view: number, mapSize: number, focus: number, zoom: number, slack = 0): number {
  const scaled = mapSize * zoom;
  if (scaled <= view) return Math.round((view - scaled) / 2);
  const ideal = view / 2 - focus * zoom;
  return Math.round(Math.min(slack, Math.max(view - scaled - slack, ideal)));
}

// On phones the HUD covers the screen's corners and edges, so the camera may
// pan this far past the map edge to keep the knight clear of it.
function edgeSlack(view: number, w: number, h: number): number {
  return isCompact(w, h) ? Math.min(160, view * 0.3) : 0;
}

// Whole-floor view: fit the map between the HUD bars, centered.
const FIXED_RESERVE_Y = 96;
const FIXED_RESERVE_X = 24;
const FIXED_MAX_ZOOM = 2;

export interface CameraFrame {
  tx: number;
  ty: number;
  zoom: number;
}

export function frameFor(
  mode: 'follow' | 'fixed',
  view: { w: number; h: number },
  map: { width: number; height: number },
  focus: { x: number; y: number },
): CameraFrame {
  const mapW = map.width * TILE_PX + MAP_PADDING * 2;
  const mapH = map.height * TILE_PX + MAP_PADDING * 2;
  if (mode === 'fixed') {
    const zoom = Math.max(
      0.2,
      Math.min(FIXED_MAX_ZOOM, (view.w - FIXED_RESERVE_X * 2) / mapW, (view.h - FIXED_RESERVE_Y * 2) / mapH),
    );
    return { zoom, tx: Math.round((view.w - mapW * zoom) / 2), ty: Math.round((view.h - mapH * zoom) / 2) };
  }
  const zoom = pickZoom(view.w, view.h);
  const fx = MAP_PADDING + (focus.x + 0.5) * TILE_PX;
  const fy = MAP_PADDING + (focus.y + 0.5) * TILE_PX;
  return {
    zoom,
    tx: axisOffset(view.w, mapW, fx, zoom, edgeSlack(view.w, view.w, view.h)),
    ty: axisOffset(view.h, mapH, fy, zoom, edgeSlack(view.h, view.w, view.h)),
  };
}
