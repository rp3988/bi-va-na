/**
 * Meeting a friend (spec 3.4, our own layout): a sheet slides up with the friend's big portrait in
 * the middle, the child beside it (both facing the player), and the picture cards in a row below.
 */
import { el, copyCanvas, speakFromTap } from './dom.js';
import { createChooser } from './chooser.js';
import { uiNode } from './words.js';

export function createEncounter(root, deps) {
  const { gfx } = deps;
  let current = null;
  const open = function open({ friend, kid }) {
    const stage = el('div', { className: 'stage' },
      copyCanvas(gfx.sprite('kid', { ...kid, dir: 'd', frame: 0 }), 'px kidpic'),
      copyCanvas(gfx.portrait(friend), 'px friendpic'),
      el('span', { className: 'spacer' }));
    const bar = el('div', { className: 'quizbar' });
    const holder = el('div');
    root.replaceChildren(stage, bar, holder);
    root.hidden = false;
    return {
      cards(cards, hear) {
        holder.replaceChildren();
        bar.replaceChildren();
        current = hear;
        if (hear) {
          bar.append(uiNode('button', deps.lines, 'ui_btn_hear', deps.getLangMode(), {
            className: 'hear', icon: '\u21BB ', onClick: () => speakFromTap(deps.voice, hear),
          }));
        }
        const chooser = createChooser(holder, cards, deps);
        return {
          ...chooser,
          close() {
            current = null;
            holder.replaceChildren();
            bar.replaceChildren();
          },
        };
      },
      /** The looking quiz: the word itself, with its mark, instead of the voice. */
      prompt(text) {
        bar.replaceChildren(el('span', { className: 'bigword', text }));
      },
      close() {
        current = null;
        root.hidden = true;
        root.replaceChildren();
      },
    };
  };
  /** In a listening round the word is said again (by the Vietnamese voice). */
  open.respeak = () => {
    if (!current) return false;
    current();
    return true;
  };
  return open;
}
