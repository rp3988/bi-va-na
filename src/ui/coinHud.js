/**
 * The coin row under the game screen: the bank with a pip for each coin, and a meter for the thing
 * being saved for. Also the bank with its lid open, and coins flying. What they look like comes from
 * story.json `bank` and from the day's steps; nothing here names a story thing.
 */
import { el, copyCanvas } from './dom.js';
import { LINE } from '../engine/lineIds.js';
import { bankBefore, balance } from '../state/coins.js';

const OUTLINE = '#20182a';
const PIPS = 5;
const FLY_MS = 450;

/** A content art id as a canvas: 'pic_x' is a picture, anything else a sprite. */
export const drawn = (gfx, id) => (id.startsWith('pic_') ? gfx.picture(id.slice(4)) : gfx.sprite(id));

/**
 * The canvas without its empty margin, so a small picture in a big cell (the coin is 8x8 inside 16x16)
 * fills its place on screen.
 */
export function trimmed(source) {
  const data = source.getContext?.('2d')?.getImageData?.(0, 0, source.width, source.height)?.data;
  if (!data) return source;
  let [left, top, right, bottom] = [source.width, source.height, -1, -1];
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      if (!data[(y * source.width + x) * 4 + 3]) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  if (right < 0) return source;
  const canvas = document.createElement('canvas');
  canvas.width = right - left + 1;
  canvas.height = bottom - top + 1;
  canvas.getContext('2d').drawImage(source, -left, -top);
  return canvas;
}

export const coinArt = (gfx, id) => trimmed(drawn(gfx, id));

/** `total` places, `filled` of them holding a coin; a "+" when there are more coins than places. */
export function pipRow(gfx, coinSprite, filled, total = PIPS) {
  const row = el('span', { className: 'pips' });
  for (let i = 0; i < total; i += 1) {
    const pip = el('span', { className: i < filled ? 'pip full' : 'pip' });
    pip.append(copyCanvas(coinArt(gfx, coinSprite), 'px'));
    row.append(pip);
  }
  if (filled > total) row.append(el('span', { className: 'pip more', text: '+' }));
  return row;
}

/** What is being saved for, from the finished days: set by showGoal, gone once bought. */
export function savedGoal(content, progress) {
  let goal = null;
  for (const { id } of content.curriculum?.days ?? []) {
    if (!progress.daysDone?.includes(id)) continue;
    for (const step of content.days[id]?.activities ?? []) {
      if (step.do === 'showGoal') goal = { item: step.item, cost: step.cost };
      if (step.do === 'buyGoal') goal = null;
    }
  }
  return goal;
}

/** The bank as saved: every finished day. */
function savedBank(content, progress) {
  const days = content.curriculum?.days ?? [];
  return bankBefore(progress, { days: [...days, { id: 'end' }] }, 'end');
}

/** The bank's picture with its little lid, underneath, swung open. It is never broken. */
function openBank(gfx, sprite) {
  const source = drawn(gfx, sprite);
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 38;
  canvas.className = 'px lidpic';
  const context = canvas.getContext('2d');
  context.drawImage(source, 0, 0);
  const box = (x, y, w, h, colour) => { context.fillStyle = colour; context.fillRect(x, y, w, h); };
  box(11, 27, 10, 3, OUTLINE);
  box(12, 28, 8, 2, '#5a3010');
  box(8, 28, 6, 10, OUTLINE);
  box(9, 29, 4, 8, '#c9945a');
  box(10, 32, 2, 2, '#5a3010');
  return canvas;
}

export function createCoinHud(root, screen, { gfx, content, voice, getLangMode, getProgress, blocked }) {
  const hud = el('div', { className: 'coinhud' });
  hud.id = 'coinhud';
  hud.hidden = true;
  root.append(hud);
  const counter = el('span', { className: 'hudcount' });
  counter.setAttribute('aria-live', 'polite');
  let live = null; // today's coins, once a money step has shown them
  let goalNow; // undefined: as saved
  let shownTotal = 0;
  let opened = false; // a money step is on: the row is there even before the first coin
  let counting = false;
  let hushed = false; // a bonus day: no coins to show, so no row
  let lidBox = null;
  let bankButton = null;

  const total = () => (live ? balance(live) : savedBank(content, getProgress()));
  const earnedBefore = () => Object.values(getProgress().coins ?? {}).some((day) => day.earned > 0);
  const bankName = () => {
    const item = content.story.collection?.items.find((i) => i.sprite === content.story.bank.sprite);
    return item ? item.name[getLangMode() === 'en' ? 'en' : 'vi'] : 'bank';
  };

  function draw() {
    const { bank } = content.story;
    if (!bank) return;
    const n = total();
    const goal = goalNow === undefined ? savedGoal(content, getProgress()) : goalNow;
    hud.hidden = hushed || !(opened || n > 0 || goal || earnedBefore());
    if (hud.hidden) return;
    bankButton = el('button', {
      className: n > shownTotal ? 'bank-icon bump' : 'bank-icon',
      label: `${bankName()}: ${n}`,
      onClick: () => { if (!blocked()) tap(() => !blocked()); },
    }, copyCanvas(drawn(gfx, bank.sprite), 'px bankpic'), pipRow(gfx, bank.coinSprite, n));
    bankButton.dataset.bank = String(n);
    shownTotal = n;
    hud.dataset.total = String(n);
    hud.dataset.goal = goal?.item ?? '';
    const parts = [bankButton];
    if (goal) {
      const have = Math.min(n, goal.cost);
      const meter = el('div', { className: 'goal-meter', label: `${have} / ${goal.cost}` },
        copyCanvas(gfx.picture(goal.item), 'px goalpic'), pipRow(gfx, bank.coinSprite, have, goal.cost));
      meter.setAttribute('role', 'img');
      meter.dataset.goal = goal.item;
      meter.dataset.filled = String(have);
      parts.push(meter);
    }
    hud.replaceChildren(...parts, counter);
  }

  /** Tapping the bank: its line, then the coins counted. `alive` stops it when something else starts. */
  async function tap(alive = () => true) {
    const { bank } = content.story;
    if (counting || !bank) return;
    counting = true;
    voice.cancel();
    await voice.speak(bank.tapLine, {});
    const n = total();
    if (!n && alive()) await voice.speak(LINE.coinsNone, {});
    for (let k = 1; k <= Math.min(n, LINE.count.length) && alive(); k += 1) {
      const id = LINE.count[k - 1];
      counter.textContent = content.words[id]?.text ?? String(k);
      await voice.speakWord(id);
    }
    counter.textContent = '';
    counting = false;
  }

  function lid(count) {
    lidBox?.remove();
    lidBox = null;
    const { bank } = content.story;
    if (count === null || !bank) return;
    const coins = el('div', { className: 'lidcoins' });
    for (let i = 0; i < count; i += 1) coins.append(copyCanvas(coinArt(gfx, bank.coinSprite), 'px'));
    lidBox = el('div', { className: 'popup lid' }, openBank(gfx, bank.sprite), coins);
    lidBox.dataset.count = String(count);
    screen.append(lidBox);
  }

  /** A tapped coin travels to the bank or up into the game screen. Only for looks. */
  function fly(from, to) {
    const { bank } = content.story;
    const target = to === 'bank' ? bankButton : screen;
    if (!bank || !target?.getBoundingClientRect || !from.getBoundingClientRect) return;
    const a = from.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const coin = copyCanvas(coinArt(gfx, bank.coinSprite), 'px flycoin');
    coin.style.left = `${a.left + a.width / 2 - 20}px`;
    coin.style.top = `${a.top + a.height / 2 - 20}px`;
    document.body.append(coin);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      coin.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px)`;
    }));
    setTimeout(() => coin.remove(), FLY_MS + 100);
  }

  return {
    /** Today's coins. `open` (a money step) shows the row even while there is no coin yet. */
    show(coins, open = false) { live = coins; opened ||= open; draw(); },
    goal(goal) { goalNow = goal; draw(); },
    /** A day begins or has ended: show what is saved (until a money step says otherwise). */
    newDay() { live = null; opened = false; goalNow = undefined; lid(null); draw(); },
    /** On: the row is out of sight until it is turned off again (then it shows what is saved, as before). */
    quiet(on) { hushed = !!on; draw(); },
    draw, lid, fly, tap, total,
  };
}
