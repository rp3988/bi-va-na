/**
 * Helping someone: walk to each thing and use it (contracts.js section 11). Nothing can go wrong.
 * `targets` are tiles on the day's place, or 'perMissingCoin': one near the child for each missing coin.
 * Art: sprite `art`; a helped thing turns into `doneArt` if the step names one, else it is carried off.
 */
import { freeTiles, place, useOneOf } from './props.js';

const SHOW_MS = 450;

/** A short "it worked": water over what was helped, or what was picked up rising away. */
async function cheer(ctx, mapId, item, { art, doneArt }) {
  const [x, y] = item.thing.at;
  if (doneArt) item.thing.sprite = doneArt;
  else item.remove();
  const flash = place(ctx, mapId, [x, y - (doneArt ? 0.4 : 0.7)], doneArt ? 'fx_rain' : art, 'flash');
  await ctx.sleep(SHOW_MS);
  flash.remove();
}

export async function run(ctx, step) {
  await ctx.sayAll(step.lines ?? []);
  const listed = Array.isArray(step.targets);
  const mapId = listed ? ctx.day.place : ctx.world.map.id;
  const tiles = listed ? step.targets : freeTiles(ctx, Math.max(1, Math.min(5, step.missing ?? 1)));
  const left = tiles.map((at) => place(ctx, mapId, at, step.art, 'target'));
  for (let done = 1; left.length; done += 1) {
    const item = await useOneOf(ctx, mapId, left);
    left.splice(left.indexOf(item), 1);
    await cheer(ctx, mapId, item, step);
    if (step.beat?.afterTarget === done) await ctx.sayAll(step.beat.lines);
  }
}
