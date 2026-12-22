/**
 * Bedtime (spec 4.9): the coins in the pocket go into the bank, one tap each, counted on from what is
 * already there. With an empty pocket nothing happens. A day may name a line to say first (lines.bank).
 */
import { LINE } from '../lineIds.js';
import { bankPocket } from '../../state/coins.js';
import { showCoins, tapCoins } from './earnCoins.js';

export async function run(ctx) {
  const { pocket, bank } = ctx.run.coins;
  if (!(pocket > 0)) return;
  showCoins(ctx);
  if (ctx.day.lines.bank) await ctx.say(ctx.day.lines.bank);
  await tapCoins(ctx, { amount: pocket, name: 'bank', intro: [LINE.bankPut], from: bank });
  ctx.run.coins = bankPocket(ctx.run.coins);
  showCoins(ctx);
  await ctx.say(LINE.bankDone);
}
