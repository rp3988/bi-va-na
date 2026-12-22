/**
 * The clothes gate. Right outfit: it opens. Otherwise the hint, then the chest's outfit menu right
 * there, until it fits; after 3 misses the right card glows.
 */
import { LINE } from '../lineIds.js';
import { passesGate } from '../wardrobe.js';
import { outfitCards, wear } from '../dress.js';
import { askUntilRight } from '../tries.js';

export async function run(ctx, { gate }) {
  if (!passesGate(ctx.run.outfit, gate.needs)) {
    await ctx.say(gate.hintLine);
    await ctx.say(LINE.change);
    const cards = outfitCards(ctx);
    const right = cards.find((card) => passesGate(card.item, gate.needs));
    // Content error (no fitting outfit): let the child through rather than trap them.
    if (right) {
      const chooser = ctx.ui.chooser({ cards });
      const pick = (id) => cards.find((card) => card.id === id).item;
      const { picked } = await askUntilRight(ctx, {
        chooser,
        isRight: (id) => passesGate(pick(id), gate.needs),
        rightId: () => right.id,
        onMiss: () => ctx.say(gate.hintLine),
      });
      chooser.close();
      await wear(ctx, pick(picked));
    }
  }
  await ctx.ui.opened();
}
