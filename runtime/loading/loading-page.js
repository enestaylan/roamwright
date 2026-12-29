/**
 * The bar that shows how far a long job has come: "2 of 5 · Raising the cities" over a line two fifths full. It stands wherever the
 * page is waiting: in the title's column while that shows, in the middle of the page once it has gone, over a panel. A job that ends hands
 * the bar on, so that a chain of loads leaves no blank screen between them and is told as one, with one count (`arrival-count.js`); a job
 * that fails gives its place to one line that says so.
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
import { createArrivalCount } from './arrival-count.js';
import { runLoadingSteps } from './loading-steps.js';
import { escapeHtml } from '../pages/html-text.js';
import { addPageStyle, pageElement, themed, themedShare } from '../pages/page-theme.js';

/**
 * The bar's style: put into the page once, or written into its stylesheet. `--ld-text`, `--ld-ground` and `--ld-shadow` colour one that stands
 * on another ground than the page's own, as over a curtain that shows the title's light sky.
 */
export const LOADING_CSS = `
.ld-bar {
  position: fixed;
  left: 50%;
  top: 50%;
  z-index: 40;
  width: min(78cqw, 380px);
  transform: translate(-50%, -50%);
  pointer-events: none;
  text-align: center;
  font: 500 12.5px ${themed('font')};
  letter-spacing: 0.06em;
  color: var(--ld-text, ${themed('text')});
  text-shadow: var(--ld-shadow, 0 1px 4px #000);
}
/* a line of the title's column, so that the whole column stays centred */
.ld-bar.ld-inline {
  position: static;
  transform: none;
}
.ld-bar[hidden] {
  display: none;
}
/* over a panel: light letters on a quiet sheet of its own */
.ld-bar.ld-over {
  padding: 12px 18px;
  border: 1px solid ${themed('line')};
  border-radius: 12px;
  background: ${themedShare('ink', 88)};
  color: ${themed('text')};
  text-shadow: 0 1px 4px #000;
  --ld-ground: ${themedShare('text', 18)};
}
.ld-line {
  height: 4px;
  margin-top: 7px;
  border-radius: 2px;
  overflow: hidden;
  background: var(--ld-ground, ${themedShare('text', 16)});
}
.ld-line i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: ${themed('accent')};
  transform: scaleX(0); /* moved by the card alone: it goes on while a step holds the page */
  transform-origin: left;
  transition: transform 0.25s;
}
.ld-bar.ld-failed .ld-line {
  visibility: hidden;
}
`;

/**
 * The bar as HTML, hidden, with the ids by which a page's first script finds it (`load`, `load-text`, `load-bar`).
 *
 * @param {{ inline?: boolean, text?: string }} [options] `inline`: it stands in a column, and not at the middle of the page; `text`: what it
 *   says from the page's first bytes on, before any step; without one it is hidden until then.
 * @returns {string}
 */
export const loadingBarHtml = ({ inline = false, text = '' } = {}) =>
  `<div id="load" class="ld-bar${inline ? ' ld-inline' : ''}" role="status"${text ? '' : ' hidden'}><span id="load-text">${escapeHtml(text)}</span>` +
  '<div class="ld-line"><i id="load-bar"></i></div></div>';

/** What the bar says, each to be replaced by a world's own. */
export const LOADING_WORDS = Object.freeze({
  step: (step, steps, text) => `${step} of ${steps} · ${text}`,
  failed: text => `${text}: this could not be done`,
});

// How a bar goes on by itself: towards the step's end as a kettle cools, so that a step that takes longer than thought slows it and never stops it.
const GOES_ON = { lasts: 6, by: 'cubic-bezier(0.1, 0.6, 0.25, 1)' }; // how many times the time told; 1 - exp(-6 t), nearly

/**
 * Makes the loading bar, hidden until the first step.
 *
 * @param {object} [options]
 * @param {HTMLElement} [options.element] A bar that stands in the page's own markup already, so that it can be seen before any script
 *   runs (`loadingBarHtml`): its first `span` takes the words and its first `i` is what fills. Without it the bar is made, with its style. One that
 *   is `ld-inline` stands in its column while that shows and no panel covers it, else over the page, and comes back to its place.
 * @param {ReturnType<typeof createArrivalCount>} [options.count] What makes one count of the jobs that follow each other; with a `key` it goes
 *   on over the load of a page.
 * @param {number} [options.handOnMs=900] How long a finished job's bar waits for a job that takes it over.
 * @param {() => boolean} [options.isPanelOpen] Whether a panel lies under the bar now; it looks for an open `createPanelFrame` unless given.
 * @param {Partial<typeof LOADING_WORDS>} [options.words]
 * @param {HTMLElement} [options.mount]
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, show: (step: number, steps: number, text: string, options?: { over?: boolean, isLast?: boolean, full?: number, until?: number, within?: number }) => void,
 *   fail: (text: string) => void, lift: () => void, hide: () => void, handOn: () => void, hideHanded: () => void, hideOver: () => void,
 *   run: (steps: Array<[string, () => any]>, options?: object) => Promise<void>, dispose: () => void }} `show` moves the bar to a job's
 *   step, counted from 1, with `over` over a panel that is about to open; `isLast` is the count's (`createArrivalCount`): the job that ends an arrival; `full`, how full the bar is, for a job that knows, and `until`, how full it is at
 *   the step's end, which it nears by itself while the step runs, by the `within` milliseconds the step is thought to take; `lift` puts one that is shown over the page before its column fades;
 *   `handOn` ends a job that another may follow, and `hideHanded` takes the bar away where none did; `hideOver` hides one that
 *   stands over a panel, for when that panel shuts; `run` does the steps in turn, each after its words can be seen, and hands the bar on,
 *   or says which step failed and throws its error.
 */
export function createLoadingBar({
  element = null,
  count = createArrivalCount(),
  handOnMs = 900,
  isPanelOpen = null,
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
  const column = element.classList.contains('ld-inline') ? element.parentNode : null,
    after = element.nextSibling;
  isPanelOpen ??= () => !!doc.querySelector('.pf-panel:not([hidden])');
  let hiding = 0,
    isHanded = false;

  // In its column while that shows and nothing lies over it, else over the page.
  function stand(isAlone) {
    const host = isAlone && !column.hidden && !column.classList.contains('gone') ? column : doc.body;
    if (element.parentNode !== host) host.insertBefore(element, host === column ? after : null);
    element.classList.toggle('ld-inline', host === column);
  }

  function show(step, steps, text, { over = false, isLast = false, full, until = 0, within = 0 } = {}) {
    const all = count.step(step, steps, text, { isLast, full }),
      line = say.step(all.step, all.steps, text);
    write(line, all.share, { over, until, within });
    count.told(line);
  }
  function write(line, share, { over = false, until = 0, within = 0 } = {}) {
    clearTimeout(hiding);
    isHanded = false;
    const isOver = over || isPanelOpen();
    if (column) stand(!isOver);
    element.classList.remove('ld-failed');
    element.classList.toggle('ld-over', isOver);
    label.textContent = line;
    const goesOn = until > share && within > 0;
    fill.style.transition = goesOn ? `transform ${Math.round(GOES_ON.lasts * within)}ms ${GOES_ON.by}` : '';
    fill.style.transform = `scaleX(${goesOn ? until : share})`;
    element.hidden = false;
  }
  function fail(text) {
    count.end();
    write(text, 0);
    element.classList.add('ld-failed');
  }
  function hide() {
    clearTimeout(hiding);
    count.end();
    isHanded = false;
    element.hidden = true;
    element.classList.remove('ld-over');
  }
  function handOn() {
    clearTimeout(hiding);
    isHanded = true;
    hiding = setTimeout(hide, handOnMs);
  }
  async function run(steps, options = {}) {
    let doing = '';
    const progress = (step, of, text) => show(step, of, (doing = text));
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
    lift: () => void (column && !element.hidden && stand(false)),
    hide,
    handOn,
    hideHanded: () => void (isHanded && hide()),
    hideOver: () => void (element.classList.contains('ld-over') && hide()),
    run,
    dispose() {
      hide();
      if (isOwn) element.remove();
    },
  };
}
