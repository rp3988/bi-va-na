import { LINE } from '../engine/lineIds.js';

/**
 * The line of the "day is over" screen: go on, come back tomorrow, or (after the last day of a week,
 * where no date may be promised) the week is finished. curriculum.weekDoneLines names each week's
 * line; a week without one says the shared LINE.weekDone.
 */
export function endLine(curriculum, progress, isNew) {
  if (isNew) return LINE.resume;
  const last = curriculum.days.findLast((d) => progress.daysDone.includes(d.id));
  const week = curriculum.days.filter((d) => d.week === last?.week);
  const weekDone = !!last && week.at(-1).id === last.id && week.every((d) => progress.daysDone.includes(d.id));
  if (!weekDone) return LINE.wait;
  return curriculum.weekDoneLines?.[last.week] ?? LINE.weekDone;
}

/**
 * Which day to play (spec 4.6): one new day per calendar date on the phone, replay always allowed,
 * "unlock all" overrides. A clock moved backwards opens nothing new and takes nothing away.
 * Dates are 'YYYY-MM-DD', so they compare as text.
 */
export function pickDay(curriculum, progress, today) {
  const ids = curriculum.days.map((d) => d.id);
  const done = ids.filter((id) => progress.daysDone.includes(id));
  const next = ids.find((id) => !progress.daysDone.includes(id));
  const mayStart = progress.unlockAll || !progress.lastNewDayDate || today > progress.lastNewDayDate;
  if (next && (mayStart || !done.length)) return { id: next, isNew: true };
  return { id: done.at(-1), isNew: false };
}
