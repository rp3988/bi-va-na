/** The reply: empty places for the words, and muddled tiles to tap into them. */
import { el, wait } from './dom.js';
import { createChooser } from './chooser.js';

export function createReply(root, deps) {
  return function open({ tiles, length }) {
    const places = Array.from({ length }, () => el('span', { className: 'place' }));
    const sheet = el('div', { className: 'sheetpaper' }, ...places);
    root.replaceChildren(sheet);
    const chooser = createChooser(root, tiles.map((t) => ({ id: t.id, label: t.text })), deps);
    chooser.row.classList.add('tiles');
    root.hidden = false;
    return {
      next: chooser.next,
      wobble: chooser.wobble,
      glow: chooser.glow,
      close() {},
      place(id, index) {
        places[index].textContent = tiles.find((t) => t.id === id).text;
        const button = chooser.row.querySelector(`[data-id="${id}"]`);
        button.disabled = true;
        button.classList.remove('glow');
        button.classList.add('used');
      },
      async send() {
        sheet.classList.add('flyaway');
        await wait(900);
        root.hidden = true;
        root.replaceChildren();
      },
    };
  };
}
