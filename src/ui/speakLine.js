/**
 * Says a line in the current language mode. With English only, the Vietnamese lesson word follows,
 * always through speakWord, which uses the Vietnamese voice.
 */
import { lessonWordsIn } from '../engine/lessonWords.js';

export function createSpeakLine({ voice, lines, words, slots, getLangMode }) {
  return (id, vars = {}) => {
    voice.speak(id, vars);
    if (getLangMode() !== 'en') return;
    for (const word of lessonWordsIn(lines[id]?.vi, { words, slots })) voice.speakWord(word);
  };
}
