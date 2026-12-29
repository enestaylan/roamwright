/**
 * The ways into a world from a title that stands in the page's own markup (`titleHtml`), where it is seen before any script has run: its
 * buttons, the bar that shows the world being made once one is pressed, and the title's end. `createWorldTitle` makes a title and gives it
 * these.
 *
 * ```js
 * document.body.insertAdjacentHTML('beforeend', titleHtml({ name: 'Haven', ways: [{ name: 'Enter' }] }));
 * const title = createTitleWays({ element: document.getElementById('title'), ways: [{ name: 'Enter', steps: [['The land', () => {}]] }] });
 * title.choose('Enter'); // what a click on the button does
 * ```
 *
 * @level page
 * @need a title of the page's own markup that leads into the world
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { pageElement } from '../pages/page-theme.js';
import { createLoadingBar } from './loading-page.js';

function checkWays(ways) {
  checkRows('title', 'ways', ways, { name: 'text', 'go?': 'function' });
  if (!ways.length) throw new TypeError('title: ways is empty: a title needs one way in, { name, go } or { name, steps }');
  for (const { name, go, steps } of ways)
    if (
      !go &&
      !(Array.isArray(steps) && steps.length && steps.every(step => typeof step?.[0] === 'string' && typeof step[1] === 'function'))
    )
      throw new TypeError(`title: the way "${name}" leads nowhere: give go, a function, or steps, a list of [words, work]`);
}

/**
 * Gives a title its ways, its backdrop and its end.
 *
 * @param {object} options
 * @param {HTMLElement} options.element The title, by `titleHtml`.
 * @param {ReadonlyArray<{ name: string, note?: string, value?: string, steps?: Array<[string, () => any]>,
 *   go?: (loading: object, to: any) => any }>} options.ways The buttons; one that stands in the page's markup is found by its `value`, or by its
 *   place in the row. A way's `steps` are done in turn behind the bar, or its `go` does as it likes with the bar and resolves when the world
 *   stands (with `false` it was given up, and the title stays); `to` is what `choose` was told.
 * @param {(canvas: HTMLCanvasElement) => (() => void) | void} [options.backdrop] Draws on its canvas, behind the words, and gives back what
 *   ends it.
 * @param {() => void} [options.onChoose] Called in the visitor's own click, which is when a page may begin sound or fill the screen.
 * @param {(way: object) => void} [options.onEnter] Called when the world stands, as the title begins to fade.
 * @param {(error: Error, way: object) => string | void} [options.onFail] Called when a way failed; a text it gives is what the visitor reads.
 * @param {boolean} [options.keepsSearch=false] Whether the title's search stays to be pressed while a way is gone.
 * @param {number} [options.fadeMs=900] How long after it begins to fade it is taken away, milliseconds; `--tt-fade` says how long the fade takes.
 * @param {object} [options.loading] The world's own bar, by `createLoadingBar`; unless given, the title takes the one in its markup or makes
 *   one in its column. For ways that `go`, its `hide` and `fail` are enough.
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, loading: object, choose: (name: string, to?: any) => Promise<boolean>, offer: (ways: object[]) => void,
 *   leave: () => void, isOpen: () => boolean, dispose: () => void }} `choose` takes a way by its name and resolves true once the visitor is in;
 *   `offer` puts other ways in place of these; `leave` fades the title away without one. Once it is out of the page its element hears `gone`.
 */
export function createTitleWays({
  element,
  ways,
  backdrop = null,
  onChoose = () => {},
  onEnter = () => {},
  onFail = () => {},
  keepsSearch = false,
  fadeMs = 900,
  loading = null,
  doc = element.ownerDocument,
}) {
  checkWays(ways);
  const doors = element.querySelector('.tt-ways'),
    canvas = element.querySelector('canvas'),
    isOwnBar = !loading;
  if (isOwnBar) {
    loading = createLoadingBar({ doc, mount: element, element: element.querySelector('.ld-bar') });
    loading.element.classList.add('ld-inline'); // a line of the title's column
  }

  let endBackdrop = canvas && backdrop ? backdrop(canvas) : null,
    offered = [],
    isChosen = false,
    fading = 0;
  const heard = new Set(); // the buttons that lead somewhere when pressed
  const wayOf = new Map([...doors.querySelectorAll('.tt-way')].map(button => [button, null])); // each button's way, null while it has none

  // The button of a way: its own in the page's markup, or one that stands unused, or a new one.
  function buttonOf(way) {
    const free = [...wayOf.keys()].filter(button => !wayOf.get(button)),
      found = way.value ? free.find(button => button.dataset.way === way.value) : free[0];
    if (found) return found;
    const button = pageElement(doc, 'button', { className: 'tt-way', type: 'button' });
    doors.insertBefore(button, doors.querySelector('.tt-search'));
    return button;
  }

  function offer(given) {
    checkWays(given);
    for (const button of wayOf.keys()) {
      wayOf.set(button, null);
      button.hidden = true;
    }
    offered = given;
    for (const way of given) {
      const button = buttonOf(way);
      if (!heard.has(button)) button.addEventListener('click', () => wayOf.get(button) && void enter(wayOf.get(button)));
      heard.add(button);
      wayOf.set(button, way);
      button.textContent = way.name;
      button.title = way.note ?? '';
      button.hidden = false;
    }
    offerAgain();
  }

  function gone() {
    element.hidden = true;
    endBackdrop?.();
    endBackdrop = null;
    element.dispatchEvent(new globalThis.Event('gone')); // for what another script draws on it (`openTitle`)
    if (isOwnBar) loading.hide();
  }
  function leave() {
    if (fading || element.hidden) return;
    element.classList.add('gone');
    fading = setTimeout(gone, fadeMs);
  }
  function offerAgain() {
    isChosen = false;
    doors.hidden = false;
    for (const [button, way] of wayOf) button.hidden = !way;
  }
  // No way is offered while one is gone; the search is, where the title keeps it.
  function shut() {
    if (keepsSearch && doors.querySelector('.tt-search')) for (const button of wayOf.keys()) button.hidden = true;
    else doors.hidden = true;
  }
  async function enter(way, to) {
    if (isChosen) return false; // once: Enter still presses a button that was clicked
    isChosen = true;
    shut();
    onChoose();
    try {
      const answer = way.steps ? await loading.run(way.steps) : await way.go(loading, to);
      if (answer === false) {
        loading.hide();
        offerAgain();
        return false;
      }
    } catch (error) {
      console.error(error);
      const text = onFail(error, way);
      if (text || !way.steps) loading.fail(text || `${way.name}: this could not be done`);
      offerAgain();
      return false;
    }
    onEnter(way);
    leave();
    return true;
  }
  offer(ways);
  // what is credited, opened over the title, is shut by a press beside it
  element.addEventListener('pointerdown', ({ target }) => {
    const credit = element.querySelector('details[open]');
    if (credit && !credit.contains(target)) credit.removeAttribute('open');
  });

  return {
    element,
    loading,
    choose(name, to) {
      const way = offered.find(each => each.name === name);
      if (!way) throw new TypeError(`title: there is no way "${name}", only: ${offered.map(each => each.name).join(', ')}`);
      return enter(way, to);
    },
    offer,
    leave,
    isOpen: () => !element.hidden && !fading,
    dispose() {
      clearTimeout(fading);
      gone();
      if (isOwnBar) loading.dispose();
    },
  };
}

/**
 * Fades a title from over a world that stands, for a page that enters it by more than its title's ways, as after a crossing that shows none:
 * the buttons round the world are there at once, and its keys are heard.
 *
 * ```js
 * uncoverWorld({ title: document.getElementById('title'), hud: document.getElementById('hud'), canvas });
 * ```
 *
 * @param {object} options
 * @param {HTMLElement} options.title
 * @param {HTMLElement} options.hud What stands over the world.
 * @param {HTMLElement} options.canvas The world's, which takes the keys.
 * @param {() => void} [options.lift] Takes out of the title what outlasts it, as a loading bar that a next job takes over.
 * @param {number} [options.fadeMs=900] After which it is out of the page.
 */
export function uncoverWorld({ title, hud, canvas, lift = () => {}, fadeMs = 900 }) {
  title.classList.add('gone');
  lift();
  hud.hidden = false;
  canvas.focus();
  setTimeout(() => (title.hidden = true), fadeMs);
}
