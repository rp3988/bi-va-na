/** Boot: load content and art, start screens, the frame loop, pause and resume. */
import * as gfx from './gfx/index.js';
import * as voice from './voice/voice.js';
import { registerOffline } from './offline/register.js';
import { loadContent } from './engine/loadContent.js';
import { pickDay, endLine } from './state/unlock.js';
import { createMinuteCounter } from './state/minutes.js';
import { createContext } from './engine/context.js';
import { runDay, today } from './engine/runDay.js';
import { createBonusContext, runBonus } from './engine/runBonus.js';
import { isOpen } from './engine/roam.js';
import { LINE } from './engine/lineIds.js';
import { loadProgress, saveProgress, freshProgress, switchChild } from './state/progress.js';
import { readDevParams, overridesSave } from './state/devParams.js';
import { createWorld } from './world/world.js';
import { drawWorld, gateMarks } from './world/render.js';
import { createMap, exitToward } from './world/grid.js';
import { passesGate } from './engine/wardrobe.js';
import { tapToTarget } from './world/camera.js';
import { createUI } from './ui/ui.js';
import { bikeButtonShown, petInBasket } from './engine/bike.js';
import { applyTheme, themedGfx, accentFor } from './ui/theme.js';
import { createControls } from './ui/controls.js';
import { createStartScreens } from './ui/startTap.js';
import { sayGoOn, sayIAm } from './ui/greeting.js';
import { fitScreen, blockZoom } from './ui/layout.js';
import { bonusDate, bonusExtras, doorLines, playFromTap, bootsToFinished, midDay, frameRules } from './ui/bonusDoor.js';

const IDLE_MS = 20000;
const byId = (id) => document.getElementById(id);
// Set just before the page reloads for a changed child: the day goes on at the wardrobe.
const AT_WARDROBE = '#wardrobe';
const OFFLINE_READY = 'Sẵn sàng chơi khi không có mạng \u2713';

async function boot() {
  const dev = readDevParams(location.search);
  let progress = dev.reset ? freshProgress() : loadProgress();
  if (dev.gender) progress = switchChild(progress, dev.gender);
  for (const key of ['langMode', 'feeds']) if (dev[key] !== undefined) progress[key] = dev[key];
  const testRun = overridesSave(dev);
  const save = () => { if (!testRun) saveProgress(progress); };
  const atWardrobe = location.hash === AT_WARDROBE;
  if (atWardrobe) history.replaceState(null, '', location.pathname + location.search);

  const theme = () => applyTheme(document.documentElement, progress.gender);
  theme();

  const [content] = await Promise.all([loadContent('./'), gfx.loadArt('./')]);
  voice.initVoice({ lines: content.lines, audioIndex: content.audioIndex, getLangMode: () => progress.langMode });

  const maps = Object.fromEntries(Object.entries(content.maps).map(([id, data]) => [id, createMap(data)]));
  const world = createWorld(maps);
  let ctx = null;
  const getKid = () => (ctx ? ctx.kidLook() : { gender: 'boy', colorHex: content.wardrobe.palettes.boy[0].hex, outfit: null });
  let controls = null;
  // Reloading is the clean way to drop one child's day (or everything) and begin again.
  function reload(hash = '') {
    history.replaceState(null, '', location.pathname + hash);
    location.reload();
  }
  function switchTo(gender) {
    const wasMidDay = midDay(ctx);
    progress = switchChild(progress, gender);
    save();
    reload(wasMidDay ? AT_WARDROBE : '');
  }
  const overScreenUp = () => byId('start').classList.contains('finished') && !byId('start').hidden;
  const ui = createUI({
    byId, content, gfx, voice, getKid,
    holdMs: dev.holdMs,
    getLangMode: () => progress.langMode,
    setLangMode: (mode) => { progress.langMode = mode; save(); },
    getProgress: () => progress,
    // The language button says the "day is over" line again when that screen is up.
    getEndLine: () => (overScreenUp()
      ? endLine(content.curriculum, progress, pickDay(content.curriculum, progress, today()).isNew) : null),
    getFixed: () => ctx?.run.fixed ?? new Set(),
    // The bonus day: the Book offers it only while the "day is over" screen is up, with the same date rule.
    canPlayBonus: overScreenUp,
    playBonus: playFromTap(voice, playBonus, showError),
    bonusDate: () => bonusDate(dev, today()),
    settings: {
      set(name, value) {
        progress[name] = value;
        save();
        if (name === 'controls') controls.apply();
        if (name === 'langMode') ui.drawLanguage();
        if (name === 'unlockAll') redrawFinished?.();
      },
      changeChild: () => switchTo(progress.gender === 'girl' ? 'boy' : 'girl'),
      reset() {
        progress = freshProgress();
        save();
        reload();
      },
    },
  });
  const screens = createStartScreens({ start: byId('start'), tapStart: byId('tapstart') }, {
    gfx, ...content, holdMs: dev.holdMs, getLangMode: () => progress.langMode,
  });
  let redrawFinished = null;

  const pointers = themedGfx(gfx, () => progress.gender);
  const canvas = byId('cv');
  const context = canvas.getContext('2d');
  let camera = { x: 0, y: 0 };
  const bikeButton = byId('btnBike');
  bikeButton.addEventListener('click', () => { idle = 0; world.requestBike(); });
  let paused = true;
  let idle = 0;
  const countPlay = createMinuteCounter(() => {
    progress.minutesPerDay[today()] = (progress.minutesPerDay[today()] ?? 0) + 1;
    save();
  });

  controls = createControls({
    dpad: byId('dpad'),
    buttonA: byId('btnA'),
    canvas,
    getSetting: () => progress.controls,
    onA: () => { idle = 0; if (!ui.advance()) world.pressA(); },
    onTap: (event) => {
      idle = 0;
      // A tap on the picture also moves a line on, like a tap on the box (and is held back the same way).
      if (!ui.tapAdvance()) world.tap(tapToTarget(event, canvas.getBoundingClientRect(), camera, world.map?.tapTargets() ?? []), performance.now());
    },
    onStepKey: (dir) => { idle = 0; if (world.active && !world.move && !ui.covered()) { world.stop(); world.step(dir); } },
  });
  controls.apply();
  blockZoom(document);
  const fit = () => fitScreen(byId('screen'), { frame: byId('frame'), iconBar: byId('iconbar') });
  addEventListener('resize', fit);
  fit();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (!paused && !ui.covered() && ctx && world.map) {
      const held = controls.held();
      world.update(dt, held, now);
      if (held) idle = 0;
      if (!ctx.run.finished) countPlay(dt);
      if (world.active) {
        idle += dt;
        if (idle > IDLE_MS) { idle = 0; voice.speak(LINE.arrow, ctx.vars()); }
      } else idle = 0;
      // The bike button shows only when every rule holds; it is a picture, never text.
      const basket = petInBasket(ctx);
      const rules = frameRules(ctx.run, {
        basket,
        bikeShown: bikeButtonShown(ctx),
        // On the hub map, the way to today's place blinks.
        pulse: world.map.id !== ctx.day.place ? exitToward(world.maps, world.map.id, ctx.day.place)?.at ?? null : null,
      });
      const showBike = rules.showBike;
      if (bikeButton.hidden === showBike) bikeButton.hidden = !showBike;
      const look = ctx.kidLook();
      // Before the pet can fly it rides in the front basket (ride_pet_*), and Ba walks behind the child.
      camera = drawWorld(context, world, pointers, {
        accent: accentFor(progress.gender),
        kid: (dir, step) => gfx.sprite('kid', { ...look, dir, frame: step }),
        look: { gender: look.gender, colorHex: look.colorHex },
        ride: {
          child: (dir, step) => gfx.sprite(basket ? 'ride_pet' : 'ride', { ...look, dir, frame: step }),
          dad: (dir, step) => gfx.sprite('dad', { dir, frame: step }),
        },
        pet: rules.showPet ? ctx.stage().sprite : null,
        hiddenNpcs: rules.hiddenNpcs,
        marks: [
          ...gateMarks(world.map, (needs) => passesGate(ctx.run.outfit, needs), (exit) => isOpen(ctx, exit)),
          ...ctx.run.marks,
        ],
        pulse: rules.pulse,
        rain: ctx.day.weather === 'rain' && world.map.id !== 'bedroom',
      }, now);
    }
    requestAnimationFrame(frame);
  }

  // iPhone: sound needs a tap again after the app comes back.
  let resuming = false;
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') {
      paused = true;
      controls.release();
      ui.closeSheets();
      voice.cancel();
      save();
      return;
    }
    // The date may have changed while the game was away.
    if (!byId('start').hidden) redrawFinished?.();
    if (!ctx || resuming || !byId('tapstart').hidden) return;
    resuming = true;
    await screens.tapStart(() => voice.unlockFromTap());
    resuming = false;
    last = performance.now();
    paused = false;
    ui.replay();
  });

  const offlineNode = byId('offline-status');
  const pick = () => pickDay(content.curriculum, progress, today());
  const overState = () => {
    const { isNew } = pick();
    return { isNew, line: endLine(content.curriculum, progress, isNew) };
  };
  function finishedScreen() {
    redrawFinished = screens.finished({
      state: overState,
      extras: bonusButtons,
      change: change(),
      onPlay({ replay }) {
        voice.unlockFromTap();
        // "Play again" repeats the last finished day even when a new one is open.
        play(replay ? content.curriculum.days.findLast((d) => progress.daysDone.includes(d.id))?.id : pick().id)
          .catch(showError);
      },
    });
    voice.speak(overState().line, {});
    // The door line, said after the end line each time the screen comes up with a button.
    for (const door of doorLines(bonusButtons())) voice.speak(door, {});
  }
  /** The picture buttons for today, asked again on every redraw (the date can change while the app is open). */
  const bonusButtons = () => bonusExtras(content, progress, bonusDate(dev, today()), playFromTap(voice, playBonus, showError));
  /** The bonus day (never saved as a lesson): its own context, then back to "day is over". */
  async function playBonus(id) {
    byId('start').hidden = true;
    byId('start').classList.remove('finished');
    redrawFinished = null;
    ui.closeSheets();
    ctx = createBonusContext({ content, bonusId: id, progress, ui, voice, world, save });
    paused = false;
    await runBonus(ctx);
    finishedScreen();
  }
  async function play(dayId, options) {
    const day = content.days[dayId ?? pick().id];
    redrawFinished = null;
    ctx = createContext({ content, day, progress, ui, voice, world, save });
    paused = false;
    await runDay(ctx, options);
    finishedScreen();
  }

  // The parent's switch (hold the title).
  function change() {
    if (!progress.gender) return null;
    return { to: progress.gender === 'boy' ? 'girl' : 'boy', onSwitch: switchTo };
  }
  const first = screens.tapStart(() => {
    voice.unlockFromTap();
    return sayGoOn(voice, { gender: progress.gender, isNew: pick().isNew });
  }, { offlineNode, change: change() });

  // After the first paint, so caching never delays the start screen.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    registerOffline({
      onReady: () => { offlineNode.textContent = OFFLINE_READY; offlineNode.hidden = false; },
      onUpdateWaiting: () => {},
    });
  }));
  requestAnimationFrame(frame);

  await first;
  byId('frame').append(offlineNode);
  offlineNode.classList.add('tucked');
  if (!progress.gender) {
    voice.speak(LINE.pick, {});
    const gender = await screens.pickChild(LINE.pick, (choice) => {
      voice.unlockFromTap();
      return sayIAm(voice, choice);
    });
    progress = switchChild(progress, gender);
    theme();
  }
  save();
  // Nothing new to play: wait on "play again" instead of restarting a day by itself.
  if (bootsToFinished(dev, pick().isNew)) finishedScreen();
  else await play(undefined, atWardrobe ? { jobs: ['bed', 'wash'] } : {});
}

function showError(error) {
  console.error(error);
  const box = byId('tapstart');
  const message = document.createElement('p');
  message.textContent = 'Chưa mở được trò chơi. Hãy đóng rồi mở lại.';
  box.replaceChildren(message);
  box.hidden = false;
}

boot().catch(showError);
