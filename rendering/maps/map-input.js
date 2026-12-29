/**
 * Interactive map canvas sizing and pointer/pinch/wheel/tap controller.
 *
 * ```js
 * const input = bindMapInput(canvas, { onPan(dx, dy) {}, onZoom(factor) {}, onTap(x, y) {} });
 * ```
 *
 * @level page
 * @need a map that is dragged, pinched and tapped
 * @module
 */
import { fitMapDimensions } from '../../runtime/maps/map-view.js';

// The room a map's box has for its canvas, as it is laid out now.
function roomOf(box, { viewportHeight, host, ...limits }) {
  const parent = box.parentNode;
  return fitMapDimensions({
    stacked: host.getComputedStyle(parent).flexDirection === 'column',
    parentWidth: parent.clientWidth,
    boxWidth: box.clientWidth,
    boxHeight: box.clientHeight,
    viewportHeight: viewportHeight ? viewportHeight() : host.innerHeight,
    devicePixelRatio: host.devicePixelRatio || 1,
    ...limits,
  });
}

/**
 * Resizes a map canvas to fill its layout box at screen pixel density (capped at `maxDpr`),
 * returning the updated `{ w, h, dpr }` physical pixel metrics.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLElement} box Container element holding the canvas.
 * @param {object} [options]
 * @param {() => number} [options.viewportHeight] Live viewport height in CSS pixels.
 * @param {number} [options.narrowShare=0.52] Maximum height fraction when stacked below a legend.
 * @param {number} [options.minSide=240] Minimum CSS width and height.
 * @param {number} [options.maxDpr=2] Maximum pixel density multiplier.
 * @param {object} [options.host=globalThis] Host exposing `getComputedStyle`, `innerHeight`, `devicePixelRatio`.
 * @returns {{ w: number, h: number, dpr: number }}
 */
export function fitMapCanvas(canvas, box, { viewportHeight, narrowShare = 0.52, minSide = 240, maxDpr = 2, host = globalThis } = {}) {
  const dims = roomOf(box, { viewportHeight, narrowShare, minSide, maxDpr, host });
  canvas.style.width = dims.cssWidth + 'px';
  canvas.style.height = dims.cssHeight + 'px';
  if (canvas.width !== dims.pixelWidth) canvas.width = dims.pixelWidth;
  if (canvas.height !== dims.pixelHeight) canvas.height = dims.pixelHeight;
  return { w: dims.pixelWidth, h: dims.pixelHeight, dpr: dims.dpr };
}

/**
 * Measures the canvas a map's box would have, without touching the canvas: a panel that is shut is laid out unseen for as long as
 * it takes to measure, and put back as it was.
 *
 * @param {HTMLElement | undefined} panel The panel the box is in, if it can be hidden.
 * @param {HTMLElement | undefined} box Container element holding the canvas.
 * @param {object} [options]
 * @param {() => number} [options.viewportHeight] Live viewport height in CSS pixels.
 * @param {object} [options.host=globalThis] Host exposing `getComputedStyle`, `innerHeight`, `devicePixelRatio`.
 * @returns {?{ w: number, h: number, dpr: number }} As `fitMapCanvas`; null where there is no box on the page.
 */
export function measureShutMap(panel, box, { viewportHeight, host = globalThis } = {}) {
  if (!box?.parentNode) return null;
  const wasHidden = !!panel?.hidden;
  const visibility = panel?.style?.visibility ?? '';
  const pointerEvents = panel?.style?.pointerEvents ?? '';
  try {
    if (wasHidden) {
      panel.style.visibility = 'hidden';
      panel.style.pointerEvents = 'none';
      panel.hidden = false;
    }
    const dims = roomOf(box, { viewportHeight, host });
    return { w: dims.pixelWidth, h: dims.pixelHeight, dpr: dims.dpr };
  } finally {
    if (wasHidden) {
      panel.hidden = true;
      panel.style.visibility = visibility;
      panel.style.pointerEvents = pointerEvents;
    }
  }
}

/**
 * Binds pointer dragging (pan), two-finger pinching (zoom), mouse-wheel zooming, and short-tap
 * picking onto a map canvas. Returns a `dispose()` cleanup function that removes all listeners.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {(dx: number, dy: number) => void} options.onPan Called with CSS-pixel deltas on single-pointer drag.
 * @param {(factor: number) => void} options.onZoom Called with a multiplicative zoom factor on wheel or pinch.
 * @param {(canvasX: number, canvasY: number) => void} options.onTap Called with canvas pixel coordinates on short tap/click.
 * @param {(event: PointerEvent) => { x: number, y: number }} [options.getPoint] Reads event coordinates in the stage frame.
 * @param {(el: HTMLElement) => { left: number, top: number, width: number, height: number }} [options.getRect] Reads element bounds in the stage frame.
 * @param {() => { w: number, h: number }} [options.getSize] Current physical canvas pixel dimensions.
 * @param {number} [options.dragThreshold=7] Maximum Manhattan drag in CSS pixels still treated as a tap.
 * @param {number} [options.wheelFactor=1.18] Zoom step per wheel notch.
 * @returns {{ dispose: () => void }}
 */
export function bindMapInput(
  canvas,
  {
    onPan,
    onZoom,
    onTap,
    getPoint = e => ({ x: e.clientX, y: e.clientY }),
    getRect = el => el.getBoundingClientRect(),
    getSize = () => ({ w: canvas.width, h: canvas.height }),
    dragThreshold = 7,
    wheelFactor = 1.18,
  },
) {
  const pointers = new Map();
  let drag = null;
  let pinch = 0;

  const onDown = event => {
    try {
      canvas.setPointerCapture?.(event.pointerId);
    } catch {}
    const pt = getPoint(event);
    pointers.set(event.pointerId, { x: pt.x, y: pt.y });
    drag = { x: pt.x, y: pt.y, moved: 0 };
    if (pointers.size === 2) {
      const pair = [...pointers.values()];
      pinch = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y);
    }
  };

  const onMove = event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const point = getPoint(event);
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    last.x = point.x;
    last.y = point.y;
    if (pointers.size === 2) {
      const pair = [...pointers.values()];
      const d = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y);
      if (pinch > 0) onZoom(d / pinch);
      pinch = d;
      if (drag) drag.moved = 99;
      return;
    }
    onPan(dx, dy);
    if (drag) drag.moved += Math.abs(dx) + Math.abs(dy);
  };

  const onUp = event => {
    pointers.delete(event.pointerId);
    pinch = 0;
    if (drag && drag.moved < dragThreshold && event.type === 'pointerup') {
      const rect = getRect(canvas);
      const pt = getPoint(event);
      const { w, h } = getSize();
      onTap(((pt.x - rect.left) / rect.width) * w, ((pt.y - rect.top) / rect.height) * h);
    }
    if (pointers.size === 0) drag = null;
  };

  const onWheel = e => {
    e.preventDefault();
    onZoom(e.deltaY < 0 ? wheelFactor : 1 / wheelFactor);
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      pointers.clear();
      drag = null;
      pinch = 0;
    },
  };
}
