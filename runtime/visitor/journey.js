/**
 * Cross-land journey persistence and arrival-handler registry.
 *
 * When travelling between separately loaded lands causes a fresh page load, the journey's
 * destination, travel mode (flying, altitude), return point, and arrival aim (`{ kind, id }`)
 * are recorded in session storage and consumed on the far side once the matching landing spot loads.
 * Worker-safe: storage access enters via an optional getter.
 *
 * @level world
 * @module
 */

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
 *   take: (land: string, x: number, z: number) => object | null }}
 *   `arrive` gives back what its kind's act returned: a promise, where the place is not ready until it is kept.
 */
export function createJourneyStore({
  storageKey = 'roamwright:journey',
  getStorage = () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null),
} = {}) {
  const arrivals = {};

  function onArrival(kind, act) {
    arrivals[kind] = act;
  }

  function arrive(aim) {
    return arrivals[aim.kind]?.(aim.id);
  }

  function note(journey) {
    try {
      const storage = getStorage();
      if (storage) storage.setItem(storageKey, JSON.stringify(journey));
    } catch {
      // Storage unavailable (for example a restricted private window): travel proceeds without the arrival note.
    }
  }

  function take(land, x, z) {
    let journey = null;
    try {
      const storage = getStorage();
      if (!storage) return null;
      journey = JSON.parse(storage.getItem(storageKey));
      storage.removeItem(storageKey);
    } catch {
      return null;
    }
    return journey && journey.land === land && journey.x === x && journey.z === z ? journey : null;
  }

  return { onArrival, arrive, note, take };
}
