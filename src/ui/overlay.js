/** A full-frame sheet over the game (book, letter box, parent corner) with one big close button. */
import { el } from './dom.js';

export function createOverlay(root, onClose) {
  const body = el('div', { className: 'overbody' });
  const close = el('button', { className: 'overclose', text: '\u2715', label: 'Đóng', onClick: () => api.close() });
  const api = {
    body,
    get open() { return !root.hidden; },
    show() {
      root.replaceChildren(close, body);
      root.hidden = false;
      close.focus({ preventScroll: true });
    },
    close() {
      if (root.hidden) return;
      root.hidden = true;
      root.replaceChildren();
      body.replaceChildren();
      onClose();
    },
  };
  return api;
}
