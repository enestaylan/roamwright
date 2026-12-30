/**
 * The address bar of a world: it says which place the visitor is at, all by itself. Whoever walks about has it follow them; whoever travels
 * makes a step that the browser's Back undoes; the tab is named after the place; and a page opened at a place's address says which that is, so
 * that the world opens there. `createWorld` has one from its places, their names and nothing else. A world with addresses of its own (a scene, a
 * panel, an article) tells what lies over the view just now (`over`) and what its addresses do (`opens`, by `createAddressKinds`); its `panels` are
 * steps that Back closes; and one that raises a land for the address it is opened by (`raises`) leads the visitor there once they are in.
 *
 * ```js
 * const places = createPlaceAddresses([{ name: 'The old mill', x: 40, z: -12, reach: 8 }]);
 * const eye = { x: 0, z: 0 };
 * const bar = createAddressBar({
 *   name: 'The valley',
 *   places,
 *   where: () => eye,
 *   lead: place => Object.assign(eye, { x: place.x, z: place.z }),
 * });
 * bar.start(); // once the visitor is in; `bar.opened` was the place to begin at
 * bar.travelled(places.rows[0]); // /valley/location/the-old-mill/, and Back leads to where they were
 * bar.dispose(); // it follows nobody any more
 * ```
 *
 * @level world
 * @need the address bar, the tab's title and Back and Forward that follow a visitor from place to place
 * @module
 */
import { mapPictureSet } from './html-text.js';
import { createPanelHistory, pathUnderPanel } from './panel-history.js';
import { PLACE_FOLDER, wholeName } from './place-addresses.js';
import { createUrlRouter, decodeRouteSegment } from './url-router.js';

/** What the bar says of an address that names no place. */
export const ADDRESS_WORDS = Object.freeze({
  missing: name => `There is no place called “${name}” here.`,
});

const OF_PLACE = new RegExp(`^(.*/)${PLACE_FOLDER}/[^/]+/?$`),
  HOLDS = 30; // metres from where one was set down within which one is still at the place one travelled to

/**
 * The folder a world's page lies in, whether it was opened by itself or at the address of one of its places.
 *
 * @param {{ pathname: string, protocol?: string }} location
 * @returns {string | null} Ending in `/`; null for a page that is not the one of its folder (`town.html`) or of no server, behind which no address can stand.
 */
export function worldFolder({ pathname, protocol = 'http:' }) {
  if (!/^https?:$/.test(protocol)) return null;
  return pathname.match(OF_PLACE)?.[1] ?? pathname.match(/^(.*\/)(?:index\.html)?$/)?.[1] ?? null;
}

// A picture is looked for again beside the page's address when that changes: what stands in the page goes on meaning the file it did.
function holdPictures(doc) {
  const whole = address => new URL(address, doc.baseURI).href;
  for (const each of doc?.querySelectorAll?.('img[src], source[srcset]') ?? [])
    for (const name of ['srcset', 'src']) {
      const address = each.getAttribute(name);
      if (address) each.setAttribute(name, name === 'srcset' ? mapPictureSet(address, whole) : whole(address));
    }
}

/**
 * @typedef {object} AddressedPanels The panels of a world, for its address bar.
 * @property {() => (string | null)} now The open one's name.
 * @property {(path: string) => boolean} has Whether an address is that of a panel, or of a page within one.
 * @property {(path: string) => boolean} shows Whether it is the one that is open.
 * @property {() => void} close Shuts the open one.
 * @property {() => boolean} isOverWorld Whether a world stands behind: over a title a panel is a page and no step.
 * @property {() => boolean} [isTurned] Whether the open one has turned a page since it was last asked, which is a step too.
 * @property {string[]} [alone] The panels that are pages of their own when the page is loaded again with one open.
 * @property {string} [key] Where the place under the open one is kept for the tab, as `createPanelHistory` takes it.
 */

/**
 * Makes it.
 *
 * @param {object} options
 * @param {string} [options.name=''] The world's name, in the tab beside the place's.
 * @param {ReturnType<typeof import('./place-addresses.js').createPlaceAddresses>} options.places
 * @param {() => ({ x: number, z: number } | null)} options.where Where the visitor is; null while that is no place of the world.
 * @param {(place: object | null, path: string) => void} options.lead Sets the visitor down at a place without a step of history: Back and Forward ask for it. Null
 *   for the address of the world itself.
 * @param {() => (object | null)} [options.within] The place whose house the visitor is in, asked before the nearest is looked for.
 * @param {() => (string | null)} [options.over] The address of what lies over the view just now and has one of its own; null while the visitor's place counts.
 * @param {(place: object) => boolean} [options.counts] Which of the places one can be at just now, where not all: those of the land the visitor is on.
 * @param {() => (object | null)} [options.about] The wider place about the visitor, a region or a land, where they are at none of the others.
 * @param {(path: string) => boolean} [options.opens] Goes to an address in the world's own way; false for one that is left to `lead`.
 * @param {(path: string) => string} [options.leadsOn] Where an address leads now: that of a room which is shut or a scene which is gone, to the place it was in.
 * @param {(path: string) => (string | null)} [options.missingAt] For an address that names nothing, the one where the visitor is told so, by `opens`; null for all others.
 * @param {{ leads: (path: string) => boolean, begin: () => void }} [options.dark] Which addresses one comes to through the dark, and what darkens the view before.
 * @param {boolean} [options.raises=false] Whether the world raises its land by the address it was opened by, and leads the visitor there once they are in; else they begin there.
 * @param {AddressedPanels} [options.panels] The panels that open over the world, each at an address of its own.
 * @param {(words: string) => void} [options.say] Shows the visitor a line, of an address that names no place.
 * @param {(path: string, place: object | null) => string} [options.titleOf] The tab's title at an address.
 * @param {() => boolean} [options.isActive] Whether the bar follows just now: not on a title, nor in a film.
 * @param {() => boolean} [options.isTransitioning]
 * @param {(path: string) => string} [options.addressOf] The whole address of a path; behind the base, with a slash at its end and every word of the page's own query, unless given.
 * @param {string} [options.base] The folder the addresses stand behind; the page's own unless given.
 * @param {number} [options.holds=30] Metres one may move about where one was set down and still be at the place travelled to.
 * @param {number} [options.pollMs=250] Milliseconds from one look at the visitor to the next.
 * @param {Partial<typeof ADDRESS_WORDS>} [options.words]
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ opened: object | null, missing: string | null, base: string, startPath: string, start: (stands?: boolean) => void, travelled: (place: object | null) => void,
 *   follow: (path: string, options?: { afterArrival?: boolean }) => void, forget: () => void, isArriving: () => boolean, sync: () => void,
 *   shownPath: () => string, addressOf: (place: object | null) => string, dispose: () => void }} `opened`: the place whose address the page was opened by, where the world is to begin;
 *   `missing`: the name of one there is not, or the address that names nothing; `startPath`: the address the page was opened by, as it leads now; `start`: from now on the bar follows, and leads to that
 *   address in a world that `raises` its land, unless the visitor `stands` there; `travelled`: the visitor was set down at a place, or somewhere that is none;
 *   `follow`: goes to an address and holds the bar on it while the journey settles, or once the visitor is in (`afterArrival`); `forget`: drops the address the page was opened by; `isArriving`: whether the visitor
 *   is still on the way; `sync`: writes the address now, not at the next look; `addressOf`: the whole address of a place, and of the world for null.
 */
export function createAddressBar({
  name = '',
  places,
  where,
  lead,
  within = () => null,
  over = () => null,
  counts,
  about = () => null,
  opens = () => false,
  leadsOn = path => path,
  missingAt = () => null,
  dark = { leads: () => false, begin() {} },
  raises = false,
  panels = null,
  say = () => {},
  titleOf,
  isActive = () => true,
  isTransitioning = () => false,
  host = globalThis,
  base = worldFolder(host.location),
  addressOf = null,
  holds = HOLDS,
  pollMs = 250,
  words = {},
}) {
  const { location, document: doc } = host,
    tell = { ...ADDRESS_WORDS, ...words };
  let arrival = null, // the place travelled to, and where the visitor was set down
    last = null, // the place the bar names
    shown = '',
    isStep = false,
    stop = null;

  // Every word of the page's own query stays, but for the one that a server sends an address in.
  function wholeAddress(path) {
    if (addressOf) return addressOf(path);
    const query = new URLSearchParams(location.search);
    query.delete('r');
    return `${base}${path}${path ? '/' : ''}${query.size ? `?${query}` : ''}`;
  }
  const home = OF_PLACE.test(location.pathname) ? name : doc?.title || name; // a place's own page has the title of that place
  const titled =
    titleOf ??
    ((path, place) => {
      if (!place) return home;
      return name ? `${wholeName(place)} · ${name}` : wholeName(place);
    });

  function placeNow() {
    const at = where();
    if (!at) return last;
    if (arrival && !arrival.at) {
      arrival.at = { x: at.x, z: at.z };
      return arrival.place;
    }
    const house = within();
    if (arrival && !house && Math.hypot(at.x - arrival.at.x, at.z - arrival.at.z) < holds) return arrival.place;
    if (!house || house !== arrival?.place) arrival = null;
    return house ?? places.at(at.x, at.z, { last, only: counts }) ?? about();
  }
  function now() {
    const lying = over();
    if (lying !== null) return (shown = lying);
    last = placeNow();
    return (shown = last ? places.pathOf(last) : '');
  }

  holdPictures(doc);
  if (panels) backUnderPanel();
  const router = createUrlRouter({
    basePath: base,
    addressOf: wholeAddress,
    isActive,
    isTransitioning,
    getCurrentPath: now,
    getTitle: path => titled(path, places.find(path)),
    consumeHistoryMode() {
      const own = steps?.next(panels.isTurned?.() ?? false) ?? { push: false, state: null },
        push = isStep || own.push;
      isStep = false;
      return { ...own, push };
    },
    onNavigate: goTo,
    shouldCutToBlack: path => dark.leads(path),
    onCutToBlack: () => dark.begin(),
    onPopState(path) {
      if (panels) return turnTo(path);
      if (path === shown) return; // only what stands behind the # has changed
      shown = path;
      goTo(path);
    },
    pollMs,
    host,
  });
  const steps = panels && createPanelHistory({ getPanel: panels.now, inWorld: panels.isOverWorld, shownPath: router.shownPath, key: panels.key, host }); // prettier-ignore
  // A page that is loaded again with a panel open comes back to the place under it, and not to the title.
  function backUnderPanel() {
    const path = new URLSearchParams(location.search).get('r') ?? location.pathname.slice(base.length),
      [kind] = path.split('/').filter(Boolean),
      under = kind && !panels.alone?.includes(kind) && pathUnderPanel(kind, { key: panels.key, host });
    if (under) host.history.replaceState(null, '', wholeAddress(under));
  }
  // Back and Forward among the panels: to another one, or to the place under them, where the visitor stands still.
  function turnTo(path) {
    if (panels.has(path) ? !panels.shows(path) : leadsOn(path) !== path || missingAt(path) !== null) goTo(path);
    else if (!panels.has(path)) panels.close();
    steps.moved();
  }
  // Goes where an address leads, without a step of history.
  function goTo(asked) {
    if (asked && opens(asked)) return;
    const path = leadsOn(asked),
      place = places.find(path);
    if (!place && places.isPlace(path)) say(tell.missing(nameOf(path)));
    arrival = { place, at: null };
    last = place;
    lead(place, path);
  }
  const nameOf = path => decodeRouteSegment(path.split('/')[1] ?? '').replace(/[-_]+/g, ' ');

  const asked = router.startPath ?? '',
    toldAt = asked && missingAt(asked),
    startPath = toldAt || (asked && leadsOn(asked)),
    opened = places.find(startPath),
    missing = toldAt ? asked : !opened && places.isPlace(startPath) ? nameOf(startPath) : null;
  if (toldAt || (!raises && startPath && !opened)) router.forgetAddress();
  else if (startPath !== asked) host.history.replaceState(null, '', wholeAddress(startPath));
  if (doc && (raises ? startPath !== asked : opened || missing)) doc.title = titled(raises || opened ? startPath : '', opened);
  let untold = toldAt ? asked : null; // told once, when the visitor is led to where it is

  return {
    opened,
    missing,
    base,
    startPath,
    start(stands = !raises) {
      if (stop) return;
      if (opened && !raises) arrival ??= { place: opened, at: null };
      stop = router.start(stands);
      if (missing && !raises) say(tell.missing(missing));
    },
    follow(path, how) {
      const to = path === startPath && untold ? untold : path;
      untold = null;
      router.follow(to, how);
    },
    forget: router.forgetAddress,
    isArriving: () => router.isArriving() || isTransitioning(),
    travelled(place) {
      arrival = place && { place, at: null };
      isStep = !!stop;
      if (stop) router.sync();
    },
    sync: router.sync,
    shownPath: router.shownPath,
    addressOf: place => wholeAddress(place ? places.pathOf(place) : ''),
    dispose() {
      stop?.();
      stop = null;
    },
  };
}
