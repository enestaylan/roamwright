/**
 * The address bar of a world: it says which place the visitor is at, all by itself. Whoever walks about has it follow them; whoever travels
 * makes a step that the browser's Back undoes; the tab is named after the place; and a page opened at a place's address says which that is, so
 * that the world opens there. `createWorld` has one from its places, their names and nothing else. A world with pages of its own (a scene, a
 * panel, an article) tells what lies over the view just now (`over`) and what its own addresses do (`opens`).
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
      if (address && !/[\s,]/.test(address)) each.setAttribute(name, whole(address)); // (of a list each would have to be mended)
    }
}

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
 * @param {(path: string) => boolean} [options.opens] Goes to an address of the world's own that names none of the `places`; false for one it does not know.
 * @param {(words: string) => void} [options.say] Shows the visitor a line, of an address that names no place.
 * @param {(path: string, place: object | null) => string} [options.titleOf] The tab's title at an address.
 * @param {() => ({ push: boolean, state: any })} [options.history] Whether the next address is a step of history for a reason of the world's own (a panel opened).
 * @param {() => boolean} [options.isActive] Whether the bar follows just now: not on a title, nor in a film.
 * @param {() => boolean} [options.isTransitioning]
 * @param {string} [options.base] The folder the addresses stand behind; the page's own unless given.
 * @param {number} [options.holds=30] Metres one may move about where one was set down and still be at the place travelled to.
 * @param {number} [options.pollMs=250] Milliseconds from one look at the visitor to the next.
 * @param {Partial<typeof ADDRESS_WORDS>} [options.words]
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ opened: object | null, missing: string | null, base: string, start: () => void, travelled: (place: object | null) => void, sync: () => void,
 *   shownPath: () => string, addressOf: (place: object | null) => string, dispose: () => void }} `opened`: the place whose address the page was opened by, where the world is to begin;
 *   `missing`: the name of one there is not; `start`: from now on the bar follows; `travelled`: the visitor was set down at a place, or somewhere that is none;
 *   `sync`: writes the address now, not at the next look; `addressOf`: the whole address of a place, and of the world for null.
 */
export function createAddressBar({
  name = '',
  places,
  where,
  lead,
  within = () => null,
  over = () => null,
  opens = () => false,
  say = () => {},
  titleOf,
  history = () => ({ push: false, state: null }),
  isActive = () => true,
  isTransitioning = () => false,
  host = globalThis,
  base = worldFolder(host.location),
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
  function addressOf(path) {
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
    return house ?? places.at(at.x, at.z, { last });
  }
  function now() {
    const lying = over();
    if (lying !== null) return (shown = lying);
    last = placeNow();
    return (shown = last ? places.pathOf(last) : '');
  }

  holdPictures(doc);
  const router = createUrlRouter({
    basePath: base,
    addressOf,
    isActive,
    isTransitioning,
    getCurrentPath: now,
    getTitle: path => titled(path, places.find(path)),
    consumeHistoryMode() {
      const own = history(),
        push = isStep || own.push;
      isStep = false;
      return { ...own, push };
    },
    onNavigate: goTo,
    onPopState(path) {
      if (path === shown) return; // only what stands behind the # has changed
      shown = path;
      goTo(path);
    },
    pollMs,
    host,
  });
  // Goes where an address leads, without a step of history.
  function goTo(path) {
    const place = places.find(path);
    if (!place && path && opens(path)) return;
    if (!place && places.isPlace(path)) say(tell.missing(nameOf(path)));
    arrival = { place, at: null };
    last = place;
    lead(place, path);
  }
  const nameOf = path => decodeRouteSegment(path.split('/')[1] ?? '').replace(/[-_]+/g, ' ');

  const startPath = router.startPath ?? '',
    opened = places.find(startPath),
    missing = !opened && places.isPlace(startPath) ? nameOf(startPath) : null;
  if (startPath && !opened) router.forgetAddress();
  if (doc && (opened || missing)) doc.title = titled(opened ? startPath : '', opened);

  return {
    opened,
    missing,
    base,
    start() {
      if (stop) return;
      if (opened) arrival ??= { place: opened, at: null };
      stop = router.start(true); // the visitor stands there already
      if (missing) say(tell.missing(missing));
    },
    travelled(place) {
      arrival = place && { place, at: null };
      isStep = !!stop;
      if (stop) router.sync();
    },
    sync: router.sync,
    shownPath: router.shownPath,
    addressOf: place => addressOf(place ? places.pathOf(place) : ''),
    dispose() {
      stop?.();
      stop = null;
    },
  };
}
