/**
 * Timed "way back" return offer after fast travel: remembers the visitor's prior spot, shows a
 * temporary button when the journey moved farther than `nearDistance`, and invokes `onReturn(spot)`
 * when clicked. Worker-safe: DOM button and timers enter via parameters.
 *
 * ```js
 * const button = document.createElement('button'),
 *   way = createWayBack({ getButton: () => button, onReturn: spot => console.log('back to', spot.x, spot.z) });
 * way.offer({ land: 'haven', x: 0, z: 0 }, 'haven', 300, 400); // shown for five seconds: it was farther than 60 metres
 * way.trigger();
 * ```
 *
 * @level page
 * @need a button that leads back after a journey
 * @module
 */

/**
 * Creates a timed way-back offer controller.
 *
 * @param {object} options
 * @param {() => HTMLElement | null} options.getButton Returns the way-back button element.
 * @param {() => boolean} [options.canReturn] Returns true when returning is currently permitted (e.g. play mode).
 * @param {(spot: object) => void} options.onReturn Executes the return journey to `spot`.
 * @param {number} [options.nearDistance=60] Metres within which a journey on the same land offers no way back.
 * @param {number} [options.offerSeconds=5] Seconds the offer button remains shown.
 * @param {number} [options.fadeMs=600] Fade-out transition time in milliseconds before hiding the button.
 * @param {object} [options.host=globalThis] Host exposing `setTimeout`, `clearTimeout`, `requestAnimationFrame`.
 * @returns {{ offer: (from: { land: string, x: number, z: number } | null, land: string, x: number, z: number) => void,
 *   hide: () => void, trigger: () => void, bind: () => () => void }}
 */
export function createWayBack({
  getButton,
  canReturn = () => true,
  onReturn,
  nearDistance = 60,
  offerSeconds = 5,
  fadeMs = 600,
  host = globalThis,
}) {
  let offered = null;
  let timer = 0;

  function hide() {
    host.clearTimeout(timer);
    const button = getButton();
    if (!button) return;
    button.classList.remove('show');
    timer = host.setTimeout(() => {
      button.hidden = true;
    }, fadeMs);
  }

  function offer(from, land, x, z) {
    if (!from || (from.land === land && Math.hypot(from.x - x, from.z - z) < nearDistance)) return;
    offered = from;
    host.clearTimeout(timer);
    const button = getButton();
    if (!button) return;
    button.hidden = false;
    host.requestAnimationFrame(() => button.classList.add('show'));
    timer = host.setTimeout(hide, offerSeconds * 1000);
  }

  function trigger() {
    const at = offered;
    offered = null;
    hide();
    if (!at || !canReturn()) return;
    onReturn(at);
  }

  function bind() {
    const button = getButton();
    if (!button?.addEventListener) return () => {};
    button.addEventListener('click', trigger);
    return () => button.removeEventListener('click', trigger);
  }

  return { offer, hide, trigger, bind };
}
