/**
 * Has the browser draw what a hidden canvas was given. It keeps such a canvas's strokes until something reads them, and would draw them all
 * at once in the frame that first shows it. The first reading also readies its letters, pictures and 2D programs.
 *
 * @level page
 * @module
 */

/**
 * @param {HTMLCanvasElement} canvas The hidden canvas.
 * @param {object} [host=globalThis] Gives `OffscreenCanvas`.
 * @returns {{ settle: () => void, done: () => void }} `settle` has everything drawn that was given until now; `done` lets the small canvas go
 *   that does the reading.
 */
export function createStrokeSettler(canvas, host = globalThis) {
  let probe = null,
    context = null;
  try {
    probe = typeof host.OffscreenCanvas === 'function' ? new host.OffscreenCanvas(256, 256) : null;
    context = probe?.getContext('2d') ?? null;
  } catch {
    // a page that has no such canvas draws the strokes when the canvas is first shown
  }
  return {
    settle() {
      if (!context) return;
      context.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
      probe.transferToImageBitmap?.().close?.();
    },
    done() {
      if (probe) probe.width = probe.height = 0;
    },
  };
}
