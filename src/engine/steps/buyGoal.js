/**
 * Buying the thing saved for (spec 4.5). The bank's lid is opened (never broken) and counted. With
 * enough coins the child pays them one by one. With too few it is a setback whose retry earns exactly
 * what is missing, and then the child pays the same way. Every path ends with the thing bought.
 */
import { LINE } from '../lineIds.js';
import { balance, canPay, shortfall, spend } from '../../state/coins.js';
import { countAloud, showCoins, tapCoins } from './earnCoins.js';
import { run as setback } from './setback.js';

async function openAndCount(ctx, step) {
  await ctx.say(step.open);
  ctx.ui.coinHud?.lid(0);
  await ctx.say(LINE.coinsCount);
  await countAloud(ctx, balance(ctx.run.coins), (k) => ctx.ui.coinHud?.lid(k));
  ctx.ui.coinHud?.lid(null);
}

/**
 * The setback, with its cheer kept back: the line says the child now has the thing, so it is said
 * after paying (spec 4.5: pay, got, then the cheer).
 */
async function helpOut(ctx, short, missing) {
  const { celebrate } = short;
  const quiet = { ...ctx, say: (id, extra) => (id === celebrate ? undefined : ctx.say(id, extra)) };
  await setback(quiet, { ...short, missing });
  return celebrate;
}

export async function run(ctx, step) {
  const { item, cost } = step;
  showCoins(ctx);
  ctx.ui.coinHud?.goal({ item, cost });
  await openAndCount(ctx, step);
  let cheer = step.savedLine;
  const missing = shortfall(ctx.run.coins, cost);
  if (missing) cheer = await helpOut(ctx, step.short, missing);
  else await ctx.sayAll(step.enough);
  // A price is never half paid.
  if (!canPay(ctx.run.coins, cost)) return;
  await tapCoins(ctx, {
    amount: cost,
    name: 'buyGoal',
    intro: [step.pay],
    fly: 'screen',
    onTap: () => {
      ctx.run.coins = spend(ctx.run.coins, 1);
      showCoins(ctx);
    },
  });
  const bought = ctx.ui.showPicture(item);
  await ctx.say(step.got);
  ctx.ui.coinHud?.goal(null);
  await ctx.say(cheer);
  bought.close();
}
