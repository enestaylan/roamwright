/**
 * A world's search, whole: a magnifying glass and a key that open a box over the world, names found by near spelling and half-typed
 * words, the way to whatever was picked, and a line at the page's lower edge that says where one is, with "Another" for a name that
 * stands in more places than one. A world gives it its names and its visitor.
 *
 * ```js
 * const search = createWorldSearch({
 *   entries: [
 *     { name: 'The Old Mill', kind: 'Mill', x: 60, z: -40 },
 *     { name: 'Bram the ferryman', kind: 'Person', aliases: ['boatman'], spots: [{ x: 4, z: 9, place: 'The quay' }, { x: 50, z: -38, place: 'The mill' }] },
 *   ],
 *   travel: to => console.log(to.name, to.x, to.z),
 * });
 * search.open('mill');
 * ```
 *
 * `/` opens it, Esc shuts it, Enter goes; R goes to another place of the same name, each once before one comes again. `visitor` may be
 * what `createWalkAndFly` gives: its `arrive` is the way there. Its parts by themselves: `createWorldSearchIndex` (what is found),
 * `createWorldSearchBox` (the box and the line), `createSpotPicker` (which place next), `addWorldSearchStyle` (its look, `--ws-*`).
 *
 * @level page
 * @need a search that finds a name in the world and takes the visitor there
 * @cost Nothing per frame; the names are put in order when it is made.
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { pageElement } from '../pages/page-theme.js';
import { leavePage, takePage } from '../pages/panel-frame.js';
import { createTabNote } from '../pages/tab-note.js';
import { createWorldSearchIndex } from './world-search.js';
import { createWorldSearchBox } from './world-search-box.js';
import { addWorldSearchStyle } from './world-search-style.js';
import { createSpotPicker } from './world-search-spot.js';

const RESTS = 250; // milliseconds without a further letter after which somebody is taken to have found the name
const GLASS = 'M10.5 4.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M15.2 15.2L20 20';

/** What the search says over the words of its box, each to be replaced by a world's own. */
export const WORLD_SEARCH_WORDS = Object.freeze({
  button: 'Search the world (/)',
  /** The line shown on arrival: "Bram the ferryman: The quay, 1 of 2". */
  arrived: ({ name, place, visit, total }) =>
    (place && place.toLowerCase() !== name.toLowerCase() ? `${name}: ${place}` : name) + (total > 1 ? `, ${visit} of ${total}` : ''),
});

/** The names as the index takes them: an entry with its own `x` and `z` stands in one spot. */
function readEntries(entries) {
  checkRows('createWorldSearch', 'entries', entries, { name: 'text', kind: 'text' });
  return entries.map((entry, i) => {
    if (!entry.spots) {
      checkRows('createWorldSearch', 'entries', [entry], { x: 'number', z: 'number' });
      return { ...entry, id: entry.id ?? `${i} ${entry.name}`, spots: [entry] };
    }
    checkRows(`createWorldSearch: entries[${i}] ("${entry.name}")`, 'spots', entry.spots, { x: 'number', z: 'number' });
    return { ...entry, id: entry.id ?? `${i} ${entry.name}` };
  });
}

/** Which places of each name were seen, kept for as long as the tab is open. */
function keepSeen(host, name, picker) {
  if (!name) return () => {};
  const seen = createTabNote({ key: `${name}:search-seen`, getStorage: () => host.sessionStorage });
  picker.importState(seen.read());
  return () => seen.keep(picker.exportState());
}

/**
 * Puts a search into the page, shut.
 *
 * @param {object} options
 * @param {ReadonlyArray<{ name: string, kind: string, x?: number, z?: number, spots?: { x: number, z: number, place?: string }[],
 *   aliases?: string[], rank?: number, id?: string, sceneOnly?: boolean }>} options.entries What can be found: a name, what it is, and where:
 *   `x` and `z`, or `spots` for what stands in more places than one, each with the name of its place. `aliases` find it too, a higher
 *   `rank` puts it before its likes. Further fields are the world's own and come back in `travel`.
 * @param {{ arrive: (to: object) => void }|null} [options.visitor] What `createWalkAndFly` gave: it is set down before what was picked.
 * @param {(to: { name: string, x: number, z: number, place: string, visit: number, total: number, entry: object, spot: object }) => any}
 *   [options.travel] Takes the visitor there instead. The line is shown when its promise has come true; one that comes to `false` says the
 *   arrival later by `arrived` (after a page of its own was loaded, say).
 * @param {(spot: { x: number, z: number }) => void} [options.foresee] Told where the first of what was found lies once the visitor stops typing: most press Enter then, and may find the place ready.
 * @param {string|null} [options.key='/'] The sign that opens it, as `KeyboardEvent.key` writes it.
 * @param {{ code: string, label: string }|null} [options.anotherKey] The key for another place of the same name; R unless given.
 * @param {HTMLElement|boolean} [options.button=true] The page's own button; `true` makes one at the top left, `false` none.
 * @param {number} [options.bannerSeconds=5] How long the line of the arrival is shown.
 * @param {string|null} [options.keep=null] The world's name in the tab's storage: the places seen are remembered over a new load.
 * @param {(spot: object) => string} [options.placeOf] Tells places apart: forty people of one camp are one place.
 * @param {number} [options.limit=40] Names listed at once.
 * @param {() => boolean} [options.mayOpen] Whether its key and its button open it just now.
 * @param {() => boolean} [options.keyFree] Whether the key for another is the search's just now.
 * @param {() => void} [options.onOpen]
 * @param {() => void} [options.onClose]
 * @param {() => number} [options.random]
 * @param {object} [options.words] {@link WORLD_SEARCH_WORDS} and the words of `createWorldSearchBox`.
 * @param {HTMLElement} [options.mount] What it is put into; the page's body unless given.
 * @param {() => ({ page: HTMLElement, under: HTMLElement } | null)} [options.over] The page of its own that it opens over just now, as a title
 *   that shows before the world does, and the button of that page it opens under; null while it opens over the world.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ box: object, entries: object[], open: (typed?: string) => void, close: () => void, toggle: () => void, isOpen: () => boolean,
 *   go: (entry: object, spot?: object) => Promise<void>, another: () => void, arrived: (to: object) => void, isBannerShown: () => boolean,
 *   hideBanner: () => void, dispose: () => void }} `box` is what `createWorldSearchBox` gave; `go` leads to an entry as if picked, or to one
 *   spot of it; `arrived` shows the line.
 */
export function createWorldSearch({
  entries,
  visitor = null,
  travel = null,
  foresee = null,
  key = '/',
  anotherKey = { code: 'KeyR', label: 'R' },
  button = true,
  bannerSeconds = 5,
  keep = null,
  placeOf = null,
  limit = 40,
  mayOpen = () => true,
  keyFree = () => true,
  onOpen = () => {},
  onClose = () => {},
  random = Math.random,
  words = {},
  host = globalThis,
  mount = host.document.body,
  over = () => null,
}) {
  const leads = travel ?? (visitor?.arrive ? to => visitor.arrive(to) : null);
  if (!leads) throw new TypeError('createWorldSearch: it has no way to go there: give it a visitor with arrive(), or travel(to)');
  const doc = host.document,
    say = { ...WORLD_SEARCH_WORDS, ...words },
    rows = readEntries(entries),
    byId = new Map(rows.map(entry => [entry.id, entry])),
    index = createWorldSearchIndex(rows),
    picker = createSpotPicker({ random }),
    saveSeen = keepSeen(host, keep, picker);
  let resting = 0, // the timer that runs out once nobody types
    current = null, // the entry whose places "Another" goes through
    journeys = 0;

  function find(query) {
    const found = index.search(query, { limit }),
      spots = found.matches[0]?.spots ?? [];
    clearTimeout(resting);
    if (foresee && query.trim() && spots.length === 1) resting = setTimeout(foresee, RESTS, spots[0]);
    return found;
  }

  addWorldSearchStyle(doc);
  const own = button === true ? glassButton(doc, say.button) : null,
    opener = own ?? (button || null);
  if (own) mount.append(own);
  const box = createWorldSearchBox({
    mount,
    button: opener,
    search: find,
    onPick: entry => void pick(entry),
    onAnother: () => another(),
    anotherKey,
    bannerSeconds,
    keyFree,
    placeOf,
    words: Object.fromEntries(Object.entries(words).filter(([name]) => !(name in WORLD_SEARCH_WORDS))),
    onOpen() {
      takePage(doc, api);
      if (doc.pointerLockElement) doc.exitPointerLock();
      layOver(box.box, over(), mount);
      onOpen();
    },
    onClose() {
      leavePage(doc, api);
      onClose();
    },
    host,
  });

  function arrived(to) {
    current = byId.get(to.entry?.id ?? to.id) ?? current;
    box.showBanner({ text: say.arrived(to), hasAnother: to.total > 1 });
  }

  async function lead(entry, spot, visit, total) {
    const journey = ++journeys;
    current = entry;
    box.close(false);
    box.hideBanner(); // until the arrival: a second press sets off no second journey
    const to = { name: entry.name, x: spot.x, z: spot.z, place: spot.place ?? '', visit, total, entry, spot };
    if ((await leads(to)) !== false && journey === journeys) arrived(to);
  }

  function pick(entry) {
    const picked = picker.pick(entry.id, entry.spots.length, placeOf && (i => placeOf(entry.spots[i])));
    saveSeen();
    return lead(entry, entry.spots[picked.index], picked.visit, picked.total);
  }
  const another = () => void (current && pick(current));

  const api = {
    box,
    entries: rows,
    open: typed => box.open(typed),
    close: () => box.close(false),
    toggle: () => (box.isOpen() ? box.close(true) : box.open()),
    isOpen: box.isOpen,
    go: (entry, spot = null) => (spot ? lead(entry, spot, 1, 1) : pick(entry)),
    another,
    arrived,
    isBannerShown: () => !box.banner.hidden,
    hideBanner: box.hideBanner,
    dispose() {
      clearTimeout(resting);
      journeys++;
      box.close(false);
      host.removeEventListener('keydown', onPageKey);
      opener?.removeEventListener('click', onButton);
      box.dispose();
      own?.remove();
    },
  };

  const onButton = () => void ((box.isOpen() || mayOpen()) && api.toggle());
  function onPageKey(event) {
    if (event.key !== key || event.repeat || event.ctrlKey || event.metaKey || event.altKey || box.isOpen() || !mayOpen()) return;
    if (event.target?.closest?.('input, textarea, select')) return;
    event.preventDefault();
    box.open();
  }
  if (key) host.addEventListener('keydown', onPageKey);
  box.box.addEventListener('keydown', event => event.stopPropagation()); // the world behind hears no key
  opener?.addEventListener('click', onButton);
  return api;
}

// How far down `host` an element ends, by the layout's own measures: a page turned on its side for a phone keeps them.
function bottomOf(element, host, scrolled) {
  let y = element.offsetHeight - scrolled;
  for (let at = element; at && at !== host; at = at.offsetParent) y += at.offsetTop;
  return y;
}
const UNDER = 8; // pixels between the button and the box
/** Lays the box over a page of its own, under a button there, or back over the world. */
function layOver(box, page, mount) {
  const host = page ? page.page.parentNode : mount;
  if (box.parentNode !== host) host.append(box);
  box.classList.toggle('over-title', !!page);
  if (page) box.style.setProperty('--under', `${bottomOf(page.under, host, page.page.scrollTop) + UNDER}px`);
}

/** The magnifying glass at the top left of the page. */
function glassButton(doc, label) {
  const button = pageElement(doc, 'button', { className: 'ws-open', type: 'button', title: label, 'aria-label': label });
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLASS}"/></svg>`;
  return button;
}
