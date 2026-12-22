/** Menus (outfit, colour, friend): up to 3 big cards in the sheet under the screen. */
import { createChooser } from './chooser.js';

export function createMenu(root, deps) {
  return function openMenu({ cards }) {
    root.replaceChildren();
    const chooser = createChooser(root, cards, deps);
    root.hidden = false;
    root.querySelector('button')?.focus({ preventScroll: true });
    return {
      ...chooser,
      close() {
        root.hidden = true;
        root.replaceChildren();
      },
    };
  };
}
