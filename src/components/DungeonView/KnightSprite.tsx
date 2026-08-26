import { useEffect, type CSSProperties } from 'react';
import { useGameDispatch } from '../../context/GameContext';
import type { Facing, PlayerState } from '../../game/render/knightArt';
import { KNIGHT_FRAMES, KNIGHT_FRAME_PX, knightFacing } from '../../game/render/knightArt';
import './KnightSprite.css';

interface KnightSpriteProps {
  facing: Facing;
  action: PlayerState;
  animKey: number;
}

const DURATIONS: Record<PlayerState, number> = { idle: 900, walk: 440, attack: 280, dead: 700 };

// walk/attack are transient — after roughly one cycle, settle back to idle.
// Because this component lives inside the tile at the player's *current*
// position, a walk step already unmounts this instance (the player moved to
// a different tile) before its timer would fire; only the final, no-longer-
// replaced instance actually needs this to bring itself back to idle.
//
// dead is terminal but the game screen swaps to GameOverScreen the instant
// status flips to 'dead', so that transition is deliberately delayed here —
// otherwise the collapse animation would never actually be visible.
export function KnightSprite({ facing, action, animKey }: KnightSpriteProps) {
  const dispatch = useGameDispatch();

  useEffect(() => {
    if (action === 'walk' || action === 'attack') {
      const timer = window.setTimeout(() => {
        dispatch({ type: 'PLAYER_SETTLE' });
      }, DURATIONS[action]);
      return () => window.clearTimeout(timer);
    }
    if (action === 'dead') {
      const timer = window.setTimeout(() => {
        dispatch({ type: 'FINALIZE_DEATH' });
      }, DURATIONS.dead + 50);
      return () => window.clearTimeout(timer);
    }
  }, [action, animKey, dispatch]);

  const { uri, mirrored } = knightFacing(action, facing);
  const frames = KNIGHT_FRAMES[action];
  const frameWidth = KNIGHT_FRAME_PX[action];

  const knightStyle = {
    '--frame-w': `${frameWidth}px`,
    '--frames': frames,
    '--dur': `${DURATIONS[action]}ms`,
  } as CSSProperties;

  return (
    <div className={`knight${mirrored ? ' is-mirrored' : ''}`} style={knightStyle}>
      <div className="knight__clip">
        <div
          key={`${action}-${animKey}`}
          className={`knight__strip knight__strip--${action}`}
          style={{ backgroundImage: `url("${uri}")` }}
        />
      </div>
    </div>
  );
}
