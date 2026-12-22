/**
 * Pretend coins (docs/week2-spec.md 4.3; contracts.js items 7 and 11). Pure functions: nothing here
 * changes what it is given, draws a random number, waits or reads a clock.
 *
 * The rules: coins are earned by helping, they go down only through spend() (the child's own choice),
 * and a day is written to the ledger once, when it is first finished.
 */

const MAX_BANK = 99;
const MAX_DAY = 20;

const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** A number of coins that can be moved: whole and not negative. */
const isMove = (n) => Number.isInteger(n) && n > 0;
const whole = (n, max) => (Number.isInteger(n) ? Math.min(max, Math.max(0, n)) : 0);

/** The heo's balance when `dayId` starts: finished days before it in curriculum order, 0..99. */
export function bankBefore(progress, curriculum, dayId) {
  const days = Array.isArray(curriculum?.days) ? curriculum.days : [];
  const end = days.findIndex((d) => d?.id === dayId);
  const done = Array.isArray(progress?.daysDone) ? progress.daysDone : [];
  const ledger = isRecord(progress?.coins) ? progress.coins : {};
  let sum = 0;
  for (const day of days.slice(0, Math.max(0, end))) {
    if (!done.includes(day.id) || !Object.hasOwn(ledger, day.id)) continue;
    sum += whole(ledger[day.id]?.earned, MAX_DAY) - whole(ledger[day.id]?.spent, MAX_DAY);
  }
  return whole(sum, MAX_BANK);
}

/** Today's coins at day start: ctx.run.coins. */
export const newDayCoins = (bank = 0) => ({ bank: whole(bank, MAX_BANK), pocket: 0, earned: 0, spent: 0, choice: null });

/** What the child has, and what the display shows. */
export const balance = (coins) => coins.bank + coins.pocket;

/** Coins still needed for `cost` (0 when there is enough). */
export const shortfall = (coins, cost) => Math.max(0, cost - balance(coins));

/** Coins from helping go into the pocket. Anything but a positive whole number changes nothing. */
export function earn(coins, amount) {
  if (!isMove(amount)) return coins;
  return { ...coins, pocket: coins.pocket + amount, earned: coins.earned + amount };
}

export const canPay = (coins, cost) => isMove(cost) && balance(coins) >= cost;

/**
 * The only way coins go down. Pocket first, then bank. When the child can't pay (check canPay),
 * nothing changes: a balance is never negative and a price is never half paid.
 */
export function spend(coins, cost) {
  if (!canPay(coins, cost)) return coins;
  const fromPocket = Math.min(coins.pocket, cost);
  return { ...coins, pocket: coins.pocket - fromPocket, bank: coins.bank - (cost - fromPocket), spent: coins.spent + cost };
}

/** Bedtime: the pocket goes into the heo. The balance does not change. */
export const bankPocket = (coins) => ({ ...coins, bank: coins.bank + coins.pocket, pocket: 0 });

/** The child's answer on the save-or-spend screen. */
export const choose = (coins, choice) => ({ ...coins, choice });

/** Today as a ledger entry that loadProgress will keep (progress.js drops a bad one). */
export function dayEntry(coins) {
  const choice = typeof coins?.choice === 'string' && /^[a-z_]{1,16}$/.test(coins.choice) ? coins.choice : null;
  return { earned: whole(coins?.earned, MAX_DAY), spent: whole(coins?.spent, MAX_DAY), choice };
}

/**
 * The ledger with today written in, only if the day was not finished before. Call it BEFORE pushing
 * dayId onto daysDone and save both together. A replay gets the same ledger back.
 */
export function recordDay(progress, dayId, coins) {
  const ledger = isRecord(progress.coins) ? progress.coins : {};
  if (progress.daysDone.includes(dayId)) return ledger;
  return { ...ledger, [dayId]: dayEntry(coins) };
}
