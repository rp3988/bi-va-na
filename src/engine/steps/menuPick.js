/** Getting dressed: outfit (3 of the child's gender), colour (3 of theirs), then the sentence. */
import { LINE } from '../lineIds.js';
import { chooseOutfit, chooseColour } from '../dress.js';

export async function run(ctx) {
  await chooseOutfit(ctx);
  await ctx.say(LINE.colorPrompt);
  await chooseColour(ctx);
  // Sentence level 1 says the short sentence about what was put on.
  const short = `dr_short_${ctx.run.outfit.kind}`;
  await ctx.say(ctx.progress.level === 1 && ctx.content.lines?.[short] ? short : ctx.day.lines.dress);
}
