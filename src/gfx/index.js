// Graphics (contracts.js item 4). Returns canvases; never touches the DOM tree.
// Art lives in content/art/*.txt. Block ids: sprites by their id, `<tileset>/<ch>` for tiles,
// `portrait_<who or sprite id>` (48x48), `pic_<id>` (32x32), `<id>#1` for a second frame.
// The child's base grids are `kid_<pose>`, outfit overlays `<outfit art>_<pose>`.

import { parseArt, paint } from './pixels.js';
import {
  PALETTES, VIEWS, girlify, applyOverlay, guardColor, tokenColors,
} from './sprites/kids.js';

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

/** Cached and shared: draw it with drawImage, or copy it before putting it in the page. */
export function sprite(id, options = {}) {
  if (id === 'kid') {
    const { dir, frame, gender, colorHex, outfit } = options;
    return cached(`kid|${dir}|${frame}|${gender}|${colorHex}|${outfit}`, () => kid(options));
  }
  const key = framed(id, options.frame);
  return cached(key, () => still(key, TILE));
}

/** A new canvas each time, so it can be put straight into the page. */
export function portrait(id) { return still(`portrait_${id}`, 48); }

/** A new canvas each time, so it can be put straight into the page. */
export function picture(id) { return still(`pic_${id}`, 32); }
