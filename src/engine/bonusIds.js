/**
 * Bonus days: shared ids and numbers (contracts.js section 13; docs/tet-bonus-spec.md, DEC-KG-018).
 * Rules and patterns only, no words and no content ids (see below).
 * Frozen after the KG-TET-0 commit; a change needs the senior dev's okay.
 */

/** Dates are 'YYYY-MM-DD' and compare as text, like pickDay. Anything before this is a broken clock. */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const EARLIEST_DATE = '2000-01-01';

/** A bonus id, also what progress.bonusDone holds. A saved list longer than the cap loads as []. */
export const BONUS_ID_PATTERN = /^[a-z][a-z0-9]{0,15}$/;
export const BONUS_DONE_MAX = 50;

/** The dev parameter for the test link: ?dev=1&today=YYYY-MM-DD (devParams.js; a test run). */
export const TEST_DATE_PARAM = 'today';

/** The step kinds that exist only for bonus files (the checker refuses them in a curriculum day). */
export const BONUS_ONLY_STEPS = ['scene', 'keepsake'];

/*
 * No line ids, word ids or art ids here: the bonus file names its own (BonusFile.ui, steps, keepsake),
 * so the app's code holds no story text and no id that only exists once the content lands. The
 * agreed ids, sizes and the reply live in tools/lib/tet-contract.mjs for the checker and the tests.
 */

/** The button on the "day is over" screen: a class, so tests and QA find it; no id (one per bonus). */
export const BONUS_BUTTON_CLASS = 'bonusdoor';
