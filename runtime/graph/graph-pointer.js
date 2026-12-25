/**
 * The hand on a drawing: drag to move it, the wheel, a pinch or two fingers to come closer, a tap to choose, a mouse over it to light what is
 * there. It moves a camera (`graph-camera.js`) and says what was touched; what is drawn is not its concern, so a graph, a tree, a
 * timeline or a small map can share it.
 *
 * ```js
 * import { createGraphCamera } from 'roamwright/runtime/graph/graph-camera.js';
 * import { createGraphPointer } from 'roamwright/runtime/graph/graph-pointer.js';
 *
 * const canvas = document.createElement('canvas');
 * const camera = createGraphCamera();
 * createGraphPointer({
 *   element: canvas,
 *   camera,
 *   size: { width: 640, height: 360 },
 *   onMove: () => console.log(camera.x, camera.y, camera.scale), // draw it again
 *   onTap: (x, y) => console.log(x, y),
 * });
 * ```
 *
 * @module
 * @level page
 * @need to drag, pinch and press a drawing
 */

import { zoomGraphAt } from './graph-camera.js';

const DRAG_PIXELS = 5; // a press that moves less than this is a tap
const WHEEL_ZOOM = 0.0016; // the zoom per pixel of wheel
const WHEEL_LINE = 16; // pixels to a line, for a wheel that counts in lines

/** A pointer's place in an element, in its own pixels. */
const plainPoint = (event, element) => {
  const box = element.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
};

/**
 * Lets an element's pointers move a camera.
 *
 * @param {object} options
 * @param {HTMLElement} options.element What is pressed: the canvas.
 * @param {{ x: number, y: number, scale: number, fitScale: number }} options.camera Moved in place.
 * @param {{ width: number, height: number }} options.size The drawing's size in CSS pixels, read anew at each event.
 * @param {boolean} [options.free=true] False for a drawing that stands in a page one scrolls: the wheel comes closer only with Ctrl or Cmd
 *   held (as a pinch on a trackpad does), and one finger up or down scrolls the page, while two move the drawing.
 * @param {() => void} [options.onStart] Told when a hand is put on it (a flight under way should end).
 * @param {() => void} [options.onMove] Told whenever the camera has moved.
 * @param {(x: number, y: number, type: string) => void} [options.onTap] Told of a press that did not move; `type`: `mouse`, `touch` or `pen`.
 * @param {(x: number, y: number) => void} [options.onHover] Told where a mouse is over it.
 * @param {() => void} [options.onLeave] Told when it no longer is.
 * @param {(event: PointerEvent | WheelEvent, element: HTMLElement) => number[]} [options.pointAt] A pointer's place in the element, in its
 *   own pixels: a page that is turned a quarter by a transform answers in the turned frame.
 * @param {number} [options.least] The smallest zoom, times the fitted scale (as `zoomGraphAt` has it).
 * @param {number} [options.most] The largest.
 */
export function createGraphPointer({
  element,
  camera,
  size,
  free = true,
  onStart = () => {},
  onMove = () => {},
  onTap = () => {},
  onHover = () => {},
  onLeave = () => {},
  pointAt = plainPoint,
  least,
  most,
}) {
  const down = new Map(); // the pointers that press, by id: [x, y]
  let press = null, // one that may yet be a tap: where it began, and the camera then
    pinch = null; // two of them: how far apart, their middle, and the camera then
  element.style.touchAction = free ? 'none' : 'pan-y';

  const beginPress = (at, isMoved) => (press = { at, x: camera.x, y: camera.y, isMoved });
  const beginPinch = () => {
    const [[ax, ay], [bx, by]] = down.values();
    pinch = { apart: Math.hypot(ax - bx, ay - by) || 1, x: (ax + bx) / 2, y: (ay + by) / 2 };
    press = null;
  };
  const movePinch = () => {
    const [[ax, ay], [bx, by]] = down.values(),
      apart = Math.hypot(ax - bx, ay - by) || 1,
      px = (ax + bx) / 2,
      py = (ay + by) / 2;
    camera.x -= (px - pinch.x) / camera.scale;
    camera.y -= (py - pinch.y) / camera.scale;
    zoomGraphAt(camera, apart / pinch.apart, { px, py, width: size.width, height: size.height, least, most });
    pinch = { apart, x: px, y: py };
    onMove();
  };
  const movePress = (x, y, id) => {
    const across = x - press.at[0],
      along = y - press.at[1];
    if (!press.isMoved && Math.hypot(across, along) <= DRAG_PIXELS) return;
    // held only once it moves: a link in the drawing is still pressed by a tap, and never by a drag that ends on it
    if (!press.isMoved) element.setPointerCapture?.(id);
    press.isMoved = true;
    element.classList.add('is-dragged');
    camera.x = press.x - across / camera.scale;
    camera.y = press.y - along / camera.scale;
    onMove();
  };

  element.addEventListener('pointerdown', event => {
    const at = pointAt(event, element);
    down.set(event.pointerId, at);
    onStart();
    if (down.size === 1) beginPress(at, false);
    else if (down.size === 2) {
      for (const id of down.keys()) element.setPointerCapture?.(id);
      beginPinch();
    }
  });
  element.addEventListener('pointermove', event => {
    const at = pointAt(event, element);
    if (down.has(event.pointerId)) down.set(event.pointerId, at);
    if (pinch && down.size === 2) movePinch();
    else if (press) movePress(at[0], at[1], event.pointerId);
    else if (event.pointerType === 'mouse') onHover(at[0], at[1]);
  });
  const release = event => {
    if (!down.delete(event.pointerId)) return;
    const wasPress = press;
    press = null;
    pinch = null;
    if (down.size === 2) return beginPinch(); // a third finger was lifted
    if (down.size === 1) return beginPress([...down.values()][0], true); // the finger that is left goes on moving it
    element.classList.remove('is-dragged');
    if (!wasPress || wasPress.isMoved || event.type !== 'pointerup') return;
    const [x, y] = pointAt(event, element);
    onTap(x, y, event.pointerType);
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('pointerleave', () => !press && onLeave());
  element.addEventListener(
    'wheel',
    event => {
      if (!free && !event.ctrlKey && !event.metaKey) return; // it scrolls the page
      event.preventDefault();
      onStart();
      const [px, py] = pointAt(event, element),
        pixels = event.deltaY * (event.deltaMode === 1 ? WHEEL_LINE : 1);
      zoomGraphAt(camera, Math.exp(-pixels * WHEEL_ZOOM), { px, py, width: size.width, height: size.height, least, most });
      onMove();
    },
    { passive: false },
  );
}
