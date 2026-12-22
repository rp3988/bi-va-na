import { letterSlot } from '../text.js';

/** The letter on paper: slot words show without their mark, glowing, until fixed. */
export function slotsFor(ctx) {
  const { words } = ctx.content;
  return ctx.day.letter.slots.map((id) => letterSlot(words, id, ctx.run.fixed.has(id)));
}

export async function run(ctx) {
  const { letter } = ctx.day;
  await ctx.ui.letter({ lineIds: letter.lines, slots: slotsFor(ctx), vars: ctx.vars() });
  if (!ctx.progress.letters.includes(ctx.day.id)) ctx.progress.letters.push(ctx.day.id);
  ctx.save();
  await ctx.sayAll(letter.after ?? []);
}
