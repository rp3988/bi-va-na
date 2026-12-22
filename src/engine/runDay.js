/** Turns a day file into steps and runs them. `morning` is the name of the wake-up routine. */
import { LINE } from './lineIds.js';
import { STEPS } from './steps/index.js';
import { recordDay } from '../state/coins.js';
import { clearProps } from './steps/props.js';

const ROUTINES = { bedroom_v1: 'bedroom' };

export function homeMap(day) {
  return ROUTINES[day.morning] ?? 'bedroom';
}

export function buildSteps(day) {
  const home = homeMap(day);
  const say = (...lines) => ({ do: 'say', lines: lines.filter(Boolean) });
  const talks = (when) => (day.talks ?? []).filter((t) => t.when === when);
  const before = talks('beforeFixes');
  const after = talks('afterFixes');
  const talk = (entry) => ({ do: 'talk', talk: entry, map: day.place });
  const task = before.some((t) => t.lines.includes(day.lines.task)) ? null : day.lines.task;
  const replies = (day.replies ?? [day.reply]).map((reply) => (reply.byChoice
    ? { do: 'buildReply', byChoice: reply.byChoice }
    : { do: 'buildReply', reply }));
  // In a day file, talk and walkTo may leave out the map: it is the day's place.
  const activities = (day.activities ?? []).map((step) => (['talk', 'walkTo'].includes(step.do)
    ? { ...step, map: step.map ?? day.place }
    : step));
  // A day with words to fix writes back from home in the evening; a day without writes right there.
  const repliesAtPlace = day.fixes.length === 0;
  const messenger = after.at(-1)?.npc;
  return [
    say(...LINE.wake),
    { do: 'useObject', map: home, jobs: ['bed', 'wash', 'dress'] },
    { do: 'useObject', map: home, jobs: ['eat'] },
    say(day.lines.weather, LINE.letterArrives),
    { do: 'readLetter' },
    ...day.special,
    say(...LINE.goodbye, day.lines.intro),
    { do: 'walkTo', map: day.place },
    say(task),
    ...(day.encounter ? [{ do: 'encounter' }] : []),
    ...before.map(talk),
    ...day.fixes.map((fix) => ({ do: 'fixSlot', fix })),
    ...after.map(talk),
    ...activities,
    ...(day.joinCollection ? [{ do: 'join', id: day.joinCollection }] : []),
    ...(repliesAtPlace ? replies : []),
    say(...[day.lines.end].flat(), LINE.home),
    { do: 'fadeTo', map: home },
    ...(repliesAtPlace ? [] : replies),
    { do: 'fadeTo', map: home, dim: true },
    say(LINE.night, day.lines.recap),
    { do: 'bank' },
    ...(day.bedtimeExtra ? [{
      do: 'bedtime', lines: day.bedtimeExtra, sprite: day.bedtimeSprite ?? null, from: messenger ?? null,
    }] : []),
    { do: 'sticker' },
    say(LINE.petSleeps, ...LINE.goodnight),
  ];
}

/** The reply that fits today's money choice; with none (or an unknown one), the one that kept it. */
const replyFor = (ctx, byChoice) => byChoice[ctx.run.coins.choice] ?? byChoice.save;

export function today(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** `jobs`: morning jobs already done, when the day restarts part-way (the child was changed). */
export async function runDay(ctx, { date = today(), jobs = [] } = {}) {
  const { progress, day, save } = ctx;
  for (const job of jobs) ctx.run.jobs.add(job);
  clearProps(ctx.world);
  ctx.world.enter(homeMap(day));
  ctx.ui.setDim(false);
  ctx.ui.showJobs(ctx.run.jobs);
  // The coin row starts from this day's own coins, also when an earlier day is replayed.
  ctx.ui.coinHud?.show(ctx.run.coins);
  for (const step of buildSteps(day)) {
    const run = STEPS[step.do];
    if (!run) throw new Error(`unknown step: ${step.do}`);
    await run(ctx, step.byChoice ? { do: step.do, reply: replyFor(ctx, step.byChoice) } : step);
  }
  // Written once, together with "day done": a replay or a day left half-way never changes the coins.
  if (!progress.daysDone.includes(day.id)) {
    progress.coins = recordDay(progress, day.id, ctx.run.coins);
    progress.daysDone.push(day.id);
    progress.lastNewDayDate = date;
  }
  ctx.run.finished = true;
  save();
  // The day's own coins are done with: every screen shows what is saved (a replay saved nothing new).
  ctx.ui.coinHud?.newDay();
}
