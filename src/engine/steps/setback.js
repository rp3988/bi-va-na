/**
 * A gentle setback, always the same five steps: feel it, get up, think, try again, celebrate
 * (spec 4.6). Every retry kind always succeeds, so there is no way to end anywhere but the cheer.
 * With `when`, it only happens if the free try just before ended that way (ctx.run.outcome).
 * `missing` (set by the step that calls this) is handed on to the retry steps.
 */
import { STEPS } from './index.js';
import { showPetTry } from './stackTower.js';

export async function run(ctx, step) {
  const { loop, chua, missing, when } = step;
  if (when && when !== ctx.run.outcome) return;
  // The child's tower stood: the fall they are about to hear of is the pet's, so it is shown first.
  if (when === 'stood' && step.who === 'pet') await showPetTry(ctx);
  await ctx.sayAll([...(step.lines ?? []), loop.feel, loop.getUp, chua, loop.think].filter(Boolean));
  for (const retry of step.retry) {
    await STEPS[retry.do](ctx, missing === undefined ? retry : { ...retry, missing });
  }
  await ctx.say(step.celebrate);
}
