/**
 * The bar that shows how far a long job has come: "2 of 5 · Raising the cities" over a line two fifths full. It stands wherever the
 * page is waiting: in the title's column, in the middle of a dark page, over a panel. A job that ends hands the bar on, so that a chain
 * of loads leaves no blank screen between them, and a job that fails gives its place to one line that says so.
 *
 * ```js
 * const loading = createLoadingBar();
 * await loading.run([
 *   ['Laying the land', () => new Promise(done => setTimeout(done, 20))],
 *   ['Raising the houses', () => {}],
 * ]);
 * ```
 *
 * @level page
 * @need loading: the visitor sees what is being made and how far it has come
 * @module
 */
import { painted } from '../frames/frame-yield.js';
import { runLoadingSteps } from './loading-steps.js';
import { addPageStyle, pageElement, themed } from '../pages/page-theme.js';

/** The bar's style, put into the page once. `--ld-text`, `--ld-ground` and `--ld-shadow` colour one that stands on another ground. */
export const LOADING_CSS = `
.ld-bar {
  position: fixed;
  left: 50%;
  top: 50%;
  z-index: 40;
  width: min(78vw, 380px);
  transform: translate(-50%, -50%);
  pointer-events: none;
  text-align: center;
  font: 500 12.5px ${themed('font')};
  letter-spacing: 0.06em;
  color: var(--ld-text, ${themed('text')});
  text-shadow: var(--ld-shadow, 0 1px 4px #000);
}
.ld-bar.ld-inline {
  position: static;
  transform: none;
}
.ld-bar[hidden] {
  display: none;
}
.ld-bar.ld-over {
  padding: 12px 18px;
  border: 1px solid ${themed('line')};
  border-radius: 12px;
  background: ${themed('paper')};
}
.ld-line {
  height: 4px;
  margin-top: 7px;
  border-radius: 2px;
  overflow: hidden;
  background: var(--ld-ground, rgba(233, 226, 208, 0.16));
}
.ld-line i {
  display: block;
  width: 0;
  height: 100%;
  border-radius: 2px;
  background: ${themed('accent')};
  transition: width 0.25s;
}
.ld-bar.ld-failed .ld-line {
  visibility: hidden;
}
`;

/** What the bar says, each to be replaced by a world's own. */
export const LOADING_WORDS = Object.freeze({
  step: (step, steps, text) => `${step} of ${steps} · ${text}`,
  failed: text => `${text}: this could not be done`,
});

/**
 * Makes the loading bar, hidden until the first step.
 *
 * @param {object} [options]
 * @param {HTMLElement} [options.element] A bar that stands in the page's own markup already, so that it can be seen before any script
 *   runs: its first `span` takes the words and its first `i` the width. Without it the bar is made, with its style.
 * @param {number} [options.handOnMs=900] How long a finished job's bar waits for a job that takes it over.
 * @param {(element: HTMLElement, isOver: boolean) => void} [options.place] Puts the bar where it belongs at each step; `isOver` says that a
 *   panel is or will be under it. Unless given it stands in `mount`.
 * @param {() => boolean} [options.isPanelOpen] Whether a panel lies under the bar now.
 * @param {string} [options.overClass='ld-over'] The class of a bar over a panel.
 * @param {string} [options.failedClass='ld-failed'] The class of one whose job failed.
 * @param {Partial<typeof LOADING_WORDS>} [options.words]
 * @param {HTMLElement} [options.mount]
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, show: (step: number, steps: number, text: string, options?: { over?: boolean }) => void,
 *   fail: (text: string) => void, hide: () => void, handOn: () => void, hideHanded: () => void, hideOver: () => void,
 *   run: (steps: Array<[string, () => any]>, options?: object) => Promise<void>, dispose: () => void }} `show` moves the bar to a step,
 *   counted from 1; `handOn` ends a job that another may follow, and `hideHanded` takes the bar away where none did; `hideOver` hides one that
 *   stands over a panel, for when that panel shuts; `run` does the steps in turn, each after its words can be seen, and hands the bar on,
 *   or says which step failed and throws its error.
 */
export function createLoadingBar({
  element = null,
  handOnMs = 900,
  place = null,
  isPanelOpen = () => false,
  overClass = 'ld-over',
  failedClass = 'ld-failed',
  words = {},
  doc = element?.ownerDocument ?? globalThis.document,
  mount = doc.body,
} = {}) {
  const say = { ...LOADING_WORDS, ...words },
    isOwn = !element;
  if (isOwn) {
    addPageStyle(doc, 'ld-style', LOADING_CSS);
    const line = pageElement(doc, 'div', { className: 'ld-line' }, pageElement(doc, 'i'));
    element = pageElement(doc, 'div', { className: 'ld-bar', role: 'status', hidden: true }, pageElement(doc, 'span'), line);
    mount.append(element);
  }
  const label = element.querySelector('span'),
    fill = element.querySelector('i');
  let hiding = 0,
    isHanded = false;

  function show(step, steps, text, { over = false } = {}) {
    clearTimeout(hiding);
    isHanded = false;
    const isOver = over || isPanelOpen();
    place?.(element, isOver);
    element.classList.remove(failedClass);
    element.classList.toggle(overClass, isOver);
    label.textContent = say.step(step, steps, text);
    fill.style.width = `${(100 * step) / steps}%`;
    element.hidden = false;
  }
  function fail(text) {
    show(0, 1, '');
    element.classList.add(failedClass);
    label.textContent = text;
  }
  function hide() {
    clearTimeout(hiding);
    isHanded = false;
    element.hidden = true;
    element.classList.remove(overClass);
  }
  function handOn() {
    clearTimeout(hiding);
    isHanded = true;
    hiding = setTimeout(hide, handOnMs);
  }
  async function run(steps, options = {}) {
    let doing = '';
    const progress = (step, count, text) => show(step, count, (doing = text));
    try {
      await runLoadingSteps(steps, { progress, drawn: painted, ...options });
    } catch (error) {
      fail(say.failed(doing));
      throw error;
    }
    handOn();
  }
  return {
    element,
    show,
    fail,
    hide,
    handOn,
    hideHanded: () => void (isHanded && hide()),
    hideOver: () => void (element.classList.contains(overClass) && hide()),
    run,
    dispose() {
      hide();
      if (isOwn) element.remove();
    },
  };
}
