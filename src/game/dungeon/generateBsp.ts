import type { DungeonLevel, Room, Tile } from '../types';
import type { Rng } from '../rng';

const MIN_LEAF_SIZE = 8;
const MAX_DEPTH = 5;
const MIN_ROOM_SIZE = 4;

interface BspNode {
  x: number;
  y: number;
  w: number;
  h: number;
  left?: BspNode;
  right?: BspNode;
  room?: Room;
}

function splitNode(node: BspNode, depth: number, rng: Rng): void {
  if (depth >= MAX_DEPTH) return;

  const canSplitHorizontally = node.h >= MIN_LEAF_SIZE * 2;
  const canSplitVertically = node.w >= MIN_LEAF_SIZE * 2;
  if (!canSplitHorizontally && !canSplitVertically) return;

  const splitHorizontally = canSplitHorizontally && canSplitVertically
    ? rng.nextBool()
    : canSplitHorizontally;

  if (splitHorizontally) {
    const splitY = rng.nextInt(MIN_LEAF_SIZE, node.h - MIN_LEAF_SIZE);
    node.left = { x: node.x, y: node.y, w: node.w, h: splitY };
    node.right = { x: node.x, y: node.y + splitY, w: node.w, h: node.h - splitY };
  } else {
    const splitX = rng.nextInt(MIN_LEAF_SIZE, node.w - MIN_LEAF_SIZE);
    node.left = { x: node.x, y: node.y, w: splitX, h: node.h };
    node.right = { x: node.x + splitX, y: node.y, w: node.w - splitX, h: node.h };
  }

  splitNode(node.left, depth + 1, rng);
  splitNode(node.right, depth + 1, rng);
}

function createRooms(node: BspNode, rng: Rng): void {
  if (node.left || node.right) {
    if (node.left) createRooms(node.left, rng);
    if (node.right) createRooms(node.right, rng);
    return;
  }

  const w = rng.nextInt(MIN_ROOM_SIZE, Math.max(MIN_ROOM_SIZE, node.w - 2));
  const h = rng.nextInt(MIN_ROOM_SIZE, Math.max(MIN_ROOM_SIZE, node.h - 2));
  const x = node.x + rng.nextInt(1, Math.max(1, node.w - w - 1));
  const y = node.y + rng.nextInt(1, Math.max(1, node.h - h - 1));
  node.room = { x, y, w, h };
}

function findRoom(node: BspNode): Room {
  if (node.room) return node.room;
  if (node.left) return findRoom(node.left);
  return findRoom(node.right as BspNode);
}

function collectRooms(node: BspNode, rooms: Room[]): void {
  if (node.room) {
    rooms.push(node.room);
    return;
  }
  if (node.left) collectRooms(node.left, rooms);
  if (node.right) collectRooms(node.right, rooms);
}

function carveRoom(tiles: Tile[][], room: Room): void {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      tiles[y][x] = { type: 'floor' };
    }
  }
}

function carveHLine(tiles: Tile[][], x1: number, x2: number, y: number): void {
  const [start, end] = x1 < x2 ? [x1, x2] : [x2, x1];
  for (let x = start; x <= end; x++) tiles[y][x] = { type: 'floor' };
}

function carveVLine(tiles: Tile[][], y1: number, y2: number, x: number): void {
  const [start, end] = y1 < y2 ? [y1, y2] : [y2, y1];
  for (let y = start; y <= end; y++) tiles[y][x] = { type: 'floor' };
}

function carveCorridor(tiles: Tile[][], from: Room, to: Room, rng: Rng): void {
  const fromCenter = { x: Math.floor(from.x + from.w / 2), y: Math.floor(from.y + from.h / 2) };
  const toCenter = { x: Math.floor(to.x + to.w / 2), y: Math.floor(to.y + to.h / 2) };

  if (rng.nextBool()) {
    carveHLine(tiles, fromCenter.x, toCenter.x, fromCenter.y);
    carveVLine(tiles, fromCenter.y, toCenter.y, toCenter.x);
  } else {
    carveVLine(tiles, fromCenter.y, toCenter.y, fromCenter.x);
    carveHLine(tiles, fromCenter.x, toCenter.x, toCenter.y);
  }
}

function connectSubtrees(node: BspNode, tiles: Tile[][], rng: Rng): void {
  if (!node.left || !node.right) return;
  connectSubtrees(node.left, tiles, rng);
  connectSubtrees(node.right, tiles, rng);
  carveCorridor(tiles, findRoom(node.left), findRoom(node.right), rng);
}

export function generateDungeon(width: number, height: number, rng: Rng): DungeonLevel {
  const tiles: Tile[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ type: 'wall' as const })),
  );

  const root: BspNode = { x: 1, y: 1, w: width - 2, h: height - 2 };
  splitNode(root, 0, rng);
  createRooms(root, rng);

  const rooms: Room[] = [];
  collectRooms(root, rooms);
  rooms.forEach((room) => carveRoom(tiles, room));
  connectSubtrees(root, tiles, rng);

  const firstRoom = rooms[0];
  const lastRoom = rooms[rooms.length - 1];
  const playerStart = {
    x: Math.floor(firstRoom.x + firstRoom.w / 2),
    y: Math.floor(firstRoom.y + firstRoom.h / 2),
  };
  const stairsDown = {
    x: Math.floor(lastRoom.x + lastRoom.w / 2),
    y: Math.floor(lastRoom.y + lastRoom.h / 2),
  };
  tiles[stairsDown.y][stairsDown.x] = { type: 'stairsDown' };

  return { width, height, tiles, rooms, playerStart, stairsDown };
}
