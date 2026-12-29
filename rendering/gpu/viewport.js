/**
 * The size the picture is drawn at: the page's own, at the screen's density, and never more than the limit of the device
 * (`runtime/device/picture-limits.js`).
 *
 * ```js
 * const viewport = createViewportSizer({ renderer, width: () => innerWidth, height: () => innerHeight });
 * viewport.resize();
 * viewport.setShare(0.75); // from the next sizing on, a level of quality that draws less
 * ```
 *
 * @level part
 * @need a picture that fits its page and no more pixels than the device can draw
 * @module
 */
import { readDevice } from '../../runtime/device/device.js';
import { drawnRatio, pictureLimit } from '../../runtime/device/picture-limits.js';

/**
 * Project one world unit at unit depth with a perspective camera's vertical field of view.
 *
 * @param {number} height The picture's height, pixels.
 * @param {number} fovDegrees The camera's field of view, degrees.
 * @returns {number} Pixels one metre covers one metre from the eye.
 */
export function perspectivePointScale(height, fovDegrees) {
  return height / (2 * Math.tan((fovDegrees * Math.PI) / 360));
}

/**
 * Sizes a renderer to its page and tells what the picture is drawn at. A capture can hold a size across resizes and let go of it with
 * `holdSize()`. The page's own layout is left alone.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {() => number} options.width The page's, in its own pixels.
 * @param {() => number} options.height
 * @param {number | { width: number, height: number }} [options.limit] The most that is drawn, as `drawnRatio` takes it; that of the device
 *   (`pictureLimit`) unless given.
 * @param {() => number} [options.density] The screen's pixels to one of the page's.
 * @param {(width: number, height: number, ratio: number) => void} [options.size] Sizes what is drawn on, `ratio` pixels to one of the page's.
 * @param {(width: number, height: number, drawnWide: number, drawnHigh: number) => void} [options.onResize] Told after it, with the pixels drawn.
 * @returns {{ resize: () => void, setShare: (share: number) => void, holdSize: (width?: number, height?: number, density?: number) => void,
 *   drawnSize: () => [number, number] }} `setShare`: the share of each side of the limit that is drawn from the next sizing on; a screen under that keeps its
 *   own pixels. `drawnSize`: the picture's size, pixels.
 */
export function createViewportSizer({
  renderer,
  width,
  height,
  limit = pictureLimit(readDevice()),
  density = () => globalThis.devicePixelRatio || 1,
  size = (wide, high, ratio) => renderer.setDrawingBufferSize(wide, high, ratio),
  onResize,
}) {
  let held = null,
    drawn = limit;
  function resize() {
    const wide = held?.width ?? width(),
      high = held?.height ?? height();
    if (!(wide > 0 && high > 0)) return;
    size(wide, high, drawnRatio(wide, high, held?.density ?? density(), held ? limit : drawn));
    onResize?.(wide, high, ...drawnSize());
  }
  function setShare(share) {
    drawn = typeof limit === 'number' ? limit * share * share : { width: limit.width * share, height: limit.height * share };
  }
  function holdSize(width, height, density = 1) {
    held = width > 0 ? { width, height, density } : null;
    resize();
  }
  const drawnSize = () => [renderer.domElement.width, renderer.domElement.height];
  return { resize, setShare, holdSize, drawnSize };
}

const TURNS = 0.02; // degrees: a smaller turn of the lens is not seen

/**
 * The lens a picture is seen through, and the size of its points, which follows from it.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {number} [options.wide=66] How much it sees from the top of a wide picture to the bottom, degrees,
 * @param {number} [options.tall=76] and of one taller than wide, which sees less to either side.
 * @returns {{ pointScale: { value: number }, setFov: (degrees: number, force?: boolean) => void, fit: (width: number, height: number, holds?: boolean) => number }}
 *   `pointScale`: one uniform for every material of points, the pixels a point one metre wide covers one metre away. `setFov` turns the lens; `force`:
 *   also where it hardly turns. `fit` follows the picture's new shape and gives the lens it has at rest, which it takes unless something `holds` its own.
 */
export function createViewLens({ renderer, camera, wide = 66, tall = 76 }) {
  const pointScale = { value: perspectivePointScale(renderer.domElement?.height || 780, wide) };
  function setFov(degrees, force = false) {
    if (!force && Math.abs(camera.fov - degrees) < TURNS) return;
    camera.fov = degrees;
    camera.updateProjectionMatrix();
    pointScale.value = perspectivePointScale(renderer.domElement.height, degrees);
  }
  return {
    pointScale,
    setFov,
    fit(width, height, holds = false) {
      const atRest = width < height ? tall : wide;
      camera.aspect = width / height;
      setFov(holds ? camera.fov : atRest, true);
      return atRest;
    },
  };
}

/** Observe pixel-density changes, including a window moving between displays without a resize.
 * @param {() => void} onChange Called after a density change.
 * @param {Window} [host] Browser window.
 * @returns {() => void} Remove the active listener.
 */
export function watchPixelDensity(onChange, host = window) {
  let query;
  function bind() {
    query = host.matchMedia(`(resolution: ${host.devicePixelRatio || 1}dppx)`);
    query.addEventListener('change', changed, { once: true });
  }
  function changed() {
    bind();
    onChange();
  }
  bind();
  return () => query.removeEventListener('change', changed);
}
