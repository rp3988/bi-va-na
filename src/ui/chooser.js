/**
 * A row of big picture cards the engine can await: next() resolves with the tapped card's id,
 * wobble() and glow() give feedback. Taps made while nothing is waiting are ignored.
 */
import { el, artCanvas, copyCanvas } from './dom.js';
import { uiNode } from './words.js';
import { coinArt } from './coinHud.js';
import { LINE } from '../engine/lineIds.js';

/** The empty outline of a head cover: the card for a word that wears no mark. */
const NO_MARK = { kind: 'picture', id: 'no_mark' };

export function createChooser(container, cards, { gfx, lines, getLangMode, fly }) {
  let waiting = null;
  const buttons = new Map();
  // A card set may carry a look of its own (`variant`); `step` names the step for tests.
  const variant = cards[0]?.variant ?? '';
  container.dataset.variant = variant.split(' ')[0];
  container.dataset.step = cards[0]?.step ?? '';
  const row = el('div', { className: variant ? `cards ${variant}` : cards.length > 3 && cards[0].mark ? 'cards many' : 'cards' });
  for (const card of cards) {
    const noMark = card.lineId === LINE.noHatLabel;
    const both = card.both || noMark;
    const art = card.art ?? (noMark ? NO_MARK : null);
    const line = card.lineId ? lines[card.lineId] : null;
    const caption = card.label ?? (line ? (getLangMode() === 'en' ? line.en ?? line.vi : line.vi) : '');
    const button = el('button', {
      className: noMark ? 'card nomark' : 'card',
      // With both languages written on the card, its own words are its name and follow the language.
      label: both ? undefined : card.alt ?? (caption || card.id),
      onClick: () => {
        const resolve = waiting;
        if (!resolve) return;
        waiting = null;
        if (card.fly) fly?.(button, card.fly);
        resolve(card.id);
      },
    });
    button.dataset.id = card.id;
    Object.assign(button.dataset, card.data);
    if (art) button.append(card.trim ? copyCanvas(coinArt(gfx, art.id), 'px cardart') : artCanvas(gfx, art, 'px cardart'));
    if (card.swatch) {
      const swatch = el('span', { className: 'swatch' });
      swatch.style.background = card.swatch;
      button.append(swatch);
    }
    if (caption && both) {
      button.append(uiNode('span', lines, card.lineId, getLangMode(), { className: 'caption' }));
    } else if (caption) {
      const span = el('span', { className: card.mark ? 'caption mark' : 'caption', text: caption });
      if (card.lineId) span.dataset.line = card.lineId;
      button.append(span);
    }
    if (card.coins?.art) {
      const price = el('span', { className: 'price' });
      for (let i = 0; i < card.coins.count; i += 1) price.append(copyCanvas(coinArt(gfx, card.coins.art.id), 'px'));
      price.dataset.price = String(card.coins.count);
      button.append(price);
    }
    buttons.set(card.id, button);
    row.append(button);
  }
  container.append(row);

  return {
    row,
    next: () => new Promise((resolve) => { waiting = resolve; }),
    wobble(id) {
      const button = buttons.get(id);
      if (!button) return;
      button.classList.remove('wobble');
      void button.offsetWidth; // restart the animation
      button.classList.add('wobble');
    },
    /** `big` is the stuck glow (3 ignored taps): the same glow, wider and a little bigger. */
    glow(id, { big = false } = {}) {
      const button = buttons.get(id);
      if (!button) return;
      button.classList.add('glow');
      if (big) button.classList.add('big');
    },
    /** The card has been used up (a coin put away): it keeps its place but is gone. */
    take(id) {
      const button = buttons.get(id);
      if (!button) return;
      button.classList.remove('glow');
      button.classList.add('used');
      button.disabled = true;
    },
    /** The card has been seen; it can be tapped again. */
    mark(id) {
      const button = buttons.get(id);
      if (!button) return;
      button.classList.remove('glow');
      button.classList.add('done');
      button.dataset.done = 'yes';
    },
  };
}
