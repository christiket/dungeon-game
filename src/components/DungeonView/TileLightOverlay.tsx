import type { TileLight } from '../../game/render/lighting';

interface TileLightOverlayProps {
  light?: TileLight;
}

// Shared between Tile (darkens/warms the tile's own art) and EntityLayer
// (darkens/warms whatever's standing on that tile) so both read the same
// lighting pass consistently.
export function TileLightOverlay({ light }: TileLightOverlayProps) {
  if (!light) return null;
  return (
    <>
      <div className="tile-shadow-overlay" style={{ backgroundColor: `rgba(0,0,0,${light.shadowAlpha})` }} />
      {light.glowAlpha > 0.01 && (
        <div className="tile-glow-overlay" style={{ backgroundColor: `rgba(${light.glowColor},${light.glowAlpha})` }} />
      )}
    </>
  );
}
