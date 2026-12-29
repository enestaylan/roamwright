/**
 * A title that offers several lands, of which a page raises one: nothing is built until the visitor chooses, or an address or a journey from
 * another land has chosen for them; then the land is raised behind the bar, the first view settles under the title, and the visitor is in it.
 *
 * ```js
 * const page = { mode: 'title' },
 *   ways = [{ name: 'The North', value: 'north', land: 'north' }];
 * document.body.innerHTML = titleHtml({ name: 'Haven', ways }) + loadingBarHtml() + '<div id="hud" hidden></div>'; // or in the page's own markup
 * const lands = createTitleLands({
 *   element: document.querySelector('.tt-page'),
 *   hud: document.getElementById('hud'),
 *   page,
 *   ways,
 *   progress: createPageProgress({ element: () => document.getElementById('load') }),
 *   pick: ({ land }) => ({ land, arrival: { kind: 'opening' } }),
 *   raise: async spot => true, // the steps of the land, behind the bar
 *   enter: () => (page.mode = 'play'),
 *   arrive: ({ land }) => console.log('stands in', land),
 * });
 * lands.offer(Promise.resolve());
 * ```
 *
 * @level page
 * @need a title that offers several lands and brings the visitor into the one they choose
 * @module
 */
import { nextFrame } from '../frames/frame-yield.js';
import { openSiteLinks } from '../pages/site-links.js';
import { stageArrival } from './arrival-stage.js';
import { createTitleWays } from './title-ways.js';

/** What the title says on the way, each to be replaced by a world's own. */
export const TITLE_LANDS_WORDS = Object.freeze({
  begins: name => `Preparing ${name}`,
  prepares: 'Preparing the land',
  failed: name => `${name} could not be entered.`,
  notLoaded: name => `${name} could not be loaded: the network did not answer.`,
  notBuilt: name => `${name} could not be built.`,
  again: 'Try again',
  software: 'This browser is drawing without the graphics card, which makes the world slow. Turn on hardware acceleration in its settings.',
});

const WELCOME_STANDS = 8; // seconds
const SOFTWARE_NOTE = { after: 9000, stands: 12 }; // milliseconds after entering, once the welcome has been read; and seconds
const AFTER_FADE = 150; // milliseconds: hiding the title and giving its last picture to the curtain never share a frame
// The first view under the title: so many calm frames, and no more waited for than these.
const SETTLES = { settleFrames: 4, maxSettleFrames: 12, steadyMs: 30, steadyCount: 2 };

/**
 * @typedef {{ kind: string, path?: string, id?: string }} Arrival Where in a land the visitor arrives, as `arriveBy` tells kinds apart.
 */

/**
 * @param {object} options
 * @param {HTMLElement} options.element The title (`titleHtml`).
 * @param {HTMLElement} options.hud What stands over the world; shown under the title while the first view settles, so that it is laid out by then.
 * @param {{ mode: string }} options.page What the page is doing: `title` behind the bar, `choosing` while a way can be taken, then as `enter` leaves it.
 * @param {object} options.progress The bar (`createPageProgress`).
 * @param {{ name: string, land: string, note?: string, value?: string }[]} options.ways The lands offered, as `createTitleWays` takes its ways.
 * @param {(way: object) => { land: string, arrival: Arrival }} options.pick The land of a way and where in it the visitor arrives.
 * @param {(spotOf: (() => object | null) | undefined, since: number) => Promise<boolean>} options.raise Raises the land behind the bar (`raise` of `createWorldStart`), for a
 *   visitor who will stand where `begin` said and has waited `since` then.
 * @param {() => void} options.enter Leaves the title for the world.
 * @param {(chosen: { land: string, arrival: Arrival }) => void} options.arrive Sets the visitor down.
 * @param {{ land: string, path: string, way?: object | null } | null} [options.address] The place the page was opened at, the land it lies in, and the way that
 *   offers that land.
 * @param {(land: string) => string} [options.nameOf] A land's name.
 * @param {(land: string, arrival: Arrival, path?: string | null) => () => object | null} [options.begin] Tells the land where the visitor will stand, before it is raised, and gives what tells the spot.
 * @param {(to: { land: string, path: string } | null) => void} [options.onChoose] Told that a land was chosen on the title, with the address it was chosen by, if any: what lies
 *   over the title is to go.
 * @param {() => void} [options.wake] Called in the visitor's own click, which is when a page may begin sound or fill the screen; and at the end of a journey.
 * @param {(land: string) => void} [options.onLand] Told the land this page holds from now on.
 * @param {(land: string, arrival: Arrival) => void} [options.hold] Keeps the way for a next page, should the browser lose this one meanwhile (`hold` of `createCrossing`).
 * @param {() => void} [options.onRaised] Told that the land stands, before the first view settles.
 * @param {(text: string, seconds: number) => void} [options.note] Shows a few words over the world for so long.
 * @param {(path: string | null) => string} [options.welcome] The first words in the world for a visitor who came to an address, or to none; empty for no words.
 * @param {() => boolean} [options.drawnInSoftware] Whether the browser draws without the graphics card (`createLevelFit`), which is then said.
 * @param {{ element: () => HTMLElement, base: string, isPage: (path: string) => boolean, titleOf?: (path: string) => string } | null} [options.links] The
 *   title's links to pages of the site, which open over it while a way can be taken (`openSiteLinks`): what holds them, found as the ways are offered.
 * @param {(path: string | null) => number} [options.stepsAfter] How many steps of the bar come once the land stands: `path` is the address that
 *   the land is raised about, or null for a journey.
 * @param {(path: string, land: string) => boolean} [options.opensAt] Whether an address has a view of its own that the land opens with, so that nobody is moved.
 * @param {(path: string) => boolean} [options.isDark] Whether an address is shown out of the dark: a room, a scene.
 * @param {(path: string, options?: { afterArrival: boolean }) => void} [options.follow] Goes on to an address of the land, once there; or opens a page of the site
 *   over the title.
 * @param {{ isDark: () => boolean, cut: () => void, keep: (picture: string) => void }} [options.curtain] The dark between two views: whether it is down, and what brings it
 *   down; `keep` takes the title's last picture, for the curtain of later.
 * @param {(canvas: HTMLCanvasElement, held: boolean) => { freeze: () => void, stop: (keep?: (picture: string) => void) => void }} [options.backdrop] What is painted behind the words
 *   (`createTitleBackdrop`), held still or moving.
 * @param {() => boolean} [options.isBusy] Whether the first view still waits for anything of the graphics card.
 * @param {number} [options.fadeMs=900] How long the title fades, milliseconds.
 * @param {Partial<typeof TITLE_LANDS_WORDS>} [options.words]
 * @returns {{ offer: (prepared: Promise<unknown>, straight?: boolean) => void, cross: (crossing: object, prepare: () => Promise<unknown>) => Promise<boolean>,
 *   failed: (error: Error, isBegun: boolean) => void, travel: (land: string, path: string) => Promise<boolean> | false }}
 *   `offer` offers the ways, or goes `straight` to the address; `prepared` is what every land needs. `cross` ends a journey from another land, with no
 *   title. `failed` says that a land could not be raised: the ways are offered again, or, where it was half built, the page is loaded afresh.
 *   `travel` goes to an address of a land from a page that lies over the title.
 */
export function createTitleLands({
  element,
  hud,
  page,
  progress,
  ways,
  pick,
  raise,
  enter,
  arrive,
  address = null,
  nameOf = land => land,
  begin = () => () => null,
  onChoose = () => {},
  wake = () => {},
  onLand = () => {},
  hold = () => {},
  onRaised = () => {},
  note = () => {},
  welcome = () => '',
  drawnInSoftware = () => false,
  links = null,
  stepsAfter = () => 2,
  opensAt = () => false,
  isDark = () => false,
  follow = () => {},
  curtain = { isDark: () => false, cut() {}, keep() {} },
  backdrop = () => ({ freeze() {}, stop() {} }),
  isBusy = () => false,
  fadeMs = 900,
  words = {},
}) {
  const say = { ...TITLE_LANDS_WORDS, ...words },
    { body } = element.ownerDocument;
  let painted = null,
    title = null, // with its ways, once it offers any
    now = ''; // the land this page holds
  const behind = (held = false) => (painted ??= backdrop(element.querySelector('canvas'), held));
  // The title's last picture stays as the curtain behind a scene made ready and a crossing.
  function endBackdrop() {
    element.style.willChange = '';
    painted.stop(curtain.keep);
  }
  function holds(land) {
    now = land;
    onLand(land);
  }

  function show(offered, held) {
    if (title) return title.offer(offered);
    title = createTitleWays({
      element,
      ways: offered,
      backdrop: () => (behind(held), endBackdrop),
      loading: { hide() {}, fail: progress.fail }, // a way that was given up has said why in the bar
      onFail: () => say.failed(nameOf(now)),
      fadeMs: fadeMs + AFTER_FADE,
    });
  }

  function greet(path) {
    const text = welcome(path);
    if (text) note(text, WELCOME_STANDS);
    setTimeout(() => drawnInSoftware() && note(say.software, SOFTWARE_NOTE.stands), SOFTWARE_NOTE.after);
  }

  // `to`: an address of a land, the page's own or one travelled to from a page over the title; without it the way picks. True once the
  // visitor is in the land.
  async function go(way, prepared, to) {
    if (to?.isTravel) body.classList.add('crossing');
    page.mode = 'title'; // behind the bar: no page opens over it
    onChoose(to);
    behind().freeze(); // the land is built behind the bar: the picture stands still meanwhile
    wake();
    const path = to?.path ?? null,
      isAddress = !!to && path === address?.path,
      { land, arrival } = to ? { land: to.land, arrival: { kind: 'opening' } } : pick(way);
    holds(land);
    if (!isAddress) hold(land, to ? { kind: 'path', path } : arrival); // an address tells its way by itself
    progress.begin(say.begins(nameOf(land)), land, { before: 1, last: stepsAfter(isAddress ? path : null) });
    const spotOf = begin(land, arrival, path);
    await prepared;
    if (!(await raise(spotOf, performance.now()))) return false; // the wait starts once what every page needs is made
    onRaised();
    // The first view, what is written over it and the layer that fades are all made ready under a title that still covers them.
    element.style.willChange = 'opacity';
    hud.hidden = false;
    await stageArrival({ ...SETTLES, isBusy, yieldFrame: () => nextFrame(120) });
    progress.handOn(); // a scene, a place or a journey takes the bar over, with no blank between
    if (path && isDark(path)) curtain.cut();
    enter();
    if (!path || !opensAt(path, land)) arrive({ land, arrival });
    if (to && !isAddress) follow(path, { afterArrival: true });
    if (!curtain.isDark()) progress.hideHanded(); // unless a scene or a journey took the bar over
    greet(path);
    return true;
  }

  function offer(prepared, straight = false) {
    page.mode = straight ? 'title' : 'choosing'; // a page may open over the title until a land is chosen
    if (straight) body.classList.add('crossing');
    show(
      ways.map(way => ({ ...way, go: (_, to = way === address?.way ? address : null) => go(way, prepared, to) })),
      straight,
    );
    if (straight) title.choose((address.way ?? ways[0]).name, address);
    else if (links) {
      const { element: holder, ...more } = links;
      holder().onclick = openSiteLinks({ ...more, isOpenTo: () => page.mode === 'choosing', open: path => follow(path) });
    }
  }

  return {
    offer,
    async cross(crossing, prepare) {
      holds(crossing.land);
      progress.show(1, 2, say.prepares);
      const spotOf = begin(crossing.land, crossing.arrival),
        prepared = prepare();
      behind(true);
      await prepared;
      if (!(await raise(spotOf, 0))) return false; // the wait began with the address being opened
      progress.handOn();
      wake();
      enter();
      setTimeout(endBackdrop, fadeMs);
      arrive(crossing);
      if (!curtain.isDark()) progress.hideHanded();
      return true;
    },
    failed(error, isBegun) {
      console.error(error);
      const isUnfetched = error instanceof TypeError && /fetch|import/i.test(error.message);
      progress.fail((isUnfetched ? say.notLoaded : say.notBuilt)(nameOf(now)));
      body.classList.remove('crossing');
      if (isBegun) show([{ name: say.again, go: () => (globalThis.location.reload(), false) }]);
      else offer(Promise.resolve());
    },
    travel: (land, path) => page.mode === 'choosing' && title.choose(ways[0].name, { land, path, isTravel: true }),
  };
}
