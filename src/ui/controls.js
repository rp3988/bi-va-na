/**
 * D-pad, A, tap-to-walk and keyboard. `controls` setting: both (default), dpad only, tap only.
 * Holding a direction keeps walking.
 */
const KEYS = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
const A_KEYS = ['Enter', ' ', 'z', 'x'];

export function createControls({ dpad, buttonA, canvas, getSetting, onA, onTap, onStepKey }) {
  let held = null;
  const release = (dir) => { if (held === dir) held = null; };
  const usesPad = () => getSetting() !== 'tap';

  for (const button of dpad.querySelectorAll('button[data-d]')) {
    const dir = button.dataset.d;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (!usesPad()) return;
      held = dir;
      try { button.setPointerCapture(event.pointerId); } catch { /* the pointer already left */ }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, () => release(dir));
    }
    // Keyboard or screen-reader activation (no pointer): one step.
    button.addEventListener('click', (event) => { if (event.detail === 0 && usesPad()) onStepKey(dir); });
  }

  buttonA.addEventListener('click', () => onA());
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (getSetting() !== 'dpad') onTap(event);
  });

  addEventListener('keydown', (event) => {
    if (KEYS[event.key] && usesPad()) {
      held = KEYS[event.key];
      event.preventDefault();
    } else if (A_KEYS.includes(event.key) && !event.repeat) {
      // A focused button handles Enter and space by itself.
      if (event.target?.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return;
      event.preventDefault();
      onA();
    }
  });
  addEventListener('keyup', (event) => release(KEYS[event.key]));
  addEventListener('blur', () => { held = null; });

  return {
    held: () => held,
    release: () => { held = null; },
    apply() {
      dpad.hidden = !usesPad();
    },
  };
}
