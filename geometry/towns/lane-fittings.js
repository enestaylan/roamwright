/**
 * What stands at the edge of a quiet street among houses: a niche of concrete with the bins of a house in it, a roof on posts for cars, a transformer's kiosk, the square of earth round a tree. `buildFitting` (street-fittings.js) makes each by
 * its name; both open to the way the thing looks. {@link lookingAt} turns any
 * fitting to a place.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { lookingAt } from 'roamwright/geometry/towns/lane-fittings.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces();
 * buildFitting(faces, lookingAt({ kind: 'binNiche', x: 4, z: 2, y: 0, to: [0, 0] })); // open to the street at `to`
 * ```
 *
 * @level part
 * @need a niche for bins, a roof over parked cars or a kiosk at the edge of a quiet street, and any of a street's things turned to a place
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/** Half the side of the open ground round a street tree, metres. */
export const PIT_HALF = 0.62;

const SUNK = 0.35, // metres under the ground
  { all: ALL, bottom: BOTTOM } = SIDE;

/**
 * Turns a thing towards a place: a bench so that whoever sits on it looks there, its back being where other things have their front.
 * @param {object & { x: number, z: number, to: number[] }} row As `buildFitting` takes it, but with what it looks at, `to`, `[x, z]`, in place of its way.
 * @returns {object} The row with its way, `ax` and `az`.
 */
export function lookingAt({ to: [toX, toZ], ...row }) {
  const far = (Math.hypot(toX - row.x, toZ - row.z) || 1) * (row.kind === 'bench' ? -1 : 1);
  return { ...row, ax: (toZ - row.z) / far, az: (row.x - toX) / far };
}

// A bin on two wheels with a sloping lid, `[u, out]` its middle.
function wheeledBin(faces, [u, out], { colour, lidColour, wheelColour, isOpen }) {
  faces.use(SURFACE.paint, C(colour), 0.5);
  faces.slab([u - 0.26, u + 0.26], [0.06, 0.98], [out - 0.3, out + 0.3], ALL);
  faces.use(SURFACE.paint, C(lidColour), 0.45);
  if (isOpen) faces.slab([u - 0.29, u + 0.29], [0.62, 1.2], [out - 0.36, out - 0.31], ALL);
  else faces.slab([u - 0.29, u + 0.29], [0.98, 1.05], [out - 0.34, out + 0.35], ALL);
  faces.use(SURFACE.paint, C(wheelColour), 0.6);
  for (const side of [-0.23, 0.23]) faces.slab([u + side - 0.03, u + side + 0.03], [0, 0.18], [out - 0.36, out - 0.18], ALL);
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const LANE_FITTINGS = Object.freeze({
  /** Open earth in the paving, a tree's: `half` from its middle to its rim, a stone's breadth of `rimColour` round it; `lean`, how much the paving rises for a metre along and for one out. */
  pit(faces, { pick, half = PIT_HALF, lean: [along, out] = [0, 0], soilColour = 0x4a3b2c, rimColour = 0x8c8a85 }) {
    const rim = half + 0.07,
      top = pick < 0.35 ? 0.09 : 0.015,
      lay = (...corners) => faces.face(corners.map(([u, v, w]) => [u, v + u * along + w * out, w])),
      flat = ([u0, u1], [w0, w1], v) => lay([u0, v, w1], [u1, v, w1], [u0, v, w0], [u1, v, w0]),
      round = [-1, 1, 1, -1].map((side, i) => [side * rim, i < 2 ? rim : -rim]);
    faces.use(SURFACE.soil, C(soilColour), 0.6);
    flat([-half, half], [-half, half], top - 0.004);
    faces.use(SURFACE.granite, C(rimColour), 0.6);
    for (const from of [-rim, half]) {
      flat([-half, half], [from, from + rim - half], top);
      flat([from, from + rim - half], [-rim, rim], top);
    }
    round.forEach(([u0, w0], i) => {
      const [u1, w1] = round[(i + 1) % 4];
      lay([u0, -SUNK, w0], [u1, -SUNK, w1], [u0, top, w0], [u1, top, w1]);
    });
  },
  /** A niche for bins: `wide`, `deep` and `high` metres, its walls `thick`, a slab over it where `roofed`; `bins` how many stand in it, of `binColour` under `lidColour`, on wheels of `wheelColour`. */
  binNiche(
    faces,
    {
      wide = 2.3,
      deep = 1.15,
      high = 1.35,
      thick = 0.14,
      bins = 2,
      roofed = false,
      colour = 0xa7a196,
      binColour = 0x3d4347,
      lidColour = 0x3f7a4c,
      wheelColour = 0x1c1d1e,
      pick = 0.5,
    },
  ) {
    const half = wide / 2;
    faces.use(SURFACE.concrete, C(colour), 0.7);
    faces.slab([-half, half], [-SUNK, 0.05], [-deep / 2, deep / 2], ALL - BOTTOM);
    faces.slab([-half, half], [0.05, high], [-deep / 2, thick - deep / 2], ALL - BOTTOM);
    for (const side of [-1, 1]) {
      const inner = side * (half - thick),
        ends = [Math.min(side * half, inner), Math.max(side * half, inner)];
      faces.slab(ends, [0.05, high], [thick - deep / 2, deep / 2], ALL - BOTTOM);
    }
    if (roofed) faces.slab([-half - 0.08, half + 0.08], [high, high + 0.1], [-deep / 2 - 0.05, deep / 2 + 0.12], ALL);
    const room = wide - 2 * thick;
    for (let i = 0; i < bins; i++)
      wheeledBin(faces, [-room / 2 + ((i + 0.5) * room) / bins, 0.08], {
        colour: binColour,
        lidColour,
        wheelColour,
        isOpen: !roofed && i === 0 && pick > 0.6,
      });
  },
  /** A cabinet one could stand in, of sheet: `wide`, `deep` and `high` metres, two doors with slots before it, a low roof with a rim; its foot is of `footColour`, its handle of `handleColour`. */
  kiosk(faces, { wide = 2.5, deep = 1.7, high = 2.2, colour = 0xdedfda, footColour = 0x9a958b, handleColour = 0x3b403b }) {
    const [half, back] = [wide / 2, deep / 2];
    faces.use(SURFACE.concrete, C(footColour), 0.7);
    faces.slab([-half - 0.12, half + 0.12], [-SUNK, 0.12], [-back - 0.12, back + 0.12], ALL - BOTTOM);
    faces.use(SURFACE.paint, C(colour), 0.55);
    faces.slab([-half, half], [0.12, high], [-back, back], ALL - BOTTOM);
    faces.slab([-half - 0.06, half + 0.06], [high, high + 0.09], [-back - 0.06, back + 0.06], ALL);
    for (const side of [-1, 1]) {
      const middle = side * half * 0.48;
      faces.slab([middle - half * 0.43, middle + half * 0.43], [0.22, high - 0.12], [back, back + 0.025], ALL);
      for (let k = 0; k < 7; k++) faces.slab([middle - half * 0.3, middle + half * 0.3], [0.4 + k * 0.06, 0.425 + k * 0.06], [back + 0.025, back + 0.045], ALL); // prettier-ignore
    }
    faces.use(SURFACE.metal, C(handleColour), 0.5);
    faces.slab([-0.1, -0.06], [1, 1.16], [back + 0.025, back + 0.06], ALL);
  },
  /** A roof of folded sheet over `cars` cars side by side, each `bay` metres wide and `deep` long, on posts at its back and front; it falls to the back by `fall` metres. */
  carPort(faces, { cars = 2, bay = 2.6, deep = 5.2, high = 2.35, fall = 0.25, colour = 0x8d9490, roofColour = 0xb8b4a8 }) {
    const half = (cars * bay) / 2,
      back = -deep / 2 + 0.3,
      front = deep / 2 - 0.6;
    faces.use(SURFACE.metal, C(colour), 0.5);
    for (let i = 0; i <= cars; i++) {
      const u = -half + i * bay;
      for (const [out, top] of [[back, high - fall], [front, high]]) faces.slab([u - 0.05, u + 0.05], [-SUNK, top], [out - 0.05, out + 0.05], ALL - BOTTOM); // prettier-ignore
      faces.bar([u, high - fall + 0.05, back - 0.3], [u, high + 0.08, front + 0.6], 0.05);
    }
    faces.use(SURFACE.metal, C(roofColour), 0.6);
    const [u0, u1, y0, y1] = [-half - 0.2, half + 0.2, high - fall + 0.1, high + 0.13],
      [w0, w1] = [back - 0.3, front + 0.6];
    faces.face([[u0, y1, w1], [u1, y1, w1], [u0, y0, w0], [u1, y0, w0]]); // prettier-ignore
    faces.face([[u0, y0 - 0.03, w0], [u1, y0 - 0.03, w0], [u0, y1 - 0.03, w1], [u1, y1 - 0.03, w1]]); // prettier-ignore
    faces.slab([u0, u1], [y1 - 0.09, y1 + 0.01], [w1, w1 + 0.02], ALL);
  },
});
