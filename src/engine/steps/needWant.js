/**
 * Need or want (spec 4.8): one picture card at a time, two baskets. The other basket wobbles and the
 * question is asked again; after the 3rd try the right one glows. Nothing is ever lost.
 */
import { LINE } from '../lineIds.js';
import { askUntilRight } from '../tries.js';

const basket = (id, lineId) => ({
  id, lineId, art: { kind: 'picture', id: `basket_${id}` }, both: true, variant: 'money baskets', step: 'needWant', data: { basket: id },
});

export async function run(ctx, step) {
  await ctx.say(step.intro ?? LINE.needIntro);
  for (const card of step.cards ?? []) {
    const shown = ctx.ui.showWord(card.word);
    await ctx.voice.speakWord(card.word);
    const chooser = ctx.ui.chooser({ cards: [basket('need', LINE.needLabel), basket('want', LINE.wantLabel)] });
    await ctx.say(LINE.needAsk);
    await askUntilRight(ctx, {
      chooser,
      isRight: (id) => id === card.answer,
      rightId: () => card.answer,
      onMiss: async () => {
        await ctx.say(LINE.thinkAgain);
        await ctx.say(LINE.needAsk);
      },
    });
    chooser.close();
    await ctx.say(card.answer === 'need' ? LINE.isNeed : LINE.isWant);
    shown.close();
  }
}
