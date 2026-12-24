/**
 * The only place the engine reads files. Same-origin, relative paths only: the service worker
 * serves them offline and the page's CSP blocks everything else.
 */
async function readJson(url, read) {
  const response = await read(url);
  if (!response.ok) throw new Error(`cannot load ${url}`);
  return response.json();
}

export async function loadContent(base = './', read = (url) => fetch(url)) {
  const json = (path) => readJson(`${base}${path}`, read);
  const [lines, audioIndex, curriculum, story, words, wardrobe] = await Promise.all([
    json('content/lines.json'), json('audio/index.json'), json('content/curriculum.json'),
    json('content/story.json'), json('content/words.json'), json('content/wardrobe.json'),
  ]);
  if (!curriculum.days.length) throw new Error('no days in the curriculum');
  const days = {};
  for (const entry of curriculum.days) days[entry.id] = await json(`content/${entry.file}`);

  // Maps are found by following exits. A way that opens later may have no map file yet.
  const maps = {};
  const queue = ['bedroom', ...Object.values(days).map((day) => day.place)];
  const required = new Set(queue);
  while (queue.length) {
    const id = queue.shift();
    if (id in maps) continue;
    try {
      maps[id] = await json(`content/maps/${id}.json`);
    } catch (error) {
      if (required.has(id)) throw error;
      continue;
    }
    for (const exit of maps[id].exits ?? []) queue.push(exit.to);
  }
  const bonus = await loadBonuses(curriculum.bonusDays, json);
  return { lines, audioIndex, curriculum, story, words, wardrobe, days, maps, bonus };
}

/**
 * Bonus days (contracts.js section 13): each entry's file goes in content.bonus[id]. A missing or
 * unreadable file, or one that is not that bonus, leaves it out with a warning, never a boot failure.
 */
async function loadBonuses(entries, json) {
  const bonus = {};
  for (const entry of Array.isArray(entries) ? entries : []) {
    try {
      if (typeof entry?.id !== 'string' || !/^bonus\/[\w-]+\.json$/.test(entry.file)) throw new Error('not a usable entry');
      const file = await json(`content/${entry.file}`);
      if (file?.id !== entry.id || !Array.isArray(file.steps)) throw new Error('not that bonus');
      bonus[entry.id] = file;
    } catch (error) {
      console.warn(`bonus ${entry?.id} left out: ${error.message}`);
    }
  }
  return bonus;
}

/** When the home certificate runs out, or null. Only asked for when a parent looks. */
export async function readCertExpiry(base = './', read = (url) => fetch(url)) {
  try {
    return (await readJson(`${base}cert-expiry.json`, read)).serverCertExpires ?? null;
  } catch {
    return null;
  }
}

/**
 * The game version the phone is running, for the parent corner: the 16-hex id in sw.js (the active
 * worker answers from its own cache, so this works offline). '\u2014' when unknown; never throws.
 */
export async function readVersion(base = './', read = (url) => fetch(url)) {
  try {
    const response = await read(`${base}sw.js`);
    if (!response.ok) return '\u2014';
    const found = /const VERSION = '([0-9a-f]{16})'/.exec(await response.text());
    return found ? found[1] : '\u2014';
  } catch {
    return '\u2014';
  }
}
