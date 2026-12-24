/**
 * The bonus day's door and its rules, as pure functions (main.js has no unit tests, so what it decides lives
 * here). Names no content id: every id comes from `content.curriculum.bonusDays` and `content.bonus[id]`
 * (contractsBonus.js section 13; docs/tet-bonus-spec.md section 16).
 */
import { bonusView } from '../state/bonus.js';

/**
 * The date the bonus screens ask about. The test link (`dev.today`) changes only this, never the date that
 * unlocks a lesson (`pickDay` keeps the real one), and counts the child as having hatched Rồng Con.
 */
export const bonusDate = (dev, realToday) => ({ today: dev.today ?? realToday, assumeHatched: !!dev.today });

/** Every listed bonus that has its content file, with what `bonusView` says about it today. */
export function bonusViews(content, progress, { today, assumeHatched }, view = bonusView) {
  const dayIds = (content.curriculum?.days ?? []).map((day) => day.id);
  return (content.curriculum?.bonusDays ?? [])
    .filter((entry) => content.bonus?.[entry.id])
    .map((entry) => ({
      entry, bonus: content.bonus[entry.id], view: view(entry, progress, today, { dayIds, assumeHatched }),
    }));
}

/**
 * The picture buttons for the "day is over" screen: one per bonus whose door is open.
 * `picture` is the keepsake picture id (the screen draws pic_<picture>); `label` and `door` are line ids; `done` is true once played (no door line then).
 */
export function bonusExtras(content, progress, date, play, view = bonusView) {
  return bonusViews(content, progress, date, view)
    .filter(({ view: seen }) => seen.door)
    .map(({ entry, bonus, view: seen }) => ({
      id: entry.id,
      picture: bonus.keepsake.picture,
      label: bonus.ui.button,
      door: bonus.ui.door,
      done: seen.done,
      onPlay: () => play(entry.id),
    }));
}

/** The door lines to say: only for a bonus not played yet, so finishing it does not invite another go (L1, spec 6.4). */
export const doorLines = (extras) => extras.filter((extra) => !extra.done).map((extra) => extra.door);

/** Every way into a bonus starts with the tap that unlocks speech (door button and Book alike), then plays it. */
export const playFromTap = (voice, playBonus, showError) => (id) => {
  voice.unlockFromTap();
  playBonus(id).catch(showError);
};

/** Boot: the test link shows the "day is over" screen even when a new day is open (rule 3). */
export const bootsToFinished = (dev, isNew) => !!dev.today || !isNew;

/** A bonus is never "mid-day": a changed child reloads to the start, never to the wardrobe (rule 4). */
export const midDay = (ctx) => !!ctx && !ctx.run.finished && !ctx.run.isBonus;

/**
 * What the frame draws while a day or a bonus runs (rule 4): the pet only when hatched, not in the basket and
 * not hidden by a scene step; the NPCs a scene step hid; no bike button and no "go there" blink in a bonus.
 */
export function frameRules(run, { basket, bikeShown, pulse }) {
  return {
    showPet: !!run.hatched && !basket && !run.petHidden,
    hiddenNpcs: run.hiddenNpcs ?? [],
    showBike: !run.isBonus && bikeShown,
    pulse: run.isBonus || run.finished ? null : pulse,
  };
}
