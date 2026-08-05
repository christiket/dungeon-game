import type { GameState, RunHistoryEntry } from './types';

const SAVE_KEY = 'roguelike:save';
const HISTORY_KEY = 'roguelike:history';

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // localStorage can throw in private browsing / when quota is exceeded;
    // losing autosave isn't fatal, so fail silently.
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function loadRunHistory(): RunHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as RunHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveRunToHistory(entry: RunHistoryEntry): void {
  try {
    const history = loadRunHistory();
    history.push(entry);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}
