/**
 * The screen's accent colours follow the playing child: never one child's colours on the other's
 * screen. CSS does it from data-child; the canvas pointers are recoloured here.
 */
export const ACCENT = { boy: '#2f7de1', girl: '#f06aa6', none: '#ff8a3d' };
export const accentFor = (gender) => ACCENT[gender] ?? ACCENT.none;

export function applyTheme(root, gender) {
  if (gender === 'boy' || gender === 'girl') root.dataset.child = gender;
  else delete root.dataset.child;
}

/** The pointer sprites and the colour of theirs that is an accent. */
const POINTERS = { fx_arrow: '#ffd23f', fx_bang: '#e2463b' };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Replaces every visible pixel of one colour, in place. `data` is RGBA bytes. */
export function swapColour(data, from, to) {
  const [r, g, b] = rgb(from);
  const next = rgb(to);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === r && data[i + 1] === g && data[i + 2] === b && data[i + 3]) [data[i], data[i + 1], data[i + 2]] = next;
  }
}

/** gfx with the pointers in the child's accent; everything else is drawn as designed. */
export function themedGfx(gfx, getGender) {
  const made = new Map();
  function recoloured(id, gender) {
    const key = `${id} ${gender}`;
    if (!made.has(key)) {
      const source = gfx.sprite(id);
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const context = canvas.getContext('2d');
      context.drawImage(source, 0, 0);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      swapColour(image.data, POINTERS[id], accentFor(gender));
      context.putImageData(image, 0, 0);
      made.set(key, canvas);
    }
    return made.get(key);
  }
  return { ...gfx, sprite: (id, options) => (POINTERS[id] ? recoloured(id, getGender()) : gfx.sprite(id, options)) };
}
