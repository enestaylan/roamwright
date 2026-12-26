/**
 * Remembers which preset a visitor chose, or was found to suit the device, from one visit to the next.
 *
 * ```js
 * const store = createQualityStore('meadow');
 * ```
 *
 * @level matter
 * @need a visitor's choice of quality, kept for the next visit
 * @module
 */

/** Ordered quality preset names from lowest to highest. */
export const LEVELS = ['low', 'medium', 'high'];
/**
 * The preset a level belongs to: a ladder names its levels by the one below them (`medium+card3`), and to a visitor they are that preset.
 *
 * @param {string} level
 * @returns {string}
 */
export const presetOf = level => level.split('+')[0];

const TOO_MUCH_MS = 7 * 24 * 60 * 60 * 1000; // how long a preset a page was lost with is not tried again by itself

/**
 * Persists a world's manual quality choice, fitted preset, one-visit override, and adaptive scale in
 * browser storage under `<namespace>:quality*` keys.
 *
 * A manual choice holds until the visitor makes another or takes it back (`keepChoice(null)`); without one the page follows the device.
 *
 * On a performance-aimed device (`device.aim === 'performance'`), `keptFit()` is never below `performanceDefault`, so that a single
 * heavy view cannot trap later visits on a lower preset; what was found to hold above it is where the next visit starts. A `?q=<level>` query parameter (when `query` is passed) seeds the one-visit
 * override without overwriting the visitor's saved manual choice.
 *
 * @param {string} namespace Storage key prefix (for example `'myworld'`).
 * @param {object} [options]
 * @param {import('./device.js').Device | null} [options.device=null] Device description from `readDevice` or `describeDevice`.
 * @param {'low' | 'medium' | 'high'} [options.performanceDefault='medium'] Preset `keptFit()` returns on performance-aimed devices.
 * @param {{ get: (name: string) => string | null } | null} [options.query=null] Opening URL query parameters (`URLSearchParams`).
 * @param {string} [options.queryParam='q'] Query parameter name checked for a one-visit preset override.
 * @param {string[]} [options.levels=LEVELS] The levels it may keep, the lowest first: the presets, and a ladder's between them (`names` of
 *   {@link runtime/device/quality-ladder!createQualityLadder | createQualityLadder}).
 * @param {object} [options.storage=globalThis] Host exposing `localStorage` and `sessionStorage`.
 * @returns {{ keepChoice: (name: string | null) => void, keepFit: (name: string | null) => void, keepOnce: (name: string) => void,
 *   keepScale: (name: string, scale: number) => void, keptChoice: () => string | null, keptFit: () => string | null,
 *   keptOnce: (taken?: boolean) => string | null, keptScale: (name: string) => number, keepTrial: (name: string | null) => void,
 *   keepTooMuch: (name: string) => void, keptTooMuch: () => string | null,
 *   opensAt: string | null }} `keepTrial(name)` marks a preset as being tried while its
 *   page is shown, null when it is hidden or left: a page lost meanwhile leaves the mark, and the next store in the tab reads the
 *   preset as too much for the device. `keptTooMuch()` gives that preset for a week: another version of the world, or fewer other pages open, may fit.
 *   `opensAt` is the preset no page opens below by itself, if there is one.
 */
export function createQualityStore(
  namespace,
  { device = null, performanceDefault = 'medium', query = null, queryParam = 'q', levels = LEVELS, storage = globalThis } = {},
) {
  const ONCE = `${namespace}:quality-once`, // in the tab's own storage: the preset its next page opens with, whatever is kept
    CHOSEN = `${namespace}:quality`,
    FITTED = `${namespace}:quality-fit`,
    SCALE = `${namespace}:quality-scale`,
    TRIAL = `${namespace}:quality-trial`, // in the tab's own storage: the preset on trial while its page is shown
    TOO_MUCH = `${namespace}:quality-too-much`; // the preset a page was lost with, and when

  function read(key) {
    try {
      const kept = storage.localStorage.getItem(key);
      return levels.includes(kept) ? kept : null;
    } catch {
      return null; // no storage (a private window)
    }
  }
  function write(key, value) {
    try {
      if (value) storage.localStorage.setItem(key, value);
      else storage.localStorage.removeItem(key);
    } catch {
      // no storage: it holds for this page
    }
  }
  // The share of each side the preset `name` was last drawn at, if it was found for that preset.
  function keptScale(name) {
    try {
      const kept = JSON.parse(storage.localStorage.getItem(SCALE));
      return kept?.name === name && kept.scale > 0 && kept.scale <= 1 ? kept.scale : 1;
    } catch {
      return 1;
    }
  }
  const keepScale = (name, scale) => write(SCALE, JSON.stringify({ name, scale }));
  // The preset this tab's next page opens with for once, and that preset on the page it was left for (read twice there: by the
  // renderer for its canvas, then by the fit, which lets go of it with `taken`).
  function keepOnce(name) {
    try {
      storage.sessionStorage.setItem(ONCE, name);
    } catch {
      // no storage: the next page opens as kept
    }
  }
  function keptOnce(taken = false) {
    try {
      const kept = storage.sessionStorage.getItem(ONCE);
      if (taken) storage.sessionStorage.removeItem(ONCE);
      return levels.includes(kept) ? kept : null;
    } catch {
      return null;
    }
  }
  const keepChoice = name => write(CHOSEN, name),
    keptChoice = () => read(CHOSEN);
  const opensAt = device?.aim === 'performance' ? levels.indexOf(performanceDefault) : -1, // no page opens below it by itself
    keptFit = () => (opensAt < 0 ? read(FITTED) : levels[Math.max(opensAt, levels.indexOf(read(FITTED)))]),
    keepFit = name => write(FITTED, name);

  // The preset a page is trying above the one it opened with, or null once it is hidden or left as pages are.
  function keepTrial(name) {
    try {
      if (name) storage.sessionStorage.setItem(TRIAL, name);
      else storage.sessionStorage.removeItem(TRIAL);
    } catch {
      // no storage: a lost page is not known of
    }
  }
  // A page was lost with this preset (its memory, or the card's picture): it is not tried again by itself for a while.
  const keepTooMuch = name => write(TOO_MUCH, JSON.stringify({ name, at: Date.now() }));
  function keptTooMuch() {
    try {
      const kept = JSON.parse(storage.localStorage.getItem(TOO_MUCH)),
        age = Date.now() - kept?.at;
      return levels.includes(kept?.name) && age >= 0 && age < TOO_MUCH_MS ? kept.name : null;
    } catch {
      return null;
    }
  }
  try {
    const lost = storage.sessionStorage.getItem(TRIAL); // still there: the page before this one in the tab was never left
    if (levels.includes(lost)) keepTooMuch(lost);
    keepTrial(null);
  } catch {
    // no storage
  }

  const asked = query?.get?.(queryParam);
  if (levels.includes(asked)) keepOnce(asked);

  return {
    keepChoice,
    keepFit,
    keepOnce,
    keepScale,
    keepTooMuch,
    keepTrial,
    keptChoice,
    keptFit,
    keptOnce,
    keptScale,
    keptTooMuch,
    opensAt: levels[opensAt] ?? null,
  };
}
