/** The letter box: one envelope for each letter received; tap one to read it again. */
import { el } from './dom.js';
import { createOverlay } from './overlay.js';
import { letterSheet } from './letterView.js';
import { nameFor } from '../engine/text.js';

/** A word shows with its mark once its day is finished, or once it is fixed today. */
export function lettersFor(content, progress, fixedToday = new Set()) {
  const { curriculum, days, words } = content;
  return curriculum.days.filter((d) => progress.letters.includes(d.id)).map(({ id }) => {
    const day = days[id];
    const done = progress.daysDone.includes(id);
    return {
      id,
      day,
      slots: day.letter.slots.map((word) => ({
        id: word,
        baseId: words[word].base,
        text: words[word].text,
        baseText: words[words[word].base].text,
        fixed: done || fixedToday.has(word),
      })),
    };
  });
}

export function createLetterBox(root, deps, onClose) {
  const { content, lines, voice, speakLine, getLangMode, getProgress, getFixed } = deps;
  const overlay = createOverlay(root, onClose);
  let reading = null;

  const title = (day) => (getLangMode() === 'en' ? day.title.en : day.title.vi);

  function list() {
    reading = null;
    const letters = lettersFor(content, getProgress(), getFixed());
    overlay.body.replaceChildren(el('div', { className: 'envelopes' }, ...letters.map((letter, index) => el('button', {
      className: 'envelope',
      label: `${index + 1}. ${title(letter.day)}`,
      onClick: () => read(letter),
    },
    el('span', { className: 'seal', text: '\u2709' }),
    el('span', { text: title(letter.day) })))));
  }

  function read(letter) {
    reading = letter;
    const vars = { name: nameFor(getProgress().gender) };
    const lineIds = letter.day.letter.lines;
    const sheet = letterSheet(deps, { lineIds, slots: letter.slots, vars });
    const paper = el('div', { className: 'paper' }, ...lineIds.map((id) => sheet.line(id).box));
    if (sheet.list) paper.append(sheet.list);
    const back = el('button', { className: 'turn', text: '\u25C0', label: 'Về hộp thư', onClick: () => { voice.cancel(); list(); } });
    overlay.body.replaceChildren(paper, back);
    voice.cancel();
    speakLine(lineIds[0], vars);
  }

  return {
    get open() { return overlay.open; },
    close: overlay.close,
    show() {
      overlay.show();
      list();
      voice.cancel();
      speakLine(content.story.letters.boxLine);
    },
    respeak() {
      if (!overlay.open) return false;
      if (reading) read(reading);
      else {
        list();
        speakLine(content.story.letters.boxLine);
      }
      return true;
    },
  };
}
