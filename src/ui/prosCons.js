/**
 * The card the pet holds up (spec 4.4): the pet and the option's picture on the game screen. Its two
 * sides are the chooser's cards under the screen.
 */
import { el, copyCanvas } from './dom.js';
export function createProsCons(screen, { gfx }) {
  return function hold(option) {
    const box = el('div', { className: 'popup proscard' },
      el('div', { className: 'held' },
        copyCanvas(gfx.portrait('RONG'), 'px holder'),
        copyCanvas(gfx.picture(option.picture), 'px heldpic')));
    box.dataset.option = option.id;
    screen.append(box);
    return { close: () => box.remove() };
  };
}
