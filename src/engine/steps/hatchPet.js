/** The egg comes out of the letter and hatches; from then on the pet follows. */
export async function run(ctx, { lines }) {
  const [first, ...rest] = lines;
  const stages = ctx.content.story.pet.stages;
  const popup = ctx.ui.showSprite(stages[0].sprite);
  await ctx.say(first);
  ctx.run.hatched = true;
  popup.change(ctx.stage().sprite);
  await ctx.sayAll(rest);
  popup.close();
}
