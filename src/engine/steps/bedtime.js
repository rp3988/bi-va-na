/** Extra words at bedtime; whoever brings them shows on screen while they are read. */
export async function run(ctx, { lines, sprite, from }) {
  const npc = from ? ctx.content.maps[ctx.day.place].npcs.find((n) => n.id === from) : null;
  const shown = sprite ?? npc?.sprite;
  const popup = shown ? ctx.ui.showSprite(shown) : null;
  await ctx.sayAll(lines);
  popup?.close();
}
