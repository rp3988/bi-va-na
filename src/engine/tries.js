/**
 * The only answer loop (spec 4.2). There is no losing and no "wrong": a miss wobbles and gets a
 * gentle line; after the 3rd miss on one item the answer glows, until the child taps it.
 */
import { LINE } from './lineIds.js';

export const GLOW_AFTER = 3;

/**
 * chooser: { next(): Promise<id>, wobble(id), glow(id), close() } (the caller closes it).
 * isRight(id) says whether a pick is correct; rightId() names the card to make glow.
 * onMiss(misses) may replace the default "try again" line.
 */
export async function askUntilRight(ctx, { chooser, isRight, rightId, onMiss }) {
  let misses = 0;
  for (;;) {
    const picked = await chooser.next();
    if (isRight(picked)) return { picked, misses };
    misses += 1;
    chooser.wobble(picked);
    if (misses === GLOW_AFTER) ctx.countStuck();
    if (misses >= GLOW_AFTER) {
      chooser.glow(rightId());
      await ctx.say(LINE.show);
    } else if (onMiss) {
      await onMiss(misses);
    } else {
      await ctx.say(LINE.retry[0]);
    }
  }
}

/** A random praise line, never the same one twice in a row. */
export function praiser(rng = Math.random) {
  let last = null;
  return () => {
    const choices = LINE.good.filter((id) => id !== last);
    last = choices[Math.floor(rng() * choices.length)];
    return last;
  };
}
