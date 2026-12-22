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

export const STEPS = {
  say, walkTo, useObject, menuPick, gate, readLetter, hatchPet, encounter, fixSlot, feedPet,
  buildReply, sticker, fadeTo, talk, join, bedtime,
};
