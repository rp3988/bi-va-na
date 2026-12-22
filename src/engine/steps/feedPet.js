/** The fixed word floats into the pet, which may grow. */
import { LINE } from '../lineIds.js';

export async function run(ctx, { word }) {
  const grew = ctx.feed();
  await ctx.ui.feedPet({ word, sprite: ctx.stage().sprite });
  ctx.ui.speaker(ctx.stage().sprite);
  await ctx.say(LINE.petEats);
  if (!grew) return;
  await ctx.say(LINE.petGrows);
  // A stage may add a line of its own about what changed.
  const { growLine } = ctx.stage();
  if (growLine) await ctx.say(growLine);
}
