// Graphics (contracts.js item 4). Returns canvases; never touches the DOM tree.
// Art lives in content/art/*.txt. Block ids: sprites by their id, `<tileset>/<ch>` for tiles,
// `portrait_<who or sprite id>` (48x48), `pic_<id>` (32x32), `<id>#1` for a second frame.
// The child's base grids are `kid_<pose>`, outfit overlays `<outfit art>_<pose>`.

import { parseArt, paint } from './pixels.js';
import {
  PALETTES, VIEWS, girlify, applyOverlay, guardColor, tokenColors,
} from './sprites/kids.js';
import { BIKE_ART, CHILD_COLOURED } from '../engine/bikeIds.js';

export const TILE = 16;

const MAGENTA = '#ff00ff';
let art = new Map();
const cache = new Map();

async function read(url) {
  // Same-origin files of the app only; the service worker answers these offline.
  const response = await fetch(url);
  if (!response.ok) throw new Error(`art file not found: ${url}`);
  return response.text();
}

export async function loadArt(baseUrl) {
  const folder = `${baseUrl}content/art/`;
  const { files } = JSON.parse(await read(`${folder}index.json`));
  const texts = await Promise.all(files.map((file) => read(folder + file)));
  const blocks = new Map();
  texts.forEach((text, i) => {
    for (const block of parseArt(text, files[i])) {
      if (blocks.has(block.id)) throw new Error(`${files[i]}: duplicate art id ${block.id}`);
      blocks.set(block.id, block);
    }
  });
  art = blocks;
  cache.clear();
}

/** Every loaded block id (used by the dev gallery and tests). */
export function artIds() { return [...art.keys()]; }

function placeholder(id, size) {
  console.warn(`gfx: unknown art id '${id}'`);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = MAGENTA;
  context.fillRect(0, 0, size, size);
  canvas.dataset.debug = 'missing';
  return canvas;
}

function still(key, size) {
  const block = art.get(key);
  if (!block) return placeholder(key, size);
  // Outside the child's sprite only wardrobe previews use @tokens; their id ends in the gender.
  const gender = key.endsWith('_girl') ? 'girl' : 'boy';
  const tokens = tokenColors(gender, PALETTES[gender][0]);
  return paint(block.rows, (ch) => tokens[block.legend[ch]] ?? block.legend[ch]);
}

function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

const framed = (id, frame) => (frame && art.has(`${id}#${frame}`) ? `${id}#${frame}` : id);

export function tile(tilesetId, ch, frame = 0) {
  const key = framed(`${tilesetId}/${ch}`, frame);
  return cached(key, () => still(key, TILE));
}

/** The child: base grid, then girl changes, then the outfit overlay, then colours. */
function kid({ dir = 'd', frame = 0, gender, colorHex, outfit = null } = {}) {
  if (!PALETTES[gender] || !VIEWS[dir]) return placeholder(`kid ${gender} ${dir}`, TILE);
  const view = VIEWS[dir];
  const pose = `${view}${frame ? 1 : 0}`;
  const base = art.get(`kid_${pose}`);
  if (!base) return placeholder(`kid_${pose}`, TILE);
  const { color, fallback } = guardColor(gender, colorHex);
  let rows = gender === 'girl' ? girlify(base.rows, view === 'side') : base.rows;
  let legend = base.legend;
  let debug = fallback ? 'palette-fallback' : null;
  if (outfit) {
    // An outfit of the other gender is never drawn (DEC-KG-001).
    const overlay = outfit.endsWith(`_${gender}`) && art.get(`${outfit}_${pose}`);
    if (overlay) {
      rows = applyOverlay(rows, overlay.rows);
      legend = { ...legend, ...overlay.legend };
    } else {
      console.warn(`gfx: outfit '${outfit}' is not available for ${gender}`);
      debug ??= 'outfit-fallback';
    }
  }
  const tokens = tokenColors(gender, color);
  // girlify adds B, H and P even when the base legend has no such letter.
  const full = { '.': 'none', H: '@hair', P: '@pants', B: '@bow', ...legend };
  const canvas = paint(rows, (ch) => tokens[full[ch]] ?? full[ch], dir === 'l');
  if (debug) canvas.dataset.debug = debug;
  return canvas;
}

const PIGTAILS_SIDE = [[2, 4], [2, 5], [2, 6], [2, 7], [1, 5], [1, 6]];
const PIGTAILS = [[2, 4], [2, 5], [2, 6], [1, 5], [1, 4], [13, 4], [13, 5], [13, 6], [14, 5], [14, 4]];
const BOW_PIXELS = [[11, 0], [13, 0], [11, 1], [12, 1], [13, 1]];

/**
 * Na on the bike: pigtails and bow only. The kid's girlify also redraws rows 13 and 14 as a skirt,
 * which would wipe the bike, so the riding frames never use it.
 */
export function girlifyRide(rows, side) {
  const grid = rows.map((row) => row.split(''));
  for (const [x, y] of side ? PIGTAILS_SIDE : PIGTAILS) grid[y][x] = 'H';
  for (const [x, y] of BOW_PIXELS) grid[y][x] = 'B';
  return grid.map((row) => row.join(''));
}

/**
 * Bike art drawn in the child's guarded colour (contracts.js section 12): the `@shirt` token is the
 * playing child's colour, a colour of the other gender falls back to the child's first colour. The
 * riding child (ride_*) also gets the girl's pigtails and bow, like the kid.
 */
function childArt(key, { gender, colorHex } = {}, mirror = false) {
  const [width, height] = BIKE_ART[key] ?? [TILE, TILE];
  const block = art.get(key);
  if (!PALETTES[gender] || !block) return placeholder(key, Math.max(width, height));
  const { color, fallback } = guardColor(gender, colorHex);
  const rider = key.startsWith('ride_');
  const rows = gender === 'girl' && rider ? girlifyRide(block.rows, key.includes('_side')) : block.rows;
  const tokens = tokenColors(gender, color);
  const legend = { '.': 'none', H: '@hair', P: '@pants', B: '@bow', ...block.legend };
  const canvas = paint(rows, (ch) => tokens[legend[ch]] ?? legend[ch], mirror);
  if (fallback) canvas.dataset.debug = 'palette-fallback';
  return canvas;
}

/** Cached and shared: draw it with drawImage, or copy it before putting it in the page. */
export function sprite(id, options = {}) {
  if (id === 'kid') {
    const { dir, frame, gender, colorHex, outfit } = options;
    return cached(`kid|${dir}|${frame}|${gender}|${colorHex}|${outfit}`, () => kid(options));
  }
  // The riding child by direction, like the kid: sprite('ride' | 'ride_pet', { dir, frame, gender, colorHex }).
  if (id === 'ride' || id === 'ride_pet') {
    const { dir = 'd', frame = 0, gender, colorHex } = options;
    const view = VIEWS[dir] ?? 'front';
    return cached(`${id}|${dir}|${frame}|${gender}|${colorHex}`,
      () => childArt(`${id}_${view}${frame ? 1 : 0}`, options, dir === 'l'));
  }
  // Ba walking, by direction: fixed boy colours, no child tokens.
  if (id === 'dad') {
    const { dir = 'd', frame = 0 } = options;
    return cached(`dad|${dir}|${frame}`, () => {
      const key = `dad_${VIEWS[dir] ?? 'front'}${frame ? 1 : 0}`;
      const block = art.get(key);
      if (!block) return placeholder(key, TILE);
      return paint(block.rows, (ch) => block.legend[ch], dir === 'l');
    });
  }
  // Without a child (the art gallery, tests) these draw like any still, in the boy's first colour.
  if (options.gender && CHILD_COLOURED.includes(id)) {
    return cached(`${id}|${options.gender}|${options.colorHex}`, () => childArt(id, options));
  }
  const key = framed(id, options.frame);
  return cached(key, () => still(key, TILE));
}

/** A new canvas each time, so it can be put straight into the page. */
export function portrait(id) { return still(`portrait_${id}`, 48); }

/** A new canvas each time, so it can be put straight into the page. */
export function picture(id) { return still(`pic_${id}`, 32); }
