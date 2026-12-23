/**
 * The one way the bike steps wait for the child (contracts.js section 12): only the glowing target
 * reacts. Every other tap makes no sound and says nothing; after 3 ignored taps the glow grows and
 * ctx.countStuck() is called once. There is no miss, no wobble and no failure path.
 */
import { place } from './props.js';

export const STUCK_AFTER = 3;
const GROW = 0.25;

/** A glow drawn just above a tile, so that it never takes the tile's place. */
function glowAt(ctx, mapId, [x, y]) {
  const glows = [place(ctx, mapId, [x, y - 0.01], 'fx_glow', 'glow')];
  return {
    // Grown: two more beside it, so the glow is wider.
    grow() {
      glows.push(place(ctx, mapId, [x - GROW, y - 0.01], 'fx_glow', 'glow'), place(ctx, mapId, [x + GROW, y - 0.01], 'fx_glow', 'glow'));
    },
    remove: () => glows.forEach((g) => g.remove()),
  };
}

/** Waits until the child uses `target` (a place() result). */
export async function tapGlowing(ctx, mapId, target) {
  const glow = glowAt(ctx, mapId, target.thing.at);
  let ignored = 0;
  for (;;) {
    ctx.world.objective = { map: mapId, at: target.thing.at };
    const action = await ctx.world.nextAction();
    if (action.type === 'use' && action.object === target.thing) break;
    if (action.type === 'bike') continue;
    ignored += 1;
    if (ignored === STUCK_AFTER) {
      glow.grow();
      ctx.countStuck();
    }
  }
  ctx.world.objective = null;
  glow.remove();
}

/** The same rule for a row of cards. Resolves with the id of the glowing card once it is tapped. */
export async function tapGlowingCard(ctx, chooser, id, { allow = [] } = {}) {
  chooser.glow(id);
  let ignored = 0;
  for (;;) {
    const tapped = await chooser.next();
    if (tapped === id || allow.includes(tapped)) return tapped;
    ignored += 1;
    if (ignored === STUCK_AFTER) {
      chooser.glow(id, { big: true });
      ctx.countStuck();
    }
  }
}

/** Runs `work` with the bike button off, so a step is never started twice. */
export async function withBikeBusy(ctx, work) {
  ctx.run.bikeBusy = true;
  try {
    return await work();
  } finally {
    ctx.run.bikeBusy = false;
  }
}
