import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useGameState } from '../context/GameContext';
import { frameFor, type CameraFrame } from '../game/render/camera';
import { FRAME_MS, approach, onFrame } from '../game/render/ticker';
import { useCameraMode } from './cameraMode';

// Share of the remaining distance the camera covers per 1/30s frame. Lower
// than the knight's glide, so the view trails slightly and never jerks.
const FOLLOW_RATE = 0.22;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Two modes (see cameraMode.ts): a close-up that trails the knight, easing to
// a stop at the map edges, or a fixed whole-floor view. Switching modes eases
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

  const target = frameFor(mode, size, dungeon, player.pos);
  const targetRef = useRef(target);
  targetRef.current = target;
  const current = useRef<CameraFrame | null>(null);

  const apply = () => {
    const el = trackRef.current;
    const c = current.current;
    if (el && c) el.style.transform = `translate(${Math.round(c.tx)}px, ${Math.round(c.ty)}px) scale(${c.zoom})`;
  };

  // Snap (no glide) on first show, on a new floor, and on window resize.
  useLayoutEffect(() => {
    current.current = { ...targetRef.current };
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depth, size.w, size.h]);

  useEffect(
    () =>
      onFrame(() => {
        const c = current.current;
        const t = targetRef.current;
        if (!c) return;
        if (c.tx === t.tx && c.ty === t.ty && c.zoom === t.zoom) return;
        if (reducedMotion()) {
          current.current = { ...t };
        } else {
          c.tx = approach(c.tx, t.tx, FOLLOW_RATE, 1.5);
          c.ty = approach(c.ty, t.ty, FOLLOW_RATE, 1.5);
          c.zoom = approach(c.zoom, t.zoom, FOLLOW_RATE, 0.004);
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
