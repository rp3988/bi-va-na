/** Walk until the child is on the target map (the arrow shows each way out). */
import { roamUntil, handleIdle } from '../roam.js';

export async function run(ctx, { map }) {
  const at = ctx.content.maps[map].start.at;
  while (ctx.world.map.id !== map) {
    const action = await roamUntil(ctx, {
      objective: () => ({ map, at }),
      wants: (a) => a.type === 'exit',
    });
    await handleIdle(ctx, action);
  }
  ctx.world.objective = null;
}
