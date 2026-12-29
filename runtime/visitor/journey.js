/**
 * Cross-land journey persistence and arrival-handler registry.
 *
 * When travelling between separately loaded lands causes a fresh page load, the journey's
 * destination, travel mode (flying, altitude), return point, and arrival aim (`{ kind, id }`)
 * are recorded in session storage and consumed on the far side once the matching landing spot loads.
 *
 * ```js
 * const kept = new Map(),
 *   store = { getItem: key => kept.get(key) ?? null, setItem: (key, text) => kept.set(key, text), removeItem: key => kept.delete(key) },
 *   journeys = createJourneyStore({ getStorage: () => store });
 * journeys.onArrival('place', id => console.log('arrived at ' + id));
 * journeys.note({ land: 'haven', x: 40, z: -20, aim: { kind: 'place', id: 'mill' } }); // before the page is left
 * const journey = journeys.take('haven', 40, -20); // on the page that comes after it
 * if (journey?.aim) journeys.arrive(journey.aim);
 * ```
 *
 * Worker-safe: storage access enters via an optional getter.
 * @level page
 * @need a journey that goes on after the page of another land has loaded
 * @module
 */
import { createTabNote } from '../pages/tab-note.js';

/**
 * Creates a journey store backed by session storage (or an injected Storage-compatible object).
 *
 * @param {object} [options]
 * @param {string} [options.storageKey='roamwright:journey'] Session-storage key for the pending journey record.
 * @param {() => ({ getItem: (k: string) => string | null, setItem: (k: string, v: string) => void, removeItem: (k: string) => void } | null | undefined)} [options.getStorage]
 *   Returns the storage backend (defaults to `globalThis.sessionStorage`).
 * @returns {{ onArrival: (kind: string, act: (id: any) => any) => void,
 *   arrive: (aim: { kind: string, id?: any }) => any,
 *   note: (journey: { land: string, x: number, z: number, up?: number, fly?: boolean, aim?: { kind: string, id?: any } | null, from?: any }) => void,
 *   isFor: (kind: string) => boolean, take: (land: string, x: number, z: number) => object | null }}
 *   `arrive` gives back what its kind's act returned: a promise, where the place is not ready until it is kept. `isFor` says whether a journey of
 *   that aim is still on its way, so that a page fetches ahead what its end will need.
 */
export function createJourneyStore({ storageKey = 'roamwright:journey', getStorage = () => globalThis.sessionStorage } = {}) {
  const arrivals = {},
    kept = createTabNote({ key: storageKey, getStorage });
  return {
    onArrival(kind, act) {
      arrivals[kind] = act;
    },
    arrive: aim => arrivals[aim.kind]?.(aim.id),
    note: kept.keep,
    isFor: kind => kept.read()?.aim?.kind === kind,
    take(land, x, z) {
      const journey = kept.take();
      return journey && journey.land === land && journey.x === x && journey.z === z ? journey : null;
    },
  };
}
