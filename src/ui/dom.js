/** Tiny DOM helpers. Text is only ever set through textContent. */
export function el(tag, { className, text, label, onClick, type } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (label) node.setAttribute('aria-label', label);
  if (tag === 'button') node.type = type ?? 'button';
  if (onClick) node.addEventListener('click', onClick);
  node.append(...children);
  return node;
}

/** gfx canvases are cached and shared, so the page always gets its own copy. */
export function copyCanvas(source, className = 'px') {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.className = className;
  canvas.getContext('2d').drawImage(source, 0, 0);
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function artCanvas(gfx, art, className) {
  if (art.kind === 'kid') return copyCanvas(gfx.sprite('kid', art.options), className);
  if (art.kind === 'picture') return copyCanvas(gfx.picture(art.id), className);
  if (art.kind === 'portrait') return copyCanvas(gfx.portrait(art.id), className);
  return copyCanvas(gfx.sprite(art.id), className);
}

/** A tap replaces whatever is being said, so quick taps never queue up audio. */
export function speakFromTap(voice, play) {
  voice.cancel();
  return play();
}

export const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
