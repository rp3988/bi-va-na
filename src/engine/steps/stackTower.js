/**
 * A stone tower (spec 4.7): tap the stones in the order to stack them. The free try never fails: with
 * the big one at the bottom it stands, otherwise it falls softly, and ctx.run.outcome says which. What
 * follows a fall is written in the day file as setbacks. `mode: 'guided'` is their retry: only the next
 * right stone is taken, and it glows. `actor: 'pet'` shows the pet stacking while the child picks.
 * Art: sprites stone_big, stone_mid, stone_small and fx_glow.
 */
import { LINE } from '../lineIds.js';
import { muddle } from '../shuffle.js';
import { freeTiles, place, takePet, useOneOf } from './props.js';

const SIZES = ['big', 'mid', 'small'];
const HEIGHTS = [0, 0.6, 1.1];
const WOBBLE_MS = 120;

export const LINES = { how: 'tw_how', stand: 'tw_stand' };

/** The child's tower and the pet's are kept apart, so one can stay while the other is built. */
const kindOf = (actor) => (actor === 'pet' ? 'petTower' : 'tower');

function clearTower(ctx, mapId, kind) {
  const { objects } = ctx.world.maps[mapId];
  for (let i = objects.length - 1; i >= 0; i -= 1) if (objects[i].kind === kind) objects.splice(i, 1);
}

const stack = (ctx, mapId, [x, y], size, level, kind) => place(ctx, mapId, [x, y - HEIGHTS[level]], `stone_${size}`, kind);

/** Sways, then the stones come to rest side by side. Soft: no sound. */
async function topple(ctx, stones, [x, y]) {
  for (const lean of [0.15, -0.15, 0.3]) {
    stones.forEach((s, level) => { s.thing.at = [x + lean * level, y - HEIGHTS[level]]; });
    await ctx.sleep(WOBBLE_MS);
  }
  stones.forEach((s, level) => { s.thing.at = [x + [-0.9, 0.05, 0.95][level], y + 0.15]; });
}

/** The child picks each stone for the tower. Returns { sizes (in the order used), stones, base }. */
async function build(ctx, mapId, count, guided, actor = 'kid') {
  const kind = kindOf(actor);
  clearTower(ctx, mapId, kind);
  const [base, beside, ...tiles] = freeTiles(ctx, count + 2);
  const loose = muddle(SIZES.slice(0, count), ctx.rng)
    .map((size, i) => ({ size, ...place(ctx, mapId, tiles[i], `stone_${size}`, 'stone') }));
  const pet = actor === 'pet' ? takePet(ctx) : null;
  const helper = pet?.sprite ? place(ctx, mapId, beside, pet.sprite, 'helper') : null;
  const sizes = [];
  const stones = [];
  let misses = 0;
  let glow = null;
  while (loose.length) {
    const wanted = guided ? loose.find((s) => s.size === SIZES[sizes.length]) : loose[0];
    if (guided) {
      glow?.remove();
      // Drawn just above the stone's tile so that it does not take the stone's place.
      glow = place(ctx, mapId, [wanted.thing.at[0], wanted.thing.at[1] - 0.01], 'fx_glow', 'glow');
    }
    const picked = await useOneOf(ctx, mapId, [wanted, ...loose.filter((s) => s !== wanted)]);
    if (guided && picked !== wanted) {
      misses += 1;
      if (misses === 3) ctx.countStuck();
      await ctx.say(LINE.retry[0]);
      continue;
    }
    loose.splice(loose.indexOf(picked), 1);
    picked.remove();
    stones.push(stack(ctx, mapId, base, picked.size, sizes.length, kind));
    sizes.push(picked.size);
    if (helper) {
      helper.thing.at = [beside[0], beside[1] - 0.4];
      await ctx.sleep(WOBBLE_MS);
      helper.thing.at = beside;
    }
  }
  glow?.remove();
  helper?.remove();
  pet?.back();
  return { sizes, stones, base };
}

/** The pet's own first try, smallest stone first: it topples. */
export async function showPetTry(ctx, count = SIZES.length) {
  const mapId = ctx.world.map.id;
  clearTower(ctx, mapId, kindOf('pet'));
  const [base] = freeTiles(ctx, 1);
  const stones = SIZES.slice(0, count).reverse().map((size, level) => stack(ctx, mapId, base, size, level, kindOf('pet')));
  await ctx.sleep(WOBBLE_MS * 4);
  await topple(ctx, stones, base);
}

export async function run(ctx, step) {
  const mapId = ctx.world.map.id;
  const count = Math.max(2, Math.min(SIZES.length, step.stones ?? SIZES.length));
  if (step.mode === 'guided') {
    await build(ctx, mapId, count, true, step.actor);
    return;
  }
  await ctx.say(LINES.how);
  const tower = await build(ctx, mapId, count, false);
  ctx.run.outcome = tower.sizes[0] === SIZES[0] ? 'stood' : 'fell';
  if (ctx.run.outcome === 'stood') {
    await ctx.say(LINES.stand);
    await ctx.say(ctx.praise());
  } else {
    await topple(ctx, tower.stones, tower.base);
  }
}
