/**
 * Everything a step needs, in one object. `ui` and `voice` are injected, so the whole day runs in
 * tests with fakes. `run` is today's state and is not saved; `progress` is.
 */
import { nameFor } from './text.js';
import { praiser } from './tries.js';
import { totalFeeds, stageFor } from '../state/petGrowth.js';
import { bankBefore, newDayCoins } from '../state/coins.js';
import { hasBike, homeBikeSpot, petInBasket } from './bike.js';

export function createRun(day, dayNumber, reached = dayNumber, bank = 0) {
  return {
    dayId: day.id, dayNumber, reached, jobs: new Set(), outfit: null, colour: null,
    hatched: !day.special.some((s) => s.do === 'hatchPet'),
    fixed: new Set(), repliesDone: 0, marks: [], finished: false,
    // Today's coins: a scratch copy, written to progress only when the day is first finished.
    coins: newDayCoins(bank),
    // How the last free try ended ('stood' or 'fell'), for the setbacks that follow it.
    outcome: null,
    // The bike (contracts.js section 12). Nothing here is saved.
    bikeFixed: false, gearOnToday: false, riding: false, bikeAt: null, offSaid: false, bikeBusy: false,
  };
}

export function createContext({ content, day, progress, ui, voice, world, save, rng = Math.random }) {
  const dayNumber = content.curriculum.days.findIndex((d) => d.id === day.id) + 1;
  const played = content.curriculum.days.map((d, i) => (progress.daysDone.includes(d.id) ? i + 1 : 0));
  // The maps show what belongs to the day being played, so a replay of an early day hides later things.
  world?.setDay(dayNumber);
  const ctx = {
    content, day, progress, ui, voice, world, save, rng,
    run: createRun(day, dayNumber, Math.max(dayNumber, ...played), bankBefore(progress, content.curriculum, day.id)),
    praise: praiser(rng),
    /** The one timer for steps: a beat for something moving on screen. */
    sleep: (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }),

    vars: () => ({ name: nameFor(progress.gender), color: ctx.run.colour?.line }),

    say: (lineId, extra = {}) => ui.say(lineId, { ...ctx.vars(), ...extra }),

    async sayAll(ids) {
      for (const id of ids) await ctx.say(id);
    },

    countStuck() {
      progress.stuckCounts[day.id] = (progress.stuckCounts[day.id] ?? 0) + 1;
      save();
    },

    stage: () => stageFor(content.story.pet.stages, progress.feeds, ctx.run.hatched),

    /** Adds today's feeds. Returns true when the pet reached a new size. */
    feed() {
      const before = ctx.stage().id;
      const earned = ctx.run.fixed.size + ctx.run.repliesDone;
      progress.feeds = totalFeeds(progress, content.days, day.id, earned);
      save();
      return ctx.stage().id !== before;
    },

    /** What the child is wearing now, for gfx.sprite('kid', ...). */
    kidLook() {
      const palette = content.wardrobe.palettes[progress.gender ?? 'boy'];
      return {
        gender: progress.gender ?? 'boy',
        colorHex: ctx.run.colour?.hex ?? palette[0].hex,
        outfit: ctx.run.outfit?.art ?? null,
      };
    },

    friend: (id) => content.story.collection.items.find((item) => item.id === id),
  };
  if (world) {
    // Riding needs the child's bike and the gear on; the world also needs a map that says ride === true.
    world.rideAllowed = () => hasBike(progress, ctx.run) && ctx.run.gearOnToday === true;
    world.petInBasket = () => petInBasket(ctx);
    world.onRide = ({ riding, bike }) => {
      ctx.run.riding = riding;
      if (!riding) ctx.run.bikeAt = bike;
    };
    // A new day: the bike waits by the home door (only for a child who has one).
    world.riding = false;
    world.dad = null;
    world.parkBike(hasBike(progress, ctx.run) ? homeBikeSpot(world) : null);
  }
  return ctx;
}
