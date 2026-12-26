/**
 * A log a visitor can send in: what went wrong and when, kept in the browser between visits and never longer than a set number of
 * lines.
 *
 * ```js
 * const log = createDiagnosticLog({ storageKey: 'haven:log' });
 * log.noteLog('error', 'the mill could not be raised');
 * console.log(log.readLog('error').length); // kept over the next visits too
 * ```
 *
 * @level page
 * @need what went wrong on a visitor's device, kept to be read later
 * @module
 */

import { whenIdle } from '../frames/when-idle.js';

/**
 * Bounded diagnostic entries, scoped to a page, visit and storage key.
 *
 * @param {object} options
 * @param {string} options.storageKey The browser storage key the log is kept under.
 * @param {Window} [options.page=globalThis] The page whose storage is used; a test gives a stand-in.
 * @param {number} [options.capacity=300] The most entries kept; the oldest go first.
 * @param {number} [options.saveDelayMs=1500] Milliseconds between an entry and its saving, so that a burst is saved once.
 * @param {number} [options.idleMs=5000] The longest a save waits for the page to be idle, milliseconds.
 * @param {number} [options.textLimit=600] The most letters of one entry.
 * @param {number} [options.perSecond=20] Entries taken in a second; the rest are counted and dropped.
 * @param {string} [options.visit] The mark this visit's entries carry; the time it began when left out.
 * @returns {object} `noteLog` adds an entry, `readLog(kind)` gives them all or those of one kind, `clearLog` empties the log, `save`
 *   writes it at once, `setLogPlace` takes a function that says where the visitor is, and `beforeLogRead` one that is called before
 *   the log is read.
 */
export function createDiagnosticLog({
  storageKey,
  page = globalThis,
  capacity = 300,
  saveDelayMs = 1500,
  idleMs = 5000,
  textLimit = 600,
  perSecond = 20,
  visit = Date.now().toString(36),
}) {
  let placeOf = () => '';
  function stored() {
    try {
      const list = JSON.parse(page.localStorage.getItem(storageKey));
      return Array.isArray(list) ? list : [];
    } catch {
      return []; // storage refused (a private window) or spoilt: start afresh
    }
  }
  const entries = stored();
  let saving = 0,
    burstAt = 0,
    burst = 0,
    dropped = 0;
  const saveSoon = () => whenIdle(save, { timeout: idleMs, page });
  function save() {
    saving = 0;
    try {
      page.localStorage.setItem(storageKey, JSON.stringify(entries));
    } catch {
      // storage full or refused: the log lives on in this visit
    }
  }

  function noteLog(kind, text) {
    const second = Math.floor(page.performance.now() / 1000);
    if (second !== burstAt) {
      burstAt = second;
      burst = 0;
    }
    if (++burst > perSecond) {
      dropped++;
      return;
    }
    if (dropped) {
      const left = dropped;
      dropped = 0;
      noteLog('warn', `${left} entries of the page's log left out: more than ${perSecond} came in one second`);
    }
    const words = String(text).slice(0, textLimit),
      last = entries[entries.length - 1];
    if (last && last.visit === visit && last.kind === kind && last.text === words) last.n = (last.n || 1) + 1;
    else {
      const entry = { t: new Date().toISOString(), kind, text: words, at: page.location.pathname + page.location.search, visit };
      if (kind !== 'note') entry.ctx = where();
      entries.push(entry);
      if (entries.length > capacity) entries.splice(0, entries.length - capacity);
    }
    if (!saving) saving = page.setTimeout(saveSoon, saveDelayMs);
  }

  function where() {
    try {
      return placeOf();
    } catch {
      return ''; // asked while the modules that know are still loading
    }
  }
  function setLogPlace(say) {
    placeOf = say;
  }

  const flushes = [];
  const beforeLogRead = flush => flushes.push(flush);
  function readLog(kind) {
    for (let i = 0; i < flushes.length; i++) flushes[i]();
    return kind ? entries.filter(entry => entry.kind === kind) : entries.slice();
  }
  function clearLog() {
    entries.length = 0;
    save();
  }
  return { beforeLogRead, clearLog, noteLog, readLog, save, setLogPlace };
}
