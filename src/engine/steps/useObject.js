/**
 * The morning jobs: the child uses the objects for `jobs`, in any order. The arrow and the spoken
 * prompt go to the first job not yet done.
 */
import { LINE } from '../lineIds.js';
import { JOB_OBJECT, roamUntil, objectOnMap } from '../roam.js';
import { run as menuPick } from './menuPick.js';

export async function run(ctx, { map, jobs }) {
  const { done } = LINE;
  let prompted = null;
  for (;;) {
    const open = jobs.filter((job) => !ctx.run.jobs.has(job));
    if (!open.length) return;
    if (prompted !== open[0]) {
      prompted = open[0];
      await ctx.say(LINE.prompt[prompted]);
    }
    const action = await roamUntil(ctx, {
      objective: () => objectOnMap(ctx, map, JOB_OBJECT[open[0]]),
      wants: (a) => a.type === 'use' && open.some((job) => JOB_OBJECT[job] === a.object.kind),
    });
    const job = open.find((name) => JOB_OBJECT[name] === action.object.kind);
    if (job === 'dress') await menuPick(ctx);
    else await ctx.sayAll(done[job]);
    ctx.run.jobs.add(job);
    ctx.ui.showJobs(ctx.run.jobs);
  }
}
