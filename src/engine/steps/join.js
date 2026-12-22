/** Something joins the collection book without a quiz (its page fills in). */
export async function run(ctx, { id }) {
  const item = ctx.friend(id);
  if (!item) throw new Error(`no collection item ${id}`);
  const popup = ctx.ui.showSprite(item.sprite);
  await ctx.say(item.joinLine);
  popup.close();
  if (!ctx.progress.friends.includes(id)) ctx.progress.friends.push(id);
  ctx.save();
}
