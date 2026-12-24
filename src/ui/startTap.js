/** How long after the question appears the switch button does nothing. */
export const ARM_MS = 600;

/**
 * Runs `action` only for a press that began and ended on the button after ARM_MS. The tail of the
 * 3-second hold, a click with no press of its own and a held-down key all do nothing.
 */
function onFreshPress(button, action) {
  const shownAt = Date.now();
  let down = false;
  let armed = false;
  const ready = () => Date.now() - shownAt >= ARM_MS;
  const isKey = (event) => event.key === 'Enter' || event.key === ' ';
  button.addEventListener('pointerdown', () => { down = ready(); armed = false; });
  button.addEventListener('pointerup', () => { armed = down; down = false; });
  button.addEventListener('pointercancel', () => { down = false; armed = false; });
  button.addEventListener('keydown', (event) => { if (isKey(event) && !event.repeat) armed = ready(); });
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (armed) action();
    armed = false;
  });
}

/**
 * The two full-frame screens: "Bắt đầu" (every launch and return, so sound can start from a real
 * tap) and the Bi / Na choice. Callbacks run synchronously inside the tap (iPhone speech rule).
 * A callback may return the promise of the line it says: the screen then stays until it has been heard.
 */
import { el, copyCanvas } from './dom.js';
import { onLongPress } from './longPress.js';
import { uiNode } from './words.js';
import { nameFor } from '../engine/text.js';
import { BONUS_BUTTON_CLASS } from '../engine/bonusIds.js';

export function createStartScreens({ start, tapStart }, { gfx, lines, wardrobe, holdMs, getLangMode = () => 'vi-en' }) {
  const words = (tag, id, options) => uiNode(tag, lines, id, getLangMode(), options);

  /**
   * The title. With `change` ({ to, onSwitch }), holding it for 3 seconds asks to switch child;
   * `back` redraws the screen if the parent says no.
   */
  function title(screen, change, back) {
    if (!change) return el('h1', { text: 'Bi và Na' });
    const hold = el('button', { className: 'title', text: 'Bi và Na' });
    onLongPress(hold, () => {
      const name = nameFor(change.to);
      // Staying is the big, obvious choice: a child who got this far must not switch by accident.
      const no = words('button', 'ui_btn_no', { className: 'bigbutton', onClick: (e) => { e.stopPropagation(); back(); } });
      const yes = words('button', 'ui_btn_switch', { className: 'smallbutton' });
      yes.dataset.g = change.to;
      onFreshPress(yes, () => change.onSwitch(change.to));
      screen.dataset.asking = 'yes';
      screen.replaceChildren(
        words('p', 'ui_ask_switch', { className: 'question', name }),
        no,
        yes,
      );
      no.focus({ preventScroll: true });
    }, holdMs);
    return el('h1', {}, hold);
  }

  return {
    tapStart(onTap, { offlineNode, note, change } = {}) {
      return new Promise((resolve) => {
        const draw = () => {
          delete tapStart.dataset.asking;
          const button = words('button', 'ui_btn_start', { className: 'bigbutton' });
          tapStart.replaceChildren(
            title(tapStart, change, draw),
            button,
            el('p', { text: note ? lines[note]?.vi ?? '' : '' }),
            words('p', 'ui_tip_sound', { className: 'tip' }),
          );
          if (offlineNode) tapStart.append(offlineNode);
          tapStart.hidden = false;
          button.focus({ preventScroll: true });
        };
        // A tap anywhere starts (small fingers), except while asking the parent a question.
        tapStart.onclick = async () => {
          if (tapStart.dataset.asking) return;
          tapStart.onclick = null;
          const said = onTap();
          if (said) await said;
          tapStart.hidden = true;
          resolve();
        };
        draw();
      });
    },

    pickChild(questionId, onPick) {
      return new Promise((resolve) => {
        let chosen = false;
        const choice = (gender, name) => {
          const button = el('button', {
            className: 'child',
            onClick: async () => {
              if (chosen) return; // the first choice stands while its line is being said
              chosen = true;
              const said = onPick(gender);
              if (said) await said;
              start.hidden = true;
              resolve(gender);
            },
          },
          copyCanvas(gfx.sprite('kid', {
            gender, colorHex: wardrobe.palettes[gender][0].hex, outfit: null, dir: 'd', frame: 0,
          }), 'px childpic'),
          el('span', { text: name }));
          button.dataset.g = gender;
          return button;
        };
        start.replaceChildren(
          el('h1', { text: 'Bi và Na' }),
          el('p', { className: 'question', text: lines[questionId]?.vi ?? '' }),
          el('p', { className: 'tip', text: lines[questionId]?.en ?? '' }),
          el('div', { className: 'children' }, choice('boy', 'Bi'), choice('girl', 'Na')),
        );
        start.hidden = false;
      });
    },

    /**
     * The day is over. `state()` says whether a new day may start (a parent can unlock it, or the
     * date changed); returns a function that redraws the screen.
     * `extras` (an array, or a function asked again on every redraw; `state().extras` wins when it has one):
     * picture buttons after "play again", [{ id, picture, label, onPlay }]. `picture` is the id `gfx.picture`
     * draws and `label` a line id. The button is a `bigbutton`, so it wears the child's own theme frame.
     */
    finished({ state, onPlay, change, extras }) {
      const draw = () => {
        delete start.dataset.asking;
        const seen = state();
        const { isNew, line } = seen;
        const offered = seen.extras ?? (typeof extras === 'function' ? extras() : extras) ?? [];
        const button = (id, replay) => words('button', id, {
          className: replay ? 'bigbutton' : 'bigbutton newday',
          onClick: () => {
            start.hidden = true;
            start.classList.remove('finished');
            onPlay({ replay });
          },
        });
        // The picture sits beside the words, not inside them: a language change rewrites the words only.
        const extraButton = (extra) => {
          const node = el('button', {
            className: `bigbutton ${BONUS_BUTTON_CLASS}`,
            onClick: () => {
              start.hidden = true;
              start.classList.remove('finished');
              extra.onPlay();
            },
          }, copyCanvas(gfx.picture(extra.picture), 'px bonuspic'), words('span', extra.label, { className: 'bonuslabel' }));
          node.dataset.bonus = extra.id;
          return node;
        };
        start.replaceChildren(
          title(start, change, draw),
          words('p', line, { className: 'question' }),
          ...(isNew ? [button('ui_btn_new_day', false)] : []),
          button('ui_btn_again', true),
          ...offered.map(extraButton),
        );
        // The icon bar stays usable above this screen: book, letters, parent corner, language.
        start.classList.add('finished');
        start.hidden = false;
      };
      draw();
      return draw;
    },
  };
}
