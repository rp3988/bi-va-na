/**
 * Things a story step puts on the map for a while: something to walk up to and use, or just to look
 * at. The world canvas draws them like any map object; a whole tile blocks walking and can be tapped,
 * a part-way tile (a stone on top of another) is only drawn. `temp` marks them, so a new day starts
 * with clean maps.
 */
import { roamUntil } from '../roam.js';
import { same, DIRS } from '../../world/grid.js';

export function clearProps(world) {
  for (const map of Object.values(world.maps)) {
    for (let i = map.objects.length - 1; i >= 0; i -= 1) if (map.objects[i].temp) map.objects.splice(i, 1);
  }
}

/** Puts a thing at `at`. Whatever object the map already has there steps aside until remove(). */
export function place(ctx, mapId, at, sprite, kind = 'prop') {
  const { objects } = ctx.world.maps[mapId];
  const index = objects.findIndex((o) => same(o.at, at));
  const [under] = index < 0 ? [] : objects.splice(index, 1);
  const thing = { id: `${kind}_${at.join('_')}`, at, kind, sprite, temp: true };
  objects.push(thing);
  return {
    thing,
    remove() {
      const i = objects.indexOf(thing);
      if (i < 0) return;
      objects.splice(i, 1);
      if (under) objects.push(under);
    },
  };
}

/** Waits until the child uses one of `things`; the arrow points at the first. */
export async function useOneOf(ctx, mapId, things) {
  const hit = (a) => a.type === 'use' && things.find((t) => t.thing === a.object);
  const action = await roamUntil(ctx, {
    objective: () => ({ map: mapId, at: things[0].thing.at }),
    wants: (a) => !!hit(a),
  });
  return hit(action);
}

/** Tiles reachable from the child, nearest first, never walking through `taken`. */
function reachable(map, from, taken) {
  const key = (t) => t.join(',');
  const seen = new Set([key(from), ...taken.map(key)]);
  const found = [from];
  for (let i = 0; i < found.length; i += 1) {
    for (const [dx, dy] of Object.values(DIRS)) {
      const next = [found[i][0] + dx, found[i][1] + dy];
      if (seen.has(key(next)) || map.isBlocked(next[0], next[1])) continue;
      seen.add(key(next));
      found.push(next);
    }
  }
  return found;
}

/**
 * Up to `count` free tiles near the child on the map they are on, spread out where there is room.
 * With all of them filled each one can still be walked up to.
 */
export function freeTiles(ctx, count) {
  const { map, hero } = ctx.world;
  const from = [hero.x, hero.y];
  const gap = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  const chosen = [];
  for (const spread of [2, 1]) {
    for (const tile of reachable(map, from, []).slice(1)) {
      if (chosen.length === count) break;
      if (chosen.some((c) => gap(c, tile) < spread) || gap(from, tile) < spread) continue;
      const all = [...chosen, tile];
      const open = reachable(map, from, all);
      if (all.every((c) => open.some((o) => gap(o, c) === 1))) chosen.push(tile);
    }
  }
  return chosen;
}

/**
 * The pet steps out from behind the child to take part itself: returns its sprite and a function that
 * sends it back (at `at`, if given). Null sprite while there is no pet to show.
 */
export function takePet(ctx) {
  if (!ctx.run.hatched) return { sprite: null, back: () => {} };
  const sprite = ctx.stage().sprite;
  ctx.run.hatched = false; // the world draws the follower only when this is set
  return {
    sprite,
    back(at) {
      if (at) Object.assign(ctx.world.follower, { x: at[0], y: at[1], fx: at[0], fy: at[1] });
      ctx.run.hatched = true;
    },
  };
}
