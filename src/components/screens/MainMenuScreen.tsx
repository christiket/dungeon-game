import { useGameDispatch } from '../../context/GameContext';
import { MAX_DEPTH } from '../../game/depthTier';
import { HeroStage, KeyHint, SplashScene } from './SplashScene';
import { newSeed, useSplashKeys } from './splashKeys';

interface MainMenuScreenProps {
  onShowHistory: () => void;
}

export function MainMenuScreen({ onShowHistory }: MainMenuScreenProps) {
  const dispatch = useGameDispatch();
  const start = () => dispatch({ type: 'NEW_GAME', seed: newSeed() });
  useSplashKeys(start);

  return (
    <SplashScene mood="title" tier={0}>
      <p className="splash-eyebrow">A roguelike dungeon crawl</p>
      <h1 className="splash-title">DESCENT</h1>
      <p className="splash-tagline">
        <strong>{MAX_DEPTH} floors down. One life. No way back.</strong> Every floor is freshly carved and darker than
        the last.
      </p>

      <HeroStage mood="title" />

      <div className="splash-actions">
        <button className="splash-btn splash-btn--primary" onClick={start}>
          Begin the Descent <kbd>ENTER</kbd>
        </button>
        <button className="splash-btn" onClick={onShowHistory}>
          Run History
        </button>
      </div>

      <div className="splash-controls">
        <KeyHint keys={['W', 'A', 'S', 'D']} label="Move / attack" />
        <KeyHint keys={['Click']} label="Travel" />
        <KeyHint keys={['X']} label="Explore" />
        <KeyHint keys={['Enter']} label="Take stairs" />
        <KeyHint keys={['1–8']} label="Use item" />
      </div>
    </SplashScene>
  );
}
