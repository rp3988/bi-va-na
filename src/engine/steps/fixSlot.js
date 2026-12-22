/**
 * Put the mark back: walk to the word's sign, then choose the friend whose mark it needs. A choice list
 * with 'none' also has the "no hat" card, the answer for a word with no mark (spec 4.2).
 */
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
  const noHat = fix.choices.includes(NONE);
  const mark = markOf(words[fix.slot]);
  const listed = fix.choices.filter((id) => id !== NONE).map((id) => ctx.friend(id));
  const needed = listed.find((f) => f.mark === mark);
  // Only friends already met are offered, unless that would hide the answer or leave nothing to choose.
  const met = listed.filter((f) => ctx.progress.friends.includes(f.id));
  const friends = !noHat || !met.length || (needed && !met.includes(needed)) ? listed : met;
  const answer = noHat && mark === null ? NONE : (needed ?? friends[0]).id;
  // A word that never had a mark has not lost one.
  if (answer !== NONE) await ctx.say(LINE.wordLost);
  const shown = ctx.ui.showWord(fix.base);
  // "Pick the hat that fits the picture": where "no hat" is a choice, the card shows the hatless
  // letters with the picture of the word being made, never the hatless word's own.
  if (noHat) shown.change(fix.base, fix.slot);
  await ctx.voice.speakWord(fix.base);
  const cards = friends.map((f) => ({ id: f.id, art: { kind: 'portrait', id: f.sprite }, label: `\u25CC${f.mark}`, mark: true }));
  if (noHat) cards.push({ id: NONE, lineId: LINE.noHatLabel });
  const chooser = ctx.ui.chooser({ cards });
  await ctx.say(fix.prompt ?? LINE.pickFriend);
  await askUntilRight(ctx, { chooser, isRight: (id) => id === answer, rightId: () => answer });
  chooser.close();
  shown.change(fix.slot);
  await ctx.voice.speakWord(fix.slot);
  if (answer === NONE) await ctx.say(LINE.noHat);
  await ctx.say(ctx.praise());
  shown.close();
  ctx.run.fixed.add(fix.slot);
  await feedPet(ctx, { word: fix.slot });
}

const NONE = 'none';
const MARKS = { sac: '\u0301', huyen: '\u0300', hoi: '\u0309', nga: '\u0303', nang: '\u0323' };
export const markOf = (word) => MARKS[word.mark] ?? null;
