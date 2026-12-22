/** Play lines in order; each waits for a tap. */
export async function run(ctx, { lines }) {
  await ctx.sayAll(lines);
}
