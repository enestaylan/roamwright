/**
 * A panel whose contents are a part of their own (a wiki, a graph, a map, a long list), fetched when the panel first opens: the bar over it
 * while they are on their way, a line in it where they did not come, and the drawing told too where the first one takes a moment.
 *
 * ```js
 * const frame = createPanelFrame({ title: 'What happened here', onOpen: () => stories.open() }),
 *   stories = createFetchedPanel({
 *     frame,
 *     fetch: async () => ['The flood', 'The long night'], // a module of its own, by `import()`
 *     draw: list => frame.body.replaceChildren(list.join(', ')),
 *     bar: createLoadingBar(),
 *     words: { loading: 'Loading the stories', failed: 'The stories did not arrive. Close this and open it to try again.' },
 *   });
 * frame.open();
 * ```
 *
 * @level page
 * @need a panel that is fetched when it first opens, with the wait told and a failure too
 * @module
 */
import { createFetchedPart } from './fetched-part.js';
import { pageElement } from '../pages/page-theme.js';

/** What is said of a panel that is fetched, each to be replaced by its own: on the bar, and in the panel. */
export const FETCHED_PANEL_WORDS = Object.freeze({
  loading: 'Loading the page',
  waiting: '', // in the panel itself, under the bar
  drawing: '', // the second step of the bar, over the first drawing; none unless given
  failed: 'This did not arrive. Close it and open it to try again.',
});

/**
 * @template Part
 * @param {object} options
 * @param {{ body: HTMLElement, isOpen: () => boolean }} options.frame The panel.
 * @param {() => Promise<Part>} options.fetch Fetches what stands in it and makes it. One that failed is fetched again at the next opening.
 * @param {() => Part | null} [options.here] Gives it where it came by another way, as one made ahead in an idle moment.
 * @param {(part: Part) => void} [options.draw] Draws it, each time the panel opens.
 * @param {{ show: (step: number, steps: number, text: string, options: { over: boolean }) => void, hide: () => void, hideOver: () => void,
 *   handOn: () => void, hideHanded: () => void }} options.bar The page's loading bar (`createLoadingBar`). What the part waits for as it
 *   is first drawn goes on in the same count.
 * @param {Partial<typeof FETCHED_PANEL_WORDS>} [options.words]
 * @param {(kind: 'error', text: string) => void} [options.log] The page's log.
 * @param {(act: () => void) => void} [options.nextFrame]
 * @returns {{ readonly isHere: boolean, open: () => void, use: (ask: (part: Part) => void) => void }} `open` is what the panel does as it
 *   opens; `use` does something else with what stands in it, once it is here and the panel is still open; `isHere` tells whether it is.
 */
export function createFetchedPanel({
  frame,
  fetch,
  here,
  draw = () => {},
  bar,
  words = {},
  log = () => {},
  nextFrame = act => requestAnimationFrame(act),
}) {
  const say = { ...FETCHED_PANEL_WORDS, ...words };
  let line = null,
    isDrawn = false,
    isHandedOn = false;
  function tell(text) {
    line?.remove();
    line = text ? pageElement(frame.body.ownerDocument, 'p', { className: 'pf-note', textContent: text }) : null;
    if (line) frame.body.append(line);
  }
  const part = createFetchedPart({
    ...{ fetch, here },
    isWanted: frame.isOpen,
    onWait(isWaiting) {
      tell(isWaiting ? say.waiting : '');
      if (isWaiting) bar.show(1, say.drawing ? 2 : 1, say.loading, { over: true });
      else if ((isHandedOn = frame.isOpen())) bar.handOn();
      else bar.hide();
    },
    onFail(error) {
      isHandedOn = false;
      bar.hide();
      tell(say.failed);
      log('error', `${say.loading}: it could not be fetched: ${error.message}`);
    },
  });
  // The bar stands over the panel for the frame of the first drawing.
  function drawIt(made) {
    if (say.drawing && !isDrawn) {
      bar.show(2, 2, say.drawing, { over: true });
      nextFrame(() => bar.hideOver());
    }
    isDrawn = true;
    draw(made);
  }
  // The bar goes once the part is drawn, unless the part has taken it over for a wait of its own.
  const use = ask =>
    part.use(made => {
      ask(made);
      if (isHandedOn) bar.hideHanded();
      isHandedOn = false;
    });
  return {
    get isHere() {
      return part.isHere;
    },
    open: () => use(drawIt),
    use,
  };
}
