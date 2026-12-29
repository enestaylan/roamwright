/**
 * The one loading bar of a page whose jobs follow each other, from the choice of a land to the moment the visitor stands there: whoever does a
 * part of the way tells its own steps, and the bar counts them as one.
 *
 * ```js
 * const progress = createPageProgress({ element: () => document.getElementById('load'), key: 'haven:arrival', stepsTo: () => 6 });
 * progress.begin('Preparing the north', 'north'); // 1 of 6 · Preparing the north
 * progress.show(1, 2, 'Raising the towns'); // 2 of 6: another job, the same count
 * progress.handOn(); // the next job takes the bar over, with no blank between
 * ```
 *
 * @level page
 * @need one loading bar for all the jobs of an arrival
 * @module
 */
import { createArrivalCount } from './arrival-count.js';
import { createLoadingBar } from './loading-page.js';

/**
 * @param {object} options
 * @param {() => HTMLElement | null} options.element Finds the bar in the page's own markup (`loadingBarHtml`), when it is first wanted; where there is
 *   none, nothing is shown.
 * @param {string | null} [options.key] Under which the count is kept for the next page (`createArrivalCount`).
 * @param {(land: string, before: number, last: number) => number} [options.stepsTo] How many steps the whole way to a land has, with those
 *   before it is raised and those after.
 * @returns {object} `show(step, steps, text, { over, isLast })` shows the bar or moves it on: the step under way, from 1, and how many the job has;
 *   `over` lays it over a panel that is about to open; `isLast` says that the visitor stands there once this job is done, and `showLast(step, steps,
 *   text)` says it for a journey or a scene made ready. `begin(text, land, { before, last })` shows the first step of a way, with all
 *   that are to come; without the two this is the last step on the page that is left, and a journey ends the way.
 *   `lift()` moves the bar out of a title that fades; `fail(text)` gives its place to a word that the job could not be done; `hide()` takes it
 *   away at once, `handOn()` ends a job that another may follow, `hideHanded()` takes it away where none did, and `hideOver()` where it stands
 *   over a panel that shuts. `waitOver(text)` gives a function that shows a wait over a panel, or hides it.
 */
export function createPageProgress({ element, key = null, stepsTo = (_, before, last) => before + last }) {
  let made = null;
  function bar() {
    const stands = element();
    if (stands) made ??= createLoadingBar({ element: stands, count: createArrivalCount({ key }) });
    return made;
  }
  const show = (step, steps, text, options) => bar()?.show(step, steps, text, options),
    hide = () => bar()?.hide();
  return {
    show,
    hide,
    begin: (text, land, { before = 2, last = 2 } = {}) => show(1, stepsTo(land, before, last), text),
    showLast: (step, steps, text) => show(step, steps, text, { isLast: true }),
    lift: () => bar()?.lift(),
    fail: text => bar()?.fail(text),
    handOn: () => bar()?.handOn(),
    hideHanded: () => bar()?.hideHanded(),
    hideOver: () => bar()?.hideOver(),
    waitOver: text => isWaiting => (isWaiting ? show(1, 1, text, { over: true }) : hide()),
  };
}
