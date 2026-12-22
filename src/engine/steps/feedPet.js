/** The fixed word floats into the pet, which may grow. */
import { LINE } from '../lineIds.js';

export async function run(ctx, { word }) {
  const grew = ctx.feed();
  await ctx.ui.feedPet({ word, sprite: ctx.stage().sprite });
  ctx.ui.speaker(ctx.stage().sprite);
  await ctx.say(LINE.petEats);
  if (grew) await ctx.say(LINE.petGrows);
}
