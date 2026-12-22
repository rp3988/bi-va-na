/** Today's sticker. */
import { LINE } from '../lineIds.js';

export async function run(ctx) {
  const popup = ctx.ui.showPicture(ctx.day.wins.sticker);
  await ctx.say(LINE.sticker);
  popup.close();
}
