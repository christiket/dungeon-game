import { memo, type CSSProperties } from "react";
import type { Position, Prop, Visibility } from "../../game/types";
import type { Torch } from "../../game/render/torches";
import { TILE_PX } from "../../game/render/tileArt";
import { TALL_PX_H } from "../../game/render/obliqueTileset";
import { computeTileLight } from "../../game/render/lighting";
import { propSprite } from "../../game/render/propArt";
import { isDecal } from "../../game/dungeon/props";
import "./Props.css";

interface PropLayerProps {
  props: Prop[];
  visibility: Visibility[][];
  playerPos: Position;
  lights: Torch[];
}

// Set dressing, painted over the floor and under the characters. Decals lie
// flat in their tile; tall pieces stand on the bottom of their tile and rise
// above it (drawn top row first so nearer pieces overlap farther ones).
export function PropLayer({
  props,
  visibility,
  playerPos,
  lights,
}: PropLayerProps) {
  // Pond tiles show a shore only on sides that don't continue as water.
  // (Magma fissures join the same way.)
  const fluidKeys = (kind: string) => new Set(props.filter((p) => p.kind === kind).map((p) => `${p.x},${p.y}`));
  const fluids: Record<string, Set<string>> = { pool: fluidKeys('pool'), lava: fluidKeys('lava') };
  const poolMask = (p: Prop) => {
    const same = fluids[p.kind];
    return (
      (same.has(`${p.x},${p.y - 1}`) ? 1 : 0) |
      (same.has(`${p.x + 1},${p.y}`) ? 2 : 0) |
      (same.has(`${p.x},${p.y + 1}`) ? 4 : 0) |
      (same.has(`${p.x - 1},${p.y}`) ? 8 : 0)
    );
  };
  // Pews in a row join into one long bench.
  // (Feast tables too.)
  const rowKeys = (kind: string) => new Set(props.filter((p) => p.kind === kind).map((p) => `${p.x},${p.y}`));
  const rows: Record<string, Set<string>> = { pew: rowKeys('pew'), table: rowKeys('table') };
  const pewMask = (p: Prop) => {
    const same = rows[p.kind];
    return (same.has(`${p.x - 1},${p.y}`) ? 1 : 0) | (same.has(`${p.x + 1},${p.y}`) ? 2 : 0);
  };
  const ordered = [...props].sort(
    (a, b) => Number(!isDecal(a.kind)) - Number(!isDecal(b.kind)) || a.y - b.y,
  );
  return (
    <>
      {ordered.map((prop) => {
        const vis = visibility[prop.y]?.[prop.x] ?? "unseen";
        if (vis === "unseen") return null;
        // Light falls off like it does on the floor; quantized so a step
        // only touches the props whose brightness really changed.
        const shade =
          vis === "visible"
            ? Math.round(
                (1 -
                  computeTileLight(prop.x, prop.y, playerPos, lights)
                    .shadowAlpha *
                    0.9) *
                  10,
              ) / 10
            : 0;
        const shown =
          prop.kind === 'pool' || prop.kind === 'lava'
            ? { ...prop, variant: poolMask(prop) }
            : prop.kind === 'pew'
              ? { ...prop, variant: pewMask(prop) }
              : prop.kind === 'table'
                ? { ...prop, variant: pewMask(prop) | ((prop.x % 3) << 2) }
                : prop;
        return <PropView key={prop.id} prop={shown} shade={shade} />;
      })}
    </>
  );
}

const PropView = memo(function PropView({
  prop,
  shade,
}: {
  prop: Prop;
  shade: number;
}) {
  const art = propSprite(prop.kind, prop.variant, prop.used);
  const decal =
    isDecal(prop.kind) && prop.kind !== "fern" && prop.kind !== "crystal";
  const left = prop.x * TILE_PX + (TILE_PX - art.width) / 2;
  const top =
    prop.kind === "banner"
      ? (prop.y + 1) * TILE_PX - TALL_PX_H + 3
      : decal
        ? prop.y * TILE_PX
        : (prop.y + 1) * TILE_PX - art.height;
  const remembered = shade === 0;
  const style = {
    left,
    top,
    width: art.width,
    height: art.height,
    "--frames": art.frames,
    "--w": `${art.width}px`,
    backgroundImage: `url("${art.uri}")`,
    backgroundSize: `${art.width * art.frames}px ${art.height}px`,
    filter: remembered
      ? undefined
      : shade < 1
        ? `brightness(${shade})`
        : undefined,
    animationDelay: `${-((prop.x * 7 + prop.y * 13) % 10) / 10}s`,
  } as CSSProperties;
  const glows =
    !remembered &&
    (prop.kind === "brazier" ||
      prop.kind === "crystal" ||
      (prop.kind === "shrine" && !prop.used));
  return (
    <>
      {glows && (
        <div
          className={`prop-glow is-${prop.kind}`}
          style={{ left, top, width: art.width, height: art.height }}
        />
      )}
      <div
        className={`prop prop-${prop.kind}${art.frames > 1 ? " is-animated" : ""}${prop.used ? " is-used" : ""}${remembered ? " is-remembered" : ""}`}
        style={style}
      />
    </>
  );
});
