/**
 * Generic HUD frame controller: periodic whereabouts readout refresh, auto-expiring toast banner, and 24-hour day-clock formatting. Zero
 * per-frame allocations. The card of who or what was pressed is `runtime/pages/info-card.js`.
 *
 * ```js
 * const line = document.createElement('p'),
 *   hud = createHudFrame({
 *     getLocName: () => line,
 *     getLocWay: () => line,
 *     getToast: () => line,
 *     readWhereabouts: () => null,
 *   });
 * hud.toast('The last boat goes at dusk.', 3);
 * hud.update(1 / 60); // each frame
 * console.log(formatDayClock(0.75)); // '18:00'
 * ```
 *
 * Worker-safe: DOM elements enter via parameters.
 * @level page
 * @need the hour, the line that says where one is, and a passing message
 * @module
 */
import { pageElement } from './page-theme.js';

const DAY_MINUTES = 1440;

/**
 * Formats a normalised time of day (`0..1`, where 0 is midnight and 0.5 is noon) as `HH:MM`.
 *
 * @param {number} timeOfDay Fraction of the day in `[0, 1)`.
 * @returns {string} Zero-padded 24-hour clock string (e.g. `'09:30'`).
 */
export function formatDayClock(timeOfDay) {
  const m = Math.round(timeOfDay * DAY_MINUTES) % DAY_MINUTES;
  const h = (m / 60) | 0;
  const mm = m % 60;
  return `${h < 10 ? '0' : ''}${h}:${mm < 10 ? '0' : ''}${mm}`;
}

/**
 * Creates a HUD timer and whereabouts frame controller.
 *
 * @param {object} options
 * @param {() => HTMLElement} options.getLocName Returns the element showing the name of the location.
 * @param {() => HTMLElement} options.getLocWay Returns the element showing distance and direction.
 * @param {() => HTMLElement} options.getToast Returns the toast notification element.
 * @param {(dt: number) => void} [options.updateCompass] Per-frame compass updater.
 * @param {() => { name: string, way: string } | null} options.readWhereabouts Returns updated `{ name, way }` when changed, or null.
 * @param {number} [options.lineEvery=0.5] Seconds between whereabouts recalculations.
 * @returns {{ state: { locT: number, toastT: number }, update: (dt: number) => void,
 *   toast: (msg: string, secs?: number, act?: { text: string, does: () => void }) => void, resetLocation: () => void }} `toast` shows a line for so
 *   long, with a button after its words where there is something to do about it.
 */
export function createHudFrame({ getLocName, getLocWay, getToast, updateCompass = () => {}, readWhereabouts, lineEvery = 0.5 }) {
  const state = { locT: 0, toastT: 0 };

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
    if (state.toastT > 0) {
      state.toastT -= dt;
      if (state.toastT <= 0) getToast().classList.remove('show');
    }
  }

  function toast(msg, secs = 3.2, act = null) {
    const element = getToast();
    if (!msg) {
      element.classList.remove('show'); // an empty line takes away the one that is shown, which fades with its words
      state.toastT = 0;
      return;
    }
    element.textContent = act ? `${msg} ` : msg;
    if (act) {
      const button = pageElement(element.ownerDocument, 'button', { type: 'button' }, act.text);
      button.addEventListener('click', () => act.does());
      element.append(button);
    }
    element.classList.add('show');
    state.toastT = secs;
  }

  function resetLocation() {
    state.locT = 0;
  }

  return { state, update, toast, resetLocation };
}
