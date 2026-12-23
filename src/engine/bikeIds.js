/**
 * The bike's shared ids and numbers (contracts.js section 12; docs/bike-mini-spec.md, DEC-KG-017).
 * Ids and numbers only, no words: the text is in content/lines.json and content/words.json.
 * Frozen after the KG-BIKE-T0 commit; a change needs the senior dev's okay.
 */

/** Riding step time in ms. Walking is STEP_MS = 170 in world.js; 115 is about 1.5x (owner Q2). */
export const STEP_MS_RIDE = 115;

/** The speaker code for Ba (the father). 'BA' is already Bà. */
export const DAD = 'DAD';

/** At most this many parts glow in one "name the parts" visit (spec 5). */
export const REPLAY_MAX = 4;

/** Pet stages that fly beside the bike; every earlier stage sits in the front basket (spec 4). */
export const PET_FLIES = ['winged', 'glider'];

/**
 * The 9 part words and 7 gear words (spec 2). The text and tone marks live in content/words.json
 * (kind 'part'); tools/lib/bike-words.mjs holds the agreed text for the content track and the tests.
 */
export const PART_WORDS = ['p_bom', 'p_vo_xe', 'p_sen', 'p_ban_dap', 'p_banh_xe', 'p_oc', 'p_tay_lai', 'p_thang',
  'p_yen_xe'];
export const GEAR_WORDS = ['g_non', 'g_goi', 'g_khuyu', 'g_bao_tay', 'g_giay', 'g_den', 'g_chuong'];

/**
 * The full get-ready, in order (spec 3). `art` is the tap target, `on` what it shows once tapped
 * (null: it simply goes on the child). `line` is spoken after the word card, or null.
 * The strap clip has no word card of its own (word null); it follows the helmet.
 */
export const GEAR_STEPS = [
  { word: 'g_non', art: 'gear_helmet', on: null, line: 'gr_helmet' },
  { word: null, art: 'gear_strap0', on: 'gear_strap1', line: 'gr_strap' },
  { word: 'g_goi', art: 'gear_knee', on: null, line: null },
  { word: 'g_khuyu', art: 'gear_elbow', on: null, line: null },
  { word: 'g_bao_tay', art: 'gear_gloves', on: null, line: null },
  { word: 'g_giay', art: 'gear_shoes', on: null, line: 'gr_shoes' },
  { word: 'g_den', art: 'gear_light0', on: 'gear_light1', line: null },
  { word: 'g_chuong', art: 'gear_bell0', on: 'gear_bell1', line: 'gr_light_bell' },
];

/** What "name the parts" may glow: the 9 parts and the 2 gear items fixed on the bike (spec 5). */
export const REPLAY_WORDS = [...PART_WORDS, 'g_den', 'g_chuong'];

/** Line ids the engine plays by itself (not named in a day file). */
export const BIKE_LINE = {
  gearIntro: 'gr_intro', gearAll: 'gr_all', getOff: 'bk_off', safety: 'bk_safety',
  replayIntro: 'pt_intro', replayEnd: 'pt_end',
};

/* The lines that d012.json and story.json name are listed in tools/lib/bike-words.mjs, not here:
 * the engine names only the lines it plays by itself. */

/**
 * Every new art id with its size [width, height] (spec 7). Frames are separate ids (`ride_front1`),
 * like `kid_front1`; side views face right and are mirrored for left, like the kid.
 * Files: bike.txt for all of them except the dad_* frames (people.txt) and portrait_DAD (portraits.txt).
 */
const S = [16, 16];
const P = [32, 32];
const views = (prefix) => ['front', 'back', 'side'].flatMap((v) => [`${prefix}_${v}0`, `${prefix}_${v}1`]);
export const BIKE_ART = Object.fromEntries([
  ...views('ride').map((id) => [id, S]),
  ...views('ride_pet').map((id) => [id, S]),
  ...['bike_parked', 'bike_flat', 'bike_tyre1', 'bike_tyre2', 'bike_ok', 'chain_off', 'chain_on', 'pedal0', 'pedal1',
    'bolt0', 'bolt1', 'brake0', 'brake1', 'seat0', 'seat1', 'pump'].map((id) => [id, S]),
  ...['gear_helmet', 'gear_strap0', 'gear_strap1', 'gear_knee', 'gear_elbow', 'gear_gloves', 'gear_shoes',
    'gear_light0', 'gear_light1', 'gear_bell0', 'gear_bell1'].map((id) => [id, S]),
  ['pic_gear_all', P],
  ['bike_diagram', [64, 48]],
  ...['bom', 'vo', 'sen', 'ban_dap', 'banh_xe', 'oc', 'tay_lai', 'thang', 'yen', 'non_bh', 'goi', 'khuyu',
    'bao_tay', 'giay', 'den', 'chuong', 'fixbike', 'ride'].map((id) => [`pic_${id}`, P]),
  ...views('dad').map((id) => [id, S]),
  ['portrait_DAD', [48, 48]],
]);

/**
 * Art drawn in the playing child's guarded colour: the `S` legend letter is `@shirt` (the kid's
 * token), filled through guardColor(). Everything else uses fixed neutral colours, and the word
 * pictures (pic_*) must stay neutral because both children see them.
 */
export const CHILD_COLOURED = [...views('ride'), ...views('ride_pet'), 'bike_parked', 'bike_flat', 'bike_tyre1',
  'bike_tyre2', 'bike_ok', 'gear_helmet', 'gear_strap0', 'gear_strap1', 'gear_knee', 'gear_elbow', 'gear_gloves',
  'gear_shoes', 'bike_diagram'];

/** The bike button in #iconbar (index.html). Shown only when contracts.js 12 says so. */
export const BIKE_BUTTON_ID = 'btnBike';
