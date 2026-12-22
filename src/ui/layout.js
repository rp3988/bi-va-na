/** Sizes the canvas to the largest sharp scale and stops iOS zoom gestures. */
import { screenScale, VIEW_W, VIEW_H } from '../world/camera.js';

/** Height kept for the controls, plus the case's own edges and the gaps around it. */
const RESERVED = 290;

export function fitScreen(screen, { frame, iconBar }) {
  const style = getComputedStyle(frame);
  const inner = frame.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const height = Math.max(VIEW_H, inner - iconBar.offsetHeight - RESERVED);
  const scale = screenScale(frame.clientWidth, height, window.devicePixelRatio || 1);
  screen.style.width = `${VIEW_W * scale}px`;
  screen.style.height = `${VIEW_H * scale}px`;
}

export function blockZoom(doc) {
  for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
    doc.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  }
}
