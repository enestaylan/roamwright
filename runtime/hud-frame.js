/**
 * Generic HUD frame controller: periodic whereabouts readout refresh, auto-expiring inspection card
 * and toast banner timers, and 24-hour day-clock formatting. Zero per-frame allocations.
 * Worker-safe: DOM elements enter via parameters.
 * @module
 */

/**
 * Formats a normalised time of day (`0..1`, where 0 is midnight and 0.5 is noon) as `HH:MM`.
 *
 * @param {number} timeOfDay Fraction of the day in `[0, 1)`.
 * @returns {string} Zero-padded 24-hour clock string (e.g. `'09:30'`).
 */
export function formatDayClock(timeOfDay) {
  const m = Math.round(timeOfDay * 1440) % 1440;
  const h = (m / 60) | 0;
  const mm = m % 60;
  return `${h < 10 ? '0' : ''}${h}:${mm < 10 ? '0' : ''}${mm}`;
}

/**
 * Creates a HUD timer and whereabouts frame controller.
 *
 * @param {object} options
 * @param {() => HTMLElement} options.getLocName Returns the element showing the current place name.
 * @param {() => HTMLElement} options.getLocWay Returns the element showing distance and direction.
 * @param {() => HTMLElement} options.getCard Returns the inspection card container.
 * @param {() => HTMLElement} options.getToast Returns the toast notification element.
 * @param {(dt: number) => void} [options.updateCompass] Per-frame compass updater.
 * @param {() => { name: string, way: string } | null} options.readWhereabouts Returns updated `{ name, way }` when changed, or null.
 * @param {number} [options.lineEvery=0.5] Seconds between whereabouts recalculations.
 * @returns {{ state: { locT: number, toastT: number, cardT: number, cardOf: any }, update: (dt: number) => void,
 *   toast: (msg: string, secs?: number) => void, resetLocation: () => void }}
 */
export function createHudFrame({ getLocName, getLocWay, getCard, getToast, updateCompass = () => {}, readWhereabouts, lineEvery = 0.5 }) {
  const state = { locT: 0, toastT: 0, cardT: 0, cardOf: null };

  function update(dt) {
    updateCompass(dt);
    state.locT -= dt;
    if (state.locT <= 0) {
      state.locT = lineEvery;
      const next = readWhereabouts();
      if (next) {
        getLocName().textContent = next.name;
        getLocWay().textContent = next.way;
      }
    }
    if (state.cardT > 0) {
      state.cardT -= dt;
      if (state.cardT <= 0) {
        getCard().hidden = true;
        state.cardOf = null;
      }
    }
    if (state.toastT > 0) {
      state.toastT -= dt;
      if (state.toastT <= 0) getToast().classList.remove('show');
    }
  }

  function toast(msg, secs = 3.2) {
    const el = getToast();
    el.textContent = msg;
    el.classList.add('show');
    state.toastT = secs;
  }

  function resetLocation() {
    state.locT = 0;
  }

  return { state, update, toast, resetLocation };
}
