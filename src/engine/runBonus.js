/**
 * The bonus-day run (contracts.js section 13). It plays on a scratch copy of the save: the one place
 * that touches the real save is ctx.finishBonus(), called once at the very end. Nothing else is copied
 * back (not letters, stuck counts, feeds, coins, daysDone or lastNewDayDate), so a bug here cannot cost
 * a child a lesson, a coin or Rồng Con's growth. Leaving half-way saves nothing.
 */
import { createContext } from './context.js';
import { STEPS } from './steps/index.js';
import { clearProps } from './steps/props.js';
import { restoreNpcs } from './steps/scene.js';

export function createBonusContext({ content, bonusId, progress, ui, voice, world, save, rng = Math.random }) {
  const bonus = content.bonus?.[bonusId];
  if (!bonus) throw new Error(`unknown bonus: ${bonusId}`);
  const scratch = structuredClone(progress);
  const ctx = createContext({ content, day: bonus, progress: scratch, ui, voice, world, save: () => {}, rng });
  // No coins and no growth: a reply still calls feed(), which now changes nothing.
  ctx.feed = () => false;
  Object.assign(ctx.run, {
    isBonus: true, bonusId, hatched: true, petHidden: true, hiddenNpcs: [], sceneProps: new Map(),
  });
  // The house looks as it does today; a fresh test profile has reached 0, so it shows day 1.
  world?.setDay(Math.max(1, ctx.run.reached));
  ctx.finishBonus = () => {
    if (!progress.bonusDone.includes(bonusId)) progress.bonusDone.push(bonusId);
    save();
  };
  return ctx;
}

export async function runBonus(ctx) {
  const { day: bonus, ui, world } = ctx;
  clearProps(world);
  world.enter(bonus.place);
  ui.setDim(false);
  ui.bonusMode?.(true);
  try {
    for (const step of bonus.steps) {
      const run = STEPS[step.do];
      if (!run) throw new Error(`unknown step: ${step.do}`);
      // A talk may leave out the map: it is the bonus's place, as in a day file.
      await run(ctx, step.do === 'talk' ? { ...step, map: step.map ?? bonus.place } : step);
    }
    ctx.finishBonus();
    ctx.run.finished = true;
  } finally {
    restoreNpcs(ctx);
    ui.bonusMode?.(false);
  }
}
