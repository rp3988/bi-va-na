/**
 * Growth of the follower pet (spec 3.3, 4.7). Feeds = fixed words + 1 per finished reply (a day has
 * `reply`, or `replies` when there are several).
 * Feeds only ever go up.
 */
export const feedsForDay = (day) => day.fixes.length + (day.replies?.length ?? 1);

/**
 * New total after `earned` feeds in the current run of `dayId`. Computed from the days finished
 * before, so replaying a day or restarting it after the app was closed never counts twice.
 * @param {{ feeds: number, daysDone: string[] }} progress
 * @param {Record<string, object>} days  day data by id
 */
export function totalFeeds(progress, days, dayId, earned) {
  const before = progress.daysDone
    .filter((id) => id !== dayId && days[id])
    .reduce((sum, id) => sum + feedsForDay(days[id]), 0);
  return Math.max(progress.feeds, before + earned);
}

/** The stage for a feed count. Before hatching it is always the first (minFeeds -1) stage. */
export function stageFor(stages, feeds, hatched = true) {
  if (!hatched) return stages[0];
  return stages.reduce((best, stage) => (stage.minFeeds >= 0 && feeds >= stage.minFeeds ? stage : best),
    stages.find((stage) => stage.minFeeds >= 0) ?? stages[0]);
}
