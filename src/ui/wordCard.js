/** Teaching words are always shown big (Baloo 2) with their picture (spec 3.1, 7.3). */
import { el, copyCanvas, speakFromTap } from './dom.js';

/** The tone marks as shown on a part word's card. */
const TONE_MARKS = { sac: '\u0301', huyen: '\u0300', hoi: '\u0309', nga: '\u0303', nang: '\u0323' };

export function createWordCard(root, { gfx, words, voice, speakLine }) {
  let done = null;
  let shown = null;

  /** `pictureOf` names the word whose picture goes on the card, when it is not the one written. */
  function render(wordId, pictureOf = wordId) {
    shown = wordId;
    const word = words[wordId];
    const { picture } = words[pictureOf];
    const card = el('button', { className: 'word', label: word.text, onClick: () => speakFromTap(voice, () => voice.speakWord(wordId)) },
      el('span', { className: 'bigword', text: word.text }));
    if (picture) card.append(copyCanvas(gfx.picture(picture), 'px wordpic'));
    root.replaceChildren(card);
    // A bike part word shows one tone mark for each marked syllable; tapping it says its name.
    root.classList.remove('parts');
    if (word.kind === 'part') {
      root.classList.add('parts');
      const tones = (word.marks ?? []).filter((mark) => TONE_MARKS[mark]);
      root.append(el('div', { className: 'tonerow' }, ...tones.map((mark) => {
        const button = el('button', {
          className: 'tonemark', text: `\u25CC${TONE_MARKS[mark]}`, label: mark,
          onClick: () => speakFromTap(voice, () => speakLine(`h_${mark}`)),
        });
        button.dataset.mark = mark;
        return button;
      })));
    }
    root.hidden = false;
  }

  function close() {
    shown = null;
    root.hidden = true;
    root.classList.remove('parts');
    root.replaceChildren();
  }

  return {
    respeak() {
      if (!shown) return false;
      voice.speakWord(shown);
      return true;
    },
    /** Stays up until closed by the caller. */
    show(wordId) {
      render(wordId);
      return { change: render, close };
    },
    /** Stays up until the child taps on (or presses A). */
    present(wordId) {
      render(wordId);
      root.append(el('button', { className: 'next', text: '\u25BC', label: 'Tiếp', onClick: () => this.advance() }));
      voice.speakWord(wordId);
      return new Promise((resolve) => { done = resolve; });
    },
    advance() {
      if (!done) return false;
      const resolve = done;
      done = null;
      voice.cancel();
      close();
      resolve();
      return true;
    },
  };
}
