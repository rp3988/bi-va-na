/**
 * Shared contract, section 13: bonus days (docs/tet-bonus-spec.md section 16, DEC-KG-018). Types and
 * interface notes only, no logic. Split out of contracts.js (size rule); a change needs the senior dev's okay.
 */
/* ------------------------------------------------------------------ 13. Bonus days
 * KG-TET-0. Patterns and numbers are in src/engine/bonusIds.js; the agreed 2027 ids, dates, art
 * sizes and the checker's lists in tools/lib/tet-contract.mjs (tools only: the app names no content id). A bonus is OUTSIDE curriculum.days: it never moves a lesson, a coin,
 * a feed or lastNewDayDate. Every field below is optional: content without it plays as before.
 *
 * curriculum.json: bonusDays?: BonusEntry[]. loadContent puts each file's JSON in content.bonus[id];
 *   a missing or unreadable bonus file leaves that bonus out (console.warn), never a boot failure.
 * @typedef {{ id: string, file: string, opens: string, closes: string }} BonusEntry
 *   id matches BONUS_ID_PATTERN; file under 'bonus/'; opens and closes 'YYYY-MM-DD', inclusive.
 * content/bonus/<id>.json:
 * @typedef {{ id: string, title: { vi: string, en: string }, place: 'bedroom', special: [],
 *   letter: { lines: string[], slots: [], after?: string[] }, keepsake: { picture: string, letterLines: string[] },
 *   ui: { button: string, door: string, bookOpen: string, bookPlay: string }, steps: object[] }} BonusFile
 *   ui: the line ids the screens play by themselves for this bonus (button label and Book page name,
 *   the line said with the button, the Book page lines before and after it is played).
 *   special is always [] (createRun reads it). steps use only say, fadeTo, talk, tapAction, bedtime,
 *   buildReply (with `reply`), readLetter, scene, keepsake; never a coin, feed, bank or hatch step.
 *
 * Steps (bonus files only):
 * @typedef {{ do: 'scene', pet?: 'hidden'|'shown', add?: Array<{ sprite: string, at: Tile }>,
 *   remove?: string[], swap?: { from: string, to: string }, hideNpcs?: string[], showNpcs?: string[] }} SceneStep
 *   add places props with place() (props.js), so clearProps cleans them; remove and swap work on
 *   sprites placed by an earlier scene step. pet sets ctx.run.petHidden; hideNpcs/showNpcs edit
 *   ctx.run.hiddenNpcs (npc ids of the current map). Nothing is saved.
 * @typedef {{ do: 'keepsake', picture: string, line: string }} KeepsakeStep
 *   ui.showPicture(picture) (draws pic_<picture>), ctx.say(line), then the popup closes.
 *
 * Save (progress.js, done in KG-TET-0): bonusDone: string[], per child (PLAYED, not SHARED). Fresh [].
 *   At most BONUS_DONE_MAX ids, each matching BONUS_ID_PATTERN; anything else loads as [].
 *   Only finishBonus() ever writes it.
 *
 * The rule (src/state/bonus.js, pure):
 * isCalendarDate(text) -> boolean   DATE_PATTERN, a real day (no 30 Feb), and >= EARLIEST_DATE.
 * bonusView(entry, progress, today, { dayIds, assumeHatched = false }) -> { door, page, done }
 *   valid = entry and today, opens, closes all calendar dates and opens <= closes
 *   done  = progress.bonusDone is a list that includes entry.id
 *   hatched = assumeHatched || one of dayIds is in progress.daysDone (no dayIds: not hatched)
 *   not valid -> { door: false, page: done && hatched, done }   (a played envelope is never taken away)
 *   door = hatched && (opens <= today <= closes || progress.unlockAll)
 *   page = hatched && (done || today >= opens || progress.unlockAll)
 *   Never throws: null, undefined or junk anywhere gives { door: false, page: false, done: false }.
 *
 * The run (src/engine/runBonus.js):
 * createBonusContext({ content, bonusId, progress, ui, voice, world, save, rng }) -> ctx
 *   createContext() on structuredClone(progress) with day = content.bonus[bonusId], then: ctx.save is a
 *   no-op, ctx.feed() returns false and changes nothing, ctx.countStuck() touches only the copy,
 *   ctx.run.isBonus = true, ctx.run.bonusId, ctx.run.hatched = true, ctx.run.petHidden = true,
 *   ctx.run.hiddenNpcs = [], world.setDay(max(1, ctx.run.reached)). ctx.finishBonus() is the ONLY
 *   code that touches the real progress: adds bonusId to bonusDone once, then the real save().
 * runBonus(ctx) -> Promise<void>   clearProps, world.enter(place), ui.setDim(false), ui.bonusMode(true);
 *   runs steps with STEPS (unknown kind throws, like runDay); at the end ctx.finishBonus() and
 *   ctx.run.finished = true; ui.bonusMode(false) in a finally. Left half-way: nothing saved.
 * While ctx.run.isBonus, handleIdle (roam.js) answers nothing for exits, doors, morning-job objects,
 *   the parked bike and the bike button; talking to someone plays their default lines as usual.
 *
 * Screens (frontend):
 * ui.bonusMode(on: boolean)   hides (on) or shows again the coin row and the job icons.
 * startTap.finished({ state, onPlay, change, extras })   extras: Array<{ id, picture, label, onPlay }>; each is a
 *   picture button (pic_<keepsake.picture> inside the child's own theme frame, class BONUS_BUTTON_CLASS,
 *   label from ui.button) after "play again". state() is re-read on every redraw. ui.door is said
 *   after the end line each time the screen is drawn with a button.
 * bookPages(content, progress, { today, assumeHatched }) adds one page per bonus with view.page,
 *   before the pet's page; the play button only when deps.canPlayBonus() (the "day is over" screen
 *   is up and no day runs).
 * main.js: playBonus(id): ctx = createBonusContext(...), await runBonus(ctx), finishedScreen().
 *   switchTo: a bonus counts as not mid-day. Pet drawn only if hatched, not in the basket and not
 *   ctx.run.petHidden. render.js skips NPCs in ctx.run.hiddenNpcs. Bike button hidden in a bonus.
 *
 * Test link (devParams.js): ?dev=1&today=YYYY-MM-DD. Kept only if isCalendarDate. Then: the run is a
 *   test run (overridesSave includes 'today', nothing is saved); boot shows the "day is over"
 *   screen instead of starting a day; the bonus view uses dev.today and assumeHatched: true. Normal
 *   day unlock (pickDay) always keeps the real date, so the link never opens a lesson.
 *
 * Version line (parent corner): readVersion(base = './', read = fetch) in engine/loadContent.js ->
 *   Promise<string>: the 16-hex VERSION from sw.js (the active worker answers from its own cache, so
 *   it is the version really running), or '—' on no match or any error. Shown as one grey line with
 *   the plain label 'Phiên bản / Version' (parent-corner text, like the voice status; no line id).
 *   Passed to the parent corner like readExpiry.
 *
 * Art: every id in TET_ART with that size, in content/art/tet.txt. Call pictures match
 *   CALL_ART_PATTERN (call_ba, later call_ba_<face>). Kept colours: DEC-KG-016 (TET_KEEPS_COLOUR).
 */

export {};
