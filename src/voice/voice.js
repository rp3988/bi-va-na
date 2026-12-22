// The only file that makes the game speak (spec 6). Contract: contracts.js item 2.
// Rule that matters most: Vietnamese is only ever spoken by a Vietnamese voice.

import { pickVoice } from './pickVoice.js';
import { clipNames, fillText } from './text.js';

const TIMEOUT_MS = 8000;
const VOICE_WAIT_MS = 2000;
const GAP_MS = 400;
const RATE = 0.85;

let config = { lines: {}, audioIndex: {}, getLangMode: () => 'vi-en' };
let voices = { vi: null, en: null };
let state = { vi: 'pending', en: 'pending', clipsFound: 0, clipsMissing: 0 };
let ready = Promise.resolve();
let listResolved = false;
let generation = 0; // bumped by cancel(); queued work from an older generation is dropped
let tail = Promise.resolve();
let last = null; // the newest queued line, while it is still waiting or playing
let stopCurrent = null;
let listenedSynth = null;
let player = null;
let speaking = null; // held so the browser cannot drop the utterance before onend fires
const cancelWatchers = new Set();
const listeners = new Set();

const synth = () => globalThis.speechSynthesis ?? null;

export function initVoice({ lines, audioIndex = {}, getLangMode } = {}) {
  cancel();
  config = { lines: lines ?? {}, audioIndex: audioIndex ?? {}, getLangMode: getLangMode ?? (() => 'vi-en') };
  voices = { vi: null, en: null };
  state = { vi: 'pending', en: 'pending', clipsFound: 0, clipsMissing: 0 };
  listResolved = false;
  tail = Promise.resolve();
  last = null;
  player = null;
  ready = waitForVoices();
}

function waitForVoices() {
  const engine = synth();
  if (!engine) { decide(); return Promise.resolve(); }
  if (listenedSynth !== engine) {
    listenedSynth = engine;
    engine.addEventListener?.('voiceschanged', () => { if (synth()?.getVoices().length) decide(); });
  }
  if (engine.getVoices().length) { decide(); return Promise.resolve(); }
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      engine.removeEventListener?.('voiceschanged', onChange);
      decide();
      resolve();
    };
    const onChange = () => { if (engine.getVoices().length) done(); };
    const timer = setTimeout(done, VOICE_WAIT_MS);
    engine.addEventListener?.('voiceschanged', onChange);
  });
}

function decide() {
  const list = synth()?.getVoices() ?? [];
  voices = { vi: pickVoice(list, 'vi'), en: pickVoice(list, 'en') };
  listResolved = true;
  publish({ vi: voices.vi ? 'ok' : 'missing', en: voices.en ? 'ok' : 'missing' });
}

function publish(change) {
  const next = { ...state, ...change };
  if (Object.keys(next).every((k) => next[k] === state[k])) return;
  state = next;
  for (const cb of listeners) cb(status());
}

export function status() { return { ...state }; }

export function onStatusChange(callback) { listeners.add(callback); }

/** Call first and synchronously inside the tap handler: iOS only allows sound from a gesture. */
export function unlockFromTap() {
  const engine = synth();
  if (!engine) return;
  if (engine.getVoices().length) decide(); // re-check: a voice may have been downloaded since
  // An empty, silent utterance: nothing is heard, so no language is ever read by the wrong voice.
  const utterance = new globalThis.SpeechSynthesisUtterance('');
  const voice = voices.vi ?? voices.en;
  if (voice) utterance.voice = voice;
  utterance.volume = 0;
  engine.resume?.();
  engine.speak(utterance);
  if (Object.keys(config.audioIndex).length && globalThis.Audio) {
    player ??= new globalThis.Audio();
    player.load?.();
  }
}

export function cancel() {
  generation += 1;
  for (const watcher of cancelWatchers) watcher();
  const stop = stopCurrent;
  stopCurrent = null;
  stop?.();
  synth()?.cancel();
  tail = Promise.resolve();
  last = null;
}

/** Lines play one at a time, in call order. cancel() (a new step) drops everything queued. */
export function speak(lineId, vars = {}) {
  return enqueue(`line ${lineId} ${JSON.stringify(vars)}`, lineId, vars, () => {
    const mode = config.getLangMode();
    return mode === 'vi' ? ['vi'] : mode === 'en' ? ['en'] : ['vi', 'en'];
  });
}

/** A drill word: Vietnamese in every mode, then the English meaning if the mode has English. */
export function speakWord(wordLineId) {
  return enqueue(`word ${wordLineId}`, wordLineId, {}, () => (config.getLangMode() === 'vi' ? ['vi'] : ['vi', 'en']));
}

function enqueue(key, lineId, vars, languages) {
  // Asking again for the newest line while it is pending joins it, so repeated taps do not pile up.
  if (last?.key === key) return last.done;
  const mine = generation;
  const stale = () => mine !== generation;
  // Resolves early on cancel(), even while this line is still waiting behind another one.
  let release;
  const cancelled = new Promise((resolve) => { release = resolve; });
  const run = tail.then(() => (stale() ? undefined : playLine(lineId, vars, languages(), stale)))
    .catch((error) => console.warn('voice:', error));
  tail = run;
  const watcher = () => { if (stale()) release(); };
  cancelWatchers.add(watcher);
  const entry = { key };
  entry.done = Promise.race([run, cancelled]).finally(() => {
    cancelWatchers.delete(watcher);
    if (last === entry) last = null;
  });
  last = entry;
  return entry.done;
}

async function playLine(lineId, vars, languages, stale) {
  const line = config.lines[lineId];
  if (!line) { console.warn(`voice: unknown line ${lineId}`); return; }
  if (!listResolved) await ready;
  let spoke = false;
  for (const lang of languages) {
    if (stale()) return;
    if (!line[lang]) continue;
    const clip = clipNames(lineId, line, vars, lang).map((n) => config.audioIndex[n]).find(Boolean);
    if (!clip && !voices[lang]) continue; // silence, never the other language's voice
    if (spoke) await pause(GAP_MS);
    if (stale()) return;
    spoke = true;
    if (clip && await playClip(clip)) continue;
    if (stale() || !voices[lang]) continue;
    await playUtterance(fillText(config.lines, line, vars, lang), voices[lang]);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `start(finish)`; finishes on its callback, on cancel(), or after the time-out. */
function bounded(start, onTimeout) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stopCurrent = null;
      resolve(ok);
    };
    const timer = setTimeout(() => { onTimeout(); finish(false); }, TIMEOUT_MS);
    stopCurrent = () => { onTimeout(); finish(true); };
    start(finish);
  });
}

function playUtterance(text, voice) {
  const engine = synth();
  return bounded((finish) => {
    const utterance = new globalThis.SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = RATE;
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    speaking = utterance;
    engine.speak(utterance);
  }, () => engine.cancel());
}

/** True when the clip played (or was cancelled); false means "use the built-in voice instead". */
async function playClip(file) {
  let audio = null;
  const ok = await bounded((finish) => {
    player ??= new globalThis.Audio();
    audio = player;
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.src = `audio/${file}`;
    Promise.resolve(audio.play()).catch(() => finish(false));
  }, () => audio?.pause());
  if (audio) audio.onended = audio.onerror = null;
  publish(ok ? { clipsFound: state.clipsFound + 1 } : { clipsMissing: state.clipsMissing + 1 });
  return ok;
}
