/** Ordered quality preset names from lowest to highest. */
export const LEVELS = ['low', 'medium', 'high'];

/**
 * Persists a world's manual quality choice, fitted preset, one-visit override, and adaptive scale in
 * browser storage under `<namespace>:quality*` keys.
 *
 * On a performance-aimed device (`device.aim === 'performance'`), `keptFit()` returns `performanceDefault`
 * instead of reading the previously fitted preset from storage so a single heavy view cannot trap later
 * visits on a lower preset. A `?q=<level>` query parameter (when `query` is passed) seeds the one-visit
 * override without overwriting the visitor's saved manual choice.
 *
 * @param {string} namespace Storage key prefix (for example `'myworld'`).
 * @param {object} [options]
 * @param {import('./device.js').Device | null} [options.device=null] Device description from `readDevice` or `describeDevice`.
 * @param {'low' | 'medium' | 'high'} [options.performanceDefault='medium'] Preset `keptFit()` returns on performance-aimed devices.
 * @param {{ get: (name: string) => string | null } | null} [options.query=null] Opening URL query parameters (`URLSearchParams`).
 * @param {string} [options.queryParam='q'] Query parameter name checked for a one-visit preset override.
 * @param {object} [options.storage=globalThis] Host exposing `localStorage` and `sessionStorage`.
 * @returns {{ keepChoice: (name: string | null) => void, keepFit: (name: string | null) => void, keepOnce: (name: string) => void,
 *   keepScale: (name: string, scale: number) => void, keptChoice: () => string | null, keptFit: () => string | null,
 *   keptOnce: (taken?: boolean) => string | null, keptScale: (name: string) => number }}
 */
export function createQualityStore(
  namespace,
  { device = null, performanceDefault = 'medium', query = null, queryParam = 'q', storage = globalThis } = {},
) {
  const ONCE = `${namespace}:quality-once`, // in the tab's own storage: the preset its next page opens with, whatever is kept
    CHOSEN = `${namespace}:quality`,
    FITTED = `${namespace}:quality-fit`,
    SCALE = `${namespace}:quality-scale`;

  function read(key) {
    try {
      const kept = storage.localStorage.getItem(key);
      return LEVELS.includes(kept) ? kept : null;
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
      return LEVELS.includes(kept) ? kept : null;
    } catch {
      return null;
    }
  }
  const keptChoice = () => read(CHOSEN),
    keptFit = device?.aim === 'performance' ? () => performanceDefault : () => read(FITTED),
    keepChoice = name => write(CHOSEN, name),
    keepFit = name => write(FITTED, name);

  const asked = query?.get?.(queryParam);
  if (LEVELS.includes(asked)) keepOnce(asked);

  return { keepChoice, keepFit, keepOnce, keepScale, keptChoice, keptFit, keptOnce, keptScale };
}
