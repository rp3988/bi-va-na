/**
 * Words on buttons and questions. They are script lines, so English mode shows English. FALLBACK is
 * only for a missing line; a test keeps it the same as the script.
 */
import { el } from './dom.js';

export const FALLBACK = {
  ui_btn_start: { vi: 'Bắt đầu', en: 'Start' },
  ui_btn_hear: { vi: 'Nghe lại', en: 'Listen again' },
  ui_btn_again: { vi: 'Chơi lại', en: 'Play again' },
  ui_btn_new_day: { vi: 'Ngày mới', en: 'New day' },
  ui_btn_switch: { vi: 'Đổi', en: 'Switch' },
  ui_btn_no: { vi: 'Không', en: 'No' },
  ui_ask_switch: { vi: 'Đổi sang {name}?', en: 'Switch to {name}?' },
  ui_unknown: { vi: 'Chưa rõ', en: 'Unknown' },
  ui_tip_sound: { vi: 'Không nghe tiếng? Kiểm tra nút im lặng và âm lượng.', en: 'No sound? Check the silent switch and the volume.' },
};

/** [main, small] text for a mode; the small one is only there with both languages. */
export function uiText(lines, id, mode, name = '') {
  const line = lines[id] ?? FALLBACK[id];
  if (!line) return ['', ''];
  const fill = (text) => (text ?? '').replaceAll('{name}', name);
  const vi = fill(line.vi);
  const en = fill(line.en);
  if (mode === 'en') return [en || vi, ''];
  return [vi, mode === 'vi-en' ? en : ''];
}

function fill(node, lines, mode) {
  const [main, small] = uiText(lines, node.dataset.ui, mode, node.dataset.name);
  // The main words are the element's own text; the second language sits under them.
  node.replaceChildren();
  node.textContent = `${node.dataset.icon ?? ''}${main}`;
  if (small) node.append(el('small', { text: small }));
}

/** Puts a script line into a new element that follows the language from then on. */
export function uiNode(tag, lines, id, mode, { name = '', icon = '', ...options } = {}) {
  const node = el(tag, options);
  node.dataset.ui = id;
  node.dataset.name = name;
  node.dataset.icon = icon;
  fill(node, lines, mode);
  return node;
}

export function relabel(root, lines, mode) {
  for (const node of root.querySelectorAll('[data-ui]')) fill(node, lines, mode);
  for (const node of root.querySelectorAll('[data-line]')) {
    const line = lines[node.dataset.line];
    node.textContent = mode === 'en' ? line.en ?? line.vi : line.vi;
  }
}
