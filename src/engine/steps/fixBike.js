/**
 * Day 12: fix the bike with Ba (contracts.js section 12, docs/bike-mini-spec.md section 1). Each part
 * glows in turn; each tap moves its art on one frame; then the part's word cards. Never wrong: only
 * the glowing target reacts (guidedTap.js). Restarted part-way, it runs again from the first part.
 */
import { freeTiles, place } from './props.js';
import { tapGlowing, withBikeBusy } from './guidedTap.js';

/** Level 1 (younger) shows only these part cards. Level 2 shows every card. Same list as tools/lib/bike-words.mjs. */
export const FIX_CARDS_L1 = ['p_bom', 'p_sen', 'p_banh_xe', 'p_thang'];
const BEAT_MS = 150;

async function showCards(ctx, ids) {
  const { words } = ctx.content;
  const level1 = ctx.progress.level === 1;
  for (const id of ids.filter((w) => words[w] && (!level1 || FIX_CARDS_L1.includes(w)))) await ctx.ui.wordCard(id);
}

async function flash(ctx, mapId, [x, y]) {
  const glow = place(ctx, mapId, [x, y - 0.01], 'fx_glow', 'glow');
  await ctx.sleep(BEAT_MS * 2);
  glow.remove();
}

export async function run(ctx, step) {
  await withBikeBusy(ctx, async () => {
    const mapId = ctx.world.map.id;
    await ctx.say(step.intro);
    const bike = place(ctx, mapId, step.at, step.bike, 'bikeFix');
    const [dadTile] = freeTiles(ctx, 1);
    const dad = dadTile ? place(ctx, mapId, dadTile, 'dad_front0', 'prop') : null;
    for (const part of step.parts) {
      await ctx.say(part.line);
      // The pump's target is the bike itself, and Rồng Con holds the pump.
      const onBike = part.target === step.bike;
      const [spot] = onBike ? [] : freeTiles(ctx, 1);
      const target = onBike ? bike : place(ctx, mapId, spot, part.target, 'bikePart');
      const [pumpTile] = onBike ? freeTiles(ctx, 1) : [];
      const pump = pumpTile ? place(ctx, mapId, pumpTile, 'pump', 'prop') : null;
      for (const frame of part.frames) {
        await tapGlowing(ctx, mapId, target);
        target.thing.sprite = frame;
        await ctx.sleep(BEAT_MS);
      }
      pump?.remove();
      if (!onBike) target.remove();
      await showCards(ctx, part.cards);
    }
    await ctx.say(step.done);
    await flash(ctx, mapId, step.at);
    for (const { line, word } of step.pair) {
      await ctx.say(line);
      if (ctx.content.words[word]) await ctx.ui.wordCard(word);
    }
    bike.remove();
    dad?.remove();
    ctx.run.bikeFixed = true;
    // Parked where it was fixed; it drives off with the child from here.
    ctx.world.parkBike({ map: mapId, at: step.at });
  });
}
