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

/** The smallest tap target for a child, in CSS points. */
export const MIN_TARGET = 44;

/**
 * The tile a tap means. A tap on a person or thing is theirs; a tap just beside one counts as theirs
 * too, so each is at least MIN_TARGET wide on a small phone (an iPhone SE tile is only 32 pt).
 * `things` are the tiles of the people, objects and ways on the map.
 */
export function tapToTarget(point, rect, camera, things = []) {
  const tile = tapToTile(point, rect, camera);
  if (things.some((t) => t[0] === tile[0] && t[1] === tile[1])) return tile;
  const k = rect.width / VIEW_W;
  const pad = Math.max(0, (MIN_TARGET - TILE * k) / 2) / k;
  const x = ((point.clientX - rect.left) / rect.width) * VIEW_W + camera.x;
  const y = ((point.clientY - rect.top) / rect.height) * VIEW_H + camera.y;
  const near = things
    .map((t) => ({ t, d: Math.hypot(x - (t[0] * TILE + TILE / 2), y - (t[1] * TILE + TILE / 2)) }))
    .filter(({ t }) => x >= t[0] * TILE - pad && x < (t[0] + 1) * TILE + pad
      && y >= t[1] * TILE - pad && y < (t[1] + 1) * TILE + pad)
    .sort((a, b) => a.d - b.d)[0];
  return near ? near.t : tile;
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
