/**
 * Cached 2D cartographic atlas relief painter and baked terrain-sheet renderer.
 * Builds vector relief once from pure data (`buildAtlasMarks`) and repaints an offscreen canvas
 * whenever the map view changes, keeping coastlines, peaks, trees, dunes, and routes crisp at any zoom.
 * Supports off-thread pre-rendering (`warm`) via a one-shot `OffscreenCanvas` Web Worker so the first
 * map opening draws a ready `ImageBitmap` without stalling main-thread or GPU frames.
 *
 * ```js
 * const relief = createAtlasRelief({
 *   sheetWidth: 400,
 *   sheetHeight: 300,
 *   lands: () => [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
 *   relief: () => [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
 * });
 * console.log(typeof relief.warm); // paints it ahead, away from the page's own thread
 * ```
 *
 * @level page
 * @need coasts, mountains and woods on the sheet of a whole world
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { buildAtlasMarks, shadeTerrainPixel } from '../../runtime/maps/map-relief.js';
import { MAP_COLORS } from './map-glyphs.js';
import { atlasWorkerMain, paintAtlasLayer } from './map-relief-paint.js';

const WATER = '#3f7f9e';
const LAND = '#b3a777';
const TREES_FROM = 1.8;
const SHIP_FROM = 70;
const TINT = {
  forest: 'rgba(84,112,60,.3)',
  desert: 'rgba(232,204,128,.34)',
  plateau: 'rgba(244,236,206,.15)',
  water: WATER,
};

/**
 * Creates a cached atlas relief painter for a world sheet of `sheetWidth` by `sheetHeight` atlas units.
 *
 * @param {object} options
 * @param {number} [options.sheetWidth=2000] Sheet width in atlas units.
 * @param {number} [options.sheetHeight=1300] Sheet height in atlas units.
 * @param {() => ReadonlyArray<{ poly: ReadonlyArray<[number, number]>, fade?: number[] }> | ReadonlyArray<{ poly: ReadonlyArray<[number, number]>, fade?: number[] }>} options.lands
 * @param {() => ReadonlyArray<object> | ReadonlyArray<object>} [options.relief=[]]
 * @param {() => ReadonlyArray<ReadonlyArray<[number, number]>> | ReadonlyArray<ReadonlyArray<[number, number]>>} [options.rivers=[]]
 * @param {() => ReadonlyArray<object> | ReadonlyArray<object>} [options.routes=[]]
 * @param {number} [options.seed=4411] Seed for coastline and relief scatter.
 * @param {() => number} [options.random] Optional PRNG overriding `seed`.
 * @param {() => ReadonlyArray<object> | ReadonlyArray<object>} [options.extraShapes] Serializable clipped shapes (`ellipse` or `poly`) drawn inside the clipped land silhouette on both main thread and worker.
 * @param {(ctx: CanvasRenderingContext2D, marks: object, view: object) => void} [options.drawExtraClipped] Optional hook drawn inside the clipped land silhouette before shore outlines.
 * @param {(route: object) => string} [options.routeColor] A route's dashed line's colour (its own
 *   `color`, else a pale paper white).
 * @param {number} [options.treesFrom=1.8] Atlas units per CSS pixel below which individual trees are drawn.
 * @param {number} [options.shipFrom=70] Minimum CSS pixel length at which a route carries a ship icon.
 * @param {string} [options.waterColor='#3f7f9e']
 * @param {string} [options.landColor='#b3a777']
 * @param {object} [options.host=globalThis] Host exposing `document`, `Path2D`, and optionally `Worker`, `Blob`, `URL`, `OffscreenCanvas`.
 * @returns {{ getCanvas: (view: { x0: number, z0: number, k: number, w: number, h: number, u: number }) => HTMLCanvasElement | ImageBitmap,
 *   getVoyages: (view: { k: number, u: number }) => Array<object>, getMarks: () => object,
 *   warm: (view: { x0: number, z0: number, k: number, w: number, h: number, u: number }) => Promise<boolean>,
 *   clearCache: () => void }}
 */
export function createAtlasRelief({
  sheetWidth = 2000,
  sheetHeight = 1300,
  lands,
  relief = [],
  rivers = [],
  routes = [],
  seed = 4411,
  random,
  extraShapes,
  drawExtraClipped,
  routeColor = r => r.color ?? 'rgba(243,236,217,.85)',
  treesFrom = TREES_FROM,
  shipFrom = SHIP_FROM,
  waterColor = WATER,
  landColor = LAND,
  host = globalThis,
}) {
  let cachedMarks = null;
  let cachedRoutes = null;
  const kept = { canvas: null, bitmap: null, key: '' };
  const tintMap = waterColor === WATER ? TINT : { ...TINT, water: waterColor };
  const colors = {
    reliefInk: MAP_COLORS.reliefInk,
    duneInk: MAP_COLORS.duneInk,
    paper: MAP_COLORS.paper,
    ink: MAP_COLORS.ink,
  };
  let activeWorker = null;
  let activeUrl = '';
  let pendingKey = '';
  let pendingPromise = null;

  const viewKey = view => [view.x0, view.z0, view.k, view.w, view.h].join();

  function resolve(value) {
    return typeof value === 'function' ? value() : value;
  }

  function buildData() {
    const built = buildAtlasMarks({
      lands: resolve(lands),
      relief: resolve(relief),
      rivers: resolve(rivers),
      routes: resolve(routes),
      seed,
      random,
    });
    cachedRoutes = built.routes;
    return built;
  }

  function getMarks() {
    if (cachedMarks) return cachedMarks;
    const PathCtor = host.window?.Path2D ?? host.Path2D;
    const built = buildData();
    const landPath = new PathCtor();
    const shorePath = new PathCtor();
    for (let c = 0; c < built.coasts.length; c++) {
      const coast = built.coasts[c];
      const { fine, fade } = coast;
      fine.forEach((q, i) => (i ? landPath.lineTo(q[0], q[1]) : landPath.moveTo(q[0], q[1])));
      landPath.closePath();
      if (fade) {
        coast.own = new PathCtor();
        fine.forEach((q, i) => (i ? coast.own.lineTo(q[0], q[1]) : coast.own.moveTo(q[0], q[1])));
        coast.own.closePath();
      }
      let pen = false;
      for (const point of fade ? fine : [...fine, fine[0]]) {
        const cut = fade && point[1] > fade[2] + 30;
        if (pen && !cut) shorePath.lineTo(point[0], point[1]);
        else shorePath.moveTo(point[0], point[1]);
        pen = !cut;
      }
    }
    cachedMarks = { ...built, lands: landPath, shores: shorePath };
    return cachedMarks;
  }

  function stopWorker() {
    pendingKey = '';
    pendingPromise = null;
    if (activeWorker) {
      activeWorker.terminate();
      activeWorker = null;
    }
    if (activeUrl) {
      (host.URL ?? URL).revokeObjectURL(activeUrl);
      activeUrl = '';
    }
  }

  function releaseBitmap() {
    if (kept.bitmap) {
      kept.bitmap.close?.();
      kept.bitmap = null;
    }
  }

  const getVoyages = view => {
    const list = cachedMarks?.routes ?? cachedRoutes ?? getMarks().routes;
    return list.filter(r => r.len * view.k >= shipFrom * view.u);
  };

  function getCanvas(view) {
    const key = viewKey(view);
    if (key === kept.key) return kept.bitmap ?? kept.canvas;
    stopWorker();
    releaseBitmap();
    const canvas = (kept.canvas ??= host.document.createElement('canvas'));
    const marks = getMarks();
    const PathCtor = host.window?.Path2D ?? host.Path2D;
    if (canvas.width !== view.w || canvas.height !== view.h) {
      canvas.width = view.w;
      canvas.height = view.h;
    }
    kept.key = key;
    const ctx = canvas.getContext('2d');
    paintAtlasLayer(
      ctx,
      {
        view,
        sheetWidth,
        sheetHeight,
        treesFrom,
        shipFrom,
        landColor,
        tintMap,
        colors,
        marks,
        routeColors: marks.routes.map(routeColor),
        extraShapes: extraShapes ? resolve(extraShapes) : null,
        drawExtraClipped,
      },
      PathCtor,
    );
    return canvas;
  }

  /**
   * Pre-renders `view` off the main thread in a one-shot `OffscreenCanvas` worker and caches the resulting
   * `ImageBitmap` for `getCanvas(view)`. Terminates the worker immediately on completion and retains only
   * the bitmap and route metadata on the main thread. Returns `false` if workers or `OffscreenCanvas` are
   * unavailable, if `drawExtraClipped` is set (non-serializable callback), or if superseded.
   *
   * @param {{ x0: number, z0: number, k: number, w: number, h: number, u: number }} view
   * @returns {Promise<boolean>}
   */
  function warm(view) {
    if (!view || !(view.w > 0) || !(view.h > 0) || !(view.k > 0)) return Promise.resolve(false);
    const key = viewKey(view);
    if (key === kept.key) return Promise.resolve(true);
    if (key === pendingKey && pendingPromise) return pendingPromise;
    const WorkerCtor = host.Worker;
    const BlobCtor = host.Blob;
    const URLApi = host.URL;
    if (!WorkerCtor || !BlobCtor || !URLApi?.createObjectURL || typeof host.OffscreenCanvas !== 'function' || drawExtraClipped) {
      return Promise.resolve(false);
    }
    stopWorker();
    pendingKey = key;
    const built = cachedMarks
      ? {
          coasts: cachedMarks.coasts.map(c => ({ fine: c.fine, fade: c.fade })),
          relief: cachedMarks.relief,
          peaks: cachedMarks.peaks,
          trees: cachedMarks.trees,
          dunes: cachedMarks.dunes,
          mottle: cachedMarks.mottle,
          rivers: cachedMarks.rivers,
          routes: cachedMarks.routes,
        }
      : buildData();
    const params = {
      view: { x0: view.x0, z0: view.z0, k: view.k, w: view.w, h: view.h, u: view.u },
      sheetWidth,
      sheetHeight,
      treesFrom,
      shipFrom,
      landColor,
      tintMap,
      colors,
      marks: built,
      routeColors: built.routes.map(routeColor),
      extraShapes: extraShapes ? resolve(extraShapes) : null,
    };
    const promise = new Promise(done => {
      try {
        const source = `(${atlasWorkerMain.toString()})(${paintAtlasLayer.toString()});`;
        const blob = new BlobCtor([source], { type: 'application/javascript' });
        const url = URLApi.createObjectURL(blob);
        const worker = new WorkerCtor(url);
        activeWorker = worker;
        activeUrl = url;
        const finish = ok => {
          if (activeWorker === worker) {
            activeWorker = null;
            activeUrl = '';
            pendingKey = '';
            pendingPromise = null;
          }
          worker.terminate();
          URLApi.revokeObjectURL(url);
          done(ok);
        };
        worker.onmessage = ({ data }) => {
          const bitmap = data?.bitmap ?? null;
          if (pendingKey !== key || !bitmap || data.key !== key) {
            bitmap?.close?.();
            finish(false);
            return;
          }
          releaseBitmap();
          if (kept.canvas) {
            kept.canvas.width = kept.canvas.height = 0;
            kept.canvas = null;
          }
          kept.bitmap = bitmap;
          kept.key = key;
          finish(true);
        };
        worker.onerror = () => finish(false);
        worker.postMessage({ key, params });
      } catch {
        stopWorker();
        done(false);
      }
    });
    pendingPromise = promise;
    return promise;
  }

  return {
    getCanvas,
    getVoyages,
    getMarks,
    warm,
    clearCache() {
      stopWorker();
      releaseBitmap();
      if (kept.canvas) {
        kept.canvas.width = kept.canvas.height = 0;
        kept.canvas = null;
      }
      kept.key = '';
      cachedMarks = null;
      cachedRoutes = null;
    },
  };
}

/**
 * Paints a land's baked terrain grid onto an offscreen 2D canvas, either hillshaded from its
 * terrain colours and normals or in flat parchment tone, with water overlaid where depth > 0.
 *
 * @param {{ colors: ArrayLike<number>, stride: number, normal: (index: number, out: number[]) => number[], depth: (index: number) => number }} land
 * @param {boolean} shaded True for hillshaded terrain, false for parchment mode.
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.noise]
 * @param {ReadonlyArray<number>} [options.parchment]
 * @param {ReadonlyArray<number>} [options.water]
 * @param {ReadonlyArray<number>} [options.waterPlain]
 * @param {object} [options.host=globalThis]
 * @returns {HTMLCanvasElement}
 */
export function paintTerrainSheet(land, shaded, { noise, parchment, water, waterPlain, host = globalThis } = {}) {
  const n = land.stride;
  const rgb = [0, 0, 0];
  const canvas = host.document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(n, n);
  const data = img.data;
  const opts = { noise, parchment, water, waterPlain };
  for (let k = 0, texelAt = 0; k < n * n; k++, texelAt += 4) {
    shadeTerrainPixel(land, k, shaded, rgb, opts);
    data[texelAt] = rgb[0];
    data[texelAt + 1] = rgb[1];
    data[texelAt + 2] = rgb[2];
    data[texelAt + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const DEFAULT_SPACE_TINT = Object.freeze([156, 144, 118]);

/**
 * Paints a 2D hillshaded or parchment chart for a procedural space whose terrain is given by
 * `ground(x, z)` rather than pre-baked terrain grids. Samples heights and colours across a square
 * of `size` metres starting at `(x0, z0)` without retaining the temporary arrays after upload.
 *
 * @param {object} space Space descriptor (`ground`, optional `mapGround` for multi-level spaces, `mapTint`, `waterLevel`).
 * @param {boolean} shaded True for hillshaded terrain colours, false for parchment mode.
 * @param {object} options
 * @param {number} options.x0 West edge of the sampled square, in metres.
 * @param {number} options.z0 North edge of the sampled square, in metres.
 * @param {number} options.size Side length of the sampled square, in metres.
 * @param {number} [options.stride=128] Samples along each axis.
 * @param {(x: number, z: number, h: number) => ReadonlyArray<number>} [options.tint] Colour sampler (sRGB 0..255).
 * @param {number|null} [options.waterLevel] Water elevation in metres; defaults to `space.waterLevel` when finite.
 * @param {(x: number, y: number, salt: number) => number} [options.noise] 2D value noise for parchment mottling.
 * @param {ReadonlyArray<number>} [options.parchment]
 * @param {ReadonlyArray<number>} [options.water]
 * @param {ReadonlyArray<number>} [options.waterPlain]
 * @param {object} [options.host=globalThis]
 * @returns {HTMLCanvasElement}
 */
export const paintSpaceSheet = (space, shaded, options) => atOnce(spaceSheetWork(space, shaded, options));

/**
 * The same as work in steps, a row of its points at a time, for a page that is drawing.
 *
 * @param {object} space @param {boolean} shaded @param {object} options As {@link paintSpaceSheet} takes them.
 * @returns {Generator<unknown, HTMLCanvasElement>} For `overFrames`.
 */
export function* spaceSheetWork(space, shaded, options) {
  const { x0, z0, size, stride = 128, tint = space.mapTint, waterLevel, noise, parchment, water, waterPlain, host = globalThis } = options;
  const n = Math.max(8, stride | 0);
  const step = size / (n - 1);
  const heights = new Float32Array(n * n);
  const colors = new Uint8Array(n * n * 3);
  const ground = space.mapGround ?? space.ground ?? (() => 0);
  const level = Number.isFinite(waterLevel) ? waterLevel : Number.isFinite(space.waterLevel) ? space.waterLevel : -Infinity;

  for (let j = 0, k = 0; j < n; j++) {
    const z = z0 + j * step;
    for (let i = 0; i < n; i++, k++) {
      const x = x0 + i * step;
      const h = ground(x, z);
      heights[k] = Number.isFinite(h) ? h : 0;
      const rgb = tint ? tint(x, z, heights[k]) : DEFAULT_SPACE_TINT;
      const colourAt = k * 3;
      colors[colourAt] = Math.max(0, Math.min(255, rgb[0] | 0));
      colors[colourAt + 1] = Math.max(0, Math.min(255, rgb[1] | 0));
      colors[colourAt + 2] = Math.max(0, Math.min(255, rgb[2] | 0));
    }
    yield;
  }

  const twoStep = step * 2;
  const sampled = {
    colors,
    stride: n,
    normal(k, out) {
      const i = k % n;
      const j = (k / n) | 0;
      const hx = heights[j * n + Math.min(n - 1, i + 1)] - heights[j * n + Math.max(0, i - 1)];
      const hz = heights[Math.min(n - 1, j + 1) * n + i] - heights[Math.max(0, j - 1) * n + i];
      const inv = 1 / Math.hypot(-hx, twoStep, -hz);
      out[0] = -hx * inv;
      out[1] = twoStep * inv;
      out[2] = -hz * inv;
      return out;
    },
    depth: k => (Number.isFinite(level) ? level - heights[k] : 0),
  };
  return paintTerrainSheet(sampled, shaded, { noise, parchment, water, waterPlain, host });
}
