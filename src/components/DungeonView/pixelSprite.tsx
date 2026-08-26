import type { ReactElement } from 'react';

// Renders every cell of `matrix` matching `layer` as one <rect>, for
// building small pixel-art props (flames, skulls) out of a plain number
// grid instead of hand-drawn SVG paths — keeps them visually consistent
// with the tile art, which is built the same way.
export function pixelRects(matrix: number[][], layer: number, fill: string, pixelSize: number): ReactElement[] {
  const rects: ReactElement[] = [];
  matrix.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell === layer) {
        rects.push(
          <rect key={`${r}-${c}`} x={c * pixelSize} y={r * pixelSize} width={pixelSize} height={pixelSize} fill={fill} />,
        );
      }
    });
  });
  return rects;
}
