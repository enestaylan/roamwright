/**
 * A world's wiki, joined to the world: its articles know where they are by the names of the world's places and people, lead there and are
 * found by the world's search, and the wiki itself is fetched only when somebody opens it. What it shows and how is `createWiki`'s
 * (`runtime/wiki/wiki.js`).
 *
 * ```js
 * const wiki = createWorldWiki({
 *   kinds: [{ id: 'place', name: 'Place', plural: 'Places' }],
 *   articles: [{ name: 'The Old Mill', kind: 'place', lede: 'It grinds for the whole valley.' }],
 *   places: [{ name: 'The Old Mill', x: 60, z: -40 }],
 *   travel: to => console.log(to.x, to.z),
 * });
 * wiki.has('The Old Mill'); // true, before anything is fetched
 * wiki.open('The Old Mill');
 * ```
 *
 * @level page
 * @need a wiki of a world, whose articles know their places
 * @cost Nothing until it is opened: its page and its style are fetched then.
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { leavePage, takePage } from '../pages/panel-frame.js';

const nameKey = name => name.toLowerCase();

/**
 * Puts a wiki into the page, shut.
 *
 * @param {object} options What `createWiki` takes, and:
 * @param {ReadonlyArray<{ id: string, name: string, plural?: string }>} options.kinds The kinds of articles there are.
 * @param {ReadonlyArray<object>} options.articles Its articles. `place` is where one is, `{ x, z }` or the name of one of the `places`; one that is
 *   called as a place is there without a word.
 * @param {ReadonlyArray<{ name: string, x: number, z: number }>} [options.places=[]] What has a name in the world, and where it stands.
 * @param {(place: { x: number, z: number }) => void} [options.travel] Takes the visitor to an article's place.
 * @param {(place: { x: number, z: number }) => void} [options.showOnMap] Shows an article's place on the map.
 * @param {string | null} [options.key='KeyI'] The key that opens it, as `KeyboardEvent.code` writes it.
 * @param {string} [options.site] The world's name, over the lists.
 * @param {() => Promise<object>} [options.load] Fetches the articles' texts, once.
 * @param {object} [options.lists] The lists of each kind.
 * @param {Function} [options.rows] What stands under an article.
 * @param {object} [options.show] What of an article is left out.
 * @param {object[]} [options.actions] More buttons on an article.
 * @param {object[]} [options.targets] What else a link may lead to.
 * @param {Function} [options.follow] Follows such a link.
 * @param {object} [options.parts] Parts of its page in place of the engine's.
 * @param {object} [options.words] Its words.
 * @param {object} [options.theme] Its colors and letters.
 * @param {string} [options.language] The language's code.
 * @param {string} [options.base] The site's path, for plain addresses.
 * @param {object | false} [options.address] A router of the world's own.
 * @param {() => boolean} [options.mayOpen] Whether the key opens it just now.
 * @param {() => Promise<{ createWiki: Function }>} [options.fetchWiki] Fetches the wiki's module.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ articles: object[], has: (name: string) => boolean, open: (name?: string) => Promise<void>, close: () => void, toggle: () => void,
 *   isOpen: () => boolean, openAddress: () => void, dispose: () => void }} `open` shows an article by its name, or the lists; `openAddress` shows
 *   what the page's address names, where it names an article.
 * @throws {TypeError} In one line, for a kind or an article that is wrong, and for a place that is not there.
 */
export function createWorldWiki({
  kinds,
  articles,
  places = [],
  travel = null,
  showOnMap = null,
  key = 'KeyI',
  mayOpen = () => true,
  fetchWiki = () => import('./wiki.js'),
  host = globalThis,
  ...more
}) {
  checkRows('createWorldWiki', 'kinds', kinds, { id: 'text', name: 'text' });
  checkRows('createWorldWiki', 'articles', articles, { name: 'text', kind: kinds.map(({ id }) => id) });
  const doc = host.document,
    spots = new Map(places.map(place => [nameKey(place.name), place])),
    placed = articles.map(article => ({ ...article, place: placeOf(article, spots) })),
    named = new Map(placed.flatMap(article => [article.name, ...(article.also ?? [])].map(name => [nameKey(name), article])));
  let wiki = null,
    coming = null,
    isGone = false;

  /** The wiki itself, fetched once; after a failure the next to ask tries again. */
  function fetched() {
    coming ??= fetchWiki().then(
      ({ createWiki }) => {
        if (!isGone) wiki = createWiki({ ...more, kinds, articles: placed, host, ...ways, onDraw, onClose });
      },
      error => {
        coming = null;
        throw error;
      },
    );
    return coming;
  }
  const ways = {
    ...(travel && { travel: ({ place }) => travel(place) }),
    ...(showOnMap && { showOnMap: ({ place }) => showOnMap(place) }),
  };
  function onDraw(body) {
    takePage(doc, api);
    more.onDraw?.(body);
  }
  function onClose() {
    leavePage(doc, api);
    more.onClose?.();
  }

  const api = {
    articles: placed,
    has: name => named.has(nameKey(name)),
    async open(name) {
      if (doc.pointerLockElement) doc.exitPointerLock();
      takePage(doc, api);
      await fetched();
      if (!isGone) wiki.open(wiki.catalog.of(named.get(nameKey(name ?? ''))?.name ?? '')?.path);
    },
    close: () => wiki?.close(),
    toggle: () => (api.isOpen() ? api.close() : void api.open()),
    isOpen: () => !!wiki && !wiki.element.hidden,
    openAddress() {
      const { pathname = '', hash = '' } = host.location ?? {},
        path = more.base === undefined ? hash.slice(1) : pathname.slice(more.base.length);
      if (more.address !== false && /^wiki(\/|$)/.test(path)) void fetched(); // made at an address of its own, it opens there
    },
    dispose() {
      isGone = true;
      host.removeEventListener('keydown', onKey);
      wiki?.close();
      wiki?.element.remove();
    },
  };
  function onKey(event) {
    if (event.code !== key || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !mayOpen()) return;
    if (event.target?.closest?.('input, textarea, select')) return;
    event.preventDefault();
    api.toggle();
  }
  if (key) host.addEventListener('keydown', onKey);
  return api;
}

function placeOf({ name, place }, spots) {
  if (place !== undefined && typeof place !== 'string') return place;
  const spot = spots.get(nameKey(place ?? name));
  if (place !== undefined && !spot)
    throw new TypeError(`createWorldWiki: the article "${name}" is at "${place}", and nothing in the world is called that`);
  return spot;
}
