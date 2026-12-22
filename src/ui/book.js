/**
 * The collection book, shown as pages (never a list menu): one page per item in story.json, then the
 * page of the pet that follows the child. Who is on which page comes from data.
 */
import { el, copyCanvas, speakFromTap } from './dom.js';
import { createOverlay } from './overlay.js';
import { markOf } from '../engine/steps/fixSlot.js';
import { stageFor } from '../state/petGrowth.js';
import { pipRow } from './coinHud.js';

const SWIPE_PX = 40;

/** Page data for the saved progress. Words and stickers count only from finished days. */
export function bookPages(content, progress) {
  const { story, words, curriculum, days } = content;
  const finished = curriculum.days.map((d) => days[d.id]).filter((d) => progress.daysDone.includes(d.id));
  const items = story.collection.items.map((item) => {
    const met = progress.friends.includes(item.id);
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
  return [...items, { pet: stageFor(story.pet.stages, progress.feeds, hatched), met: hatched }];
}

/** An item drawn from a picture id has no portrait. */
const itemArt = (gfx, sprite) => (sprite.startsWith('pic_') ? gfx.picture(sprite.slice(4)) : gfx.portrait(sprite));

export function createBook(root, deps, onClose) {
  const { content, gfx, lines, words, voice, speakLine, getLangMode, getProgress, coinHud } = deps;
  const overlay = createOverlay(root, onClose);
  let pages = [];
  let at = 0;

  const named = (name) => {
    const mode = getLangMode();
    if (mode === 'en') return [el('h2', { text: name.en })];
    return [el('h2', { text: name.vi }), ...(mode === 'vi-en' ? [el('p', { className: 'en', text: name.en })] : [])];
  };

  function pageNode(page) {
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
  const sayPage = () => { if (!pages[at].met) speakLine('ui_book_empty'); };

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
      pages = bookPages(content, getProgress());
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
