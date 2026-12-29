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

/** Ordered quality preset names from lowest to highest: those a page may take by itself. */
export const LEVELS = ['low', 'medium', 'high'];
/** The presets above them that only the visitor's own hand takes: no guess, fit or trial opens a page on one. */
export const BY_HAND = Object.freeze(['ultra']);
/** Every preset a visitor may choose, from the lowest. */
export const CHOICES = Object.freeze([...LEVELS, ...BY_HAND]);
const AUTO = 'auto', // Automatic, where it is itself a choice: in an address, and in a world that opens on a level
  PARAM = 'quality';

/**
 * The quality that the page's address names, `?quality=low`, `medium`, `high`, `ultra` or `auto`, or null. It goes before everything else: what the visitor
 * chose before, what suits the device, and a level the world holds by itself. Nothing of it is kept: the same address without it opens as ever.
 *
 * @param {{ search?: string } | null} [location] The page's.
 * @param {readonly string[]} [choices=CHOICES] The levels there are.
 * @returns {string | null}
 */
export function askedQuality(location = globalThis.location, choices = CHOICES) {
  const asked = new URLSearchParams(location?.search ?? '').get(PARAM)?.toLowerCase();
  return asked === AUTO || choices.includes(asked) ? asked : null;
}

/**
 * An address of the same site with the quality this page's own address names, so that it holds from place to place.
 *
 * @param {string} address A path, or a whole address.
 * @param {{ search?: string } | null} [location] The page's.
 * @returns {string}
 */
export function withAskedQuality(address, location = globalThis.location) {
  const asked = askedQuality(location);
  if (!asked) return address;
  const [path, hash] = address.split('#');
  return `${path}${path.includes('?') ? '&' : '?'}${PARAM}=${asked}${hash === undefined ? '' : `#${hash}`}`;
}

// The visitor has chosen in the settings: their word is the newer one, and the address names no quality any more.
function dropAsked({ location, history }) {
  if (!askedQuality(location)) return;
  const query = new URLSearchParams(location.search);
  query.delete(PARAM);
  history?.replaceState?.(history.state, '', `${location.pathname}${query.size ? `?${query}` : ''}${location.hash ?? ''}`);
}
/**
 * The preset a level belongs to: a ladder names its levels by the one below them (`medium+card3`), and to a visitor they are that preset.
 *
 * @param {string} level
 * @returns {string}
 */
export const presetOf = level => level.split('+')[0];

/**
 * Returns the next lower quality preset in `levels`, or the lowest if already at the bottom; from a level of a ladder, the preset it stands on.
 *
 * @param {string} name Current quality level name.
 * @param {ReadonlyArray<string>} [levels=CHOICES] Ordered preset names from lowest to highest.
 * @returns {string}
 */
export function lowerQualityLevel(name, levels = CHOICES) {
  return levels.includes(name) ? levels[Math.max(0, levels.indexOf(name) - 1)] : presetOf(name);
}

/**
 * The preset taken by hand only that the next store of this name opens its page with, or null: the one its address names, else the visitor's own
 * choice, unless this one page is to open with another. It reads and changes nothing else, so a module that must know before the store is made may ask it.
 *
 * @param {string} namespace As for {@link createQualityStore}.
 * @param {{ byHand?: readonly string[], storage?: object }} [options] As there.
 * @returns {string | null}
 */
export function openedByHand(namespace, { byHand = BY_HAND, storage = globalThis } = {}) {
  try {
    if (storage.sessionStorage.getItem(`${namespace}:quality-once`)) return null;
    const chosen = askedQuality(storage.location) ?? storage.localStorage.getItem(`${namespace}:quality`);
    return byHand.includes(chosen) ? chosen : null;
  } catch {
    const asked = askedQuality(storage.location); // no storage: no choice was kept
    return byHand.includes(asked) ? asked : null;
  }
}

const TOO_MUCH_MS = 7 * 24 * 60 * 60 * 1000; // how long a preset a page was lost with is not tried again by itself

/**
 * Persists a world's manual quality choice, fitted preset, one-visit override, and adaptive scale in
 * browser storage under `<namespace>:quality*` keys.
 *
 * A manual choice holds until the visitor makes another or takes it back (`keepChoice(null)`); without one the page follows the device.
 * A preset of `byHand` is kept as a choice and as nothing else: read as a fit, a trial or a page's own level it is no level.
 *
 * On a performance-aimed device (`device.aim === 'performance'`), `keptFit()` is never below `performanceDefault`, so that a single
 * heavy view cannot trap later visits on a lower preset; what was found to hold above it is where the next visit starts.
 *
 * The address goes before all of it (`?quality=`, {@link askedQuality}) and overwrites nothing: `keptChoice()` then gives its level. Only the page after one that was
 * lost opens lower for once, or it would be lost again. A choice made on the page takes the word out of the address.
 *
 * @param {string} namespace Storage key prefix (for example `'myworld'`).
 * @param {object} [options]
 * @param {import('./device.js').Device | null} [options.device=null] Device description from `readDevice` or `describeDevice`.
 * @param {'low' | 'medium' | 'high'} [options.performanceDefault='medium'] Preset `keptFit()` returns on performance-aimed devices.
 * @param {string[]} [options.levels=LEVELS] The levels it may keep, the lowest first: the presets, and a ladder's between them (`names` of
 *   {@link runtime/device/quality-ladder!createQualityLadder | createQualityLadder}).
 * @param {readonly string[]} [options.byHand=BY_HAND] The presets above them that only the visitor's own choice opens a page with.
 * @param {string | null} [options.first=null] The preset chosen until the visitor chooses, Automatic among the choices; not on a performance-aimed device.
 * @param {object} [options.storage=globalThis] Host exposing `localStorage` and `sessionStorage`, and the page's `location` and `history`.
 * @returns {{ asked: () => string | null, keepChoice: (name: string | null) => void, keepFit: (name: string | null) => void, keepOnce: (name: string) => void,
 *   keepScale: (name: string, scale: number) => void, keptChoice: () => string | null, keptFit: () => string | null,
 *   keptOnce: (taken?: boolean) => string | null, keptScale: (name: string) => number, keepTrial: (name: string | null) => void,
 *   keepTooMuch: (name: string) => void, keptTooMuch: () => string | null, keepOffer: (name: string | null) => void,
 *   keptOffer: () => string | null, opensAt: string | null }} `keepTrial(name)` marks a preset as being tried while its
 *   page is shown, null when it is hidden or left: a page lost meanwhile leaves the mark, and the next store in the tab reads the
 *   preset as too much for the device. `keptTooMuch()` gives that preset for a week: another version of the world, or fewer other pages open, may fit.
 *   `keepOffer(name)` keeps that a preset of `byHand` may be suggested here, null that it may not: a word for the settings, which opens no
 *   page. One a page was lost with is not offered for that week either.
 *   `opensAt` is the preset no page opens below by itself, if there is one.
 */
export function createQualityStore(
  namespace,
  { device = null, performanceDefault = 'medium', levels = LEVELS, byHand = BY_HAND, first = null, storage = globalThis } = {},
) {
  const ONCE = `${namespace}:quality-once`, // in the tab's own storage: the preset its next page opens with, whatever is kept
    CHOSEN = `${namespace}:quality`,
    FITTED = `${namespace}:quality-fit`,
    SCALE = `${namespace}:quality-scale`,
    TRIAL = `${namespace}:quality-trial`, // in the tab's own storage: the preset on trial while its page is shown
    TOO_MUCH = `${namespace}:quality-too-much`, // the preset a page was lost with, and when
    OFFER = `${namespace}:quality-offer`, // the preset taken by hand only that this device has room for ...
    OFFER_LOST = `${namespace}:quality-offer-lost`; // ... and one a page was lost with, and when

  function read(key, among = levels) {
    try {
      const kept = storage.localStorage.getItem(key);
      return among.includes(kept) ? kept : null;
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
  // Where a world opens on a preset of its own, that is a choice as good as the visitor's, until they make one: Automatic is then one too.
  const asked = () => askedQuality(storage.location, [...LEVELS, ...byHand]),
    opensWith = first && device?.aim !== 'performance' ? first : null,
    keepChoice = name => {
      dropAsked(storage);
      write(CHOSEN, name ?? (opensWith && AUTO));
    };
  function keptChoice() {
    const kept = asked() ?? read(CHOSEN, [...levels, ...byHand, AUTO]);
    return kept === AUTO ? null : (kept ?? opensWith);
  }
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
  const keepTooMuch = name => write(byHand.includes(name) ? OFFER_LOST : TOO_MUCH, JSON.stringify({ name, at: Date.now() }));
  function lostLately(key, among) {
    try {
      const kept = JSON.parse(storage.localStorage.getItem(key)),
        age = Date.now() - kept?.at;
      return among.includes(kept?.name) && age >= 0 && age < TOO_MUCH_MS ? kept.name : null;
    } catch {
      return null;
    }
  }
  const keptTooMuch = () => lostLately(TOO_MUCH, levels),
    keepOffer = name => write(OFFER, name);
  function keptOffer() {
    const name = read(OFFER, byHand);
    return name === lostLately(OFFER_LOST, byHand) ? null : name;
  }
  try {
    const lost = storage.sessionStorage.getItem(TRIAL); // still there: the page before this one in the tab was never left
    if (levels.includes(lost)) keepTooMuch(lost);
    keepTrial(null);
  } catch {
    // no storage
  }

  return {
    asked,
    keepChoice,
    keepFit,
    keepOffer,
    keepOnce,
    keepScale,
    keepTooMuch,
    keepTrial,
    keptChoice,
    keptFit,
    keptOffer,
    keptOnce,
    keptScale,
    keptTooMuch,
    opensAt: levels[opensAt] ?? null,
  };
}
