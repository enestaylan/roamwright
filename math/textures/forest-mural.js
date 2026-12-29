/**
 * Procedural wall-painting pixel fill: a dark ancient forest of thick conifers painted back to
 * front in soft brush dabs and strokes on old ochre plaster, with glowing eyes and low hulking
 * beasts among the boles, then aged with fading, hairline cracks, ceiling soot and flaking plaster
 * (alpha 0 where the paint has fallen away). Tiles seamlessly left to right. Worker-safe.
 *
 * ```js
 * const paint = createForestMural({ size: 64, seed: 5 });
 * const pixel = [0, 0, 0, 0];
 * paint(0.3, 0.6, pixel);
 * ```
 *
 * @level matter
 * @need an old wall painting of a dark forest, its plaster flaking
 * @module
 */
import { createNoise } from '../numbers/noise.js';
import { mulberry32 } from '../numbers/random.js';
import { clamp, lerp, sstep } from '../numbers/scalar.js';

/** Default linear RGB palette for {@link createForestMural}. */
export const FOREST_MURAL_PALETTE = Object.freeze({
  plaster: Object.freeze([0.6, 0.5, 0.34]),
  gloom: Object.freeze([0.2, 0.26, 0.21]),
  farBark: Object.freeze([0.15, 0.19, 0.16]),
  bark: Object.freeze([0.085, 0.066, 0.05]),
  barkLit: Object.freeze([0.27, 0.19, 0.12]),
  needle: Object.freeze([0.04, 0.085, 0.055]),
  needleLit: Object.freeze([0.13, 0.25, 0.15]),
  earth: Object.freeze([0.06, 0.048, 0.036]),
  beast: Object.freeze([0.03, 0.026, 0.026]),
  eye: Object.freeze([1, 0.74, 0.2]),
  ochre: Object.freeze([0.45, 0.15, 0.08]),
});

/**
 * Paints the base forest mural into a `size × size × 3` float RGB buffer (rows from floor up).
 * @param {object} [options]
 * @param {(u: number, v: number, period: number, octaves: number, seed: number) => number} [options.tfbm] Tiled fractal Brownian motion: octaves of noise summed, seamless at the edges.
 * @param {number} [options.size=1024] Resolution in pixels.
 * @param {number} [options.seed=48211] Seed for trees, strokes and beasts.
 * @param {Partial<typeof FOREST_MURAL_PALETTE>} [options.palette] Linear RGB colour overrides.
 * @returns {Float32Array}
 */
export function paintForestMural({ tfbm = createNoise(0).tfbm, size = 1024, seed = 48211, palette = FOREST_MURAL_PALETTE } = {}) {
  const side = size,
    colours = { ...FOREST_MURAL_PALETTE, ...palette },
    rgb = new Float32Array(side * side * 3),
    rng = mulberry32(seed);

  const dab = (x, y, rx, ry, col, much) => {
    const x0 = Math.floor((x - rx) * side),
      x1 = Math.ceil((x + rx) * side),
      y0 = Math.max(0, Math.floor((y - ry) * side)),
      y1 = Math.min(side - 1, Math.ceil((y + ry) * side));
    for (let py = y0; py <= y1; py++) {
      const dy = ((py + 0.5) / side - y) / ry;
      for (let px = x0; px <= x1; px++) {
        const dx = ((px + 0.5) / side - x) / rx,
          d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const a = much * (1 - d) * (1 - d) * (3 - 2 * (1 - d)),
          k = (py * side + (((px % side) + side) % side)) * 3;
        rgb[k] += (col[0] - rgb[k]) * a;
        rgb[k + 1] += (col[1] - rgb[k + 1]) * a;
        rgb[k + 2] += (col[2] - rgb[k + 2]) * a;
      }
    }
  };

  const stroke = (x0, y0, x1, y1, w0, w1, col, much) => {
    const steps = Math.max(2, Math.ceil((Math.hypot(x1 - x0, y1 - y0) / Math.max(0.004, Math.min(w0, w1))) * 2.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps,
        w = lerp(w0, w1, t);
      dab(lerp(x0, x1, t), lerp(y0, y1, t), w, w, col, much);
    }
  };

  // Ochre plaster ground with forest gloom washed over it, thinner where mist hangs.
  for (let py = 0; py < side; py++)
    for (let px = 0; px < side; px++) {
      const u = (px + 0.5) / side,
        v = (py + 0.5) / side,
        k = (py * side + px) * 3,
        tone = 0.82 + 0.36 * tfbm(u, v, 5, 4, 901),
        wash = 0.72 - 0.5 * sstep(0.5, 0.78, tfbm(u, v * 0.8, 3, 3, 902)) * sstep(0.2, 0.5, v);
      for (let c = 0; c < 3; c++) rgb[k + c] = lerp(colours.plaster[c] * tone, colours.gloom[c] * (0.8 + 0.6 * v), wash);
    }

  const bole = (x, wide, col, much, flare) => {
    const lean = (rng() - 0.5) * 0.05,
      wave = rng() * 6;
    for (let y = 0.06; y < 1.05; y += wide * 0.3) {
      const cx = x + lean * y + 0.008 * Math.sin(y * 9 + wave);
      dab(cx, y, wide * (1 + flare * sstep(0.22, 0.06, y)) * (1 - 0.22 * y), wide * 0.6, col, much);
    }
    return y => x + lean * y + 0.008 * Math.sin(y * 9 + wave);
  };

  const bough = (at, y, side, reach, thick, col, lit, much) => {
    const steps = Math.ceil(reach / (thick * 0.45));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps,
        bx = at(y) + side * reach * t,
        by = y + reach * (0.22 * t - 0.62 * t * t),
        w = thick * (1 - 0.6 * t);
      dab(bx, by, w * 1.5, w, col, much);
      for (let n = 0; n < 2; n++)
        dab(bx + (rng() - 0.5) * w * 2, by - w * (0.8 + rng() * 1.6), w * 0.55, w * (0.9 + rng()), col, much * 0.85);
      if (lit && rng() < 0.55) dab(bx + (rng() - 0.5) * w, by + w * 0.55, w * 0.7, w * 0.3, lit, 0.5);
    }
  };

  const fir = (x, wide, col, needle, lit, much, from) => {
    const at = bole(x, wide, col, much, 0.9);
    for (let y = from; y < 1.06; y += 0.05 + rng() * 0.035) {
      const reach = (0.07 + 0.12 * rng()) * (1.25 - 0.55 * y) * (wide / 0.03) ** 0.4;
      bough(at, y, rng() < 0.5 ? -1 : 1, reach, wide * 0.42, needle, lit, much);
      if (rng() < 0.6) bough(at, y + 0.02, rng() < 0.5 ? -1 : 1, reach * 0.8, wide * 0.36, needle, lit, much);
    }
    return at;
  };

  for (let k = 0; k < 15; k++)
    fir((k + rng() * 0.8) / 15, 0.007 + rng() * 0.005, colours.farBark, [0.1, 0.15, 0.12], null, 0.5, 0.35 + rng() * 0.2);

  const eyes = (x, y, apart, size_) => {
    for (const side of [-1, 1]) {
      dab(x + side * apart, y, size_ * 3.2, size_ * 2.6, colours.eye, 0.22);
      dab(x + side * apart, y, size_, size_ * 0.8, colours.eye, 1);
    }
  };
  for (let k = 0; k < 4; k++) eyes(rng(), 0.16 + rng() * 0.16, 0.008, 0.0028);

  for (let k = 0; k < 7; k++)
    fir((k + 0.2 + rng() * 0.6) / 7, 0.017 + rng() * 0.008, colours.bark, colours.needle, null, 0.82, 0.3 + rng() * 0.15);

  const beast = (x, way, size) => {
    const ground = 0.085;
    for (const [dx, lean] of [
      [-0.085, -0.012],
      [-0.055, 0.01],
      [0.055, -0.008],
      [0.085, 0.014],
    ])
      stroke(
        x + way * dx * size,
        ground + 0.13 * size,
        x + way * (dx + lean) * size,
        ground,
        0.021 * size,
        0.017 * size,
        colours.beast,
        0.9,
      );
    dab(x, ground + 0.17 * size, 0.12 * size, 0.07 * size, colours.beast, 0.93);
    dab(x + way * 0.075 * size, ground + 0.215 * size, 0.065 * size, 0.062 * size, colours.beast, 0.93);
    dab(x + way * 0.15 * size, ground + 0.165 * size, 0.05 * size, 0.045 * size, colours.beast, 0.93);
    dab(x + way * 0.2 * size, ground + 0.145 * size, 0.03 * size, 0.024 * size, colours.beast, 0.9);
    stroke(
      x - way * 0.11 * size,
      ground + 0.19 * size,
      x - way * 0.17 * size,
      ground + 0.09 * size,
      0.012 * size,
      0.006 * size,
      colours.beast,
      0.85,
    );
    for (let k = 0; k < 9; k++)
      dab(x + way * (rng() * 0.2 - 0.08) * size, ground + (0.225 + rng() * 0.03) * size, 0.012 * size, 0.022 * size, colours.beast, 0.6);
    eyes(x + way * 0.155 * size, ground + 0.178 * size, 0.014 * size, 0.0042 * size);
  };
  beast(0.3, 1, 1.15);
  beast(0.79, -1, 0.95);

  for (const x of [0.05, 0.52, 0.93]) {
    const wide = 0.036 + rng() * 0.012,
      at = fir(x + (rng() - 0.5) * 0.05, wide, colours.bark, colours.needle, colours.needleLit, 0.95, 0.52 + rng() * 0.1);
    for (let k = 0; k < 46; k++) {
      const y = 0.08 + rng() * 0.95,
        across = (rng() - 0.5) * 1.5;
      stroke(
        at(y) + across * wide,
        y,
        at(y + 0.06) + across * wide,
        y + 0.04 + rng() * 0.05,
        0.0035,
        0.0025,
        across < -0.2 ? colours.barkLit : [0.03, 0.024, 0.02],
        0.45,
      );
    }
  }

  for (let x = 0; x < 1; x += 0.006) dab(x, 0.045 + 0.02 * tfbm(x, 0.5, 6, 3, 903), 0.012, 0.055, colours.earth, 0.9);
  for (let k = 0; k < 70; k++) {
    const x = rng(),
      y = 0.09 + rng() * 0.03;
    stroke(x, y, x + (rng() - 0.5) * 0.03, y + 0.02 + rng() * 0.035, 0.004, 0.0015, rng() < 0.5 ? colours.needle : colours.earth, 0.7);
  }
  for (let x = 0; x < 1; x += 0.004) {
    dab(x, 0.972, 0.006, 0.011, colours.ochre, 0.85);
    dab(x, 0.014, 0.006, 0.009, colours.ochre, 0.8);
  }
  for (let k = 0; k < 64; k++) dab((k + 0.5) / 64, 0.972, 0.0045, 0.0055, colours.earth, 0.9);
  return rgb;
}

/**
 * Returns a pixel fill `(u, v, out) => void` (`v` down from the top, RGBA 0–255 in `out`)
 * for an aged, cracked, flaking forest mural on plaster.
 * @param {object} [options] Same options as {@link paintForestMural}.
 * @returns {(u: number, v: number, out: Uint8Array | Uint8ClampedArray | number[]) => void}
 */
export function createForestMural(options = {}) {
  const tfbm = options.tfbm ?? createNoise(0).tfbm,
    N = options.size ?? 1024,
    colours = { ...FOREST_MURAL_PALETTE, ...options.palette },
    rgb = paintForestMural({ ...options, tfbm, size: N, palette: colours });
  return (u, v, out) => {
    const y = 1 - v,
      k = (Math.min(N - 1, Math.floor(y * N)) * N + Math.min(N - 1, Math.floor(u * N))) * 3,
      faded = 0.08 + 0.22 * tfbm(u, v, 4, 3, 911),
      crack = 0.6 * sstep(0.008, 0.002, Math.abs(tfbm(u, v, 4, 4, 912) - 0.5)) * sstep(0.5, 0.7, tfbm(u, v, 3, 2, 913)),
      soot = 1 - 0.3 * sstep(0.7, 1, y) - 0.18 * sstep(0.5, 0.75, tfbm(u * 3, v * 0.25, 9, 2, 914)),
      edge = Math.min(u, 1 - u, y * 0.7, (1 - y) * 1.6),
      loose = tfbm(u, v, 5, 4, 915) + 0.3 * sstep(0.22, 0, y) + 0.5 * sstep(0.05, 0, edge),
      gone = sstep(0.75, 0.78, loose),
      rim = 0.5 * sstep(0.71, 0.75, loose) * (1 - gone);
    for (let c = 0; c < 3; c++) {
      const paint = lerp(rgb[k + c], colours.plaster[c] * 0.9, faded),
        bare = lerp(paint, colours.plaster[c] * 1.25, rim * 0.8);
      out[c] = 255 * clamp(Math.sqrt(bare * soot * (1 - 0.6 * crack)), 0, 1);
    }
    out[3] = gone > 0.5 ? 0 : 255;
  };
}
