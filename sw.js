// Offline cache (spec 8). The line below is rewritten by tools/make-precache.mjs.
const VERSION = '70e9e752f6f2aebb';

const PREFIX = 'bivana-';
const CACHE = `${PREFIX}${VERSION}`;
const at = (rel) => new URL(rel, self.registration.scope).href;

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function store(cache, rel, expected) {
  // 'reload' skips the browser's own cache, so an update really is the new file.
  const response = await fetch(at(rel), { cache: 'reload' });
  if (!response.ok || response.redirected) throw new Error(`precache failed: ${rel}`);
  // sw.js is listed with the hash of its unstamped form, so it cannot be compared here.
  if (rel !== 'sw.js') {
    const got = hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()));
    if (got !== expected) throw new Error(`precache changed while downloading: ${rel}`);
  }
  await cache.put(at(rel), response);
}

async function install() {
  const response = await fetch(at('precache.json'), { cache: 'reload' });
  if (!response.ok) throw new Error('precache list missing');
  const list = await response.json();
  if (list.version !== VERSION) throw new Error('precache list is from another version');
  const cache = await caches.open(CACHE);
  try {
    // Every file or nothing: one failure fails the install and the old version stays.
    await Promise.all(Object.entries(list.files).map(([rel, hash]) => store(cache, rel, hash)));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

async function activate() {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
  await self.clients.claim();
}

// Safari asks for sound files in pieces (Range) and refuses to play a whole-file reply to that.
async function inPieces(request, response) {
  const wanted = /^bytes=(\d*)-(\d*)$/.exec(request.headers?.get('range') ?? '');
  if (!wanted || (!wanted[1] && !wanted[2])) return response;
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const start = wanted[1] ? Number(wanted[1]) : Math.max(0, size - Number(wanted[2]));
  const end = wanted[1] && wanted[2] ? Math.min(Number(wanted[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'audio/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function answer(request) {
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  url.search = '';
  if (url.href === at('./')) url.href = at('index.html');
  const hit = await cache.match(url.href);
  if (hit) return inPieces(request, hit);
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode === 'navigate') {
      const home = await cache.match(at('index.html'));
      if (home) return home;
    }
    throw error;
  }
}

// No skipWaiting: a new version waits until the app is next launched, never reloading mid-play.
self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Nothing from another site is ever requested.
  if (new URL(request.url).origin !== self.location.origin) { event.respondWith(Response.error()); return; }
  if (request.method === 'GET') event.respondWith(answer(request));
});
