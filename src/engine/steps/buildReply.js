/**
 * The reply: tap the word tiles in order. Every tap speaks the word. A tile out of order wobbles;
 * after 3 misses the next tile glows. Then the sentence is read and sent.
 */
import { LINE } from '../lineIds.js';
import { askUntilRight } from '../tries.js';
import { muddle } from '../shuffle.js';

export async function run(ctx, { reply = ctx.day.reply } = {}) {
  const { tiles, line } = reply;
  const { words } = ctx.content;
  // Tiles can repeat a word, so each tile has its own id.
  const all = tiles.map((wordId, index) => ({ id: `tile${index}`, wordId, text: words[wordId].text }));
  await ctx.say(LINE.reply);
  const board = ctx.ui.reply({ tiles: muddle(all, ctx.rng), length: all.length });
  const placed = new Set();
  let lastWord = null;
  for (let i = 0; i < all.length; i += 1) {
    const isNext = (id) => !placed.has(id) && all.find((t) => t.id === id).wordId === all[i].wordId;
    const chooser = {
      ...board,
      async next() {
        const id = await board.next();
        // A tap replaces what was being said; the tile must not wait for the voice to finish.
        ctx.voice.cancel();
        lastWord = ctx.voice.speakWord(all.find((t) => t.id === id).wordId);
        return id;
      },
    };
    const { picked } = await askUntilRight(ctx, {
      chooser,
      isRight: isNext,
      rightId: () => all.find((t) => isNext(t.id)).id,
    });
    placed.add(picked);
    board.place(picked, i);
  }
  // The last tile's word is heard out before the sentence (a tap on the sentence would cut it off).
  await lastWord;
  await ctx.say(line);
  await ctx.say(LINE.send);
  await board.send();
  ctx.run.repliesDone += 1;
  const grew = ctx.feed();
  if (grew) await ctx.say(LINE.petGrows);
}
