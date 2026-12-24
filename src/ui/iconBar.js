/** Today's morning jobs as picture ticks. Drawn here so no words are needed. They are pictures to look
 * at, not buttons (owner yes 2026-12-23: the simpler option; the bar has no room for four 60 pt buttons). */
import { el } from './dom.js';

const ICONS = {
  bed: ['Gấp chăn', 'M2 18V6h3v7h17v5h-3v-3H5v3z M6 8h5v4H6z M12 9h10v3H12z'],
  wash: ['Đánh răng', 'M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z'],
  dress: ['Mặc áo', 'M8 3l4 2 4-2 6 5-3 4-2-1v10H7V11l-2 1-3-4z'],
  eat: ['Ăn sáng', 'M3 11h18a9 8 0 0 1-18 0z M8 3h2v5H8z M14 3h2v5h-2z M7 20h10v2H7z'],
};
const NS = 'http://www.w3.org/2000/svg';

export function createIconBar(root) {
  function showJobs(done) {
    root.replaceChildren(...Object.entries(ICONS).map(([job, [name, path]]) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const shape = document.createElementNS(NS, 'path');
      shape.setAttribute('d', path);
      svg.append(shape);
      const item = el('span', { className: done.has(job) ? 'job done' : 'job' }, svg);
      item.setAttribute('role', 'img');
      item.setAttribute('aria-label', done.has(job) ? `${name}: xong` : `${name}: chưa`);
      if (done.has(job)) item.append(el('span', { className: 'tick', text: '\u2713' }));
      return item;
    }));
  }
  /** The bar is out of sight (a bonus day has no morning jobs) or back. */
  showJobs.hide = (on) => { root.hidden = on; };
  return showJobs;
}
