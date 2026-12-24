/**
 * The collection book, shown as pages (never a list menu): one page per item in story.json, then the
 * page of the pet that follows the child. Who is on which page comes from data.
 */
import { el, copyCanvas, speakFromTap } from './dom.js';
import { createOverlay } from './overlay.js';
import { markOf } from '../engine/steps/fixSlot.js';
import { stageFor } from '../state/petGrowth.js';
import { pipRow } from './coinHud.js';
import { uiNode } from './words.js';
import { bonusViews } from './bonusDoor.js';
import { BONUS_BUTTON_CLASS } from '../engine/bonusIds.js';

const SWIPE_PX = 40;
const DIAGRAM = { w: 64, h: 48 };
// Where the picture and the label columns sit in the `.diagram` box, in percent (the same numbers are in game.css).
const LABEL_WIDTH = 30;
const PICTURE = { left: 31, width: 38, top: 32.9, height: 34.2 };
const NS = 'http://www.w3.org/2000/svg';

/**
 * Page data for the saved progress. Words and stickers count only from finished days. A bonus day whose view
 * says `page` adds one page after the items, before the pet's (`{ bonus, done, met: true }`); `date` is
 * { today, assumeHatched } and `view` the rule (state/bonus.js), passed in so tests can stand in for it.
 */
export function bookPages(content, progress, date = {}, view) {
  const { story, words, curriculum, days } = content;
  const finished = curriculum.days.map((d) => days[d.id]).filter((d) => progress.daysDone.includes(d.id));
  // The bike page is for a child who has the bike (Day 12 done); for anyone else there is no such page.
  const shownItems = story.collection.items.filter((item) => item.kind !== 'diagram' || progress.daysDone.includes('d012'));
  const items = shownItems.map((item) => {
    const met = item.kind === 'diagram' || progress.friends.includes(item.id);
    const ids = finished.flatMap((day) => [
      ...day.fixes.map((fix) => fix.slot),
      ...(day.encounter?.rounds.map((round) => round.word) ?? []),
    ]);
    const joinedOn = finished.find((day) => day.encounter?.friend === item.id || day.joinCollection === item.id
      || day.activities?.some((step) => step.do === 'join' && step.id === item.id));
    return {
      item,
      met,
      words: met && item.mark ? [...new Set(ids.filter((id) => markOf(words[id]) === item.mark))] : [],
      sticker: met ? joinedOn?.wins.sticker ?? null : null,
    };
  });
  const hatched = progress.daysDone.length > 0;
  const bonusPages = bonusViews(content, progress, date, view)
    .filter(({ view: seen }) => seen.page)
    .map(({ entry, bonus, view: seen }) => ({ bonus, id: entry.id, done: seen.done, met: true }));
  return [...items, ...bonusPages, { pet: stageFor(story.pet.stages, progress.feeds, hatched), met: hatched }];
}

/** An item drawn from a picture id has no portrait. */
const itemArt = (gfx, sprite) => (sprite.startsWith('pic_') ? gfx.picture(sprite.slice(4)) : gfx.portrait(sprite));

export function createBook(root, deps, onClose) {
  const { content, gfx, lines, words, voice, speakLine, getLangMode, getProgress, getKid, coinHud } = deps;
  // bonusView: the rule (state/bonus.js) unless a test stands in for it.
  const { canPlayBonus, playBonus, bonusDate, bonusView } = deps;
  const overlay = createOverlay(root, onClose);
  let pages = [];
  let at = 0;

  const named = (name) => {
    const mode = getLangMode();
    if (mode === 'en') return [el('h2', { text: name.en })];
    return [el('h2', { text: name.vi }), ...(mode === 'vi-en' ? [el('p', { className: 'en', text: name.en })] : [])];
  };

  /**
   * The bike page: the 64x48 picture in the child's colour, in the middle. Part labels are page text (so they stay
   * sharp) in two columns beside it, spaced evenly so no label can sit on another (QA W12 M2), each with a thin
   * leader line to the point `at`; the gear words sit in a row under it. Tapping a label says the word.
   * All numbers are percentages of the `.diagram` box, whose shape is fixed in game.css.
   */
  function diagramNode(item) {
    const say = (id) => () => speakFromTap(voice, () => voice.speakWord(id));
    const label = (id) => el('button', { className: 'diagramlabel', text: words[id].text, onClick: say(id) });
    const { gender, colorHex } = getKid();
    const picture = el('div', { className: 'diagram' }, copyCanvas(gfx.sprite(item.sprite, { gender, colorHex }), 'px bookart'));
    const lines = document.createElementNS(NS, 'svg');
    lines.setAttribute('viewBox', '0 0 100 100');
    lines.setAttribute('preserveAspectRatio', 'none');
    lines.setAttribute('aria-hidden', 'true');
    const parts = item.parts.filter((part) => part.at);
    const columns = [parts.filter((part) => part.at[0] < DIAGRAM.w / 2), parts.filter((part) => part.at[0] >= DIAGRAM.w / 2)]
      .map((column) => column.sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]));
    columns.forEach((column, side) => column.forEach(({ word, at }, index) => {
      const y = ((index + 0.5) / column.length) * 100;
      const leader = document.createElementNS(NS, 'line');
      const target = [PICTURE.left + (at[0] / DIAGRAM.w) * PICTURE.width, PICTURE.top + (at[1] / DIAGRAM.h) * PICTURE.height];
      for (const [name, value] of [['x1', side ? 100 - LABEL_WIDTH : LABEL_WIDTH], ['y1', y], ['x2', target[0]], ['y2', target[1]]]) {
        leader.setAttribute(name, String(value));
      }
      lines.append(leader);
      const tag = label(word);
      Object.assign(tag.style, { top: `${y}%`, [side ? 'right' : 'left']: '0' });
      picture.append(tag);
    }));
    picture.append(lines);
    const gear = item.parts.filter((part) => !part.at);
    return [picture, el('div', { className: 'bookwords diagramgear' }, ...gear.map((part) => label(part.word)))];
  }

  /**
   * A bonus day's page: its picture (tap = the keepsake's letter lines), its name, a line saying whether it
   * has been played, and a play button only while the "day is over" screen is up. No "missed" or date words.
   */
  function bonusNode(page) {
    const { bonus } = page;
    const box = el('div', { className: 'bookpage bonuspage' });
    const name = lines[bonus.ui.button] ?? { vi: '', en: '' };
    const picture = el('button', {
      className: 'booktap', label: name[getLangMode() === 'en' ? 'en' : 'vi'] || name.vi,
      onClick: () => speakFromTap(voice, () => bonus.keepsake.letterLines.forEach((id) => speakLine(id))),
    }, copyCanvas(gfx.picture(bonus.keepsake.picture), 'px bookart'));
    picture.dataset.bonusPage = page.id;
    box.append(picture, ...named(name), uiNode('p', lines, page.done ? bonus.ui.bookPlay : bonus.ui.bookOpen, getLangMode(),
      { className: 'emptytext' }));
    if (canPlayBonus?.()) {
      const play = el('button', {
        className: `bigbutton ${BONUS_BUTTON_CLASS} bonusplay`,
        onClick: () => { overlay.close(); playBonus(page.id); },
      }, copyCanvas(gfx.picture(bonus.keepsake.picture), 'px bonuspic'), uiNode('span', lines, bonus.ui.button, getLangMode(),
        { className: 'bonuslabel' }));
      play.dataset.bonus = page.id;
      box.append(play);
    }
    return box;
  }

  function pageNode(page) {
    if (page.bonus) return bonusNode(page);
    if (page.item?.kind === 'diagram') {
      // The title comes first, so it is the top of the page on a short phone (QA W12 N3).
      return el('div', { className: 'bookpage bikepage' }, el('div', { className: 'booktitle' }, ...named(page.item.name)), ...diagramNode(page.item));
    }
    const box = el('div', { className: page.met ? 'bookpage' : 'bookpage empty' });
    if (page.pet) {
      box.append(copyCanvas(gfx.portrait(page.pet.sprite), 'px bookart'));
      const name = content.story.speakers?.RONG;
      if (name) box.append(el('h2', { text: name }));
    } else {
      const art = copyCanvas(itemArt(gfx, page.item.sprite), 'px bookart');
      // The bank's own page: its coins as pips, and tapping the picture counts them.
      const isBank = page.met && coinHud && page.item.sprite === content.story.bank?.sprite;
      if (isBank) {
        const count = el('button', {
          className: 'booktap', label: page.item.name[getLangMode() === 'en' ? 'en' : 'vi'],
          onClick: () => coinHud.tap(() => overlay.open),
        }, art);
        count.dataset.bankPage = String(coinHud.total());
        box.append(count, pipRow(gfx, content.story.bank.coinSprite, coinHud.total()));
      } else box.append(art);
      if (page.met) {
        box.append(...named(page.item.name));
        if (page.item.mark) box.append(el('p', { className: 'bookmark', text: `\u25CC${page.item.mark}` }));
        box.append(el('div', { className: 'bookwords' }, ...page.words.map((id) => el('button', {
          className: 'bookword', text: words[id].text, onClick: () => speakFromTap(voice, () => voice.speakWord(id)),
        }))));
        if (page.sticker) box.append(copyCanvas(gfx.picture(page.sticker), 'px booksticker'));
      }
    }
    if (!page.met) {
      const line = lines.ui_book_empty;
      box.append(el('p', { className: 'emptytext', text: getLangMode() === 'en' ? line?.en ?? '' : line?.vi ?? '' }));
    }
    return box;
  }

  function draw() {
    const turn = (by) => () => go(at + by);
    const back = el('button', { className: 'turn', text: '\u25C0', label: 'Trang trước', onClick: turn(-1) });
    const forward = el('button', { className: 'turn', text: '\u25B6', label: 'Trang sau', onClick: turn(1) });
    back.disabled = at === 0;
    forward.disabled = at === pages.length - 1;
    const page = pageNode(pages[at]);
    let from = null;
    page.addEventListener('pointerdown', (event) => { from = event.clientX; });
    page.addEventListener('pointerup', (event) => {
      if (from !== null && Math.abs(event.clientX - from) > SWIPE_PX) go(at + (event.clientX < from ? 1 : -1));
      from = null;
    });
    overlay.body.replaceChildren(page, el('div', { className: 'turner' },
      back, el('span', { className: 'pageno', text: `${at + 1} / ${pages.length}` }), forward));
  }

  /** An empty page says so. */
  const sayPage = () => {
    const page = pages[at];
    if (page.bonus) speakLine(page.done ? page.bonus.ui.bookPlay : page.bonus.ui.bookOpen);
    else if (!page.met) speakLine('ui_book_empty');
  };

  function go(to) {
    if (to < 0 || to >= pages.length) return;
    voice.cancel();
    at = to;
    draw();
    sayPage();
  }

  return {
    get open() { return overlay.open; },
    close: overlay.close,
    show() {
      pages = bookPages(content, getProgress(), bonusDate?.(), bonusView);
      at = 0;
      overlay.show();
      draw();
      voice.cancel();
      speakLine(content.story.collection.titleLine);
      sayPage();
    },
    respeak() {
      if (!overlay.open) return false;
      draw();
      speakLine(pages[at].met ? content.story.collection.titleLine : 'ui_book_empty');
      return true;
    },
  };
}
