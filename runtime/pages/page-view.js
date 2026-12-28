/**
 * The view a world is drawn in, whichever way its page is held: a phone held upright has the whole page turned a quarter
 * (`createStageFrame`), so a pointer's place, an element's box and the view's size are read here, where they answer in the turned page.
 *
 * ```js
 * const view = createPageView();
 * createStageFrame({ view: view.view, isPhone: view.device.kind === 'phone', isTouch: view.device.touch });
 * addEventListener('pointermove', event => console.log(view.pointOf(event), view.width()));
 * ```
 *
 * @level page
 * @need a page that is turned on a phone, and pointers read right in it
 * @module
 */
import { readDevice } from '../device/device.js';

/**
 * Reads the device once and marks the page for its style: `touch` on the body where fingers point, `handheld` where there is no keyboard.
 *
 * @param {object} [options]
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ view: { rot: boolean, width: number, height: number }, device: object, width: () => number, height: () => number,
 *   pointOf: (event: { clientX: number, clientY: number }) => { x: number, y: number },
 *   rectOf: (element: Element) => { left: number, top: number, width: number, height: number } }} `view` is for `createStageFrame`, which
 *   writes it; `device` is what `readDevice` says; the rest is in page pixels of the page as it is read.
 */
export function createPageView({ host = globalThis } = {}) {
  const view = { rot: false, width: 0, height: 0 },
    device = readDevice(host),
    across = () => view.width || host.innerWidth || 1,
    down = () => view.height || host.innerHeight || 1,
    { classList } = host.document.body;
  classList.toggle('touch', device.touch);
  classList.toggle('handheld', device.handheld);
  return {
    view,
    device,
    width: () => (view.rot ? down() : across()),
    height: () => (view.rot ? across() : down()),
    pointOf: ({ clientX, clientY }) => (view.rot ? { x: clientY, y: across() - clientX } : { x: clientX, y: clientY }),
    rectOf(element) {
      const box = element.getBoundingClientRect();
      return view.rot ? { left: box.top, top: across() - box.right, width: box.height, height: box.width } : box;
    },
  };
}
