/**
 * The tone-marked lesson words a Vietnamese sentence is about: a quoted word, or one of the words
 * being taught. In English mode these are still said by the Vietnamese voice after the line.
 */
export function lessonWordsIn(sentence, { words, slots }) {
  if (!sentence) return [];
  const lower = (s) => s.normalize('NFC').toLocaleLowerCase('vi');
  const text = lower(sentence);
  const inText = new Set(text.split(/[^\p{L}\p{M}]+/u));
  const quoted = new Set([...text.matchAll(/["\u201C]([^"\u201D]+)["\u201D]/g)].map((m) => m[1].trim()));
  const taught = slots.filter((id) => words[id] && inText.has(lower(words[id].text)));
  const named = Object.keys(words).filter((id) => words[id].mark && quoted.has(lower(words[id].text)));
  return [...new Set([...taught, ...named])];
}
