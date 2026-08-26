import type { Visibility } from '../../game/types';
import type { Skull as SkullData } from '../../game/render/skulls';
import { TILE_PX } from '../../game/render/tileArt';
import { pixelRects } from './pixelSprite';
import './Skull.css';

interface SkullProps {
  skull: SkullData;
  visibility: Visibility;
}

// 6x6 grid: 1 = bone, 2 = eye socket, 3 = teeth gap.
const SKULL_MATRIX = [
  [0, 0, 1, 1, 0, 0],
  [0, 1, 1, 1, 1, 0],
  [1, 1, 2, 2, 1, 1],
  [1, 1, 1, 1, 1, 1],
  [0, 1, 3, 3, 1, 0],
  [0, 0, 1, 1, 0, 0],
];
const SKULL_PX = 2;
const BONE = '#d8d0c0';
const SOCKET_DARK = '#141018';

export function Skull({ skull, visibility }: SkullProps) {
  if (visibility === 'unseen') return null;

  const dim = visibility === 'remembered';
  const eyeColor = skull.eyeGlow ? `rgb(${skull.eyeGlow})` : SOCKET_DARK;
  const delay = -((skull.seed % 700) / 1000);

  const style = {
    left: skull.x * TILE_PX,
    top: skull.y * TILE_PX,
    width: TILE_PX,
    height: TILE_PX,
  };

  return (
    <div className={`skull-prop${dim ? ' skull-dim' : ''}`} style={style}>
      {skull.eyeGlow && !dim && (
        <div
          className="skull-glow"
          style={{ background: `radial-gradient(circle, rgba(${skull.eyeGlow},0.5), transparent 70%)`, animationDelay: `${delay}s` }}
        />
      )}
      <svg
        className={skull.eyeGlow && !dim ? 'skull-eyes-glow' : undefined}
        viewBox={`0 0 ${6 * SKULL_PX} ${6 * SKULL_PX}`}
        width="65%"
        height="65%"
        style={{ animationDelay: `${delay}s` }}
      >
        {pixelRects(SKULL_MATRIX, 1, BONE, SKULL_PX)}
        {pixelRects(SKULL_MATRIX, 3, SOCKET_DARK, SKULL_PX)}
        {pixelRects(SKULL_MATRIX, 2, eyeColor, SKULL_PX)}
      </svg>
    </div>
  );
}
