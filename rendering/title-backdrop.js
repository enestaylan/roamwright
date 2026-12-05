/**
 * Frame-throttled 2D Canvas parallax title-screen backdrop controller supporting pixel-budget
 * sizing, freeze-on-load, live resize redraws, reduced motion, and canvas snapshot handoff.
 * @module
 */

import { mulberry32 } from '../math/random.js';
import { fittedPixelRatio } from './viewport.js';
import {
  DEFAULT_BACKDROP_RANGES,
  DEFAULT_BACKDROP_SKY,
  DEFAULT_BACKDROP_VEIL,
  applyBackdropFinish,
  createCanvasSprite,
  paintCumulusSprite,
  paintMountainRange,
  paintSkyGradient,
  ridgeNoise,
} from './title-backdrop-sprites.js';

export {
  DEFAULT_BACKDROP_RANGES,
  DEFAULT_BACKDROP_SKY,
  DEFAULT_BACKDROP_VEIL,
  applyBackdropFinish,
  createCanvasSprite,
  paintCumulusSprite,
  paintMountainRange,
  paintSkyGradient,
  ridgeNoise,
};

/**
 * Starts a frame-throttled 2D parallax backdrop on `canvas`.
 *
 * By default renders a sunlit sky gradient, layered mountain ranges, drifting cumulus clouds,
 * and a subtle finish wash. Consumers may supply custom `build` and `draw` hooks to compose
 * world-specific artwork while reusing pixel-budget sizing, reduced-motion handling, `freeze()`,
 * live resize redraws, and `stop(keep)` snapshot handoff.
 *
 * @param {HTMLCanvasElement} canvas Target 2D canvas element.
 * @param {object} [options]
 * @param {boolean} [options.held=false] When true, renders a single static frame at `t = 0`.
 * @param {number} [options.seed=1709] PRNG seed passed to sprite generation.
 * @param {number} [options.frameMs=1000/30] Minimum milliseconds between animation redraws.
 * @param {number | { width: number, height: number }} [options.pixelBudget=2.6e6] Backing-store pixel budget.
 * @param {object} [options.sky=DEFAULT_BACKDROP_SKY] Default sky gradient configuration.
 * @param {Array<{ rock: string, haze?: string, snowLine?: number, height: number, top: number }>} [options.ranges=DEFAULT_BACKDROP_RANGES]
 *   Default mountain range layer definitions when no custom `build` is provided.
 * @param {number} [options.cloudCount=8] Number of drifting clouds in the default composition.
 * @param {string | null} [options.shade='#dcd6cc'] Multiplicative finish colour in the default composition.
 * @param {object | null} [options.veil=DEFAULT_BACKDROP_VEIL] Radial centre veil in the default composition.
 * @param {(ctx: { width: number, height: number, unit: number, rng: () => number, createSprite: Function,
 *   paintSkyGradient: Function, paintMountainRange: Function, paintCumulusSprite: Function }) => any} [options.build]
 *   Optional custom sprite/layer builder invoked whenever backing-store dimensions change.
 * @param {(frame: { ctx: CanvasRenderingContext2D, width: number, height: number, t: number, parts: any,
 *   applyFinish: (opts?: object) => void }) => void} [options.draw]
 *   Optional custom frame painter invoked at up to `1000 / frameMs` Hz.
 * @param {string} [options.blobType='image/jpeg'] MIME type for the optional `stop(keep)` snapshot.
 * @param {number} [options.blobQuality=0.88] Quality parameter for `canvas.toBlob`.
 * @param {object} [options.host=globalThis] Host environment exposing `document`, `window`, `Path2D`, `matchMedia`,
 *   `devicePixelRatio`, `performance`, `requestAnimationFrame`, `cancelAnimationFrame`, and `URL`.
 * @returns {{ freeze: () => void, stop: (keep?: (url: string) => void) => void }}
 */
export function createTitleBackdrop(
  canvas,
  {
    held = false,
    seed = 1709,
    frameMs = 1000 / 30,
    pixelBudget = 2.6e6,
    sky = DEFAULT_BACKDROP_SKY,
    ranges = DEFAULT_BACKDROP_RANGES,
    cloudCount = 8,
    shade = '#dcd6cc',
    veil = DEFAULT_BACKDROP_VEIL,
    build = null,
    draw = null,
    blobType = 'image/jpeg',
    blobQuality = 0.88,
    host = globalThis,
  } = {},
) {
  const doc = host.document;
  const win = host.window ?? host;
  const perf = host.performance ?? globalThis.performance;
  const createCanvas = () => doc.createElement('canvas');
  const createPath = () => new (host.Path2D ?? globalThis.Path2D)();
  const reducedMotion = typeof host.matchMedia === 'function' ? host.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  const still = held || reducedMotion;
  const g = canvas.getContext('2d', { alpha: false });

  let W = 0;
  let H = 0;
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

  function buildDefault(width, height, unit, rng) {
    return {
      sky: boundSky(width, height, sky),
      ranges: ranges.map(layer => ({
        img: boundRange(width, height * layer.height, rng, layer),
        top: layer.top,
      })),
      clouds: Array.from({ length: cloudCount }, (_, i) => ({
        img: boundCloud(unit * (0.3 + rng() * 0.35), rng),
        y: height * (0.04 + (i / Math.max(1, cloudCount)) * 0.46),
        speed: (0.003 + rng() * 0.007) * width,
        x: rng() * width,
      })),
    };
  }

  function drawDefault(t, P) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.drawImage(P.sky, 0, 0);
    for (let i = 0; i < P.ranges.length; i++) {
      g.drawImage(P.ranges[i].img, 0, H * P.ranges[i].top);
    }
    for (let i = 0; i < P.clouds.length; i++) {
      const c = P.clouds[i];
      const cw = c.img.width;
      const x = ((((c.x + t * c.speed) % (W + cw)) + W + cw) % (W + cw)) - cw;
      g.globalAlpha = 0.95;
      g.drawImage(c.img, x, c.y);
    }
    applyBackdropFinish(g, W, H, { shade, veil });
  }

  function fit() {
    if (stopped) return false;
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (!cssWidth || !cssHeight) return false;
    const scale = fittedPixelRatio(cssWidth, cssHeight, host.devicePixelRatio || 1, pixelBudget);
    const w = Math.round(cssWidth * scale);
    const h = Math.round(cssHeight * scale);
    if (w === W && h === H) return true;
    W = canvas.width = w;
    H = canvas.height = h;
    const rng = mulberry32(seed);
    const unit = Math.min(W, H * 1.6);
    parts = build
      ? build({
          width: W,
          height: H,
          unit,
          rng,
          createSprite: boundSprite,
          paintSkyGradient: boundSky,
          paintMountainRange: boundRange,
          paintCumulusSprite: boundCloud,
        })
      : buildDefault(W, H, unit, rng);
    return true;
  }

  const applyFinish = opts => applyBackdropFinish(g, W, H, opts);

  function renderFrame(now) {
    const t = (now - t0) / 1000;
    if (draw) draw({ ctx: g, width: W, height: H, t, parts, applyFinish });
    else drawDefault(t, parts);
  }

  // Encode while the frozen title is still covering the loading work, not during the world's first seconds.
  function saveSnapshot() {
    if (snapshotPending || !W || !H) return;
    const width = W,
      height = H;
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
      if (keep && W && H) {
        const urlApi = host.URL ?? globalThis.URL;
        if (snapshot?.width === W && snapshot.height === H) keep(urlApi.createObjectURL(snapshot.blob));
        else canvas.toBlob(blob => blob && keep(urlApi.createObjectURL(blob)), blobType, blobQuality);
      }
      snapshot = null;
      canvas.width = canvas.height = 0;
      parts = null;
    },
  };
}
