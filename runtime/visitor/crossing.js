/**
 * Going from a page that holds one land to a page that holds another. A world too large for one page is held a land at a time:
 * leaving for another land loads the page afresh, and a note kept for the next page says which land to raise, what to do on
 * arriving, and what the visitor brings with them. The note stays until the visitor has arrived: a page that the browser loads
 * again meanwhile (a phone short of memory, a picture the graphics card dropped) goes on to the same place.
 *
 * ```js
 * const crossing = createCrossing({
 *   key: 'crossing',
 *   carry: () => ({ seen: 3 }),
 *   whereabouts: () => ({ land: 'coast' }),
 *   open: land => location.assign(`/${land}/`),
 * });
 * ```
 *
 * @level page
 * @need going from one land to another, each a page of its own
 * @module
 */

const RESUME_WITHIN_MS = 5 * 60 * 1000, // a note left longer ago than this belongs to a visit that was given up
  TRIES = 3;

// How many pages began with the note and never arrived, or null for a note this page has nothing to do with.
function triedOf(note, page, tries) {
  const tried = note.tried ?? 0;
  return tried && (tried >= tries || note.page !== page || Date.now() - note.at > RESUME_WITHIN_MS) ? null : tried;
}

/**
 * How many pages before this one began the same arrival and were lost on the way, read without taking the note: a page may then
 * open lighter than the ones that were lost. A page the visitor left by themselves, for another or by loading it again, is not among them.
 * @param {string} key The name the note is kept under.
 * @param {{ page?: () => string, storage?: () => Storage }} [options] As `createCrossing` has them.
 * @returns {number}
 */
export function arrivalsLost(key, { page = () => location.pathname, storage = () => sessionStorage } = {}) {
  try {
    const text = storage().getItem(key);
    if (!text) return 0;
    const note = JSON.parse(text);
    return Math.max(0, (triedOf(note, page(), TRIES) ?? 0) - (note.left ?? 0));
  } catch {
    return 0;
  }
}

/**
 * @param {object} options
 * @param {string} options.key The name the note is kept under.
 * @param {() => object} options.carry What the visitor brings (what they have seen, the hour), as plain data written into the note.
 * @param {() => ({ land: string, spot: object } | null)} options.whereabouts The land they leave and where they stand on it, or null
 *   when they are on none: crossing back to a land with no spot of its own to go to sets them down there again.
 * @param {(land: string, arrival: object) => void} options.open Loads the page that raises `land`.
 * @param {number} [options.tries=3] How many pages may try to arrive with one note; after them the visitor meets the title.
 * @param {() => string} [options.page] The address of this page: a note that one page has begun with is not another address's.
 * @param {() => Storage} [options.storage]
 * @param {EventTarget} [options.leaving] What tells that the page is left (`pagehide`) or shown again (`pageshow`): the window.
 * @returns {{ cross: (land: string, arrival: object) => void, hold: (land: string, arrival: object) => void,
 *   take: () => (object | null), arrived: () => void, recall: (note: object) => void, stoodOn: (land: string) => (object | undefined) }}
 *   `hold(land, arrival)`: leaves the note for this same page, which raises the land itself, should it be loaded again.
 *   `take()`: the note left for this page, with `tried`, how many pages began with it before. `arrived()`: the visitor stands in the
 *   world, and the note goes. `recall(note)`: remembers where the visitor stood on the lands they left. `stoodOn(land)`: that spot,
 *   if they have been there on this visit.
 */
export function createCrossing({
  key,
  carry,
  whereabouts,
  open,
  tries = TRIES,
  page = () => location.pathname,
  storage = () => sessionStorage,
  leaving = globalThis,
}) {
  const stood = {};
  let begun = false; // whether this page is on its way with the note
  function write(note) {
    try {
      storage().setItem(key, JSON.stringify(note));
    } catch {
      // Storage can be denied with cookies: the crossing still opens its page, without a note.
    }
  }
  const noteFor = (land, arrival) => ({ land, arrival, ...carry(), stood });
  // A page that runs short is gone without a word; one that is left says so, and is then no page lost.
  function noteLeft(by) {
    if (!begun) return;
    try {
      const note = JSON.parse(storage().getItem(key));
      if (note?.tried) write({ ...note, left: Math.max(0, (note.left ?? 0) + by) });
    } catch {
      // denied storage kept no note
    }
  }
  leaving?.addEventListener?.('pagehide', () => noteLeft(1));
  leaving?.addEventListener?.('pageshow', event => event.persisted && noteLeft(-1)); // back as it was: it may still be lost
  function cross(land, arrival) {
    const left = whereabouts();
    if (left) stood[left.land] = left.spot;
    write(noteFor(land, arrival));
    begun = false;
    open(land, arrival);
  }
  function hold(land, arrival) {
    write({ ...noteFor(land, arrival), tried: 1, page: page(), at: Date.now() });
    begun = true;
  }
  function arrived() {
    begun = false;
    try {
      if (JSON.parse(storage().getItem(key))?.tried) storage().removeItem(key); // a crossing begun since keeps its own note
    } catch {
      // denied storage kept no note
    }
  }
  function take() {
    try {
      const text = storage().getItem(key);
      if (!text) return null;
      storage().removeItem(key);
      const note = JSON.parse(text),
        tried = triedOf(note, page(), tries);
      if (tried === null) return null;
      write({ ...note, tried: tried + 1, page: page(), at: Date.now() });
      begun = true;
      return { ...note, tried };
    } catch {
      return null; // denied storage, or a note that cannot be read, is an ordinary fresh visit
    }
  }
  return { cross, hold, take, arrived, recall: note => Object.assign(stood, note.stood), stoodOn: land => stood[land] };
}
