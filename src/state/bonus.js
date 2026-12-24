/**
 * The bonus-day rule (contracts.js section 13): when a bonus shows its door and its Book page.
 * Pure and fail closed: junk anywhere shows nothing, and a played envelope is never taken away.
 * Dates are 'YYYY-MM-DD' and compare as text, like pickDay.
 */
import { DATE_PATTERN, EARLIEST_DATE } from '../engine/bonusIds.js';

/** A real calendar day (no 30 Feb) written 'YYYY-MM-DD', not before the earliest believable date. */
export function isCalendarDate(text) {
  if (typeof text !== 'string' || !DATE_PATTERN.test(text) || text < EARLIEST_DATE) return false;
  const [year, month, day] = text.split('-').map(Number);
  const real = new Date(Date.UTC(year, month - 1, day));
  return real.getUTCFullYear() === year && real.getUTCMonth() === month - 1 && real.getUTCDate() === day;
}

const NOTHING = { door: false, page: false, done: false };

function view(entry, progress, today, { dayIds, assumeHatched = false }) {
  const done = Array.isArray(progress.bonusDone) && progress.bonusDone.includes(entry.id);
  const played = Array.isArray(progress.daysDone) ? progress.daysDone : [];
  const hatched = assumeHatched === true || (Array.isArray(dayIds) && dayIds.some((id) => played.includes(id)));
  const valid = [today, entry.opens, entry.closes].every(isCalendarDate) && entry.opens <= entry.closes;
  if (!valid) return { door: false, page: done && hatched, done };
  const open = progress.unlockAll === true;
  return {
    door: hatched && ((entry.opens <= today && today <= entry.closes) || open),
    page: hatched && (done || today >= entry.opens || open),
    done,
  };
}

export function bonusView(entry, progress, today, options) {
  try {
    return view(entry, progress, today, options ?? {});
  } catch {
    return { ...NOTHING };
  }
}
