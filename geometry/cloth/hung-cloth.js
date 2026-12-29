/**
 * Cloth as cloth, for a builder that keeps tags: sheets with folds and a hem that swings, shirts and hose pegged on a line,
 * flags on their poles and canvas stretched over a frame, each vertex tagged with how it is held (motion/weather/cloth-wind.js) so the
 * cloth material moves it in the wind. Every sheet is drawn on both faces. Worker-safe; only a line of banners
 * draws random numbers, from the stream it is given.
 *
 * ```js
 * const cloth = clothBuilder(), // it remembers how the wind moves each point
 *   random = mulberry32(5);
 * stringBanners(cloth, [0, 6, 0], [14, 6.4, 0], random);
 * hangLampBanner({ iron: into, cloth }, { x: 4, y: 0, z: 3, h: 4.2 }, random);
 * ```
 *
 * @level part
 * @need a line of banners over a street, or a banner on a lamp post
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { bannersAlong, lampBanner, sagPoints } from './banner-line.js';
import { C } from '../builder/primitives.js';
import { CLOTH_HOLD, clothTag } from './cloth-tags.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * A builder of what is meshed with a cloth material: it keeps each vertex's tag, how the wind moves it.
 * @returns {GB}
 */
export function clothBuilder() {
  const builder = new GB();
  builder.tg = [];
  return builder;
}

/** What hangs on a washing line, by name: its pieces as [middle across, width, top, length, spread], shares of the piece's w and h. */
const CUTS = Object.freeze({
  sheet: [[0, 1, 0, 1, 0]],
  shirt: [
    [0, 0.56, 0, 1, 0.1],
    [-0.39, 0.24, 0.03, 0.62, -0.5],
    [0.39, 0.24, 0.03, 0.62, 0.5],
  ],
  hose: [
    [0, 0.72, 0, 0.2, 0],
    [-0.2, 0.34, 0.18, 0.82, -0.12],
    [0.2, 0.34, 0.18, 0.82, 0.12],
  ],
});
/**
 * Which cut a piece of washing is, by its size: a broad one is a sheet; the rest are what people wear.
 * @param {number} w - Its width, metres.
 * @param {number} h - Its drop, metres.
 * @param {number} pick - A number in 0..1 that is the piece's own.
 * @returns {'sheet' | 'shirt' | 'hose'}
 */
export const washingCut = (w, h, pick) => (w > h * 1.35 || pick < 0.4 ? 'sheet' : pick < 0.74 ? 'shirt' : 'hose');

/**
 * A piece of cloth hung by its top edge from a line: folded where it is gathered, its hem uneven, sagging between its pegs.
 * @param {object} builder - The builder.
 * @param {object} o
 * @param {number} o.x - The middle of its top edge, metres.
 * @param {number} o.y - The line's height there.
 * @param {number} o.z - The middle of its top edge.
 * @param {number} [o.ry=0] - The line's turn: along x at 0, radians about the vertical.
 * @param {number} o.w - Width, metres.
 * @param {number} o.h - Drop, metres.
 * @param {number[]} o.color - Linear.
 * @param {keyof typeof CUTS} [o.cut='sheet'] - What it is.
 * @param {number} [o.slack=0] - How freely the line gives where it hangs, 0..1 (`clothTag`).
 * @param {number} [o.seed=0] - Any number: which folds it falls in.
 * @param {number} [o.tilt=0] - The line's fall along the piece, metres to the metre.
 * @param {number} [o.weight=1] - The share of a cloth's swing it has: a wet hide or a carpet, less than 1.
 * @param {(u: number, v: number) => number[]} [o.dye] - A colour by place (shares across and down) in place of `color`.
 */
export function hungCloth(
  builder,
  { x, y, z, ry = 0, w: clothWidth, h: height, color, cut = 'sheet', slack = 0, seed = 0, tilt = 0, weight = 1, dye },
) {
  const cos = Math.cos(ry),
    sin = Math.sin(ry),
    phase = seed * 6.283;
  for (const [mid, width, top, length, spread] of CUTS[cut]) {
    const pieceWide = width * clothWidth,
      pieceHigh = length * height,
      folds = Math.max(2, Math.round(pieceWide / 0.17)),
      deep = Math.min(0.035, pieceWide * 0.09);
    const at = (u, v) => {
      const across = (u - 0.5) * pieceWide * (1 - 0.05 * v) + mid * clothWidth + spread * v * pieceHigh * 0.35,
        sag = cut === 'sheet' ? 0.035 * Math.sin(Math.PI * u) * (1 - v) : 0,
        hem = 0.03 * v * Math.sin(u * 5.1 + phase),
        out = deep * (0.35 + 0.65 * v) * Math.sin(u * folds * 2.6 + phase + v * 0.7);
      return [
        x + across * cos + out * sin,
        y + tilt * (across - spread * v * pieceHigh * 0.35) - top * height - v * pieceHigh - sag - hem,
        z - across * sin + out * cos,
      ];
    };
    sampleSurface(
      builder,
      clamp(Math.ceil(pieceWide / 0.14), 2, 6),
      clamp(Math.ceil(pieceHigh / 0.26), 2, 4),
      at,
      dye ?? ((u, v) => dim(color, 0.94 + 0.1 * Math.sin(u * 9 + phase) * v)),
      { back: true, tag: (u, v) => clothTag(CLOTH_HOLD.hung, (top * height + v * pieceHigh) * weight, slack) },
    );
  }
}

/**
 * A flag flown from a pole: cut flat, its waves the wind's.
 * @param {object} B - The builder.
 * @param {object} o
 * @param {number} o.x - The pole.
 * @param {number} o.y - The hoist's top, metres.
 * @param {number} o.z - The pole.
 * @param {number} [o.ry=0] - The way it points at rest: +x at 0.
 * @param {number} o.length - Metres from pole to fly.
 * @param {number} o.height - Metres of hoist.
 * @param {number[] | ((u: number, v: number) => number[])} o.color - Linear, or by place.
 * @param {number} [o.pole=0.05] - Metres its hoist stands off the pole's middle.
 * @param {number} [o.taper=0] - How much of its height it loses by the fly: 1 a pennant.
 * @param {number} [o.nu] - Cells along it.
 * @param {number} [o.nv=3] - Cells down it.
 */
export function flownFlag(
  B,
  { x, y, z, ry = 0, length, height, color, pole = 0.05, taper = 0, nu = Math.max(4, Math.ceil(length / 0.26)), nv = 3 },
) {
  const c = Math.cos(ry),
    s = -Math.sin(ry);
  sampleSurface(
    B,
    nu,
    nv,
    (u, v) => [x + c * (pole + u * length), y - height * (v + (0.5 - v) * taper * u), z + s * (pole + u * length)],
    color,
    // each side's way back to the pole is read from its normal, a quarter turn from the fly
    { back: true, tag: (u, v, side) => clothTag(side > 0 ? CLOTH_HOLD.flown : CLOTH_HOLD.flownBack, pole + u * length) },
  );
}

/**
 * A canvas stretched between two held edges or more: an awning, a sail's belly, a tent's side.
 * @param {object} B - The builder.
 * @param {object} o
 * @param {number[][]} o.corners - Its corners round the edge from the outside: near left, near right, far right, far left (u runs
 *   left to right, v from far to near).
 * @param {number[] | ((u: number, v: number) => number[])} o.color - Linear, or by place.
 * @param {number} [o.nu=6] - Cells across.
 * @param {number} [o.nv=4] - Cells down.
 * @param {number} [o.sag=0.06] - Metres it hangs in its middle.
 * @param {number} [o.give=0.1] - Metres it gives in its middle in a gust.
 * @param {boolean} [o.free=false] - Its near edge is laced at its corners only, and gives between them.
 */
export function stretchedCanvas(B, { corners: [a, b, c, d], color, nu = 6, nv = 4, sag = 0.06, give = 0.1, free = false }) {
  const bow = (u, v) => Math.sin(Math.PI * u) * Math.sin((free ? Math.PI / 2 : Math.PI) * v);
  sampleSurface(
    B,
    nu,
    nv,
    (u, v) => {
      const p = [0, 1, 2].map(k => lerp(lerp(d[k], c[k], u), lerp(a[k], b[k], u), v));
      p[1] -= sag * bow(u, v);
      return p;
    },
    color,
    { back: true, tag: (u, v) => clothTag(CLOTH_HOLD.stretched, give * bow(u, v)) },
  );
}

/**
 * A slack line (a washing line, a halyard) through points along it, swaying between its ends as what hangs on it does.
 * @param {object} builder - The builder.
 * @param {number[][]} points - Along the line (`sagPoints`), metres.
 * @param {number} radius - Its radius, metres.
 * @param {number[]} color - Linear.
 */
export function slackLine(builder, points, radius, color) {
  const was = builder.tv,
    n = points.length - 1,
    slack = i => (4 * i * (n - i)) / (n * n),
    way = Math.atan2(points[n][0] - points[0][0], points[n][2] - points[0][2]),
    side = [Math.cos(way), -Math.sin(way)];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      // three sides, each lit as it faces
      const ring = [k, k + 1].map(q => [Math.cos((q * TAU) / 3) * radius, Math.sin((q * TAU) / 3) * radius]),
        m = ((k + 0.5) * TAU) / 3,
        normal = [side[0] * Math.cos(m), Math.sin(m), side[1] * Math.cos(m)],
        at = (j, q) => [points[j][0] + side[0] * ring[q][0], points[j][1] + ring[q][1], points[j][2] + side[1] * ring[q][0], slack(j)],
        [a, b, c, d] = [at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)];
      for (const p of [a, b, c, a, c, d]) {
        builder.tv = clothTag(CLOTH_HOLD.hung, 0, p[3]);
        builder.raw(p[0], p[1], p[2], normal[0], normal[1], normal[2], color[0], color[1], color[2]);
      }
    }
  builder.tv = was;
}

/**
 * A shop's awning on a wall: striped canvas from a batten on the wall down to a bar on its poles, hanging a little between
 * them, with a scalloped valance along its front that stirs in the least air.
 * @param {object} builder - The builder.
 * @param {Function} put - The wall's face placer (`facePut`): its `point(u, y, out)`.
 * @param {number} u - Metres along the wall to its middle.
 * @param {number} width - Its width, metres.
 * @param {object} o
 * @param {number} o.wall - Its height at the wall, metres.
 * @param {number} o.front - Its height at the bar.
 * @param {number} o.out - Metres it reaches out.
 * @param {number} o.stripes - How many stripes.
 * @param {number[][]} o.colors - The two colours of its stripes, linear.
 * @param {number[]} [o.valance] - The valance's colour, if not striped too.
 */
export function shopAwning(builder, put, u, width, { wall, front, out, stripes, colors, valance }) {
  const stripe = t => colors[Math.min(stripes - 1, Math.floor(t * stripes)) % 2],
    corner = (side, y, reach) => put.point(u + (side * width) / 2, y, reach);
  stretchedCanvas(builder, {
    corners: [corner(-1, front, out), corner(1, front, out), corner(1, wall, 0.03), corner(-1, wall, 0.03)],
    color: (s, v) => dim(stripe(s), 1 - 0.1 * v),
    nu: stripes * 2,
    nv: 4,
    sag: 0.05,
    give: 0.07,
  });
  const n = stripes * 2,
    drop = 0.24;
  sampleSurface(
    builder,
    n,
    2,
    (s, v) => {
      const i = Math.round(s * n);
      return put.point(u + (s - 0.5) * width, front - v * drop * (i % 2 ? 1 : 0.62), out + 0.012);
    },
    (s, v) => dim(valance ?? stripe(s), 0.95 - 0.1 * v),
    { back: true, tag: (s, v) => clothTag(CLOTH_HOLD.hung, v * drop * 1.6) },
  );
}

/**
 * A banner of a line or a lamp's bracket (`bannersAlong`, `lampBanner`) as cloth hung from its top.
 * @param {object} B - The builder.
 * @param {import('./banner-line.js').BannerPart & { slack?: number }} part - The banner.
 * @param {number[]} color - Its dye, linear.
 */
export function hungBanner(B, { x, y, z, sx, sy, ry, rz, slack = 0 }, color) {
  const out = sy * Math.sin(rz);
  hungCloth(B, {
    x: x - out * Math.cos(ry),
    y: y + sy * Math.cos(rz),
    z: z + out * Math.sin(ry),
    ry,
    w: sx,
    h: sy,
    color,
    slack,
    seed: sy % 1,
  });
}

/**
 * A short washing line, on a roof or across a yard: draws it, sagging, and tells where its washing hangs.
 * @param {object} B - The builder.
 * @param {number[]} a - One end, metres.
 * @param {number[]} b - The other end.
 * @returns {(t: number) => { x: number, y: number, z: number, ry: number, slack: number }} The place at the share t of its length,
 *   as {@link hungCloth} takes it.
 */
export function washingLine(B, a, b) {
  const sag = 0.14,
    ry = Math.atan2(a[2] - b[2], b[0] - a[0]);
  slackLine(B, sagPoints(a, b, sag, 8), 0.009, [0.16, 0.13, 0.09]);
  return t => {
    const hang = 4 * t * (1 - t);
    return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t) - sag * hang, z: lerp(a[2], b[2], t), ry, slack: hang * 0.7 };
  };
}

/**
 * Strings a line of banners between two points: its cord, sagging, and the dyed cloths that hang from it and stir with it (`bannersAlong`).
 * @param {object} builder - The builder of the cloth.
 * @param {number[]} from - One end `[x, y, z]`, metres.
 * @param {number[]} to - The other.
 * @param {() => number} random - Seeded.
 * @param {object} [options] - As `bannersAlong` takes them. And:
 * @param {number} [options.cord=0x7a6a50] - The cord's color, sRGB.
 * @param {number} [options.cordThick=0.022] - Metres through it.
 */
export function stringBanners(builder, from, to, random, { cord = 0x7a6a50, cordThick = 0.022, ...options } = {}) {
  const { points, banners } = bannersAlong(from, to, random, options);
  slackLine(builder, points, cordThick / 2, C(cord));
  for (const banner of banners) hungBanner(builder, banner, C(banner.col));
}

/**
 * Hangs a banner from a lamp's post: an iron bracket that juts from it and the cloth under that (`lampBanner`).
 * @param {{ iron: object, cloth: object }} builders - The builder of each; one may be both.
 * @param {{ x: number, y: number, z: number, h: number, yaw?: number }} post - As `lampBanner` takes it.
 * @param {() => number} random - Seeded.
 * @param {object} [options] - Likewise.
 */
export function hangLampBanner({ iron, cloth }, post, random, options) {
  const [bracket, banner] = lampBanner(post, random, options),
    { x, y, z, sx, sy, sz, ry, col } = bracket;
  iron.box(x, y, z, sx, sy, sz, C(col), ry);
  hungBanner(cloth, banner, C(banner.col));
}
