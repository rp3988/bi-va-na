/**
 * Bonus days only: change what the home map shows between lines. Props go on with place() (props.js,
 * so clearProps cleans them); the pet and the grown-ups can be hidden. Nothing here is saved.
 */
import { place } from './props.js';

/**
 * A hidden person must not be tappable, talkable or in the way, not only undrawn (found by the screens
 * track). The map already has a way to say "not there yet": fromDay later than the day (grid.js). The
 * original fromDay is kept here and put back by restoreNpcs (runBonus calls it in its finally).
 */
const NOT_THERE = Number.MAX_VALUE;
function setHere(ctx, id, here) {
  const npc = ctx.world.map.npcs?.find((n) => n.id === id);
  if (!npc) return;
  const kept = (ctx.run.npcsKept ??= new Map());
  if (!here) {
    if (!kept.has(id)) kept.set(id, { npc, had: 'fromDay' in npc, value: npc.fromDay });
    npc.fromDay = NOT_THERE;
  } else if (kept.has(id)) putBack(kept, id);
}
function putBack(kept, id) {
  const { npc, had, value } = kept.get(id);
  if (had) npc.fromDay = value; else delete npc.fromDay;
  kept.delete(id);
}
/** Everyone hidden by a scene step comes back (end of the bonus, finished or left half-way). */
export function restoreNpcs(ctx) {
  const kept = ctx.run.npcsKept;
  for (const id of [...(kept?.keys() ?? [])]) putBack(kept, id);
}

export async function run(ctx, step) {
  const mapId = ctx.world.map.id;
  const props = (ctx.run.sceneProps ??= new Map());
  if (step.pet === 'hidden' || step.pet === 'shown') ctx.run.petHidden = step.pet === 'hidden';
  for (const sprite of step.remove ?? []) {
    props.get(sprite)?.remove();
    props.delete(sprite);
  }
  if (step.swap) {
    const from = props.get(step.swap.from);
    if (from) {
      const { at } = from.thing;
      from.remove();
      props.delete(step.swap.from);
      props.set(step.swap.to, place(ctx, mapId, at, step.swap.to));
    }
  }
  for (const { sprite, at } of step.add ?? []) {
    props.get(sprite)?.remove();
    props.set(sprite, place(ctx, mapId, at, sprite));
  }
  const hidden = new Set(ctx.run.hiddenNpcs ?? []);
  for (const id of step.hideNpcs ?? []) { hidden.add(id); setHere(ctx, id, false); }
  for (const id of step.showNpcs ?? []) { hidden.delete(id); setHere(ctx, id, true); }
  ctx.run.hiddenNpcs = [...hidden];
}
