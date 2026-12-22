// Grid shortest path, shared by the engine (tap-to-walk) and the content validator.
// Contract: contracts.js item 3. Pure: no DOM.

const STEPS = [[0, -1], [-1, 0], [1, 0], [0, 1]];

export function findPath(grid, from, to, { stopAdjacent = false } = {}) {
  const { width, height, isBlocked } = grid;
  const inside = (t) => Array.isArray(t) && Number.isInteger(t[0]) && Number.isInteger(t[1])
    && t[0] >= 0 && t[1] >= 0 && t[0] < width && t[1] < height;
  if (!inside(from) || !inside(to)) return null;
  const [tx, ty] = to;
  const arrived = stopAdjacent
    ? (x, y) => Math.abs(x - tx) + Math.abs(y - ty) <= 1
    : (x, y) => x === tx && y === ty;
  if (arrived(from[0], from[1])) return [];
  // A blocked goal can only be reached "next to", never stood on.
  if (!stopAdjacent && isBlocked(tx, ty)) return null;

  const start = from[1] * width + from[0];
  const cameFrom = new Map([[start, -1]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const x = current % width;
    const y = (current - x) / width;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (cameFrom.has(next) || isBlocked(nx, ny)) continue;
      cameFrom.set(next, current);
      if (arrived(nx, ny)) return rebuild(cameFrom, next, width);
      queue.push(next);
    }
  }
  return null;
}

function rebuild(cameFrom, end, width) {
  const path = [];
  for (let at = end; cameFrom.get(at) !== -1; at = cameFrom.get(at)) {
    path.push([at % width, Math.floor(at / width)]);
  }
  return path.reverse();
}
