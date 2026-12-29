/**
 * Generic in-place floating world search combobox, scrollable 8-row listbox, nearest-name fallback,
 * WAI-ARIA roles, keyboard navigation, and compact arrival banner with an "Another" action.
 *
 * Uses no backdrop blur or blend modes over the 3D scene and injects its own scoped stylesheet once
 * on first open. Worker-safe: DOM nodes and host enter through parameters.
 *
 * ```js
 * const places = [{ name: 'Harbour' }];
 * const box = createWorldSearchBox({ mount: document.body, search: text => places.filter(({ name }) => name.includes(text)), onPick() {} });
 * ```
 *
 * @level page
 * @need a search box over my world that leads to a place by its name
 * @module
 */

import { listensUntil } from '../pages/events.js';
import { addWorldSearchStyle } from './world-search-style.js';

const DEFAULT_WORDS = {
  label: 'Search the world',
  placeholder: 'Search places, people, animals, ships…',
  resultsLabel: 'Search results',
  close: 'Close search',
  another: 'Another',
  dismiss: 'Dismiss',
  onePlace: 'one place',
  places: n => `${n} places`,
  inScene: 'in a scene',
  nothingFound: q => `Nothing found for “${q}”.`,
  nearestHeading: 'Nearest:',
  more: (n, listed) => (listed ? `… ${n.toLocaleString('en')} more` : `… ${n.toLocaleString('en')} more: write to find them`),
};

/**
 * Escapes HTML special characters for safe string interpolation.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Creates a floating in-place world search box and arrival banner bound to caller callbacks.
 *
 * @param {object} options
 * @param {HTMLElement} options.mount Container element into which the box and banner are appended.
 * @param {HTMLElement | null} [options.button=null] Trigger button whose `aria-expanded` / `.on` state mirrors open state.
 * @param {(query: string) => { query: string, matches: Array<object>, nearest: Array<object>, total: number }} options.search
 * @param {(entry: object) => void} options.onPick Called when the user selects an entry (click, tap, or Enter).
 * @param {() => void} [options.onAnother] Called when the user activates the banner's "Another" button.
 * @param {{ code: string, label: string } | null} [options.anotherKey=null] Key that does the same while the button shows; the button
 *   names it, in an element of class `ws-banner-key` that a page may hide where there is no keyboard.
 * @param {number} [options.bannerSeconds=5] How long the banner is shown; its key goes on working after it, until `hideBanner()`.
 * @param {() => boolean} [options.keyFree] Whether that key is the banner's at this moment (false while the page is busy).
 * @param {() => void} [options.onOpen] Called just before the box opens.
 * @param {() => void} [options.onClose] Called right after the box closes.
 * @param {(entry: object) => string} [options.formatCount] Formats the right-hand spot count string for a row.
 * @param {(spot: object) => string} [options.placeOf] Names the place a spot lies in, so that a row counts places; without it each spot is one.
 * @param {Partial<typeof DEFAULT_WORDS>} [options.words] UI strings override.
 * @param {string} [options.idPrefix='ws'] Prefix for DOM element ids (combobox/listbox/options).
 * @param {object} [options.host=globalThis] Host exposing `document`.
 * @returns {{
 *   box: HTMLElement,
 *   input: HTMLInputElement,
 *   list: HTMLElement,
 *   banner: HTMLElement,
 *   open: () => void,
 *   close: (restoreFocus?: boolean) => void,
 *   toggle: () => void,
 *   isOpen: () => boolean,
 *   setQuery: (text: string) => void,
 *   showBanner: (options: { text: string, hasAnother?: boolean }) => void,
 *   hideBanner: () => void,
 *   dispose: () => void
 * }}
 */
export function createWorldSearchBox({
  mount,
  button = null,
  search,
  onPick,
  onAnother = () => {},
  anotherKey = null,
  bannerSeconds = 5,
  keyFree = () => true,
  onOpen = () => {},
  onClose = () => {},
  formatCount = null,
  placeOf = null,
  words = {},
  idPrefix = 'ws',
  host = globalThis,
}) {
  const doc = host.document;
  const say = { ...DEFAULT_WORDS, ...words };
  addWorldSearchStyle(doc);

  const boxId = `${idPrefix}-box`;
  const listId = `${idPrefix}-list`;
  const optId = i => `${idPrefix}-opt-${i}`;

  const box = doc.createElement('div');
  box.className = 'ws-box';
  box.id = boxId;
  box.setAttribute('role', 'search');
  box.setAttribute('aria-label', say.label);
  box.hidden = true;

  const head = doc.createElement('div');
  head.className = 'ws-head';

  const input = doc.createElement('input');
  input.className = 'ws-input';
  input.type = 'search';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', listId);
  input.setAttribute('aria-label', say.label);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.placeholder = say.placeholder;

  const closeBtn = doc.createElement('button');
  closeBtn.className = 'ws-close';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', say.close);
  closeBtn.textContent = '×';

  head.appendChild(input);
  head.appendChild(closeBtn);

  const emptyEl = doc.createElement('div');
  emptyEl.className = 'ws-empty';
  emptyEl.hidden = true;

  const list = doc.createElement('ul');
  list.className = 'ws-list';
  list.id = listId;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', say.resultsLabel);

  const live = doc.createElement('div');
  live.className = 'ws-live';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  box.appendChild(head);
  box.appendChild(emptyEl);
  // The last line, always in sight while names are left: how many, fewer with each row scrolled past.
  const moreEl = doc.createElement('div');
  moreEl.className = 'ws-more';
  moreEl.setAttribute('aria-hidden', 'true'); // the live line tells the count
  moreEl.hidden = true;

  box.appendChild(list);
  box.appendChild(moreEl);
  box.appendChild(live);

  const banner = doc.createElement('div');
  banner.className = 'ws-banner';
  banner.id = `${idPrefix}-banner`;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.hidden = true;

  const bannerText = doc.createElement('span');
  bannerText.className = 'ws-banner-text';

  const anotherBtn = doc.createElement('button');
  anotherBtn.className = 'ws-banner-next';
  anotherBtn.type = 'button';
  anotherBtn.textContent = say.another;
  if (anotherKey) {
    const keyName = doc.createElement('span');
    keyName.className = 'ws-banner-key';
    keyName.textContent = ` (${anotherKey.label})`;
    anotherBtn.appendChild(keyName);
    anotherBtn.setAttribute('aria-keyshortcuts', anotherKey.label);
  }
  anotherBtn.hidden = true;

  const dismissBtn = doc.createElement('button');
  dismissBtn.className = 'ws-banner-close';
  dismissBtn.type = 'button';
  dismissBtn.setAttribute('aria-label', say.dismiss);
  dismissBtn.textContent = '×';

  banner.appendChild(bannerText);
  banner.appendChild(anotherBtn);
  banner.appendChild(dismissBtn);

  mount.appendChild(box);
  mount.appendChild(banner);

  if (button) {
    button.setAttribute('aria-controls', boxId);
    button.setAttribute('aria-expanded', 'false');
  }

  let shown = [];
  let found = 0; // how many names the search found, listed or not
  let active = -1;
  let openState = false;
  let another = false; // whether "Another" is to be had: its key goes on when the banner has gone
  let bannerTimer = 0;
  const cleanups = [];
  const listen = listensUntil(cleanups);

  function countText(entry) {
    if (formatCount) return formatCount(entry);
    if (entry.sceneOnly) return say.inScene;
    const spots = entry.spots ?? [],
      n = placeOf ? new Set(spots.map(placeOf)).size : spots.length;
    return n === 1 ? say.onePlace : say.places(n);
  }

  function showMore() {
    const row = list.children[0]?.offsetHeight || 0,
      seen =
        row && list.clientHeight
          ? Math.min(shown.length, Math.floor((list.scrollTop + list.clientHeight + row * 0.4) / row))
          : shown.length,
      left = found - seen;
    moreEl.hidden = left <= 0;
    moreEl.textContent = left > 0 ? say.more(left, seen < shown.length) : '';
  }

  function updateActive(next) {
    if (!shown.length) {
      active = -1;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    const clamped = ((next % shown.length) + shown.length) % shown.length;
    const rows = list.children;
    if (active >= 0 && rows[active]) rows[active].setAttribute('aria-selected', 'false');
    active = clamped;
    const row = rows[active];
    if (row) {
      row.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', optId(active));
      row.scrollIntoView?.({ block: 'nearest' });
    }
  }

  function render() {
    const query = input.value;
    const res = search(query);
    const items = res.matches.length ? res.matches : res.nearest;
    shown = items;
    active = items.length ? 0 : -1;

    if (!res.matches.length && res.query) {
      emptyEl.hidden = false;
      emptyEl.innerHTML =
        `${escapeHtml(say.nothingFound(res.query))}` + (res.nearest.length ? ` <strong>${escapeHtml(say.nearestHeading)}</strong>` : '');
    } else {
      emptyEl.hidden = true;
      emptyEl.textContent = '';
    }

    list.innerHTML = '';
    for (let i = 0; i < items.length; i++) {
      const entry = items[i];
      const item = doc.createElement('li');
      item.id = optId(i);
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      item.dataset.index = String(i);
      item.innerHTML =
        `<span class="ws-name">${escapeHtml(entry.name)}</span>` +
        `<span class="ws-meta"><span class="ws-kind">${escapeHtml(entry.kind)}</span>` +
        `<span class="ws-count">${escapeHtml(countText(entry))}</span></span>`;
      list.appendChild(item);
    }
    list.scrollTop = 0;
    found = res.matches.length ? res.total : items.length;
    moreEl.hidden = found <= 0; // it takes its own height before the rows in sight are counted
    showMore();

    if (items.length) input.setAttribute('aria-activedescendant', optId(0));
    else input.removeAttribute('aria-activedescendant');

    if (res.query) {
      live.textContent = res.matches.length
        ? `${res.total} result${res.total === 1 ? '' : 's'}, top match ${res.matches[0].name}`
        : `${say.nothingFound(res.query)}${res.nearest.length ? ` ${say.nearestHeading} ${res.nearest.map(e => e.name).join(', ')}` : ''}`;
    } else {
      live.textContent = '';
    }
  }

  function pickAt(index) {
    const entry = shown[index];
    if (!entry) return;
    close(false);
    onPick(entry);
  }

  // `typed` is what the visitor wrote before the box was there: it is searched for as if written in it.
  function open(typed = '') {
    if (typed) input.value = typed;
    if (openState) {
      input.focus?.();
      return;
    }
    onOpen();
    openState = true;
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (button) {
      button.classList.add('on');
      button.setAttribute('aria-expanded', 'true');
    }
    render();
    input.focus?.();
    if (!typed) input.select?.();
  }

  function close(restoreFocus = false) {
    if (!openState) return;
    openState = false;
    box.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    if (button) {
      button.classList.remove('on');
      button.setAttribute('aria-expanded', 'false');
    }
    onClose(restoreFocus);
    if (restoreFocus && button) button.focus?.();
  }

  function toggle() {
    if (openState) close(true);
    else open();
  }

  function setQuery(text) {
    input.value = text;
    if (openState) render();
  }

  function showBanner({ text, hasAnother = false }) {
    bannerText.textContent = text;
    anotherBtn.hidden = !hasAnother;
    another = hasAnother;
    banner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(putBannerAway, bannerSeconds * 1000);
  }

  function putBannerAway() {
    clearTimeout(bannerTimer);
    banner.hidden = true;
  }

  function hideBanner() {
    putBannerAway();
    another = false;
  }

  listen(input, 'input', render);
  listen(input, 'keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      updateActive(active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      updateActive(active - 1);
    } else if (event.key === 'Home' && shown.length) {
      event.preventDefault();
      event.stopPropagation();
      updateActive(0);
    } else if (event.key === 'End' && shown.length) {
      event.preventDefault();
      event.stopPropagation();
      updateActive(shown.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (active >= 0) pickAt(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  });

  // Select on pointerdown (preventing blur before tap on touch screens) and click fallback.
  let pickedOnPointer = false;
  listen(list, 'pointerdown', event => {
    const item = event.target?.closest?.('li[data-index]');
    if (!item) return;
    event.preventDefault();
    pickedOnPointer = true;
    pickAt(Number(item.dataset.index));
  });
  listen(list, 'click', event => {
    if (pickedOnPointer) {
      pickedOnPointer = false;
      return;
    }
    const li = event.target?.closest?.('li[data-index]');
    if (li) pickAt(Number(li.dataset.index));
  });

  listen(closeBtn, 'click', () => close(true));
  listen(list, 'scroll', showMore);
  // The list settles after its rows are drawn (the line below it takes its height, a phone's keyboard rises): count again by what is in sight.
  if (host.ResizeObserver) {
    const watch = new host.ResizeObserver(showMore);
    watch.observe(list);
    cleanups.push(() => watch.disconnect());
  }
  listen(moreEl, 'click', () => (list.scrollTop += list.clientHeight || 0));
  listen(anotherBtn, 'click', () => onAnother());
  listen(dismissBtn, 'click', putBannerAway);
  if (anotherKey)
    listen(doc, 'keydown', event => {
      if (event.code !== anotherKey.code || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (openState || !another || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName ?? '') || !keyFree()) return;
      event.preventDefault?.();
      onAnother();
    });

  // Tapping or clicking anywhere outside the search box and trigger button closes it without blocking the world.
  listen(doc, 'pointerdown', e => {
    if (!openState) return;
    const t = e.target;
    if (box.contains?.(t) || button?.contains?.(t)) return;
    close(false);
  });

  function dispose() {
    for (let i = 0; i < cleanups.length; i++) cleanups[i]();
    cleanups.length = 0;
    clearTimeout(bannerTimer);
    box.remove?.();
    banner.remove?.();
  }

  return {
    box,
    input,
    list,
    banner,
    open,
    close,
    toggle,
    isOpen: () => openState,
    setQuery,
    showBanner,
    hideBanner,
    dispose,
  };
}
