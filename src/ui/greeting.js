/**
 * The two lines said from the start screens. Both return the voice's promise, which the screen waits
 * for: the next step would otherwise show at once, and a tap there cancels the line half said.
 */
import { LINE } from '../engine/lineIds.js';
import { nameFor } from '../engine/text.js';
import { speakFromTap } from './dom.js';

/** "I'm Bi!" / "I'm Na!", at once: it replaces the question if that is still being said. */
export function sayIAm(voice, gender) {
  return speakFromTap(voice, () => voice.speak(LINE.iAm, { name: nameFor(gender) }));
}

/**
 * "Let's go on", after the start button when a day is about to begin. With nothing new the
 * "day is over" screen says its own line, so nothing is said here (it would be heard twice).
 */
export function sayGoOn(voice, { gender, isNew }) {
  return gender && isNew ? voice.speak(LINE.resume, { name: nameFor(gender) }) : undefined;
}
