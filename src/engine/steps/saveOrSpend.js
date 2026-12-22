/**
 * Keep the coins or buy the small thing (spec 4.4). Both buttons are the same size, neither is chosen
 * beforehand, and both answers get the same praise. Without enough in the pocket only "save" is shown.
 */
import { LINE } from '../lineIds.js';
import { spend, choose } from '../../state/coins.js';
import { artFor, showCoins } from './earnCoins.js';

export async function run(ctx, step) {
  const { item, cost, line } = step.spend;
  const { bank } = ctx.content.story;
  const canSpend = ctx.run.coins.pocket >= cost;
  const card = (id, lineId, art, extra) => ({
    id, lineId, art, both: true, variant: 'money choice', step: 'saveOrSpend', data: { choice: id }, ...extra,
  });
  showCoins(ctx);
  const chooser = ctx.ui.chooser({
    cards: [
      card('save', LINE.saveLabel, artFor(bank?.sprite)),
      ...(canSpend ? [card('spend', LINE.spendLabel, { kind: 'picture', id: item },
        { coins: { count: cost, art: artFor(bank?.coinSprite) } })] : []),
    ],
  });
  const picked = await chooser.next();
  chooser.close();
  const spending = canSpend && picked === 'spend';
  if (spending) ctx.run.coins = spend(ctx.run.coins, cost);
  ctx.run.coins = choose(ctx.run.coins, spending ? 'spend' : 'save');
  showCoins(ctx);
  const bought = spending ? ctx.ui.showPicture(item) : null;
  await ctx.say(spending ? line : step.save.line);
  bought?.close();
  await ctx.say(step.praise);
}
