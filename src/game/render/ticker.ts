// Shared animation clocks.
//  - onTick: every display frame, with the elapsed time. Used for anything
//    that moves the whole view (camera pan, character glide): panning the
//    screen at a low frame rate judders and is hard on the eyes.
//  - FPS / FRAME_MS: the chunky 30fps cadence kept for short pixel effects
//    (e.g. the hit shake), where a stepped look suits the art.
export const FPS = 30;
export const FRAME_MS = 1000 / FPS;

type Tick = (dt: number) => void;
const subscribers = new Set<Tick>();
let raf = 0;
let last = 0;

function loop(time: number) {
  raf = requestAnimationFrame(loop);
  // Seconds since the last frame; capped so a background tab coming back
  // doesn't fling everything across the map in one frame.
  const dt = last ? Math.min(0.1, (time - last) / 1000) : 1 / 60;
  last = time;
  subscribers.forEach((tick) => tick(dt));
}

export function onTick(tick: Tick): () => void {
  subscribers.add(tick);
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(loop);
  }
  return () => {
    subscribers.delete(tick);
    if (subscribers.size === 0 && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}

// Critically damped spring toward `target` (a la Unity's SmoothDamp): starts
// gently, never overshoots, and settles smoothly instead of creeping.
export function smoothDamp(
  current: number,
  target: number,
  velocity: { v: number },
  smoothTime: number,
  dt: number,
): number {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity.v + omega * change) * dt;
  velocity.v = (velocity.v - omega * temp) * decay;
  let out = target + (change + temp) * decay;
  if (target - current > 0 === out > target) {
    out = target;
    velocity.v = 0;
  }
  return out;
}
