/** Camera and screen-to-map arithmetic. Pure. The view is the 160x144 canvas. */
export const VIEW_W = 160;
export const VIEW_H = 144;
export const TILE = 16;

const axis = (mapSize, view, focus) => (mapSize <= view
  ? (mapSize - view) / 2
  : Math.max(0, Math.min(mapSize - view, focus - view / 2)));

/** Top-left of the view in map pixels. px/py is the hero's top-left in map pixels. */
export function cameraFor(mapWidth, mapHeight, px, py) {
  return {
    x: Math.round(axis(mapWidth * TILE, VIEW_W, px + TILE / 2)),
    y: Math.round(axis(mapHeight * TILE, VIEW_H, py + TILE / 2)),
  };
}

/** Tile under a tap. `rect` is the canvas's on-screen box in CSS pixels. */
export function tapToTile(point, rect, camera) {
  const x = ((point.clientX - rect.left) * VIEW_W) / rect.width + camera.x;
  const y = ((point.clientY - rect.top) * VIEW_H) / rect.height + camera.y;
  return [Math.floor(x / TILE), Math.floor(y / TILE)];
}

/**
 * Canvas scale in CSS pixels per game pixel: the largest that fits and still covers a whole number of
 * device pixels, so the art stays sharp (8/3 on a 3x phone 428 wide). If that is more than 20% smaller
 * than what would fit, use the fitted size (spec 3.1).
 */
export function screenScale(availableWidth, availableHeight, pixelRatio = 1) {
  const fitted = Math.min(availableWidth / VIEW_W, availableHeight / VIEW_H);
  const sharp = Math.floor(fitted * pixelRatio + 1e-6) / pixelRatio;
  if (sharp < 1) return fitted;
  // Measured against the size that would fit, so a short screen does not count as wasted width.
  return (fitted - sharp) / fitted > 0.2 ? fitted : sharp;
}
