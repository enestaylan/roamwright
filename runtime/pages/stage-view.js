/**
 * The page a world is drawn in, as its visitor sees it: how wide and high it is and where a finger is on it, also when it is turned on its side
 * on a phone that is held upright (`createStageFrame`). Whatever asks for a size, a pointer or an element's box asks here, and never the browser.
 *
 * ```js
 * const stage = createStageView(),
 *   { kind, touch } = readDevice(),
 *   frame = createStageFrame({ view: stage.view, isPhone: kind === 'phone', isTouch: touch });
 * canvas.addEventListener('pointerdown', event => console.log(stage.pointOf(event), 'of', stage.width(), stage.height()));
 * ```
 *
 * @level page
 * @need sizes and pointers on a page that a phone turns on its side
 * @module
 */

/**
 * @param {object} [host=globalThis] The browser's window.
 * @returns {{ view: { rot: boolean, width: number, height: number }, width: () => number, height: () => number,
 *   pointOf: (event: { clientX: number, clientY: number }) => { x: number, y: number },
 *   rectOf: (element: Element) => { left: number, top: number, width: number, height: number } }} All in the page's own pixels. `view`: what
 *   `createStageFrame` keeps; `pointOf`: where a pointer is, from the page's left and top; `rectOf`: an element's box.
 */
export function createStageView(host = globalThis) {
  const view = { rot: false, width: 0, height: 0 };
  const wide = () => view.width || host.innerWidth;
  const high = () => view.height || host.innerHeight;
  return {
    view,
    width: () => (view.rot ? high() : wide()),
    height: () => (view.rot ? wide() : high()),
    pointOf: ({ clientX, clientY }) => (view.rot ? { x: clientY, y: wide() - clientX } : { x: clientX, y: clientY }),
    rectOf(element) {
      const box = element.getBoundingClientRect();
      return view.rot ? { left: box.top, top: wide() - box.right, width: box.height, height: box.width } : box;
    },
  };
}
