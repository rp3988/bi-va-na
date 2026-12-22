/** Small moments over the screen: the egg, the sticker, the open gate, the pet eating a word. */
import { el, copyCanvas, wait } from './dom.js';

export function createPopups(screen, { gfx, words }) {
  function popup(first, className = 'popup') {
    const box = el('div', { className });
    box.append(copyCanvas(first, 'px bigpic'));
    screen.append(box);
    return box;
  }

  return {
    showSprite(id) {
      const box = popup(gfx.sprite(id));
      return {
        change: (next) => box.replaceChildren(copyCanvas(gfx.sprite(next), 'px bigpic pop')),
        close: () => box.remove(),
      };
    },
    showPicture(id) {
      const box = popup(gfx.picture(id), 'popup sticker');
      return { close: () => box.remove() };
    },
    async opened() {
      const box = el('div', { className: 'popup opened', label: 'Mở cửa rồi' },
        el('span', { className: 'tick', text: '\u2713' }));
      screen.append(box);
      await wait(600);
      box.remove();
    },
    async feedPet({ word, sprite }) {
      const box = popup(gfx.sprite(sprite));
      box.append(el('span', { className: 'flyword', text: words[word].text }));
      await wait(1100);
      box.remove();
    },
  };
}
