/** The thing being saved for (spec 3.3, Day 10): its meter appears and the bank is counted against it. */
import { LINE } from '../lineIds.js';
import { balance } from '../../state/coins.js';
import { countAloud, showCoins } from './earnCoins.js';

export async function run(ctx, { item, cost }) {
  showCoins(ctx);
  ctx.ui.coinHud?.goal({ item, cost });
  await ctx.say(LINE.coinsCount);
  const have = balance(ctx.run.coins);
  await countAloud(ctx, have);
  await ctx.say(have >= cost ? LINE.goalEnough : LINE.goalMore);
}
