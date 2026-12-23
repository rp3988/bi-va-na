/**
 * The bike in the day's flow (contracts.js section 12): who has one, where it is parked, the bike
 * button and the menu on the parked bike. The world decides when the child gets off (world.js).
 */
import { run as getReady } from './steps/getReady.js';
import { run as nameParts } from './steps/nameParts.js';
import { PET_FLIES } from './bikeIds.js';

/** Before the pet can fly it sits in the front basket while the child rides; from then it flies beside. */
export const petInBasket = (ctx) => ctx.world.riding && ctx.run.hatched && !PET_FLIES.includes(ctx.stage().id);

/** The child has a bike once Day 12 is done (or fixed in this run). Per child; nothing new is saved. */
export const hasBike = (progress, run) => progress.daysDone.includes('d012') || run.bikeFixed === true;

/** Where the bike waits in the morning: by the home door, on the map outside it, if that map rides. */
export function homeBikeSpot(world, homeMap = 'bedroom') {
  const exit = world.maps[homeMap]?.exits?.[0];
  return exit && world.maps[exit.to]?.ride === true ? { map: exit.to, at: exit.toAt } : null;
}

/** Fail closed: the bike button shows only when everything is known to be fine. */
export function bikeButtonShown(ctx) {
  const { world, run, progress } = ctx;
  return world.active === true && world.map?.ride === true && !run.bikeBusy && hasBike(progress, run);
}

/** The bike button: on the bike, get off; on foot, get the gear on (short, once a day) and ride. */
export async function toggleRide(ctx) {
  const { world, run, progress } = ctx;
  if (world.riding) {
    world.getOff();
    return;
  }
  if (world.map?.ride !== true || !hasBike(progress, run)) return;
  if (!run.gearOnToday) await getReady(ctx, {});
  world.startRide();
}

const RIDE = 'ride';
const PARTS = 'parts';
const CLOSE = 'close';

/** Tapping the parked bike: ride, or name the parts. Two picture buttons and a close button. */
export async function parkedBikeMenu(ctx) {
  const chooser = ctx.ui.chooser({
    cards: [
      { id: RIDE, art: { kind: 'picture', id: 'ride' }, alt: 'Đạp xe' },
      { id: PARTS, art: { kind: 'picture', id: 'banh_xe' }, alt: 'Gọi tên các bộ phận' },
      { id: CLOSE, label: '\u2715', alt: 'Đóng' },
    ],
  });
  const choice = await chooser.next();
  chooser.close();
  if (choice === RIDE) await toggleRide(ctx);
  else if (choice === PARTS) await nameParts(ctx);
}
