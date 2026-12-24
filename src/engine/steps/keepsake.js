/** Bonus days only: show the keepsake picture, say its line, then the picture closes (it goes to the Book). */
export async function run(ctx, { picture, line }) {
  const popup = ctx.ui.showPicture(picture);
  try {
    await ctx.say(line);
  } finally {
    popup?.close();
  }
}
