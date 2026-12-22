// The child's sprite: base grid + girl changes (from the demo) + outfit overlay, then colours.

/** The fixed 3 + 3 palettes (DEC-KG-001). The two lists never share a colour. */
export const PALETTES = Object.freeze({
  boy: Object.freeze(['#2f7de1', '#3aa35b', '#e2463b']),
  girl: Object.freeze(['#f06aa6', '#9b5fd6', '#f5c02c']),
});
const HAIR = '#3a2418';
const PANTS = { boy: '#2b3a6a', girl: '#6a4a9a' };
const BOW = PALETTES.girl[0];

export const VIEWS = { d: 'front', u: 'back', l: 'side', r: 'side' };

const PIGTAILS_SIDE = [[2, 4], [2, 5], [2, 6], [2, 7], [1, 5], [1, 6]];
const PIGTAILS = [[2, 4], [2, 5], [2, 6], [1, 5], [1, 4], [13, 4], [13, 5], [13, 6], [14, 5], [14, 4]];
const BOW_PIXELS = [[11, 0], [13, 0], [11, 1], [12, 1], [13, 1]];

/** Pigtails, bow and skirt on a base grid. */
export function girlify(rows, side) {
  const grid = rows.map((row) => row.split(''));
  for (const [x, y] of side ? PIGTAILS_SIDE : PIGTAILS) grid[y][x] = 'H';
  for (const [x, y] of BOW_PIXELS) grid[y][x] = 'B';
  grid[13] = '...oPPPPPPPPo...'.split('');
  grid[14] = grid[14].map((ch) => (ch === 'P' ? 'k' : ch));
  return grid.map((row) => row.join(''));
}

/** Overlay characters: '.' keeps the pixel below, 'x' clears it, anything else replaces it. */
export function applyOverlay(rows, overlay) {
  return rows.map((row, y) =>
    [...row].map((ch, x) => {
      const top = overlay[y][x];
      if (top === '.') return ch;
      return top === 'x' ? '.' : top;
    }).join(''));
}

/**
 * The colour guard: a colour outside this gender's palette becomes the palette's first colour.
 * Returns { color, fallback }.
 */
export function guardColor(gender, colorHex) {
  const palette = PALETTES[gender];
  const wanted = String(colorHex ?? '').toLowerCase();
  return palette.includes(wanted)
    ? { color: wanted, fallback: false }
    : { color: palette[0], fallback: true };
}

/** Colours for the @tokens in art legends. */
export function tokenColors(gender, color) {
  return {
    '@hair': HAIR,
    '@shirt': color,
    '@pants': PANTS[gender],
    '@bow': gender === 'girl' ? BOW : 'none',
  };
}
