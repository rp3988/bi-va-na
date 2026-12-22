/** Turns a day file into steps and runs them. `morning` is the name of the wake-up routine. */
import { LINE } from './lineIds.js';
import { STEPS } from './steps/index.js';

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
  const replies = (day.replies ?? [day.reply]).map((reply) => ({ do: 'buildReply', reply }));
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
    ...(day.joinCollection ? [{ do: 'join', id: day.joinCollection }] : []),
    ...(repliesAtPlace ? replies : []),
    say(...[day.lines.end].flat(), LINE.home),
    { do: 'fadeTo', map: home },
    ...(repliesAtPlace ? [] : replies),
    { do: 'fadeTo', map: home, dim: true },
    say(LINE.night, day.lines.recap),
    ...(day.bedtimeExtra ? [{
      do: 'bedtime', lines: day.bedtimeExtra, sprite: day.bedtimeSprite ?? null, from: messenger ?? null,
    }] : []),
    { do: 'sticker' },
    say(LINE.petSleeps, ...LINE.goodnight),
  ];
}

export function today(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** `jobs`: morning jobs already done, when the day restarts part-way (the child was changed). */
export async function runDay(ctx, { date = today(), jobs = [] } = {}) {
  const { progress, day, save } = ctx;
  for (const job of jobs) ctx.run.jobs.add(job);
  ctx.world.enter(homeMap(day));
  ctx.ui.setDim(false);
  ctx.ui.showJobs(ctx.run.jobs);
  for (const step of buildSteps(day)) {
    const run = STEPS[step.do];
    if (!run) throw new Error(`unknown step: ${step.do}`);
    await run(ctx, step);
  }
  if (!progress.daysDone.includes(day.id)) {
    progress.daysDone.push(day.id);
    progress.lastNewDayDate = date;
  }
  ctx.run.finished = true;
  save();
}
