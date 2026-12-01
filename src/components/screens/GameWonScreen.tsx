import { useGameDispatch, useGameState } from '../../context/GameContext';
import { TIER_COUNT, getTierName, MAX_DEPTH } from '../../game/depthTier';
import { RunStats } from './RunStats';
import { HeroStage, SplashScene } from './SplashScene';
import { newSeed, useSplashKeys } from './splashKeys';

export function GameWonScreen() {
  const state = useGameState();
  const dispatch = useGameDispatch();
  const again = () => dispatch({ type: 'NEW_GAME', seed: newSeed() });
  const menu = () => dispatch({ type: 'RETURN_TO_MENU' });
  useSplashKeys(again, menu);

  return (
    <SplashScene mood="victory" tier={TIER_COUNT - 1}>
      <p className="splash-eyebrow">Victory</p>
      <h1 className="splash-title">ESCAPED</h1>
      <p className="splash-tagline">
        You climbed out of <strong>{getTierName(MAX_DEPTH)}</strong> and back into the light. Few ever do.
      </p>

      <HeroStage mood="victory" />

      <RunStats state={state} />

      <div className="splash-actions">
        <button className="splash-btn splash-btn--primary" onClick={again}>
          Descend Again <kbd>ENTER</kbd>
        </button>
        <button className="splash-btn" onClick={menu}>
          Main Menu
        </button>
      </div>
    </SplashScene>
  );
}
