/** The letter on paper. One line at a time: read aloud, then tap to go on. */
import { el, speakFromTap } from './dom.js';
import { fillLine, letterParts } from '../engine/text.js';

function fill(box, { lines, getLangMode }, id, slots, vars) {
  const filled = fillLine(lines, id, vars);
  const mode = getLangMode();
  const parts = [];
  if (mode !== 'en') {
    const vi = el('span', { className: 'vi' });
    for (const part of letterParts(filled.vi, slots)) {
      if (!part.slot) vi.append(part.text);
      else vi.append(el('span', { className: part.fixed ? 'slot fixed' : 'slot', text: part.text }));
    }
    parts.push(vi);
  }
  if (mode !== 'vi' && filled.en) parts.push(el('span', { className: 'en', text: filled.en }));
  box.replaceChildren(...parts);
}

/** Slot words that no line of the letter contains. */
export function unnamedSlots(lines, lineIds, slots, vars) {
  const inText = new Set(lineIds.flatMap((id) => letterParts(fillLine(lines, id, vars).vi, slots)
    .filter((part) => part.slot).map((part) => part.text.toLocaleLowerCase('vi'))));
  return slots.filter((slot) => !inText.has((slot.fixed ? slot.text : slot.baseText).toLocaleLowerCase('vi')));
}

/** The letter's lines (tap to hear) and, under them, the missing words the text does not name. */
export function letterSheet(deps, { lineIds, slots, vars }) {
  const { voice, speakLine } = deps;
  const line = (id) => {
    const box = el('button', { className: 'letterline', onClick: () => speakFromTap(voice, () => speakLine(id, vars)) });
    fill(box, deps, id, slots, vars);
    return { box, redraw: () => fill(box, deps, id, slots, vars) };
  };
  const extra = unnamedSlots(deps.lines, lineIds, slots, vars);
  const list = extra.length ? el('div', { className: 'slotlist' }, ...extra.map((slot) => el('button', {
    className: slot.fixed ? 'slot fixed' : 'slot',
    text: slot.fixed ? slot.text : slot.baseText,
    onClick: () => speakFromTap(voice, () => voice.speakWord(slot.fixed ? slot.id : slot.baseId)),
  }))) : null;
  return { line, list };
}

export function createLetter(root, deps) {
  const { voice, speakLine } = deps;
  let step = null;
  let shown = [];

  function advance() {
    if (!step) return false;
    const resolve = step;
    step = null;
    voice.cancel();
    resolve();
    return true;
  }

  return {
    advance,
    respeak() {
      if (!shown.length) return false;
      for (const line of shown) line.redraw();
      const last = shown.at(-1);
      speakLine(last.id, last.vars);
      return true;
    },
    async read({ lineIds, slots, vars }) {
      // A tap on the bare paper goes on, like a tap on the dialogue box; a tap on a line replays it.
      const paper = el('div', { className: 'paper', onClick: (e) => { if (e.target === paper) advance(); } });
      const next = el('button', { className: 'next', text: '\u25BC', label: 'Tiếp', onClick: advance });
      const sheet = letterSheet(deps, { lineIds, slots, vars });
      root.replaceChildren(paper, next);
      root.hidden = false;
      next.focus({ preventScroll: true });
      for (const id of lineIds) {
        const { box, redraw } = sheet.line(id);
        paper.append(box);
        if (sheet.list && id === lineIds.at(-1)) paper.append(sheet.list);
        shown.push({ redraw, id, vars });
        box.scrollIntoView?.({ block: 'nearest' });
        speakLine(id, vars);
        await new Promise((resolve) => { step = resolve; });
      }
      shown = [];
      root.hidden = true;
      root.replaceChildren();
    },
  };
}
