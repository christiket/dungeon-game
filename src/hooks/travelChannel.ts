import { useEffect, useSyncExternalStore } from 'react';
import type { Position } from '../game/types';

// Lets things outside the map (the minimap) start a click-to-travel trip and
// see where the current one is headed. The map's TravelLayer owns the actual
// walking; this is just the mailbox between them.

type RequestHandler = (pos: Position) => void;
const handlers = new Set<RequestHandler>();

export function requestTravel(pos: Position) {
  handlers.forEach((handle) => handle(pos));
}

export function useTravelRequests(handle: RequestHandler) {
  useEffect(() => {
    handlers.add(handle);
    return () => {
      handlers.delete(handle);
    };
  }, [handle]);
}

let target: Position | null = null;
const listeners = new Set<() => void>();

export function publishTravelTarget(next: Position | null) {
  if (next === target) return;
  target = next;
  listeners.forEach((listener) => listener());
}

export function useTravelTarget(): Position | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => target,
  );
}
