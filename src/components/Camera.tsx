import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useGameState } from '../context/GameContext';
import { frameFor, type CameraFrame } from '../game/render/camera';
import { FRAME_MS, onTick, smoothDamp } from '../game/render/ticker';
import { useCameraMode } from './cameraMode';

// How long the camera takes to catch up (seconds). A soft spring: it eases
// in, eases out, and never overshoots.
const PAN_TIME = 0.35;
const ZOOM_TIME = 0.3;
// Dead zone, in tiles from the screen center: the knight can wander this far
// before the camera moves at all, so single steps don't shift the whole view.
const DEAD_X = 2;
const DEAD_Y = 1.5;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Two modes (see cameraMode.ts): a close-up that trails the knight with a
// dead zone and a soft spring, stopping at the map edges, or a fixed whole-floor view. Switching modes eases
// between the two. It also plays the hit-impact kick on every blow.
export function Camera({ children }: { children: ReactNode }) {
  const { entities, playerId, dungeon, depth, lastHit } = useGameState();
  const mode = useCameraMode();
  const player = entities[playerId];
  const viewRef = useRef<HTMLDivElement>(null);
  const kickRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const update = () => setSize({ w: view.clientWidth, h: view.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  // Everything the per-frame loop needs, refreshed on each render.
  const live = useRef({ mode, size, dungeon, pos: player.pos });
  live.current = { mode, size, dungeon, pos: player.pos };

  const focus = useRef({ x: player.pos.x, y: player.pos.y });
  const current = useRef<CameraFrame | null>(null);
  const velocity = useRef({ tx: { v: 0 }, ty: { v: 0 }, zoom: { v: 0 } });

  const apply = () => {
    const el = trackRef.current;
    const c = current.current;
    if (!el || !c) return;
    // Snap to whole device pixels so tiles stay crisp while panning.
    const dpr = window.devicePixelRatio || 1;
    const px = (n: number) => Math.round(n * dpr) / dpr;
    el.style.transform = `translate(${px(c.tx)}px, ${px(c.ty)}px) scale(${c.zoom})`;
  };

  const targetFrame = () => {
    const { mode: m, size: sz, dungeon: d, pos } = live.current;
    // Drag the focus point only as far as needed to keep the knight inside
    // the dead zone.
    const f = focus.current;
    f.x = Math.min(pos.x + DEAD_X, Math.max(pos.x - DEAD_X, f.x));
    f.y = Math.min(pos.y + DEAD_Y, Math.max(pos.y - DEAD_Y, f.y));
    return frameFor(m, sz, d, f);
  };

  // Snap (no glide) on first show, on a new floor, and on window resize.
  useLayoutEffect(() => {
    focus.current = { x: player.pos.x, y: player.pos.y };
    current.current = targetFrame();
    velocity.current = { tx: { v: 0 }, ty: { v: 0 }, zoom: { v: 0 } };
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depth, size.w, size.h]);

  useEffect(
    () =>
      onTick((dt) => {
        const c = current.current;
        if (!c) return;
        const t = targetFrame();
        if (c.tx === t.tx && c.ty === t.ty && c.zoom === t.zoom) return;
        if (reducedMotion()) {
          current.current = t;
        } else {
          const v = velocity.current;
          c.tx = smoothDamp(c.tx, t.tx, v.tx, PAN_TIME, dt);
          c.ty = smoothDamp(c.ty, t.ty, v.ty, PAN_TIME, dt);
          c.zoom = smoothDamp(c.zoom, t.zoom, v.zoom, ZOOM_TIME, dt);
        }
        apply();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Impact kick: a quick shove along the swing, a decaying shake and a small
  // zoom punch, plus a brief hit-stop on the fighters' animations.
  useLayoutEffect(() => {
    const el = kickRef.current;
    if (!el || !lastHit || !player || reducedMotion()) return;

    const frozen = Array.from(el.querySelectorAll<HTMLElement>('.knight, .sprite-strip')).flatMap((n) =>
      n.getAnimations(),
    );
    frozen.forEach((anim) => anim.pause());
    const resume = window.setTimeout(() => frozen.forEach((anim) => anim.play()), lastHit.killed ? 110 : 70);

    const dx = Math.sign(lastHit.pos.x - player.pos.x);
    const dy = Math.sign(lastHit.pos.y - player.pos.y);
    const k = lastHit.killed ? 1.6 : 1;
    const a = 7 * k;
    const p = 1 + 0.035 * k;
    const frame = (x: number, y: number, s: number) => ({ transform: `translate(${x}px, ${y}px) scale(${s})` });
    const duration = lastHit.killed ? 320 : 240;
    el.animate(
      [
        frame(0, 0, 1),
        frame(dx * a, dy * a, p),
        frame(-dx * a * 0.6 + dy * a * 0.35, -dy * a * 0.6 + dx * a * 0.35, p * 0.995),
        frame(dx * a * 0.35 - dy * a * 0.25, dy * a * 0.35 - dx * a * 0.25, 1 + (p - 1) * 0.5),
        frame(-dx * a * 0.15, -dy * a * 0.15, 1 + (p - 1) * 0.2),
        frame(0, 0, 1),
      ],
      // Stepped to the same 30fps as everything else.
      { duration, easing: `steps(${Math.round(duration / FRAME_MS)}, end)` },
    );
    return () => {
      window.clearTimeout(resume);
      frozen.forEach((anim) => anim.play());
    };
    // Only on a new hit, not on every player move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastHit?.key]);

  return (
    <div ref={viewRef} className={`camera-view is-${mode}`}>
      <div ref={kickRef} className="camera-kick" style={{ transformOrigin: `${size.w / 2}px ${size.h / 2}px` }}>
        <div ref={trackRef} className="camera-track">
          {children}
        </div>
      </div>
      <div className="camera-vignette" aria-hidden="true" />
    </div>
  );
}
