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

// Auto-explore, started from the HUD (or the X key) and run by the map's
// TravelLayer, which reports back whether it's exploring.
type ExploreHandler = () => void;
const exploreHandlers = new Set<ExploreHandler>();

export function requestExplore() {
  exploreHandlers.forEach((handle) => handle());
}

export function useExploreRequests(handle: ExploreHandler) {
  useEffect(() => {
    exploreHandlers.add(handle);
    return () => {
      exploreHandlers.delete(handle);
    };
  }, [handle]);
}

let exploring = false;
const exploreListeners = new Set<() => void>();

export function publishExploring(next: boolean) {
  if (next === exploring) return;
  exploring = next;
  exploreListeners.forEach((listener) => listener());
}

export function useExploring(): boolean {
  return useSyncExternalStore(
    (listener) => {
      exploreListeners.add(listener);
      return () => exploreListeners.delete(listener);
    },
    () => exploring,
  );
}
