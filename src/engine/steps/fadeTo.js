/** Fade to another map (home in the evening), optionally dimmed for bedtime. */
export async function run(ctx, { map, dim = false }) {
  await ctx.ui.fade(() => {
    ctx.world.enter(map);
    ctx.ui.setDim(dim);
  });
}
