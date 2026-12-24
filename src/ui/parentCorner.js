/** The parent corner: plain text in both languages, nothing spoken. Opened by holding the gear. */
import { el } from './dom.js';
import { createOverlay } from './overlay.js';
import { uiText } from './words.js';
import { LINE } from '../engine/lineIds.js';

/** Shown until the version is read, and when it cannot be. */
const NO_VERSION = '\u2014';
const VOICE = { ok: 'có / ready', missing: 'thiếu / missing', pending: 'đang tìm / checking' };

export function createParentCorner(root, deps, onClose) {
  const { content, voice, getProgress, settings, readExpiry, readVersion, coinHud } = deps;
  const overlay = createOverlay(root, onClose);
  let expiry = '';
  let version = NO_VERSION;
  // A script line in both languages, like the rest of this page.
  const both = (id) => uiText(content.lines ?? {}, id, 'vi-en').join(' / ');

  const section = (title, ...children) => el('section', {}, el('h3', { text: title }), ...children);
  const button = (text, onClick, id) => {
    const node = el('button', { className: 'setting', text, onClick });
    if (id) node.id = id;
    return node;
  };

  function choices(name, current, options) {
    const group = el('div', { className: 'choices' }, ...options.map(([value, label]) => {
      const node = button(label, () => { settings.set(name, value); draw(); });
      node.dataset[name] = String(value);
      node.setAttribute('aria-pressed', String(value === current));
      return node;
    }));
    group.setAttribute('role', 'group');
    return group;
  }

  /** A second (and third) press to confirm. */
  function confirmed(box, questions, action, id) {
    const ask = (step) => {
      if (step === questions.length) return action();
      return box.replaceChildren(
        el('p', { text: questions[step] }),
        button('Đồng ý / Yes', () => ask(step + 1), `${id}-yes`),
        button('Thôi / No', draw, `${id}-no`),
      );
    };
    ask(0);
  }

  function table(record) {
    const rows = Object.entries(record).sort().slice(-7);
    if (!rows.length) return el('p', { text: 'Chưa có / none yet' });
    return el('ul', {}, ...rows.map(([key, value]) => el('li', { text: `${key}: ${value}` })));
  }

  /** One plain row: the coins saved and each money choice made. Nothing until there has been a coin. */
  function money(progress) {
    const ledger = Object.entries(progress.coins ?? {}).sort();
    const { bank, collection } = content.story ?? {};
    if (!coinHud || !bank || !ledger.some(([, day]) => day.earned > 0)) return [];
    const item = collection.items.find((i) => i.sprite === bank.sprite);
    const choices = ledger.filter(([, day]) => day.choice).map(([id, day]) => {
      const number = Number(id.slice(1));
      return `Ngày ${number} / Day ${number}: ${both(day.choice === 'spend' ? LINE.spendLabel : LINE.saveLabel)}`;
    });
    const name = item ? `${item.name.vi} / ${item.name.en}` : 'Coins';
    const row = el('p', { text: [`${name}: ${coinHud.total()}`, ...choices].join(' \u00b7 ') });
    row.dataset.money = String(coinHud.total());
    return [section('Tiết kiệm / Saving', row, el('p', { text: both(LINE.parentMoney) }))];
  }

  function draw() {
    const progress = getProgress();
    const status = voice.status();
    const change = el('div', {});
    const other = progress.gender === 'girl' ? 'Bi' : 'Na';
    change.append(button(`Đổi sang ${other} / Switch to ${other}`, () => confirmed(
      change, [`Đổi sang ${other}? Quần áo hôm nay sẽ chọn lại. / Today's clothes are chosen again.`], settings.changeChild, 'change',
    ), 'change'));
    const reset = el('div', {});
    reset.append(button('Xoá tiến độ / Reset progress', () => confirmed(reset, [
      'Xoá hết tiến độ của cả hai bé? / Erase all progress of both children?',
      'Chắc chắn chưa? Không lấy lại được. / Are you sure? It cannot be undone.',
    ], settings.reset, 'reset'), 'reset'));

    overlay.body.replaceChildren(el('div', { className: 'parent' },
      el('h2', { text: 'Dành cho ba má / For parents' }),
      section('Ngôn ngữ / Language', choices('langMode', progress.langMode,
        [['vi-en', 'VN + EN'], ['vi', 'Tiếng Việt'], ['en', 'English']])),
      section('Câu / Sentences', choices('level', progress.level, [[1, 'Ngắn / Short'], [2, 'Dài / Full']])),
      section('Điều khiển / Controls', choices('controls', progress.controls,
        [['both', 'Cả hai / Both'], ['dpad', 'Nút / Buttons'], ['tap', 'Chạm / Tap']])),
      section('Ngày / Days', choices('unlockAll', progress.unlockAll,
        [[false, 'Mỗi ngày một bài / One a day'], [true, 'Mở tất cả ngày / Unlock all days']])),
      section('Nhân vật / Character', change),
      section('Giọng đọc / Voice',
        el('p', { text: `Tiếng Việt: ${VOICE[status.vi]}` }),
        el('p', { text: `English: ${VOICE[status.en]}` }),
        el('p', { text: `Bản thu âm / Recorded clips: ${Object.keys(content.audioIndex).length}` })),
      section('Chứng chỉ / Certificate', el('p', { text: `Hết hạn / Expires: ${expiry || both('ui_unknown')}` })),
      section('Số phút mỗi ngày / Minutes per day', table(progress.minutesPerDay)),
      section('Phải nhờ gợi ý / Answers shown, per day', table(progress.stuckCounts)),
      ...money(progress),
      section('Trợ giúp / Help',
        el('p', { text: 'Thêm giọng tiếng Việt (các bước cần kiểm tra lại): Cài đặt, Trợ năng, Nội dung được đọc, Giọng nói, Tiếng Việt, tải một giọng. Đóng hẳn trò chơi rồi mở lại.' }),
        el('p', { text: 'To add the Vietnamese voice (steps to be confirmed): Settings, Accessibility, Spoken Content, Voices, Vietnamese, download one. Then close the game fully and open it again.' }),
        el('p', { text: both('ui_tip_sound') })),
      section('Xoá / Erase', reset),
      // Plain parent-corner text like the voice status: no line id, no clip.
      el('p', { className: 'versionline', text: `Phiên bản / Version: ${version}` })));
  }

  return {
    get open() { return overlay.open; },
    close: overlay.close,
    /** The language button was used over this page: redraw it, and stay silent. */
    respeak() {
      if (!overlay.open) return false;
      draw();
      return true;
    },
    show() {
      voice.cancel();
      overlay.show();
      draw();
      readExpiry().then((date) => {
        expiry = date ?? '';
        if (overlay.open && date) draw();
      });
      version = NO_VERSION;
      Promise.resolve(readVersion?.()).then((id) => {
        version = id || NO_VERSION;
        if (overlay.open) draw();
      }, () => {});
    },
  };
}
