/**
 * Tap one thing `times` times: each tap moves it a little higher (spec 3.3, 4.7). `action: 'cheer'`
 * cheers on the pet, which then glides 2 tiles. Otherwise the thing is the sprite `art`, or `action`.
 */
import { freeTiles, place, takePet, useOneOf } from './props.js';

const HOP_MS = 250;
const RISE = 0.6;

async function glide(ctx, item, [x, y]) {
  const { map } = ctx.world;
  const side = [2, -2].find((dx) => !map.isBlocked(x + dx, y)) ?? 0;
  for (const [part, lift] of [[0.25, 0.7], [0.5, 1], [0.75, 0.7], [1, 0]]) {
    item.thing.at = [x + side * part, y - lift];
    await ctx.sleep(HOP_MS);
  }
  return [x + side, y];
}

export async function run(ctx, step) {
  await ctx.sayAll(step.lines ?? []);
  const mapId = ctx.world.map.id;
  const [spot] = freeTiles(ctx, 1);
  // Cheering: the pet itself is the thing to tap.
  const helper = step.action === 'cheer' ? takePet(ctx) : null;
  const pet = !!helper?.sprite;
  const item = place(ctx, mapId, spot, pet ? helper.sprite : step.art ?? step.action, 'target');
  for (let tap = 1; tap <= step.times; tap += 1) {
    item.thing.at = spot;
    await useOneOf(ctx, mapId, [item]);
    // A part-way tile is only drawn: nothing can be tapped while it is in the air.
    item.thing.at = [spot[0], spot[1] - RISE * (pet ? 1 : tap)];
    await ctx.sleep(HOP_MS);
    if (pet) item.thing.at = spot;
  }
  if (pet) helper.back(await glide(ctx, item, spot));
  if (step.done) await ctx.say(step.done);
  item.remove();
}
