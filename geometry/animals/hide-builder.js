/**
 * Builds the skin of an animal without hair: lofted bodies and limbs, fins and wings, plates, eyes and bristles, each point with the
 * chart its scales or grains are drawn by (`aHide`, geometry/animals/hide-tags.js), its colour, the bones it follows and, for a crowd whose legs
 * a shader moves, the limb it belongs to (`aLimb`). Arithmetic only, so a worker may run it; `parts()` hands over plain arrays.
 *
 * ```js
 * const builder = new HideBuilder();
 * builder.loft([[0, 0.1, -0.5, 0.02, 0.02], [0, 0.12, 0, 0.12, 0.1], [0, 0.1, 0.4, 0.05, 0.04]], { color: () => [0.1, 0.14, 0.05], hide: (t, a) => [t * 40, a * 9, HIDE.scales, 0.3] });
 * const shape = geometryOf(builder.parts({ skinned: false }));
 * ```
 *
 * @level matter
 * @need a creature of my own in scales, plates or wet skin, built part by part
 * @module
 */

import { createCentripetalProfile } from '../../math/plane/curve.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { cross, dot, minus, unit } from '../../math/numbers/vectors.js';
import { HIDE, PUPIL } from './hide-tags.js';

/** A value, or what a function makes of the arguments. */
const read = (value, ...given) => (typeof value === 'function' ? value(...given) : value);

/**
 * The points of a path with every number of its stations eased from one to the next, `steps` to a span.
 *
 * @param {number} [axes=3] How many of the first numbers are a place, whose path is made smooth.
 * @returns {number[][]} The rows.
 */
function eased(stations, steps, axes = 3) {
  const at = createCentripetalProfile(stations, axes),
    rows = [],
    width = stations[0].length;
  for (let i = 0; i < stations.length - 1; i++)
    for (let s = 0; s < steps + (i === stations.length - 2); s++) rows.push(Array.from({ length: width }, (_, c) => at(i, c, s / steps)));
  return rows;
}

/**
 * Builds the skin of a creature without hair (an insect, a fish, a snake, a crab): surfaces with the chart its material draws scales,
 * plates or wet skin by (`geometry/animals/hide-tags.js`).
 */
class HideBuilder {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.hide = [];
    this.limb = [];
    this.bones = [];
    this.index = [];
    /** What the next points follow and are, unless a piece says otherwise. */
    this.bone = 0;
    this.leg = 0;
  }

  /**
   * How many points it holds so far.
   *
   * @returns {number} The count.
   */
  get count() {
    return this.position.length / 3;
  }

  /**
   * One point: where, which way it faces, its linear colour, its hide, and the bones it follows as [bone, bone, share of the first].
   *
   * @param {number[]} at The place.
   * @param {number[]} normal The unit way out.
   * @param {number[]} color Linear colour.
   * @param {number} [limb] The limb it is of, for a shader that moves limbs.
   * @returns {number} Its number, for the triangles.
   */
  point(at, normal, color, hide, bones = [this.bone, 0, 1], limb = this.leg) {
    this.position.push(at[0], at[1], at[2]);
    this.normal.push(normal[0], normal[1], normal[2]);
    this.color.push(color[0], color[1], color[2]);
    this.hide.push(hide[0], hide[1], hide[2], hide[3]);
    this.bones.push(bones);
    this.limb.push(limb);
    return this.count - 1;
  }

  /**
   * A grid of points as a surface: `rows` of [x, y, z], its normals from the grid itself.
   *
   * @param {number[][][]} rows
   * @param {object} o
   * @param {boolean} [o.round] Whether each row closes on itself: its last point is its first again, with the chart's end.
   * @param {(row: number, column: number, at: number[], normal: number[]) => number[]} o.color
   * @param {(row: number, column: number, at: number[]) => number[]} o.hide
   * @param {(row: number, column: number, at: number[]) => number[]} [o.bones]
   * @param {boolean} [o.flip] Faces the other way.
   * @param {number} [o.limb] The limb it is of.
   */
  grid(rows, { round = false, color, hide, bones = null, flip = false, limb = this.leg }) {
    const rowCount = rows.length,
      columnCount = rows[0].length,
      first = this.count,
      way = flip ? -1 : 1;
    for (let row = 0; row < rowCount; row++)
      for (let column = 0; column < columnCount; column++) {
        const at = rows[row][column],
          before = round && column === 0 ? rows[row][columnCount - 2] : rows[row][Math.max(0, column - 1)],
          next = round && column === columnCount - 1 ? rows[row][1] : rows[row][Math.min(columnCount - 1, column + 1)];
        const [ahead, behind] = [rows[Math.min(rowCount - 1, row + 1)], rows[Math.max(0, row - 1)]];
        let along = minus(ahead[column], behind[column]),
          across = minus(next, before);
        if (dot(along, along) < 1e-16) {
          // all rows met in one point, as a wing's sheets do at the wrist: along as beside it, or the point would face nowhere and be drawn black
          const beside = column === 0 ? 1 : column - 1;
          along = minus(ahead[beside], behind[beside]);
        }
        if (dot(across, across) < 1e-16) {
          // a row drawn to a point: across as the row beside it
          const near = rows[row === 0 ? 1 : row - 1];
          across = minus(
            near[round && column === columnCount - 1 ? 1 : Math.min(columnCount - 1, column + 1)],
            near[round && column === 0 ? columnCount - 2 : Math.max(0, column - 1)],
          );
        }
        const n = unit(cross(along, across)).map(v => v * way);
        this.point(
          at,
          n,
          color(row, column, at, n),
          hide(row, column, at),
          bones ? bones(row, column, at) : undefined,
          read(limb, row, column),
        );
      }
    for (let row = 0; row < rowCount - 1; row++)
      for (let column = 0; column < columnCount - 1; column++) {
        const a = first + row * columnCount + column,
          b = a + 1,
          d = a + columnCount,
          e = d + 1;
        if (flip) this.index.push(a, b, d, b, e, d);
        else this.index.push(a, d, b, b, d, e);
      }
  }

  /**
   * A body or a limb drawn along a path.
   *
   * @param {number[][]} stations [x, y, z, half-width, half-height above, half-height below], eased from one to the next.
   * @param {object} o
   * @param {number} [o.steps] Rows to a span, `sides` points round.
   * @param {number[]} [o.up] The way its back faces.
   * @param {number} [o.square] 2 an ellipse, more a box with round corners.
   * @param {(u: number, a: number, at: number[], n: number[]) => number[]} o.color u: 0 to 1 along it; a: 0 at the right, a quarter at
   *   the back, three quarters at the belly.
   * @param {(u: number, a: number, at: number[]) => number[]} o.hide
   * @param {(u: number, at: number[], a: number) => number[]} [o.bones]
   * @param {(row: number[], a: number) => number} [o.swell] A share the radius is changed by.
   * @param {boolean} [o.caps=true] Whether its ends are closed.
   * @returns {object} The rows of points, for what is joined to it.
   */
  loft(stations, { steps = 3, sides = 12, up = [0, 1, 0], square = 2, color, hide, bones, swell, limb, caps = true }) {
    const line = steps > 1 ? eased(stations, steps) : stations,
      last = line.length - 1,
      rows = [];
    let right = null;
    for (let ring = 0; ring <= last; ring++) {
      const station = line[ring],
        ahead = unit(minus(line[Math.min(last, ring + 1)], line[Math.max(0, ring - 1)])),
        side = unit(cross(up, ahead)),
        across = right && dot(right, side) < 0 ? side.map(v => -v) : side,
        top = unit(cross(ahead, across)),
        row = [];
      right = across;
      for (let c = 0; c <= sides; c++) {
        const a = ((c % sides) / sides) * TAU,
          cs = Math.cos(a),
          sn = Math.sin(a),
          k = square === 2 ? 1 : 1 / (Math.abs(cs) ** square + Math.abs(sn) ** square) ** (1 / square),
          w = swell ? 1 + swell(station, a / TAU, ring / last) : 1,
          x = cs * k * station[3] * w,
          y = sn * k * (sn > 0 ? (station[4] ?? station[3]) : (station[5] ?? station[4] ?? station[3])) * w;
        row.push([
          station[0] + across[0] * x + top[0] * y,
          station[1] + across[1] * x + top[1] * y,
          station[2] + across[2] * x + top[2] * y,
        ]);
      }
      rows.push(row);
    }
    if (caps) {
      rows.unshift(rows[0].map(() => line[0].slice(0, 3)));
      rows.push(rows[0].map(() => line[last].slice(0, 3)));
    }
    const extra = caps ? 1 : 0,
      uAt = r => clamp((r - extra) / last, 0, 1);
    this.grid(rows, {
      round: true,
      flip: true,
      limb: limb === undefined ? this.leg : (r, c) => read(limb, uAt(r), c / sides),
      color: (r, c, at, n) => color(uAt(r), c / sides, at, n),
      hide: (r, c, at) => hide(uAt(r), c / sides, at),
      bones: bones && ((r, c, at) => bones(uAt(r), at, c / sides)),
    });
    return line;
  }

  /**
   * A thin blade (a fin, a wing, an ear) with two faces: `rows` run from its leading edge to its trailing one, each from the root to the edge.
   * @param {number[][][]} rows
   * @param {object} options
   * @param {(row: number, column: number) => number} options.thick Half its thickness; nothing at its edges.
   */
  blade(rows, { thick, ...options }) {
    const lastRow = rows.length - 1,
      lastColumn = rows[0].length - 1;
    const offset = way =>
      rows.map((row, place) =>
        row.map((at, column) => {
          const n = unit(
              cross(
                minus(rows[Math.min(lastRow, place + 1)][column], rows[Math.max(0, place - 1)][column]),
                minus(row[Math.min(lastColumn, column + 1)], row[Math.max(0, column - 1)]),
              ),
            ),
            t = thick(place / lastRow, column / lastColumn) * way;
          return [at[0] + n[0] * t, at[1] + n[1] * t, at[2] + n[2] * t];
        }),
      );
    this.grid(offset(1), options);
    this.grid(offset(-1), { ...options, flip: !options.flip });
  }

  /**
   * An ellipsoid at `at` of half-sizes `radius`, tilted about x and turned about y.
   *
   * @param {number[]} at Its middle.
   * @param {number[]} radius Its three half-sizes.
   * @param {object} o
   * @param {Function} o.color The colour at a point, linear.
   * @param {Function} o.hide The chart there.
   * @param {number} [o.tilt=0] Radians it is tipped forward.
   * @param {number} [o.yaw=0] Radians it is turned.
   * @param {number} [o.sides=10] Points round it.
   * @param {number} [o.rings=6] And from pole to pole.
   * @param {number[]} [o.bones] The bones it follows.
   * @param {number} [o.limb] The limb it is of.
   */
  ball(at, radius, { color, hide, tilt = 0, yaw = 0, sides = 10, rings = 6, bones, limb } = {}) {
    const ct = Math.cos(tilt),
      st = Math.sin(tilt),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      place = (x, y, z) => {
        const by = y * ct - z * st,
          bz = y * st + z * ct;
        return [at[0] + x * cy + bz * sy, at[1] + by, at[2] - x * sy + bz * cy];
      },
      rows = [];
    for (let i = 0; i <= rings; i++) {
      const v = (i / rings) * Math.PI,
        row = [];
      for (let c = 0; c <= sides; c++) {
        const a = ((c % sides) / sides) * TAU;
        row.push(place(Math.cos(a) * Math.sin(v) * radius[0], Math.sin(a) * Math.sin(v) * radius[1], Math.cos(v) * radius[2]));
      }
      rows.push(row);
    }
    this.grid(rows, {
      round: true,
      limb,
      color: (i, c, p, n) => read(color, i / rings, c / sides, p, n),
      hide: (i, c, p) => read(hide, i / rings, c / sides, p),
      bones: bones && ((i, c, p) => bones(p)),
    });
  }

  /**
   * An eye: the front of a ball, charted so that its pupil and iris are drawn sharp however near it is seen.
   *
   * @param {object} o
   * @param {number[]} o.at The ball's middle; `r` its radius; `face` the unit way it looks; `up` a unit way up.
   * @param {number[]} o.iris Linear colour.
   * @param {number} [o.pupil] A `PUPIL`.
   * @param {number} [o.disc] How far round the ball the iris reaches, radians.
   * @param {number} [o.rings=5] How finely it is cut.
   * @param {number} [o.sides=14] And round it.
   * @param {number[]} [o.bones] The bones it follows.
   * @param {number} [o.limb] The limb it is of.
   */
  eye({ at, r: radius, face, up = [0, 1, 0], iris, pupil = PUPIL.round, disc = 1, rings = 5, sides = 14, bones, limb }) {
    const x = unit(cross(up, face)),
      y = cross(face, x),
      rows = [],
      chart = [];
    for (let i = 0; i <= rings; i++) {
      const v = (i / rings) * 1.75,
        row = [],
        marks = [];
      for (let c = 0; c <= sides; c++) {
        const a = ((c % sides) / sides) * TAU,
          s = Math.sin(v),
          cs = Math.cos(v);
        row.push([0, 1, 2].map(k => at[k] + radius * (face[k] * cs + (x[k] * Math.cos(a) + y[k] * Math.sin(a)) * s)));
        marks.push([(Math.cos(a) * v) / disc, (Math.sin(a) * v) / disc]);
      }
      rows.push(row);
      chart.push(marks);
    }
    this.grid(rows, {
      round: true,
      limb,
      color: () => iris,
      hide: (i, c) => [chart[i][c][0], chart[i][c][1], HIDE.eye, pupil],
      bones: bones && (() => bones),
    });
  }

  /**
   * A bristle: three thin faces from `from` to a point at `to`.
   *
   * @param {number[]} from Its root.
   * @param {number[]} to Its point.
   * @param {number} width Its breadth at the root.
   * @param {number[]} color Linear colour.
   * @param {object} [o]
   * @param {number[]} [o.hide] Its chart.
   * @param {number[]} [o.bones] The bones it follows.
   * @param {number} [o.limb] The limb it is of.
   */
  bristle(from, to, width, color, { hide = [1, 0, HIDE.chitin, 0.2], bones, limb = this.leg } = {}) {
    const forward = unit(minus(to, from)),
      x = unit(cross(Math.abs(forward[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], forward)),
      y = cross(forward, x),
      base = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU,
        n = [0, 1, 2].map(k => x[k] * Math.cos(a) + y[k] * Math.sin(a));
      base.push(
        this.point(
          [0, 1, 2].map(k => from[k] + n[k] * width),
          n,
          color,
          hide,
          bones,
          limb,
        ),
      );
    }
    const tip = this.point(to, forward, color, hide, bones, limb);
    for (let i = 0; i < 3; i++) this.index.push(base[i], base[(i + 1) % 3], tip);
  }

  /**
   * A sculpted skin (geometry/animals/creature-skin.js), coloured and charted point by point.
   * @param {object} skin
   * @param {(x: number, y: number, z: number, nx: number, ny: number, nz: number, open: number, i: number) => { color: number[], hide: number[] }} paint
   *   What the skin wears at each of its points: its place, the way out there, how open to the light it is, and its number in the skin.
   * @param {number} [scale] Metres to one of its own lengths.
   */
  sculpted(skin, paint, scale = 1) {
    const { position: P, normal: N, index, open, skinIndex: J, skinWeight: W } = skin,
      first = this.count;
    for (let i = 0; i < open.length; i++) {
      const q = i * 3,
        w = i * 4,
        { color, hide } = paint(P[q], P[q + 1], P[q + 2], N[q], N[q + 1], N[q + 2], open[i], i);
      this.point([P[q] * scale, P[q + 1] * scale, P[q + 2] * scale], [N[q], N[q + 1], N[q + 2]], color, hide, {
        index: [J[w], J[w + 1], J[w + 2], J[w + 3]],
        weight: [W[w], W[w + 1], W[w + 2], W[w + 3]],
      });
    }
    for (const i of index) this.index.push(first + i);
  }

  /**
   * The arrays, for `geometryOf`. `skinned` and `limbs` say which of the two ways of moving it carries.
   *
   * @returns {object} The arrays by name, for `geometryOf`.
   */
  parts({ skinned = true, limbs = false } = {}) {
    const n = this.count,
      normal = new Int8Array(n * 3),
      color = new Uint8Array(n * 3),
      out = {
        position: Float32Array.from(this.position),
        normal,
        color,
        aHide: Float32Array.from(this.hide),
        index: n < 65536 ? Uint16Array.from(this.index) : Uint32Array.from(this.index),
      };
    for (let i = 0; i < n * 3; i++) {
      normal[i] = Math.round(clamp(this.normal[i], -1, 1) * 127);
      color[i] = Math.round(clamp(this.color[i], 0, 1) * 255);
    }
    if (limbs) out.aLimb = Float32Array.from(this.limb);
    if (skinned) {
      out.skinIndex = new Uint8Array(n * 4);
      out.skinWeight = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        const b = this.bones[i];
        if (b.index) {
          out.skinIndex.set(b.index, i * 4);
          out.skinWeight.set(b.weight, i * 4);
        } else {
          const share = Math.round(clamp(b[2], 0, 1) * 255);
          out.skinIndex.set([b[0], share < 255 ? b[1] : 0], i * 4);
          out.skinWeight.set([share, 255 - share], i * 4);
        }
      }
    }
    return out;
  }
}

export { HideBuilder, eased };
