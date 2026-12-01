import { useGameDispatch, useGameState } from '../../context/GameContext';
import { getDepthTier, getTierName } from '../../game/depthTier';
import type { GameState } from '../../game/types';
import { RunStats } from './RunStats';
import { HeroStage, SplashScene } from './SplashScene';
import { newSeed, useSplashKeys } from './splashKeys';

// The killer is whoever landed the last hit, recorded in the log as
// "The <Monster> hits you for N damage."
function killerName(state: GameState): string | null {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const match = /^The (.+) hits you/.exec(state.log[i]);
    if (match) return match[1];
  }
  return null;
}

function article(name: string): string {
  return /^[aeiou]/i.test(name) ? 'an' : 'a';
}

export function GameOverScreen() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const again = () => dispatch({ type: 'NEW_GAME', seed: newSeed() });
  const menu = () => dispatch({ type: 'RETURN_TO_MENU' });
  useSplashKeys(again, menu);

  const killer = killerName(state);
  const tier = getDepthTier(state.depth);

  return (
    <SplashScene mood="death" tier={tier}>
      <p className="splash-eyebrow">Your run has ended</p>
      <h1 className="splash-title">YOU DIED</h1>
      <p className="splash-tagline">
        {killer ? (
          <>
            Slain by {article(killer)} <strong>{killer}</strong>
          </>
        ) : (
          'Fallen'
        )}{' '}
        on depth {state.depth}, in <strong>{getTierName(state.depth)}</strong>.
      </p>

      <HeroStage mood="death" />

      <RunStats state={state} />

      <div className="splash-actions">
        <button className="splash-btn splash-btn--primary" onClick={again}>
          Try Again <kbd>ENTER</kbd>
        </button>
        <button className="splash-btn" onClick={menu}>
          Main Menu
        </button>
      </div>
    </SplashScene>
  );
}
