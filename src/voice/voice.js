// The only file that makes the game speak (spec 6). Contract: contracts.js item 2.
// Rule that matters most: Vietnamese is only ever spoken by a Vietnamese voice.

import { pickVoice } from './pickVoice.js';
import { clipNames, fillText } from './text.js';

const TIMEOUT_MS = 8000;
const CLIP_TIMEOUT_MS = 20000; // the longest recorded line is over 7 s, before any loading
const VOICE_WAIT_MS = 2000;
const GAP_MS = 400;
const RATE = 0.85;
// iOS: speech asked for right after synth.cancel() is cancelled with it, so wait before speaking.
const SETTLE_MS = 250;
const UNLOCK_KEY = '_unlock'; // a silent clip, played inside the first tap (tools/make-voices.mjs)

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
let inFlight = false; // a real line is with the speech engine (never the silent unlock one)
let settled = Promise.resolve(); // resolves once it is safe to speak after a cancel
let synthUnlocked = false;
let clipUnlocked = false;
let hasClips = { vi: false, en: false };
const cancelWatchers = new Set();
const listeners = new Set();

const synth = () => globalThis.speechSynthesis ?? null;

export function initVoice({ lines, audioIndex = {}, getLangMode } = {}) {
  cancel();
  config = { lines: lines ?? {}, audioIndex: audioIndex ?? {}, getLangMode: getLangMode ?? (() => 'vi-en') };
  voices = { vi: null, en: null };
  // A language with recorded clips is never "missing", whatever voices the phone has.
  const clipKeys = Object.keys(config.audioIndex);
  hasClips = { vi: clipKeys.some((k) => k.endsWith('.vi')), en: clipKeys.some((k) => k.endsWith('.en')) };
  state = { vi: hasClips.vi ? 'ok' : 'pending', en: hasClips.en ? 'ok' : 'pending', clipsFound: 0, clipsMissing: 0 };
  inFlight = false;
  settled = Promise.resolve();
  synthUnlocked = false;
  clipUnlocked = false;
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
  const has = (lang) => (voices[lang] || hasClips[lang] ? 'ok' : 'missing');
  publish({ vi: has('vi'), en: has('en') });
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
  unlockClips();
  const engine = synth();
  if (!engine) return;
  if (engine.getVoices().length) decide(); // re-check: a voice may have been downloaded since
  engine.resume?.();
  // Once is enough, and never on top of a line that is waiting to be said.
  if (synthUnlocked || engine.speaking || engine.pending) return;
  synthUnlocked = true;
  // An empty, silent utterance: nothing is heard, so no language is ever read by the wrong voice.
  const utterance = new globalThis.SpeechSynthesisUtterance('');
  const voice = voices.vi ?? voices.en;
  if (voice) utterance.voice = voice;
  utterance.volume = 0;
  engine.speak(utterance);
}

/** iOS lets an audio element play later only if it was started inside a tap. */
function unlockClips() {
  if (!Object.keys(config.audioIndex).length || !globalThis.Audio) return;
  player ??= new globalThis.Audio();
  if (clipUnlocked || stopCurrent) return; // never cut off a line that is playing
  const silence = config.audioIndex[UNLOCK_KEY];
  if (!silence) { player.load?.(); return; }
  clipUnlocked = true;
  player.src = `audio/${silence}`;
  // The first real line replaces it, which rejects this play(); only a refusal means "try again".
  Promise.resolve(player.play()).catch((error) => { if (error?.name === 'NotAllowedError') clipUnlocked = false; });
}

export function cancel() {
  generation += 1;
  for (const watcher of cancelWatchers) watcher();
  const stop = stopCurrent;
  stopCurrent = null;
  stop?.();
  stopSynth();
  tail = Promise.resolve();
  last = null;
}

/** Cancels only a line the engine is really saying: an idle cancel() on iOS kills the next one. */
function stopSynth() {
  const engine = synth();
  if (!engine || !inFlight || !(engine.speaking || engine.pending)) return;
  inFlight = false;
  engine.cancel();
  settled = pause(SETTLE_MS);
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
  const wanted = languages.filter((lang) => line[lang]).map((lang) => (
    [lang, clipNames(lineId, line, vars, lang).map((n) => config.audioIndex[n]).find(Boolean)]));
  // Clips need no device voice, so only a line without one waits for the voice list.
  if (!listResolved && wanted.some(([, clip]) => !clip)) await ready;
  let spoke = false;
  for (const [lang, clip] of wanted) {
    if (stale()) return;
    if (!clip && !voices[lang]) continue; // silence, never the other language's voice
    if (spoke) await pause(GAP_MS);
    if (stale()) return;
    spoke = true;
    if (clip && await playClip(clip)) continue;
    if (stale()) continue;
    if (!listResolved) await ready;
    if (!voices[lang]) continue;
    await settled;
    if (stale()) continue;
    await playUtterance(fillText(config.lines, line, vars, lang), voices[lang]);
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `start(finish)`; finishes on its callback, on cancel(), or after the time-out. */
function bounded(start, onTimeout, timeout = TIMEOUT_MS) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stopCurrent = null;
      resolve(ok);
    };
    const timer = setTimeout(() => { onTimeout(); finish(false); }, timeout);
    stopCurrent = () => { onTimeout(); finish(true); };
    start(finish);
  });
}

async function playUtterance(text, voice) {
  const engine = synth();
  inFlight = true;
  await bounded((finish) => {
    const utterance = new globalThis.SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = RATE;
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    speaking = utterance;
    engine.speak(utterance);
  }, stopSynth);
  inFlight = false;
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
  }, () => audio?.pause(), CLIP_TIMEOUT_MS);
  if (audio) audio.onended = audio.onerror = null;
  publish(ok ? { clipsFound: state.clipsFound + 1 } : { clipsMissing: state.clipsMissing + 1 });
  return ok;
}
