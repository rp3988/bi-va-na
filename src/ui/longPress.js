/** A parent-only gesture: hold for 3 seconds. A short tap does nothing here. */
export const HOLD_MS = 3000;

export function onLongPress(node, action, ms = HOLD_MS) {
  let timer = null;
  let fired = false;
  const start = () => {
    if (timer !== null) return;
    fired = false;
    timer = setTimeout(() => {
      timer = null;
      fired = true;
      action();
    }, ms);
  };
  const stop = () => {
    clearTimeout(timer);
    timer = null;
  };
  const isKey = (event) => event.key === 'Enter' || event.key === ' ';
  node.addEventListener('pointerdown', (event) => {
    // A finger is captured by the element it lands on; let go, so sliding off is reported.
    if (node.hasPointerCapture?.(event.pointerId)) node.releasePointerCapture(event.pointerId);
    start();
  });
  // Belt and braces for phones that keep the capture: check where the finger is.
  node.addEventListener('pointermove', (event) => {
    const box = node.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) stop();
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) node.addEventListener(type, stop);
  node.addEventListener('keydown', (event) => {
    if (!isKey(event)) return;
    event.preventDefault();
    if (!event.repeat) start();
  });
  node.addEventListener('keyup', (event) => { if (isKey(event)) stop(); });
  // Letting go after a long press must not also count as a tap on the screen underneath.
  node.addEventListener('click', (event) => { if (fired) event.stopPropagation(); });
}
