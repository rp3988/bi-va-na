/**
 * Put the safety gear on before riding (contracts.js section 12, docs/bike-mini-spec.md section 3).
 * Full: each piece glows in turn, is named on its word card and goes on. Short (the bike button on a
 * later day): one big "all on" button, and a small "name them again" button that runs the full version.
 * Both end the same way (ctx.run.gearOnToday). Sandals are never a choice. Never wrong (guidedTap.js).
 */
import { BIKE_LINE, GEAR_STEPS } from '../bikeIds.js';
import { freeTiles, place } from './props.js';
import { tapGlowing, withBikeBusy } from './guidedTap.js';

const ALL = 'all';
const AGAIN = 'again';
const SPARKLE_MS = 250;

async function nameIt(ctx, { word, line }) {
  if (word && ctx.content.words[word]) await ctx.ui.wordCard(word);
  if (line) await ctx.say(line);
}

async function fullVersion(ctx) {
  const mapId = ctx.world.map.id;
  await ctx.say(BIKE_LINE.gearIntro);
  for (const gear of GEAR_STEPS) {
    const [spot] = freeTiles(ctx, 1);
    const item = place(ctx, mapId, spot, gear.art, 'gear');
    await tapGlowing(ctx, mapId, item);
    if (gear.on) {
      item.thing.sprite = gear.on;
      await ctx.sleep(SPARKLE_MS);
    }
    item.remove();
    await nameIt(ctx, gear);
  }
}

/** The short version: the choice is a row of two picture buttons, both always fine. */
async function shortVersion(ctx) {
  const chooser = ctx.ui.chooser({
    cards: [
      { id: ALL, art: { kind: 'picture', id: 'gear_all' }, alt: 'Mặc hết đồ bảo hộ' },
      { id: AGAIN, label: '\u21BB', alt: 'Gọi tên lại từng món' },
    ],
  });
  chooser.glow(ALL);
  const picked = await chooser.next();
  chooser.close();
  if (picked === AGAIN) {
    await fullVersion(ctx);
    return;
  }
  const mapId = ctx.world.map.id;
  const [spot] = freeTiles(ctx, 1);
  const sparkle = spot ? place(ctx, mapId, spot, 'fx_glow', 'glow') : null;
  await ctx.sleep(SPARKLE_MS);
  sparkle?.remove();
}

export async function run(ctx, step = {}) {
  await withBikeBusy(ctx, async () => {
    if (step.full === true) await fullVersion(ctx);
    else await shortVersion(ctx);
    await ctx.say(BIKE_LINE.gearAll);
    ctx.run.gearOnToday = true;
    // The first ride is right after Day 12's get-ready: the child is on the bike from here.
    if (step.full === true) ctx.world.startRide();
  });
}
