// Turns on offline play. Contract: contracts.js item 8. Called once, after first paint.

export function registerOffline({ onReady, onUpdateWaiting } = {}) {
  const container = globalThis.navigator?.serviceWorker;
  // Plain http on another machine has no service workers: the game still runs, just not offline.
  if (!container) return;
  let told = false;
  const waiting = () => {
    // A first install has no controller: that is not an update.
    if (told || !container.controller) return;
    told = true;
    onUpdateWaiting?.();
  };
  const watch = (worker) => {
    if (!worker) return;
    worker.addEventListener('statechange', () => { if (worker.state === 'installed') waiting(); });
  };
  container.register(new URL('../../sw.js', import.meta.url).href).then((registration) => {
    if (registration.waiting) waiting();
    watch(registration.installing);
    registration.addEventListener('updatefound', () => watch(registration.installing));
  }).catch((error) => console.warn('offline: not available', error));
  // `ready` settles only once a worker is active, and it is only active if every file was stored.
  container.ready.then(() => onReady?.());
}
