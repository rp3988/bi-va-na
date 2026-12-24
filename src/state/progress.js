/**
 * Saved progress (contracts.js item 7, spec 4.7). The only file that touches localStorage.
 * A save is never thrown away because the game was updated: each known field is kept, a missing or
 * unreadable field gets its default, and only a save that cannot be read at all means a fresh start.
 * (So a new field needs a default in freshProgress and a check below, nothing else.)
 *
 * Two children share a phone: the one playing is stored at the top level, the other one (once a
 * parent has switched) under `other`, inside the same key.
 */
import { BONUS_ID_PATTERN, BONUS_DONE_MAX } from '../engine/bonusIds.js';

export const KEY = 'bivana.progress.v1';

export function freshProgress() {
  return {
    gender: null, langMode: 'vi-en', level: 2, controls: 'both', unlockAll: false,
    daysDone: [], lastNewDayDate: null, feeds: 0, friends: [], letters: [],
    stuckCounts: {}, minutesPerDay: {}, coins: {}, bonusDone: [],
  };
}

const isTexts = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
// Bonus days played (contracts.js section 13): a short list of bonus ids, each played at least once.
const isBonusIds = (v) => Array.isArray(v) && v.length <= BONUS_DONE_MAX
  && v.every((x) => typeof x === 'string' && BONUS_ID_PATTERN.test(x));
const isCounts = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
  && Object.values(v).every((n) => Number.isFinite(n) && n >= 0);

const CHECKS = {
  gender: (v) => v === null || v === 'boy' || v === 'girl',
  langMode: (v) => ['vi-en', 'vi', 'en'].includes(v),
  level: (v) => v === 1 || v === 2,
  controls: (v) => ['both', 'dpad', 'tap'].includes(v),
  unlockAll: (v) => typeof v === 'boolean',
  daysDone: isTexts,
  lastNewDayDate: (v) => v === null || typeof v === 'string',
  feeds: (v) => Number.isInteger(v) && v >= 0,
  friends: isTexts,
  letters: isTexts,
  stuckCounts: isCounts,
  minutesPerDay: isCounts,
  bonusDone: isBonusIds,
};

const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const isAmount = (n) => Number.isInteger(n) && n >= 0 && n <= 20;
const isChoice = (c) => c === null || (typeof c === 'string' && /^[a-z_]{1,16}$/.test(c));
/** The coin ledger is read entry by entry: one bad day never costs the child the others. */
function cleanCoins(value) {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([day, e]) => /^d\d{3}$/.test(day) && isRecord(e) && isAmount(e.earned) && isAmount(e.spent) && isChoice(e.choice))
    .map(([day, { earned, spent, choice }]) => [day, { earned, spent, choice }]));
}
const isChild = (v) => v === 'boy' || v === 'girl';

/** One child's save, field by field over the defaults. */
function migrate(data) {
  const progress = freshProgress();
  for (const [key, check] of Object.entries(CHECKS)) {
    if (Object.hasOwn(data, key) && check(data[key])) progress[key] = data[key];
  }
  progress.coins = cleanCoins(data.coins);
  return progress;
}

export function parseProgress(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return freshProgress();
  }
  if (!isRecord(data)) return freshProgress();
  const progress = migrate(data);
  // The second child is read on its own: damage there never touches the one playing.
  const { other } = data;
  if (isRecord(other) && isChild(other.gender) && other.gender !== progress.gender) {
    progress.other = migrate(other);
  }
  return progress;
}

/** Settings a parent chose belong to the phone, so they follow a switch. */
const SHARED = ['langMode', 'level', 'controls', 'unlockAll'];

const PLAYED = ['daysDone', 'lastNewDayDate', 'feeds', 'friends', 'letters', 'stuckCounts', 'minutesPerDay', 'coins',
  'bonusDone'];
const hasPlayed = (progress) => {
  const fresh = freshProgress();
  return PLAYED.some((key) => JSON.stringify(progress[key]) !== JSON.stringify(fresh[key]));
};

/** The progress to play with after choosing `gender`; the child stepping aside is kept. */
export function switchChild(progress, gender) {
  if (progress.gender === gender) return progress;
  // No child chosen yet (first launch, or that one field was unreadable).
  if (!progress.gender && progress.other?.gender !== gender) return { ...progress, gender };
  const { other, ...current } = progress;
  const next = other?.gender === gender ? { ...other } : { ...freshProgress(), gender };
  for (const key of SHARED) next[key] = current[key];
  if (current.gender) return { ...next, other: current };
  // The playing child's name was unreadable but they have played: they are the other child.
  return hasPlayed(current) ? { ...next, other: { ...current, gender: gender === 'boy' ? 'girl' : 'boy' } } : next;
}

/** Safari can throw just by reading the storage property (blocked storage), hence the getter. */
function deviceStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadProgress(storage = deviceStorage()) {
  try {
    return parseProgress(storage.getItem(KEY));
  } catch {
    return freshProgress();
  }
}

/** Returns false when the phone refuses to store (private mode, full disk); play goes on. */
export function saveProgress(progress, storage = deviceStorage()) {
  try {
    storage.setItem(KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
