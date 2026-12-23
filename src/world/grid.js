/** Map data wrapper (contracts.js item 6): what is where, and what blocks walking. Pure. */
export const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

export const same = (a, b) => a[0] === b[0] && a[1] === b[1];
export const isAdjacent = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

export function dirToward(from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'r' : 'l';
  return dy > 0 ? 'd' : 'u';
}

export function createMap(data) {
  const width = data.rows[0].length;
  const height = data.rows.length;
  const objects = data.objects ?? [];
  const npcs = data.npcs ?? [];
  const exits = data.exits ?? [];
  // A person or thing with `fromDay` is not there before that day: not drawn, solid or tappable.
  const shown = (thing) => !(thing.fromDay > map.day);
  const at = (list, tile) => list.find((item) => same(item.at, tile) && shown(item)) ?? null;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const map = {
    id: data.id, tileset: data.tileset, rows: data.rows, start: data.start,
    // Only exactly true lets the child ride; a missing or odd value means walk-only (fail closed).
    ride: data.ride === true,
    width, height, objects, npcs, exits, inside, shown,
    /** The number of the day being played (world.setDay); until it is set, everything shows. */
    day: Infinity,
    objectAt: (tile) => at(objects, tile),
    npcAt: (tile) => at(npcs, tile),
    exitAt: (tile) => at(exits, tile),
    /** Where a door object leads. */
    doorExit: (door) => at(exits, door.at) ?? exits[0] ?? null,
    /** Something the child walks up to (or into) and uses, rather than stands on. */
    thingAt: (tile) => map.objectAt(tile) ?? map.npcAt(tile) ?? map.exitAt(tile),
    /** Tiles of everything shown that can be tapped on (people, objects, ways). */
    tapTargets: () => [...objects, ...npcs, ...exits].filter(shown).map((item) => item.at),
    isBlocked(x, y) {
      if (!inside(x, y)) return true;
      if (data.solid.includes(data.rows[y][x])) return true;
      const object = map.objectAt([x, y]);
      if (object && object.kind !== 'hideSpot') return true;
      return !!map.npcAt([x, y]) || !!map.exitAt([x, y]);
    },
  };
  return map;
}

/** The exit of `fromId` that leads, directly or through other maps, to `toId`. */
export function exitToward(maps, fromId, toId) {
  const seen = new Set([fromId]);
  const queue = (maps[fromId]?.exits ?? []).map((exit) => ({ exit, first: exit }));
  while (queue.length) {
    const { exit, first } = queue.shift();
    if (exit.to === toId) return first;
    if (seen.has(exit.to)) continue;
    seen.add(exit.to);
    for (const next of maps[exit.to]?.exits ?? []) queue.push({ exit: next, first });
  }
  return null;
}
