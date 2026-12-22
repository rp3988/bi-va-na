/** Where to draw the objective arrow: bouncing over the target, or pinned to the screen edge. */
import { VIEW_W, VIEW_H, TILE } from './camera.js';

const EDGE = 10;

/** Returns the arrow's centre in view pixels and its angle (0 = pointing down). */
export function arrowPlacement(target, camera, now = 0) {
  const x = target[0] * TILE + TILE / 2 - camera.x;
  const y = target[1] * TILE + TILE / 2 - camera.y;
  const bounce = Math.floor(now / 250) % 2 ? 2 : 0;
  const onScreen = x >= 0 && x <= VIEW_W && y >= 0 && y <= VIEW_H;
  if (onScreen) return { x, y: Math.max(EDGE, y - TILE) - bounce, angle: 0, edge: false };
  const clampedX = Math.max(EDGE, Math.min(VIEW_W - EDGE, x));
  const clampedY = Math.max(EDGE, Math.min(VIEW_H - EDGE, y));
  const angle = Math.atan2(y - clampedY, x - clampedX) - Math.PI / 2;
  return { x: clampedX, y: clampedY, angle, edge: true };
}
