/** Turns a line id into the text shown on screen, filling {name} and {color} like the voice does. */
export const nameFor = (gender) => (gender === 'girl' ? 'Na' : 'Bi');

export function fillLine(lines, id, vars = {}) {
  const line = lines[id];
  if (!line) {
    console.warn(`unknown line id: ${id}`);
    return { who: 'NAR', vi: '', en: null };
  }
  const fill = (text, lang) => text && text
    .replaceAll('{name}', vars.name ?? '')
    .replaceAll('{color}', lines[vars.color]?.[lang] ?? '');
  return { who: line.who, vi: fill(line.vi, 'vi'), en: fill(line.en, 'en') };
}

/** Which texts to show for a language mode: `main` is the big one, `sub` the small one. */
export function shownText(filled, langMode) {
  if (langMode === 'en' && filled.en) return { main: filled.en, sub: '', mainLang: 'en' };
  return { main: filled.vi, sub: langMode === 'vi-en' ? filled.en ?? '' : '', mainLang: 'vi' };
}

/**
 * Splits a sentence so the slot words show without their mark until fixed.
 * slots: [{ text: 'cá', baseText: 'ca', fixed: false }]. Whole words only.
 * Returns [{ text, slot: boolean, fixed: boolean }].
 */
export function letterParts(sentence, slots) {
  const lower = (s) => s.normalize('NFC').toLocaleLowerCase('vi');
  return sentence.normalize('NFC').split(/([\p{L}\p{M}]+)/u).filter(Boolean).map((piece) => {
    const slot = slots.find((s) => lower(s.text) === lower(piece));
    if (!slot) return { text: piece, slot: false, fixed: false };
    if (slot.fixed) return { text: piece, slot: true, fixed: true };
    const base = slot.baseText.normalize('NFC');
    const capital = piece[0] !== piece[0].toLocaleLowerCase('vi');
    return { text: capital ? base[0].toLocaleUpperCase('vi') + base.slice(1) : base, slot: true, fixed: false };
  });
}

/**
 * A letter's slot word: how it reads until fixed and after. A word that names no base (or an unknown
 * one) is its own: a word with no hat needs none.
 */
export function letterSlot(words, id, fixed) {
  const baseId = words[words[id].base] ? words[id].base : id;
  return { id, baseId, text: words[id].text, baseText: words[baseId].text, fixed };
}
