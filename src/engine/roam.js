/**
 * Free walking. A step sets the arrow and waits for the action it wants; anything else the child
 * does meanwhile (a locked door, the sign, a closed way) is answered here.
 */
import { LINE } from './lineIds.js';
import { passesGate } from './wardrobe.js';
import { chooseOutfit } from './dress.js';
import { run as gate } from './steps/gate.js';
import { BIKE_LINE } from './bikeIds.js';
import { toggleRide, parkedBikeMenu } from './bike.js';

export const MORNING_JOBS = ['bed', 'wash', 'dress', 'eat'];
export const JOB_OBJECT = { bed: 'bed', wash: 'sink', dress: 'wardrobe', eat: 'table' };

/** The door stays shut until every job it names is done. */
export function doorCheck(doneJobs, requires = []) {
  const missing = requires.filter((job) => !doneJobs.has(job));
  return { open: missing.length === 0, missing };
}

/** Places of every day played so far stay open, also while an earlier day is replayed. */
export const isOpen = (ctx, exit) => ctx.progress.unlockAll || exit.opensOnDay <= ctx.run.reached;

export async function travel(ctx, exit) {
  const { world } = ctx;
  const dir = world.hero.dir;
  await ctx.ui.fade(() => world.enter(exit.to, exit.toAt, dir));
}

async function tryExit(ctx, { exit, door }) {
  if (door && !doorCheck(ctx.run.jobs, door.requires).open) return ctx.say(LINE.doorLocked);
  if (!exit) return undefined;
  if (!isOpen(ctx, exit)) return ctx.say(LINE.closed);
  // Said every time the way is reached, whatever the child is wearing.
  if (exit.gate?.beforeLines) await ctx.sayAll(exit.gate.beforeLines);
  if (exit.gate && !passesGate(ctx.run.outfit, exit.gate.needs)) await gate(ctx, { gate: exit.gate });
  return travel(ctx, exit);
}

/** In a bonus day there are no morning jobs and the way out stays shut, so these say nothing. */
const quietInBonus = (action) => action.type === 'bike' || action.type === 'exit'
  || (action.type === 'use' && ['bike', 'door', ...Object.values(JOB_OBJECT)].includes(action.object.kind));

export async function handleIdle(ctx, action) {
  if (ctx.run.isBonus && quietInBonus(action)) return undefined;
  // The bike button, and the parked bike (the world got the child off before it told us).
  if (action.type === 'bike') return ctx.run.bikeBusy ? undefined : toggleRide(ctx);
  if (action.type === 'use' && action.object.kind === 'bike') return ctx.run.bikeBusy ? undefined : parkedBikeMenu(ctx);
  if (action.type === 'exit') return tryExit(ctx, action);
  if (action.type === 'talk') return ctx.sayAll(action.npc.talk?.default ?? []);
  if (action.type !== 'use') return undefined;
  const { kind } = action.object;
  if (kind === 'chest' && ctx.run.outfit) {
    await ctx.say(LINE.change);
    return chooseOutfit(ctx);
  }
  const job = MORNING_JOBS.find((name) => JOB_OBJECT[name] === kind);
  if (job && !ctx.run.jobs.has(job)) {
    // Too early (breakfast before the other jobs): say what to do first.
    const next = MORNING_JOBS.find((name) => !ctx.run.jobs.has(name));
    return ctx.say(LINE.prompt[next]);
  }
  return undefined;
}

/**
 * objective: () => ({ map, at }) for the arrow; wants(action) picks the action the step waits for.
 */
export async function roamUntil(ctx, { objective, wants }) {
  for (;;) {
    ctx.world.objective = objective();
    const action = await ctx.world.nextAction();
    // The first time the world gets the child off the bike today, Ba says so; later ones are silent.
    if (action.gotOff && !ctx.run.offSaid) {
      ctx.run.offSaid = true;
      await ctx.say(BIKE_LINE.getOff);
    }
    if (wants(action)) {
      ctx.world.objective = null;
      return action;
    }
    await handleIdle(ctx, action);
  }
}

export function objectOnMap(ctx, mapId, kind) {
  const object = ctx.content.maps[mapId].objects.find((o) => o.kind === kind);
  if (!object) throw new Error(`map ${mapId} has no ${kind}`);
  return { map: mapId, at: object.at, object };
}
