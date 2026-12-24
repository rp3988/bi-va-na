/** Draws one frame of the world on the 160x144 canvas. All art comes from gfx. */
import { cameraFor, VIEW_W, VIEW_H, TILE } from './camera.js';
import { arrowPlacement } from './arrow.js';
import { exitToward } from './grid.js';
import { CHILD_COLOURED } from '../engine/bikeIds.js';

/** Over each way out: closed if it opens on a later day, else its clothes gate (shut or open). */
export function gateMarks(map, passes, isOpen = () => true) {
  return map.exits.flatMap((exit) => {
    if (!isOpen(exit)) return [{ id: 'gate_closed', at: exit.at }];
    if (!exit.gate) return [];
    return [{ id: passes(exit.gate.needs) ? 'gate_open' : `gate_${exit.gate.needs}`, at: exit.at }];
  });
}

/** The objective tile on the current map: the target itself, or the way out toward it. */
export function arrowTarget(world) {
  const objective = world.objective;
  if (!objective || !world.map) return null;
  if (objective.map === world.map.id) return objective.at;
  return exitToward(world.maps, world.map.id, objective.map)?.at ?? null;
}

/**
 * scene: { kid: (dir, frame) => canvas, pet: id|null, marks: [{id, at}], rain: boolean, hiddenNpcs?: string[],
 *   look?: { gender, colorHex }, ride?: { child: (dir, frame) => canvas, dad: (dir, frame) => canvas } }
 * (marks are extra sprites: gates, the friend met, the "!" bubble). `look` colours the bike things
 * (contracts.js section 12); with `ride` and world.riding the child is drawn on the bike and Ba walks behind.
 * Returns the camera, which tap-to-walk needs.
 */
export function drawWorld(context, world, gfx, scene, now) {
  const { map } = world;
  const positions = world.positions();
  const [hx, hy] = positions.hero.map((v) => v * TILE);
  const camera = cameraFor(map.width, map.height, hx, hy);
  const put = (image, x, y) => context.drawImage(image, Math.round(x - camera.x), Math.round(y - camera.y));
  const visible = (x, y) => x - camera.x > -TILE && x - camera.x < VIEW_W
    && y - camera.y > -TILE && y - camera.y < VIEW_H;

  const spriteOf = (id) => (scene.look && CHILD_COLOURED.includes(id) ? gfx.sprite(id, scene.look) : gfx.sprite(id));

  context.imageSmoothingEnabled = false;
  context.fillStyle = '#20182a';
  context.fillRect(0, 0, VIEW_W, VIEW_H);
  const water = Math.floor(now / 500) % 2;
  map.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (visible(x * TILE, y * TILE)) put(gfx.tile(map.tileset, ch, water), x * TILE, y * TILE);
  }));

  // An NPC a scene step hid (Má and Ba at night in a bonus day) is not drawn; the others are.
  const hidden = scene.hiddenNpcs ?? [];
  const npcs = map.npcs.filter((npc) => map.shown(npc) && !hidden.includes(npc.id));
  for (const thing of [...map.objects.filter(map.shown), ...npcs, ...scene.marks]) {
    const id = thing.sprite ?? thing.id;
    if (thing.sprite || scene.marks.includes(thing)) put(spriteOf(id), thing.at[0] * TILE, thing.at[1] * TILE);
  }
  if (world.bike?.map === map.id && !world.riding) {
    put(spriteOf('bike_parked'), world.bike.at[0] * TILE, world.bike.at[1] * TILE);
  }

  // The way to today's place blinks.
  if (scene.pulse && Math.floor(now / 400) % 2) {
    context.strokeStyle = scene.accent;
    context.lineWidth = 2;
    context.strokeRect(scene.pulse[0] * TILE - camera.x + 1, scene.pulse[1] * TILE - camera.y + 1, TILE - 2, TILE - 2);
  }

  if (scene.pet) {
    const [fx, fy] = positions.follower.map((v) => v * TILE);
    put(gfx.sprite(scene.pet), fx, fy);
  }

  const frame = world.move && world.move.t < 0.5 ? 1 : 0;
  if (world.riding && positions.dad && scene.ride) {
    const [dx, dy] = positions.dad.map((v) => v * TILE);
    put(scene.ride.dad(world.dad.dir, frame), dx, dy);
  }
  put((world.riding && scene.ride ? scene.ride.child : scene.kid)(world.hero.dir, frame), hx, hy - 2);

  if (scene.rain) {
    const drop = gfx.sprite('fx_rain');
    const shift = Math.floor(now / 60) % TILE;
    for (let x = 0; x < VIEW_W; x += 32) {
      for (let y = -TILE; y < VIEW_H; y += 32) context.drawImage(drop, x + ((y / 32) & 1) * 16, y + shift * 2);
    }
  }

  if (world.bubble) {
    context.fillStyle = '#fff8e8';
    context.fillRect(Math.round(hx - camera.x) + 2, Math.round(hy - camera.y) - 16, 12, 13);
    context.fillStyle = '#20182a';
    context.font = 'bold 11px monospace';
    context.fillText(world.bubble.text, Math.round(hx - camera.x) + 5, Math.round(hy - camera.y) - 6);
  }

  const target = world.active ? arrowTarget(world) : null;
  if (target) {
    const arrow = arrowPlacement(target, camera, now);
    context.save();
    context.translate(Math.round(arrow.x), Math.round(arrow.y));
    context.rotate(arrow.angle);
    context.drawImage(gfx.sprite('fx_arrow'), -TILE / 2, -TILE / 2);
    context.restore();
  }
  return camera;
}
