/**
 * Draws the performance box on a worker, so that measuring costs the page as little as it can.
 *
 * ```js
 * attachPerfBoxWorker({ port: self }); // the whole of the worker's module
 * ```
 *
 * @level page
 * @need figures on the screen that cost the page nothing to draw
 * @module
 */

import { createPerfBoxState, formatPerfBoxLines } from '../../runtime/frames/perf-box-text.js';

/** Default typography, padding, width, and ink colour of the on-screen performance box. */
export const PERF_BOX_DEFAULTS = {
  fontPx: 11,
  linePx: 16,
  padX: 9,
  padY: 6,
  widthPx: 184,
  ink: '#b7f5e6',
  font: 'ui-monospace, Menlo, Consolas, monospace',
};

/**
 * Creates a 2D canvas renderer for the on-screen performance box. Resizes the canvas only when
 * the line count changes and notifies `onResize({ wide, high })` so the page can match its CSS size.
 * Imports nothing from Three.js so it stays light inside a dedicated metrics worker.
 *
 * @param {object} options
 * @param {HTMLCanvasElement | OffscreenCanvas} options.canvas Target 2D canvas.
 * @param {number} [options.density=1] Backing pixel density multiplier.
 * @param {(size: { wide: number, high: number }) => void} [options.onResize] Called with CSS dimensions when line count changes.
 * @param {number} [options.fontPx=11] Font size in CSS pixels.
 * @param {number} [options.linePx=16] Line height in CSS pixels.
 * @param {number} [options.padX=9] Horizontal text padding in CSS pixels.
 * @param {number} [options.padY=6] Vertical box padding in CSS pixels.
 * @param {number} [options.widthPx=184] Box width in CSS pixels.
 * @param {string} [options.ink='#b7f5e6'] Text fill colour.
 * @param {string} [options.font='ui-monospace, Menlo, Consolas, monospace'] Monospace font family stack.
 * @returns {{ draw: (lines: string[]) => void, reset: () => void }}
 */
export function createPerfBoxRenderer({
  canvas,
  density = 1,
  onResize = () => {},
  fontPx = PERF_BOX_DEFAULTS.fontPx,
  linePx = PERF_BOX_DEFAULTS.linePx,
  padX = PERF_BOX_DEFAULTS.padX,
  padY = PERF_BOX_DEFAULTS.padY,
  widthPx = PERF_BOX_DEFAULTS.widthPx,
  ink = PERF_BOX_DEFAULTS.ink,
  font = PERF_BOX_DEFAULTS.font,
}) {
  const pen = canvas.getContext('2d');
  let shown = 0;

  function draw(lines) {
    if (!pen) return;
    if (lines.length !== shown) {
      shown = lines.length;
      const high = padY * 2 + linePx * shown;
      canvas.width = Math.round(widthPx * density);
      canvas.height = Math.round(high * density);
      onResize({ wide: widthPx, high });
    }
    pen.setTransform(density, 0, 0, density, 0, 0);
    pen.clearRect(0, 0, widthPx, padY * 2 + linePx * shown);
    pen.font = `${fontPx}px ${font}`;
    pen.textBaseline = 'middle';
    pen.fillStyle = ink;
    for (let i = 0; i < lines.length; i++) pen.fillText(lines[i], padX, padY + linePx * (i + 0.5));
  }

  function reset() {
    shown = 0;
  }

  return { draw, reset };
}

/**
 * Attaches the off-thread performance box message loop to a Web Worker scope (`self` by default).
 * The first message hands over `{ canvas, density }`; subsequent messages carry raw metric samples
 * formatted with `formatPerfBoxLines` and painted onto the `OffscreenCanvas`.
 *
 * @param {object} [options]
 * @param {{ onmessage: ((event: { data: unknown }) => void) | null, postMessage: (msg: unknown) => void }} [options.port=self] Worker global or message port.
 * @param {Partial<typeof PERF_BOX_DEFAULTS>} [options.style] Optional typography and layout overrides.
 */
export function attachPerfBoxWorker({ port = self, style = {} } = {}) {
  const kept = createPerfBoxState();
  let renderer = null;
  port.onmessage = ({ data }) => {
    if (data.canvas) {
      renderer = createPerfBoxRenderer({
        ...style,
        canvas: data.canvas,
        density: data.density,
        onResize: size => port.postMessage(size),
      });
    } else if (renderer) {
      renderer.draw(formatPerfBoxLines(kept, data));
    }
  };
}
