import type { GameState } from './types';

export type Direction = { dx: number; dy: number };

export type GameAction =
  | { type: 'NEW_GAME'; seed: number }
  | { type: 'MOVE_PLAYER'; direction: Direction }
  | { type: 'USE_ITEM'; itemId: string }
  | { type: 'EQUIP_ITEM'; itemId: string }
  | { type: 'DESCEND' }
  | { type: 'RETURN_TO_MENU' }
  | { type: 'LOAD_STATE'; state: GameState };
