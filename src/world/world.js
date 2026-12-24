/**
 * The walkable world: hero, step tween, follower, tap-to-walk and A. Pure (no DOM), so it is tested
 * without a browser. The engine asks for the next action; the child can only move while it waits.
 */
import { findPath } from './path.js';
import { DIRS, same, isAdjacent, dirToward } from './grid.js';
import { STEP_MS_RIDE } from '../engine/bikeIds.js';

export const STEP_MS = 170;
export { STEP_MS_RIDE };
const BUBBLE_MS = 900;

export function createWorld(maps, { pathFinder = findPath } = {}) {
  let waiter = null;
  const world = {
    maps, map: null, hero: { x: 0, y: 0, dir: 'd' }, move: null, follower: null,
    path: [], pending: null, objective: null, bubble: null,
    // The bike (contracts.js section 12). Riding fails closed: nothing starts it unless rideAllowed()
    // says yes (the bike is the child's and the gear is on) and the map says ride === true.
    riding: false, dad: null, bike: null, wantBike: false,
    rideAllowed: () => false,
    // True while Rồng Con sits in the bike basket (it is not behind the child then).
    petInBasket: () => false,
    onRide: () => {},

    get active() { return waiter !== null; },

    /** Every map then shows what belongs to that day. */
    setDay(day) {
      for (const map of Object.values(maps)) map.day = day;
    },

    enter(mapId, at, dir) {
      const map = maps[mapId];
      world.map = map;
      const [x, y] = at ?? map.start.at;
      world.hero = { x, y, dir: dir ?? map.start.dir };
      // On a new map the follower starts under the child and steps out on the first move.
      world.follower = { x, y, fx: x, fy: y, dir: world.hero.dir };
      world.riding = false;
      world.dad = null;
      world.wantBike = false;
      world.stop();
      world.move = null;
    },

    stop() { world.path = []; world.pending = null; },

    nextAction() {
      return new Promise((resolve) => { waiter = resolve; });
    },

    /**
     * Every action the engine hears about goes through here. A child on the bike gets off first (the
     * ONE place that decides it): the bike stays on this tile, and the action says `gotOff`.
     */
    emit(action) {
      if (!waiter) return false;
      const resolve = waiter;
      waiter = null;
      const gotOff = action.type !== 'bike' && world.getOff();
      world.stop();
      resolve(gotOff ? { ...action, gotOff: true } : action);
      return true;
    },

    /** Starts riding where the child stands. False (and nothing changes) unless every rule holds. */
    startRide() {
      if (world.riding || world.move) return false;
      if (world.map?.ride !== true || world.rideAllowed() !== true) return false;
      world.bike = null;
      world.riding = true;
      // Ba walks one tile behind the child: behind the pet, or right behind the child when the pet is in the basket.
      world.dad = world.petInBasket()
        ? { x: world.hero.x, y: world.hero.y, fx: world.hero.x, fy: world.hero.y, dir: world.hero.dir }
        : { ...world.follower, fx: world.follower.x, fy: world.follower.y };
      // At the start the pet may be under the child, and so Ba would be too: he steps back one tile (QA W12 L6).
      if (same([world.dad.x, world.dad.y], [world.hero.x, world.hero.y])) {
        const order = [world.hero.dir, ...Object.keys(DIRS).filter((d) => d !== world.hero.dir)];
        const back = order.map((d) => [world.hero.x - DIRS[d][0], world.hero.y - DIRS[d][1]])
          .find(([x, y]) => !world.map.isBlocked(x, y) && !world.map.exitAt([x, y]) && !world.map.objectAt([x, y]));
        if (back) world.dad = { x: back[0], y: back[1], fx: back[0], fy: back[1], dir: world.hero.dir };
      }
      world.onRide({ riding: true, bike: null });
      return true;
    },

    /** Gets off and parks the bike on the child's tile. */
    getOff() {
      if (!world.riding) return false;
      world.riding = false;
      world.dad = null;
      world.parkBike({ map: world.map.id, at: [world.hero.x, world.hero.y] });
      return true;
    },

    /** Where the bike stands when nobody rides it ({ map, at }, or null). */
    parkBike(bike) {
      world.bike = bike;
      world.onRide({ riding: world.riding, bike });
    },

    bikeAt: (tile) => !!world.bike && world.map?.id === world.bike.map && same(world.bike.at, tile),

    /** The bike button: told to whichever step is waiting, once the child has finished the step in the air. */
    requestBike() {
      if (!world.active) return false;
      if (world.move) {
        world.wantBike = true;
        return true;
      }
      return world.emit({ type: 'bike' });
    },

    /** Use whatever is at a tile: a door, an exit, a person or an object. */
    activate(tile) {
      const { map } = world;
      const object = map.objectAt(tile);
      if (object?.kind === 'door') {
        return world.emit({ type: 'exit', exit: map.doorExit(object), door: object });
      }
      const exit = map.exitAt(tile);
      if (exit) return world.emit({ type: 'exit', exit, door: null });
      const npc = map.npcAt(tile);
      if (npc) return world.emit({ type: 'talk', npc });
      if (object) return world.emit({ type: 'use', object });
      // The parked bike never blocks walking; it is only something to use.
      if (world.bikeAt(tile)) return world.emit({ type: 'use', object: { kind: 'bike', at: tile } });
      return false;
    },

    pressA() {
      if (!world.active || world.move) return false;
      const here = [world.hero.x, world.hero.y];
      const [dx, dy] = DIRS[world.hero.dir];
      const ahead = [here[0] + dx, here[1] + dy];
      if (world.activate(ahead)) return true;
      return world.activate(here);
    },

    /**
     * Where Ba walks to while the child steps from `from` to `next`. Normally where the pet was. But if that is the
     * child's new tile, or Ba would pass through the child on the way (the child turns back at a ride start or
     * onto the pet), Ba stays or steps aside to a free tile, so the two never share a tile (QA W12 N1).
     */
    dadTarget(behind, next, from) {
      const dad = world.dad;
      const here = [dad.x, dad.y];
      const apart = (to) => {
        for (let i = 0; i <= 20; i += 1) {
          const t = i / 20;
          const h = [from[0] + (next[0] - from[0]) * t, from[1] + (next[1] - from[1]) * t];
          const d = [here[0] + (to[0] - here[0]) * t, here[1] + (to[1] - here[1]) * t];
          if (Math.abs(h[0] - d[0]) < 0.5 && Math.abs(h[1] - d[1]) < 0.5) return false;
        }
        return true;
      };
      const nominal = [behind.x, behind.y];
      const free = ([x, y]) => !world.map.isBlocked(x, y) && !world.map.exitAt([x, y]) && !world.map.objectAt([x, y]);
      const near = [here, ...Object.values(DIRS).map(([dx, dy]) => [here[0] + dx, here[1] + dy])]
        .filter((c) => free(c) && apart(c))
        .sort((p, q) => Math.abs(p[0] - nominal[0]) + Math.abs(p[1] - nominal[1]) - Math.abs(q[0] - nominal[0]) - Math.abs(q[1] - nominal[1]));
      if (apart(nominal)) return nominal;
      return near[0] ?? nominal;
    },

    step(dir) {
      const { map, hero } = world;
      hero.dir = dir;
      const next = [hero.x + DIRS[dir][0], hero.y + DIRS[dir][1]];
      if (map.exitAt(next) || map.objectAt(next)?.kind === 'door') return world.activate(next);
      if (map.isBlocked(next[0], next[1])) return false;
      if (world.riding) {
        const behind = world.petInBasket() ? hero : world.follower;
        const to = world.dadTarget(behind, next, [hero.x, hero.y]);
        world.dad = { x: to[0], y: to[1], fx: world.dad.x, fy: world.dad.y, dir };
      }
      world.follower = { x: hero.x, y: hero.y, fx: world.follower.x, fy: world.follower.y, dir };
      world.move = { fx: hero.x, fy: hero.y, t: 0 };
      hero.x = next[0];
      hero.y = next[1];
      return true;
    },

    /** Tap-to-walk. A new tap replaces the old path; no way there shows a "?" bubble. */
    tap(tile, now = 0) {
      if (!world.active) return;
      const { map, hero } = world;
      world.stop();
      if (!map.inside(tile[0], tile[1])) return;
      const thing = map.thingAt(tile) ?? (world.bikeAt(tile) ? tile : null);
      const from = [hero.x, hero.y];
      if (!map.thingAt(tile) && thing && same(from, tile) && !world.move) {
        world.activate(tile);
        return;
      }
      const grid = { width: map.width, height: map.height, isBlocked: map.isBlocked };
      const path = pathFinder(grid, from, tile, { stopAdjacent: !!thing });
      if (path === null) {
        world.bubble = { text: '?', until: now + BUBBLE_MS };
        return;
      }
      world.path = path;
      world.pending = thing ? tile : null;
      if (!path.length && !world.move) world.arriveAtPending();
    },

    arriveAtPending() {
      const tile = world.pending;
      if (!tile) return;
      world.pending = null;
      const here = [world.hero.x, world.hero.y];
      if (!same(here, tile)) world.hero.dir = dirToward(here, tile);
      if (same(here, tile) || isAdjacent(here, tile)) world.activate(tile);
    },

    /** One frame. `held` is the D-pad direction, or null. */
    update(dt, held, now = 0) {
      if (world.bubble && now >= world.bubble.until) world.bubble = null;
      if (world.move) {
        world.move.t += dt / (world.riding ? STEP_MS_RIDE : STEP_MS);
        if (world.move.t < 1) return;
        world.move = null;
        world.afterStep();
        if (world.move) return;
        if (world.wantBike) {
          world.wantBike = false;
          world.emit({ type: 'bike' });
        }
      }
      if (!world.active) return;
      if (held) {
        world.stop();
        world.step(held);
      } else if (world.path.length) {
        const next = world.path.shift();
        const stepped = world.step(dirToward([world.hero.x, world.hero.y], next));
        if (!stepped) world.stop();
      } else if (world.pending) {
        world.arriveAtPending();
      }
    },

    /** A hiding spot reacts when the child walks onto it or next to it. */
    afterStep() {
      const here = [world.hero.x, world.hero.y];
      const spot = world.map.objects.find((o) => o.kind === 'hideSpot' && world.map.shown(o)
        && (same(o.at, here) || isAdjacent(o.at, here)));
      // Not while walking up to something else: a sign beside the spot must still get its A.
      if (world.path.length || world.pending) return;
      if (spot) world.emit({ type: 'reach', object: spot });
      // A step that only needs the child to get there (a talk) hears about it the same way.
      else if (world.objective?.reach && world.objective.map === world.map.id && isAdjacent(world.objective.at, here)) {
        world.emit({ type: 'reach', object: { at: world.objective.at } });
      }
    },

    /** Hero and follower positions in tiles, part-way through a step. */
    positions() {
      const t = world.move ? Math.min(world.move.t, 1) : 1;
      const mix = (from, to) => (world.move ? from + (to - from) * t : to);
      const { hero, move, follower, dad } = world;
      return {
        hero: [mix(move?.fx, hero.x), mix(move?.fy, hero.y)],
        follower: [mix(follower.fx, follower.x), mix(follower.fy, follower.y)],
        dad: dad ? [mix(dad.fx, dad.x), mix(dad.fy, dad.y)] : null,
      };
    },
  };
  return world;
}
