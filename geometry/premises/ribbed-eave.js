/**
 * A long eave that slopes, on ribs: along the wall of a court, over a platform, before a row of shops, round a cloister. It follows any line, mitred where that
 * bends; light may be hidden where it meets the wall. A level roof on piers is a `porch`, one on columns a `colonnade`. Told in `around` as `eaves`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layRibbedEave } from 'roamwright/geometry/premises/ribbed-eave.js';
 *
 * const faces = new CityFaces();
 * layRibbedEave({ line: [[0, 0], [16, 0], [16, 12]], y: 7, out: 2.6, fall: 0.25, glow: {} }).build(faces); // a court
 * layRibbedEave({ line: [[0, 20], [60, 20]], y: 4.4, out: 4, fall: -0.08, ribs: { every: 3, broad: 0.16 } }).build(faces); // a platform, its roof rising outward
 * layRibbedEave({ line: [[0, 40], [20, 40]], y: 3, out: 2, surface: 'pantiles', colour: 0xa85a3c, ribs: { every: 0.8 } }).build(faces); // a veranda
 * ```
 *
 * @level part
 * @need a sloping eave on ribs along a wall, a cloister or a platform
 * @module
 */
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const RIBS = Object.freeze({ every: 1.2, broad: 0.12, deep: 0.28, surface: 'wood', colour: 0x7c5a38 }),
  UNDER = Object.freeze({ surface: 'wood', colour: 0xa47a4c, wear: 0.1 }),
  GLOW = Object.freeze({ colour: 0xffcf94, bright: 0.8, wide: 0.12 }),
  distance = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

const use = (faces, { surface, colour, wear = 0.2 }) => faces.use(SURFACE[surface], C(colour), wear, 13);

// A line moved to its right by so many metres, mitred at its bends.
function moved(line, by, isClosed) {
  const last = line.length - 1,
    normals = line.map((a, i) => {
      const b = line[i < last ? i + 1 : isClosed ? 0 : last],
        long = distance(a, b) || 1;
      return i < last || isClosed ? [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] : null;
    });
  return line.map(([x, z], i) => {
    const before = i ? normals[i - 1] : isClosed ? normals[last] : normals[0],
      own = normals[i] ?? before,
      [mx, mz] = [before[0] + own[0], before[1] + own[1]],
      reach = (by * 2) / (mx * mx + mz * mz);
    return [x + mx * reach, z + mz * reach];
  });
}

/**
 * Lays one.
 *
 * @param {object} o Metres, in the plan's frame.
 * @param {number[][]} o.line `[x, z]` along the wall; the eave stands out to its right, as outside of an outline told counter-clockwise from above.
 * @param {boolean} [o.closed=false] Whether the line comes back to its beginning.
 * @param {number} [o.y=3] The height of its underside at the wall. @param {number} [o.out=2] How far it stands out.
 * @param {number} [o.back=0] How far it goes back over the wall. @param {number} [o.fall=0.2] Metres it falls for each metre outward; less than 0 rises.
 * @param {number} [o.thick=0.16] @param {string} [o.surface='metal'] @param {number} [o.colour] sRGB. @param {number} [o.wear=0.3]
 * @param {{ every?: number, broad?: number, deep?: number, surface?: string, colour?: number } | null} [o.ribs] Under it, square to the wall.
 * @param {{ surface?: string, colour?: number, wear?: number }} [o.under] Its underside.
 * @param {{ colour?: number, bright?: number, wide?: number } | null} [o.glow=null] A strip of light along the wall.
 * @returns {{ solids: { points: number[][], y0: number, y1: number, floor: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces) => void }}
 */
export function layRibbedEave({
  line,
  closed = false,
  y = 3,
  out = 2,
  back = 0,
  fall = 0.2,
  thick = 0.16,
  surface = 'metal',
  colour = 0xa9aaa4,
  wear = 0.3,
  ribs = {},
  under,
  glow = null,
}) {
  if (!(line?.length > 1)) throw new TypeError('An eave needs a `line` of two points or more');
  const [inner, outer] = [moved(line, -back, closed), moved(line, out, closed)],
    [high, low] = [y + fall * back, y - fall * out],
    spans = line.length - (closed ? 0 : 1),
    beams = ribs && { ...RIBS, ...ribs },
    soffit = { ...UNDER, ...under },
    light = glow && { ...GLOW, ...glow },
    pieces = Array.from({ length: spans }, (_, i) => {
      const next = (i + 1) % line.length;
      return { from: line[i], to: line[next], quad: [inner[i], inner[next], outer[next], outer[i]] };
    });
  return {
    solids: pieces.map(({ quad }) => ({
      points: quad.toReversed(),
      y0: Math.min(high, low),
      y1: Math.max(high, low) + thick,
      floor: true,
    })),
    build(faces) {
      pieces.forEach(({ from, to, quad }, i) => {
        const { frame, length } = wallFrame(from, to, 0),
          at = ([x, z], up) => [
            (x - from[0]) * frame.ax + (z - from[1]) * frame.az,
            up,
            (x - from[0]) * frame.nx + (z - from[1]) * frame.nz,
          ],
          [nearFrom, nearTo, farTo, farFrom] = quad;
        faces.place(frame, OPEN_SKY);
        const along = corners => corners.map(([u, , w]) => [u, w * Math.hypot(1, fall)]),
          roof = [at(farFrom, low + thick), at(farTo, low + thick), at(nearFrom, high + thick), at(nearTo, high + thick)],
          seen = [at(nearFrom, high), at(nearTo, high), at(farFrom, low), at(farTo, low)];
        use(faces, { surface, colour, wear });
        faces.face(roof, along(roof));
        faces.face([at(farFrom, low - 0.06), at(farTo, low - 0.06), at(farFrom, low + thick), at(farTo, low + thick)]);
        if (!closed && !i) faces.face([at(nearFrom, high), at(farFrom, low), at(nearFrom, high + thick), at(farFrom, low + thick)]);
        if (!closed && i === spans - 1) faces.face([at(farTo, low), at(nearTo, high), at(farTo, low + thick), at(nearTo, high + thick)]);
        faces.shade = 0.55;
        use(faces, soffit);
        faces.face(seen, along(seen));
        if (beams) {
          const { every, broad, deep } = beams,
            many = Math.max(1, Math.round(length / every)),
            [u0, u1] = [Math.min(at(nearFrom, 0)[0], at(farFrom, 0)[0]), Math.max(at(nearTo, 0)[0], at(farTo, 0)[0])];
          use(faces, beams);
          // over the whole of its outer edge: at a corner those that stand beyond the wall's end are shorter
          for (let k = Math.ceil((u0 / length) * many); k <= Math.floor((u1 / length) * many); k++) {
            const u = (k * length) / many,
              beyond =
                u < 0 ? -u / Math.max(1e-6, -at(farFrom, 0)[0]) : u > length ? (u - length) / Math.max(1e-6, at(farTo, 0)[0] - length) : 0,
              [near, far] = [Math.max(0, beyond * out), out - 0.08];
            if (far - near < 0.15) continue;
            const [tn, tf] = [near, far].map(w => y - fall * w),
              shape = side => [[u + (side * broad) / 2, tn - deep, near], [u + (side * broad) / 2, tf - deep * 0.55, far], [u + (side * broad) / 2, tn, near], [u + (side * broad) / 2, tf, far]]; // prettier-ignore
            const [l, r] = [shape(-1), shape(1)];
            faces.face(l);
            faces.face([r[1], r[0], r[3], r[2]]);
            faces.face([l[1], r[1], l[3], r[3]]);
            faces.face([l[0], r[0], l[1], r[1]]);
          }
        }
        faces.shade = 1;
        if (light) {
          faces.use(SURFACE.lamp, C(light.colour), 1 - light.bright, 0);
          faces.face([[0, y - 0.3, 0.02], [length, y - 0.3, 0.02], [0, y - 0.3 + light.wide, 0.05], [length, y - 0.3 + light.wide, 0.05]]); // prettier-ignore
        }
      });
    },
  };
}
