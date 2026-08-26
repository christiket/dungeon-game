import type { CSSProperties } from 'react';
import type { Visibility } from '../../game/types';
import type { Torch as TorchData } from '../../game/render/torches';
import { TILE_PX } from '../../game/render/tileArt';
import { pixelRects } from './pixelSprite';
import './Torch.css';

interface TorchProps {
  torch: TorchData;
  visibility: Visibility;
}

// 5x7 grid of layers: 0 = empty, 1 = outer flame, 2 = mid flame, 3 = bright core.
// Tapered at top and bottom so it reads as an ember/flame silhouette.
const FLAME_MATRIX = [
  [0, 0, 1, 0, 0],
  [0, 1, 2, 1, 0],
  [1, 2, 3, 2, 1],
  [1, 2, 3, 2, 1],
  [0, 2, 3, 2, 0],
  [0, 1, 2, 1, 0],
  [0, 0, 1, 0, 0],
];
const FLAME_PX = 3;

export function Torch({ torch, visibility }: TorchProps) {
  if (visibility === 'unseen') return null;

  const dim = visibility === 'remembered';
  const delay = -((torch.seed % 900) / 1000);
  const style: CSSProperties = {
    left: torch.x * TILE_PX,
    top: torch.y * TILE_PX,
    width: TILE_PX,
    height: TILE_PX,
  };

  return (
    <div className={`torch${dim ? ' torch-dim' : ''}`} style={style}>
      <div
        className="torch-glow torch-glow-outer"
        style={{ background: `radial-gradient(circle, rgba(${torch.color.glow},0.28), transparent 70%)`, animationDelay: `${delay}s` }}
      />
      <div
        className="torch-glow torch-glow-inner"
        style={{ background: `radial-gradient(circle, rgba(${torch.color.glow},0.6), transparent 65%)`, animationDelay: `${delay - 0.4}s` }}
      />
      <svg
        className="torch-flame"
        viewBox={`0 0 ${5 * FLAME_PX} ${7 * FLAME_PX}`}
        style={{ animationDelay: `${delay}s`, '--torch-shadow-color': `rgba(${torch.color.glow},0.7)` } as CSSProperties}
      >
        <g className="flame-outer" style={{ animationDelay: `${delay}s` }}>
          {pixelRects(FLAME_MATRIX, 1, torch.color.outer, FLAME_PX)}
        </g>
        <g className="flame-mid" style={{ animationDelay: `${delay - 0.2}s` }}>
          {pixelRects(FLAME_MATRIX, 2, torch.color.mid, FLAME_PX)}
        </g>
        <g className="flame-core" style={{ animationDelay: `${delay - 0.35}s` }}>
          {pixelRects(FLAME_MATRIX, 3, torch.color.core, FLAME_PX)}
        </g>
      </svg>
      <div className="torch-bracket" />
    </div>
  );
}
