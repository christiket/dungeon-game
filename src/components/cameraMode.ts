import { useSyncExternalStore } from 'react';

// Player-chosen camera: 'follow' is the close-up that tracks the knight,
// 'fixed' shows the whole floor at once. A view preference, not game state,
// so it lives outside the reducer and survives new runs.
export type CameraMode = 'follow' | 'fixed';

const KEY = 'descent:camera';
const listeners = new Set<() => void>();

function read(): CameraMode {
  try {
    return localStorage.getItem(KEY) === 'fixed' ? 'fixed' : 'follow';
  } catch {
    return 'follow';
  }
}

let mode: CameraMode = read();

export function setCameraMode(next: CameraMode) {
  if (next === mode) return;
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private mode etc. — the choice just won't be remembered.
  }
  listeners.forEach((listener) => listener());
}

export function toggleCameraMode() {
  setCameraMode(mode === 'follow' ? 'fixed' : 'follow');
}

export function useCameraMode(): CameraMode {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => mode,
  );
}
