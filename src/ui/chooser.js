/**
 * A row of big picture cards the engine can await: next() resolves with the tapped card's id,
 * wobble() and glow() give feedback. Taps made while nothing is waiting are ignored.
 */
import { el, artCanvas } from './dom.js';

export function createChooser(container, cards, { gfx, lines, getLangMode }) {
  let waiting = null;
  const buttons = new Map();
  const row = el('div', { className: cards.length > 3 && cards[0].mark ? 'cards many' : 'cards' });
  for (const card of cards) {
    const line = card.lineId ? lines[card.lineId] : null;
    const caption = card.label ?? (line ? (getLangMode() === 'en' ? line.en ?? line.vi : line.vi) : '');
    const button = el('button', {
      className: 'card',
      label: card.alt ?? (caption || card.id),
      onClick: () => {
        const resolve = waiting;
        waiting = null;
        resolve?.(card.id);
      },
    });
    button.dataset.id = card.id;
    if (card.art) button.append(artCanvas(gfx, card.art, 'px cardart'));
    if (card.swatch) {
      const swatch = el('span', { className: 'swatch' });
      swatch.style.background = card.swatch;
      button.append(swatch);
    }
    if (caption) {
      const span = el('span', { className: card.mark ? 'caption mark' : 'caption', text: caption });
      if (card.lineId) span.dataset.line = card.lineId;
      button.append(span);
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
    glow(id) {
      buttons.get(id)?.classList.add('glow');
    },
  };
}
