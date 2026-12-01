import { useEffect, useRef } from 'react';

// Enter triggers `onPrimary`, Escape triggers `onSecondary`. Ignores the
// first moments after mount and held-key repeats, so the Enter that
// finished a run (descending the last stairs) can't instantly start a new one.
export function useSplashKeys(onPrimary: () => void, onSecondary?: () => void) {
  const readyAt = useRef(0);
  const handlers = useRef({ onPrimary, onSecondary });
  handlers.current = { onPrimary, onSecondary };

  useEffect(() => {
    readyAt.current = performance.now() + 600;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || performance.now() < readyAt.current) return;
      // A button the player tabbed to handles its own Enter natively.
      if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handlers.current.onPrimary();
      } else if (e.key === 'Escape' && handlers.current.onSecondary) {
        e.preventDefault();
        handlers.current.onSecondary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
