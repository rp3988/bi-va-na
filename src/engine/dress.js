/** The outfit and colour menus, shared by the wardrobe, the gate and the clothes chest. */
import { offeredItems, offeredColours } from './wardrobe.js';

export function outfitCards(ctx) {
  const items = offeredItems(ctx.content.wardrobe, ctx.progress.gender, ctx.day.outfitChoices);
  return items.map((item) => ({
    id: item.id,
    item,
    art: { kind: 'picture', id: item.art },
    lineId: item.line,
  }));
}

export async function wear(ctx, item) {
  ctx.run.outfit = item;
  await ctx.say(item.line);
}

export async function chooseOutfit(ctx) {
  const cards = outfitCards(ctx);
  const chooser = ctx.ui.chooser({ cards });
  const id = await chooser.next();
  chooser.close();
  await wear(ctx, cards.find((card) => card.id === id).item);
}

export async function chooseColour(ctx) {
  const colours = offeredColours(ctx.content.wardrobe, ctx.progress.gender);
  const chooser = ctx.ui.chooser({
    cards: colours.map((c) => ({ id: c.id, swatch: c.hex, lineId: c.line })),
  });
  const id = await chooser.next();
  chooser.close();
  ctx.run.colour = colours.find((c) => c.id === id);
  await ctx.say(ctx.run.colour.line);
}
