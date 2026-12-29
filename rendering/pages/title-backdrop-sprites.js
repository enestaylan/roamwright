/**
 * Procedural 2D Canvas sprite painters and ridge noise for parallax title backdrops:
 * multi-octave 1D value noise, sky gradients, cumulus cloud banks, sunlit mountain ranges with
 * snow bands, and a finishing wash/veil for legible foreground typography.
 *
 * ```js
 * const cloud = createCanvasSprite(200, 80, (pen, wide, high) => pen.fillRect(0, 0, wide, high));
 * ```
 *
 * @level page
 * @need clouds and mountains painted for a title's picture
 * @module
 */

/** Default vertical sky gradient stops (zenith blue warming to golden horizon). */
export const DEFAULT_BACKDROP_SKY = Object.freeze({
  stops: [
    [0, '#7fa3c4'],
    [0.38, '#a9c2d6'],
    [0.66, '#e6dccb'],
    [0.78, '#f4e2c2'],
    [1, '#f1d9b4'],
  ],
  sun: {
    x: 0.34,
    y: 0.7,
    radius: 0.55,
    stops: [
      [0, 'rgba(255,246,220,0.95)'],
      [0.08, 'rgba(255,232,190,0.55)'],
      [0.4, 'rgba(255,220,170,0.16)'],
      [1, 'rgba(255,220,170,0)'],
    ],
  },
});

/** Default center radial veil softening the backdrop behind foreground title typography. */
export const DEFAULT_BACKDROP_VEIL = Object.freeze({
  x: 0.5,
  y: 0.48,
  radius: 0.36,
  stops: [
    [0, 'rgba(250,245,234,0.5)'],
    [1, 'rgba(250,245,234,0)'],
  ],
});

/**
 * Generates a smooth 1D multi-octave value-noise profile of `n + 1` samples in `[0, 1]`.
 *
 * Coarse octaves carry the largest amplitude and each subsequent octave doubles cell frequency
 * while halving amplitude.
 *
 * @param {number} n Number of intervals along the profile (returns `n + 1` samples).
 * @param {() => number} rng Seeded PRNG returning floats in `[0, 1)`.
 * @param {number} [octaves=6] Number of noise octaves.
 * @returns {Float32Array}
 */
export function ridgeNoise(n, rng, octaves = 6) {
  const out = new Float32Array(n + 1);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = 2 << o;
    const knots = Array.from({ length: cells + 2 }, rng);
    for (let i = 0; i <= n; i++) {
      const f = (i / n) * cells;
      const k = Math.floor(f);
      const t = f - k;
      const e = t * t * (3 - 2 * t);
      out[i] += amp * (knots[k] * (1 - e) + knots[k + 1] * e);
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i <= n; i++) out[i] /= total;
  return out;
}

/**
 * Allocates an offscreen 2D canvas sized to at least `1 x 1` pixels, runs `draw(ctx, width, height)`,
 * and returns the canvas for fast per-frame blitting.
 *
 * @param {number} width Desired sprite width in pixels.
 * @param {number} height Desired sprite height in pixels.
 * @param {(ctx: CanvasRenderingContext2D, width: number, height: number) => void} draw Sprite painter.
 * @param {() => HTMLCanvasElement} [createCanvas] Canvas factory (defaults to `document.createElement('canvas')`).
 * @returns {HTMLCanvasElement}
 */
export function createCanvasSprite(width, height, draw, createCanvas = () => document.createElement('canvas')) {
  const canvas = createCanvas();
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  return canvas;
}

/**
 * Paints a vertical sky gradient sprite with an optional radial sun glow.
 *
 * @param {number} width Sprite width in pixels.
 * @param {number} height Sprite height in pixels.
 * @param {object} [options]
 * @param {Array<[number, string]>} [options.stops] Vertical gradient colour stops.
 * @param {{ x: number, y: number, radius: number, stops: Array<[number, string]> } | null} [options.sun] Optional sun glow definition.
 * @param {() => HTMLCanvasElement} [options.createCanvas] Canvas factory.
 * @returns {HTMLCanvasElement}
 */
export function paintSkyGradient(width, height, { stops = DEFAULT_BACKDROP_SKY.stops, sun = DEFAULT_BACKDROP_SKY.sun, createCanvas } = {}) {
  return createCanvasSprite(
    width,
    height,
    (context, width, height) => {
      const vertical = context.createLinearGradient(0, 0, 0, height);
      for (let i = 0; i < stops.length; i++) vertical.addColorStop(stops[i][0], stops[i][1]);
      context.fillStyle = vertical;
      context.fillRect(0, 0, width, height);
      if (sun) {
        const sx = width * sun.x;
        const sy = height * sun.y;
        const glow = context.createRadialGradient(sx, sy, 0, sx, sy, Math.max(width, height) * sun.radius);
        for (let i = 0; i < sun.stops.length; i++) glow.addColorStop(sun.stops[i][0], sun.stops[i][1]);
        context.fillStyle = glow;
        context.fillRect(0, 0, width, height);
      }
    },
    createCanvas,
  );
}

/**
 * Paints a procedural cumulus cloud bank sprite with sunlit puffs above a flat shadowed base.
 *
 * @param {number} width Sprite width in pixels.
 * @param {() => number} rng Seeded PRNG returning floats in `[0, 1)`.
 * @param {object} [options]
 * @param {number} [options.aspect=0.36] Sprite height as a fraction of `width`.
 * @param {number} [options.puffs=46] Number of soft radial puffs.
 * @param {Array<[number, string]>} [options.puffStops] Radial puff gradient colour stops.
 * @param {Array<[number, string]>} [options.underStops] Base shadow gradient colour stops.
 * @param {() => HTMLCanvasElement} [options.createCanvas] Canvas factory.
 * @returns {HTMLCanvasElement}
 */
export function paintCumulusSprite(
  width,
  rng,
  {
    aspect = 0.36,
    puffs = 46,
    puffStops = [
      [0, 'rgba(255,251,244,0.5)'],
      [0.6, 'rgba(244,240,236,0.32)'],
      [1, 'rgba(232,230,232,0)'],
    ],
    underStops = [
      [0, 'rgba(150,158,176,0)'],
      [1, 'rgba(150,158,176,0.45)'],
    ],
    createCanvas,
  } = {},
) {
  const height = width * aspect;
  return createCanvasSprite(
    width,
    height,
    (context, width, height) => {
      const base = height * 0.78;
      context.save();
      context.beginPath();
      context.rect(0, 0, width, base + height * 0.04);
      context.clip();
      for (let i = 0; i < puffs; i++) {
        const along = rng();
        const heap = Math.sin(Math.PI * along);
        const x = width * (0.08 + along * 0.84);
        const radius = height * (0.1 + rng() * 0.16) * (0.5 + heap);
        const y = base - radius * (0.45 + rng() * 0.5) * (0.6 + heap * 0.8);
        const body = context.createRadialGradient(x - radius * 0.2, y - radius * 0.3, 0, x, y, radius);
        for (let s = 0; s < puffStops.length; s++) body.addColorStop(puffStops[s][0], puffStops[s][1]);
        context.fillStyle = body;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      const under = context.createLinearGradient(0, base - height * 0.2, 0, base + height * 0.04);
      for (let s = 0; s < underStops.length; s++) under.addColorStop(underStops[s][0], underStops[s][1]);
      context.globalCompositeOperation = 'source-atop';
      context.fillStyle = under;
      context.fillRect(0, 0, width, height);
    },
    createCanvas,
  );
}

/**
 * Paints a layered mountain-range sprite from `ridgeNoise`, shading sunward slopes warm and
 * leeward slopes cool with an optional snow band above `snowLine`.
 *
 * @param {number} width Sprite width in pixels.
 * @param {number} height Sprite height in pixels.
 * @param {() => number} rng Seeded PRNG returning floats in `[0, 1)`.
 * @param {object} [options]
 * @param {string} [options.rock='#7d8fa4'] Peak rock colour at the top of the range fill.
 * @param {string} [options.haze='#dfe3e2'] Horizon haze colour at the foot of the range.
 * @param {number} [options.snowLine=0] Fraction of sprite height down to which snow settles (`0` disables snow).
 * @param {Array<[number, string]>} [options.litStops] Sunward-slope gradient stops.
 * @param {Array<[number, string]>} [options.shadeStops] Shadow-slope gradient stops.
 * @param {Array<[number, string]>} [options.snowStops] Horizontal snow-band gradient stops.
 * @param {() => HTMLCanvasElement} [options.createCanvas] Canvas factory.
 * @param {() => Path2D} [options.createPath] Path2D factory.
 * @returns {HTMLCanvasElement}
 */
export function paintMountainRange(
  width,
  height,
  rng,
  {
    rock = '#7d8fa4',
    haze = '#dfe3e2',
    snowLine = 0,
    litStops = [
      [0, 'rgba(255,238,210,0.34)'],
      [1, 'rgba(255,238,210,0)'],
    ],
    shadeStops = [
      [0, 'rgba(46,58,84,0.3)'],
      [1, 'rgba(46,58,84,0)'],
    ],
    snowStops = [
      [0, 'rgba(255,251,242,0.9)'],
      [1, 'rgba(222,230,242,0.85)'],
    ],
    createCanvas,
    createPath = () => new Path2D(),
  } = {},
) {
  return createCanvasSprite(
    width,
    height,
    (context, width, height) => {
      const n = Math.max(120, Math.round(width / 3));
      const noise = ridgeNoise(n, rng);
      const ridge = new Float32Array(n + 1);
      let low = 1;
      let high = 0;
      for (let i = 0; i <= n; i++) {
        const v = noise[i];
        if (v < low) low = v;
        if (v > high) high = v;
      }
      const fine = ridgeNoise(n, rng, 7);
      for (let i = 0; i <= n; i++) {
        const broad = (noise[i] - low) / (high - low);
        const crags = 1 - Math.abs(fine[i] * 2 - 1);
        ridge[i] = height * (0.95 - 0.85 * Math.pow(broad, 1.3) - 0.12 * crags * broad);
      }
      const step = width / n;
      const outline = createPath();
      outline.moveTo(0, height);
      for (let i = 0; i <= n; i++) outline.lineTo(i * step, ridge[i]);
      outline.lineTo(width, height);
      outline.closePath();
      const fill = context.createLinearGradient(0, 0, 0, height);
      fill.addColorStop(0, rock);
      fill.addColorStop(1, haze);
      context.fillStyle = fill;
      context.fill(outline);
      context.save();
      context.clip(outline);
      // Shade each slope from crest to neighbouring valley: left slopes face the sun, right slopes fall in cool shade.
      const crest = i => i > 0 && i < n && ridge[i] <= ridge[i - 1] && ridge[i] <= ridge[i + 1];
      const hollow = i => i <= 0 || i >= n || (ridge[i] >= ridge[i - 1] && ridge[i] >= ridge[i + 1]);
      for (let peak = 1; peak < n; peak++) {
        if (!crest(peak)) continue;
        for (const dir of [-1, 1]) {
          let v = peak + dir;
          while (!hollow(v)) v += dir;
          v = Math.max(0, Math.min(n, v));
          const drop = height - ridge[peak];
          const face = createPath();
          face.moveTo(peak * step, ridge[peak]);
          for (let k = peak + dir; k !== v + dir; k += dir) face.lineTo(k * step, ridge[k]);
          face.lineTo(v * step + dir * drop * 0.35, height);
          face.lineTo(peak * step + dir * drop * 0.12, height);
          face.closePath();
          const shade = context.createLinearGradient(0, ridge[peak], 0, height);
          const stops = dir < 0 ? litStops : shadeStops;
          for (let s = 0; s < stops.length; s++) shade.addColorStop(stops[s][0], stops[s][1]);
          context.fillStyle = shade;
          context.fill(face);
        }
      }
      if (snowLine > 0) {
        const line = height * snowLine;
        const snow = createPath();
        snow.moveTo(0, ridge[0]);
        for (let i = 0; i <= n; i++) snow.lineTo(i * step, ridge[i]);
        for (let i = n; i >= 0; i--) {
          const deep = Math.max(0, line - ridge[i]) * (0.4 + 0.5 * fine[i]);
          snow.lineTo(i * step, ridge[i] + deep);
        }
        snow.closePath();
        const white = context.createLinearGradient(0, 0, width, 0);
        for (let s = 0; s < snowStops.length; s++) white.addColorStop(snowStops[s][0], snowStops[s][1]);
        context.fillStyle = white;
        context.fill(snow);
      }
      context.restore();
    },
    createCanvas,
  );
}

/**
 * Applies an optional multiplicative colour wash and soft radial centre veil so foreground title
 * typography stays legible over the painted backdrop.
 *
 * @param {CanvasRenderingContext2D} context Target 2D rendering context.
 * @param {number} width Canvas width in pixels.
 * @param {number} height Canvas height in pixels.
 * @param {object} [options]
 * @param {string | null} [options.shade='#dcd6cc'] Multiplicative overlay colour (null to skip).
 * @param {{ x: number, y: number, radius: number, flat?: number, stops: Array<[number, string]> } | null} [options.veil]
 *   The veil round the middle (null to skip): `radius` across as a share of the picture's longer side, and `flat` times that up and down (1).
 */
export function applyBackdropFinish(context, width, height, { shade = '#dcd6cc', veil = DEFAULT_BACKDROP_VEIL } = {}) {
  if (shade) {
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  }
  if (veil) {
    context.globalCompositeOperation = 'source-over';
    const { flat = 1 } = veil;
    const cx = width * veil.x;
    const cy = (height * veil.y) / flat;
    const radial = context.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * veil.radius);
    context.save();
    context.scale(1, flat);
    for (let i = 0; i < veil.stops.length; i++) radial.addColorStop(veil.stops[i][0], veil.stops[i][1]);
    context.fillStyle = radial;
    context.fillRect(0, 0, width, height / flat);
    context.restore();
  }
}
