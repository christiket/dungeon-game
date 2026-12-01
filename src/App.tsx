import { useState } from 'react';
import { GameProvider, useGameState } from './context/GameContext';
import { useKeyboardInput } from './hooks/useKeyboardInput';
import { DungeonView } from './components/DungeonView/DungeonView';
import { StatsPanel } from './components/HUD/StatsPanel';
import { InventoryPanel } from './components/HUD/InventoryPanel';
import { LevelSelect } from './components/HUD/LevelSelect';
import { MainMenuScreen } from './components/screens/MainMenuScreen';
import { GameOverScreen } from './components/screens/GameOverScreen';
import { GameWonScreen } from './components/screens/GameWonScreen';
import { HistoryScreen } from './components/screens/HistoryScreen';
import { Camera } from './components/Camera';
import { Minimap } from './components/HUD/Minimap';
import { CameraToggle } from './components/HUD/CameraToggle';
import { TouchControls } from './components/HUD/TouchControls';
import './App.css';
import './components/HUD/Hud.css';

function GameScreen() {
  const state = useGameState();
  const [showHistory, setShowHistory] = useState(false);

  useKeyboardInput();

  if (state.status !== 'playing' && showHistory) {
    return <HistoryScreen onBack={() => setShowHistory(false)} />;
  }

  if (state.status === 'menu') {
    return <MainMenuScreen onShowHistory={() => setShowHistory(true)} />;
  }

  if (state.status === 'dead') {
    return <GameOverScreen />;
  }

  if (state.status === 'won') {
    return <GameWonScreen />;
  }

  return (
    <div className="game-layout">
      <Camera>
        <DungeonView />
      </Camera>
      <div className="hud">
        <div className="hud-top-left">
          <StatsPanel />
        </div>
        <div className="hud-top-right">
          <LevelSelect />
          <CameraToggle />
          <Minimap />
        </div>
        <div className="hud-bottom-center">
          <InventoryPanel />
        </div>
        <div className="hud-touch">
          <TouchControls />
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <GameProvider>
      <GameScreen />
    </GameProvider>
  );
}

export default App;
