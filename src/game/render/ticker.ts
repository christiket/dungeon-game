// One shared 30fps clock for everything that glides (camera, entity moves,
// screen kick). Pixel games read better at a lower, steady frame rate than
// at a buttery 60, so motion advances in whole 1/30s frames.
export const FPS = 30;
export const FRAME_MS = 1000 / FPS;

type Tick = () => void;
const subscribers = new Set<Tick>();
let raf = 0;
let last = 0;

function loop(time: number) {
  raf = requestAnimationFrame(loop);
  // Small tolerance so a 60Hz display lands on every 2nd frame, 120Hz on every 4th.
  if (time - last < FRAME_MS - 2) return;
  last = time;
  subscribers.forEach((tick) => tick());
}

export function onFrame(tick: Tick): () => void {
  subscribers.add(tick);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => {
    subscribers.delete(tick);
    if (subscribers.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

// Eases `from` toward `to`, snapping once it's close enough to stop.
export function approach(from: number, to: number, rate: number, snap: number): number {
  const next = from + (to - from) * rate;
  return Math.abs(to - next) < snap ? to : next;
}
