/**
 * Walk until the child is on the target map (the arrow shows each way out). With `at`, also walk up to
 * that spot: the child ends next to it, facing it. Tapping what stands there counts as arriving.
 */
import { roamUntil, handleIdle } from '../roam.js';
import { isAdjacent, same, dirToward } from '../../world/grid.js';
import { place } from './props.js';

async function reachMap(ctx, mapId) {
  const at = ctx.content.maps[mapId].start.at;
  while (ctx.world.map.id !== mapId) {
    const action = await roamUntil(ctx, {
      objective: () => ({ map: mapId, at }),
      wants: (a) => a.type === 'exit',
    });
    await handleIdle(ctx, action);
  }
}

async function walkUp(ctx, mapId, at) {
  const { world } = ctx;
  const map = world.maps[mapId];
  const here = () => [world.hero.x, world.hero.y];
  const there = () => world.map.id === mapId && isAdjacent(here(), at);
  const onSpot = (thing) => !!thing && same(thing.at, at);
  // A bare tile cannot be tapped or walked up to: something unseen stands there meanwhile.
  const stand = map.objectAt(at) || map.npcAt(at) ? null : place(ctx, mapId, at, undefined, 'spot');
  if (!there()) {
    await roamUntil(ctx, {
      objective: () => ({ map: mapId, at, reach: true }),
      wants: (a) => world.map.id === mapId && ((a.type === 'reach' && there())
        || onSpot(a.type === 'talk' ? a.npc : a.type === 'use' ? a.object : null)),
    });
  }
  stand?.remove();
  world.hero.dir = dirToward(here(), at);
}

export async function run(ctx, { map = ctx.day.place, at }) {
  await reachMap(ctx, map);
  if (at) await walkUp(ctx, map, at);
  ctx.world.objective = null;
}
