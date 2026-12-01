import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

// Fits its child (the fixed-size dungeon map) inside the viewport by scaling
// it, leaving room at the top and bottom for the floating HUD so the panels
// never sit on top of the playable area at normal window sizes.
const RESERVE_TOP = 96;
const RESERVE_BOTTOM = 96;
const RESERVE_X = 24;
const MAX_SCALE = 2;

export function MapStage({ children }: { children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const content = contentRef.current;
    if (!stage || !content) return;

    const update = () => {
      // offsetWidth/Height ignore CSS transforms, so this is the natural size.
      const w = content.offsetWidth;
      const h = content.offsetHeight;
      if (!w || !h) return;
      const availW = stage.clientWidth - RESERVE_X * 2;
      const availH = stage.clientHeight - RESERVE_TOP - RESERVE_BOTTOM;
      setScale(Math.max(0.2, Math.min(MAX_SCALE, availW / w, availH / h)));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={stageRef} className="map-stage">
      <div ref={contentRef} className="map-stage-content" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
