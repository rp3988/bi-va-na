/**
 * The language button: both (Vietnamese then English) -> Vietnamese -> English. It works at any
 * moment and only changes what is shown and said, never where the day is.
 */
import { LINE } from '../engine/lineIds.js';

export const MODES = ['vi-en', 'vi', 'en'];
export const LABELS = {
  'vi-en': 'Tiếng Việt và tiếng Anh',
  vi: 'Tiếng Việt',
  en: 'English',
};

/**
 * The picture for each mode: a speech bubble holding a letter that wears a mark (Vietnamese), a
 * bubble holding a plain letter (English), or both bubbles. No flags.
 */
const BUBBLE = 'M3 2h16a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H9l-5 4v-4H3a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z';
const MARKED = 'M7 16l3.2-8h1.6L15 16h-2l-.6-1.7H9.6L9 16zm3.2-3.3h1.6L11 10.4zM11.5 3.5h2.8L12 6.6h-1.6z';
const PLAIN = 'M7 16l3.2-10h1.6L15 16h-2l-.7-2.3H9.7L9 16zm3.2-4h1.6L11 9.2z';
const PICTURES = {
  'vi-en': [['mark-bubble', MARKED, 0], ['plain-bubble', PLAIN, 22]],
  vi: [['mark-bubble', MARKED, 0]],
  en: [['plain-bubble', PLAIN, 0]],
};

export function modePicture(mode) {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attributes) => {
    const node = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  };
  const shapes = PICTURES[mode];
  const svg = make('svg', { viewBox: `0 0 ${shapes.length * 22} 24`, 'aria-hidden': 'true' });
  for (const [bubble, letter, x] of shapes) {
    const group = make('g', { transform: `translate(${x} 0)` });
    group.append(
      make('path', { class: bubble, d: BUBBLE, fill: '#fff8e8', stroke: '#20182a', 'stroke-width': '1.6' }),
      make('path', { d: letter, fill: '#20182a', 'fill-rule': 'evenodd' }),
    );
    svg.append(group);
  }
  return svg;
}

export const nextMode = (mode) => MODES[(MODES.indexOf(mode) + 1) % MODES.length];

/**
 * showing: things that may be on screen, in order of priority. Each `respeak()` updates itself to
 * the new mode, says its line again and returns true, or returns false when it is not showing.
 */
export function createLanguageSwitch(button, { getMode, setMode, voice, speakLine, showing, relabel }) {
  function draw() {
    const mode = getMode();
    button.dataset.mode = mode;
    button.setAttribute('aria-label', `Ngôn ngữ: ${LABELS[mode]}. Bấm để đổi.`);
    button.replaceChildren(modePicture(mode));
  }

  button.addEventListener('click', () => {
    setMode(nextMode(getMode()));
    draw();
    voice.cancel();
    relabel();
    // With nothing to repeat, one short line says which voice is now speaking.
    if (!showing.some((part) => part.respeak())) speakLine(LINE.resume);
    button.blur?.();
  });
  draw();
  return { draw };
}
