/**
 * The sky behind a title, painted on a canvas and alive: clouds, ships and beasts go over it, mountains and shores stand in it. What is in
 * it is a list of rows; without one it is a clear morning over two ranges, with clouds.
 *
 * ```js
 * const sky = createTitleBackdrop(canvas, {
 *   layers: [{ kind: 'sky' }, { kind: 'range', rock: '#8a7f92' }, { kind: 'shore' }, { kind: 'ships', count: 3 }, { kind: 'clouds' }],
 * });
 * sky.stop(url => (curtain.style.backgroundImage = `url(${url})`)); // its last frame stays as a picture
 * ```
 *
 * It holds to a budget of pixels, stands still for a visitor who asks for less motion, and hands over its last frame.
 * @level page
 * @need a living sky behind the title: clouds, mountains, ships, beasts
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { checkOptions, tellUnknown } from '../../runtime/kinds/check-options.js';
import { TITLE_LAYERS } from './title-layers.js';
import { readDevice } from '../../runtime/device/device.js';
import { PICTURE_LIMITS, drawnRatio } from '../../runtime/device/picture-limits.js';
import {
  DEFAULT_BACKDROP_VEIL,
  applyBackdropFinish,
  createCanvasSprite,
  paintCumulusSprite,
  paintMountainRange,
  paintSkyGradient,
} from './title-backdrop-sprites.js';

const CLEAR_MORNING = [
  { kind: 'sky' },
  { kind: 'range' },
  { kind: 'range', height: 0.3, top: 0.62, rock: '#7d8fa4', snowLine: 0.1 },
  { kind: 'clouds' },
];
const DESK_PIXELS = 2.6e6; // a drawn picture is as fine as the eye can tell with them
const OPTIONS = ['layers', 'kinds', 'held', 'atOnce', 'seed', 'frameMs', 'pixelBudget', 'shade', 'veil', 'blobType', 'blobQuality', 'host'];

/**
 * Paints the sky and keeps it going until it is stopped.
 *
 * @param {HTMLCanvasElement} canvas What it is painted on.
 * @param {object} [options]
 * @param {ReadonlyArray<{ kind: string, depth?: number, opacity?: number }>} [options.layers] What is in it: rows of the kinds of
 *   `TITLE_LAYERS`, each with what it changes. They are painted by their `depth`, the lowest first, and of one depth as they are listed.
 * @param {Record<string, { row?: object, make: Function, draw: Function }>} [options.kinds] Kinds of the world's own, beside the engine's.
 * @param {boolean} [options.held=false] Whether it stands still on its first frame.
 * @param {boolean} [options.atOnce=false] Whether its first picture is painted before this returns, for a page that is only now being read;
 *   else within the next frames.
 * @param {number} [options.seed=1709] The same seed and layers give the same picture.
 * @param {number} [options.frameMs=1000/30] The least time between two frames, milliseconds.
 * @param {number | { width: number, height: number }} [options.pixelBudget] The most it is painted at, as `drawnRatio` takes it: 2.6 million pixels, and on a phone
 *   its limit (`PICTURE_LIMITS`), unless given.
 * @param {string | null} [options.shade='#dcd6cc'] A colour the whole is multiplied by.
 * @param {object | null} [options.veil=DEFAULT_BACKDROP_VEIL] The light laid round the middle, behind the title's words.
 * @param {string} [options.blobType='image/jpeg'] MIME type for the optional `stop(keep)` snapshot.
 * @param {number} [options.blobQuality=0.88] Quality parameter for `canvas.toBlob`.
 * @param {object} [options.host=globalThis] Host environment exposing `document`, `window`, `Path2D`, `matchMedia`,
 *   `devicePixelRatio`, `performance`, `requestAnimationFrame`, `cancelAnimationFrame`, and `URL`.
 * @returns {{ freeze: () => void, stop: (keep?: (url: string) => void) => void }}
 */
export function createTitleBackdrop(canvas, options = {}) {
  const {
    layers = CLEAR_MORNING,
    kinds = {},
    held = false,
    atOnce = false,
    seed = 1709,
    frameMs = 1000 / 30,
    shade = '#dcd6cc',
    veil = DEFAULT_BACKDROP_VEIL,
    blobType = 'image/jpeg',
    blobQuality = 0.88,
    host = globalThis,
    pixelBudget = readDevice(host).kind === 'phone' ? PICTURE_LIMITS.phone : DESK_PIXELS,
  } = checkOptions('createTitleBackdrop', options, OPTIONS);
  const known = { ...TITLE_LAYERS, ...kinds },
    rows = layers.map(layer => {
      if (!known[layer.kind]) throw new TypeError(`createTitleBackdrop: ${tellUnknown('kind of layer', layer.kind, Object.keys(known))}`);
      return { opacity: 1, depth: 0, ...known[layer.kind].row, ...layer };
    }),
    fromTheBack = rows.map((_, i) => i).sort((a, b) => rows[a].depth - rows[b].depth);
  const doc = host.document;
  const win = host.window ?? host;
  const perf = host.performance ?? globalThis.performance;
  const createCanvas = () => doc.createElement('canvas');
  const createPath = () => new (host.Path2D ?? globalThis.Path2D)();
  const reducedMotion = typeof host.matchMedia === 'function' ? host.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  const still = held || reducedMotion;
  const context = canvas.getContext('2d', { alpha: false });
  canvas.style.visibility = 'hidden'; // an opaque canvas is black until it is painted: the page's own ground shows till then

  let pictureWidth = 0;
  let pictureHeight = 0;
  let parts = null;
  let raf = 0;
  let stopped = false;
  let last = -Infinity;
  let snapshot = null;
  let snapshotPending = false;
  const t0 = perf.now();

  const boundSprite = (w, h, paint) => createCanvasSprite(w, h, paint, createCanvas);
  const boundSky = (w, h, opts) => paintSkyGradient(w, h, { ...opts, createCanvas });
  const boundRange = (w, h, rng, opts) => paintMountainRange(w, h, rng, { ...opts, createCanvas, createPath });
  const boundCloud = (w, rng, opts) => paintCumulusSprite(w, rng, { ...opts, createCanvas });

  function fit() {
    if (stopped) return false;
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (!cssWidth || !cssHeight) return false;
    const scale = drawnRatio(cssWidth, cssHeight, host.devicePixelRatio || 1, pixelBudget);
    const wide = Math.round(cssWidth * scale);
    const high = Math.round(cssHeight * scale);
    if (wide === pictureWidth && high === pictureHeight) return true;
    pictureWidth = canvas.width = wide;
    pictureHeight = canvas.height = high;
    const rng = mulberry32(seed);
    const unit = Math.min(pictureWidth, pictureHeight * 1.6);
    const tools = {
      width: pictureWidth,
      height: pictureHeight,
      unit,
      rng,
      createSprite: boundSprite,
      paintSkyGradient: boundSky,
      paintMountainRange: boundRange,
      paintCumulusSprite: boundCloud,
    };
    parts = rows.map(row => known[row.kind].make(tools, row));
    return true;
  }

  function renderFrame(now) {
    const frame = { ctx: context, width: pictureWidth, height: pictureHeight, t: (now - t0) / 1000 };
    context.globalCompositeOperation = 'source-over';
    for (const i of fromTheBack) {
      context.globalAlpha = rows[i].opacity;
      known[rows[i].kind].draw(frame, parts[i], rows[i]);
    }
    applyBackdropFinish(context, pictureWidth, pictureHeight, { shade, veil });
    canvas.style.visibility = '';
  }

  // Encode while the frozen title is still covering the loading work, not during the world's first seconds.
  function saveSnapshot() {
    if (snapshotPending || !pictureWidth || !pictureHeight) return;
    const width = pictureWidth,
      height = pictureHeight;
    snapshotPending = true;
    canvas.toBlob(
      blob => {
        snapshotPending = false;
        if (stopped || !blob) return;
        snapshot = { blob, width, height };
      },
      blobType,
      blobQuality,
    );
  }

  function frame(now) {
    raf = host.requestAnimationFrame(frame);
    if (now - last < frameMs) return;
    last = now;
    if (fit()) renderFrame(now);
  }

  let frozen = still;
  const drawStill = () => {
    host.cancelAnimationFrame(raf);
    raf = host.requestAnimationFrame(now => {
      if (!fit()) return;
      renderFrame(still ? t0 : now);
      saveSnapshot();
    });
  };

  raf = host.requestAnimationFrame(() => {
    if (!still) {
      raf = host.requestAnimationFrame(frame);
      return;
    }
    if (fit()) {
      renderFrame(t0);
      saveSnapshot();
    }
  });

  if (atOnce && fit()) renderFrame(t0);

  const onResize = () => {
    if (frozen) drawStill();
  };
  win?.addEventListener?.('resize', onResize);

  return {
    freeze() {
      frozen = true;
      drawStill();
    },
    stop(keep) {
      stopped = true;
      host.cancelAnimationFrame(raf);
      win?.removeEventListener?.('resize', onResize);
      if (keep && pictureWidth && pictureHeight) {
        const urlApi = host.URL ?? globalThis.URL;
        if (snapshot?.width === pictureWidth && snapshot.height === pictureHeight) keep(urlApi.createObjectURL(snapshot.blob));
        else canvas.toBlob(blob => blob && keep(urlApi.createObjectURL(blob)), blobType, blobQuality);
      }
      snapshot = null;
      canvas.width = canvas.height = 0;
      parts = null;
    },
  };
}
