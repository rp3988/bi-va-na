/** The dialogue box: speaker, VN big, EN small, replay; tap or A continues. */
import { el, copyCanvas, speakFromTap } from './dom.js';
import { fillLine, shownText } from '../engine/text.js';

/** Taps on the speech box are ignored this long after a line appears, so mashing cannot skip a spoken
 * instruction (QA K1, owner yes 2026-12-23). The next arrow and the repeat button are not held back. */
export const TAP_GUARD_MS = 700;
const FIXED_SPEAKERS = ['ME', 'BA', 'GIO', 'RONG', 'NPC', 'DAD'];

export function createDialog(root, {
  lines, gfx, voice, speakLine, getLangMode, getKid, speakerNames = {}, now = () => performance.now(),
}) {
  let done = null;
  let current = null;
  let namedSprite = null;
  let shownAt = 0;

  function portraitFor(who) {
    if (who === 'KID') return gfx.sprite('kid', { ...getKid(), dir: 'd', frame: 0 });
    if (FIXED_SPEAKERS.includes(who)) return gfx.portrait(who);
    if (who === 'HAT' && namedSprite) return gfx.portrait(namedSprite);
    return null;
  }

  function advance() {
    if (!done) return false;
    const resolve = done;
    done = null;
    current = null;
    root.hidden = true;
    root.replaceChildren();
    voice.cancel();
    resolve();
    return true;
  }

  function tapText() {
    if (now() - shownAt >= TAP_GUARD_MS) advance();
  }

  /** A tap on the picture: held back like the box. False when no line is up. */
  function tapAdvance() {
    if (!done) return false;
    tapText();
    return true;
  }

  function replay() {
    if (current) speakFromTap(voice, () => speakLine(current.id, current.vars));
  }

  function draw(id, vars) {
    const filled = fillLine(lines, id, vars);
    const { main, sub, mainLang } = shownText(filled, getLangMode());
    const silent = voice.status()[mainLang] === 'missing';
    const portrait = portraitFor(filled.who);
    const name = filled.who === 'KID' ? vars.name : speakerNames[filled.who];

    const who = el('div', { className: 'who' });
    if (portrait) who.append(copyCanvas(portrait, 'px portrait'));
    if (name) who.append(el('span', { className: 'name', text: name }));
    const text = el('div', { className: 'text', onClick: tapText },
      el('p', { className: 'main', text: main }),
      el('p', { className: 'sub', text: sub }));
    const again = el('button', {
      className: silent ? 'again silent' : 'again',
      text: '\u21BB',
      label: silent ? 'Chưa có giọng đọc' : 'Nghe lại',
      onClick: replay,
    });
    const next = el('button', { className: 'next', text: '\u25BC', label: 'Tiếp', onClick: advance });
    root.replaceChildren(who, text, el('div', { className: 'side' }, again, next));
    root.hidden = false;
    shownAt = now();
  }

  function say(id, vars = {}) {
    current = { id, vars };
    draw(id, vars);
    speakLine(id, vars);
    return new Promise((resolve) => { done = resolve; });
  }

  /** The language changed: same line, new text and voice; the step keeps waiting. */
  function respeak() {
    if (!current) return false;
    draw(current.id, current.vars);
    speakLine(current.id, current.vars);
    return true;
  }

  return {
    say, advance, tapAdvance, replay, respeak,
    get open() { return done !== null; },
    speaker(spriteId) { namedSprite = spriteId; },
  };
}
