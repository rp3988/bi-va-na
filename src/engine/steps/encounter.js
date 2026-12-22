/**
 * Meeting a friend at a fixed spot: a listening quiz, never a fight (spec 3.4). With no Vietnamese
 * voice it becomes a looking quiz: the word is shown instead of spoken.
 */
import { LINE } from '../lineIds.js';
import { roamUntil } from '../roam.js';
import { askUntilRight } from '../tries.js';
import { shuffle } from '../shuffle.js';
import { run as walkTo } from './walkTo.js';

function card(ctx, wordId) {
  const word = ctx.content.words[wordId];
  return { id: wordId, art: word.picture ? { kind: 'picture', id: word.picture } : null, label: word.picture ? '' : word.text, alt: word.text };
}

export async function quizRound(ctx, panel, round, shuffled) {
  const looking = ctx.voice.status().vi === 'missing';
  const options = shuffled ? shuffle(round.options, ctx.rng) : round.options;
  const hear = () => {
    if (looking) panel.prompt(ctx.content.words[round.word].text);
    else ctx.voice.speakWord(round.word);
  };
  const chooser = panel.cards(options.map((id) => card(ctx, id)), looking ? null : hear);
  if (!looking) await ctx.say(LINE.listen);
  hear();
  await askUntilRight(ctx, {
    chooser,
    isRight: (id) => id === round.word,
    rightId: () => round.word,
    onMiss: async (misses) => {
      await ctx.say(LINE.retry[(misses - 1) % LINE.retry.length]);
      hear();
    },
  });
  chooser.close();
  await ctx.ui.wordCard(round.word);
  await ctx.say(ctx.praise());
}

async function quiz(ctx, friend, encounter) {
  const panel = ctx.ui.encounter({ friend: friend.sprite, kid: ctx.kidLook() });
  await ctx.say(LINE.quiz);
  const rounds = encounter.shuffle ? shuffle(encounter.rounds, ctx.rng) : encounter.rounds;
  for (const round of rounds) await quizRound(ctx, panel, round, encounter.shuffle);
  return panel;
}

/** A friend already met drops by: they can be seen, nothing joins the book. */
async function visit(ctx) {
  const { encounter, place: mapId } = ctx.day;
  const friend = ctx.friend(encounter.friend);
  const [x, y] = encounter.at;
  ctx.run.marks = [{ id: friend.sprite, at: [x, y] }, { id: 'fx_bang', at: [x, y - 1] }];
  await walkTo(ctx, { map: mapId, at: encounter.at });
  ctx.ui.speaker(friend.sprite);
  await ctx.say(LINE.visit);
  await ctx.say(friend.hiLine);
  if (encounter.rounds.length) (await quiz(ctx, friend, encounter)).close();
  ctx.run.marks = [];
}

export async function run(ctx) {
  if (ctx.day.encounter.visit) return visit(ctx);
  const { encounter, place: placeId } = ctx.day;
  const friend = ctx.friend(encounter.friend);
  await roamUntil(ctx, {
    objective: () => ({ map: placeId, at: encounter.at }),
    wants: (a) => (a.type === 'use' || a.type === 'reach') && a.object.kind === 'hideSpot',
  });
  const [x, y] = encounter.at;
  ctx.run.marks = [{ id: friend.sprite, at: [x, y] }, { id: 'fx_bang', at: [x, y - 1] }];
  ctx.ui.speaker(friend.sprite);
  await ctx.say(LINE.found);
  await ctx.say(friend.hiLine);
  const panel = await quiz(ctx, friend, encounter);
  await ctx.say(LINE.friend);
  await ctx.say(friend.joinLine);
  if (!ctx.progress.friends.includes(friend.id)) ctx.progress.friends.push(friend.id);
  ctx.save();
  panel.close();
  ctx.run.marks = [];
  return undefined;
}
