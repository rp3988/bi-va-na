/** One file per step kind (contracts.js item 6). */
import { run as say } from './say.js';
import { run as walkTo } from './walkTo.js';
import { run as useObject } from './useObject.js';
import { run as menuPick } from './menuPick.js';
import { run as gate } from './gate.js';
import { run as readLetter } from './readLetter.js';
import { run as hatchPet } from './hatchPet.js';
import { run as encounter } from './encounter.js';
import { run as fixSlot } from './fixSlot.js';
import { run as feedPet } from './feedPet.js';
import { run as buildReply } from './buildReply.js';
import { run as sticker } from './sticker.js';
import { run as fadeTo } from './fadeTo.js';
import { run as talk } from './talk.js';
import { run as join } from './join.js';
import { run as bedtime } from './bedtime.js';
import { run as help } from './help.js';
import { run as setback } from './setback.js';
import { run as stackTower } from './stackTower.js';
import { run as tapAction } from './tapAction.js';
import { run as earnCoins } from './earnCoins.js';
import { run as needWant } from './needWant.js';
import { run as showGoal } from './showGoal.js';
import { run as prosCons } from './prosCons.js';
import { run as saveOrSpend } from './saveOrSpend.js';
import { run as buyGoal } from './buyGoal.js';
import { run as bank } from './bank.js';
import { run as fixBike } from './fixBike.js';
import { run as getReady } from './getReady.js';
import { run as nameParts } from './nameParts.js';
import { run as scene } from './scene.js';
import { run as keepsake } from './keepsake.js';

export const STEPS = {
  say, walkTo, useObject, menuPick, gate, readLetter, hatchPet, encounter, fixSlot, feedPet,
  buildReply, sticker, fadeTo, talk, join, bedtime,
  help, setback, stackTower, tapAction,
  earnCoins, needWant, showGoal, prosCons, saveOrSpend, buyGoal, bank,
  fixBike, getReady, nameParts,
  // Bonus days only (contracts.js section 13; the checker refuses them in a curriculum day).
  scene, keepsake,
};
