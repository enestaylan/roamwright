/** Runs `fn` with a page whose canvases only keep the pixels last put on them. */
export function withCanvasStub(fn) {
  const previous = globalThis.document;
  globalThis.document = {
    createElement() {
      const canvas = { width: 0, height: 0, pixels: null };
      const ctx = {
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData(img) {
          canvas.pixels = img;
        },
      };
      canvas.getContext = () => ctx;
      return canvas;
    },
  };
  try {
    return fn();
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}
