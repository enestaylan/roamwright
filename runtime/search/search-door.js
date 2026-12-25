/**
 * The way to a search that is not there yet. The page starts with this alone; the search itself, with its index, is fetched when the visitor
 * first asks for it. What they type meanwhile is kept for it, and kept from the world's own keys.
 *
 * ```js
 * const door = createSearchDoor({
 *   fetch: () => import('./my-search.js').then(({ makeSearch }) => makeSearch()), // gives what createWorldSearch gives
 *   button: document.querySelector('#search'),
 * });
 * door.open();
 * ```
 *
 * @level page
 * @need a search that is fetched when it is first opened, and loses no letter typed meanwhile
 * @module
 */

/**
 * @template {{ open: (typed?: string) => void, close: () => void, isOpen: () => boolean, isBannerShown?: () => boolean, hideBanner?: () => void }} Search
 * @param {object} options
 * @param {() => Promise<Search>} options.fetch Fetches the search and makes it. One that failed is asked for again the next time.
 * @param {() => boolean} [options.mayOpen] Whether it may open just now.
 * @param {() => boolean} [options.isWanted] Whether it is still wanted when it has come; `mayOpen` unless given.
 * @param {() => void} [options.onAsk] Called when the visitor asks for a search that has still to be fetched.
 * @param {(waiting: boolean) => void} [options.onWait] Told when they begin to wait for it and when that is over.
 * @param {(error: Error) => void} [options.onFail] Told why it did not come.
 * @param {HTMLElement | null} [options.button] The page's button for it, as long as the search is not there; it then has the button itself.
 * @param {HTMLElement | null} [options.toggle] A button that stays this door's own: it opens the search, and shuts it.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ open: () => void, toggle: () => void, close: () => boolean, hideBanner: () => boolean, clear: () => void, get: () => Promise<Search>,
 *   readonly search: Search | null }} `close` and `hideBanner` say whether there was anything to put away, `clear` does both. `get` fetches the
 *   search with nobody waiting for it; `search` is it once it is here.
 */
export function createSearchDoor({
  fetch,
  mayOpen = () => true,
  isWanted = mayOpen,
  onAsk = () => {},
  onWait = () => {},
  onFail = () => {},
  button = null,
  toggle: toggler = null,
  host = globalThis,
}) {
  let search = null,
    coming = null,
    isAsked = false;

  function get() {
    coming ??= Promise.resolve(fetch()).then(
      made => (search = made),
      error => {
        coming = null;
        throw error;
      },
    );
    return coming;
  }

  // What is written while the search is on its way; the world behind hears none of it.
  function keepKeys() {
    let text = '';
    function onKey(event) {
      const { key } = event;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || (key.length > 1 && key !== 'Backspace')) return;
      text = key === 'Backspace' ? text.slice(0, -1) : text + key;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    host.addEventListener('keydown', onKey, true);
    return () => {
      host.removeEventListener('keydown', onKey, true);
      return text;
    };
  }

  async function open() {
    if (!mayOpen()) return;
    if (search) return search.open();
    if (isAsked) return;
    isAsked = true;
    onAsk();
    const typed = keepKeys();
    onWait(true);
    let failure = null;
    try {
      await get();
    } catch (error) {
      failure = error;
    }
    const text = typed();
    isAsked = false;
    onWait(false);
    if (failure) onFail(failure);
    else if (isWanted()) search.open(text);
  }
  function close() {
    if (!search?.isOpen()) return false;
    search.close();
    return true;
  }
  function hideBanner() {
    if (!search?.isBannerShown?.()) return false;
    search.hideBanner();
    return true;
  }
  const toggle = () => void (close() || open());

  button?.addEventListener('click', () => search || open());
  toggler?.addEventListener('click', toggle);
  toggler?.addEventListener('pointerdown', event => event.stopPropagation()); // its click shuts the box, as a press elsewhere does

  return {
    open: () => void open(),
    toggle,
    close,
    hideBanner,
    clear() {
      close();
      hideBanner();
    },
    get,
    get search() {
      return search;
    },
  };
}
