/**
 * A scripted talk with someone at the day's place. It starts by itself when the child gets there
 * (next to them), or when the child taps them or presses A.
 */
import { roamUntil } from '../roam.js';
import { isAdjacent } from '../../world/grid.js';

export async function run(ctx, { talk, map }) {
  const npc = ctx.content.maps[map].npcs.find((n) => n.id === talk.npc);
  if (!npc) throw new Error(`map ${map} has no ${talk.npc}`);
  const there = () => ctx.world.map.id === map && isAdjacent([ctx.world.hero.x, ctx.world.hero.y], npc.at);
  if (!there()) {
    await roamUntil(ctx, {
      objective: () => ({ map, at: npc.at, reach: true }),
      wants: (a) => (a.type === 'talk' && a.npc.id === npc.id) || (a.type === 'reach' && there()),
    });
  }
  await ctx.sayAll(talk.lines);
}
