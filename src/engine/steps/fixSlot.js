/** Put the mark back: walk to the word's sign, then choose the friend whose mark it needs. */
import { LINE } from '../lineIds.js';
import { roamUntil } from '../roam.js';
import { askUntilRight } from '../tries.js';
import { run as feedPet } from './feedPet.js';

export async function run(ctx, { fix }) {
  const { words } = ctx.content;
  const mapId = ctx.day.place;
  // The engine draws a sign where the map has none, so there is always something to walk up to.
  const map = ctx.world.maps[mapId];
  if (!map.objectAt(fix.at)) map.objects.push({ id: `slot_${fix.slot}`, at: fix.at, kind: 'wordSign', sprite: 'sign' });
  await roamUntil(ctx, {
    objective: () => ({ map: mapId, at: fix.at }),
    wants: (a) => a.type === 'use' && a.object.at[0] === fix.at[0] && a.object.at[1] === fix.at[1],
  });
  const friends = fix.choices.map((id) => ctx.friend(id));
  const answer = friends.find((f) => f.mark === markOf(words[fix.slot])) ?? friends[0];
  await ctx.say(LINE.wordLost);
  const shown = ctx.ui.showWord(fix.base);
  await ctx.voice.speakWord(fix.base);
  const chooser = ctx.ui.chooser({
    cards: friends.map((f) => ({ id: f.id, art: { kind: 'portrait', id: f.sprite }, label: `\u25CC${f.mark}`, mark: true })),
  });
  await ctx.say(LINE.pickFriend);
  await askUntilRight(ctx, { chooser, isRight: (id) => id === answer.id, rightId: () => answer.id });
  chooser.close();
  shown.change(fix.slot);
  await ctx.voice.speakWord(fix.slot);
  await ctx.say(ctx.praise());
  shown.close();
  ctx.run.fixed.add(fix.slot);
  await feedPet(ctx, { word: fix.slot });
}

const MARKS = { sac: '\u0301', huyen: '\u0300', hoi: '\u0309', nga: '\u0303', nang: '\u0323' };
export const markOf = (word) => MARKS[word.mark] ?? null;
