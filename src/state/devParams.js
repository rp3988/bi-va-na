import { isCalendarDate } from './bonus.js';
import { TEST_DATE_PARAM } from '../engine/bonusIds.js';

/** Dev query parameters (contracts.js item 10). Ignored unless dev=1. They never change content. */
export function readDevParams(search) {
  const query = new URLSearchParams(search);
  if (query.get('dev') !== '1') return {};
  const out = {};
  if (['vi', 'en', 'vi-en'].includes(query.get('lang'))) out.langMode = query.get('lang');
  if (['boy', 'girl'].includes(query.get('gender'))) out.gender = query.get('gender');
  const feeds = query.get('feeds');
  if (feeds !== null && /^\d+$/.test(feeds)) out.feeds = Number(feeds);
  const hold = query.get('hold');
  // Shortens the parent's 3-second press so tests need not wait for it.
  if (hold !== null && /^\d+$/.test(hold)) out.holdMs = Number(hold);
  if (query.get('reset') === '1') out.reset = true;
  // The test link for a bonus day: a strict date or nothing. It never reaches pickDay (main.js).
  const date = query.get(TEST_DATE_PARAM);
  if (isCalendarDate(date)) out.today = date;
  return out;
}

/** With any of these the game is a test run: nothing is written over the family's real save. */
export const overridesSave = (dev) => ['reset', 'gender', 'langMode', 'feeds', 'today'].some((key) => dev[key] !== undefined);
