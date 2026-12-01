import type { CSSProperties } from 'react';
import { itemSprite, monsterSprite } from '../../game/render/spriteArt';
import { TILE_PX } from '../../game/render/tileArt';
import './Sprites.css';

// Monster on the map: 2-frame breathing idle; mirrored so its weapon side
// faces the player. Falls back to null so callers can show the glyph.
export function MonsterSprite({ name, faceLeft }: { name: string; faceLeft: boolean }) {
  const strip = monsterSprite(name);
  if (!strip) return null;
  const style = {
    '--frames': strip.frames,
    backgroundImage: `url("${strip.uri}")`,
    // Desync idles a little so a pack of goblins doesn't breathe in unison.
    animationDelay: `${-((name.length * 137) % 900)}ms`,
  } as CSSProperties;
  return (
    <div className={`sprite monster-sprite${faceLeft ? ' is-mirrored' : ''}`}>
      <div className="sprite-shadow" />
      <div className="sprite-clip">
        <div className="sprite-strip" style={style} />
      </div>
    </div>
  );
}

// Item lying on the floor: gentle hover bob with a passing glint.
export function GroundItemSprite({ name, seed }: { name: string; seed: number }) {
  const strip = itemSprite(name);
  if (!strip) return null;
  return (
    <div className="sprite item-sprite" style={{ animationDelay: `${-(seed % 1600)}ms` }}>
      <div className="sprite-shadow" />
      <div className="item-float" style={{ animationDelay: `${-(seed % 1600)}ms` }}>
        <img className="sprite-img" src={strip.uri} alt="" width={TILE_PX} height={TILE_PX} draggable={false} />
        <div
          className="item-glint"
          style={
            {
              '--glint-mask': `url("${strip.uri}")`,
              animationDelay: `${(seed % 2400) - 2400}ms`,
            } as CSSProperties
          }
        />
      </div>
    </div>
  );
}

// Same item art for the HUD hotbar, scaled up.
export function ItemIcon({ name, size }: { name: string; size: number }) {
  const strip = itemSprite(name);
  if (!strip) return null;
  return <img className="sprite-img" src={strip.uri} alt="" width={size} height={size} draggable={false} />;
}
