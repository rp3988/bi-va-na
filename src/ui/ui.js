/** Puts the UI pieces together behind the small interface the engine uses. */
import { createDialog } from './dialog.js';
import { createMenu } from './menu.js';
import { createWordCard } from './wordCard.js';
import { createEncounter } from './encounterPanel.js';
import { createLetter } from './letterView.js';
import { createReply } from './replyBuilder.js';
import { createPopups } from './popups.js';
import { createIconBar } from './iconBar.js';
import { createSpeakLine } from './speakLine.js';
import { createLanguageSwitch } from './language.js';
import { createBook } from './book.js';
import { createLetterBox } from './letterBox.js';
import { createParentCorner } from './parentCorner.js';
import { createCoinHud } from './coinHud.js';
import { createProsCons } from './prosCons.js';
import { onLongPress } from './longPress.js';
import { relabel } from './words.js';
import { readCertExpiry, readVersion } from '../engine/loadContent.js';
import { el, wait } from './dom.js';

export function createUI({
  byId, content, gfx, voice, getLangMode, setLangMode, getKid, getProgress, getFixed, getEndLine, settings, holdMs,
  canPlayBonus, playBonus, bonusDate,
}) {
  const screen = byId('screen');
  const { lines, words } = content;
  const slots = Object.values(content.days).flatMap((day) => day.letter.slots);
  const speakLine = createSpeakLine({ voice, lines, words, slots, getLangMode });
  const deps = { gfx, lines, words, voice, speakLine, getLangMode };
  const dialog = createDialog(byId('dialog'), {
    ...deps, getKid, speakerNames: content.story.speakers ?? {},
  });
  const wordCards = createWordCard(byId('wordcard'), deps);
  const letters = createLetter(byId('letter'), deps);
  const fader = el('div', { className: 'fader' });
  const encounter = createEncounter(byId('panel'), deps);
  screen.append(fader);
  // Closing a sheet says again whatever was waiting underneath it.
  const resume = () => {
    voice.cancel();
    [dialog, letters, wordCards, encounter].some((part) => part.respeak());
  };
  // The coin row's own tap waits its turn: never over a line, a choice or a card that is up.
  const busy = () => dialog.open || ['menu', 'panel', 'wordcard'].some((id) => !byId(id).hidden);
  const coinHud = createCoinHud(byId('lower'), screen, { ...deps, content, getProgress, blocked: busy });
  const showJobs = createIconBar(byId('jobs'));
  const overlayDeps = {
    ...deps, content, getProgress, getFixed, getKid, settings, coinHud, readExpiry: () => readCertExpiry('./'),
    readVersion: () => readVersion('./'), canPlayBonus, playBonus, bonusDate,
  };
  const book = createBook(byId('book'), overlayDeps, resume);
  const letterBox = createLetterBox(byId('letterbox'), overlayDeps, resume);
  const parent = createParentCorner(byId('parent'), overlayDeps, resume);
  const sheets = [book, letterBox, parent];
  const closeSheets = () => sheets.forEach((sheet) => sheet.close());
  const openSheet = (sheet) => {
    // Nothing to show before a child has been chosen.
    if (!getProgress().gender || sheet.open) return;
    closeSheets();
    sheet.show();
  };
  byId('btnBook').addEventListener('click', () => openSheet(book));
  byId('btnLetters').addEventListener('click', () => openSheet(letterBox));
  onLongPress(byId('btnParent'), () => openSheet(parent), holdMs);

  const language = createLanguageSwitch(byId('btnLang'), {
    getMode: getLangMode,
    setMode: setLangMode,
    voice,
    speakLine,
    // The parent corner comes first: while it is open, nothing is spoken.
    showing: [parent, book, letterBox, dialog, letters, wordCards, encounter, {
      respeak() {
        const line = getEndLine?.();
        if (line) speakLine(line);
        return !!line;
      },
    }],
    relabel: () => {
      relabel(document, lines, getLangMode());
      coinHud.draw();
    },
  });

  return {
    say: dialog.say,
    speaker: dialog.speaker,
    chooser: createMenu(byId('menu'), { ...deps, fly: coinHud.fly }),
    encounter,
    reply: createReply(byId('panel'), deps),
    letter: letters.read,
    wordCard: (id) => wordCards.present(id),
    showWord: (id) => wordCards.show(id),
    // Called with nothing done when a day begins.
    showJobs(done) {
      showJobs(done);
      if (done.size === 0) coinHud.newDay();
      else coinHud.draw();
    },
    coinHud,
    /** A bonus day is on (true) or over (false): no coin row and no job icons, since it has neither (spec section 4.2). */
    bonusMode(on) {
      coinHud.quiet(on);
      showJobs.hide(on);
    },
    prosCons: createProsCons(screen, deps),
    ...createPopups(screen, deps),
    async fade(change) {
      fader.classList.add('on');
      await wait(220);
      change();
      fader.classList.remove('on');
    },
    setDim(on) {
      screen.classList.toggle('dim', on);
    },
    /** A or a tap on "next": goes to whatever is waiting. False when nothing is. */
    advance: () => sheets.some((sheet) => sheet.open) || dialog.advance() || wordCards.advance() || letters.advance(),
    /** Like advance, but a tap on the picture cannot skip a line that has only just come up. */
    tapAdvance: () => sheets.some((sheet) => sheet.open) || dialog.tapAdvance() || wordCards.advance() || letters.advance(),
    covered: () => sheets.some((sheet) => sheet.open),
    closeSheets,
    drawLanguage: () => {
      language.draw();
      relabel(document, lines, getLangMode());
      coinHud.draw();
    },
    replay: dialog.replay,
  };
}
