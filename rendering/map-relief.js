/**
 * Cached 2D cartographic atlas relief painter and baked terrain-sheet renderer.
 * Builds vector relief once from pure data (`buildAtlasMarks`) and repaints an offscreen canvas
 * whenever the map view changes, keeping coastlines, peaks, trees, dunes, and routes crisp at any zoom.
 * @module
 */
import { TAU } from '../math/scalar.js';
import { buildAtlasMarks, shadeTerrainPixel } from '../runtime/map-relief.js';
import { MAP_COLORS, drawDune, drawMapGlyph, drawPeak, drawTree } from './map-glyphs.js';

const WATER = '#3f7f9e';
const LAND = '#b3a777';
const TREES_FROM = 1.8;
const FADE_STRIPS = 24;
const SHIP_FROM = 70;
const TINT = {
  forest: 'rgba(84,112,60,.3)',
  desert: 'rgba(232,204,128,.34)',
  plateau: 'rgba(244,236,206,.15)',
  water: WATER,
};

function tracePatch(ctx, m) {
  ctx.beginPath();
  ctx.ellipse(m.at[0], m.at[1], m.r[0], m.r[1], m.turn || 0, 0, TAU);
}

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
 * @param {(ctx: CanvasRenderingContext2D, marks: object, view: object) => void} [options.drawExtraClipped] Optional hook drawn inside the clipped land silhouette before shore outlines.
 * @param {(route: object) => string} [options.routeColor] Returns the dashed line stroke colour for a route.
 * @param {number} [options.treesFrom=1.8] Atlas units per CSS pixel below which individual trees are drawn.
 * @param {number} [options.shipFrom=70] Minimum CSS pixel length at which a route carries a ship icon.
 * @param {string} [options.waterColor='#3f7f9e']
 * @param {string} [options.landColor='#b3a777']
 * @param {object} [options.host=globalThis] Host exposing `document` and `Path2D` (or `window.Path2D`).
 * @returns {{ getCanvas: (view: { x0: number, z0: number, k: number, w: number, h: number, u: number }) => HTMLCanvasElement,
 *   getVoyages: (view: { k: number, u: number }) => Array<object>, getMarks: () => object, clearCache: () => void }}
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
  drawExtraClipped,
  routeColor = r => (r.book === 1 ? 'rgba(243,236,217,.85)' : 'rgba(255,206,140,.9)'),
  treesFrom = TREES_FROM,
  shipFrom = SHIP_FROM,
  waterColor = WATER,
  landColor = LAND,
  host = globalThis,
}) {
  let cachedMarks = null;
  const kept = { canvas: null, key: '' };
  const tintMap = waterColor === WATER ? TINT : { ...TINT, water: waterColor };

  function resolve(value) {
    return typeof value === 'function' ? value() : value;
  }

  function getMarks() {
    if (cachedMarks) return cachedMarks;
    const PathCtor = host.window?.Path2D ?? host.Path2D;
    const built = buildAtlasMarks({
      lands: resolve(lands),
      relief: resolve(relief),
      rivers: resolve(rivers),
      routes: resolve(routes),
      seed,
      random,
    });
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
      for (const q of fade ? fine : [...fine, fine[0]]) {
        const cut = fade && q[1] > fade[2] + 30;
        if (pen && !cut) shorePath.lineTo(q[0], q[1]);
        else shorePath.moveTo(q[0], q[1]);
        pen = !cut;
      }
    }
    cachedMarks = { ...built, lands: landPath, shores: shorePath };
    return cachedMarks;
  }

  function seaFill(ctx) {
    const sea = ctx.createRadialGradient(
      sheetWidth * 0.5,
      sheetHeight * (600 / 1300),
      sheetWidth * 0.1,
      sheetWidth * 0.5,
      sheetHeight * 0.5,
      sheetHeight,
    );
    sea.addColorStop(0, '#16303a');
    sea.addColorStop(1, '#0d1a20');
    return sea;
  }

  function paintSea(ctx, px) {
    ctx.fillStyle = seaFill(ctx);
    ctx.fillRect(-sheetWidth, -sheetWidth, sheetWidth * 3, sheetHeight + sheetWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.035)';
    ctx.lineWidth = px;
    ctx.beginPath();
    for (let q = 100; q < sheetWidth; q += 100) {
      ctx.moveTo(q, 0);
      ctx.lineTo(q, sheetHeight);
      if (q < sheetHeight) {
        ctx.moveTo(0, q);
        ctx.lineTo(sheetWidth, q);
      }
    }
    ctx.stroke();
  }

  function paintRelief(ctx, marks, px, sees) {
    for (const m of marks.mottle) {
      ctx.fillStyle = m.dark ? 'rgba(70,58,34,.06)' : 'rgba(236,224,180,.07)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.r * 1.6, m.r, m.turn, 0, TAU);
      ctx.fill();
    }
    for (const [width, alpha] of [
      [16, 0.16],
      [6, 0.2],
    ]) {
      ctx.strokeStyle = `rgba(52,40,20,${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke(marks.lands);
    }
    for (const m of marks.relief) {
      if (tintMap[m.k]) {
        tracePatch(ctx, m);
        ctx.fillStyle = tintMap[m.k];
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#4f8fae';
    ctx.lineWidth = Math.max(1.1 * px, 0.9);
    for (const r of marks.rivers) {
      ctx.beginPath();
      for (const p of r) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    }
    ctx.strokeStyle = MAP_COLORS.reliefInk;
    ctx.lineWidth = Math.max(0.7 * px, 0.22);
    ctx.beginPath();
    for (const m of marks.relief) {
      if (m.k !== 'plateau') continue;
      const c = Math.cos(m.turn || 0);
      const s = Math.sin(m.turn || 0);
      const n = Math.round((m.r[0] + m.r[1]) * 1.1);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const x = Math.cos(a) * m.r[0];
        const y = Math.sin(a) * m.r[1];
        const l = 1 + (i % 3 === 0 ? 4.4 : 2.8) / Math.hypot(x, y);
        ctx.moveTo(m.at[0] + x * c - y * s, m.at[1] + x * s + y * c);
        ctx.lineTo(m.at[0] + (x * c - y * s) * l, m.at[1] + (x * s + y * c) * l);
      }
    }
    ctx.stroke();
    for (const m of marks.relief) {
      if (m.k === 'water') {
        tracePatch(ctx, m);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = ctx.fillStyle = MAP_COLORS.duneInk;
    for (const d of marks.dunes) if (sees(d.x, d.y)) drawDune(ctx, d.x, d.y, d.s);
    if (px < treesFrom) for (const t of marks.trees) if (sees(t.x, t.y)) drawTree(ctx, t.x, t.y, t.s);
    ctx.strokeStyle = MAP_COLORS.reliefInk;
    ctx.lineWidth = Math.max(0.6 * px, 0.2);
    ctx.lineJoin = 'round';
    for (const p of marks.peaks) if (sees(p.x, p.y)) drawPeak(ctx, p.x, p.y, p.s);
  }

  function paintFades(ctx, marks) {
    ctx.fillStyle = seaFill(ctx);
    for (const { fade, own } of marks.coasts) {
      if (!fade) continue;
      const [x0, x1, y0, y1] = fade;
      const step = (y1 - y0) / FADE_STRIPS;
      ctx.save();
      ctx.clip(own);
      for (let i = 0; i < FADE_STRIPS; i++) {
        ctx.globalAlpha = (i + 1) / FADE_STRIPS;
        ctx.fillRect(x0, y0 + i * step, x1 - x0, i === FADE_STRIPS - 1 ? sheetHeight : step);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function paintRoutes(ctx, marks, px) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of marks.routes) {
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length - 1; i++) {
        const a = r.pts[i];
        const b = r.pts[i + 1];
        const end = i === r.pts.length - 2;
        ctx.quadraticCurveTo(a[0], a[1], end ? b[0] : (a[0] + b[0]) / 2, end ? b[1] : (a[1] + b[1]) / 2);
      }
      if (r.pts.length === 2) ctx.lineTo(r.pts[1][0], r.pts[1][1]);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(8,18,22,.55)';
      ctx.lineWidth = 2.6 * px;
      ctx.stroke();
      ctx.setLineDash([5 * px, 4.5 * px]);
      ctx.strokeStyle = routeColor(r);
      ctx.lineWidth = 1.2 * px;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  const getVoyages = view => getMarks().routes.filter(r => r.len * view.k >= shipFrom * view.u);

  function getCanvas(view) {
    const key = [view.x0, view.z0, view.k, view.w, view.h].join();
    if (key === kept.key) return kept.canvas;
    const canvas = (kept.canvas ??= host.document.createElement('canvas'));
    const marks = getMarks();
    const px = view.u / view.k;
    const sees = (x, y) => x > view.x0 - 12 && x < view.x0 + view.w / view.k + 12 && y > view.z0 - 12 && y < view.z0 + view.h / view.k + 12;
    if (canvas.width !== view.w || canvas.height !== view.h) {
      canvas.width = view.w;
      canvas.height = view.h;
    }
    kept.key = key;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(view.k, 0, 0, view.k, -view.x0 * view.k, -view.z0 * view.k);
    paintSea(ctx, px);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(96,160,184,.09)';
    for (const width of [34, 20, 9]) {
      ctx.lineWidth = width;
      ctx.stroke(marks.lands);
    }
    ctx.fillStyle = landColor;
    ctx.fill(marks.lands);
    ctx.save();
    ctx.clip(marks.lands);
    paintRelief(ctx, marks, px, sees);
    if (drawExtraClipped) drawExtraClipped(ctx, marks, view);
    ctx.restore();
    paintFades(ctx, marks);
    ctx.strokeStyle = '#231d13';
    ctx.lineWidth = 1.2 * px;
    ctx.stroke(marks.shores);
    paintRoutes(ctx, marks, px);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const r of getVoyages(view)) {
      drawMapGlyph(ctx, 'route', (r.mid[0] - view.x0) * view.k, (r.mid[1] - view.z0) * view.k, view.u * 0.8);
    }
    return canvas;
  }

  return {
    getCanvas,
    getVoyages,
    getMarks,
    clearCache() {
      kept.key = '';
      cachedMarks = null;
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
  for (let k = 0, o = 0; k < n * n; k++, o += 4) {
    shadeTerrainPixel(land, k, shaded, rgb, opts);
    data[o] = rgb[0];
    data[o + 1] = rgb[1];
    data[o + 2] = rgb[2];
    data[o + 3] = 255;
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
export function paintSpaceSheet(
  space,
  shaded,
  { x0, z0, size, stride = 128, tint = space.mapTint, waterLevel, noise, parchment, water, waterPlain, host = globalThis },
) {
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
      const o = k * 3;
      colors[o] = Math.max(0, Math.min(255, rgb[0] | 0));
      colors[o + 1] = Math.max(0, Math.min(255, rgb[1] | 0));
      colors[o + 2] = Math.max(0, Math.min(255, rgb[2] | 0));
    }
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
