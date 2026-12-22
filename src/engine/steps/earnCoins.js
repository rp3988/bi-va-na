/**
 * Coins for helping (spec 4.9): the child taps each coin, hears the running number and sees it fly to
 * the bank. 'shortfall' is the number the buy step found missing (step.missing), only inside its retry.
 * The other money steps use the tap-and-count helpers here too.
 */
import { LINE } from '../lineIds.js';
import { earn } from '../../state/coins.js';

/** An art id from content: 'pic_x' is a 32x32 picture, anything else a sprite. */
export const artFor = (id) => {
  if (!id) return null;
  return id.startsWith('pic_') ? { kind: 'picture', id: id.slice(4) } : { kind: 'sprite', id };
};

export const showCoins = (ctx) => ctx.ui.coinHud?.show(ctx.run.coins, true);

/** Shows number n big and says it; `shown` is the card from the number before. */
async function sayNumber(ctx, shown, n) {
  const id = LINE.count[n - 1];
  if (!id) return shown;
  if (shown) shown.change(id);
  const card = shown ?? ctx.ui.showWord(id);
  await ctx.voice.speakWord(id);
  await ctx.sleep(200);
  return card;
}

/** "one, two, three", or that there are none yet. */
export async function countAloud(ctx, n, onNumber) {
  if (n < 1) {
    await ctx.say(LINE.coinsNone);
    return;
  }
  let shown = null;
  for (let k = 1; k <= n; k += 1) {
    onNumber?.(k);
    shown = await sayNumber(ctx, shown, k);
  }
  shown?.close();
}

/**
 * `amount` coins to tap, each once, in any order. `intro` lines are said with the coins already there.
 * Numbers count on from `from`. A tap while a number is being said is ignored, so each one is heard.
 * `fly` says where a tapped coin goes on screen: the 'bank' or the 'screen'.
 */
export async function tapCoins(ctx, { amount, name, intro = [], from = 0, fly = 'bank', onTap }) {
  const coin = artFor(ctx.content.story.bank?.coinSprite);
  const cards = Array.from({ length: amount }, (_, i) => ({
    id: `coin${i + 1}`, art: coin, trim: true, alt: `coin ${i + 1}`, variant: 'money coins', step: name, fly, data: { coin: String(i + 1) },
  }));
  const chooser = ctx.ui.chooser({ cards });
  await ctx.sayAll(intro);
  const left = cards.map((card) => card.id);
  let shown = null;
  for (let k = 1; left.length; k += 1) {
    chooser.glow(left[0]);
    let id = await chooser.next();
    while (!left.includes(id)) id = await chooser.next();
    left.splice(left.indexOf(id), 1);
    chooser.take?.(id);
    onTap?.(k);
    shown = await sayNumber(ctx, shown, from + k);
  }
  shown?.close();
  chooser.close();
}

export async function run(ctx, step) {
  const amount = step.amount === 'shortfall' ? step.missing : step.amount;
  if (!(Number.isInteger(amount) && amount > 0)) return;
  showCoins(ctx);
  await tapCoins(ctx, {
    amount,
    name: 'earnCoins',
    intro: [LINE.coinsEarned, LINE.coinsTap],
    onTap: () => {
      ctx.run.coins = earn(ctx.run.coins, 1);
      showCoins(ctx);
    },
  });
}
