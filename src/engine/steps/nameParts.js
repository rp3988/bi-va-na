/**
 * "Name the parts" (contracts.js section 12, docs/bike-mini-spec.md section 5): opened from the parked
 * bike, never from a day file. Up to REPLAY_MAX parts, picked with ctx.rng, glow one at a time; tapping
 * the glowing one shows its word card. The close button ends it at any time. Saves nothing, and there is
 * no miss, no "wrong" and no failure path (guidedTap.js).
 */
import { BIKE_LINE, REPLAY_MAX, REPLAY_WORDS } from '../bikeIds.js';
import { shuffle } from '../shuffle.js';
import { tapGlowingCard, withBikeBusy } from './guidedTap.js';

export const CLOSE = 'close';

export async function run(ctx) {
  const { words } = ctx.content;
  const picked = shuffle(REPLAY_WORDS.filter((id) => words[id]), ctx.rng).slice(0, REPLAY_MAX);
  if (!picked.length) return;
  await withBikeBusy(ctx, async () => {
    await ctx.say(BIKE_LINE.replayIntro);
    const chooser = ctx.ui.chooser({
      cards: [
        ...picked.map((id) => ({ id, art: { kind: 'picture', id: words[id].picture }, alt: words[id].text })),
        { id: CLOSE, label: '\u2715', alt: 'Đóng' },
      ],
    });
    for (const id of picked) {
      const tapped = await tapGlowingCard(ctx, chooser, id, { allow: [CLOSE] });
      if (tapped === CLOSE) break;
      await ctx.ui.wordCard(id);
      chooser.mark?.(id);
    }
    chooser.close();
    await ctx.say(BIKE_LINE.replayEnd);
  });
}
