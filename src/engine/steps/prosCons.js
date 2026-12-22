/**
 * The pet holds a two-sided card for each option (spec 4.4): a good side and a not-so-good side. Each
 * side is tapped to be heard; the next one pulses. Nothing is timed and nothing is chosen here.
 */
import { LINE } from '../lineIds.js';

// Side, the option's line for it, its label and its picture (a thinking face, never a thumb down).
const SIDES = [['good', 'good', LINE.goodLabel, 'thumb_good'], ['notyet', 'notYet', LINE.notYetLabel, 'face_think']];

export async function run(ctx, step) {
  await ctx.say(step.intro);
  for (const option of step.options) {
    const held = ctx.ui.prosCons?.(option);
    const chooser = ctx.ui.chooser({
      cards: SIDES.map(([id, , lineId, art]) => ({
        id, lineId, art: { kind: 'sprite', id: art }, both: true, variant: 'money sides', step: 'prosCons', data: { side: id, option: option.id },
      })),
    });
    const unheard = SIDES.map(([id]) => id);
    while (unheard.length) {
      chooser.glow(unheard[0]);
      const side = await chooser.next();
      const [, field] = SIDES.find(([id]) => id === side);
      await ctx.say(option[field]);
      if (unheard.includes(side)) unheard.splice(unheard.indexOf(side), 1);
      chooser.mark?.(side);
    }
    chooser.close();
    held?.close();
  }
  await ctx.say(step.choose);
}
